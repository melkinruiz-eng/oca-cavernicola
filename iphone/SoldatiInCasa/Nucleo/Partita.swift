// La partita: chi entra, da quale porta, dove si ripara, quando spara. Non sa niente di telecamera o grafica.
import Foundation

final class Nemico {
    /// scatto = si sposta di lato tenendoti sotto mira
    enum Fase { case entra, corre, scatto, basso, su, punta, raffica, fuori }
    let s: Soldato; let id = UUID(); var fase = Fase.entra, t: Float = 0, colpi = 0, tappe: [V2] = [], riparo: Stanza.Riparo?, giri = 0, mirino = V3(0, 0, 0), fermoDa: Float = 0, ultimo = V3(0, 0, 0), arrivo: V2?
    /// sotto = da quanto lo stai mirando; schiva, volo = pause tra una schivata e l'altra, tra una raffica in corsa e l'altra
    var sotto: Float = 0, schiva: Float = 0.6, volo: Float = 0.3, inVolo = 0, colpito = false
    init(_ s: Soldato) { self.s = s; s.rapido = 1.7 }
}
final class Partita {
    enum Fatto { case entra(Nemico), sparo(Nemico, colpito: Bool, verso: V3), evento(Nemico, Soldato.Evento), sparisce(Nemico), vinta, persa }
    struct Esito { let nemico: Nemico; let testa: Bool, fuori: Bool; let punto: V3 }
    let stanza: Stanza, mov: Movimenti; private(set) var nemici: [Nemico] = [], daEntrare: Int, abbattuti = 0, vita: Float = 5, finita = false, t: Float = 0; let totale: Int
    private var attesa: Float = 1, protetto: Float = 0, calma: Float = 0; var caso: () -> Float = { Float.random(in: 0..<1) }
    static let VITA: Float = 5
    /// lo stesso caso, nella forma che serve per pescare da un elenco
    private struct Dado: RandomNumberGenerator { var f: () -> Float; mutating func next() -> UInt64 { UInt64(f() * 65535) << 48 | UInt64(f() * 65535) << 32 | UInt64(f() * 65535) << 16 | UInt64(f() * 65535) } }
    private var dado: Dado { get { Dado(f: caso) } set {} }

    init(_ st: Stanza, _ m: Movimenti, soldati: Int = 10) { stanza = st; mov = m; totale = soldati; daEntrare = soldati }
    var inPiedi: Int { nemici.filter { !$0.s.caduto }.count }
    private func tra(_ a: Float, _ b: Float) -> Float { a + (b - a) * caso() }

    /// verso = dove guarda chi gioca: se lo tieni nel mirino, il soldato scatta di lato
    func passo(_ dt: Float, occhio: V3, verso: V3? = nil) -> [Fatto] {
        if finita { return [] }; var F: [Fatto] = []; t += dt; attesa -= dt; protetto -= dt; calma += dt; if calma > 4.5 && vita < Self.VITA { vita += 1; calma = 2 } // al riparo si riprende fiato
        let mq = stanza.metriQuadri, insieme = abbattuti < 1 || mq < 5 ? 1 : abbattuti < 4 || mq < 14 ? 2 : 3; if daEntrare > 0 && inPiedi < insieme && attesa <= 0 { let n = nasce(occhio); nemici.append(n); daEntrare -= 1; attesa = tra(1, 2.4); F.append(.entra(n)) }
        for n in nemici { n.t -= dt; if n.s.caduto { n.fase = .fuori } else { F += pensa(n, dt, occhio); if let v = verso { sente(n, dt, occhio, v) } }; n.s.acquattato = n.fase == .basso; let prima = n.s.pos; n.s.passo(dt, occhio: occhio); if !n.s.caduto { striscia(n, prima) }; if !n.s.caduto && n.fase != .entra { scosta(n, dt, occhio) }; let E = n.s.eventi; n.s.eventi = []; F += E.map { .evento(n, $0) }; if n.fase == .fuori && n.t < 0 { F.append(.sparisce(n)) } }
        nemici.removeAll { $0.fase == .fuori && $0.t < 0 }
        if vita <= 0 { finita = true; F.append(.persa) } else if daEntrare == 0 && inPiedi == 0 && abbattuti == totale { finita = true; F.append(.vinta) }
        return F
    }
    /// correndo non si taglia l'angolo di un mobile: ci si striscia contro
    private func striscia(_ n: Nemico, _ prima: V3) {
        let q = n.s.pos; if stanza.siCammina(q.piano) || !stanza.siCammina(prima.piano) { return }
        for p in [V3(q.x, q.y, prima.z), V3(prima.x, q.y, q.z)] where stanza.siCammina(p.piano) { n.s.pos = p; return }; n.s.pos = prima
    }
    /// tiene i piedi fuori da muri e mobili, e lontano da te
    private func scosta(_ n: Nemico, _ dt: Float, _ occhio: V3) {
        let p = n.s.pos.piano; if !stanza.siCammina(p), let v = stanza.vicina(p, entro: 0.7) { let d = v - p, l = d.lungo; n.s.pos += (d * min(1, dt * 2.5 / max(l, 1e-3))).alto(0) }
        let d = n.s.pos.piano - occhio.piano, l = d.lungo; if l < 1 && l > 0.01 { let q = n.s.pos.piano + d / l * min(1 - l, dt * 3); if stanza.siCammina(q) { n.s.pos = q.alto(0) } }
        for a in nemici where a !== n && !a.s.caduto { let d = n.s.pos.piano - a.s.pos.piano, l = d.lungo; if l < 0.6 && l > 0.01 { let q = n.s.pos.piano + d / l * min(0.6 - l, dt * 1.5); if stanza.siCammina(q) { n.s.pos = q.alto(0) } } }
    }
    /// se lo tieni sotto mira o lo ferisci, non resta li' ad aspettare
    private func sente(_ n: Nemico, _ dt: Float, _ occhio: V3, _ verso: V3) {
        n.schiva -= dt; let c = n.s.fuori(n.s.osso("Spine2")) - occhio, t = c.per(verso), d = (c - verso * t).lungo; n.sotto = t > 0 && d < 0.32 ? n.sotto + dt : 0
        if n.colpito { n.colpito = false; if n.fase == .entra || n.fase == .basso { return }; if caso() < 0.5 || !scarta(n, occhio) { cambia(n, occhio) }; n.schiva = tra(1, 1.8); return }
        if n.sotto > 0.3 && n.schiva <= 0 && (n.fase == .punta || (n.fase == .raffica && n.colpi == 0)) { n.schiva = tra(1, 2); if n.riparo != nil && caso() < 0.6 { giu(n) } else if caso() < 0.85 { _ = scarta(n, occhio) } }
    }
    private func giu(_ n: Nemico) { n.s.vuoleMira = false; n.s.inginocchia(); n.fase = .basso; n.t = tra(0.35, 0.9) }
    /// uno scatto di lato, fino a un metro e mezzo, senza toglierti il mirino di dosso
    private func scarta(_ n: Nemico, _ occhio: V3) -> Bool {
        let qui = n.s.pos.piano, v = (occhio.piano - qui).unitario, l = V2(-v.y, v.x), s: Float = caso() < 0.5 ? 1 : -1
        for d in [Float(1.5), 1.1, 0.75] { for k in [s, -s] { let q = qui + l * (d * k) + v * ((caso() - 0.5) * 0.8); if !stanza.siCammina(q) || q.dista(occhio.piano) < 1.3 || nemici.contains(where: { $0 !== n && !$0.s.caduto && $0.s.pos.piano.dista(q) < 0.8 }) { continue }; let p = stanza.strada(qui, q); if p.count != 1 { continue }
            n.tappe = p; n.fase = .scatto; n.t = 2; n.riparo = nil; n.s.vuoleMira = true; n.fermoDa = 0; return true } }
        return false
    }
    /// un colpo del soldato. precisione = quanto e' probabile che ti prenda, se sei rimasto fermo
    private func fuoco(_ n: Nemico, _ occhio: V3, _ precisione: Float) -> [Fatto] {
        let s = n.s; if !s.spara() { return [] }; let b = s.bocca, d = (n.mirino - b).unitario, scarta = (occhio - b - d * (occhio - b).per(d)).lungo, preso = scarta < 0.25 && protetto <= 0 && caso() < precisione * min(1.1, 0.4 + Float(abbattuti) * 0.07 + t / 150) && stanza.visuale(b, occhio) > 0.95
        if preso { vita -= 1; protetto = 1.8; calma = 0 }; return [.sparo(n, colpito: preso, verso: d)]
    }
    private func nasce(_ occhio: V3) -> Nemico {
        let s = Soldato(mov); s.caso = caso; let n = Nemico(s)
        // la porta piu' lontana da chi gioca e' preferita, cosi' nessuno ti spunta addosso
        let E = stanza.entrate.sorted { $0.soglia.dista(occhio.piano) > $1.soglia.dista(occhio.piano) }, usate = Set(nemici.filter { $0.fase == .entra }.map { $0.arrivo ?? V2(0, 0) }), L = E.filter { !usate.contains($0.dentro) }
        if let e = L.first(where: { _ in caso() < 0.6 }) ?? L.last ?? E.first { let A = [e.fuori + e.lato, e.fuori - e.lato], q = A.min { stanza.visuale(occhio, $0.alto(1.2)) < stanza.visuale(occhio, $1.alto(1.2)) }!; s.pos = q.alto(0); let diritto = e.lato.lungo < 0.1; n.tappe = diritto ? [e.soglia, e.dentro] : [e.fuori, e.soglia, e.dentro]; n.arrivo = e.dentro; let v = n.tappe[0] - q; s.dir = atan2(v.x, v.y) }
        else if let p = stanza.posto(da: occhio, caso) { s.pos = p.alto(0); s.dir = atan2(occhio.x - p.x, occhio.z - p.y) } else { s.pos = V3(occhio.x, 0, occhio.z - 3) }
        s.sguardo = V3(0, 1.4, 3); n.t = 8; return n
    }
    private func cambia(_ n: Nemico, _ occhio: V3) {
        let altri = nemici.filter { $0 !== n && !$0.s.caduto }, presi = altri.compactMap { $0.riparo?.punto }, qui = n.s.pos.piano, o = occhio.piano
        // due soldati cercano di prenderti da due parti
        func fianco(_ p: V2) -> Float { altri.map { a in let u = (p - o).unitario, w = (a.s.pos.piano - o).unitario; return min(1.3, acos(limita(u.per(w), -1, 1))) }.min() ?? 0 }
        let R = stanza.ripari(da: occhio).filter { r in !presi.contains { $0.dista(r.punto) < 0.9 } && r.punto.dista(qui) > 0.6 }; n.riparo = nil; var dove: V2?
        if !R.isEmpty && caso() < 0.8 { let voti = R.map { ($0, $0.punto.dista(qui) * 0.35 + caso() * 1.6 - fianco($0.punto) * 1.4) }; let r = voti.min { $0.1 < $1.1 }!.0; n.riparo = r; dove = r.punto } else { dove = (0..<3).compactMap { _ in stanza.posto(da: occhio, caso) }.max { fianco($0) < fianco($1) } }
        n.tappe = dove.map { stanza.strada(qui, $0, evita: o) } ?? []; if n.tappe.isEmpty { n.riparo = nil }; n.fase = .corre; n.t = 7; n.giri = 0; n.fermoDa = 0; n.s.vuoleMira = true
    }
    private func pensa(_ n: Nemico, _ dt: Float, _ occhio: V3) -> [Fatto] {
        let s = n.s; var F: [Fatto] = []
        switch n.fase {
        case .entra, .corre, .scatto:
            if s.basso != .su { if s.basso == .ginocchio { s.alza() }; break }
            if let p = n.tappe.first { let d = s.pos.piano.dista(p); if d < (n.tappe.count > 1 ? 0.32 : 0.16) || (s.meta == nil && d < 0.2) { n.tappe.removeFirst(); if n.tappe.isEmpty { s.ferma() } }
                if let q = n.tappe.first, s.meta.map({ $0.piano.dista(q) > 0.01 }) ?? true { s.vai(q.alto(0), n.fase == .entra && n.tappe.count > 1 ? .svelto : .corsa) }
                n.fermoDa = s.pos.dista(n.ultimo) < 0.1 * dt ? n.fermoDa + dt : 0; n.ultimo = s.pos; if n.fermoDa > 0.9 || n.t <= 0 { n.tappe = []; s.ferma(); n.fermoDa = 0 }
                if n.fase == .entra { s.vuoleMira = n.tappe.count < 2 }
                // spara anche mentre corre: fa paura, ma e' poco preciso
                n.volo -= dt; if n.volo <= 0 && n.fase != .entra && s.mira > 0.9 { if n.inVolo == 0 { n.inVolo = 3; n.mirino = occhio }; if stanza.visuale(s.bocca, occhio) > 0.95 { F += fuoco(n, occhio, 0.12) }; n.inVolo -= 1; n.volo = n.inVolo == 0 ? tra(0.5, 1) : 0.09 }
            } else if n.fase == .entra { cambia(n, occhio) } else if n.riparo != nil { giu(n) } else { s.vuoleMira = true; if caso() < 0.3 { s.inginocchia() }; n.fase = .punta; n.t = tra(0.25, 0.5) }
        case .basso:
            // se ti sei spostato e ora lo vedi, cambia posto
            if let r = n.riparo, s.basso == .ginocchio, stanza.visuale(occhio, r.punto.alto(0.35)) > 0.98, n.t > 0.15 { n.t = 0.15; n.giri = 9 }
            if n.t <= 0 && s.basso == .ginocchio {
                if n.giri >= 3 { cambia(n, occhio); break }
                // a volte spunta da un altro punto dello stesso riparo, non da dove te lo aspetti
                if let r = n.riparo, caso() < 0.4, let q = stanza.ripari(da: occhio).filter({ $0.mobile == r.mobile && $0.punto.dista(r.punto) > 0.4 && $0.punto.dista(r.punto) < 2 }).randomElement(using: &dado) { n.tappe = stanza.strada(s.pos.piano, q.punto, evita: occhio.piano); if !n.tappe.isEmpty { n.riparo = q; n.giri += 1; n.fase = .corre; n.t = 4; s.vuoleMira = true; break } }
                s.alza(); s.vuoleMira = true; n.fase = .su; n.t = 1.5 }
        case .su: if s.basso == .su || n.t <= 0 { n.fase = .punta; n.t = tra(0.12, 0.35) }
        case .punta:
            n.mirino = occhio; if n.t <= 0 && s.basso != .scende { if stanza.visuale(s.bocca, occhio) < 0.9 { cambia(n, occhio); break }; n.fase = .raffica; n.colpi = 3 + Int(caso() * 3); n.t = 0.28 } // l'avviso: da qui la mira non ti segue piu', se ti sposti ti manca
        case .raffica:
            if n.t <= 0 { if n.colpi > 0 { n.colpi -= 1; n.t = n.colpi == 0 ? 0.16 : 0.085; F += fuoco(n, occhio, 0.3) }
                else { n.giri += 1; if n.riparo != nil { if n.giri < 3 { giu(n) } else { cambia(n, occhio) } } else if n.giri > 3 || caso() < 0.25 || !scarta(n, occhio) { cambia(n, occhio) } } }
        case .fuori: break
        }
        return F
    }
    /// il colpo di chi gioca
    func spara(da o: V3, verso d: V3) -> (Esito?, V3) {
        let lontano = o + d * 12; var t = stanza.visuale(o, lontano) * 12; if d.y < -0.01 { t = min(t, -o.y / d.y) }; var best: (Nemico, Soldato.Colpo)?
        for n in nemici where !n.s.caduto { if let c = n.s.tocca(o, d), c.t < t { t = c.t; best = (n, c) } }
        guard let (n, c) = best else { return (nil, o + d * t) }; let giu = n.s.colpisci(c.punto, d, testa: c.testa); n.colpito = !giu; if giu { abbattuti += 1; n.fase = .fuori; n.t = 7; attesa = max(attesa, 1.2) }
        return (Esito(nemico: n, testa: c.testa, fuori: giu, punto: c.punto), c.punto)
    }
}
