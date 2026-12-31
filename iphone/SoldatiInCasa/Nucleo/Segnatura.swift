// La stanza senza sensore: passi il telefono sul pavimento e lui si colora. Dove e' colorato i nemici possono camminare.
import Foundation

struct Casella: Hashable { let x: Int, z: Int }
struct Segnatura {
    enum Passo { case pavimento, muri, porte, ripari }
    static let LATO: Float = 0.15, PENNELLO: Float = 0.34, MINIMO: Float = 2, PORTA: Float = 0.85, ALA: Float = 1.3
    /// ogni casella ricorda da dove l'hai colorata: se poi si scopre un muro in mezzo, si cancella
    private(set) var passo = Passo.pavimento, caselle: [Casella: V2] = [:], visti: [Muro] = [], aMano: [Muro] = [], muri: [Muro] = [], passaggi: [Passaggio] = [], ali: [[Muro]] = [], mobili: [Mobile] = [], primo: V2?
    private var ultimo: V2?, tolti: [(p: V2, d: V2)] = [], filo: [V2] = [], punte: [V2] = [], tracce: [Muro] = [], nate: [Int] = [], strada = 0, duri: [Muro] = [], chiuso = false
    /// tutto quello che hai colorato, anche dietro un muro: se il muro era un abbaglio il pavimento torna. `fondo` = com'era quando hai premuto Fatto
    private var tutte: [Casella: V2] = [:], fondo: [Casella: V2] = [:], usati: [Muro] = [], storia: [(aMano: [Muro], tolti: [(p: V2, d: V2)], tracce: [Muro], nate: [Int])] = []
    /// i contorni del pavimento che il telefono ha visto davvero: fuori da li' non si colora
    var contorni: [[V2]] = []
    var terra: Float = 0
    /// i pezzi di bordo del pavimento che non hanno ancora un muro
    private(set) var scoperti: [Muro] = []
    var metriQuadri: Float { Float(caselle.count) * Self.LATO * Self.LATO }
    var pavimento: [V2] { caselle.keys.sorted { ($0.z, $0.x) < ($1.z, $1.x) }.map(Self.centro) }
    var pianta: Pianta { Pianta(terra: terra, muri: muri + ali.flatMap { $0 }, passaggi: passaggi, mobili: mobili, pavimento: pavimento) }
    var siVaAvanti: Bool { primo == nil && (passo != .pavimento || metriQuadri >= Self.MINIMO) }
    static func centro(_ c: Casella) -> V2 { V2(Float(c.x) + 0.5, Float(c.z) + 0.5) * LATO }
    static func casella(_ p: V2) -> Casella { Casella(x: Int((p.x / LATO).rounded(.down)), z: Int((p.y / LATO).rounded(.down))) }

    /// colora intorno a p. nil = si e' alzato il pennello
    @discardableResult mutating func dipingi(_ p: V2?, da occhio: V2? = nil) -> Bool {
        guard passo == .pavimento, let p else { ultimo = nil; filo = []; return false }; let da = ultimo.map { $0.dista(p) < 0.8 ? $0 : p } ?? p, n = max(1, Int(da.dista(p) / 0.1)), prima = caselle.count, r = Int(Self.PENNELLO / Self.LATO) + 1; ultimo = p
        for i in 0...n { let q = da + (p - da) * (Float(i) / Float(n)), c = Self.casella(q); for x in -r...r { for z in -r...r { let k = Casella(x: c.x + x, z: c.z + z); let m = Self.centro(k); if m.dista(q) < Self.PENNELLO, buona(m, da: occhio ?? q) { caselle[k] = occhio ?? q; tutte[k] = occhio ?? q } } } }
        if punte.last.map({ $0.dista(p) > 0.07 }) ?? true { punte.append(p); strada += 1; if punte.count > 4000 { punte.removeFirst(1000) } }; segui(p); return caselle.count != prima
    }
    private func buona(_ p: V2, da o: V2) -> Bool { (contorni.isEmpty || contorni.contains { Muri.contiene($0, p) }) && !Muri.inMezzo(o, p, duri) }
    /// i muri che la fotocamera riconosce in questo momento. Vero se e' cambiato qualcosa. Quelli che non vede piu' si ricordano
    @discardableResult mutating func vedi(_ M: [Muro]) -> Bool { visti = M + visti.filter { v in let c = (v.a + v.b) / 2, d = (v.b - v.a).unitario; return !M.contains { abs(($0.b - $0.a).unitario.per(d)) > 0.95 && (distaSegmento(c, $0.a, $0.b) < 0.3 || distaSegmento(($0.a + $0.b) / 2, v.a, v.b) < 0.3) } }.prefix(30); return rifai() }
    /// quando inquadri tutta una linea dritta, quella puo' essere la base di un muro
    private mutating func segui(_ p: V2) {
        if caselle[Self.casella(p)] == nil { return }; if let u = filo.last { let d = u.dista(p); if d < 0.05 { return }; if d > 0.6 { filo = [] } }; filo.append(p); if filo.count > 90 { filo.removeFirst(30) }; if filo.count < 6 { return }
        let b = filo[filo.count - 1]; for i in filo.indices { let a = filo[i], l = a.dista(b); if l < 1.5 { return }; let d = (b - a) / l, n = V2(-d.y, d.x); if filo[i...].allSatisfy({ abs(($0 - a).per(n)) < 0.13 }) {
            // la mano trema: vale la riga media dei punti, non quella tra il primo e l'ultimo
            let F = filo[i...], c = F.reduce(V2(0, 0), +) / Float(F.count); var su: Float = 0, giu: Float = 0; for q in F { let k = q - c, t = k.per(d); su += t * k.per(n); giu += t * t }; let e = (d + n * (su / giu)).unitario; if F.contains(where: { abs(($0 - c).per(V2(-e.y, e.x))) > 0.1 }) { continue }; let m = Muro(a: c + e * (a - c).per(e), b: c + e * (b - c).per(e), alto: 2.5)
            if let k = tracce.lastIndex(where: { distaSegmento(($0.a + $0.b) / 2, a, b) < 0.12 && abs(($0.b - $0.a).unitario.per(d)) > 0.98 }) { if tracce[k].lungo < l { tracce[k] = m } } else { tracce.append(m); nate.append(strada); if tracce.count > 80 { tracce.removeFirst(); nate.removeFirst() } }; return } }
    }
    /// una linea e' un muro se da una parte c'e' pavimento e dall'altra no. Se poi colori anche di la', smette di esserlo
    private func confine(_ m: Muro, largo: Bool = false) -> Bool {
        let d = (m.b - m.a).unitario, n = V2(-d.y, d.x), k = max(4, Int(m.lungo / Self.LATO)); func tinto(_ g: [Float]) -> Float { var si = 0; for i in 0...k { let q = m.a + (m.b - m.a) * (Float(i) / Float(k)); for x in g where caselle[Self.casella(q + n * x)] != nil { si += 1 } }; return Float(si) / Float((k + 1) * g.count) }
        for s in [Float(1), -1] where tinto([0.2 * s, 0.4 * s]) > (largo ? 0.5 : 0.7) && tinto([-0.55 * s, -0.75 * s]) < (largo ? 0.35 : 0.15) && tinto([-1.2 * s, -1.7 * s, -2.3 * s]) < (largo ? 0.25 : 0.12) { return true } // se piu' in la' il pavimento ricomincia e' un mobile
        return false
    }
    /// una riga colorata in mezzo alla stanza sembra un muro anche lei: ci si fida se gira l'angolo con altre linee o muri da tutt'e due i capi. Se ne tocca uno solo si aspetta: chi colora a righe fa presto quella dopo
    private func seguite(_ veri: [Muro]) -> [Muro] {
        let C = tracce.indices.filter { i in let t = tracce[i]; return confine(t, largo: muri.contains { abs(($0.b - $0.a).unitario.per((t.b - t.a).unitario)) > 0.97 && distaSegmento((t.a + t.b) / 2, $0.a, $0.b) < 0.15 }) }, vicini = C.map { tracce[$0] } + veri
        return C.filter { i in let t = tracce[i], d = (t.b - t.a).unitario; var a = false, b = false; for o in vicini { let e = (o.b - o.a).unitario; if abs(d.per(e)) > 0.75 { continue }; let c = d.x * e.y - d.y * e.x, m = o.a - t.a, x = t.a + d * ((m.x * e.y - m.y * e.x) / c); if min(x.dista(o.a), x.dista(o.b)) > 0.4 { continue }; if x.dista(t.a) < 0.4 { a = true }; if x.dista(t.b) < 0.4 { b = true } }
            return a && b || ((a || b) && strada - nate[i] > 220) }.map { tracce[$0] }
    }
    /// uno schienale o un'anta in mezzo alla stanza: hai colorato da tutt'e due le parti, stando ogni volta da quella parte
    private func abbaglio(_ m: Muro) -> Bool {
        if m.lungo > 2.2 { return false }; let d = (m.b - m.a).unitario, n = V2(-d.y, d.x), k = max(3, Int(m.lungo / 0.15)); var su: Float = 0, giu: Float = 0
        for i in 0...k { for x in [Float(0.3), 0.5] { for s in [Float(1), -1] { let q = m.a + (m.b - m.a) * (Float(i) / Float(k)) + n * (x * s); if let o = tutte[Self.casella(q)], (o - m.a).per(n) * s > 0.1 { if s > 0 { su += 1 } else { giu += 1 } } } } }
        return min(su, giu) > Float((k + 1) * 2) * 0.45
    }
    private func tolto(_ m: Muro) -> Bool { let d = (m.b - m.a).unitario; return tolti.contains { abs($0.d.per(d)) > 0.9 && distaSegmento($0.p, m.a, m.b) < 0.45 } }
    private mutating func rifai() -> Bool {
        let veri = aMano + visti.filter { !tolto($0) && !abbaglio($0) }; if chiuso { return perimetro(veri) }
        var linee: [Muro] = []; for m in seguite(veri).sorted(by: { $0.lungo > $1.lungo }) where !tolto(m) && !(veri + linee).contains(where: { abs(($0.b - $0.a).unitario.per((m.b - m.a).unitario)) > 0.9 && distaSegmento((m.a + m.b) / 2, $0.a, $0.b) < 0.4 }) { linee.append(m) }
        duri = Muri.angoli(Muri.unisci(veri)); let nuovi = Muri.angoli(Muri.unisci(veri + linee)); if uguali(nuovi, muri) { return false }; muri = nuovi; ritaglia(); return true
    }
    private func uguali(_ A: [Muro], _ B: [Muro]) -> Bool { A.count == B.count && zip(A, B).allSatisfy { $0.a.dista($1.a) < 0.04 && $0.b.dista($1.b) < 0.04 } }
    private mutating func ritaglia() { let M = duri; caselle = tutte.filter { !Muri.inMezzo($0.value, Self.centro($0.key), M) } }
    /// dopo Fatto: tutto il giro della stanza, un muro per ogni lato
    private mutating func perimetro(_ veri: [Muro], forza: Bool = false) -> Bool {
        if !forza && uguali(veri, usati) { return false }; usati = veri; let vere = Muri.unisci(veri), dentro = fondo.filter { !Muri.inMezzo($0.value, Self.centro($0.key), vere) }, V = visti.filter { !tolto($0) && !abbaglio($0) }
        guard let c = Contorno(celle: Array(dentro.keys), aMano: aMano, visti: V, linee: seguite(veri), punte: punte, sborda: contorni.isEmpty ? 0.12 : 0.03) else { let N = Muri.angoli(Muri.unisci(veri + tracce.filter { !tolto($0) })); scoperti = []; if uguali(N, muri) { return false }; muri = N; duri = N; caselle = dentro; return true }
        let G = c.lati.map { Muro(a: $0.a, b: $0.b, alto: 2.5) }, buchi = G.filter(tolto), P = c.angoli; var N = G.filter { !tolto($0) }
        // un muro messo a mano che non sta su nessun lato resta com'e'; un tramezzo lungo con il pavimento dai due lati anche
        let altri = aMano.filter { m in !G.contains { abs(($0.b - $0.a).unitario.per((m.b - m.a).unitario)) > 0.96 && distaSegmento((m.a + m.b) / 2, $0.a, $0.b) < 0.2 } }; if !altri.isEmpty { N = Muri.angoli(N + altri) }
        scoperti = buchi.filter { $0.lungo > 0.5 }; if uguali(N, muri) && !forza { return false }; muri = N; duri = N
        caselle = dentro.filter { k, o in let q = Self.centro(k); return Muri.contiene(P, q) || (!buchi.isEmpty && Muri.contiene(P, o) && !Muri.inMezzo(o, q, N)) }; return true
    }
    /// toglie il muro che stai guardando, e resta tolto anche se la fotocamera lo rivede
    mutating func togliMuro(da o: V2, verso d: V2) -> Bool {
        let f = o + d.unitario * 8; guard let (v, m) = muri.compactMap({ m in taglio(o, f, m.a, m.b).map { ($0.0, m) } }).min(by: { $0.0 < $1.0 }) else { return false }
        ricorda(); let x = o + (f - o) * v, e = (m.b - m.a).unitario; let via = { (k: Muro) in abs((k.b - k.a).unitario.per(e)) > 0.9 && distaSegmento(x, k.a, k.b) < 0.45 }; aMano.removeAll(where: via); for i in tracce.indices.reversed() where via(tracce[i]) { tracce.remove(at: i); nate.remove(at: i) }; tolti.append((x, e)); _ = chiuso ? perimetro(aMano + visti.filter { !tolto($0) && !abbaglio($0) }, forza: true) : rifai(); return true
    }
    private mutating func ricorda() { if passo == .muri { storia.append((aMano, tolti, tracce, nate)) } }
    /// chiude i buchini rimasti tra una passata e l'altra
    private mutating func tappa() {
        guard let (a, occhio) = caselle.min(by: { ($0.key.z, $0.key.x) < ($1.key.z, $1.key.x) }) else { return }; var x0 = a.x, x1 = a.x, z0 = a.z, z1 = a.z; for c in caselle.keys { x0 = min(x0, c.x); x1 = max(x1, c.x); z0 = min(z0, c.z); z1 = max(z1, c.z) }; var visti: Set<Casella> = []
        for x in x0...x1 { for z in z0...z1 { let s = Casella(x: x, z: z); if caselle[s] != nil || visti.contains(s) { continue }; var coda = [s], buco = [s], fuori = false; visti.insert(s)
            while let c = coda.popLast() { for (u, v) in [(1, 0), (-1, 0), (0, 1), (0, -1)] { let k = Casella(x: c.x + u, z: c.z + v); if k.x < x0 || k.x > x1 || k.z < z0 || k.z > z1 { fuori = true; continue }; if caselle[k] != nil || visti.contains(k) { continue }; visti.insert(k); coda.append(k); buco.append(k) } }
            if !fuori && buco.count <= 8 { for c in buco { let vicino = [(1, 0), (-1, 0), (0, 1), (0, -1)].compactMap { u in caselle[Casella(x: c.x + u.0, z: c.z + u.1)] }.first; caselle[c] = vicino ?? occhio } } } }
    }
    /// hai finito: dal pavimento nasce tutto il perimetro
    private mutating func chiudi() { let veri = aMano + visti.filter { !tolto($0) && !abbaglio($0) }; fondo = caselle; chiuso = true; storia = []; _ = perimetro(veri, forza: true) }
    private mutating func riapri() { chiuso = false; fondo = [:]; usati = []; scoperti = []; muri = []; _ = rifai(); ritaglia() }
    mutating func avanti() { if siVaAvanti { switch passo { case .pavimento: tappa(); chiudi(); passo = .muri; case .muri: passo = .porte; default: passo = .ripari } } }
    /// segna una porta (un punto) o un riparo (i due angoli davanti). Falso se li' non va bene
    mutating func segna(_ p: V2, tipo: Mobile.Tipo = .divano, da occhio: V2) -> Bool {
        switch passo {
        case .pavimento: return false
        case .muri:
            guard let m = Muri.daUnPunto(p, occhio: occhio, altri: muri, pavimento: pavimento) else { return false }; let e = (m.b - m.a).unitario; ricorda(); tolti.removeAll { abs($0.d.per(e)) > 0.9 && distaSegmento($0.p, m.a, m.b) < 0.95 }; aMano.append(m); _ = rifai(); return true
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
        switch passo { case .pavimento: caselle = [:]; tutte = [:]; ultimo = nil; filo = []; punte = []; tracce = []; nate = []; tolti = []; aMano = []; visti = []; _ = rifai(); case .muri: if let x = storia.popLast() { (aMano, tolti, tracce, nate) = x; _ = perimetro(aMano + visti.filter { !tolto($0) && !abbaglio($0) }, forza: true) } else { passo = .pavimento; riapri() }; case .porte: if passaggi.isEmpty { passo = .muri } else { passaggi.removeLast(); ali.removeLast() }; case .ripari: if mobili.isEmpty { passo = .porte } else { mobili.removeLast() } }
    }
}
