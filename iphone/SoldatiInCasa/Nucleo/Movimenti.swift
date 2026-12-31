// Le ossa del soldato e i movimenti registrati (soldato.json + soldato.bin)
import Foundation

struct Osso { let nome: String; let padre: Int; let testa: V3 }
struct Clip { let n: Int; let vel: Float; let q: [Float]; let p: [Float]; var dur: Float { Float(n - 1) / 30 } }

final class Movimenti {
    let ossa: [Osso]; let corpo: Int; let davanti: V3; let clip: [String: Clip]
    enum Errore: Error { case rovinato }

    init(json: Data, bin: Data) throws {
        guard let j = try JSONSerialization.jsonObject(with: json) as? [String: Any], let o = j["ossa"] as? [[Any]], let c = (j["corpo"] as? NSNumber)?.intValue, let m = j["mitra"] as? [String: Any], let d = m["davanti"] as? [NSNumber], let cl = j["clip"] as? [String: [String: Any]] else { throw Errore.rovinato }
        let f = { (x: Any) -> Float in (x as? NSNumber)?.floatValue ?? 0 }
        ossa = o.map { Osso(nome: $0[0] as? String ?? "", padre: Int(f($0[1])), testa: V3(f($0[2]), f($0[3]), f($0[4]))) }
        corpo = c; davanti = V3(d[0].floatValue, d[1].floatValue, d[2].floatValue)
        var tutti: [String: Clip] = [:]; let b = [UInt8](bin)
        for (nome, x) in cl {
            guard let q = x["q"] as? [NSNumber], let p = x["p"] as? [NSNumber], let n = (x["f"] as? NSNumber)?.intValue else { throw Errore.rovinato }
            let q0 = q[0].intValue, qn = q[1].intValue, p0 = p[0].intValue, pn = p[1].intValue
            guard q0 + qn * 2 <= b.count, p0 + pn * 4 <= b.count else { throw Errore.rovinato }
            let qs = (0..<qn).map { i in Float(Int16(bitPattern: UInt16(b[q0 + i * 2]) | UInt16(b[q0 + i * 2 + 1]) << 8)) / 32767 }
            let ps = (0..<pn).map { i -> Float in let k = p0 + i * 4; return Float(bitPattern: UInt32(b[k]) | UInt32(b[k + 1]) << 8 | UInt32(b[k + 2]) << 16 | UInt32(b[k + 3]) << 24) }
            tutti[nome] = Clip(n: n, vel: f(x["v"] ?? 0), q: qs, p: ps)
        }
        for serve in ["fermo", "lento", "passo", "svelto", "corsa", "giu", "ginocchio", "su"] where tutti[serve] == nil { throw Errore.rovinato }
        clip = tutti
    }
}
