// Vettori e rotazioni senza librerie Apple: cosi' il cervello del gioco si puo' provare anche fuori dall'iPhone.
import Foundation

typealias V3 = SIMD3<Float>
typealias V2 = SIMD2<Float>

extension SIMD3 where Scalar == Float {
    static var su: V3 { V3(0, 1, 0) }
    static var lato: V3 { V3(1, 0, 0) }
    static var avanti: V3 { V3(0, 0, 1) }
    func per(_ b: V3) -> Float { x * b.x + y * b.y + z * b.z }
    func croce(_ b: V3) -> V3 { V3(y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x) }
    var lungo: Float { per(self).squareRoot() }
    var unitario: V3 { let l = lungo; return l > 1e-9 ? self / l : V3(0, 0, 0) }
    func dista(_ b: V3) -> Float { (self - b).lungo }
    func verso(_ b: V3, _ k: Float) -> V3 { self + (b - self) * k }
    var piano: V2 { V2(x, z) }
}
extension SIMD2 where Scalar == Float {
    func per(_ b: V2) -> Float { x * b.x + y * b.y }
    var lungo: Float { per(self).squareRoot() }
    var unitario: V2 { let l = lungo; return l > 1e-9 ? self / l : V2(0, 0) }
    func dista(_ b: V2) -> Float { (self - b).lungo }
    func alto(_ y: Float) -> V3 { V3(x, y, self.y) }
}
func limita(_ x: Float, _ a: Float, _ b: Float) -> Float { max(a, min(b, x)) }
func dolce(_ dt: Float, _ k: Float) -> Float { 1 - exp(-dt * k) }
/// differenza tra due angoli, sempre dalla parte piu' corta
func scarto(_ a: Float, _ b: Float) -> Float { atan2(sin(a - b), cos(a - b)) }

struct Quat: Equatable {
    var x: Float = 0, y: Float = 0, z: Float = 0, w: Float = 1
    static let ferma = Quat()
    init() {}
    init(_ x: Float, _ y: Float, _ z: Float, _ w: Float) { self.x = x; self.y = y; self.z = z; self.w = w }
    init(asse: V3, _ a: Float) { let s = sin(a / 2); x = asse.x * s; y = asse.y * s; z = asse.z * s; w = cos(a / 2) }
    /// prima l'imbardata, poi l'alzo, poi il rollio (ordine YXZ)
    init(alzo: Float, giro: Float, rollio: Float = 0) { self = Quat(asse: .su, giro) * Quat(asse: .lato, alzo) * Quat(asse: .avanti, rollio) }
    init(da a: V3, a b: V3) {
        let r = a.per(b) + 1
        if r < 1e-6 { self = abs(a.x) > abs(a.z) ? Quat(-a.y, a.x, 0, 0).norma : Quat(0, -a.z, a.y, 0).norma } else { let c = a.croce(b); self = Quat(c.x, c.y, c.z, r).norma }
    }
    /// da tre assi perpendicolari (le colonne della matrice)
    init(assi a: V3, _ b: V3, _ c: V3) {
        let t = a.x + b.y + c.z
        if t > 0 { let s = 0.5 / (t + 1).squareRoot(); self.init((b.z - c.y) * s, (c.x - a.z) * s, (a.y - b.x) * s, 0.25 / s) }
        else if a.x > b.y && a.x > c.z { let s = 2 * (1 + a.x - b.y - c.z).squareRoot(); self.init(0.25 * s, (b.x + a.y) / s, (c.x + a.z) / s, (b.z - c.y) / s) }
        else if b.y > c.z { let s = 2 * (1 + b.y - a.x - c.z).squareRoot(); self.init((b.x + a.y) / s, 0.25 * s, (c.y + b.z) / s, (c.x - a.z) / s) }
        else { let s = 2 * (1 + c.z - a.x - b.y).squareRoot(); self.init((c.x + a.z) / s, (c.y + b.z) / s, 0.25 * s, (a.y - b.x) / s) }
    }
    var inversa: Quat { Quat(-x, -y, -z, w) }
    var norma: Quat { let l = (x * x + y * y + z * z + w * w).squareRoot(); return l > 1e-9 ? Quat(x / l, y / l, z / l, w / l) : .ferma }
    static func * (a: Quat, b: Quat) -> Quat {
        Quat(a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z)
    }
    func gira(_ v: V3) -> V3 { let u = V3(x, y, z), t = u.croce(v) * 2; return v + t * w + u.croce(t) }
    func verso(_ b: Quat, _ k: Float) -> Quat {
        var c = x * b.x + y * b.y + z * b.z + w * b.w, e = b
        if c < 0 { c = -c; e = Quat(-b.x, -b.y, -b.z, -b.w) }
        if c > 0.9999 { return Quat(x + (e.x - x) * k, y + (e.y - y) * k, z + (e.z - z) * k, w + (e.w - w) * k).norma }
        let t = acos(min(1, c)), s = sin(t), i = sin((1 - k) * t) / s, j = sin(k * t) / s
        return Quat(x * i + e.x * j, y * i + e.y * j, z * i + e.z * j, w * i + e.w * j)
    }
}
/// rotazione che porta (direzione, piano) di partenza su quelli di arrivo
func ruota(da d0: V3, _ n0: V3, a d1: V3, _ n1: V3) -> Quat {
    func telaio(_ d: V3, _ n: V3) -> Quat { let z = d.unitario, x = n.croce(z).unitario; return Quat(assi: x, z.croce(x), z) }
    return (telaio(d1, n1) * telaio(d0, n0).inversa).norma
}
