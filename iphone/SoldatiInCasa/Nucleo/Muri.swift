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

/// Dal pavimento colorato ai muri: trova gli assi della stanza, il contorno a lati dritti, e porta ogni lato sul muro visto o sulla linea seguita.
struct Contorno {
    /// sicuro = sta su un muro messo a mano o visto dalla fotocamera
    struct Lato { var p: V2, d: V2, a: V2, b: V2, sicuro = false, seguito = false; var fuori: V2 { V2(d.y, -d.x) } } // giro antiorario: fuori sta a destra
    private static let Q: Float = 0.1, PORTA = 12
    private(set) var lati: [Lato] = []
    var angoli: [V2] { lati.map { $0.a } }
    /// aMano > visti (fotocamera) > linee (seguite con il mirino) > bordo del pavimento. `sborda` = di quanto il colore supera di solito il muro
    init?(celle: [Casella], aMano: [Muro], visti: [Muro], linee: [Muro], punte: [V2], sborda: Float) {
        guard celle.count >= 40 else { return nil }; let L = Segnatura.LATO
        var x0 = Int.max, x1 = Int.min, z0 = x0, z1 = x1; for c in celle { x0 = min(x0, c.x); x1 = max(x1, c.x); z0 = min(z0, c.z); z1 = max(z1, c.z) }; x0 -= 4; z0 -= 4; let w = x1 - x0 + 5, h = z1 - z0 + 5; if w * h > 60_000 { return nil }
        var K = Griglia(w, h); for c in celle { K.v[(c.z - z0) * w + c.x - x0] = true }; let T = K.v
        // i quadretti sono allineati al telefono, non alla stanza: il bordo vero si legge sulla macchia sfumata
        var B: [V2] = []; let S = K.somme; func sfuma(_ x: Int, _ z: Int) -> Float { Float(K.conta(S, x - 2, z - 2, x + 3, z + 3)) / 25 }
        for c in celle { let x = c.x - x0, z = c.z - z0, i = z * w + x; if T[i - 1] && T[i + 1] && T[i - w] && T[i + w] { continue }; let g = V2(sfuma(x + 1, z) - sfuma(x - 1, z), sfuma(x, z + 1) - sfuma(x, z - 1)) / 2, m = g.per(g); if m < 0.004 { continue }; let k = g * ((0.5 - sfuma(x, z)) / m); if k.lungo < 2.5 { B.append(Segnatura.centro(c) + k * L) } }; if B.count < 8 { return nil }
        let prove = aMano + visti + linee, g = Self.assi(B, prove), u = V2(cos(g), sin(g)), v = V2(-u.y, u.x)
        // la stessa macchia, su una griglia girata come la stanza
        var a = V2(.infinity, .infinity), b = -a; for q in B { let k = V2(q.per(u), q.per(v)); a = V2(min(a.x, k.x), min(a.y, k.y)); b = V2(max(b.x, k.x), max(b.y, k.y)) }; a -= 0.35; b += 0.35
        let nx = Int((b.x - a.x) / Self.Q) + 1, ny = Int((b.y - a.y) / Self.Q) + 1; var G = Griglia(nx, ny)
        for j in 0..<ny { for i in 0..<nx { let k = a + V2(Float(i) + 0.5, Float(j) + 0.5) * Self.Q, q = u * k.x + v * k.y, cx = Int((q.x / L).rounded(.down)) - x0, cz = Int((q.y / L).rounded(.down)) - z0; if cx >= 0 && cz >= 0 && cx < w && cz < h && T[cz * w + cx] { G.v[j * nx + i] = true } } }
        G.chiudi(2); G.riempi(); var denti = G; G.sfronda(Self.PORTA, 250); G.riempi(); let R = G; denti.sfronda(Self.PORTA, 250, briciole: 40); denti.riempi() // per gli obliqui servono anche i denti piccoli: tolti quelli, un muro storto diventa una scala
        // muri obliqui: si riempie l'angolo che tagliano, e si taglia alla fine
        func locale(_ q: V2) -> V2 { V2((q.per(u) - a.x) / Self.Q, (q.per(v) - a.y) / Self.Q) }
        let locali = prove.map { Muro(a: locale($0.a), b: locale($0.b)) }; var storti = Self.obliqui(denti, (aMano + visti + linee.filter { $0.lungo > 1.9 }).map { Muro(a: locale($0.a), b: locale($0.b)) }), P: [V2] = []; let (ax, bx, ay, by) = R.limiti // una linea corta puo' essere un arco della mano
        while true { G = R
            for (p, n, da, fino, _) in storti { let d = V2(-n.y, n.x); for j in ay...by { for i in ax...bx { let q = V2(Float(i) + 0.5, Float(j) + 0.5) - p, t = q.per(d); if q.per(n) > -0.5 && t > da - 2 && t < fino + 2 { G.v[j * nx + i] = true } } } }
            guard let K = G.rettilineo() else { return nil }; P = K; Self.mobili(&P, locali); var male: Int?
            for (s, x) in storti.enumerated() { let K = Self.taglia(P, x.0, x.1); var persi = 0; for j in ay...by { for i in ax...bx where R.v[j * nx + i] { let q = V2(Float(i) + 0.5, Float(j) + 0.5); if (q - x.0).per(x.1) > 4.5 && Muri.contiene(P, q) { persi += 1 } } }; let taglio = K.indices.filter { abs((K[$0] - x.0).per(x.1)) < 1.5 && abs((K[($0 + 1) % K.count] - x.0).per(x.1)) < 1.5 }.map { K[$0].dista(K[($0 + 1) % K.count]) }.max() ?? 0; if K.count < 3 || persi > 50 || (!x.4 && taglio < 18) { male = s; break }; P = K }
            if let m = male { storti.remove(at: m) } else { break } } // un taglio che porterebbe via pavimento vero non si fa: si ricomincia senza
        let M = P.map { a + $0 * Self.Q }.map { u * $0.x + v * $0.y }
        for i in M.indices { let p = M[i], q = M[(i + 1) % M.count]; if p.dista(q) < 0.02 { continue }; lati.append(Lato(p: p, d: (q - p).unitario, a: p, b: q)) }; if lati.count < 3 { return nil }
        let grezzi = lati, C = lati.map { cresta($0, punte) }, n = C.count; for i in lati.indices { sposta(i, B, aMano, visti, C[i], (C[(i + 1) % n] != nil ? 1 : 0) + (C[(i + n - 1) % n] != nil ? 1 : 0), sborda) }; if !incrocia() { lati = grezzi; for i in lati.indices { lati[i].p -= lati[i].fuori * sborda }; if !incrocia() { lati = grezzi } }
        // uno smusso corto che si regge solo sul colore era una mano pigra nell'angolo: si toglie e i due lati si incontrano
        for i in lati.indices.reversed() where lati.count > 4 && !lati[i].sicuro && min(abs(lati[i].d.per(u)), abs(lati[i].d.per(v))) > 0.17 && lati[i].a.dista(lati[i].b) < 1.5 { let prima = lati; lati.remove(at: i); if !incrocia() { lati = prima } }
    }
    /// la direzione in cui il bordo e i muri si mettono meglio in fila
    private static func assi(_ B: [V2], _ M: [Muro]) -> Float {
        var P = B.map { ($0, Float(1)) }; for m in M { let n = max(1, Int(m.lungo / 0.1)); for i in 0...n { P.append((m.a + (m.b - m.a) * (Float(i) / Float(n)), 2.5)) } }; let c = P.reduce(V2(0, 0)) { $0 + $1.0 } / Float(P.count); var H = [Float](repeating: 0, count: 512)
        func voto(_ g: Float) -> Float { let u = V2(cos(g), sin(g)); var s: Float = 0; for d in [u, V2(-u.y, u.x)] { for i in H.indices { H[i] = 0 }; for (p, k) in P { let x = limita((p - c).per(d) / 0.08 + 256, 1, 510), i = Int(x), f = x - Float(i); H[i] += k * (1 - f); H[i + 1] += k * f }; for x in H { s += x * x } }; return s }
        var best: Float = -1, g: Float = 0; for i in 0..<30 { let a = Float(i) * .pi / 60, s = voto(a); if s > best { best = s; g = a } }; let g0 = g; for i in -5...5 where i != 0 { let a = g0 + Float(i) * .pi / 360, s = voto(a); if s > best { best = s; g = a } }; return g
    }
    /// linee storte rispetto agli assi con il pavimento da una parte sola: punto, direzione verso fuori, inizio, fine, e se e' un muro visto (vero) o solo il bordo del colore
    private static func obliqui(_ R: Griglia, _ M: [Muro]) -> [(V2, V2, Float, Float, Bool)] {
        let S = R.somme; func f(_ i: Int, _ j: Int) -> Float { Float(R.conta(S, i - 4, j - 4, i + 5, j + 5)) }; var B: [V2] = [], G: [V2] = [] // punti del bordo e da che parte guardano: uno scalino non e' un muro storto
        let nx = R.nx; for j in 1..<R.ny - 1 { for i in 1..<nx - 1 where R.v[j * nx + i] { let k = j * nx + i, q = V2(Float(i) + 0.5, Float(j) + 0.5); if R.v[k - 1] && R.v[k + 1] && R.v[k - nx] && R.v[k + nx] { continue }; let g = V2(f(i + 1, j) - f(i - 1, j), f(i, j + 1) - f(i, j - 1)).unitario; if min(abs(g.x), abs(g.y)) > 0.1 { B.append(q - g * 0.5); G.append(g) } } }
        var out: [(V2, V2, Float, Float, Bool)] = []
        func aggiungi(_ p: V2, _ d: V2, _ da: Float, _ fino: Float, _ serve: Float = 6, _ tratto: (Float, Float)? = nil) { if (fino - da) * min(abs(d.x), abs(d.y)) < serve { return }; var n = V2(-d.y, d.x); let c = p + d * ((da + fino) / 2); func pieno(_ s: Float) -> Float { var k: Float = 0; for i in 1...9 { let (x, y) = tratto ?? (da, fino), q = p + d * (x + (y - x) * Float(i) / 10) + n * s; if R.c(q) { k += 1 } }; return k / 9 }; if pieno(4) > pieno(-4) { n = -n }; if pieno(-4) < 0.75 || pieno(6) > 0.2 { return }; if out.contains(where: { abs($0.1.per(n)) > 0.9 && abs((c - $0.0).per($0.1)) < 6 }) { return }; let e = V2(-n.y, n.x), t = [(p + d * da - c).per(e), (p + d * fino - c).per(e)]; out.append((c, n, t.min()!, t.max()!, tratto != nil)) }
        for m in M.sorted(by: { $0.lungo > $1.lungo }) where m.lungo > 9 { let d = (m.b - m.a).unitario; if min(abs(d.x), abs(d.y)) < 0.17 { continue }; let n = V2(-d.y, d.x); func bordo(_ t: Float) -> Bool { let q = m.a + d * t; return R.c(q + n * 3) != R.c(q - n * 3) && R.c(q + n * 6) != R.c(q - n * 6) }; var da: Float = 0, fino = m.lungo; while da > -60 && (bordo(da - 1) || bordo(da - 3)) { da -= 1 }; while fino < 90 && (bordo(fino + 1) || bordo(fino + 3)) { fino += 1 }; aggiungi(m.a, d, da, fino, 3, (0, m.lungo)) }
        for _ in 0..<2 where out.count < 2 { var top = 0, best: (V2, V2, Float, Float)?; let I = B.indices.filter { i in !out.contains { abs((B[i] - $0.0).per($0.1)) < 3 } }; if I.count < 12 { break }
            for i in 0..<48 { let g = Float(i) * .pi / 48, d = V2(cos(g), sin(g)); if min(abs(d.x), abs(d.y)) < 0.18 { continue }; let n = V2(-d.y, d.x); let K = I.filter { abs(G[$0].per(n)) > 0.94 }.map { B[$0] }; if K.count < 12 { continue }; var H: [Int: Int] = [:]; for q in K { H[Int((q.per(n) / 1.6).rounded(.down)), default: 0] += 1 }; for (k, c) in H where c + (H[k + 1] ?? 0) > max(top, 11) { // il tratto continuo piu' lungo in questa fascia
                let o = Float(k + 1) * 1.6, V = K.filter { abs($0.per(n) - o) < 1.6 }.map { $0.per(d) }.sorted(); var s = 0, m = (0, 0); for e in V.indices { if e > 0 && V[e] - V[e - 1] > 2.5 { s = e }; if e - s > m.1 - m.0 { m = (s, e) } }; let l = V[m.1] - V[m.0], c = m.1 - m.0; if l > 17 && c > top && Float(c) > l * 0.7 { top = c; best = (n * o, d, V[m.0], V[m.1]) } } }
            guard var (p, d, da, fino) = best else { break }
            for _ in 0..<2 { let n = V2(-d.y, d.x), V = B.filter { let t = ($0 - p).per(d); return abs(($0 - p).per(n)) < 2 && t >= da - 1 && t <= fino + 1 }, c = V.reduce(V2(0, 0), +) / Float(max(1, V.count)); var su: Float = 0, giu: Float = 0; for q in V { let t = (q - c).per(d); su += t * (q - c).per(n); giu += t * t }; if giu < 1 { break }; let e = (d + n * (su / giu)).unitario, T = V.map { ($0 - c).per(e) }; p = c; d = e; da = T.min()!; fino = T.max()! } // la riga media dei punti
            let n = V2(-d.y, d.x); if M.contains(where: { m in let e = (m.b - m.a).unitario, q = (m.a + m.b) / 2 - p, t = q.per(d); return m.lungo > 5 && min(abs(e.x), abs(e.y)) < 0.1 && abs(e.per(d)) > 0.7 && abs(q.per(n)) < 6 && t > da && t < fino }) { break } // li' c'e' gia' un muro dritto visto davvero
            let prima = out.count; aggiungi(p, d, da, fino, 9); if out.count == prima { break } }
        return out
    }
    /// le rientranze piccole nel pavimento sono mobili contro il muro: il muro passa dritto dietro
    private static func mobili(_ P: inout [V2], _ M: [Muro]) {
        func conc(_ i: Int) -> Bool { let n = P.count, a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n]; return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0 }
        func visto(_ a: V2, _ b: V2) -> Bool { let d = (b - a).unitario; return M.contains { m in abs((m.b - m.a).unitario.per(d)) > 0.95 && (distaSegmento((m.a + m.b) / 2, a, b) < 3 || distaSegmento((a + b) / 2, m.a, m.b) < 3) } }
        let N = P.count, nicchie = N > 6 ? (0..<N).filter { conc($0) && (conc($0 + 3) || conc($0 + N - 3)) }.map { P[$0] } : [] // due angoli mancanti ai lati di una sporgenza: e' una rientranza della stanza, non due mobili
        var nuovi: [V2] = []; func nato(_ q: V2) -> Bool { nuovi.contains { $0.dista(q) < 0.5 } } // un angolo gia' riempito non ne trascina altri
        for _ in 0..<12 { let n = P.count; if n < 6 { return }; func v(_ i: Int) -> V2 { P[(i + 2 * n) % n] }; var fatto = false
            for i in 0..<n where conc(i) && conc(i + 1) && !conc(i + n - 1) && !conc(i + 2) { let s = v(i).dista(v(i - 1)), t = v(i + 1).dista(v(i + 2)), largo = v(i).dista(v(i + 1)), f = min(s, t); if n < 8 || !(f <= 9.5 || (abs(s - t) < 4 && largo <= 22 && f <= 26)) { continue }
                var K = (0..<n).map { v(i + $0) } // K[0], K[1] = il davanti del mobile
                if abs(s - t) < 4 { let d = (v(i - 1) - v(i)).unitario, sinistra = v(i - 2).dista(v(i - 1)), destra = v(i + 2).dista(v(i + 3)), k = sinistra > destra ? (v(i - 1) - v(i + 2)).per(d) : 0, m = sinistra > destra ? 0 : (v(i + 2) - v(i - 1)).per(d); K[3] += d * k; K[n - 2] += d * m; K.removeSubrange((n - 1)...); K.removeSubrange(0..<3) }
                else if s < t { K[1] += v(i - 1) - v(i); K.remove(at: n - 1); K.remove(at: 0) } else { K[0] += v(i + 2) - v(i + 1); K.removeSubrange(1...2) }
                P = K; fatto = true; break }
            if fatto { continue }
            for i in 0..<n where conc(i) && !conc(i + n - 1) && !conc(i + 1) && !nato(v(i - 1)) && !nato(v(i + 1)) { let s = v(i).dista(v(i - 1)), t = v(i).dista(v(i + 1)), m = min(s, t), nicchia = nicchie.contains { $0.dista(v(i)) < 1 }; if visto(v(i), v(i - 1)) && visto(v(i), v(i + 1)) { continue } // muri veri su tutt'e due i lati: l'angolo e' cosi'
                if !(m <= (nicchia ? 6.5 : 7) || (!nicchia && m <= 10 && max(s, t) <= 24)) { continue }
                var K = (0..<n).map { v(i + $0) }; K[0] = v(i - 1) + v(i + 1) - v(i); nuovi.append(K[0]); K.remove(at: n - 1); K.remove(at: 1); P = K; fatto = true; break }
            if !fatto { return } }
    }
    /// tiene la parte di P dietro la linea
    private static func taglia(_ P: [V2], _ p: V2, _ n: V2) -> [V2] { var K: [V2] = []; for i in P.indices { let a = P[i], b = P[(i + 1) % P.count], s = (a - p).per(n), t = (b - p).per(n); if s <= 0 { K.append(a) }; if (s < 0 && t > 0) || (s > 0 && t < 0) { K.append(a + (b - a) * (s / (s - t))) } }
        var i = 0; while i < K.count && K.count > 3 { if K[i].dista(K[(i + 1) % K.count]) < 2.5 { let j = (i + 1) % K.count; K[i] = (K[i] + K[j]) / 2; K.remove(at: j); i = 0 } else { i += 1 } }; return K }
    /// porta il lato sulla prova migliore che ha vicino
    private mutating func sposta(_ i: Int, _ B: [V2], _ aMano: [Muro], _ visti: [Muro], _ cresta: (p: V2, d: V2)?, _ vicine: Int, _ sborda: Float) {
        let l = lati[i], n = l.fuori, lungo = l.a.dista(l.b); var S: [Float] = []; for q in B { let k = q - l.a, t = k.per(l.d); if t > 0.2 && t < lungo - 0.2 && abs(k.per(n)) < 0.35 { S.append(k.per(n)) } }; S.sort(); let bordo = S.count > 3 ? S[S.count * 35 / 100] : 0
        for (gruppo, dentro, fuori, minimo) in [(aMano, Float(0.9), Float(1), Float(0.2)), (visti, Float(0.65), Float(1), Float(0.22))] {
            var K: [(o: Float, l: Float, d: V2)] = []; for m in gruppo { let e = (m.b - m.a).unitario, c = e.per(l.d); if abs(c) < 0.97 { continue }; let s = (m.a - l.a).per(l.d), t = (m.b - l.a).per(l.d), x0 = max(0, min(s, t)), x1 = min(lungo, max(s, t)), sopra = x1 - x0; if sopra < 0.25 { continue }; let o = ((m.a + m.b) / 2 - l.a).per(n) - bordo; if o < -dentro || o > fuori { continue }; K.append((o, sopra, c > 0 ? e : -e)) }
            // tra due muri visti vince quello piu' in fuori: se si vede, quello davanti era un'anta
            var best: Float = 0, forza: Float = 0, dove: Float = 0, dir = V2(0, 0); for k in K { var p: Float = 0, o: Float = 0, d = V2(0, 0); for j in K where abs(j.o - k.o) < 0.15 { p += j.l; o += j.o * j.l; d += j.d * j.l }; o /= p; let serve = o < -0.5 ? 0.5 : o > 0.4 ? 0.4 : minimo; if p < min(lungo * serve, 1.2) { continue }; let voto = p > 0.7 ? 10 + o : p * (1 - 0.4 * abs(o)); if voto > best { best = voto; forza = p; dove = o; dir = d.unitario } }
            if best > 0 { lati[i].p = (l.a + l.b) / 2 + n * (bordo + dove); lati[i].sicuro = true; if forza > 1.5 && abs(dir.per(l.fuori)) > 0.05 { lati[i].d = dir }; return } }
        if let c = cresta, vicine > 0 { let k = (c.p - l.a).per(n); if vicine == 2 { lati[i].d = c.d; lati[i].seguito = true }; lati[i].p = vicine == 2 ? c.p : c.p + n * min(0.08, max(0, bordo - k)); return } // seguito anche i due lati accanto: e' la base del muro. Uno solo: forse era l'ultima riga colorata, un po' piu' in qua
        // senza prove sue: il colore meno quello che di solito sborda. Ma se un muro vicino, visto davvero, arriva piu' in la', la stanza arriva fin li'
        var o = bordo - sborda; for m in visti + aMano where abs((m.b - m.a).unitario.per(l.d)) < 0.2 { let t = ((m.a + m.b) / 2 - l.a).per(l.d); if min(abs(t), abs(t - lungo)) > 0.5 { continue }; let e = max((m.a - l.a).per(n), (m.b - l.a).per(n)); if e < bordo + 0.6 { o = max(o, e) } }
        lati[i].p = (l.a + l.b) / 2 + n * o
    }
    /// la riga piu' esterna che il mirino ha seguito lungo quasi tutto il lato. Vale come base del muro solo se hai seguito anche un lato vicino: un'ultima passata dritta da sola non basta
    private func cresta(_ l: Lato, _ P: [V2]) -> (p: V2, d: V2)? {
        let n = l.fuori, c = (l.a + l.b) / 2, lungo = max(0.5, l.a.dista(l.b) - 0.7), k = min(60, max(3, Int(lungo / 0.2))); if P.count < 10 { return nil }; var K: [(o: Float, t: Float, k: Int)] = []
        for i in 1..<P.count { let q = P[i] - c, t = q.per(l.d), o = q.per(n); if abs(t) > lungo / 2 || abs(o) > 0.65 { continue }; let s = P[i] - P[i - 1], m = s.lungo; if m > 0.5 || abs(s.per(l.d)) < m * 0.8 { continue }; K.append((o, t, min(k - 1, Int((t / lungo + 0.5) * Float(k))))) }
        if K.count < k * 7 / 10 { return nil }; var o: Float = 0.25
        while o > -0.6 { for g in [Float(0), -0.025, 0.025, -0.05, 0.05] { var visti: UInt64 = 0; for x in K where abs(x.o - o - g * x.t) < 0.08 { visti |= 1 << UInt64(x.k) }; if Float(visti.nonzeroBitCount) < Float(k) * 0.75 { continue }
            var so: Float = 0, st: Float = 0, sot: Float = 0, stt: Float = 0, m: Float = 0; for x in K where abs(x.o - o - g * x.t) < 0.1 { so += x.o; st += x.t; sot += x.o * x.t; stt += x.t * x.t; m += 1 }; let v = stt - st * st / m, y = v > 0.05 * m ? (sot - so * st / m) / v : 0; return (c + n * (so / m - y * st / m), (l.d + n * y).unitario) }; o -= 0.04 }
        return nil
    }
    /// gli angoli sono gli incroci dei lati vicini. Falso se spostandoli il giro si e' rovesciato
    private mutating func incrocia() -> Bool {
        let n = lati.count; var P: [V2] = []; for i in 0..<n { let l = lati[(i + n - 1) % n], m = lati[i], c = l.d.x * m.d.y - l.d.y * m.d.x; if abs(c) < 0.1 { return false }; let k = m.p - l.p; P.append(l.p + l.d * ((k.x * m.d.y - k.y * m.d.x) / c)) }
        for i in 0..<n where (P[(i + 1) % n] - P[i]).per(lati[i].d) < 0.1 || P[i].dista(lati[i].a) > 2 { return false }; for i in 0..<n { lati[i].a = P[i]; lati[i].b = P[(i + 1) % n] }; return true
    }
}

/// macchia di quadretti, con le operazioni per ripulirla
struct Griglia {
    let nx: Int, ny: Int; var v: [Bool]
    init(_ x: Int, _ y: Int) { nx = x; ny = y; v = Array(repeating: false, count: x * y) }
    func c(_ q: V2) -> Bool { q.x >= 0 && q.y >= 0 && Int(q.x) < nx && Int(q.y) < ny && v[Int(q.y) * nx + Int(q.x)] }
    /// somme progressive: quanti pieni in un rettangolo, in un colpo solo
    var somme: [Int32] { var S = [Int32](repeating: 0, count: (nx + 1) * (ny + 1)); for j in 0..<ny { var r: Int32 = 0; for i in 0..<nx { if v[j * nx + i] { r += 1 }; S[(j + 1) * (nx + 1) + i + 1] = S[j * (nx + 1) + i + 1] + r } }; return S }
    func conta(_ S: [Int32], _ x0: Int, _ y0: Int, _ x1: Int, _ y1: Int) -> Int { let a = max(0, x0), b = max(0, y0), c = min(nx, x1), d = min(ny, y1), w = nx + 1; return a >= c || b >= d ? 0 : Int(S[d * w + c] - S[b * w + c] - S[d * w + a] + S[b * w + a]) }
    private func finestra(_ da: Int, _ a: Int, pieno: Bool) -> [Bool] { let S = somme, area = (a - da + 1) * (a - da + 1); var o = v; for j in 0..<ny { for i in 0..<nx { let k = conta(S, i + da, j + da, i + a + 1, j + a + 1); o[j * nx + i] = pieno ? k == area : k > 0 } }; return o }
    mutating func chiudi(_ r: Int) { v = finestra(-r, r, pieno: false); v = finestra(-r, r, pieno: true) }
    private func macchie(_ W: [Bool]) -> [[Int]] { var visto = W.map { !$0 }, out: [[Int]] = []; for s in W.indices where !visto[s] { var M = [s], k = 0; visto[s] = true; while k < M.count { let c = M[k], x = c % nx; k += 1; for (d, ok) in [(1, x < nx - 1), (-1, x > 0), (nx, c < W.count - nx), (-nx, c >= nx)] where ok && !visto[c + d] { visto[c + d] = true; M.append(c + d) } }; out.append(M) }; return out }
    var limiti: (Int, Int, Int, Int) { var a = nx, b = 0, c = ny, d = 0; for j in 0..<ny { for i in 0..<nx where v[j * nx + i] { a = min(a, i); b = max(b, i); c = min(c, j); d = max(d, j) } }; return (a, b, c, d) }
    /// resta la macchia piu' grande, e le isole (tavoli, letti) si riempiono
    mutating func riempi() { let M = macchie(v); guard let g = M.max(by: { $0.count < $1.count }) else { return }; if M.count > 1 { v = Array(repeating: false, count: v.count); for i in g { v[i] = true } }
        for m in macchie(v.map { !$0 }) where !m.contains(where: { let x = $0 % nx, y = $0 / nx; return x == 0 || y == 0 || x == nx - 1 || y == ny - 1 }) { for i in m { v[i] = true } } }
    /// via le lingue strette e corte: il raggio scappato oltre il muro, o la porta aperta. Restano quelle che uniscono due pezzi di stanza e quelle larghe quasi quanto la stanza (un corridoio)
    mutating func sfronda(_ lato: Int, _ area: Int, briciole: Int = 0) {
        var E = self; E.v = finestra(0, lato - 1, pieno: true); if !E.v.contains(true) { return }; var N = E.finestra(1 - lato, 0, pieno: false), D = v; for i in D.indices where N[i] { D[i] = false }
        let corpi = macchie(N); var di = [Int](repeating: -1, count: v.count); for (k, c) in corpi.enumerated() { for i in c { di[i] = k } }
        func lati(_ M: [Int]) -> (Int, Int) { var a = nx, b = 0, c = ny, d = 0; for i in M { a = min(a, i % nx); b = max(b, i % nx); c = min(c, i / nx); d = max(d, i / nx) }; return (b - a + 1, d - c + 1) }; let misure = corpi.map(lati)
        for m in macchie(D) { var tocca: Set<Int> = [], su: Set<Int> = [], fianco: Set<Int> = []; for i in m { let x = i % nx; for (d, ok) in [(1, x < nx - 1), (-1, x > 0), (nx, i < v.count - nx), (-nx, i >= nx)] where ok && di[i + d] >= 0 { tocca.insert(di[i + d]); if abs(d) == 1 { fianco.insert(i / nx) } else { su.insert(x) } } }
            if m.count > area || m.count < briciole || tocca.count > 1 || tocca.contains(where: { su.count * 10 > misure[$0].0 * 6 || fianco.count * 10 > misure[$0].1 * 6 }) { for i in m { N[i] = true } } }
        v = N
    }
    /// il contorno fatto solo di lati lungo gli assi: si scelgono le righe dove il bordo si allinea, e si tengono i rettangoli pieni per piu' di meta'
    func rettilineo() -> [V2]? {
        func righe(_ n: Int, _ m: Int, _ f: (Int, Int) -> Bool) -> [Float] { var H = [Float](repeating: 0, count: n + 1); for i in 1..<n { for j in 0..<m where f(i, j) != f(i - 1, j) { H[i] += 1 } }; var X: [Float] = []
            while X.count < 14 { var top: Float = 0, k = 0; for i in 1..<n { let s = H[max(0, i - 2)...min(n, i + 2)].reduce(0, +) + H[i] * 0.5; if s > top { top = s; k = i } }; if top < 5 { break }; var s: Float = 0, o: Float = 0; for i in max(0, k - 2)...min(n, k + 2) { s += H[i]; o += H[i] * Float(i) }; X.append(o / max(s, 1)); for i in max(0, k - 4)...min(n, k + 4) { H[i] = 0 } }; return X.sorted() }
        let X = righe(nx, ny) { v[$1 * nx + $0] }, Y = righe(ny, nx) { v[$0 * nx + $1] }; if X.count < 2 || Y.count < 2 { return nil }; let S = somme, mx = X.count + 1, my = Y.count + 1; var C = Griglia(mx, my) // con una cornice vuota
        for j in 1..<Y.count { for i in 1..<X.count { let a = Int(X[i - 1].rounded()), b = Int(X[i].rounded()), c = Int(Y[j - 1].rounded()), d = Int(Y[j].rounded()); C.v[j * mx + i] = conta(S, a, c, b, d) * 2 > (b - a) * (d - c) } }
        C.riempi(); if !C.v.contains(true) { return nil }
        var ancora = true; while ancora { ancora = false; for j in 1..<my { for i in 1..<mx { let a = C.v[(j - 1) * mx + i - 1], b = C.v[(j - 1) * mx + i], c = C.v[j * mx + i - 1], d = C.v[j * mx + i]; if a == d && b == c && a != b { if a { C.v[j * mx + i - 1] = true } else { C.v[j * mx + i] = true }; ancora = true } } } } // niente angoli che si toccano di punta
        C.riempi(); var dopo: [Int: Int] = [:]; let w = mx + 1; for j in 1..<my { for i in 1..<mx where C.v[j * mx + i] { let p = j * w + i; if !C.v[(j - 1) * mx + i] { dopo[p] = p + 1 }; if i + 1 >= mx || !C.v[j * mx + i + 1] { dopo[p + 1] = p + 1 + w }; if j + 1 >= my || !C.v[(j + 1) * mx + i] { dopo[p + w + 1] = p + w }; if !C.v[j * mx + i - 1] { dopo[p + w] = p } } }
        guard let s = dopo.keys.min() else { return nil }; var P: [V2] = [], k = s, giri = 0; repeat { P.append(V2(X[k % w - 1], Y[k / w - 1])); guard let n = dopo[k] else { return nil }; k = n; giri += 1 } while k != s && giri < 500
        let n = P.count, K = P.indices.filter { let d = (P[$0] - P[($0 + n - 1) % n]).unitario, e = (P[($0 + 1) % n] - P[$0]).unitario; return d.per(e) < 0.5 }.map { P[$0] }; return K.count >= 4 ? K : nil
    }
}
