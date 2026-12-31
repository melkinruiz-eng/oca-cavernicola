// La stanza senza sensore: passi il telefono sul pavimento e lui si colora. Dove e' colorato i nemici possono camminare.
import Foundation

struct Casella: Hashable { let x: Int, z: Int }
struct Segnatura {
    enum Passo { case pavimento, muri, porte, ripari }
    static let LATO: Float = 0.15, PENNELLO: Float = 0.34, MINIMO: Float = 2, PORTA: Float = 0.85, ALA: Float = 1.3
    /// ogni casella ricorda da dove l'hai colorata: se poi si scopre un muro in mezzo, si cancella
    private(set) var passo = Passo.pavimento, caselle: [Casella: V2] = [:], visti: [Muro] = [], aMano: [Muro] = [], muri: [Muro] = [], passaggi: [Passaggio] = [], ali: [[Muro]] = [], mobili: [Mobile] = [], primo: V2?
    private var ultimo: V2?, tolti: [V2] = []
    /// i contorni del pavimento che il telefono ha visto davvero: fuori da li' non si colora
    var contorni: [[V2]] = []
    var terra: Float = 0
    var metriQuadri: Float { Float(caselle.count) * Self.LATO * Self.LATO }
    var pavimento: [V2] { caselle.keys.sorted { ($0.z, $0.x) < ($1.z, $1.x) }.map(Self.centro) }
    var pianta: Pianta { Pianta(terra: terra, muri: muri + ali.flatMap { $0 }, passaggi: passaggi, mobili: mobili, pavimento: pavimento) }
    var siVaAvanti: Bool { primo == nil && (passo != .pavimento || metriQuadri >= Self.MINIMO) }
    static func centro(_ c: Casella) -> V2 { V2(Float(c.x) + 0.5, Float(c.z) + 0.5) * LATO }
    static func casella(_ p: V2) -> Casella { Casella(x: Int((p.x / LATO).rounded(.down)), z: Int((p.y / LATO).rounded(.down))) }

    /// colora intorno a p. nil = si e' alzato il pennello
    @discardableResult mutating func dipingi(_ p: V2?, da occhio: V2? = nil) -> Bool {
        guard passo == .pavimento, let p else { ultimo = nil; return false }; let da = ultimo.map { $0.dista(p) < 0.8 ? $0 : p } ?? p, n = max(1, Int(da.dista(p) / 0.1)), prima = caselle.count, r = Int(Self.PENNELLO / Self.LATO) + 1; ultimo = p
        for i in 0...n { let q = da + (p - da) * (Float(i) / Float(n)), c = Self.casella(q); for x in -r...r { for z in -r...r { let k = Casella(x: c.x + x, z: c.z + z); let m = Self.centro(k); if m.dista(q) < Self.PENNELLO, buona(m, da: occhio ?? q) { caselle[k] = occhio ?? q } } } }
        return caselle.count != prima
    }
    private func buona(_ p: V2, da o: V2) -> Bool { (contorni.isEmpty || contorni.contains { Muri.contiene($0, p) }) && !Muri.inMezzo(o, p, muri) }
    /// i muri che la fotocamera riconosce in questo momento. Vero se e' cambiato qualcosa
    @discardableResult mutating func vedi(_ M: [Muro]) -> Bool { visti = M; return rifai() }
    private mutating func rifai() -> Bool {
        let nuovi = Muri.angoli(Muri.unisci((visti + aMano).filter { m in !tolti.contains { distaSegmento($0, m.a, m.b) < 0.3 } })); let uguali = nuovi.count == muri.count && zip(nuovi, muri).allSatisfy { $0.a.dista($1.a) < 0.04 && $0.b.dista($1.b) < 0.04 }
        if uguali { return false }; muri = nuovi; let M = muri; caselle = caselle.filter { !Muri.inMezzo($0.value, Self.centro($0.key), M) }; return true
    }
    /// toglie il muro che stai guardando
    mutating func togliMuro(da o: V2, verso d: V2) -> Bool { let v = muri.compactMap { taglio(o, o + d.unitario * 8, $0.a, $0.b)?.0 }.min(); guard let v else { return false }; let x = o + d.unitario * 8 * v; aMano.removeAll { distaSegmento(x, $0.a, $0.b) < 0.3 }; tolti.append(x); _ = rifai(); return true }
    /// chiude i buchini rimasti tra una passata e l'altra
    private mutating func tappa() {
        guard let (a, occhio) = caselle.first else { return }; var x0 = a.x, x1 = a.x, z0 = a.z, z1 = a.z; for c in caselle.keys { x0 = min(x0, c.x); x1 = max(x1, c.x); z0 = min(z0, c.z); z1 = max(z1, c.z) }; var visti: Set<Casella> = []
        for x in x0...x1 { for z in z0...z1 { let s = Casella(x: x, z: z); if caselle[s] != nil || visti.contains(s) { continue }; var coda = [s], buco = [s], fuori = false; visti.insert(s)
            while let c = coda.popLast() { for (u, v) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let k = Casella(x: c.x + u, z: c.z + v); if k.x < x0 || k.x > x1 || k.z < z0 || k.z > z1 { fuori = true; continue }; if caselle[k] != nil || visti.contains(k) { continue }; visti.insert(k); coda.append(k); buco.append(k) } }
            if !fuori && buco.count <= 8 { for c in buco { let vicino = [(1, 0), (-1, 0), (0, 1), (0, -1)].compactMap { u in caselle[Casella(x: c.x + u.0, z: c.z + u.1)] }.first; caselle[c] = vicino ?? occhio } } } }
    }
    mutating func avanti() { if siVaAvanti { switch passo { case .pavimento: tappa(); passo = .muri; case .muri: passo = .porte; default: passo = .ripari } } }
    /// segna una porta (un punto) o un riparo (i due angoli davanti). Falso se li' non va bene
    mutating func segna(_ p: V2, tipo: Mobile.Tipo = .divano, da occhio: V2) -> Bool {
        switch passo {
        case .pavimento: return false
        case .muri:
            guard let m = Muri.daUnPunto(p, occhio: occhio, altri: muri, pavimento: pavimento) else { return false }; tolti.removeAll { distaSegmento($0, m.a, m.b) < 0.35 }; aMano.append(m); _ = rifai(); return true
        case .porte:
            let C = caselle.keys.map(Self.centro).filter { $0.dista(p) < 1.6 }; guard let vicino = C.map({ $0.dista(p) }).min(), vicino < 1 else { return false } // lontana dal pavimento colorato non serve
            var n = C.reduce(V2(0, 0), +) / Float(C.count) - p; if n.lungo < 0.15 { n = occhio - p }; if n.lungo < 0.01 { return false }; n = n.unitario; let d = V2(-n.y, n.x), m = Self.PORTA / 2
            if passaggi.contains(where: { $0.centro.dista(p) < Self.PORTA }) { return false }
            // se li' c'e' un muro vero, la porta ci si apre dentro
            if let w = muri.min(by: { distaSegmento(p, $0.a, $0.b) < distaSegmento(p, $1.a, $1.b) }), distaSegmento(p, w.a, w.b) < 0.6, w.lungo > Self.PORTA { let e = (w.b - w.a).unitario, c = w.a + e * limita((p - w.a).per(e), m, w.lungo - m); passaggi.append(Passaggio(tipo: .porta, a: c - e * m, b: c + e * m, aperta: true)); ali.append([]); return true }
            passaggi.append(Passaggio(tipo: .porta, a: p - d * m, b: p + d * m, aperta: true)); ali.append([Muro(a: p - d * (m + Self.ALA), b: p - d * m, alto: 2.5, finto: true), Muro(a: p + d * m, b: p + d * (m + Self.ALA), alto: 2.5, finto: true)]); return true // i muri ai lati nascondono chi aspetta fuori
        case .ripari:
            guard let a = primo else { primo = p; return true }; let l = a.dista(p); if l < 0.2 { return false }
            let u = (p - a) / l, c = (a + p) / 2; var n = V2(-u.y, u.x); if (c - occhio).per(n) < 0 { n = -n } // il mobile sta dietro la riga, dalla parte lontana da te
            mobili.append(Mobile(tipo: tipo, centro: c + n * (tipo.profondo / 2), giro: atan2(n.x, n.y), largo: l, fondo: tipo.profondo, alto: tipo.alto, basso: tipo == .tavolo ? 0.62 : 0)); primo = nil; return true
        }
    }
    mutating func annulla() {
        if primo != nil { primo = nil; return }
        switch passo { case .pavimento: caselle = [:]; ultimo = nil; case .muri: if aMano.isEmpty { passo = .pavimento } else { aMano.removeLast(); _ = rifai() }; case .porte: if passaggi.isEmpty { passo = .muri } else { passaggi.removeLast(); ali.removeLast() }; case .ripari: if mobili.isEmpty { passo = .porte } else { mobili.removeLast() } }
    }
}
