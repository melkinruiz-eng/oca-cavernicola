// Quello che si vede dentro la stanza: soldati, vampate, ombre e muri invisibili che nascondono chi sta dietro.
import ARKit
import RealityKit
import UIKit

extension Quat { var simd: simd_quatf { simd_quatf(ix: x, iy: y, iz: z, r: w) } }

/// i modelli si caricano una volta sola, poi si copiano
@MainActor final class Modelli {
    enum Errore: Error { case manca(String) }
    let mov: Movimenti; let soldato: Entity, mitra: Entity; let vampata: UnlitMaterial, ombra: UnlitMaterial
    init() throws {
        func file(_ n: String, _ x: String) throws -> Data { guard let u = Bundle.main.url(forResource: n, withExtension: x) else { throw Errore.manca(n + "." + x) }; return try Data(contentsOf: u) }
        mov = try Movimenti(json: file("soldato", "json"), bin: file("soldato", "bin")); soldato = try Entity.load(named: "soldato"); mitra = try Entity.load(named: "mitra")
        func velo(_ n: String) throws -> UnlitMaterial { let t = try TextureResource.load(named: n), x = MaterialParameters.Texture(t); var m = UnlitMaterial(); m.color = .init(tint: .white, texture: x); m.blending = .transparent(opacity: .init(scale: 1, texture: x)); if #available(iOS 18.0, *) { m.faceCulling = .none }; return m }
        vampata = try velo("vampata.png"); ombra = try velo("ombra.png")
        if Corpo.ossa(soldato).isEmpty { throw Errore.manca("ossa del soldato") }
    }
}

@MainActor final class Corpo {
    var n: Nemico; let radice = Entity(); private let arma: Entity, macchia: ModelEntity, fuoco: ModelEntity, lampo = PointLight(); private var pelle: [(ModelEntity, [Int], [Transform])] = [], acceso: Float = 0, storto: Float = 0
    static func ossa(_ e: Entity) -> [ModelEntity] { ((e as? ModelEntity).map { $0.jointNames.isEmpty ? [] : [$0] } ?? []) + e.children.flatMap { ossa($0) } }
    init(_ n: Nemico, _ M: Modelli) {
        self.n = n; let c = M.soldato.clone(recursive: true); radice.addChild(c); arma = M.mitra.clone(recursive: true); radice.addChild(arma)
        var ix: [String: Int] = [:]; for (i, o) in n.s.D.ossa.enumerated() { ix[o.nome.replacingOccurrences(of: " ", with: "_")] = i }
        for m in Self.ossa(c) { pelle.append((m, m.jointNames.map { ix[String($0.split(separator: "/").last ?? "")] ?? -1 }, m.jointTransforms)); m.model?.boundsMargin = 1.5 } // cadendo esce dalla scatola di partenza
        macchia = ModelEntity(mesh: .generatePlane(width: 1, depth: 1), materials: [M.ombra]); radice.addChild(macchia)
        fuoco = ModelEntity(mesh: .generatePlane(width: 0.34, height: 0.34), materials: [M.vampata]); fuoco.isEnabled = false; radice.addChild(fuoco)
        lampo.light.color = UIColor(red: 1, green: 0.75, blue: 0.4, alpha: 1); lampo.light.attenuationRadius = 3; lampo.light.intensity = 9000; lampo.isEnabled = false; radice.addChild(lampo); aggiorna(0, V3(0, 1, 2))
    }
    /// lo stesso corpo per un altro soldato: copiarne uno nuovo a meta' partita farebbe un singhiozzo
    func rinasce(_ x: Nemico) { n = x; acceso = 0 }
    func spegni() { acceso = 0; fuoco.isEnabled = false; lampo.isEnabled = false }
    func spara() { acceso = 0.05; storto = Float.random(in: 0..<6.28) }
    func aggiorna(_ dt: Float, _ occhio: V3) {
        let s = n.s, giu: Float = s.caduto && n.t < 1 ? (1 - max(0, n.t)) * 0.45 : 0 // alla fine il corpo sprofonda piano sotto il pavimento
        radice.position = s.pos - V3(0, giu, 0); radice.orientation = Quat(asse: .su, s.dir).simd
        for j in pelle.indices { let ix = pelle[j].1; if pelle[j].2.count != ix.count { continue }; for (k, i) in ix.enumerated() where i >= 0 { pelle[j].2[k] = Transform(scale: V3(1, 1, 1), rotation: s.L[i].simd, translation: s.spostamento(i)) }; pelle[j].0.jointTransforms = pelle[j].2 }
        arma.position = s.armaP; arma.orientation = s.armaQ.simd
        let b = s.osso("Pelvis"), l = s.osso("L Foot"), r = s.osso("R Foot"), c = (b + l + r) / 3, g: Float = s.caduto ? 1.7 : 1.05; macchia.position = V3(c.x, 0.006 + giu, c.z); macchia.scale = V3(g, 1, g); macchia.isEnabled = giu == 0
        acceso -= dt; let si = acceso > 0; if fuoco.isEnabled != si { fuoco.isEnabled = si; lampo.isEnabled = si }
        if si { let p = s.dentro(s.bocca), d = (s.dentro(occhio) - p).unitario; fuoco.position = p + d * 0.05; fuoco.orientation = simd_quatf(from: V3(0, 0, 1), to: d) * simd_quatf(angle: storto, axis: V3(0, 0, 1)); lampo.position = p + d * 0.1 }
    }
}

@MainActor final class Scena {
    let vista: ARView; let mondo = AnchorEntity(world: V3(0, 0, 0)); private let muri = Entity(), disegno = Entity(), linee = Entity(), rossi = Entity(), scia = Entity(), sole = DirectionalLight(), mirino: ModelEntity
    private var corpi: [UUID: Corpo] = [:], riposo: [Corpo] = [], scie: [(ModelEntity, Float)] = [], scieFerme: [ModelEntity] = [], scintille: [(ModelEntity, Float)] = [], scintilleFerme: [ModelEntity] = []
    private(set) var pareti: [Parete] = []; private var tessere: [V2: ([V2], ModelEntity)] = [:], righe: Righe?, scoperti: [Muro] = [], giro: Float = 0, spostato = false, lume: Float = 700
    private struct Righe: Equatable { let passaggi: [Passaggio], mobili: [Mobile], primo: V2? }
    private static let sfera = MeshResource.generateSphere(radius: 0.022), oro = UnlitMaterial(color: UIColor(red: 1, green: 0.84, blue: 0.5, alpha: 1)), buio = OcclusionMaterial(), azzurro = Pezzi.velo(UIColor(red: 0.1, green: 0.75, blue: 1, alpha: 1), 0.45)
    static var sensore: Bool { ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) }
    init(_ s: ARSession) {
        vista = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false); vista.session = s; vista.scene.addAnchor(mondo); mondo.addChild(muri); mondo.addChild(disegno); for x in [linee, rossi, scia] { disegno.addChild(x) }
        vista.renderOptions.insert(.disableMotionBlur); vista.renderOptions.insert(.disableDepthOfField); vista.renderOptions.insert(.disableCameraGrain) // effetti cari che qui non servono
        if Self.sensore { vista.environment.sceneUnderstanding.options.insert(.occlusion); vista.environment.sceneUnderstanding.options.insert(.receivesLighting) }
        sole.light.intensity = 700; sole.shadow = DirectionalLightComponent.Shadow(maximumDistance: 6, depthBias: 2); sole.look(at: V3(0, 0, 0), from: V3(0.7, 2.6, 0.9), relativeTo: nil); mondo.addChild(sole)
        mirino = ModelEntity(mesh: .generatePlane(width: 0.09, depth: 0.09, cornerRadius: 0.045), materials: [UnlitMaterial(color: .systemYellow)]); mirino.isEnabled = false; mondo.addChild(mirino)
    }
    static func ricetta(_ mappa: ARWorldMap?) -> ARWorldTrackingConfiguration { let c = ARWorldTrackingConfiguration(); c.planeDetection = [.horizontal, .vertical]; c.environmentTexturing = .automatic; c.initialWorldMap = mappa; if sensore { c.sceneReconstruction = .mesh }; return c }
    var terra: Float { get { mondo.position.y } set { mondo.position.y = newValue } }
    /// dove sta il telefono, nello spazio della pianta
    var occhio: (p: V3, avanti: V3, alto: V3) { let m = vista.cameraTransform.matrix, p = m.columns.3, a = m.columns.2, u = m.columns.1; return (V3(p.x, p.y - terra, p.z), V3(-a.x, -a.y, -a.z), V3(u.x, u.y, u.z)) }
    func luce(_ lumen: CGFloat) { let x = 700 * limita(Float(lumen) / 1000, 0.15, 1.5); if abs(x - lume) > 25 { lume = x; sole.light.intensity = x } }

    // MARK: la stanza
    private func stendi(_ e: ModelEntity, _ a: V3, _ b: V3, _ s: Float) { e.position = (a + b) / 2; e.scale = V3(s, s, max(0.01, a.dista(b))); e.orientation = Quat(da: .avanti, a: (b - a).unitario).simd }
    private func asta(_ a: V3, _ b: V3, _ s: Float, _ m: any Material) -> ModelEntity { let e = Pezzi.scatola(m); stendi(e, a, b, s); return e }
    private func vuota(_ e: Entity) { for c in Array(e.children) { c.removeFromParent() } }
    /// mette in scena la pianta toccando solo quello che e' cambiato. bassa = muri bassi e leggeri, mentre colori. Risponde quanti muri sono nati adesso
    @discardableResult func disegna(_ p: Pianta?, scoperti S: [Muro] = [], dubbi: [Muro] = [], certi: [Muro] = [], bassa: Bool = false, primo: V2? = nil, pazienza: Bool = false) -> Int {
        if p == nil || spostato { for x in pareti { x.e.removeFromParent() }; pareti = []; spostato = false; giro = 0; disegno.position = V3(0, 0, 0); disegno.orientation = Quat().simd }
        tappeto(p?.pavimento); if p == nil { sposta(mirino: nil); filo([]) }
        if S != scoperti { scoperti = S; vuota(rossi); for m in S { let e = Pezzi.scatola(Pezzi.rosso), d = m.b - m.a; e.position = ((m.a + m.b) / 2).alto(0.02); e.scale = V3(m.lungo, 0.03, 0.09); e.orientation = Quat(asse: .su, atan2(-d.y, d.x)).simd; rossi.addChild(e) } }
        let R = Righe(passaggi: p?.passaggi ?? [], mobili: p?.mobili ?? [], primo: primo); if R != righe { righe = R; vuota(linee)
            for q in R.passaggi { let m = q.tipo == .finestra ? Pezzi.blu : Pezzi.verde, a0 = q.a.alto(q.basso), a1 = q.a.alto(q.alto), b0 = q.b.alto(q.basso), b1 = q.b.alto(q.alto); for (x, y) in [(a0, a1), (b0, b1), (a1, b1), (a0, b0)] { linee.addChild(asta(x, y, 0.03, m)) } }
            for o in R.mobili { let C = [V2(-1, -1), V2(1, -1), V2(1, 1), V2(-1, 1)].map { o.fuori(V2($0.x * o.largo / 2, $0.y * o.fondo / 2)) }; for i in 0..<4 { linee.addChild(asta(C[i].alto(o.alto), C[(i + 1) % 4].alto(o.alto), 0.018, Pezzi.arancio)); linee.addChild(asta(C[i].alto(0), C[i].alto(o.alto), 0.012, Pezzi.arancio)) } }
            if let q = primo { linee.addChild(asta(q.alto(0), q.alto(1.2), 0.03, Pezzi.verde)) } }
        let nati = mostra(p?.muri.filter { $0.finto != true } ?? [], bassa, pazienza); func sta(_ m: Muro, _ L: [Muro]) -> Bool { let c = (m.a + m.b) / 2, d = (m.b - m.a).unitario; return L.contains { distaSegmento(c, $0.a, $0.b) < 0.05 && abs(($0.b - $0.a).unitario.per(d)) > 0.99 } }
        for x in pareti { x.tinta(sta(x.muro, certi) ? .certa : sta(x.muro, dubbi) ? .dubbia : .vista) }; return nati
    }
    private var puntini: [ModelEntity] = []
    /// la riga che stai seguendo col dito premuto: un puntino ogni spanna, riusati
    func filo(_ F: [V2]) {
        var n = 0, u: V2?; for q in F where u.map({ $0.dista(q) > 0.12 }) ?? true { u = q; if n == puntini.count { let e = Pezzi.scatola(Pezzi.verde); e.scale = V3(0.05, 0.01, 0.05); scia.addChild(e); puntini.append(e) }; puntini[n].position = q.alto(0.012); if !puntini[n].isEnabled { puntini[n].isEnabled = true }; n += 1 }
        for i in n..<max(n, puntini.count) where puntini[i].isEnabled { puntini[i].isEnabled = false }
    }
    /// ogni muro ritrova la parete che gia' lo mostrava; solo quelli davvero nuovi nascono da terra
    private func mostra(_ M: [Muro], _ bassa: Bool, _ pazienza: Bool) -> Int {
        var libere = Array(pareti.indices), nati = 0, coppie: [(Float, Int, Int)] = []; for (i, m) in M.enumerated() { for j in libere { if let x = pareti[j].scarto(m) { coppie.append((x, i, j)) } } }
        var messi = Set<Int>(); for (_, i, j) in coppie.sorted(by: { $0.0 < $1.0 }) where !messi.contains(i) && libere.contains(j) { messi.insert(i); libere.removeAll { $0 == j }; pareti[j].segue(M[i], bassa: bassa) }
        for j in libere { pareti[j].vattene(pazienza) }
        for (i, m) in M.enumerated() where !messi.contains(i) { let x = Parete(m, bassa: bassa); pareti.append(x); disegno.addChild(x.e); nati += 1 }; return nati
    }
    /// ogni fotogramma: solo le pareti che si stanno muovendo
    func anima(_ dt: Float) { for i in pareti.indices.reversed() where !pareti[i].ferma { if !pareti[i].passo(dt) { pareti[i].e.removeFromParent(); pareti.remove(at: i) } } }
    /// sposta tutto il disegno insieme, senza rifarlo: stessi conti di Pianta.muovi
    func muovi(_ d: V2, giro g: Float = 0, intorno c: V2 = V2(0, 0)) {
        let q = disegno.position - c.alto(0), r = Quat(asse: .su, g).gira(q); spostato = true; giro += g; disegno.position = c.alto(0) + r + d.alto(0); disegno.orientation = Quat(asse: .su, giro).simd
    }
    /// il pavimento colorato, a riquadri: si rifanno solo quelli cambiati
    func tappeto(_ F: [V2]?) {
        var B: [V2: [V2]] = [:]; for q in F ?? [] { B[V2((q.x / 2.4).rounded(.down), (q.y / 2.4).rounded(.down)), default: []].append(q) }
        for (k, t) in tessere where B[k] == nil { t.1.removeFromParent(); tessere[k] = nil }
        for (k, L) in B { if let t = tessere[k], t.0 == L { continue }
            var P: [V3] = [], I: [UInt32] = []; let m = Segnatura.LATO * 0.46; P.reserveCapacity(L.count * 4); I.reserveCapacity(L.count * 6)
            for q in L { let b = UInt32(P.count); P += [V3(q.x - m, 0.006, q.y - m), V3(q.x - m, 0.006, q.y + m), V3(q.x + m, 0.006, q.y + m), V3(q.x + m, 0.006, q.y - m)]; I += [b, b + 1, b + 2, b, b + 2, b + 3] }
            var d = MeshDescriptor(name: "pavimento"); d.positions = MeshBuffers.Positions(P); d.primitives = .triangles(I); guard let mesh = try? MeshResource.generate(from: [d]) else { continue }
            let e = tessere[k]?.1 ?? ModelEntity(); if tessere[k] == nil { disegno.addChild(e) }; e.model = ModelComponent(mesh: mesh, materials: [Self.azzurro]); tessere[k] = (L, e) }
    }
    /// la quota del pavimento, tra i piani che il telefono ha riconosciuto: il piu' grande tra quelli bassi
    func pavimento() -> Float? {
        let y = vista.cameraTransform.translation.y; var best: Float?, area: Float = 0.3
        for a in vista.session.currentFrame?.anchors.compactMap({ $0 as? ARPlaneAnchor }) ?? [] where a.alignment == .horizontal {
            let P = a.geometry.boundaryVertices; guard let u = P.first, let p = P.first.map({ a.transform * SIMD4<Float>($0.x, $0.y, $0.z, 1) }), y - p.y > 0.75, y - p.y < 2.3 else { continue }
            var i = u, s = u; for v in P { i = V3(min(i.x, v.x), 0, min(i.z, v.z)); s = V3(max(s.x, v.x), 0, max(s.z, v.z)) }; let g = (s.x - i.x) * (s.z - i.z); if g > area { area = g; best = p.y } }
        return best
    }
    /// quello che ARKit ha riconosciuto: i contorni del pavimento e i muri. Un piano verticale basso e' un mobile, non un muro
    func superfici() -> ([[V2]], [Muro]) {
        var C: [[V2]] = [], M: [Muro] = []
        for a in vista.session.currentFrame?.anchors.compactMap({ $0 as? ARPlaneAnchor }) ?? [] {
            let P = a.geometry.boundaryVertices.map { v -> V3 in let q = a.transform * SIMD4<Float>(v.x, v.y, v.z, 1); return V3(q.x, q.y - terra, q.z) }; if P.count < 3 { continue }
            if a.alignment == .horizontal { if abs(P[0].y) < 0.12 { C.append(P.map { $0.piano }) }; continue }
            let y = a.transform.columns.1, n = V2(y.x, y.z).unitario, d = V2(-n.y, n.x), c = P.reduce(V3(0, 0, 0), +) / Float(P.count), T = P.map { ($0.piano - c.piano).per(d) }, u = T.min()!, v = T.max()!, alto = P.map { $0.y }.max()!
            var vero = false; if case .wall = a.classification { vero = true }; if v - u > 0.4 && (alto > 1.15 || (vero && alto > 0.7)) { M.append(Muro(a: c.piano + d * u, b: c.piano + d * v, alto: 2.5)) }
        }
        return (C, M)
    }
    /// le superfici piu' alte del pavimento: tavoli, letti, sedute
    func rialzi() -> [[V2]] {
        (vista.session.currentFrame?.anchors.compactMap({ $0 as? ARPlaneAnchor }) ?? []).filter { $0.alignment == .horizontal }.compactMap { a in let P = a.geometry.boundaryVertices.map { v -> V3 in let q = a.transform * SIMD4<Float>(v.x, v.y, v.z, 1); return V3(q.x, q.y - terra, q.z) }; if P.count < 3 || P[0].y < 0.25 || P[0].y > 1.3 { return nil }; let F = P.map { $0.piano }; return abs(Giro.area(F)) > 0.15 ? F : nil }
    }
    func sposta(mirino p: V2?) { if let p { mirino.position = p.alto(0.01) }; if mirino.isEnabled != (p != nil) { mirino.isEnabled = p != nil } }
    /// muri invisibili: chi sta dietro non si vede. I mobili solo senza sensore, che da solo li riconosce meglio
    func alza(_ st: Stanza) {
        vuota(muri); func scatola(_ s: V3, _ p: V3, _ g: Float) { let e = Pezzi.scatola(Self.buio); e.scale = s; e.position = p; e.orientation = Quat(asse: .su, g).simd; muri.addChild(e) }
        for m in st.pezzi { let d = m.b - m.a, c = (m.a + m.b) / 2; scatola(V3(0.03, m.alto, m.lungo + 0.03), c.alto(m.alto / 2), atan2(d.x, d.y)) }
        for q in st.pianta.porte { let alto = st.pianta.muri.first { distaSegmento(q.centro, $0.a, $0.b) < 0.35 }?.alto ?? 2.7, h = alto - q.alto, d = q.b - q.a; if h > 0.05 { scatola(V3(0.03, h, d.lungo), q.centro.alto(q.alto + h / 2), atan2(d.x, d.y)) } }
        if !Self.sensore { for o in st.pianta.mobili { let h = o.alto - o.basso; scatola(V3(o.largo * 0.96, h, o.fondo * 0.96), o.centro.alto(o.basso + h / 2 - 0.02), o.giro) } }
        let c = st.pianta.bordi.map { ($0.0 + $0.1) / 2 } ?? V2(0, 0); scatola(V3(24, 0.02, 24), c.alto(-0.02), 0)
    }

    // MARK: la partita
    private func corpo(_ n: Nemico, _ M: Modelli) -> Corpo { if let c = riposo.popLast() { c.rinasce(n); return c }; let c = Corpo(n, M); mondo.addChild(c.radice); return c }
    /// i corpi si preparano prima di cominciare: tre in piedi, piu' due ancora a terra
    func prepara(_ m: Movimenti, _ M: Modelli) { while riposo.count < 5 { let c = Corpo(Nemico(Soldato(m)), M); c.radice.isEnabled = false; mondo.addChild(c.radice); riposo.append(c) } }
    func entra(_ n: Nemico, _ M: Modelli) { let c = corpo(n, M); corpi[n.id] = c; c.radice.isEnabled = true }
    func esce(_ n: Nemico) { if let c = corpi.removeValue(forKey: n.id) { c.spegni(); c.radice.isEnabled = false; riposo.append(c) } }
    func sparo(_ n: Nemico, verso d: V3) { corpi[n.id]?.spara(); scia(n.s.bocca + d * 0.4, n.s.bocca + d * 9) }
    func scia(_ a: V3, _ b: V3) { let e: ModelEntity; if let x = scieFerme.popLast() { e = x } else { e = Pezzi.scatola(Self.oro); mondo.addChild(e) }; stendi(e, a, b, 0.006); e.isEnabled = true; scie.append((e, 0.045)) }
    func scintilla(_ p: V3) { let e: ModelEntity; if let x = scintilleFerme.popLast() { e = x } else { e = ModelEntity(mesh: Self.sfera, materials: [Self.oro]); mondo.addChild(e) }; e.position = p; e.isEnabled = true; scintille.append((e, 0.07)) }
    private func svanisce(_ dt: Float) {
        for i in scie.indices.reversed() { scie[i].1 -= dt; if scie[i].1 < 0 { let e = scie.remove(at: i).0; e.isEnabled = false; scieFerme.append(e) } }
        for i in scintille.indices.reversed() { scintille[i].1 -= dt; if scintille[i].1 < 0 { let e = scintille.remove(at: i).0; e.isEnabled = false; scintilleFerme.append(e) } }
    }
    func passo(_ dt: Float, _ occhio: V3) { for c in corpi.values { c.aggiorna(dt, occhio) }; svanisce(dt) }
    /// la partita aspetta: niente vampate rimaste accese
    func attende(_ dt: Float) { for c in corpi.values { c.spegni() }; svanisce(dt) }
    func sgombra() { for c in corpi.values { c.spegni(); c.radice.isEnabled = false; riposo.append(c) }; corpi = [:]; svanisce(9); vuota(muri) }
}
