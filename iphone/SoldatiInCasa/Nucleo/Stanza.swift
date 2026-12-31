// La stanza: muri, porte, mobili e pavimento. Dice dove si puo' camminare, da dove si entra e dietro che cosa ci si ripara.
import Foundation

/// finto = messo solo per nascondere chi aspetta accanto a una porta, non si disegna
struct Muro: Codable, Equatable { var a: V2, b: V2, alto: Float = 2.7, finto: Bool? = nil; var lungo: Float { a.dista(b) } }
struct Passaggio: Codable, Equatable {
    enum Tipo: String, Codable { case porta, finestra, apertura }
    var tipo: Tipo, a: V2, b: V2, basso: Float = 0, alto: Float = 2.1, aperta = false
    var centro: V2 { (a + b) / 2 }
    var siPassa: Bool { tipo != .finestra }
}
struct Mobile: Codable, Equatable {
    enum Tipo: String, Codable, CaseIterable { case divano, letto, tavolo, armadio, sedia, altro
        var alto: Float { switch self { case .divano: 0.8; case .letto: 0.55; case .tavolo: 0.75; case .armadio: 1.9; case .sedia: 0.85; case .altro: 0.9 } }
        var profondo: Float { switch self { case .divano: 0.9; case .letto: 2; case .tavolo: 0.8; case .armadio: 0.6; case .sedia: 0.5; case .altro: 0.5 } }
        var nome: String { rawValue.capitalized } }
    /// giro = rotazione intorno alla verticale; largo lungo l'asse x del mobile, fondo lungo z
    var tipo: Tipo, centro: V2, giro: Float, largo: Float, fondo: Float, alto: Float, basso: Float = 0
    var assi: (V2, V2) { (V2(cos(giro), -sin(giro)), V2(sin(giro), cos(giro))) }
    func locale(_ p: V2) -> V2 { let d = p - centro, (u, v) = assi; return V2(d.per(u), d.per(v)) }
    func fuori(_ p: V2) -> V2 { let (u, v) = assi; return centro + u * p.x + v * p.y }
    func contiene(_ p: V2, largo m: Float = 0) -> Bool { let q = locale(p); return abs(q.x) < largo / 2 + m && abs(q.y) < fondo / 2 + m }
    /// quanto manca al mobile lungo il segmento (0...1), se lo incontra a una certa altezza
    func ferma(_ a: V3, _ b: V3) -> Float? {
        let p = locale(a.piano), q = locale(b.piano), o = V3(p.x, a.y, p.y), d = V3(q.x - p.x, b.y - a.y, q.y - p.y), mi = V3(-largo / 2, basso, -fondo / 2), ma = V3(largo / 2, alto, fondo / 2); var t0: Float = 0, t1: Float = 1
        for i in 0..<3 { if abs(d[i]) < 1e-6 { if o[i] < mi[i] || o[i] > ma[i] { return nil } } else { let x = (mi[i] - o[i]) / d[i], y = (ma[i] - o[i]) / d[i]; t0 = max(t0, min(x, y)); t1 = min(t1, max(x, y)); if t0 > t1 { return nil } } }
        return t0
    }
}
/// Quello che si salva nel telefono. Le coordinate sono in metri, il pavimento sta a quota `terra` nel mondo della scansione.
struct Pianta: Codable, Equatable {
    var nome = "Stanza", terra: Float = 0, muri: [Muro] = [], passaggi: [Passaggio] = [], mobili: [Mobile] = []
    /// i punti del pavimento colorati col telefono. nil = stanza scansionata, con i muri veri
    var pavimento: [V2]?
    var porte: [Passaggio] { passaggi.filter { $0.siPassa } }
    var bordi: (V2, V2)? { var P = muri.flatMap { [$0.a, $0.b] } + passaggi.flatMap { [$0.a, $0.b] }; P += mobili.map { $0.centro }; P += pavimento ?? []; guard var a = P.first else { return nil }; var b = a; for p in P { a = V2(min(a.x, p.x), min(a.y, p.y)); b = V2(max(b.x, p.x), max(b.y, p.y)) }; return (a, b) }
    /// sposta e gira tutta la pianta: serve quando la stanza ritrovata non combacia al centimetro
    mutating func muovi(_ d: V2, giro: Float = 0, intorno c: V2 = V2(0, 0)) {
        let s = sin(giro), k = cos(giro), f = { (p: V2) -> V2 in let q = p - c; return c + V2(q.x * k + q.y * s, -q.x * s + q.y * k) + d }
        for i in muri.indices { muri[i].a = f(muri[i].a); muri[i].b = f(muri[i].b) }
        for i in passaggi.indices { passaggi[i].a = f(passaggi[i].a); passaggi[i].b = f(passaggi[i].b) }
        for i in mobili.indices { mobili[i].centro = f(mobili[i].centro); mobili[i].giro += giro }
        pavimento = pavimento?.map(f)
    }
}

func distaSegmento(_ p: V2, _ a: V2, _ b: V2) -> Float { let d = b - a, l = d.per(d), t = l > 1e-9 ? limita((p - a).per(d) / l, 0, 1) : 0; return p.dista(a + d * t) }
/// dove il segmento p-q taglia a-b (0...1 lungo p-q)
func taglio(_ p: V2, _ q: V2, _ a: V2, _ b: V2) -> (Float, Float)? {
    let r = q - p, s = b - a, c = r.x * s.y - r.y * s.x; if abs(c) < 1e-9 { return nil }; let m = a - p, t = (m.x * s.y - m.y * s.x) / c, u = (m.x * r.y - m.y * r.x) / c; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? (t, u) : nil
}

final class Stanza {
    struct Entrata { let porta: Passaggio; /// di quanto aspetta di lato, nascosto dal muro
        let lato: V2, fuori: V2, soglia: V2, dentro: V2 }
    struct Riparo { let mobile: Mobile; let punto: V2 }
    static let LATO: Float = 0.1, CORPO: Float = 0.24
    let pianta: Pianta; private(set) var pezzi: [Muro] = [], entrate: [Entrata] = []
    private let o: V2, nx: Int, nz: Int; private var libera: [Bool], interna: [Bool], buone: [Int] = []

    /// centro = un punto dentro la stanza, di solito dove sta chi gioca
    init(_ p: Pianta, centro: V2) {
        pianta = p; let (a, b) = p.bordi ?? (centro - 4, centro + 4), m: Float = 1.6; o = V2(min(a.x, centro.x), min(a.y, centro.y)) - m; let d = V2(max(b.x, centro.x), max(b.y, centro.y)) + m - o
        nx = min(400, Int(d.x / Self.LATO) + 1); nz = min(400, Int(d.y / Self.LATO) + 1); libera = Array(repeating: true, count: nx * nz); interna = Array(repeating: false, count: nx * nz)
        pezzi = Self.taglia(p.muri, p.porte)
        let chiusi = p.muri + p.passaggi.map { Muro(a: $0.a, b: $0.b) }; var barriera = Array(repeating: false, count: nx * nz)
        for i in 0..<nx * nz { let q = punto(i)
            if pezzi.contains(where: { distaSegmento(q, $0.a, $0.b) < Self.CORPO }) || p.mobili.contains(where: { $0.basso < 1.2 && $0.contiene(q, largo: Self.CORPO) }) { libera[i] = false }
            if chiusi.contains(where: { distaSegmento(q, $0.a, $0.b) < Self.LATO * 0.8 }) { barriera[i] = true } }
        // dentro = tutto quello che si raggiunge dal centro senza attraversare muri o porte
        if let F = p.pavimento { colora(F) } else if let c = cella(centro) { var coda = [c]; interna[c] = true; while let i = coda.popLast() { let x = i % nx, z = i / nx; for (u, v) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let a = x + u, b = z + v; if a < 0 || b < 0 || a >= nx || b >= nz { continue }; let k = b * nx + a; if !interna[k] && !barriera[k] { interna[k] = true; coda.append(k) } } } }
        for q in p.porte { let n0 = V2(q.b.y - q.a.y, q.a.x - q.b.x).unitario, c = q.centro, n = dentro(c + n0 * 0.4) ? n0 : dentro(c - n0 * 0.4) ? -n0 : ((centro - c).per(n0) > 0 ? n0 : -n0); if let e = vicina(c + n * 0.6, entro: p.pavimento == nil ? 0.9 : 1.6, interna: true) { let f = c - n * 0.95, l = V2(-n.y, n.x) * (p.pavimento == nil ? 0 : 0.85); entrate.append(Entrata(porta: q, lato: l, fuori: f, soglia: c, dentro: e)) } }
        buone = (0..<nx * nz).filter { libera[$0] && interna[$0] }
    }
    /// si cammina solo sul pavimento colorato, un passo dentro dal bordo. Conta la macchia piu' grande
    private func colora(_ F: [V2]) {
        var tinto = Array(repeating: false, count: nx * nz); let r: Float = Segnatura.LATO * 0.75, g = Int(r / Self.LATO) + 1
        for q in F { guard let c = cella(q) else { continue }; let cx = c % nx, cz = c / nx; for z in max(0, cz - g)...min(nz - 1, cz + g) { for x in max(0, cx - g)...min(nx - 1, cx + g) where punto(z * nx + x).dista(q) < r { tinto[z * nx + x] = true } } }
        // il tinto sborda di una decina di centimetri da dove hai colorato: due celle di margine, una sola se il passaggio si chiude
        func macchia(_ g: Int) -> [Int] {
            var L = libera; for i in 0..<nx * nz where tinto[i] { let x = i % nx, z = i / nx; if x >= g && z >= g && x < nx - g && z < nz - g, (-g...g).allSatisfy({ u in (-g...g).allSatisfy { u * u + $0 * $0 > 4 || tinto[(z + $0) * nx + x + u] } }) { continue }; L[i] = false }
            var visto = tinto.map { !$0 }, grande: [Int] = []; for i in 0..<nx * nz { if visto[i] || !L[i] { continue }; var coda = [i], M = [i]; visto[i] = true; while let k = coda.popLast() { let x = k % nx, z = k / nx; for (u, v) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let a = x + u, b = z + v; if a < 0 || b < 0 || a >= nx || b >= nz { continue }; let j = b * nx + a; if !visto[j] && L[j] { visto[j] = true; coda.append(j); M.append(j) } } }; if M.count > grande.count { grande = M } }; return grande
        }
        let stretta = macchia(1), larga = macchia(2), grande = larga.count * 2 > stretta.count ? larga : stretta
        libera = Array(repeating: false, count: nx * nz); for i in grande { libera[i] = true; interna[i] = true }
    }
    /// toglie dai muri il pezzo occupato da porte e aperture
    static func taglia(_ muri: [Muro], _ porte: [Passaggio]) -> [Muro] {
        var out: [Muro] = []
        for m in muri { let l = m.lungo; if l < 0.05 { continue }; let d = (m.b - m.a) / l; var buchi: [(Float, Float)] = []
            for p in porte where distaSegmento(p.centro, m.a, m.b) < 0.35 && abs((p.b - p.a).unitario.per(d)) > 0.8 { let u = (p.a - m.a).per(d), v = (p.b - m.a).per(d); buchi.append((max(0, min(u, v)), min(l, max(u, v)))) }
            var da: Float = 0; for (u, v) in buchi.sorted(by: { $0.0 < $1.0 }) { if u - da > 0.03 { out.append(Muro(a: m.a + d * da, b: m.a + d * u, alto: m.alto)) }; da = max(da, v) }; if l - da > 0.03 { out.append(Muro(a: m.a + d * da, b: m.b, alto: m.alto)) } }
        return out
    }
    private func punto(_ i: Int) -> V2 { o + V2(Float(i % nx) + 0.5, Float(i / nx) + 0.5) * Self.LATO }
    private func cella(_ p: V2) -> Int? { let q = (p - o) / Self.LATO; if q.x < 0 || q.y < 0 { return nil }; let x = Int(q.x), z = Int(q.y); return x < nx && z < nz ? z * nx + x : nil }
    func dentro(_ p: V2) -> Bool { cella(p).map { interna[$0] } ?? false }
    func siCammina(_ p: V2) -> Bool { cella(p).map { libera[$0] } ?? false }
    private(set) lazy var metriQuadri: Float = { Float(interna.filter { $0 }.count) * Self.LATO * Self.LATO }()
    func vicina(_ p: V2, entro: Float = 1.5, interna solo: Bool = false) -> V2? {
        if let c = cella(p), libera[c], !solo || interna[c] { return p }; var best: V2?, d = entro; let r = Int(entro / Self.LATO) + 1, q = (p - o) / Self.LATO, cx = Int(q.x), cz = Int(q.y)
        for z in max(0, cz - r)...max(0, min(nz - 1, cz + r)) { for x in max(0, cx - r)...max(0, min(nx - 1, cx + r)) { let i = z * nx + x; if !libera[i] || (solo && !interna[i]) { continue }; let e = punto(i).dista(p); if e < d { d = e; best = punto(i) } } }
        return best
    }
    /// si va diritti da a fino a b, con qualche centimetro di gioco ai lati
    func dritta(_ a: V2, _ b: V2) -> Bool { let l = a.dista(b), n = max(1, Int(l / 0.05)), d = (b - a) / max(l, 1e-4) * 0.04, k = V2(-d.y, d.x); for i in 0...n { let p = a + (b - a) * (Float(i) / Float(n)); if !siCammina(p) || (i > 0 && i < n && (!siCammina(p + k) || !siCammina(p - k))) { return false } }; return true }
    /// strada a piedi da a fino a b, senza toccare muri e mobili. Vuota se non c'e'
    func strada(_ a0: V2, _ b0: V2, evita: V2? = nil) -> [V2] {
        guard let a = vicina(a0), let b = vicina(b0), let s = cella(a), let g = cella(b) else { return [] }; if evita == nil && dritta(a, b) { return [b] }
        var costo = Array(repeating: Float.infinity, count: nx * nz), da = Array(repeating: -1, count: nx * nz), chiuso = Array(repeating: false, count: nx * nz), mucchio: [(Float, Int)] = [(0, s)]; costo[s] = 0
        func su(_ e: (Float, Int)) { mucchio.append(e); var i = mucchio.count - 1; while i > 0 { let p = (i - 1) / 2; if mucchio[p].0 <= mucchio[i].0 { break }; mucchio.swapAt(p, i); i = p } }
        func giu() -> Int { let r = mucchio[0].1, u = mucchio.removeLast(); if !mucchio.isEmpty { mucchio[0] = u; var i = 0; while true { let l = 2 * i + 1; if l >= mucchio.count { break }; let m = l + 1 < mucchio.count && mucchio[l + 1].0 < mucchio[l].0 ? l + 1 : l; if mucchio[i].0 <= mucchio[m].0 { break }; mucchio.swapAt(i, m); i = m } }; return r }
        while !mucchio.isEmpty { let i = giu(); if i == g { break }; if chiuso[i] { continue }; chiuso[i] = true; let x = i % nx, z = i / nx
            for u in -1...1 { for v in -1...1 where u != 0 || v != 0 { let X = x + u, Z = z + v; if X < 0 || Z < 0 || X >= nx || Z >= nz { continue }; let k = Z * nx + X; if !libera[k] || chiuso[k] || (u != 0 && v != 0 && (!libera[z * nx + X] || !libera[Z * nx + x])) { continue }
                var c = costo[i] + (u != 0 && v != 0 ? 1.414 : 1); if let e = evita { let d = punto(k).dista(e); if d < 1.1 { c += (1.1 - d) * 14 } }; if c < costo[k] { costo[k] = c; da[k] = i; su((c + punto(k).dista(b) / Self.LATO, k)) } } } }
        if da[g] < 0 && g != s { return [] }; var P = [b], i = g; while i != s && da[i] >= 0 { i = da[i]; P.append(punto(i)) }; P[P.count - 1] = a; P.reverse()
        var out: [V2] = [], q = 0; while q < P.count - 1 { var n = P.count - 1; while n > q + 1 && (!dritta(P[q], P[n]) || (evita.map { e in distaSegmento(e, P[q], P[n]) < min(0.9, P[q...n].map { $0.dista(e) }.min()! - 0.06) } ?? false)) { n -= 1 }; out.append(P[n]); q = n }; return out // si tirano dritti i tratti liberi
    }
    /// quanto si vede da a verso b: 0...1, con 1 se niente e' in mezzo
    func visuale(_ a: V3, _ b: V3) -> Float {
        var t: Float = 1; for m in pianta.mobili { if let x = m.ferma(a, b) { t = min(t, x) } }
        for m in pezzi { if let (x, _) = taglio(a.piano, b.piano, m.a, m.b), a.y + (b.y - a.y) * x < m.alto { t = min(t, x) } }; return t
    }
    /// posti dove in ginocchio ci si nasconde da chi guarda, e in piedi si spara
    func ripari(da occhio: V3) -> [Riparo] {
        var out: [Riparo] = []
        for m in pianta.mobili where m.tipo != .tavolo && m.tipo != .sedia && m.alto >= 0.4 && m.alto <= 1.35 && max(m.largo, m.fondo) > 0.7 {
            let g = Self.CORPO + 0.12, X = m.largo / 2 + g, Z = m.fondo / 2 + g
            for (x, z) in [(0, Z), (0, -Z), (X, 0), (-X, 0), (m.largo * 0.3, Z), (-m.largo * 0.3, Z), (m.largo * 0.3, -Z), (-m.largo * 0.3, -Z)] as [(Float, Float)] {
                let p = m.fuori(V2(x, z)); if !siCammina(p) || !dentro(p) { continue }; let d = p.dista(occhio.piano); if d < 1.5 || d > 9 { continue }
                if m.ferma(occhio, p.alto(0.3)) != nil && visuale(occhio, p.alto(1.45)) > 0.98 { out.append(Riparo(mobile: m, punto: p)) }
            }
        }
        return out
    }
    /// un posto qualsiasi, in vista, a una distanza giusta. Se la stanza e' minuscola, il piu' lontano che c'e'
    func posto(da occhio: V3, _ caso: () -> Float, _ buono: (V2) -> Bool = { _ in true }) -> V2? {
        if buone.isEmpty { return nil }; var best: V2?, voto: Float = -99
        for _ in 0..<14 { let p = punto(buone[min(buone.count - 1, Int(caso() * Float(buone.count)))]), d = p.dista(occhio.piano); if !buono(p) { continue }; let v = d < 1.3 ? d - 20 : -abs(d - 3) + (visuale(occhio, p.alto(1.3)) > 0.98 ? 2 : 0) + caso(); if v > voto { voto = v; best = p } }; return best
    }
}
