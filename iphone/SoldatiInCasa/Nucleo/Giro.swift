// Il giro della stanza dopo "Fatto": un poligono di muri che si correggono seguendone la base con il mirino.
import Foundation

struct Giro {
    /// il lato i va da P[i] a P[i + 1]. voto: 0 = indovinato dal colore, 1 = visto o seguito, 2 = confermato da te
    private(set) var P: [V2], voto: [Int]
    struct Tratto { var p: V2, d: V2, a: V2, b: V2; var lungo: Float { a.dista(b) } }
    init?(_ p: [V2], _ v: [Int]) { if p.count < 3 || v.count != p.count { return nil }; P = p; voto = v }
    var muri: [Muro] { P.indices.map(muro) }
    func muro(_ i: Int) -> Muro { Muro(a: P[i], b: P[(i + 1) % P.count], alto: 2.5) }
    static func area(_ P: [V2]) -> Float { var s: Float = 0; for i in P.indices { let a = P[i], b = P[(i + 1) % P.count]; s += a.x * b.y - b.x * a.y }; return s / 2 }
    private static func incrocio(_ p: V2, _ d: V2, _ q: V2, _ e: V2) -> V2? { let c = d.x * e.y - d.y * e.x; if abs(c) < 0.2 { return nil }; let m = q - p; return p + d * ((m.x * e.y - m.y * e.x) / c) }
    /// un giro buono non si incrocia da solo
    private static func sano(_ P: [V2]) -> Bool {
        let n = P.count; if n < 3 || abs(area(P)) < 1 { return false }
        for i in 0..<n { if P[i].dista(P[(i + 1) % n]) < 0.08 { return false }; for j in 0..<n where j > i + 1 && (j + 1) % n != i { if taglio(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n]) != nil { return false } } }; return true
    }

    /// la strada del mirino diventa tratti dritti: la mano trema e negli angoli taglia, quindi vale la riga media di ogni tratto
    static func tratti(_ F: [V2]) -> [Tratto] {
        if F.count < 4 { return [] }; var tieni = Set([0, F.count - 1]), pila = [(0, F.count - 1)]
        while let (a, b) = pila.popLast() { if b - a < 2 { continue }; var top: Float = 0.11, k = -1; for i in a + 1..<b { let x = distaSegmento(F[i], F[a], F[b]); if x > top { top = x; k = i } }; if k > 0 { tieni.insert(k); pila.append((a, k)); pila.append((k, b)) } }
        let K = tieni.sorted(); var T: [Tratto] = []
        for (a, b) in zip(K, K.dropFirst()) { let l = F[a].dista(F[b]); if l < 0.16 { continue }; let g = l > 0.45 ? Float(0.12) : 0, M = F[a...b].filter { $0.dista(F[a]) >= g && $0.dista(F[b]) >= g }; if M.isEmpty { continue }; if let t = media(M.count > 2 ? M : Array(F[a...b]), F[a], F[b]) { T.append(t) } }
        // due tratti quasi in fila sono lo stesso muro
        var i = 0; while i + 1 < T.count { let u = T[i], v = T[i + 1]; if u.d.per(v.d) > 0.94 && abs((v.p - u.p).per(V2(-u.d.y, u.d.x))) < 0.16 + 0.05 * u.p.dista(v.p) { let a = u.a, b = v.b, d = (b - a).unitario, l = u.lungo + v.lungo; T[i] = Tratto(p: (u.p * u.lungo + v.p * v.lungo) / l, d: d, a: a, b: b); T.remove(at: i + 1); i = max(0, i - 1) } else { i += 1 } }
        return T
    }
    private static func media(_ M: [V2], _ a: V2, _ b: V2) -> Tratto? {
        let d = (b - a).unitario, n = V2(-d.y, d.x), c = M.reduce(V2(0, 0), +) / Float(M.count); var su: Float = 0, giu: Float = 0; for q in M { let t = (q - c).per(d); su += t * (q - c).per(n); giu += t * t }
        let e = giu > 0.05 && a.dista(b) > 0.5 ? (d + n * (su / giu)).unitario : d; return Tratto(p: c, d: e, a: c + e * (a - c).per(e), b: c + e * (b - c).per(e))
    }
    /// pulisce la strada di un giro intero: le marce indietro si uniscono, gli angoli tagliati dalla mano spariscono. Una curva resta tanti pezzi dritti
    private static func pulisci(_ T: [Tratto], chiuso: Bool) -> [Tratto] {
        var T = T, ancora = true; while ancora && T.count > 3 { ancora = false; let n = T.count
            for i in 0..<(chiuso ? n : n - 1) { let j = (i + 1) % n, u = T[i], v = T[j], m = V2(-u.d.y, u.d.x); let x = u.d.per(v.d), fila = abs((v.p - u.p).per(m)) < 0.16 + 0.05 * u.p.dista(v.p)
                if x < -0.85 && fila { let w = u.lungo >= v.lungo ? u : v; T[i] = u.lungo >= v.lungo ? Tratto(p: w.p, d: w.d, a: u.a, b: u.p + u.d * (v.b - u.p).per(u.d)) : Tratto(p: w.p, d: w.d, a: v.p + v.d * (u.a - v.p).per(v.d), b: v.b); T.remove(at: j); ancora = true; break }
                if x > 0.96 && fila && i != j { let l = u.lungo + v.lungo; T[i] = Tratto(p: (u.p * u.lungo + v.p * v.lungo) / l, d: (u.d * u.lungo + v.d * v.lungo).unitario, a: u.a, b: v.b); T.remove(at: j); ancora = true; break }
                if !chiuso && i == 0 { continue }; let h = (i + n - 1) % n; if u.lungo < 0.42, abs(T[h].d.per(v.d)) < 0.5, T[h].d.per(u.d) > 0.25, v.d.per(u.d) > 0.25 { T.remove(at: i); ancora = true; break } } }
        return T
    }
    /// i muri che si vedono nascere mentre giri
    static func vivi(_ F: [V2]) -> [Muro] { squadra(pulisci(tratti(F), chiuso: false)).filter { $0.lungo > 0.5 }.map { t in Muro(a: t.p + t.d * (t.a - t.p).per(t.d), b: t.p + t.d * (t.b - t.p).per(t.d), alto: 2.5) } }
    /// allunga la strada seguita. Falso = il mirino e' saltato lontano (il telefono si e' alzato): quel punto non vale, si riprende da dove la riga finisce
    static func allunga(_ F: inout [V2], _ p: V2) -> Bool { guard let u = F.last else { F.append(p); return true }; let d = u.dista(p); if d > 0.5 { return false }; if d > 0.04 { F.append(p) }; return true }
    /// sei tornato dove avevi cominciato?
    static func tornato(_ F: [V2], entro: Float = 0.35) -> Bool {
        guard F.count > 30, let a = F.first, let b = F.last, a.dista(b) < entro else { return false }; return zip(F, F.dropFirst()).reduce(Float(0)) { $0 + $1.0.dista($1.1) } > 4 && abs(area(F)) > 1.5
    }
    /// un giro intero seguito con il mirino. nil = la strada si incrocia o non racchiude niente
    init?(seguito F: [V2]) {
        var T = Self.pulisci(Self.tratti(F), chiuso: true); if T.count < 3 { return nil }; T = Self.squadra(T); var Q = Self.spigoli(T, chiuso: true); var i = 0; while i < Q.count && Q.count > 3 { if Q[i].dista(Q[(i + 1) % Q.count]) < 0.12 { Q.remove(at: i); i = 0 } else { i += 1 } }
        if Self.area(Q) < 0 { Q.reverse() }; if !Self.sano(Q) || abs(Self.area(Q)) < abs(Self.area(F)) * 0.7 { return nil }; P = Q; voto = Array(repeating: 2, count: Q.count)
    }
    /// quasi in squadra con la stanza: si mette in squadra. I pezzi di una curva no
    private static func squadra(_ T: [Tratto]) -> [Tratto] {
        var s = V2(0, 0); for t in T { let g = atan2(t.d.y, t.d.x) * 4; s += V2(cos(g), sin(g)) * t.lungo * t.lungo }; if s.lungo < 0.01 { return T }; let g = atan2(s.y, s.x) / 4
        return T.indices.map { i in let t = T[i]; func piega(_ j: Int) -> Bool { let x = t.d.per(T[(j + T.count) % T.count].d); return x > 0.5 && x < 0.985 }; if T.count > 4 && t.lungo < 1.6 && (piega(i - 1) || piega(i + 1)) { return t }; let a = atan2(t.d.y, t.d.x), k = ((a - g) / (.pi / 2)).rounded() * (.pi / 2) + g; if abs(scarto(a, k)) > (t.lungo > 1.2 ? 0.07 : t.lungo > 0.6 ? 0.16 : 0.35) { return t }; var w = t; w.d = V2(cos(k), sin(k)); return w }
    }
    /// gli angoli tra un tratto e il seguente. Se due tratti sono paralleli in mezzo ci va uno scalino
    private static func spigoli(_ T: [Tratto], chiuso: Bool) -> [V2] {
        var out: [V2] = []; for i in 0..<(chiuso ? T.count : T.count - 1) { let u = T[i], v = T[(i + 1) % T.count]; if let x = incrocio(u.p, u.d, v.p, v.d), x.dista(u.b) < 1, x.dista(v.a) < 1 { out.append(x) } else if u.d.per(v.d) > 0.9, abs((v.a - u.b).per(V2(-u.d.y, u.d.x))) < 0.15 { out.append((u.b + v.a) / 2) } else { let m = (u.b + v.a) / 2; out.append(u.p + u.d * (m - u.p).per(u.d)); out.append(v.p + v.d * (m - v.p).per(v.d)) } }; return out
    }

    /// hai seguito la base dei muri: un muro solo, una nicchia, o tutto il giro. Falso se non ha senso
    mutating func segue(_ F: [V2]) -> Bool {
        var T = Self.tratti(F); if T.isEmpty { return false }
        let strada = T.reduce(Float(0)) { $0 + $1.lungo }
        if T.count >= 4, T[0].a.dista(T[T.count - 1].b) < 0.9 || (T[0].d.per(T[T.count - 1].d) > 0.94 && abs((T[0].p - T[T.count - 1].p).per(V2(-T[0].d.y, T[0].d.x))) < 0.25), strada > 4 { // tutto il giro in una volta
            if T.count > 4, let z = T.last, T[0].d.per(z.d) > 0.94, abs((T[0].p - z.p).per(V2(-z.d.y, z.d.x))) < 0.25 { let u = T[0], l = u.lungo + z.lungo; T[0] = Tratto(p: (u.p * u.lungo + z.p * z.lungo) / l, d: u.lungo > z.lungo ? u.d : z.d, a: z.a, b: u.b); T.removeLast() }
            var Q = Self.spigoli(Self.squadra(T), chiuso: true); if Self.area(Q) < 0 { Q.reverse() }; if Self.sano(Q) && Self.area(Q) > abs(Self.area(P)) * 0.55 { P = Q; voto = Array(repeating: 2, count: Q.count); return true }
        }
        var fatto = false; let vecchio = self
        // ogni tratto va sul lato che gli somiglia; se piu' tratti stanno sullo stesso lato a profondita' diverse vince la piu' seguita
        for i in P.indices { let m = muro(i), d = (m.b - m.a).unitario, n = V2(-d.y, d.x), l = m.lungo; var K: [(o: Float, t: Tratto)] = []
            for t in T { if abs(t.d.per(d)) < 0.95 { continue }; let s = (t.a - m.a).per(d), e = (t.b - m.a).per(d), sopra = min(l, max(s, e)) - max(0, min(s, e)), o = (t.p - m.a).per(n); if sopra < min(0.45, l * 0.5) || abs(o) > (voto[i] == 2 ? 0.45 : 0.8) { continue }
                if P.indices.contains(where: { j in let w = muro(j), e = (w.b - w.a).unitario; return j != i && abs(e.per(t.d)) > 0.95 && distaSegmento(t.p, w.a, w.b) < abs(o) }) { continue }; K.append((o, t)) } // e' piu' vicino a un altro lato
            var best: Float = 0, scelti: [(o: Float, t: Tratto)] = []; for k in K { let G = K.filter { abs($0.o - k.o) < 0.13 }, s = G.reduce(Float(0)) { $0 + $1.t.lungo }; if s > best { best = s; scelti = G } }; if best < 0.3 { continue }
            let p = scelti.reduce(V2(0, 0)) { $0 + $1.t.p * $1.t.lungo } / best, lungo = scelti.max { $0.t.lungo < $1.t.lungo }!.t; if accosta(i, p, lungo.lungo > 1 && abs(lungo.d.per(n)) > 0.04 ? lungo.d : d, 2) { fatto = true } }
        // quello che sta fra un lato e l'altro e non ci somiglia: una nicchia, un pilastro, un angolo che mancava
        if T.count >= 4 && innesta(T) { fatto = true }
        if !Self.sano(P) { self = vecchio; return false }; return fatto
    }
    /// sposta un lato e rifa' i suoi due angoli
    @discardableResult mutating func accosta(_ i: Int, _ p: V2, _ d: V2, _ v: Int) -> Bool {
        let n = P.count, h = (i + n - 1) % n, k = (i + 1) % n, e = (P[i] - P[h]).unitario, f = (P[(k + 1) % n] - P[k]).unitario; guard let x = Self.incrocio(p, d, P[i], e), let y = Self.incrocio(p, d, P[k], f), x.dista(P[i]) < 1.6, y.dista(P[k]) < 1.6, (y - x).per(P[k] - P[i]) > 0 else { return false }
        var Q = P; Q[i] = x; Q[k] = y; if !Self.sano(Q) { return false }; P = Q; voto[i] = max(voto[i], v); return true
    }
    private mutating func innesta(_ T0: [Tratto]) -> Bool {
        func su(_ t: Tratto) -> Int? { P.indices.filter { i in let m = muro(i), d = (m.b - m.a).unitario; return abs(t.d.per(d)) > 0.94 && distaSegmento(t.p, m.a, m.b) < 0.14 }.min { distaSegmento(t.p, muro($0).a, muro($0).b) < distaSegmento(t.p, muro($1).a, muro($1).b) } }
        var T = Self.squadra(T0); guard let a0 = T.indices.first(where: { su(T[$0]) != nil }), let i0 = su(T[a0]) else { return false }; if T[a0].d.per(P[(i0 + 1) % P.count] - P[i0]) < 0 { T = T.reversed().map { Tratto(p: $0.p, d: -$0.d, a: $0.b, b: $0.a) } }
        var fatto = false, k = 0; while k < T.count { guard let i = su(T[k]) else { k += 1; continue }; guard let z = T.indices.first(where: { $0 > k && su(T[$0]) != nil }) else { break }; if z - k < 3 { k = z; continue } // in mezzo servono almeno due tratti nuovi
            let j = su(T[z])!, n = P.count, C = Self.spigoli(Array(T[k...z]), chiuso: false), passi = (j - i + n) % n; if passi > n / 2 + 1 { k = z; continue }
            func sul(_ q: V2, _ i: Int) -> V2 { let m = muro(i), d = (m.b - m.a).unitario; return m.a + d * (q - m.a).per(d) }; var D = C; D[0] = sul(D[0], i); D[D.count - 1] = sul(D[D.count - 1], j)
            var Q: [V2] = [], V: [Int] = []; if i == j { for h in 0..<n { let g = (i + h) % n; Q.append(P[g]); V.append(voto[g]); if h == 0 { Q += D; V += Array(repeating: 2, count: D.count) } } } else { Q = [P[i]] + D; V = [voto[i]] + Array(repeating: 2, count: D.count); V[V.count - 1] = voto[j]; var g = (j + 1) % n; while g != i { Q.append(P[g]); V.append(voto[g]); g = (g + 1) % n } }
            if Self.sano(Q) && Self.area(Q) > Self.area(P) * 0.6 { P = Q; voto = V; fatto = true }; k = z }
        return fatto
    }
    /// un tocco solo alla base di un muro: il lato va li'. nil = nessun lato vicino
    mutating func tocca(_ p: V2) -> Bool {
        let K = P.indices.map { i -> (Int, Float) in let m = muro(i); return (i, distaSegmento(p, m.a, m.b)) }.filter { $0.1 < (voto[$0.0] == 0 ? 0.6 : 0.35) }; guard let (i, _) = K.min(by: { $0.1 < $1.1 }) else { return false }; let m = muro(i); return accosta(i, p, (m.b - m.a).unitario, 2)
    }
    /// la fotocamera ha riconosciuto altri muri: aggiustano solo i lati ancora indovinati
    mutating func guarda(_ M: [Muro]) -> Bool {
        var fatto = false; for m in M { let c = (m.a + m.b) / 2, e = (m.b - m.a).unitario; if m.lungo < 0.6 { continue }
            for i in P.indices where voto[i] == 0 { let w = muro(i), d = (w.b - w.a).unitario; if abs(d.per(e)) < 0.97 || distaSegmento(c, w.a, w.b) > 0.45 || m.lungo < w.lungo * 0.25 { continue }; if accosta(i, c, d, 1) { fatto = true }; break } }; return fatto
    }
}
