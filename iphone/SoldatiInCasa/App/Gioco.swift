// Il regista: passa da una schermata all'altra e fa andare avanti la partita a ogni fotogramma.
import ARKit
import AVFoundation
import Combine
import RealityKit
import RoomPlan
import SwiftUI
import UIKit

@MainActor final class Gioco: ObservableObject {
    enum Schermo: Equatable { case menu, scansione, elabora, segna, ritrova, controlla, gioca, fine(vinta: Bool) }
    static let CARICATORE = 30
    @Published var schermo = Schermo.menu; @Published var stanze: [Salvata] = Archivio.tutte(); @Published var errore: String?; @Published var avviso: String?
    @Published var pianta = Pianta(); @Published var segni = Segnatura(); @Published var tipo = Mobile.Tipo.divano; @Published var miraVa = false; @Published var pavimentoVisto = false; @Published var sulMobile = false; @Published var sulMuro = false; @Published var fermoTroppo = false
    @Published var vita = 5; @Published var colpi = Gioco.CARICATORE; @Published var restanti = 0; @Published var ricarica = false; @Published var rosso = 0.0; @Published var freccia: Double?; @Published var centro = false
    let difficolta = 10
    private(set) var scena: Scena?; private(set) var vistaScansione: RoomCaptureView?; private let ascolto = AscoltoScansione(), suoni = Suoni()
    private var sessione: ARSession?, modelli: Modelli?, partita: Partita?, giro: Cancellable?, aperta: UUID?, mappa: ARWorldMap?, mirato: V2?, attesa: Float = 0, cadenza: Float = 0, tRicarica: Float = 0, nuova = false, giroScansione = 0, stabile: Float = 0, giu: Float = 0, quotaPrima: Float = 99, vecchie = 0, ridipingi: Float = 0, guarda: Float = 0
    var grilletto = false
    private let botta = UIImpactFeedbackGenerator(style: .heavy), ferita = UINotificationFeedbackGenerator()

    var scansiona: Bool { RoomCaptureSession.isSupported }

    // MARK: accendere e spegnere
    private func apri(_ poi: @escaping @MainActor () -> Void) {
        AVCaptureDevice.requestAccess(for: .video) { si in Task { @MainActor in
            guard si else { self.errore = "Il gioco ha bisogno della fotocamera. Accendila in Impostazioni, Soldati in casa."; return }
            guard ARWorldTrackingConfiguration.isSupported else { self.errore = "Questo telefono non regge la realtà aumentata."; return }
            self.spegni(); UIApplication.shared.isIdleTimerDisabled = true; poi()
        } }
    }
    private func spegni() {
        giroScansione += 1; vistaScansione?.captureSession.stop(); vistaScansione = nil; giro?.cancel(); giro = nil; scena?.sgombra(); scena = nil; sessione?.pause(); sessione = nil; partita = nil; mappa = nil; avviso = nil; grilletto = false; mirato = nil; suoni.ferma(); UIApplication.shared.isIdleTimerDisabled = false
    }
    func menu() { spegni(); stanze = Archivio.tutte(); schermo = .menu }
    /// stessa sessione della scansione, senza azzerarla: cosi' i muri restano dove sono stati visti
    private func accendi(_ s: ARSession, mappa m: ARWorldMap? = nil, daCapo: Bool) {
        let sc = Scena(s); scena = sc; s.run(Scena.ricetta(m), options: daCapo ? [.resetTracking, .removeExistingAnchors] : [])
        giro = sc.vista.scene.subscribe(to: SceneEvents.Update.self) { [weak self] e in let dt = Float(e.deltaTime); MainActor.assumeIsolated { self?.passo(dt) } }
    }

    // MARK: una stanza nuova
    func nuovaStanza(aMano: Bool = false) {
        apri { [self] in
            nuova = true; aperta = nil; pianta = Pianta(); let s = ARSession(); sessione = s
            if scansiona && !aMano {
                let v = RoomCaptureView(frame: UIScreen.main.bounds, arSession: s), g = giroScansione; ascolto.finito = { [weak self] r, e in MainActor.assumeIsolated { if self?.giroScansione == g { self?.scansionata(r, e) } } }
                v.delegate = ascolto; vistaScansione = v; schermo = .scansione; v.captureSession.run(configuration: RoomCaptureSession.Configuration())
            } else { segni = Segnatura(); pavimentoVisto = false; stabile = 0; giu = 0; quotaPrima = 99; vecchie = 0; sulMobile = false; accendi(s, daCapo: true); schermo = .segna }
        }
    }
    func finisciScansione() { guard schermo == .scansione else { return }; schermo = .elabora; vistaScansione?.captureSession.stop(pauseARSession: false) }
    private func scansionata(_ r: CapturedRoom?, _ e: Error?) {
        guard schermo == .elabora || schermo == .scansione, let s = sessione else { return }
        guard let r, r.walls.count >= 2 else { menu(); errore = "Non ho visto abbastanza muri. Riprova girando piano per la stanza, con la luce accesa."; return }
        pianta = Pianta(r); vistaScansione = nil; accendi(s, daCapo: false); controlla()
    }
    func punto() {
        guard schermo == .segna, let sc = scena, let p = mirato else { return }
        if segni.segna(p, tipo: tipo, da: sc.occhio.p.piano) { botta.impactOccurred() } else { ferita.notificationOccurred(.warning) }; ridisegna()
    }
    func togliMuro() { guard let o = scena?.occhio else { return }; if segni.togliMuro(da: o.p.piano, verso: o.avanti.piano) { botta.impactOccurred() } else { ferita.notificationOccurred(.warning) }; ridisegna() }
    func annulla() { segni.annulla(); ridisegna() }
    func avanti() { segni.avanti(); ridisegna() }
    /// la stanza segnata e' gia' quella che vedi: si gioca subito
    func pronta() { guard schermo == .segna, segni.siVaAvanti, segni.passo != .pavimento, segni.passo != .muri else { return }; pianta = segni.pianta; let usati = Set(stanze.map { $0.pianta.nome }); gioca(nome: (1...).lazy.map { "Stanza \($0)" }.first { !usati.contains($0) }!) }
    private func ridisegna() { scena?.disegna(segni.pianta, mira: mirato, primo: segni.primo) }

    // MARK: una stanza gia' salvata
    func riapri(_ x: Salvata) {
        apri { [self] in nuova = false; aperta = x.id; pianta = x.pianta; mappa = Archivio.mappa(x.id); let s = ARSession(); sessione = s; attesa = 0; fermoTroppo = mappa == nil; accendi(s, mappa: mappa, daCapo: true); schermo = .ritrova }
    }
    func butta(_ x: Salvata) { Archivio.butta(x.id); stanze = Archivio.tutte() }
    /// la stanza non si ritrova da sola: si parte con la pianta davanti a te e la si sposta a mano
    func aMano() {
        guard let s = sessione, let sc = scena else { return }; if mappa != nil { mappa = nil; s.run(Scena.ricetta(nil), options: [.resetTracking, .removeExistingAnchors]) }
        let o = sc.vista.cameraTransform; if let (a, b) = pianta.bordi { pianta.muovi(V2(o.translation.x, o.translation.z) - (a + b) / 2) }; pianta.terra = o.translation.y - 1.3; controlla()
    }
    func controlla() { scena?.terra = pianta.terra; scena?.disegna(pianta); schermo = .controlla }
    /// trascinamento col dito: dx a destra, dy verso il basso, in punti dello schermo
    func trascina(_ dx: CGFloat, _ dy: CGFloat) { guard let sc = scena else { return }; let a = sc.occhio.avanti, f = V2(a.x, a.z).unitario, d = V2(-f.y, f.x); pianta.muovi((d * Float(dx) - f * Float(dy)) * 0.004); sc.disegna(pianta) }
    func gira(_ gradi: Float) { guard let sc = scena else { return }; pianta.muovi(V2(0, 0), giro: gradi * .pi / 180, intorno: sc.occhio.p.piano); sc.disegna(pianta) }
    func alza(_ d: Float) { pianta.terra += d; scena?.terra = pianta.terra }

    // MARK: la partita
    func gioca(nome: String) {
        guard let sc = scena, let s = sessione else { return }; let n = nome.trimmingCharacters(in: .whitespaces); pianta.nome = n.isEmpty ? "Stanza" : n
        let x = Salvata(id: aperta ?? UUID(), pianta: pianta), conMappa = nuova || mappa == nil; aperta = x.id; nuova = false
        do { try Archivio.salva(x) } catch { errore = "Non riesco a salvare la stanza: \(error.localizedDescription)" }
        if conMappa { s.getCurrentWorldMap { m, _ in Task { @MainActor in if let m { try? Archivio.salva(m, x.id) } } } }
        do { if modelli == nil { modelli = try Modelli() } } catch { errore = "Non riesco a caricare il soldato: \(error)"; return }
        sc.disegna(nil); comincia()
    }
    func comincia() {
        guard let sc = scena, let M = modelli else { return }; sc.sgombra(); var c = sc.occhio.p.piano; if let (a, b) = pianta.bordi, c.x < a.x || c.y < a.y || c.x > b.x || c.y > b.y { c = (a + b) / 2 }
        let st = Stanza(pianta, centro: c), p = Partita(st, M.mov, soldati: difficolta); sc.alza(st); partita = p
        vita = Int(Partita.VITA); colpi = Self.CARICATORE; restanti = p.totale; ricarica = false; rosso = 0; freccia = nil; grilletto = false; cadenza = 0; suoni.accendi(); suoni.suona("radio", forza: 0.6); botta.prepare(); schermo = .gioca
    }
    func ricaricaOra() { if !ricarica && colpi < Self.CARICATORE { ricarica = true; tRicarica = 1.4; suoni.suona("ferro", forza: 0.6) } }

    // MARK: ogni fotogramma
    private func passo(_ dt: Float) {
        guard let sc = scena, let f = sessione?.currentFrame else { return }; var msg: String?, pronto = false
        switch f.camera.trackingState {
        case .normal: pronto = true
        case .notAvailable: msg = "Un attimo…"
        case .limited(let r): switch r { case .relocalizing: msg = "Cerco la stanza: inquadra il punto da cui hai cominciato"; case .excessiveMotion: msg = "Muovi più piano"; case .insufficientFeatures: msg = "C'è poca luce, o il muro è troppo liscio"; default: msg = "Guardati intorno piano" } }
        if msg != avviso { avviso = msg }; let o = sc.occhio; if let l = f.lightEstimate { sc.luce(l.ambientIntensity) }
        switch schermo {
        case .segna: if pronto { mira(sc, dt) } else { segni.dipingi(nil) }
        case .ritrova: attesa += dt; if pronto && attesa > 0.6 { if mappa != nil { controlla() } else { aMano() } } else if attesa > 25 && !fermoTroppo { fermoTroppo = true }
        case .gioca: gioca(dt, sc, o.p, o.avanti, o.alto, pronto)
        default: if case .fine = schermo { sc.passo(dt, o.p) }
        }
    }
    private func mira(_ sc: Scena, _ dt: Float) {
        let c = CGPoint(x: sc.vista.bounds.midX, y: sc.vista.bounds.midY), occhio = sc.vista.cameraTransform.translation.y; var p: V2?, sopra = false, muro = false
        func quota(_ t: ARRaycastQuery.Target) -> Float? { sc.vista.raycast(from: c, allowing: t, alignment: .horizontal).first.map { $0.worldTransform.columns.3.y } }
        let y = quota(.existingPlaneGeometry) ?? quota(.estimatedPlane)
        if !pavimentoVisto { // il pavimento e' la superficie bassa: tavoli e letti non valgono
            if let y, occhio - y > 0.75, occhio - y < 2.3 { stabile = abs(y - quotaPrima) < 0.05 ? stabile + dt : 0; quotaPrima = y; if stabile > 0.35 { pavimentoVisto = true; sc.terra = y; segni.terra = y; botta.impactOccurred() } }
        } else {
            if let y { if y > sc.terra + 0.2 { sopra = true } else if segni.passo == .pavimento { if y < sc.terra - 0.12 && occhio - y < 2.3 { giu += dt; if giu > 0.5 { sc.terra = y; giu = 0; segni.annulla(); vecchie = -1 } } else { giu = 0; if abs(y - sc.terra) < 0.12 { sc.terra += (y - sc.terra) * min(1, dt * 0.8) } }; segni.terra = sc.terra } }
            if !sopra, let r = sc.vista.ray(through: c), r.direction.y < -0.12 { let t = (sc.terra - r.origin.y) / r.direction.y; if t > 0 && t < 5 { p = V2(r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t) } }
        }
        if sulMobile != sopra { sulMobile = sopra }
        if let q = p, segni.passo == .pavimento, Muri.inMezzo(sc.occhio.p.piano, q, segni.muri) { p = nil; muro = true }; if sulMuro != muro { sulMuro = muro }
        if pavimentoVisto && (segni.passo == .pavimento || segni.passo == .muri) { guarda += dt; if guarda > 0.35 { guarda = 0; let (C, M) = sc.superfici(); segni.contorni = C; let prima = segni.muri.count; if segni.vedi(M) { ridisegna(); if segni.muri.count > prima { UIImpactFeedbackGenerator(style: .light).impactOccurred() } } } }
        if segni.passo == .pavimento && pavimentoVisto { segni.dipingi(p, da: sc.occhio.p.piano); ridipingi += dt; if segni.caselle.count != vecchie && ridipingi > 0.12 { ridipingi = 0; vecchie = segni.caselle.count; sc.tappeto(segni.pavimento) } }
        mirato = p; if miraVa != (p != nil) { miraVa = p != nil }; sc.sposta(mirino: p)
    }
    private func gioca(_ dt: Float, _ sc: Scena, _ o: V3, _ avanti: V3, _ alto: V3, _ pronto: Bool) {
        guard let p = partita, pronto else { return } // se il telefono perde la stanza, la partita aspetta
        suoni.orecchio(o, avanti: avanti, alto: alto); if rosso > 0 { rosso = max(0, rosso - Double(dt) * 1.6) }
        cadenza -= dt; if ricarica { tRicarica -= dt; if tRicarica <= 0 { ricarica = false; colpi = Self.CARICATORE; suoni.suona("vuoto") } }
        if grilletto && !ricarica && cadenza <= 0 { if colpi > 0 { cadenza = 0.13; colpi -= 1; spara(sc, p, o, avanti, alto) } else { cadenza = 0.3; suoni.suona("vuoto"); ricaricaOra() } }
        for x in p.passo(dt, occhio: o, verso: avanti) {
            switch x {
            case .entra(let n): if let M = modelli { sc.entra(n, M) }; suoni.suona("radio", n.s.fuori(V3(0, 1.4, 0)), forza: 0.7)
            case .sparo(let n, let colpito, let d): sc.sparo(n, verso: d); suoni.suona("sparo", n.s.bocca); if colpito { rosso = 1; ferita.notificationOccurred(.error) } else { suoni.suona("fischio", o + d.croce(.su).unitario * 0.4, forza: 0.7) }
            case .evento(let n, let e): if e != .arrivato { suoni.suona(e.rawValue, n.s.pos, forza: e == .passo ? 0.8 : 1) }
            case .sparisce(let n): sc.esce(n)
            case .vinta: schermo = .fine(vinta: true); grilletto = false
            case .persa: schermo = .fine(vinta: false); grilletto = false
            }
        }
        sc.passo(dt, o); let v = max(0, Int(p.vita)), r = p.totale - p.abbattuti; if v != vita { vita = v }; if r != restanti { restanti = r }; indica(p, o, avanti, alto)
    }
    private func spara(_ sc: Scena, _ p: Partita, _ o: V3, _ d: V3, _ alto: V3) {
        botta.impactOccurred(); suoni.suona("mio", forza: 0.8); let (e, fine) = p.spara(da: o, verso: d); sc.scia(o + d * 0.5 - alto * 0.12, fine)
        if let e { suoni.suona(e.testa ? "elmo" : "corpo", e.punto); centro = true; Task { try? await Task.sleep(nanoseconds: 120_000_000); self.centro = false } } else { sc.scintilla(fine - d * 0.02) }
    }
    /// se il soldato piu' vicino e' fuori dallo schermo, una freccia dice da che parte girarsi
    private func indica(_ p: Partita, _ o: V3, _ a: V3, _ u: V3) {
        var f: Double?; if let n = p.nemici.filter({ !$0.s.caduto }).min(by: { $0.s.pos.dista(o) < $1.s.pos.dista(o) }) {
            let q = n.s.fuori(V3(0, 1.1, 0)) - o, lato = a.croce(u), z = q.per(a), x = q.per(lato), y = q.per(u); if z < 0 || abs(x) > z * 0.42 || abs(y) > z * 0.85 { f = (Double(atan2(x, y)) * 18 / .pi).rounded() * 10 } }
        if f != freccia { freccia = f }
    }
}
