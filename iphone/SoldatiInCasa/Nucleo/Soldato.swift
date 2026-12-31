// Il soldato: gambe e corpo si muovono con movimenti registrati da persone vere, braccia, arma e sguardo si calcolano sul momento.
// Le ossa a riposo non hanno rotazione, quindi la rotazione di un osso e' gia' quella che subisce il corpo in quel punto.
import Foundation

final class Soldato {
    enum Basso { case su, scende, ginocchio, sale }
    enum Evento: String { case passo, stoffa, arrivato, cade, tonfo, ferro }
    enum Ritmo: String { case lento, passo, svelto, corsa }
    struct Colpo { let t: Float; let testa: Bool; let punto: V3 }

    let D: Movimenti; private(set) var ix: [String: Int] = [:]
    private var pad: [Int] = [], off: [V3] = [], rip: [V3] = []
    private(set) var L: [Quat], R: [Quat], P: [V3]
    /// dove sta l'arma, nello spazio del soldato
    private(set) var armaP = V3(0, 0, 0), armaQ = Quat()
    var pos = V3(0, 0, 0), dir: Float = 0, vel: Float = 0, t: Float
    private(set) var mira: Float = 0; var vuoleMira = false
    private(set) var basso = Basso.su
    /// 1 = movimenti da parata; di piu' = scattante. Sopra 1 sa anche correre di lato e all'indietro tenendoti sotto mira
    var rapido: Float = 1; private(set) var indietro = false; private var voltato: Float = 9, poi: Float = 0, giro: Float = 0, torsione: Float = 0, collo: Float = 0
    /// l'ultima posa del movimento appena lasciato, e quanto ne resta: cambiando movimento il corpo non salta
    private var scia: [Float] = [], quanta: Float = 0
    /// 1 = si rannicchia sotto il bordo del riparo
    var acquattato = false; private var acq: Float = 0
    var meta: V3?; var ritmo = Ritmo.passo; var vita = 3; var sguardo = V3(0, 1.6, 3); var eventi: [Evento] = []
    private(set) var caduto = false; private(set) var chiusi: Float = 0; var caso: () -> Float = { Float.random(in: 0..<1) }
    private var fase: Float = 0, pesi: [String: Float] = ["fermo": 1], buf: [Float], tmp: [Float], tg: Float = 0, rinculo: Float = 0, colpo = V3(0, 0, 0), colpoV = V3(0, 0, 0), palpebra: Float = 2, gira_ = false, largo: Float?
    private struct Mano { let d: V3, a: V3 }
    private var mano: [String: Mano] = [:]

    init(_ D: Movimenti) {
        self.D = D; let n = D.ossa.count; L = Array(repeating: Quat(), count: n); R = L; P = D.ossa.map { $0.testa }; rip = P; t = Float.random(in: 0..<9)
        buf = Array(repeating: 0, count: D.corpo * 4 + 3); tmp = buf
        for (i, o) in D.ossa.enumerated() { ix[o.nome] = i; pad.append(o.padre); off.append(o.padre < 0 ? o.testa : o.testa - D.ossa[o.padre].testa) }
        for l in ["L", "R"] { let r = { (s: String) in self.rip[self.ix[l + " " + s]!] }; mano[l] = Mano(d: (r("Finger2") - r("Hand")).unitario, a: (r("Finger1") - r("Finger4")).unitario) }
    }
    private func i(_ n: String) -> Int { ix[n]! }
    func osso(_ n: String) -> V3 { P[i(n)] }
    /// un punto del soldato nello spazio della stanza
    func fuori(_ p: V3) -> V3 { Quat(asse: .su, dir).gira(p) + pos }
    func dentro(_ p: V3) -> V3 { Quat(asse: .su, -dir).gira(p - pos) }
    var bocca: V3 { fuori(armaQ.gira(V3(0.012, 0.118, 0.3)) + armaP) }
    /// posizione dell'osso rispetto al padre, con le palpebre
    func spostamento(_ k: Int) -> V3 { if k == 0 { return P[0] }; var o = off[k]; if D.ossa[k].nome.hasSuffix("EyeBlinkTop") { o.y -= 0.0016 + chiusi * 0.0072 }; return o }

    // MARK: movimenti registrati
    private func campiona(_ n: String, _ t: Float, _ out: inout [Float]) {
        let c = D.clip[n]!, N = D.corpo, f = limita(t, 0, 1) * Float(c.n - 1), i = min(c.n - 2, Int(f)), k = f - Float(i), a = i * N * 4, b = a + N * 4
        for j in 0..<N * 4 { out[j] = c.q[a + j] * (1 - k) + c.q[b + j] * k }
        for j in 0..<3 { out[N * 4 + j] = c.p[i * 3 + j] * (1 - k) + c.p[i * 3 + 3 + j] * k }
    }
    private func somma(_ k: Float) {
        let N = D.corpo * 4
        for j in stride(from: 0, to: N, by: 4) { var c: Float = 0; for u in 0..<4 { c += buf[j + u] * tmp[j + u] }; let s = c < 0 ? -k : k; for u in 0..<4 { buf[j + u] = buf[j + u] * (1 - k) + tmp[j + u] * s } }
        for u in 0..<3 { buf[N + u] = buf[N + u] * (1 - k) + tmp[N + u] * k }
    }
    private func catena(_ da: Int = 0) { for i in da..<L.count { let p = pad[i]; if p < 0 { R[i] = L[i]; continue }; R[i] = R[p] * L[i]; P[i] = R[p].gira(off[i]) + P[p] } }
    private func gira(_ n: String, _ q: Quat) { metti(n, q * R[i(n)]) }
    private func metti(_ n: String, _ q: Quat) { let k = i(n), p = pad[k]; L[k] = p < 0 ? q : R[p].inversa * q; catena(k) }
    /// braccio o gamba: porta la fine dell'arto sul punto t, col gomito (o ginocchio) verso polo
    private func arto(_ a: String, _ b: String, _ c: String, _ t: V3, _ polo: V3, _ fine: Quat?) {
        let A = P[i(a)], rA = rip[i(a)], rB = rip[i(b)], rC = rip[i(c)], l1 = rA.dista(rB), l2 = rB.dista(rC), dd = t - A, D = limita(dd.lungo, 0.12, (l1 + l2) * 0.995), d = dd.unitario
        let x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = max(1e-6, l1 * l1 - x * x).squareRoot(), o = (polo - d * polo.per(d)).unitario, g = A + d * x + o * h, T = A + d * D
        let d1 = g - A, d2 = T - g, n1 = d1.croce(d2), r1 = rB - rA, r2 = rC - rB, n0 = r1.croce(r2)
        metti(a, ruota(da: r1, n0, a: d1, n1)); var f = ruota(da: r2, n0, a: d2, n1)
        if let fine { // il polso non puo' torcersi da solo: meta' della torsione la fa l'avambraccio
            let s = r2.unitario, rel = f.inversa * fine, k = V3(rel.x, rel.y, rel.z).per(s); var tw = Quat(s.x * k, s.y * k, s.z * k, rel.w)
            if tw.x * tw.x + tw.y * tw.y + tw.z * tw.z + tw.w * tw.w > 1e-6 { tw = tw.norma; if tw.w < 0 { tw = Quat(-tw.x, -tw.y, -tw.z, -tw.w) }; f = f * Quat.ferma.verso(tw, 0.55) }
        }
        metti(b, f); if let fine { metti(c, fine) }
    }

    // MARK: ordini
    /// poi = strada che resta dopo questo punto: se ce n'e' non rallenta arrivando
    func vai(_ p: V3, _ r: Ritmo = .passo, poi q: Float = 0) { poi = q; meta = V3(p.x, 0, p.z); ritmo = r; if basso != .su { alza() } }
    func ferma() { meta = nil }
    func inginocchia() { if basso == .su && !caduto { basso = .scende; tg = 0; meta = nil; eventi.append(.stoffa) } }
    func alza() { if basso == .ginocchio || basso == .scende { if basso == .scende { lascia() }; tg = basso == .scende ? 1 - tg : 0; basso = .sale; eventi.append(.stoffa) } }
    private func lascia() { scia = buf; quanta = 1 }
    func spara() -> Bool { if caduto || mira < 0.85 { return false }; rinculo = 1; return true }
    /// vero se il colpo lo mette fuori gioco. Punto e verso sono nello spazio della stanza
    @discardableResult func colpisci(_ punto: V3, _ verso: V3, testa: Bool) -> Bool {
        if caduto { return false }; vita -= testa ? max(3, vita) : 1; let v = Quat(asse: .su, -dir).gira(verso), y = punto.y - pos.y
        colpoV += V3(v.x * 9 * (y > 1 ? 1 : 0.5), 3, 7); if vita <= 0 { cade(verso, testa); return true }; return false
    }

    // MARK: ogni fotogramma
    func passo(_ dt0: Float, occhio: V3) {
        let dt = min(dt0, 0.05); t += dt; if caduto { crolla(dt); return }
        let C = D.clip, dist = meta.map { ($0.piano).dista(pos.piano) } ?? 0, vMax = C[ritmo.rawValue]!.vel
        if meta != nil && dist < 0.12 { meta = nil; eventi.append(.arrivato) }
        // se deve allontanarsi non ti volta le spalle, ma non cambia idea a ogni passo
        voltato += dt; if let m = meta, vuoleMira, rapido > 1 { let d = abs(scarto(atan2(m.x - pos.x, m.z - pos.z), atan2(occhio.x - pos.x, occhio.z - pos.z))), v = d > (indietro ? 1.1 : 1.95); if v != indietro && (voltato > 0.6 || vel < 0.4) { indietro = v; voltato = 0 } } else if !vuoleMira { indietro = false }
        let curva = meta.map { abs(scarto(atan2($0.x - pos.x, $0.z - pos.z) + (indietro ? .pi : 0), dir)) } ?? 0 // nelle curve strette rallenta, se no sbanda contro i muri
        let v0 = min(vMax, indietro ? 1.9 : 9); let vuole = meta != nil && basso == .su ? min(v0, 0.35 + (dist + poi) * 1.6 * rapido) * limita(1.5 - curva * 1.3, 0.12, 1) : 0; vel += (vuole - vel) * dolce(dt, rapido > 1 && vuole < vel && curva > 0.5 ? 16 : 5 * rapido); if vel < 0.03 && vuole == 0 { vel = 0 }
        // da fermo guarda verso di te, quando cammina guarda dove va
        let fermo = meta == nil, verso = meta.map { atan2($0.x - pos.x, $0.z - pos.z) + (indietro ? .pi : 0) } ?? atan2(occhio.x - pos.x, occhio.z - pos.z); var g = scarto(verso, dir)
        if fermo && abs(g) < 0.35 && !gira_ { g = 0 } else { gira_ = fermo && abs(g) > 0.06 }
        let gm = limita(g * (rapido > 1 ? 11 : 4), rapido > 1 ? -8 : -2.6, rapido > 1 ? 8 : 2.6) * (basso == .su ? 1 : 0.5); giro += (gm - giro) * (rapido > 1 ? dolce(dt, 26) : 1); dir += giro * dt; sguardo = Quat(asse: .su, -giro * dt).gira(sguardo); let girando: Float = fermo && abs(gm) > 0.2 ? 0.55 : 0
        let avanza = indietro ? -vel : vel; pos.x += sin(dir) * avanza * dt; pos.z += cos(dir) * avanza * dt
        // quale movimento, e quanto
        var w: [String: Float] = [:]; let v = max(vel, girando * 0.8)
        if basso == .scende { tg += rapido > 1 ? dt / 0.34 : dt / (C["giu"]!.dur / 2.3); w["giu"] = 1; if tg >= 1 { lascia(); basso = .ginocchio; pesi = ["ginocchio": 1] } } else if basso == .sale { tg += rapido > 1 ? dt / 0.38 : dt / (C["su"]!.dur / 2.3); w["su"] = 1; if tg >= 1 { lascia(); basso = .su; pesi = ["fermo": 1] } }
        if basso == .ginocchio { w["ginocchio", default: 0] = 1 } else if basso == .su {
            let S: [(String, Float)] = [("fermo", 0)] + ["lento", "passo", "svelto", "corsa"].map { ($0, C[$0]!.vel) }; var i = 0; while i < 3 && v > S[i + 1].1 { i += 1 }
            let k = limita((v - S[i].1) / (S[i + 1].1 - S[i].1), 0, 1); w[S[i].0] = 1 - k; w[S[i + 1].0, default: 0] += k
        }
        let TUTTI = ["fermo", "lento", "passo", "svelto", "corsa", "giu", "ginocchio", "su"]
        for n in TUTTI { let p = pesi[n] ?? 0; var q = p + ((w[n] ?? 0) - p) * dolce(dt, (n == "giu" || n == "su" ? 14 : 9) * rapido); if q < 0.004 { q = 0 }; pesi[n] = q }
        var cad: Float = 0, pc: Float = 0; for n in ["lento", "passo", "svelto", "corsa"] { let p = pesi[n]!; if p > 0 { pc += p; cad += p * v / C[n]!.vel / C[n]!.dur } }
        let prima = fase; if pc > 0 { fase += dt * limita(cad / pc, 0.35, 2.2) * (indietro ? -1 : 1) }; if pc > 0.3 && floor(prima * 2 + 0.55) != floor(fase * 2 + 0.55) { eventi.append(.passo) }
        let fz = fase - floor(fase); var fatto: Float = 0
        for n in TUTTI {
            let p = pesi[n]!; if p == 0 { continue }; let q: Float
            switch n { case "lento": q = (fz + 0.5).truncatingRemainder(dividingBy: 1); case "giu": q = rapido > 1 ? 0.13 + tg * 0.53 : tg; case "su": q = rapido > 1 ? 0.15 + tg * 0.57 : tg; /* di fretta si usa solo il pezzo in cui si muove davvero */ case "fermo", "ginocchio": q = (t / C[n]!.dur).truncatingRemainder(dividingBy: 1); default: q = fz }
            if fatto == 0 { campiona(n, q, &buf); fatto = p } else { campiona(n, q, &tmp); fatto += p; somma(p / fatto) }
        }
        if quanta > 0 { tmp = scia; somma(quanta * quanta * (3 - 2 * quanta)); quanta = max(0, quanta - dt / 0.13) }
        let N = D.corpo; for i in 0..<N { L[i] = Quat(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2], buf[i * 4 + 3]).norma }; for i in N..<L.count { L[i] = Quat() }
        P[0] = V3(buf[N * 4], buf[N * 4 + 1], buf[N * 4 + 2]); catena(); posa(dt, occhio)
    }
    private func posa(_ dt: Float, _ occhio: V3) {
        let inPiedi = limita((P[0].y - 0.55) / 0.3, 0, 1), piano = 1 - limita((vel - 1.6) / 1, 0, 1); let alle = atan2(sguardo.x, sguardo.z); mira += ((vuoleMira && abs(alle) < 2.1 ? 1 : 0) - mira) * dolce(dt, (vuoleMira ? 9 : 5) * rapido); rinculo *= exp(-dt * 13); acq += ((acquattato && basso == .ginocchio ? 1 : 0) - acq) * dolce(dt, 6)
        let m = mira * mira * (3 - 2 * mira); sguardo = sguardo.verso(dentro(occhio), dolce(dt, rapido > 1 ? 16 : 6))
        colpoV += colpo * (-140 * dt); colpoV *= exp(-dt * 13); colpo += colpoV * dt // molla della botta ricevuta
        // gambe piu' larghe e ginocchia un po' piegate, come chi e' pronto a scattare
        var S: [String: (p: V3, r: Quat, g: V3)] = [:]; for l in ["L", "R"] { let a = P[i(l + " Thigh")], p = P[i(l + " Foot")]; S[l] = (p, R[i(l + " Foot")], (P[i(l + " Calf")] - (a + p) * 0.5).unitario) }
        let fermo = inPiedi * (1 - limita(vel / 0.5, 0, 1)) * (gira_ ? 0.3 : 1), l0 = largo ?? 1, pi = l0 + (fermo - l0) * dolce(dt, 5); largo = pi
        P[0].y -= (0.03 - 0.005 * pi + 0.1 * limita(colpo.y, 0, 0.5)) * inPiedi; P[0].z -= 0.02 * pi; P[0].x += sin(t * 0.7) * 0.008 * pi; catena(1)
        // quando corre di lato il bacino si gira a meta' strada verso di te, i piedi restano nella direzione della corsa
        let R0 = R[0], corsaMira = rapido > 1 ? m * limita(vel / 0.6, 0, 1) : 0; if corsaMira > 0.01 { P[0].y -= 0.075 * corsaMira; let c = P[0]; L[0] = Quat(asse: .su, limita(atan2(sguardo.x - c.x, sguardo.z - c.z) * 0.22, -0.32, 0.32) * corsaMira) * L[0]; catena(); P[0] = c; catena(1) }
        // il busto si gira verso di te
        let G0 = sguardo, petto = osso("Spine2"), aY = atan2(G0.x - petto.x, G0.z - petto.z), aP = atan2(G0.y - petto.y - 0.2, hypotf(G0.x - petto.x, G0.z - petto.z)), f = R[i("Spine2")].gira(.avanti), ora = atan2(f.x, f.z)
        let segue = limita(0.35 + 0.65 * m, 0, 1), tx = 1.1 + 0.4 * corsaMira, ty = abs(aY) > 2.3 && aY * torsione < 0 ? -aY : aY; torsione += rapido > 1 ? limita((limita(ty, -tx, tx) - torsione) * dolce(dt, 28), -7 * dt, 7 * dt) : limita(ty, -tx, tx) - torsione // chi ti passa dietro la schiena non fa scattare il busto dall'altra parte
        let dy = limita((torsione - ora - 0.22 * m) * segue, -1 - 0.25 * corsaMira, 1 + 0.25 * corsaMira), su = asin(limita(f.y, -1, 1)), dp = limita(-(aP * 0.6 * m - 0.1 * piano - 0.04 * m) + su * 0.8 * m, -0.7, 0.7)
        for n in ["Spine", "Spine1", "Spine2"] { gira(n, Quat(asse: .su, dy / 3 + colpo.x * 0.5) * Quat(asse: .lato, dp / 3 - colpo.z * 0.45 + acq * 0.34)) }
        // le gambe dopo il busto: nello scheletro sono attaccate alla schiena, che girandosi le porterebbe con se'
        for l in ["L", "R"] {
            let s: Float = l == "L" ? 1 : -1; var q = S[l]!; q.p.x += s * 0.05 * pi; q.p.z += s * 0.12 * pi; q.r = Quat(asse: .su, (l == "L" ? 0.12 : -0.5) * pi) * q.r
            arto(l + " Thigh", l + " Calf", l + " Foot", q.p, R0.gira(V3(s * 0.18, 0, 1)) * inPiedi + q.g * (1 - inPiedi), nil); metti(l + " Foot", q.r) // in ginocchio il ginocchio va dove dice il movimento
        }
        // testa e occhi
        let T = osso("Head"), hy = atan2(G0.x - T.x, G0.z - T.z), hp = atan2(G0.y - T.y - 0.1, hypotf(G0.x - T.x, G0.z - T.z)), pf = R[i("Spine2")].gira(.avanti), py = atan2(pf.x, pf.z), sy = scarto(hy, py), sz = abs(sy) > 2.3 && sy * collo < 0 ? -sy : sy; collo += rapido > 1 ? limita((limita(sz, -1.15, 1.15) - collo) * dolce(dt, 30), -8 * dt, 8 * dt) : limita(sz, -1.15, 1.15) - collo; let ey = py + collo
        let G = Quat(alzo: -limita(hp, -0.7, 0.6) + 0.07 * m - colpo.z * 0.8, giro: ey + colpo.x * 0.6, rollio: -0.1 * m + sin(t * 0.43) * 0.02)
        metti("Neck", R[i("Neck")].verso(G, 0.45)); metti("Head", G); occhi(dt)
        // l'arma: bassa davanti al petto, oppure puntata
        let h = osso("Head"), b = (G0 - h) * V3(1, 0, 1), resp = sin(t * 1.5) * 0.004, trX = (sin(t * 2.3) + sin(t * 3.7 + 1)) * 0.0035, trY = (sin(t * 1.9 + 2) + sin(t * 4.1)) * 0.0035
        let Rm = Quat(alzo: -limita(atan2(G0.y - (h.y - 0.1), hypotf(G0.x - h.x, G0.z - h.z)), -0.8, 0.8) + trY - rinculo * 0.11, giro: atan2(b.x, b.z) + trX), pm = Rm.gira(V3(-0.035, -0.19, 0.33 - rinculo * 0.045)) + h
        let cb = Quat(asse: .su, py), corre = 1 - piano, Rp = cb * Quat(alzo: 0.72 - corre * 0.9, giro: 0.5 + corre * 0.35, rollio: 0.18), pp = cb.gira(V3(-0.1, -0.36 + resp + corre * 0.06, 0.265)) + h
        armaP = pp.verso(pm, m); armaP.y += sin(m * Float.pi) * 0.015; armaQ = Rp.verso(Rm, m); if colpo.per(colpo) > 1e-4 { armaQ = Quat(asse: .lato, -colpo.z * 0.7) * Quat(asse: .su, colpo.x) * armaQ }
        // clavicole un po' in avanti, poi le due mani sulle impugnature
        gira("L Clavicle", Quat(asse: .su, -(0.2 + 0.12 * m))); gira("R Clavicle", Quat(asse: .su, 0.1 + 0.06 * m))
        impugna("R", V3(0.012, -0.002, 0.004), V3(0, 0.97, 0.24), V3(0, -0.24, 0.97), V3(-1, -0.75 + 0.12 * m, -0.25)); impugna("L", D.davanti + V3(0.004, 0, 0), V3(0, 0.99, 0.12), V3(-0.18, -0.1, 1), V3(1, -1.15, 0.15))
    }
    /// punto dell'impugnatura, verso dell'asse (dal mignolo all'indice) e delle nocche, nello spazio dell'arma
    private func impugna(_ l: String, _ punto: V3, _ asse: V3, _ avanti: V3, _ gomito: V3) {
        let q = armaQ, M = mano[l]!, s: Float = l == "R" ? -1 : 1, d1 = q.gira(avanti), H = ruota(da: M.d, M.a, a: d1, q.gira(asse)), p = q.gira(punto) + armaP + d1.unitario * -0.078 + q.gira(V3(s, 0, 0)) * 0.032
        arto(l + " UpperArm", l + " Forearm", l + " Hand", p, R[i("Spine2")].gira(gomito), H); dita(l)
    }
    private func dita(_ l: String) { // le dita si chiudono intorno all'impugnatura; l'indice destro resta sul grilletto
        let M = mano[l]!, s: Float = l == "R" ? -1 : 1
        for f in 1..<5 { let g: [Float] = l == "R" && f == 1 ? [0.35, 0.75, 0.4] : [1.05, 1.35, 0.85]; for (k, j) in ["", "1", "2"].enumerated() { L[i("\(l) Finger\(f)\(j)")] = Quat(asse: M.a, s * g[k]) } }
        L[i(l + " Finger0")] = Quat(asse: M.d, -s * 0.75); L[i(l + " Finger01")] = Quat(asse: M.a, s * 0.5); L[i(l + " Finger02")] = Quat(asse: M.a, s * 0.55); catena(i(l + " Finger0"))
    }
    private func occhi(_ dt: Float) { palpebra -= dt; if palpebra < 0 { palpebra = 1.6 + caso() * 3.6 }; chiusi = caduto ? 1 : limita(1 - abs(palpebra - 0.09) / 0.085, 0, 1) }

    // MARK: la caduta. Il corpo diventa un insieme di punti pesanti legati tra loro
    private struct Punto { var p: V3, o: V3, r: Float }
    private struct Laccio { let a: Int, b: Int, l: Float, k: Float, min: Bool }
    private enum K: Int, CaseIterable { case bacino, petto, collo, sL, sR, gL, gR, mL, mR, aL, aR, kL, kR, pL, pR, cima }
    private var punti: [Punto] = [], lacci: [Laccio] = [], tc: Float = 0, resto: Float = 0, tonfato = false, qBac = Quat(), qPet = Quat(), segue: [(d: V3, q: Quat)] = [], testaS = (d: V3.su, q: Quat()), armaV = V3(0, 0, 0), armaW = V3(0, 0, 0), armaFerma: Float = 0, armaA = Quat(), armaB = Quat(), armaY: Float = 0
    private static let ARTI: [(String, K, K)] = [("L UpperArm", .sL, .gL), ("L Forearm", .gL, .mL), ("R UpperArm", .sR, .gR), ("R Forearm", .gR, .mR), ("L Thigh", .aL, .kL), ("L Calf", .kL, .pL), ("R Thigh", .aR, .kR), ("R Calf", .kR, .pR)]
    private func k(_ x: K) -> V3 { punti[x.rawValue].p }
    private func tronco() -> (Quat, Quat) {
        let f = { (a: K, b: K, c: K, e: K) -> Quat in let x = (self.k(a) - self.k(b)).unitario; var y = self.k(c) - self.k(e); y = (y - x * y.per(x)).unitario; return Quat(assi: x, y, x.croce(y)) }
        return (f(.aL, .aR, .petto, .bacino), f(.sL, .sR, .collo, .bacino))
    }
    private func cade(_ verso: V3, _ testa: Bool) {
        caduto = true; let v = Quat(asse: .su, -dir).gira((verso * V3(1, 0, 1)).unitario)
        let G: [(String, Float)] = [("Pelvis", 0.13), ("Spine2", 0.13), ("Neck", 0.08), ("L UpperArm", 0.08), ("R UpperArm", 0.08), ("L Forearm", 0.06), ("R Forearm", 0.06), ("L Hand", 0.06), ("R Hand", 0.06), ("L Thigh", 0.1), ("R Thigh", 0.1), ("L Calf", 0.06), ("R Calf", 0.06), ("L Foot", 0.09), ("R Foot", 0.09)]
        punti = G.map { Punto(p: osso($0.0), o: osso($0.0), r: $0.1) }; let cima = R[i("Head")].gira(V3(0, 0.17, 0.02)) + osso("Head"); punti.append(Punto(p: cima, o: cima, r: 0.13))
        for q in K.allCases { let n = q.rawValue, alto = limita((punti[n].p.y - 0.3) / 1.2, 0, 1); var sp = V3(0, 0, vel) + v * ((testa ? 1.5 : 1.15) * alto); if q == .cima && testa { sp += v * 1.8 }; if q == .kL || q == .kR { sp.z += 0.9 }; punti[n].o = punti[n].p - sp / 120 }
        punti[K.sR.rawValue].o += v * (-0.004 * (caso() < 0.5 ? 1 : -0.6)); lacci = []
        let lega = { (a: K, b: K, k: Float, m: Float) in self.lacci.append(Laccio(a: a.rawValue, b: b.rawValue, l: m > 0 ? m : self.k(a).dista(self.k(b)), k: k, min: m > 0)) }
        let T: [K] = [.bacino, .petto, .sL, .sR, .aL, .aR]; for a in 0..<T.count { for b in (a + 1)..<T.count { lega(T[a], T[b], 0.9, 0) } }
        for x in [K.petto, .sL, .sR] { lega(.collo, x, 1, 0) }; lega(.cima, .collo, 1, 0); lega(.cima, .sL, 0.1, 0); lega(.cima, .sR, 0.1, 0); lega(.cima, .petto, 0.15, 0)
        for (s, g, m, a, k, p) in [(K.sL, K.gL, K.mL, K.aL, K.kL, K.pL), (.sR, .gR, .mR, .aR, .kR, .pR)] { lega(s, g, 1, 0); lega(g, m, 1, 0); lega(a, k, 1, 0); lega(k, p, 1, 0); lega(s, m, 1, 0.22); lega(a, p, 1, 0.36); lega(k, .petto, 1, 0.4) }
        lega(.kL, .kR, 1, 0.15); lega(.pL, .pR, 1, 0.14); lega(.mL, .bacino, 1, 0.2); lega(.mR, .bacino, 1, 0.2); lega(.gL, .petto, 1, 0.24); lega(.gR, .petto, 1, 0.24)
        armaV = V3(0, -0.5, 0) + v * 0.5; armaW = V3((caso() - 0.5) * 4, (caso() - 0.5) * 3, -2); eventi.append(.cade)
        let (a, b) = tronco(); qBac = a.inversa * R[0]; qPet = b.inversa * R[i("Spine2")]; segue = Self.ARTI.map { (d: (k($0.2) - k($0.1)).unitario, q: R[i($0.0)]) }; testaS = (d: (k(.cima) - k(.collo)).unitario, q: R[i("Head")])
    }
    private func crolla(_ dt: Float) {
        tc += dt; resto = min(0.1, resto + dt); let h: Float = 1 / 120, quieto = limita((tc - 1.2) / 1.2, 0, 1)
        while resto >= h {
            resto -= h
            for q in K.allCases { let n = q.rawValue, terra = punti[n].p.y < punti[n].r + 0.012, v = (punti[n].p - punti[n].o) * (terra ? 0.9 - 0.25 * quieto : 0.998), gamba = [.kL, .kR, .aL, .aR].contains(q); punti[n].o = punti[n].p; punti[n].p += v; punti[n].p.y -= 9.8 * h * h * (tc < 0.28 && gamba ? 0.55 : 1) }
            let av = (k(.aL) - k(.aR)).croce(k(.petto) - k(.bacino)).unitario // le ginocchia si piegano solo in avanti
            for (a, kk, p) in [(K.aL, K.kL, K.pL), (.aR, .kR, .pR)] { let s = (k(kk) - (k(a) + k(p)) * 0.5).per(av); if s < 0.02 { punti[kk.rawValue].p += av * ((0.02 - s) * 0.3); punti[p.rawValue].p -= av * ((0.02 - s) * 0.15) } }
            for _ in 0..<7 {
                for l in lacci { var v = punti[l.b].p - punti[l.a].p; let d = max(1e-4, v.lungo); if l.min && d >= l.l { continue }; v *= (d - l.l) / d * 0.5 * l.k; punti[l.a].p += v; punti[l.b].p -= v }
                for n in 0..<punti.count where punti[n].p.y < punti[n].r { if !tonfato && n < 2 { tonfato = true; eventi.append(.tonfo) }; punti[n].p.y = punti[n].r }
            }
        }
        var (qB, qP) = tronco(); qB = qB * qBac; qP = qP * qPet; L[0] = qB; P[0] = k(.bacino); catena(); metti("Spine", qB.verso(qP, 0.35)); metti("Spine1", qB.verso(qP, 0.7)); metti("Spine2", qP)
        let m = min(osso("L UpperArm").y, osso("R UpperArm").y, osso("L Thigh").y, osso("R Thigh").y); if m < 0.07 { P[0].y += 0.07 - m; catena(1) }
        let nt = (k(.cima) - k(.collo)).unitario; testaS = (d: nt, q: (Quat(da: testaS.d, a: nt) * testaS.q).norma); metti("Neck", qP.verso(testaS.q, 0.5)); metti("Head", testaS.q)
        for (n, a) in Self.ARTI.enumerated() { let d = (k(a.2) - k(a.1)).unitario; segue[n] = (d: d, q: (Quat(da: segue[n].d, a: d) * segue[n].q).norma); metti(a.0, segue[n].q) }
        for l in ["L", "R"] { for f in 0..<5 { for j in ["", "1", "2"] { let n = i("\(l) Finger\(f)\(j)"); L[n] = L[n].verso(Quat(asse: mano[l]!.a, (l == "R" ? -1 : 1) * (f > 0 ? 0.35 : 0.1)), dolce(dt, 6)) } } }; catena(6)
        // gomiti, mani, ginocchia, punte e dita restano sopra il pavimento
        for (n, f, alto) in [("L UpperArm", "L Forearm", Float(0.05)), ("L Forearm", "L Hand", 0.04), ("R UpperArm", "R Forearm", 0.05), ("R Forearm", "R Hand", 0.04), ("L Thigh", "L Calf", 0.06), ("R Thigh", "R Calf", 0.06), ("L Foot", "L Toe0", 0.035), ("R Foot", "R Toe0", 0.035), ("L Hand", "L Finger22", 0.02), ("R Hand", "R Finger22", 0.02)] {
            let a = osso(n), b = osso(f); if b.y >= alto { continue }; let l = a.dista(b), d = b - a, y = limita(alto - a.y, -l, l); var v = V3(d.x, 0, d.z); if v.per(v) < 1e-4 { v = qP.gira(.avanti) * V3(1, 0, 1) }
            v = v.unitario * max(1e-6, l * l - y * y).squareRoot(); v.y = y; gira(n, Quat(da: d.unitario, a: v.unitario))
        }
        occhi(dt)
        // l'arma cade per conto suo e si ferma di piatto
        if armaFerma == 0 {
            armaV.y -= 9.8 * dt; armaP += armaV * dt; armaQ = (Quat(asse: armaW.unitario, armaW.lungo * dt) * armaQ).norma
            if armaP.y < 0.07 { armaP.y = 0.07; if armaV.y < -1 { eventi.append(.ferro); armaV *= V3(0.4, -0.22, 0.4); armaW *= 0.4 } else { armaFerma = 0.001; armaA = armaQ; armaY = armaP.y; let v = armaQ.gira(.avanti); armaB = Quat(alzo: 0, giro: atan2(v.x, v.z), rollio: Float.pi / 2) } }
        } else if armaFerma < 1 { armaFerma = min(1, armaFerma + dt * 5); armaQ = armaA.verso(armaB, armaFerma); armaP.y = armaY + (0.02 - armaY) * armaFerma }
    }

    /// dove un raggio tocca il soldato, nello spazio della stanza
    func tocca(_ o: V3, _ d: V3) -> Colpo? {
        var best: Colpo?
        func prova(_ a: V3, _ b: V3, _ r: Float, _ testa: Bool = false) { for i in 0...7 { let c = a.verso(b, Float(i) / 7), t = (c - o).per(d); if t < 0.1 { continue }; let q = (o + d * t).dista(c); if q < r { let e = t - (r * r - q * q).squareRoot(); if best == nil || e < best!.t { best = Colpo(t: e, testa: testa, punto: o + d * e) } } } }
        let w = { (n: String) in self.fuori(self.osso(n)) }; var T = w("Head"); T.y += 0.1; prova(T, T + V3(0, 0.02, 0), 0.145, true); prova(w("Pelvis"), w("Neck"), 0.2)
        for l in ["L ", "R "] { prova(w(l + "UpperArm"), w(l + "Forearm"), 0.08); prova(w(l + "Forearm"), w(l + "Hand"), 0.075); prova(w(l + "Thigh"), w(l + "Calf"), 0.11); prova(w(l + "Calf"), w(l + "Foot"), 0.09) }
        return best
    }
}
