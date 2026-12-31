// Segnare la stanza a mano, per gli iPhone senza il sensore che la scansiona da solo.
import Foundation

struct Segnatura {
    enum Passo { case angoli, porte, mobili }
    private(set) var passo = Passo.angoli, angoli: [V2] = [], passaggi: [Passaggio] = [], mobili: [Mobile] = [], primo: V2?
    var terra: Float = 0
    var muri: [Muro] { angoli.count < 2 ? [] : angoli.indices.filter { passo != .angoli || $0 < angoli.count - 1 }.map { Muro(a: angoli[$0], b: angoli[($0 + 1) % angoli.count]) } }
    var pianta: Pianta { Pianta(terra: terra, muri: muri, passaggi: passaggi, mobili: mobili) }
    var siVaAvanti: Bool { primo == nil && (passo != .angoli || angoli.count >= 3) }
    mutating func avanti() { if siVaAvanti { passo = passo == .angoli ? .porte : .mobili } }
    /// il punto si attacca al muro piu' vicino
    func sulMuro(_ p: V2, _ entro: Float = 0.7) -> (V2, Muro)? { let q = muri.map { m -> (V2, Muro) in let d = m.b - m.a, t = limita((p - m.a).per(d) / max(d.per(d), 1e-6), 0, 1); return (m.a + d * t, m) }.min { $0.0.dista(p) < $1.0.dista(p) }; return q.flatMap { $0.0.dista(p) < entro ? $0 : nil } }
    /// segna un punto. Falso se li' non va bene
    mutating func segna(_ p: V2, tipo: Mobile.Tipo = .divano, da occhio: V2) -> Bool {
        switch passo {
        case .angoli: if let u = angoli.last, u.dista(p) < 0.25 { return false }; angoli.append(p); return true
        case .porte:
            guard let a = primo else { guard let (q, _) = sulMuro(p) else { return false }; primo = q; return true }
            guard let (_, m) = sulMuro(a, 0.05) else { primo = nil; return false }; let d = (m.b - m.a).unitario, b = m.a + d * limita((p - m.a).per(d), 0, m.lungo); if a.dista(b) < 0.4 || b.dista(p) > 0.8 { return false }
            passaggi.append(Passaggio(tipo: .porta, a: a, b: b)); primo = nil; return true
        case .mobili:
            guard let a = primo else { primo = p; return true }; let l = a.dista(p); if l < 0.2 { return false }
            let u = (p - a) / l, c = (a + p) / 2; var n = V2(-u.y, u.x); if (c - occhio).per(n) < 0 { n = -n } // il mobile sta dietro la riga, dalla parte lontana da te
            mobili.append(Mobile(tipo: tipo, centro: c + n * (tipo.profondo / 2), giro: atan2(n.x, n.y), largo: l, fondo: tipo.profondo, alto: tipo.alto, basso: tipo == .tavolo ? 0.62 : 0)); primo = nil; return true
        }
    }
    mutating func annulla() {
        if primo != nil { primo = nil; return }
        switch passo { case .angoli: if !angoli.isEmpty { angoli.removeLast() }; case .porte: if passaggi.isEmpty { passo = .angoli } else { passaggi.removeLast() }; case .mobili: if mobili.isEmpty { passo = .porte } else { mobili.removeLast() } }
    }
}
