// La partita: chi entra, da quale porta, dove si ripara, quando spara. Non sa niente di telecamera o grafica.
import Foundation

final class Nemico {
    enum Fase { case entra, corre, basso, su, punta, raffica, fuori }
    let s: Soldato; let id = UUID(); var fase = Fase.entra, t: Float = 0, colpi = 0, tappe: [V2] = [], riparo: Stanza.Riparo?, giri = 0, mirino = V3(0, 0, 0), fermoDa: Float = 0, ultimo = V3(0, 0, 0), arrivo: V2?
    init(_ s: Soldato) { self.s = s }
}
final class Partita {
    enum Fatto { case entra(Nemico), sparo(Nemico, colpito: Bool, verso: V3), evento(Nemico, Soldato.Evento), sparisce(Nemico), vinta, persa }
    struct Esito { let nemico: Nemico; let testa: Bool, fuori: Bool; let punto: V3 }
    let stanza: Stanza, mov: Movimenti; private(set) var nemici: [Nemico] = [], daEntrare: Int, abbattuti = 0, vita: Float = 5, finita = false, t: Float = 0; let totale: Int
    private var attesa: Float = 1.5, protetto: Float = 0; var caso: () -> Float = { Float.random(in: 0..<1) }
    static let VITA: Float = 5

    init(_ st: Stanza, _ m: Movimenti, soldati: Int = 6) { stanza = st; mov = m; totale = soldati; daEntrare = soldati }
    var inPiedi: Int { nemici.filter { !$0.s.caduto }.count }
    private func tra(_ a: Float, _ b: Float) -> Float { a + (b - a) * caso() }

    func passo(_ dt: Float, occhio: V3) -> [Fatto] {
        if finita { return [] }; var F: [Fatto] = []; t += dt; attesa -= dt; protetto -= dt
        let insieme = stanza.metriQuadri < 10 || abbattuti < 2 ? 1 : 2; if daEntrare > 0 && inPiedi < insieme && attesa <= 0 { let n = nasce(occhio); nemici.append(n); daEntrare -= 1; attesa = tra(2.5, 4.5); F.append(.entra(n)) }
        for n in nemici { n.t -= dt; if n.s.caduto { n.fase = .fuori } else { F += pensa(n, dt, occhio) }; n.s.acquattato = n.fase == .basso; n.s.passo(dt, occhio: occhio); if !n.s.caduto && n.fase != .entra { scosta(n, dt, occhio) }; let E = n.s.eventi; n.s.eventi = []; F += E.map { .evento(n, $0) }; if n.fase == .fuori && n.t < 0 { F.append(.sparisce(n)) } }
        nemici.removeAll { $0.fase == .fuori && $0.t < 0 }
        if vita <= 0 { finita = true; F.append(.persa) } else if daEntrare == 0 && inPiedi == 0 && abbattuti == totale { finita = true; F.append(.vinta) }
        return F
    }
    /// tiene i piedi fuori da muri e mobili, e lontano da te
    private func scosta(_ n: Nemico, _ dt: Float, _ occhio: V3) {
        let p = n.s.pos.piano; if !stanza.siCammina(p), let v = stanza.vicina(p, entro: 0.7) { let d = v - p, l = d.lungo; n.s.pos += (d * min(1, dt * 2.5 / max(l, 1e-3))).alto(0) }
        let d = n.s.pos.piano - occhio.piano, l = d.lungo; if l < 1 && l > 0.01 { let q = n.s.pos.piano + d / l * min(1 - l, dt * 3); if stanza.siCammina(q) { n.s.pos = q.alto(0) } }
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
        let presi = nemici.filter { $0 !== n }.compactMap { $0.riparo?.punto }, qui = n.s.pos.piano
        let R = stanza.ripari(da: occhio).filter { r in !presi.contains { $0.dista(r.punto) < 0.9 } && r.punto.dista(qui) > 0.6 }; n.riparo = nil; var dove: V2?
        if !R.isEmpty && caso() < 0.85 { let r = R.min { $0.punto.dista(qui) * 0.4 + caso() * 2 < $1.punto.dista(qui) * 0.4 + caso() * 2 }!; n.riparo = r; dove = r.punto } else { dove = stanza.posto(da: occhio, caso) }
        n.tappe = dove.map { stanza.strada(qui, $0, evita: occhio.piano) } ?? []; if n.tappe.isEmpty { n.riparo = nil }; n.fase = .corre; n.t = 9; n.giri = 0; n.s.vuoleMira = false
    }
    private func pensa(_ n: Nemico, _ dt: Float, _ occhio: V3) -> [Fatto] {
        let s = n.s; var F: [Fatto] = []
        switch n.fase {
        case .entra, .corre:
            if s.basso != .su { if s.basso == .ginocchio { s.alza() }; break }
            if let p = n.tappe.first { let d = s.pos.piano.dista(p); if d < (n.tappe.count > 1 ? 0.3 : 0.14) || (s.meta == nil && d < 0.2) { n.tappe.removeFirst(); if n.tappe.isEmpty { s.ferma() } }
                if let q = n.tappe.first { let lontano = n.tappe.count > 1 || s.pos.piano.dista(q) > 1.4; if s.meta.map({ $0.piano.dista(q) > 0.01 }) ?? true { s.vai(q.alto(0), n.fase == .entra ? .passo : lontano ? .corsa : .passo) } else if !lontano && s.ritmo == .corsa { s.ritmo = .passo } }
                n.fermoDa = s.pos.dista(n.ultimo) < 0.1 * dt ? n.fermoDa + dt : 0; n.ultimo = s.pos; if n.fermoDa > 1.2 || n.t <= 0 { n.tappe = []; s.ferma(); n.fermoDa = 0 }
            } else if n.fase == .entra { cambia(n, occhio) } else if n.riparo != nil { s.inginocchia(); n.fase = .basso; n.t = tra(1.2, 2.4) } else { s.vuoleMira = true; if caso() < 0.35 { s.inginocchia() }; n.fase = .punta; n.t = tra(1.1, 1.8) }
        case .basso:
            // se ti sei spostato e ora lo vedi, cambia posto
            if let r = n.riparo, s.basso == .ginocchio, stanza.visuale(occhio, r.punto.alto(0.35)) > 0.98, n.t > 0.4 { n.t = 0.4; n.giri = 9 }
            if n.t <= 0 { if n.giri >= 3 { cambia(n, occhio) } else { s.alza(); s.vuoleMira = true; n.fase = .su; n.t = 3 } }
        case .su: if s.basso == .su || n.t <= 0 { n.fase = .punta; n.t = tra(0.7, 1.3) }
        case .punta:
            n.mirino = occhio; if n.t <= 0 { if stanza.visuale(s.bocca, occhio) < 0.9 { cambia(n, occhio); break }; n.fase = .raffica; n.colpi = 3; n.t = 0.45 } // l'avviso: da qui la mira non ti segue piu', se ti sposti ti manca
        case .raffica:
            if n.t <= 0 { if n.colpi > 0 { n.colpi -= 1; n.t = 0.11; if s.spara() { let b = s.bocca, d = (n.mirino - b).unitario, scarta = (occhio - b - d * (occhio - b).per(d)).lungo, preso = scarta < 0.28 && protetto <= 0 && caso() < 0.75; if preso { vita -= 1; protetto = 1.1 }; F.append(.sparo(n, colpito: preso, verso: d)) } }
                else { n.giri += 1; if n.riparo != nil && n.giri < 3 { s.vuoleMira = false; s.inginocchia(); n.fase = .basso; n.t = tra(1.4, 2.8) } else if n.giri < 2 { n.fase = .punta; n.t = tra(0.8, 1.6) } else { cambia(n, occhio) } } }
        case .fuori: break
        }
        return F
    }
    /// il colpo di chi gioca
    func spara(da o: V3, verso d: V3) -> (Esito?, V3) {
        let lontano = o + d * 12; var t = stanza.visuale(o, lontano) * 12; if d.y < -0.01 { t = min(t, -o.y / d.y) }; var best: (Nemico, Soldato.Colpo)?
        for n in nemici where !n.s.caduto { if let c = n.s.tocca(o, d), c.t < t { t = c.t; best = (n, c) } }
        guard let (n, c) = best else { return (nil, o + d * t) }; let giu = n.s.colpisci(c.punto, d, testa: c.testa); if giu { abbattuti += 1; n.fase = .fuori; n.t = 7; attesa = max(attesa, 1.2) }
        return (Esito(nemico: n, testa: c.testa, fuori: giu, punto: c.punto), c.punto)
    }
}
