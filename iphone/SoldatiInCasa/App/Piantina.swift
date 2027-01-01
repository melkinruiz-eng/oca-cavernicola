// La pianta vista dall'alto, disegnata sullo schermo: pavimento, muri, porte, pezzi scoperti e dove sta il telefono.
import Combine
import SwiftUI

/// dove sta il telefono e da che parte guarda. Sta a parte: si aggiorna spesso, e il resto dello schermo non deve rifarsi ogni volta
@MainActor final class Telefono: ObservableObject {
    struct Posto: Equatable { var p = V2(0, 0), verso = V2(0, -1) }
    @Published private(set) var qui = Posto()
    func sta(_ p: V2, _ v: V2) { if p.dista(qui.p) > 0.04 || v.per(qui.verso) < 0.998 { qui = Posto(p: p, verso: v) } }
}
struct Tavola: Equatable { var pianta: Pianta, scoperti: [Muro] = [], dubbi: [Muro] = [] }

/// dai metri della stanza ai punti del disegno, col muro piu' lungo messo dritto
struct Quadro {
    private let c: Float, s: Float, k: Float, o: V2
    init?(_ t: Tavola, _ m: CGSize, bordo: Float = 12) {
        let p = t.pianta; var g: Float = 0; if let w = p.muri.filter({ $0.finto != true }).max(by: { $0.lungo < $1.lungo }) { let a = atan2(w.b.y - w.a.y, w.b.x - w.a.x); g = a - (a / (.pi / 2)).rounded() * (.pi / 2) }
        let c = cos(g), s = sin(g), M: [Muro] = p.muri.filter { $0.finto != true } + t.scoperti; var P: [V2] = p.pavimento ?? []
        for m in M { P.append(m.a); P.append(m.b) }; for q in p.passaggi { P.append(q.a); P.append(q.b) }
        for x in p.mobili { let u = x.largo / 2, v = x.fondo / 2; for q in [V2(-u, -v), V2(u, -v), V2(u, v), V2(-u, v)] { P.append(x.fuori(q)) } }
        if P.isEmpty { return nil }; var a = V2(.infinity, .infinity), b = -a; for q in P { let r = V2(q.x * c + q.y * s, q.y * c - q.x * s); a = V2(min(a.x, r.x), min(a.y, r.y)); b = V2(max(b.x, r.x), max(b.y, r.y)) }
        let w = Float(m.width), h = Float(m.height), k = min((w - bordo * 2) / max(b.x - a.x, 0.5), (h - bordo * 2) / max(b.y - a.y, 0.5)); self.c = c; self.s = s; self.k = k; o = V2(w, h) / 2 - (a + b) / 2 * k
    }
    func gira(_ v: V2) -> V2 { V2(v.x * c + v.y * s, v.y * c - v.x * s) }
    func punto(_ v: V2) -> V2 { gira(v) * k + o }
}
private func cg(_ v: V2) -> CGPoint { CGPoint(x: CGFloat(v.x), y: CGFloat(v.y)) }

struct Disegno: View {
    let t: Tavola
    var body: some View { Canvas { c, m in disegna(&c, m) } }
    private func disegna(_ c: inout GraphicsContext, _ m: CGSize) {
        guard let Q = Quadro(t, m) else { return }; let p = t.pianta
        func riga(_ P: [V2], _ col: Color, _ w: CGFloat) { var l = Path(); l.addLines(P.map { cg(Q.punto($0)) }); c.stroke(l, with: .color(col), lineWidth: w) }
        var suolo = Path(); let r = Segnatura.LATO * 0.52, angoli = [V2(-r, -r), V2(r, -r), V2(r, r), V2(-r, r)]
        for x in p.pavimento ?? [] { suolo.addLines(angoli.map { cg(Q.punto(x + $0)) }); suolo.closeSubpath() }; c.fill(suolo, with: .color(Color.cyan.opacity(0.4)))
        for x in p.mobili { let u = x.largo / 2, v = x.fondo / 2, B = [V2(-u, -v), V2(u, -v), V2(u, v), V2(-u, v), V2(-u, -v)]; riga(B.map(x.fuori), Color.orange, 2) }
        for x in p.muri where x.finto != true { riga([x.a, x.b], Color.white, 3) }
        for x in t.dubbi { riga([x.a, x.b], Color.orange, 4) }
        for x in p.passaggi { riga([x.a, x.b], x.tipo == .finestra ? Color.cyan : Color.green, 6) }
        for x in t.scoperti { riga([x.a, x.b], Color.red, 5) }
    }
}
/// la stessa pianta con sopra il telefono: la punta gialla e' dove guardi
struct DisegnoVivo: View {
    let t: Tavola; @ObservedObject var telefono: Telefono
    var body: some View { ZStack { Disegno(t: t); Canvas { c, m in punta(&c, m, telefono.qui) } }.accessibilityLabel("Pianta della stanza. Pezzi senza muro: \(t.scoperti.count)") }
    private func punta(_ c: inout GraphicsContext, _ m: CGSize, _ x: Telefono.Posto) {
        guard let Q = Quadro(t, m) else { return }; let w = Float(m.width), h = Float(m.height), q = Q.punto(x.p), v = Q.gira(x.verso), l = V2(-v.y, v.x)
        let p = V2(limita(q.x, 8, w - 8), limita(q.y, 8, h - 8)), coda = p - v * 6 // fuori dal foglio resta sul bordo
        var f = Path(); f.addLines([cg(p + v * 10), cg(coda + l * 6), cg(p - v * 3), cg(coda - l * 6)]); f.closeSubpath(); c.fill(f, with: .color(Color.yellow))
    }
}
