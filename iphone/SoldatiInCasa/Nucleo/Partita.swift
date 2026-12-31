// La partita: chi entra, da quale porta, dove si ripara, quando spara. Non sa niente di telecamera o grafica.
import Foundation

final class Nemico {
    /// scatto = si sposta di lato tenendoti sotto mira
    enum Fase { case entra, corre, scatto, basso, su, punta, raffica, fuori }
    let s: Soldato; let id = UUID(); var fase = Fase.entra, t: Float = 0, colpi = 0, tappe: [V2] = [], riparo: Stanza.Riparo?, giri = 0, mirino = V3(0, 0, 0), fermoDa: Float = 0, meglio: Float = 99, arrivo: V2?
    /// sotto = da quanto lo stai mirando; schiva, volo = pause tra una schivata e l'altra, tra una raffica in corsa e l'altra
    var sotto: Float = 0, schiva: Float = 0.6, volo: Float = 0.3, inVolo = 0, colpito = false
    /// fisso = da quanto la mira non ti segue piu'; sosta = da quanto non si sposta; via = pausa tra un allontanamento e l'altro
    var fisso: Float = 0, sosta: Float = 0, luogo = V2(0, 0), via: Float = 0
    init(_ s: Soldato) { self.s = s; s.rapido = 1.7; s.vita = 4 }
}
final class Partita {
    enum Fatto { case entra(Nemico), sparo(Nemico, colpito: Bool, verso: V3), evento(Nemico, Soldato.Evento), sparisce(Nemico), vinta, persa }
    struct Esito { let nemico: Nemico; let testa: Bool, fuori: Bool; let punto: V3 }
    let stanza: Stanza, mov: Movimenti; private(set) var nemici: [Nemico] = [], daEntrare: Int, abbattuti = 0, vita: Float = 5, finita = false, t: Float = 0; let totale: Int
    private var attesa: Float = 0.8, protetto: Float = 0, calma: Float = 0, esposto: Float = 0, fortuna: Float = 1, ampia: Float = 1; var caso: () -> Float = { Float.random(in: 0..<1) }
    static let VITA: Float = 5
    /// secondi sotto tiro tra una ferita e l'altra (all'inizio, e quanti in meno verso la fine); dopo quanti secondi di calma si guarisce, e ogni quanto
    private static let TREGUA: Float = 5.65, FINALE: Float = 2.3, CALMA: Float = 6, CURA: Float = 3
    /// AVVISO = quanto tempo hai per spostarti da quando un soldato blocca la mira: prima non puo' colpirti. VMAX = nessuno si sposta piu' veloce
    static let AVVISO: Float = 0.52, VMAX: Float = 3.2, LARGO: Float = 0.6
    /// lo stesso caso, nella forma che serve per pescare da un elenco
    private struct Dado: RandomNumberGenerator { var f: () -> Float; mutating func next() -> UInt64 { UInt64(f() * 65535) << 48 | UInt64(f() * 65535) << 32 | UInt64(f() * 65535) << 16 | UInt64(f() * 65535) } }
    private var dado: Dado { get { Dado(f: caso) } set {} }

    /// piu' sei ferito, meno ci prendono
    private let PIETA: [Float] = [1.5, 1.5, 1.25, 1.05, 1, 0.9]

    init(_ st: Stanza, _ m: Movimenti, soldati: Int = 10) { stanza = st; mov = m; totale = soldati; daEntrare = soldati; ampia = powf(limita(st.metriQuadri / 12, 0.2, 2), 0.1) }
    var inPiedi: Int { nemici.filter { !$0.s.caduto }.count }
    private func tra(_ a: Float, _ b: Float) -> Float { a + (b - a) * caso() }

    /// verso = dove guarda chi gioca: se lo tieni nel mirino, il soldato scatta di lato
    func passo(_ dt: Float, occhio: V3, verso: V3? = nil) -> [Fatto] {
        if finita { return [] }; var F: [Fatto] = []; t += dt; attesa -= dt; protetto -= dt; if calma > Self.CALMA && vita < Self.VITA && t < 150 { vita += 1; calma = Self.CALMA - Self.CURA } // al riparo si riprende fiato
        let mq = stanza.metriQuadri, insieme = abbattuti < 1 || mq < 5 ? 1 : abbattuti < 4 || mq < 14 ? 2 : 3; if daEntrare > 0 && inPiedi < insieme && attesa <= 0 { let n = nasce(occhio); nemici.append(n); daEntrare -= 1; attesa = tra(0.7, 1.8); F.append(.entra(n)) }
        // il tempo in cui puoi essere colpito conta solo quando hai qualcuno davanti: cosi' una stanza piena di ripari non e' piu' dura di una vuota
        if nemici.contains(where: { !$0.s.caduto && $0.fase != .entra && stanza.visuale(occhio, $0.s.pos + V3(0, 1.25, 0)) > 0.95 }) { esposto += dt; calma += dt * 0.25 } else { calma += dt }
        for n in nemici {
            let prima = n.s.pos; n.t -= dt; n.fisso += dt; n.via -= dt; if n.s.caduto { n.fase = .fuori } else { F += pensa(n, dt, occhio); if let v = verso { sente(n, dt, occhio, v) }; if n.fase != .entra { stacca(n, occhio) } }
            n.s.acquattato = n.fase == .basso; n.s.passo(dt, occhio: occhio); if !n.s.caduto { striscia(n, prima); if n.fase != .entra { scosta(n, prima, dt, occhio) } }
            let q = n.s.pos.piano; if q.dista(n.luogo) > 0.5 { n.luogo = q; n.sosta = 0 } else { n.sosta += dt }
            let E = n.s.eventi; n.s.eventi = []; F += E.map { .evento(n, $0) }; if n.fase == .fuori && n.t < 0 { F.append(.sparisce(n)) } }
        nemici.removeAll { $0.fase == .fuori && $0.t < 0 }
        if vita <= 0 { finita = true; F.append(.persa) } else if daEntrare == 0 && inPiedi == 0 && abbattuti == totale { finita = true; F.append(.vinta) }
        return F
    }
    /// correndo non si taglia l'angolo di un mobile: ci si striscia contro
    private func striscia(_ n: Nemico, _ prima: V3) {
        let q = n.s.pos; if stanza.siCammina(q.piano) || !stanza.siCammina(prima.piano) { return }
        for p in [V3(q.x, q.y, prima.z), V3(prima.x, q.y, q.z)] where stanza.siCammina(p.piano) && p.dista(prima) > 0.3 * q.dista(prima) { n.s.pos = p; return }
        // in un passaggio stretto il corpo sbanda: si segue la linea della strada, che e' libera
        n.s.pos = prima; if let t = n.tappe.first { let d = t - prima.piano, l = d.lungo, p = prima.piano + d * min(1, q.dista(prima) * 0.7 / max(l, 1e-3)); if stanza.siCammina(p) { n.s.pos = p.alto(0) } }
    }
    /// tiene i piedi fuori da muri e mobili, lontano da te e dagli altri, senza mai fare salti
    private func scosta(_ n: Nemico, _ prima: V3, _ dt: Float, _ occhio: V3) {
        let da = prima.piano; var p = n.s.pos.piano
        // via = verso opposto a chi da' fastidio; se li' c'e' un muro si scivola di lato
        func spingi(_ via: V2, _ m: Float) { let l = V2(-via.y, via.x); for v in [via, (via + l).unitario, (via - l).unitario, l, -l] { let q = p + v * m; if stanza.siCammina(q) { p = q; return } } }
        let o = occhio.piano; var d = p - o, l = d.lungo; if l < 1.05 && l < da.dista(o) && da.dista(o) > 0.85 { let m = p - da, u = d.unitario, q = da + (m - u * min(0, m.per(u))); p = stanza.siCammina(q) ? q : da; d = p - o; l = d.lungo } // verso di te non viene: ti gira intorno
        if l < 1.05 { spingi(l > 0.01 ? d / l : V2(1, 0), min(1.05 - l, dt * 2.4)) }
        for a in nemici where a !== n && !a.s.caduto { let o = a.s.pos.piano; var d = p - o; let l = d.lungo; if l >= Self.LARGO { continue }; if l < 0.01 { d = V2(1, 0) }; let u = d.unitario
            if l < 0.5 && l < da.dista(o) { let m = p - da, q = da + (m - u * min(0, m.per(u))); p = stanza.siCammina(q) ? q : da }; spingi(u, min(Self.LARGO - l, dt * 1.6)) } // non si passa attraverso un compagno: ci si gira intorno
        if !stanza.siCammina(p), let v = stanza.vicina(p, entro: 0.7) { let d = v - p, l = d.lungo; p += d * min(1, dt * 2.5 / max(l, 1e-3)) }
        let m = p - da, k = m.lungo, x = Self.VMAX * dt; if k > x { let q = da + m * (x / k); p = stanza.siCammina(q) || !stanza.siCammina(da) ? q : da }; n.s.pos = p.alto(0)
    }
    /// se gli vai addosso non resta li' a guardarti: si stacca e cerca un altro posto
    private func stacca(_ n: Nemico, _ occhio: V3) {
        let d = n.s.pos.piano.dista(occhio.piano); if n.via > 0 || n.fase == .scatto { return }
        if n.fase == .corre { if let p = n.tappe.first, d < 1.3, distaSegmento(occhio.piano, n.s.pos.piano, p) < min(0.75, d - 0.1) { n.via = 1; cambia(n, occhio) }; return } // gli hai tagliato la strada
        if d > 1.35 { return }; n.via = 1 // se non c'e' un posto piu' lontano, resta e spara
        if stanza.posto(da: occhio, caso, { $0.dista(occhio.piano) > d + 0.4 }) != nil { cambia(n, occhio) }
    }
    /// in ginocchio li' dietro non ti vede e non lo vedi
    private func coperto(_ n: Nemico, _ occhio: V3) -> Bool { n.riparo != nil && stanza.visuale(occhio, n.s.pos + V3(0, 0.7, 0)) < 0.98 }
    /// se lo tieni sotto mira o lo ferisci, non resta li' ad aspettare
    private func sente(_ n: Nemico, _ dt: Float, _ occhio: V3, _ verso: V3) {
        n.schiva -= dt; let c = n.s.fuori(n.s.osso("Spine2")) - occhio, t = c.per(verso), d = (c - verso * t).lungo; n.sotto = t > 0 && d < 0.32 ? n.sotto + dt : 0
        if n.colpito { n.colpito = false; if n.fase == .entra || n.fase == .basso { return }; if caso() < 0.5 || !scarta(n, occhio) { cambia(n, occhio) }; n.schiva = tra(1, 1.8); return }
        if n.sotto > 0.3 && n.schiva <= 0 && (n.fase == .punta || (n.fase == .raffica && n.colpi == 0)) { n.schiva = tra(1, 2); if coperto(n, occhio) && caso() < 0.6 { giu(n) } else if caso() < 0.85 { _ = scarta(n, occhio) } }
    }
    private func giu(_ n: Nemico) { n.s.vuoleMira = false; n.s.inginocchia(); n.fase = .basso; n.t = tra(0.3, 0.8) }
    /// uno scatto di lato, fino a un metro e mezzo, senza toglierti il mirino di dosso
    private func scarta(_ n: Nemico, _ occhio: V3) -> Bool {
        let qui = n.s.pos.piano, v = (occhio.piano - qui).unitario, l = V2(-v.y, v.x), s: Float = caso() < 0.5 ? 1 : -1
        for d in [Float(1.5), 1.1, 0.75] { for k in [s, -s] { let q = qui + l * (d * k) + v * ((caso() - 0.5) * 0.8); if !stanza.siCammina(q) || q.dista(occhio.piano) < 1.3 || nemici.contains(where: { $0 !== n && !$0.s.caduto && $0.s.pos.piano.dista(q) < 0.8 }) { continue }; let p = stanza.strada(qui, q); if p.count != 1 { continue }
            n.tappe = p; n.fase = .scatto; n.meglio = 99; n.t = 2; n.riparo = nil; n.s.vuoleMira = true; n.fermoDa = 0; return true } }
        return false
    }
    /// un colpo del soldato. precisione = quanto e' probabile che ti prenda, se sei rimasto fermo
    private func fuoco(_ n: Nemico, _ occhio: V3, _ precisione: Float) -> [Fatto] {
        let s = n.s, b = s.bocca; if stanza.visuale(b, occhio) < 0.999 || stanza.visuale(s.pos + V3(0, b.y, 0), b) < 1 { return [] }
        let canna = Quat(asse: .su, s.dir).gira(s.armaQ.gira(.avanti)); if canna.per((occhio - b + canna * 0.5).unitario) < 0.97 || !s.spara() { return [] } // l'arma non e' ancora puntata
        let d = (n.mirino - b).unitario, scarta = (occhio - b - d * (occhio - b).per(d)).lungo, tregua = (Self.TREGUA - Self.FINALE * min(1, Float(abbattuti) / 7)) * PIETA[Int(limita(vita, 0, 5))] * fortuna * powf(limita(t / Float(abbattuti + 1) / 3, 0.8, 2.5), 1.1) * ampia * limita(1.7 - t / 130, 0.2, 1) // piu' tempo per abbattuto = piu' respiro a chi e' lento, ma dopo un minuto e mezzo si stringe: la partita finisce sempre
        if scarta >= 0.22 && esposto > tregua && n.fisso >= Self.AVVISO { esposto = max(0, esposto - 0.7) } // ti sei scansato in tempo: hai guadagnato un po' di respiro
        if scarta < 0.22 && protetto <= 0 && n.fisso >= Self.AVVISO && esposto > tregua && caso() < precisione { vita -= 1; protetto = 1.8; calma = 0; esposto = 0; fortuna = tra(0.45, 1.55); return [.sparo(n, colpito: true, verso: d)] }
        // chi sbaglia si vede: il colpo passa accanto, non attraverso
        let l = d.croce(.su).unitario, lontano = max(1, b.dista(occhio)), k = (0.3 + caso() * 0.45) * (caso() < 0.5 ? -1 : 1); return [.sparo(n, colpito: false, verso: scarta < 0.25 ? (d * lontano + l * k + V3(0, caso() * 0.3 - 0.05, 0)).unitario : d)]
    }
    private func nasce(_ occhio: V3) -> Nemico {
        let s = Soldato(mov); s.caso = caso; let n = Nemico(s)
        // la porta piu' lontana da chi gioca e' preferita, cosi' nessuno ti spunta addosso
        let E = stanza.entrate.sorted { $0.soglia.dista(occhio.piano) > $1.soglia.dista(occhio.piano) }, usate = Set(nemici.filter { $0.fase == .entra }.map { $0.arrivo ?? V2(0, 0) }), L = E.filter { !usate.contains($0.dentro) }
        if let e = L.first(where: { _ in caso() < 0.6 }) ?? L.last ?? E.first { let A = [e.fuori + e.lato, e.fuori - e.lato], q = A.min { stanza.visuale(occhio, $0.alto(1.2)) < stanza.visuale(occhio, $1.alto(1.2)) }!; s.pos = q.alto(0); let diritto = e.lato.lungo < 0.1; n.tappe = diritto ? [e.soglia, e.dentro] : [e.fuori, e.soglia, e.dentro]; n.arrivo = e.dentro; let v = n.tappe[0] - q; s.dir = atan2(v.x, v.y) }
        else if let p = (0..<4).compactMap({ _ in stanza.posto(da: occhio, caso) { p in !nemici.contains { !$0.s.caduto && $0.s.pos.piano.dista(p) < 1 } } }).max(by: { $0.dista(occhio.piano) < $1.dista(occhio.piano) }) { s.pos = p.alto(0); s.dir = atan2(occhio.x - p.x, occhio.z - p.y) } else { s.pos = V3(occhio.x, 0, occhio.z - 3) }
        s.sguardo = V3(0, 1.4, 3); n.t = 8; return n
    }
    private func cambia(_ n: Nemico, _ occhio: V3) {
        let altri = nemici.filter { $0 !== n && !$0.s.caduto }, presi = altri.compactMap { $0.riparo?.punto ?? $0.tappe.last ?? $0.s.pos.piano }, qui = n.s.pos.piano, o = occhio.piano, vicino = qui.dista(o) < 1.4
        func angolo(_ a: V2, _ b: V2) -> Float { acos(limita((a - o).unitario.per((b - o).unitario), -1, 1)) }
        func libero(_ p: V2) -> Bool { p.dista(qui) > 0.8 && !presi.contains { $0.dista(p) < 0.9 } && (!vicino || p.dista(o) > 1.7) }
        // due soldati cercano di prenderti da due parti, e chi cambia posto preferisce attraversarti la vista
        func fianco(_ p: V2) -> Float { (altri.map { min(1.3, angolo(p, $0.s.pos.piano)) }.min() ?? 0) + min(0.9, angolo(p, qui)) * 0.6 }
        let R = stanza.ripari(da: occhio).filter { libero($0.punto) }; n.riparo = nil; var dove: V2?
        if !R.isEmpty && caso() < 0.75 { let voti = R.map { ($0, $0.punto.dista(qui) * 0.35 + caso() * 1.6 - fianco($0.punto) * 1.4) }; let r = voti.min { $0.1 < $1.1 }!.0; n.riparo = r; dove = r.punto }
        var S = dove.map { stanza.strada(qui, $0, evita: o) } ?? []; if S.isEmpty || passa(S, qui, o) < 0.75 {
            n.riparo = nil; S = []; var meglio: Float = 0; let V = (0..<4).compactMap { _ in stanza.posto(da: occhio, caso, libero) }.map { ($0, fianco($0) - $0.dista(qui) * 0.12 + caso() * 0.4) }.sorted { $0.1 > $1.1 }
            for (p, _) in V { let q = stanza.strada(qui, p, evita: o); if q.isEmpty { continue }; let k = passa(q, qui, o); if k > meglio { S = q; meglio = k }; if k >= 0.75 { break } } // la strada che non ti passa addosso
            if meglio < 0.5 && vicino { S = [] } } // chiuso in un angolo: resta e spara
        n.tappe = S; n.meglio = 99; n.fase = .corre; n.t = 7; n.giri = 0; n.fermoDa = 0; n.s.vuoleMira = true
    }
    /// quanto ti passa vicino una strada, senza contare da dove parte
    private func passa(_ S: [V2], _ qui: V2, _ o: V2) -> Float { var a = qui, m: Float = 9; let d = qui.dista(o); for b in S { m = min(m, distaSegmento(o, a, b)); a = b }; return m >= d - 0.12 ? max(m, 1) : m }
    /// appena vede libera la tappa dopo, ci va diritto senza passare dalla prima
    private func taglia(_ n: Nemico, _ o: V2) -> Bool { let p = n.s.pos.piano, q = n.tappe[1]; return distaSegmento(o, p, q) > min(0.85, p.dista(o) - 0.05, q.dista(o) - 0.05) && stanza.dritta(p, q) }
    private func pensa(_ n: Nemico, _ dt: Float, _ occhio: V3) -> [Fatto] {
        let s = n.s; var F: [Fatto] = []
        switch n.fase {
        case .entra, .corre, .scatto:
            if s.basso != .su { if s.basso == .ginocchio { s.alza() }; break }
            if let p = n.tappe.first { let d = s.pos.piano.dista(p)
                if d < 0.12 && d > 0.03 && n.tappe.count > 1 && n.fase != .entra { let a = s.pos.piano, q = a.verso(p, min(1, dt * 1.2 / d)), u = dt * 1.2; if let k = [q, V2(a.x + limita(p.x - a.x, -u, u), a.y), V2(a.x, a.y + limita(p.y - a.y, -u, u))].first(where: { stanza.siCammina($0) && $0.dista(a) > 0.002 }) { s.pos = k.alto(0) } } // vicino a uno spigolo: prima ci si mette in linea
                if d < (n.tappe.count < 2 ? 0.16 : n.fase == .entra ? 0.32 : 0.035) || (n.tappe.count > 1 && n.fase != .entra && taglia(n, occhio.piano)) || (s.meta == nil && d < 0.2 && (n.tappe.count < 2 || n.fase == .entra)) { n.tappe.removeFirst(); n.meglio = 99; n.fermoDa = 0; if n.tappe.isEmpty { s.ferma() } }
                if let q = n.tappe.count > 1 && n.fase != .entra && s.pos.piano.dista(n.tappe[0]) < 0.12 ? n.tappe[1] : n.tappe.first, s.meta.map({ $0.piano.dista(q) > 0.01 }) ?? true {
                    // non rallenta a ogni svolta, solo a quelle strette
                    var poi: Float = 0; if n.tappe.count > 1 && q == n.tappe[0] { let u = (q - s.pos.piano).unitario, w = (n.tappe[1] - q).unitario; poi = u.per(w) > 0.4 ? 1.5 : 0.25 }
                    s.vai(q.alto(0), n.fase == .entra && n.tappe.count > 1 ? .svelto : .corsa, poi: poi) }
                // conta se si avvicina davvero: chi e' spinto via da un compagno o da te si arrangia con dov'e', o cambia idea
                if let q = n.tappe.first { let k = s.pos.piano.dista(q); if k < n.meglio - 0.03 { n.meglio = k; n.fermoDa = 0 } else { let v = q - s.pos.piano, storto = abs(scarto(atan2(v.x, v.y) + (s.indietro ? .pi : 0), s.dir)) > 0.6, f = n.fermoDa; n.fermoDa += storto ? dt * 0.4 : dt; if f <= 0.27 && n.fermoDa > 0.27 && n.fase != .entra, let u = n.tappe.last, !stanza.dritta(s.pos.piano, q) { let S = stanza.strada(s.pos.piano, u, evita: occhio.piano); if !S.isEmpty { n.tappe = S } } } } // spinto fuori dalla linea: si rifa' la strada da qui
                if n.fermoDa > 0.6 || n.t <= 0 { let vicino = n.tappe.count == 1 && n.meglio < 0.45; n.tappe = []; s.ferma(); n.fermoDa = 0; if !vicino && n.fase == .corre && n.via <= 0 { n.via = 1; cambia(n, occhio) } }
                if n.fase == .entra { s.vuoleMira = n.tappe.count < 2 }
                // spara anche mentre corre: fa paura, ma e' poco preciso
                n.volo -= dt; if n.volo <= 0 && (n.fase != .entra || n.tappe.count < 2) && s.mira > 0.7 { if n.inVolo == 0 { n.inVolo = 5; n.mirino = occhio; n.fisso = 0; n.volo = 0.3 } else { F += fuoco(n, occhio, 0.2); n.inVolo -= 1; n.volo = n.inVolo == 0 ? tra(0.25, 0.6) : 0.085 } }
            } else if n.fase == .entra { cambia(n, occhio) } else if coperto(n, occhio) { giu(n) } else { n.riparo = nil; s.vuoleMira = true; if caso() < 0.35 { s.inginocchia() }; n.fase = .punta; n.t = tra(0.12, 0.35) }
        case .basso:
            // se ti sei spostato e ora lo vedi, cambia posto
            if let r = n.riparo, s.basso == .ginocchio, stanza.visuale(occhio, r.punto.alto(0.35)) > 0.98, n.t > 0.15 { n.t = 0.15; n.giri = 9 }
            if n.t <= 0 && s.basso == .ginocchio {
                if n.giri >= 2 { cambia(n, occhio); break }
                // a volte spunta da un altro punto dello stesso riparo, non da dove te lo aspetti
                if let r = n.riparo, caso() < 0.4, let q = stanza.ripari(da: occhio).filter({ $0.mobile == r.mobile && $0.punto.dista(r.punto) > 0.4 && $0.punto.dista(r.punto) < 2 }).randomElement(using: &dado) { n.tappe = stanza.strada(s.pos.piano, q.punto, evita: occhio.piano); if !n.tappe.isEmpty { n.riparo = q; n.giri += 1; n.fase = .corre; n.meglio = 99; n.fermoDa = 0; n.t = 4; s.vuoleMira = true; break } }
                s.alza(); s.vuoleMira = true; n.fase = .su; n.t = 1.5 }
        case .su: if s.basso == .su || n.t <= 0 { n.fase = .punta; n.t = tra(0.12, 0.35) }
        case .punta:
            n.mirino = occhio; n.fisso = 0; if n.t <= 0 && s.basso != .scende { if stanza.visuale(s.bocca, occhio) < 0.9 { cambia(n, occhio); break }; n.fase = .raffica; n.colpi = 4 + Int(caso() * 4); n.t = 0.28 } // l'avviso: da qui la mira non ti segue piu', se ti sposti ti manca
        case .raffica:
            if n.t <= 0 { if n.colpi > 0 { n.colpi -= 1; n.t = n.colpi == 0 ? 0.16 : 0.085; F += fuoco(n, occhio, 0.5) }
                else { n.giri += 1; if coperto(n, occhio) { if n.giri < 2 && n.sosta < 2.6 { giu(n) } else { cambia(n, occhio) } } else if n.sosta > 1.3 || n.giri > 2 || caso() < 0.25 || !scarta(n, occhio) { cambia(n, occhio) } } }
        case .fuori: break
        }
        return F
    }
    /// il colpo di chi gioca
    func spara(da o: V3, verso d: V3) -> (Esito?, V3) {
        let lontano = o + d * 12; var t = stanza.visuale(o, lontano) * 12; if d.y < -0.01 { t = min(t, -o.y / d.y) }; var best: (Nemico, Soldato.Colpo)?
        for n in nemici where !n.s.caduto { if let c = n.s.tocca(o, d), c.t < t { t = c.t; best = (n, c) } }
        guard let (n, c) = best else { return (nil, o + d * t) }; let giu = n.s.colpisci(c.punto, d, testa: c.testa); n.colpito = !giu; if giu { abbattuti += 1; n.fase = .fuori; n.t = 7; attesa = max(attesa, 0.7) }
        return (Esito(nemico: n, testa: c.testa, fuori: giu, punto: c.punto), c.punto)
    }
}

extension SIMD2 where Scalar == Float { func verso(_ b: V2, _ k: Float) -> V2 { self + (b - self) * k } }
