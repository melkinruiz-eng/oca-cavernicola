// I muri riconosciuti dalla fotocamera arrivano a pezzi: qui si uniscono, si chiudono gli angoli e si completano quelli segnati a mano.
import Foundation

enum Muri {
    private static func proietta(_ m: Muro, su a: V2, _ d: V2) -> (Float, Float) { let u = (m.a - a).per(d), v = (m.b - a).per(d); return (min(u, v), max(u, v)) }
    /// due pezzi dello stesso muro diventano uno
    static func unisci(_ M: [Muro]) -> [Muro] {
        var L = M.filter { $0.lungo > 0.3 }, cambia = true
        while cambia { cambia = false; L.sort { $0.lungo > $1.lungo }
            esterno: for i in L.indices { let d = (L[i].b - L[i].a).unitario, n = V2(-d.y, d.x); for j in L.indices where j > i {
                let e = (L[j].b - L[j].a).unitario; if abs(e.per(n)) > 0.2 || abs(((L[j].a + L[j].b) / 2 - L[i].a).per(n)) > 0.22 { continue }
                let (u, v) = proietta(L[j], su: L[i].a, d), l = L[i].lungo; if u > l + 0.5 || v < -0.5 { continue }
                let lj = L[j].lungo, f = (d * l + e * (e.per(d) < 0 ? -lj : lj)).unitario, c = ((L[i].a + L[i].b) * l + (L[j].a + L[j].b) * lj) / (2 * (l + lj)), (p, q) = proietta(L[i], su: c, f), (r, s) = proietta(L[j], su: c, f) // la riga media, i pezzi lunghi contano di piu'
                L[i] = Muro(a: c + f * min(p, r), b: c + f * max(q, s), alto: max(L[i].alto, L[j].alto)); L.remove(at: j); cambia = true; break esterno } } }
        return raddrizza(L)
    }
    /// quasi tutte le stanze sono quadrate: i muri un po' storti si mettono in squadra con gli altri
    private static func raddrizza(_ M: [Muro]) -> [Muro] {
        var s = V2(0, 0); for m in M { let a = atan2(m.b.y - m.a.y, m.b.x - m.a.x) * 4; s += V2(cos(a), sin(a)) * m.lungo }; if s.lungo < 0.01 { return M }; let g = atan2(s.y, s.x) / 4
        return M.map { m in let a = atan2(m.b.y - m.a.y, m.b.x - m.a.x), k = ((a - g) / (.pi / 2)).rounded() * (.pi / 2) + g; if abs(scarto(a, k)) > 0.14 { return m }; let c = (m.a + m.b) / 2, d = V2(cos(k), sin(k)) * (m.lungo / 2); return Muro(a: c - d, b: c + d, alto: m.alto) }
    }
    /// allunga (o accorcia) i muri fino all'angolo con quello accanto
    static func angoli(_ M: [Muro], entro: Float = 0.7) -> [Muro] {
        var L = M
        for i in L.indices { for j in L.indices where j > i {
            let d = (L[i].b - L[i].a).unitario, e = (L[j].b - L[j].a).unitario; if abs(d.per(e)) > 0.5 { continue }; let c = d.x * e.y - d.y * e.x, m = L[j].a - L[i].a, x = L[i].a + d * ((m.x * e.y - m.y * e.x) / c)
            let di = min(x.dista(L[i].a), x.dista(L[i].b)), dj = min(x.dista(L[j].a), x.dista(L[j].b)); if di > entro || dj > entro { continue }
            if x.dista(L[i].a) < x.dista(L[i].b) { L[i].a = x } else { L[i].b = x }; if x.dista(L[j].a) < x.dista(L[j].b) { L[j].a = x } else { L[j].b = x } } }
        return L
    }
    /// un muro da un punto solo: prende la direzione dagli altri muri, se ce ne sono, e la lunghezza dal pavimento che ha davanti
    static func daUnPunto(_ p: V2, occhio: V2, altri: [Muro], pavimento: [V2]) -> Muro? {
        var n = (p - occhio).unitario; if n.lungo < 0.5 { return nil }
        if let g = altri.max(by: { $0.lungo < $1.lungo }) { let d = (g.b - g.a).unitario, k = V2(-d.y, d.x), s = abs(d.per(n)) > abs(k.per(n)) ? d : k; n = s.per(n) > 0 ? s : -s }
        let d = V2(-n.y, n.x); var u: Float = -0.6, v: Float = 0.6; for q in pavimento where abs((q - p).per(n)) < 1.3 { let t = (q - p).per(d); u = min(u, t - 0.15); v = max(v, t + 0.15) }
        for m in altri { let e = (m.b - m.a).unitario; if abs(e.per(d)) > 0.5 { continue }; let t = ((m.a - p).per(V2(-e.y, e.x))) / d.per(V2(-e.y, e.x)), x = p + d * t; if distaSegmento(x, m.a, m.b) > 0.7 { continue }; if t > 0.3 { v = min(v, t) } else if t < -0.3 { u = max(u, t) } } // si ferma contro i muri vicini
        return Muro(a: p + d * u, b: p + d * v, alto: 2.5)
    }
    /// vero se tra a e b c'e' un muro
    static func inMezzo(_ a: V2, _ b: V2, _ M: [Muro]) -> Bool { M.contains { m in let d = (m.b - m.a).unitario * 0.12; return taglio(a, b, m.a - d, m.b + d) != nil } }
    static func contiene(_ P: [V2], _ p: V2) -> Bool { var si = false, j = P.count - 1; for i in P.indices { if (P[i].y > p.y) != (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x { si.toggle() }; j = i }; return si }
}
