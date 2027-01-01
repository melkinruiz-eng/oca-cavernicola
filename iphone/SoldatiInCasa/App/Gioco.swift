// Il regista: passa da una schermata all'altra e fa andare avanti la partita a ogni fotogramma.
import ARKit
import AVFoundation
import Combine
import RealityKit
import RoomPlan
import SwiftUI
import UIKit

/// quello che le schermate mostrano della stanza in preparazione: cambia poche volte al secondo, non a ogni fotogramma
struct Stato: Equatable { var passo = Segnatura.Passo.pavimento, metri = 0, muri = 0, scoperti = 0, dubbi = 0, strada = 0, storto = false, porte = 0, ripari = 0, aMeta = false, avanti = false }

/// le interruzioni della telecamera: una telefonata, un'altra app, un guasto
final class AscoltoSessione: NSObject, ARSessionDelegate {
    nonisolated(unsafe) var pausa: ((Bool) -> Void)?
    nonisolated(unsafe) var quadro: ((ARFrame) -> Void)?
    nonisolated func session(_ session: ARSession, didUpdate frame: ARFrame) { quadro?(frame) }
    nonisolated(unsafe) var rotta: ((ARSession, Error) -> Void)?
    nonisolated func sessionWasInterrupted(_ session: ARSession) { pausa?(true) }
    nonisolated func sessionInterruptionEnded(_ session: ARSession) { pausa?(false) }
    /// si': dopo la pausa ritrova la stanza, se no muri e porte resterebbero spostati
    nonisolated func sessionShouldAttemptRelocalization(_ session: ARSession) -> Bool { true }
    nonisolated func session(_ session: ARSession, didFailWithError error: Error) { rotta?(session, error) }
}

@MainActor final class Gioco: ObservableObject {
    enum Quale: String { case mostri, soldati }
    /// a che cosa si gioca: la stanza segnata vale per tutti e due
    @Published var quale = Quale(rawValue: UserDefaults.standard.string(forKey: "quale") ?? "") ?? .mostri { didSet { UserDefaults.standard.set(quale.rawValue, forKey: "quale") } }
    @Published private(set) var mostri: Mostri?
    enum Schermo: Equatable { case menu, scansione, elabora, segna, ritrova, controlla, gioca, mostri, fine(vinta: Bool) }
    static let CARICATORE = 30
    @Published var schermo = Schermo.menu; @Published var stanze: [Salvata] = Archivio.tutte(); @Published var errore: String?; @Published var avviso: String?; @Published var negata = false; @Published var carica = false
    @Published var pianta = Pianta(); @Published private(set) var stato = Stato(); @Published private(set) var tavola: Tavola?; @Published var tipo = Mobile.Tipo.divano; @Published var miraVa = false; @Published var pavimentoVisto = false; @Published var sulMobile = false; @Published var sulMuro = false; @Published var fermoTroppo = false
    @Published var vita = 5; @Published var colpi = Gioco.CARICATORE; @Published var restanti = 0; @Published var ricarica = false; /// il lampo rosso di quando ti colpiscono: si spegne da solo
    @Published var rosso = 0.0; @Published var freccia: Double?; @Published var centro = false
    let difficolta = 10, telefono = Telefono()
    /// la stanza in preparazione. Cambia a ogni fotogramma, per questo non e' pubblicata: le schermate guardano `stato`
    private var segni = Segnatura(), storia: [Segnatura] = []
    private(set) var scena: Scena?; private(set) var vistaScansione: RoomCaptureView?; private let ascolto = AscoltoScansione(), orecchie = AscoltoSessione(), suoni = Suoni()
    private var sessione: ARSession?, modelli: Modelli?, partita: Partita?, giro: Cancellable?, aperta: UUID?, mappa: ARWorldMap?, mirato: V2?, attesa: Float = 0, cadenza: Float = 0, tRicarica: Float = 0, nuova = false, giroScansione = 0, stabile: Float = 0, giu: Float = 0, quotaPrima: Float = 99, vecchie = 0, ridipingi: Float = 0, guarda: Float = 0, tQuota: Float = 0, pennello: Float = 0, tTavola: Float = 0, sopra = false
    private var ferma = false, perso: Float = 0, cercaTerra = false, tCentro: Float = 0, tRosso: Float = 0, tFreccia: Float = 0, esito: (vinta: Bool, tra: Float)?
    var grilletto = false
    /// la base del muro che stai seguendo col dito premuto. nil = dito alzato
    private var filo: [V2]?; @Published var segue = false
    /// si prepara la stanza girandoci intorno, oppure colorando il pavimento
    @Published var aColori = false; @Published private(set) var saltato = false; private var tVivi: Float = 0, storto: Float = 0
    private let botta = UIImpactFeedbackGenerator(style: .heavy), ferita = UINotificationFeedbackGenerator(), tocco = UIImpactFeedbackGenerator(style: .light)

    var scansiona: Bool { RoomCaptureSession.isSupported }

    // MARK: accendere e spegnere
    private func apri(_ poi: @escaping @MainActor () -> Void) {
        AVCaptureDevice.requestAccess(for: .video) { si in Task { @MainActor in
            guard si else { self.negata = true; self.errore = "Il gioco ha bisogno della fotocamera. Accendila in Impostazioni, Soldati in casa."; return }; if self.carica { return }
            guard ARWorldTrackingConfiguration.isSupported else { self.errore = "Questo telefono non regge la realtà aumentata."; return }
            self.spegni(); UIApplication.shared.isIdleTimerDisabled = true; if self.modelli != nil || self.quale == .mostri { poi(); return }
            // i soldati si caricano adesso, a telecamera spenta: farlo a meta' strada bloccherebbe l'immagine. Se qui non va, si riprova all'inizio della partita
            let g = self.giroScansione; self.carica = true; try? await Task.sleep(nanoseconds: 80_000_000); if g == self.giroScansione { self.modelli = try? Modelli() }; self.carica = false; if g == self.giroScansione { poi() }
        } }
    }
    func impostazioni() { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }
    private func spegni() {
        giroScansione += 1; vistaScansione?.captureSession.stop(); vistaScansione = nil; orecchie.quadro = nil; mostri?.chiudi(); mostri = nil; giro?.cancel(); giro = nil; scena?.sgombra(); scena = nil; sessione?.pause(); sessione = nil; partita = nil; mappa = nil; avviso = nil; grilletto = false; filo = nil; segue = false; mirato = nil; miraVa = false; ferma = false; perso = 0; esito = nil; storia = []; tavola = nil; cercaTerra = false; suoni.ferma(); UIApplication.shared.isIdleTimerDisabled = false
    }
    func menu() { spegni(); stanze = Archivio.tutte(); schermo = .menu }
    /// stessa sessione della scansione, senza azzerarla: cosi' i muri restano dove sono stati visti
    private func accendi(_ s: ARSession, mappa m: ARWorldMap? = nil, daCapo: Bool) {
        let sc = Scena(s); scena = sc; s.delegate = orecchie
        orecchie.pausa = { [weak self] p in MainActor.assumeIsolated { self?.pausa(p) } }
        orecchie.rotta = { [weak self] x, e in let m = e.localizedDescription; MainActor.assumeIsolated { if let g = self, g.sessione === x { g.menu(); g.errore = "La telecamera si è fermata: \(m)" } } }
        s.run(Scena.ricetta(m), options: daCapo ? [.resetTracking, .removeExistingAnchors] : [])
        giro = sc.vista.scene.subscribe(to: SceneEvents.Update.self) { [weak self] e in let dt = Float(e.deltaTime); MainActor.assumeIsolated { self?.passo(dt) } }
    }

    /// telefonata o altra app: tutto aspetta, e si riparte solo quando la stanza e' stata ritrovata
    private func pausa(_ si: Bool) { guard scena != nil else { return }; if let m = mostri { if si { m.smarrito(true) }; return }; ferma = si; grilletto = false; if si { avviso = "La telecamera è in pausa" } else if schermo == .gioca || schermo == .segna { suoni.accendi() } }

    // MARK: una stanza nuova
    func nuovaStanza(aMano: Bool = false) {
        apri { [self] in
            nuova = true; aperta = nil; pianta = Pianta(); let s = ARSession(); sessione = s
            if scansiona && !aMano {
                let v = RoomCaptureView(frame: UIScreen.main.bounds, arSession: s), g = giroScansione; ascolto.finito = { [weak self] r, e in MainActor.assumeIsolated { if self?.giroScansione == g { self?.scansionata(r, e) } } }
                v.delegate = ascolto; vistaScansione = v; schermo = .scansione; v.captureSession.run(configuration: RoomCaptureSession.Configuration())
            } else { segni = Segnatura(); aColori = false; filo = nil; segue = false; storto = 0; storia = []; pavimentoVisto = false; stabile = 0; giu = 0; quotaPrima = 99; vecchie = 0; sopra = false; sulMobile = false; sulMuro = false; aggiorna(); suoni.accendi(); tocco.prepare(); accendi(s, daCapo: true); schermo = .segna }
        }
    }
    func finisciScansione() { guard schermo == .scansione else { return }; schermo = .elabora; vistaScansione?.captureSession.stop(pauseARSession: false) }
    private func scansionata(_ r: CapturedRoom?, _ e: Error?) {
        guard schermo == .elabora || schermo == .scansione, let s = sessione else { return }
        guard let r, r.walls.count >= 2 else { menu(); errore = "Non ho visto abbastanza muri. Riprova girando piano per la stanza, con la luce accesa."; return }
        pianta = Pianta(r); vistaScansione = nil; accendi(s, daCapo: false); controlla()
    }
    func punto() {
        guard schermo == .segna, let sc = scena, let p = mirato else { ferita.notificationOccurred(.warning); return }; let prima = segni
        if segni.segna(p, tipo: tipo, da: sc.occhio.p.piano) { if segni.passo == .muri { storia.append(prima) }; botta.impactOccurred() } else { ferita.notificationOccurred(.warning) }; ridisegna()
    }
    /// il giro della stanza: comincia dal punto che stai guardando
    func comincia(daQui si: Bool) { guard schermo == .segna, segni.passo == .pavimento, let sc = scena else { return }; storto = 0; if si, let p = mirato { filo = [p]; segue = true; botta.impactOccurred() } else { if si { ferita.notificationOccurred(.warning) }; filo = nil; segue = false; sc.filo([]); ridisegna() } }
    /// la mano e' scappata: via l'ultimo metro
    func indietro() { guard var F = filo, F.count > 1 else { return }; var l: Float = 0; while F.count > 1 && l < 1 { l += F[F.count - 1].dista(F[F.count - 2]); F.removeLast() }; filo = F; scena?.filo(F); tocco.impactOccurred() }
    /// chiude il giro: da solo quando torni al punto di partenza, o con il pulsante
    func chiudi() {
        guard let F = filo, let sc = scena, segni.passo == .pavimento else { return }; if segni.chiudiGiro(F) { filo = nil; segue = false; sc.filo([]); storia = []; _ = segni.vediMobili(sc.rialzi()); botta.impactOccurred(); suoni.suona("tonfo", forza: 0.7); ridisegna() } else { storto = 5; ferita.notificationOccurred(.warning); aggiorna() }
    }
    func colori(_ si: Bool) { comincia(daQui: false); segni.annulla(); aColori = si; ridisegna() }
    /// dito giu' = comincia a seguire la base del muro; dito su = il muro va dove sei passato. Un tocco breve vale come un punto solo
    func premi(_ giu: Bool) {
        guard schermo == .segna, segni.passo == .muri, let sc = scena else { filo = nil; segue = false; return }
        if giu { filo = mirato.map { [$0] } ?? []; segue = true; tocco.impactOccurred(); return }
        guard let F = filo else { return }; filo = nil; segue = false; sc.filo([]); let l = zip(F, F.dropFirst()).reduce(Float(0)) { $0 + $1.0.dista($1.1) }; if l < 0.3 { punto(); return }
        let prima = segni; if segni.ripassa(F) { storia.append(prima); botta.impactOccurred(); suoni.suona("tonfo", forza: 0.5) } else { ferita.notificationOccurred(.warning) }; ridisegna()
    }
    func togliMuro() { guard let o = scena?.occhio else { return }; let prima = segni; if segni.togliMuro(da: o.p.piano, verso: o.avanti.piano) { storia.append(prima); botta.impactOccurred() } else { ferita.notificationOccurred(.warning) }; ridisegna() }
    /// tra i muri torna indietro di una mossa, anche se era "Togli muro"
    func annulla() { if segni.passo == .muri, let x = storia.popLast() { segni = x } else { segni.annulla(); storia = [] }; ridisegna() }
    func avanti() { guard segni.siVaAvanti else { ferita.notificationOccurred(.warning); return }; segni.avanti(); storia = []; ridisegna(); if segni.passo == .muri { botta.impactOccurred() } }
    /// la stanza segnata e' gia' quella che vedi: si gioca subito
    func pronta() { guard schermo == .segna, segni.siVaAvanti, segni.passo != .pavimento, segni.passo != .muri else { return }; pianta = segni.pianta; let usati = Set(stanze.map { $0.pianta.nome }); gioca(nome: (1...).lazy.map { "Stanza \($0)" }.first { !usati.contains($0) }!) }
    /// mette in scena la stanza com'e' adesso. Un muro nato si sente e si tocca
    private func ridisegna(pazienza: Bool = false) {
        guard let sc = scena else { return }; let P = segni.pianta, S = segni.passo == .muri ? segni.scoperti : []; vecchie = segni.caselle.count
        if sc.disegna(P, scoperti: S, dubbi: segni.passo == .muri ? segni.dubbi : [], certi: segni.certi, bassa: segni.passo == .pavimento, primo: segni.primo, pazienza: pazienza) > 0 { tocco.impactOccurred(); suoni.suona("tonfo", forza: 0.5) }
        let t = segni.passo == .muri ? Tavola(pianta: P, scoperti: S, dubbi: segni.dubbi) : nil; if t != tavola { tavola = t }; aggiorna()
    }
    private func aggiorna() {
        let s = segni, n = Stato(passo: s.passo, metri: Int(s.metriQuadri), muri: s.muri.count, scoperti: tavola?.scoperti.count ?? 0, dubbi: s.dubbi.count, strada: filo?.count ?? 0, storto: storto > 0, porte: s.passaggi.count, ripari: s.mobili.count, aMeta: s.primo != nil, avanti: s.siVaAvanti); if n != stato { stato = n }
    }

    // MARK: una stanza gia' salvata
    func riapri(_ x: Salvata) {
        apri { [self] in nuova = false; aperta = x.id; pianta = x.pianta; mappa = Archivio.mappa(x.id); let s = ARSession(); sessione = s; attesa = 0; fermoTroppo = mappa == nil; accendi(s, mappa: mappa, daCapo: true); schermo = .ritrova }
    }
    func butta(_ x: Salvata) { Archivio.butta(x.id); stanze = Archivio.tutte() }
    /// la stanza non si ritrova da sola: si parte con la pianta davanti a te e la si sposta a mano
    func aMano() {
        guard let s = sessione, let sc = scena else { return }; var o = sc.vista.cameraTransform.translation
        if mappa != nil { mappa = nil; s.run(Scena.ricetta(nil), options: [.resetTracking, .removeExistingAnchors]); o = V3(0, 0, 0) } // da capo: lo zero e' dove sta il telefono adesso
        if let (a, b) = pianta.bordi { pianta.muovi(V2(o.x, o.z) - (a + b) / 2) }; pianta.terra = o.y - 1.3; cercaTerra = true; controlla()
    }
    func controlla() { scena?.terra = pianta.terra; scena?.disegna(pianta); schermo = .controlla }
    /// trascinamento col dito: dx a destra, dy verso il basso, in punti dello schermo
    func trascina(_ dx: CGFloat, _ dy: CGFloat) { guard let sc = scena else { return }; let a = sc.occhio.avanti, f = V2(a.x, a.z).unitario, d = V2(-f.y, f.x); let v = (d * Float(dx) - f * Float(dy)) * 0.004; pianta.muovi(v); sc.muovi(v) }
    func gira(_ gradi: Float) { guard let sc = scena else { return }; let c = sc.occhio.p.piano, g = gradi * .pi / 180; pianta.muovi(V2(0, 0), giro: g, intorno: c); sc.muovi(V2(0, 0), giro: g, intorno: c) }
    func alza(_ d: Float) { cercaTerra = false; pianta.terra += d; scena?.terra = pianta.terra }

    // MARK: la partita
    func gioca(nome: String) {
        guard let sc = scena, let s = sessione else { return }; let n = nome.trimmingCharacters(in: .whitespaces); pianta.nome = n.isEmpty ? "Stanza" : n
        let x = Salvata(id: aperta ?? UUID(), pianta: pianta), conMappa = nuova || mappa == nil; aperta = x.id; nuova = false
        do { try Archivio.salva(x) } catch { errore = "Non riesco a salvare la stanza: \(error.localizedDescription)" }
        // la memoria visiva pesa parecchi mega: si scrive in disparte, senza fermare la partita
        if conMappa { let id = x.id; s.getCurrentWorldMap { m, _ in guard let m else { return }; DispatchQueue.global(qos: .utility).async { try? Archivio.salva(m, id) } } }
        if quale == .mostri { apriMostri(sc, s); return }
        do { if modelli == nil { modelli = try Modelli() } } catch { errore = "Non riesco a caricare il soldato: \(error)"; return }
        sc.disegna(nil); tavola = nil; cercaTerra = false; comincia()
    }
    /// da qui disegna la pagina del gioco: la sessione resta la stessa, quindi muri e varchi stanno dove li hai segnati
    private func apriMostri(_ sc: Scena, _ s: ARSession) {
        giro?.cancel(); giro = nil; cercaTerra = false; tavola = nil; mirato = nil; miraVa = false; avviso = nil; sc.sgombra(); sc.disegna(nil); suoni.accendi(); suoni.ferma()
        let m = Mostri(pianta) { [weak self] e in self?.menu(); if let e { self?.errore = e } }; mostri = m; schermo = .mostri
        orecchie.quadro = { [weak m] f in MainActor.assumeIsolated { m?.quadro(f) } }; s.run(Scena.ricetta(nil))
        // salvata la memoria della stanza non serve piu' cercare superfici: meno fatica, meno caldo
        Task { @MainActor [weak self] in try? await Task.sleep(nanoseconds: 4_000_000_000); guard let g = self, g.mostri === m, g.sessione === s else { return }; let c = ARWorldTrackingConfiguration(); c.planeDetection = []; c.environmentTexturing = .none; s.run(c) }
    }
    func comincia() {
        guard let sc = scena, let M = modelli else { return }; sc.sgombra(); var c = sc.occhio.p.piano; if let (a, b) = pianta.bordi, c.x < a.x || c.y < a.y || c.x > b.x || c.y > b.y { c = (a + b) / 2 }
        let st = Stanza(pianta, centro: c), p = Partita(st, M.mov, soldati: difficolta); sc.alza(st); sc.prepara(M.mov, M); partita = p; esito = nil; perso = 0; centro = false; tRosso = 0
        vita = Self.cuori(Partita.VITA); colpi = Self.CARICATORE; restanti = p.totale; ricarica = false; rosso = 0; freccia = nil; grilletto = false; cadenza = 0; suoni.accendi(); suoni.suona("radio", forza: 0.6); botta.prepare(); schermo = .gioca
    }
    private static func cuori(_ v: Float) -> Int { max(0, Int(v.rounded(.up))) }
    func ricaricaOra() { if !ricarica && colpi < Self.CARICATORE { ricarica = true; tRicarica = 1.4; suoni.suona("ferro", forza: 0.6) } }

    // MARK: ogni fotogramma
    private func passo(_ dt0: Float) {
        guard !ferma, let sc = scena, let f = sessione?.currentFrame else { return }; let dt = min(dt0, 0.1); var msg: String?, pronto = false, grave = true
        switch f.camera.trackingState {
        case .normal: pronto = true
        case .notAvailable: msg = "Un attimo…"
        case .limited(let r): switch r { case .relocalizing: msg = schermo == .ritrova ? "Cerco la stanza: inquadra il punto da cui hai cominciato" : "Torna a inquadrare la stanza dov'eri prima"; case .excessiveMotion: grave = false; msg = "Muovi più piano"; case .insufficientFeatures: grave = false; msg = "C'è poca luce, o il muro è troppo liscio"; default: msg = "Guardati intorno piano" } }
        // girarsi di scatto e' normale in una sparatoria: la partita si ferma solo se il telefono si perde davvero
        perso = pronto ? 0 : perso + dt; if schermo == .gioca && !grave && perso < 1.2 { pronto = true; msg = nil }
        if msg != avviso { avviso = msg }; let o = sc.occhio; if let l = f.lightEstimate { sc.luce(l.ambientIntensity) }; sc.anima(dt)
        switch schermo {
        case .segna: if pronto { mira(sc, dt, o) } else if mirato != nil { posa(sc) }
        case .ritrova: attesa += dt; if pronto && attesa > 0.6 { if mappa != nil { controlla() } else { aMano() } } else if attesa > 25 && !fermoTroppo { fermoTroppo = true }
        case .controlla: if cercaTerra && pronto { guarda += dt; if guarda > 0.4 { guarda = 0; if let y = sc.pavimento(), abs(y - pianta.terra) > 0.01 { pianta.terra = y; sc.terra = y } } }
        case .gioca: if pronto { gioca(dt, sc, o.p, o.avanti, o.alto) } else { sc.attende(dt) }
        case .fine: cadono(dt, sc, o.p)
        default: break
        }
    }
    /// alza il pennello e spegne il mirino
    private func posa(_ sc: Scena) { mirato = nil; segni.dipingi(nil); if miraVa { miraVa = false }; sc.sposta(mirino: nil) }
    /// a che altezza e' quello che inquadri: dice se e' pavimento o un mobile. Costa, quindi una quindicina di volte al secondo
    private func quota(_ sc: Scena, _ c: CGPoint, _ occhio: Float, _ dt: Float) {
        func su(_ t: ARRaycastQuery.Target) -> Float? { sc.vista.raycast(from: c, allowing: t, alignment: .horizontal).first.map { $0.worldTransform.columns.3.y } }
        sopra = false; guard let y = su(.existingPlaneGeometry) ?? su(.estimatedPlane) else { return }
        if !pavimentoVisto { // il pavimento e' la superficie bassa: tavoli e letti non valgono
            if occhio - y > 0.75, occhio - y < 2.3 { stabile = abs(y - quotaPrima) < 0.05 ? stabile + dt : 0; quotaPrima = y; if stabile > 0.35 { pavimentoVisto = true; sc.terra = y; segni.terra = y; botta.impactOccurred() } }
        } else if y > sc.terra + 0.2 { sopra = true } else if segni.passo == .pavimento {
            if y < sc.terra - 0.12 && occhio - y < 2.3 { giu += dt; if giu > 0.5 { sc.terra = y; giu = 0; filo = nil; segue = false; sc.filo([]); segni.annulla(); segni.terra = y; ridisegna() } } else { giu = 0; if abs(y - sc.terra) < 0.12 { sc.terra += (y - sc.terra) * min(1, dt * 0.8) } }; segni.terra = sc.terra
        }
    }
    private func mira(_ sc: Scena, _ dt: Float, _ o: (p: V3, avanti: V3, alto: V3)) {
        let R = sc.vista.bounds; guard R.width > 1 else { return }; let c = CGPoint(x: R.midX, y: R.midY); var p: V2?, muro = false
        tQuota += dt; if tQuota > 0.065 { quota(sc, c, o.p.y + sc.terra, tQuota); tQuota = 0 }
        let intorno = segni.passo == .pavimento && !aColori || segni.passo == .muri // seguendo i muri si punta alla base anche attraverso un divano
        if pavimentoVisto && (!sopra || intorno), let r = sc.vista.ray(through: c), r.direction.y < -0.12 { let t = (sc.terra - r.origin.y) / r.direction.y; if t > 0 && t < (intorno ? 7 : 5) { p = V2(r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t) } }
        if sulMobile != (sopra && !intorno) { sulMobile.toggle() }
        if let q = p, segni.passo == .pavimento, Muri.inMezzo(o.p.piano, q, segni.blocchi) { p = nil; muro = true }; if sulMuro != muro { sulMuro = muro }
        if pavimentoVisto && (segni.passo == .pavimento || segni.passo == .muri) { guarda += dt; if guarda > 0.35 { guarda = 0; let (C, M) = sc.superfici(); segni.contorni = C; if filo == nil, segni.vediMobili(sc.rialzi()) { ridisegna(pazienza: true) }; if filo == nil, segni.vedi(M) { ridisegna(pazienza: true) } } }
        if segni.passo == .pavimento && !aColori { storto = max(0, storto - dt); tVivi += dt; if let F = filo, tVivi > 0.35 { tVivi = 0; var P = Pianta(); P.muri = Giro.vivi(F); if sc.disegna(P, bassa: true, pazienza: true) > 0 { tocco.impactOccurred() }; aggiorna(); if storto == 0 && Giro.tornato(F) { chiudi() } } }
        if segni.passo == .pavimento && pavimentoVisto && aColori {
            pennello += dt; ridipingi += dt; if p == nil { if mirato != nil { segni.dipingi(nil) } } else if pennello > 0.03 { pennello = 0; segni.dipingi(p, da: o.p.piano) }
            if ridipingi > 0.12 && segni.caselle.count != vecchie { ridipingi = 0; vecchie = segni.caselle.count; sc.tappeto(segni.pavimento); aggiorna() }
        }
        if let p, var F = filo { let n = F.count, buono = Giro.allunga(&F, p); if F.count != n { filo = F; sc.filo(F) }; if saltato == buono { saltato = !buono; if saltato { ferita.notificationOccurred(.warning) } } } else if filo == nil && saltato { saltato = false }
        if segni.passo == .muri { tTavola += dt; if tTavola > 0.1 { tTavola = 0; let a = o.avanti.piano, v = a.lungo > 0.3 ? a : o.alto.piano; telefono.sta(o.p.piano, v.unitario) } } // col telefono puntato a terra conta la sua cima
        mirato = p; if miraVa != (p != nil) { miraVa = p != nil }; sc.sposta(mirino: p)
    }
    private func gioca(_ dt: Float, _ sc: Scena, _ o: V3, _ avanti: V3, _ alto: V3) {
        guard let p = partita else { return }
        suoni.orecchio(o, avanti: avanti, alto: alto); if centro { tCentro -= dt; if tCentro <= 0 { centro = false } }
        if tRosso > 0 { tRosso -= dt; if tRosso <= 0 { withAnimation(.easeOut(duration: 0.6)) { rosso = 0 } } }
        if let e = esito { cadono(dt, sc, o); esito = (e.vinta, e.tra - dt); if e.tra <= dt { esito = nil; schermo = .fine(vinta: e.vinta) }; return } // prima si vede cadere l'ultimo
        cadenza -= dt; if ricarica { tRicarica -= dt; if tRicarica <= 0 { ricarica = false; colpi = Self.CARICATORE; suoni.suona("vuoto") } }
        if grilletto && !ricarica && cadenza <= 0 { if colpi > 0 { cadenza = 0.13; colpi -= 1; spara(sc, p, o, avanti, alto) } else { cadenza = 0.3; suoni.suona("vuoto"); ricaricaOra() } }
        for x in p.passo(dt, occhio: o, verso: avanti) {
            switch x {
            case .entra(let n): if let M = modelli { sc.entra(n, M) }; suoni.suona("radio", n.s.fuori(V3(0, 1.4, 0)), forza: 0.7)
            case .sparo(let n, let colpito, let d): sc.sparo(n, verso: d); suoni.suona("sparo", n.s.bocca); if colpito { rosso = 1; tRosso = 0.08; ferita.notificationOccurred(.error) } else { suoni.suona("fischio", o + d.croce(.su).unitario * 0.4, forza: 0.7) }
            case .evento(let n, let e): rumore(n, e)
            case .sparisce(let n): sc.esce(n)
            case .vinta: esito = (true, 1.6); grilletto = false
            case .persa: esito = (false, 0.5); grilletto = false
            }
        }
        sc.passo(dt, o); let v = Self.cuori(p.vita), r = p.totale - p.abbattuti; if v != vita { if v > vita { tocco.impactOccurred() }; vita = v }; if r != restanti { restanti = r }
        tFreccia += dt; if tFreccia > 0.1 { tFreccia = 0; indica(p, o, avanti, alto) }
    }
    private func rumore(_ n: Nemico, _ e: Soldato.Evento) { if e != .arrivato { suoni.suona(e.rawValue, n.s.pos, forza: e == .passo ? 0.8 : 1) } }
    /// a partita finita chi e' colpito finisce di cadere, chi e' in piedi si ferma
    private func cadono(_ dt: Float, _ sc: Scena, _ o: V3) {
        for n in partita?.nemici ?? [] { if !n.s.caduto { n.s.ferma() }; n.s.passo(dt, occhio: o); let E = n.s.eventi; n.s.eventi = []; for e in E { rumore(n, e) } }; sc.passo(dt, o)
    }
    private func spara(_ sc: Scena, _ p: Partita, _ o: V3, _ d: V3, _ alto: V3) {
        botta.impactOccurred(); suoni.suona("mio", forza: 0.8); let (e, fine) = p.spara(da: o, verso: d); sc.scia(o + d * 0.5 - alto * 0.12, fine)
        if let e { suoni.suona(e.testa ? "elmo" : "corpo", e.punto); tCentro = 0.12; if !centro { centro = true } } else { sc.scintilla(fine - d * 0.02) }
    }
    /// se il soldato piu' vicino e' fuori dallo schermo, una freccia dice da che parte girarsi
    private func indica(_ p: Partita, _ o: V3, _ a: V3, _ u: V3) {
        var f: Double?; if let n = p.nemici.filter({ !$0.s.caduto }).min(by: { $0.s.pos.dista(o) < $1.s.pos.dista(o) }) {
            let q = n.s.fuori(V3(0, 1.1, 0)) - o, lato = a.croce(u), z = q.per(a), x = q.per(lato), y = q.per(u); if z < 0 || abs(x) > z * 0.42 || abs(y) > z * 0.85 { f = (Double(atan2(x, y)) * 18 / .pi).rounded() * 10 } }
        if f != freccia { freccia = f }
    }
}
