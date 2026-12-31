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
    let n: Nemico; let radice = Entity(); private let arma: Entity, macchia: ModelEntity, fuoco: ModelEntity, lampo = PointLight(); private var pelle: [(ModelEntity, [Int])] = [], acceso: Float = 0, storto: Float = 0
    static func ossa(_ e: Entity) -> [ModelEntity] { ((e as? ModelEntity).map { $0.jointNames.isEmpty ? [] : [$0] } ?? []) + e.children.flatMap { ossa($0) } }
    init(_ n: Nemico, _ M: Modelli) {
        self.n = n; let c = M.soldato.clone(recursive: true); radice.addChild(c); arma = M.mitra.clone(recursive: true); radice.addChild(arma)
        var ix: [String: Int] = [:]; for (i, o) in n.s.D.ossa.enumerated() { ix[o.nome.replacingOccurrences(of: " ", with: "_")] = i }
        for m in Self.ossa(c) { pelle.append((m, m.jointNames.map { ix[String($0.split(separator: "/").last ?? "")] ?? -1 })); m.model?.boundsMargin = 1.5 } // cadendo esce dalla scatola di partenza
        macchia = ModelEntity(mesh: .generatePlane(width: 1, depth: 1), materials: [M.ombra]); radice.addChild(macchia)
        fuoco = ModelEntity(mesh: .generatePlane(width: 0.34, height: 0.34), materials: [M.vampata]); fuoco.isEnabled = false; radice.addChild(fuoco)
        lampo.light.color = UIColor(red: 1, green: 0.75, blue: 0.4, alpha: 1); lampo.light.attenuationRadius = 3; lampo.light.intensity = 0; radice.addChild(lampo); aggiorna(0, V3(0, 1, 2))
    }
    func spara() { acceso = 0.05; storto = Float.random(in: 0..<6.28) }
    func aggiorna(_ dt: Float, _ occhio: V3) {
        let s = n.s, giu: Float = s.caduto && n.t < 1 ? (1 - max(0, n.t)) * 0.45 : 0 // alla fine il corpo sprofonda piano sotto il pavimento
        radice.position = s.pos - V3(0, giu, 0); radice.orientation = Quat(asse: .su, s.dir).simd
        for (m, ix) in pelle { var T = m.jointTransforms; if T.count != ix.count { continue }; for (k, i) in ix.enumerated() where i >= 0 { T[k] = Transform(scale: V3(1, 1, 1), rotation: s.L[i].simd, translation: s.spostamento(i)) }; m.jointTransforms = T }
        arma.position = s.armaP; arma.orientation = s.armaQ.simd
        let b = s.osso("Pelvis"), l = s.osso("L Foot"), r = s.osso("R Foot"), c = (b + l + r) / 3, g: Float = s.caduto ? 1.7 : 1.05; macchia.position = V3(c.x, 0.006 + giu, c.z); macchia.scale = V3(g, 1, g); macchia.isEnabled = giu == 0
        acceso -= dt; let si = acceso > 0; fuoco.isEnabled = si; lampo.light.intensity = si ? 9000 : 0
        if si { let p = s.dentro(s.bocca), d = (s.dentro(occhio) - p).unitario; fuoco.position = p + d * 0.05; fuoco.orientation = simd_quatf(from: V3(0, 0, 1), to: d) * simd_quatf(angle: storto, axis: V3(0, 0, 1)); lampo.position = p + d * 0.1 }
    }
}

@MainActor final class Scena {
    let vista: ARView; let mondo = AnchorEntity(world: V3(0, 0, 0)); private let muri = Entity(), linee = Entity(), sole = DirectionalLight(), mirino: ModelEntity, stuoia = ModelEntity(); private var corpi: [UUID: Corpo] = [:], scie: [(Entity, Float)] = []
    static var sensore: Bool { ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) }
    init(_ s: ARSession) {
        vista = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false); vista.session = s; vista.scene.addAnchor(mondo); mondo.addChild(muri); mondo.addChild(linee)
        if Self.sensore { vista.environment.sceneUnderstanding.options.insert(.occlusion); vista.environment.sceneUnderstanding.options.insert(.receivesLighting) }
        sole.light.intensity = 700; sole.shadow = DirectionalLightComponent.Shadow(maximumDistance: 6, depthBias: 2); sole.look(at: V3(0, 0, 0), from: V3(0.7, 2.6, 0.9), relativeTo: nil); mondo.addChild(sole)
        mirino = ModelEntity(mesh: .generatePlane(width: 0.09, depth: 0.09, cornerRadius: 0.045), materials: [UnlitMaterial(color: .systemYellow)]); mirino.isEnabled = false; mondo.addChild(mirino); mondo.addChild(stuoia)
    }
    static func ricetta(_ mappa: ARWorldMap?) -> ARWorldTrackingConfiguration { let c = ARWorldTrackingConfiguration(); c.planeDetection = [.horizontal, .vertical]; c.environmentTexturing = .automatic; c.initialWorldMap = mappa; if sensore { c.sceneReconstruction = .mesh }; return c }
    var terra: Float { get { mondo.position.y } set { mondo.position.y = newValue } }
    /// dove sta il telefono, nello spazio della pianta
    var occhio: (p: V3, avanti: V3, alto: V3) { let m = vista.cameraTransform.matrix, p = m.columns.3, a = m.columns.2, u = m.columns.1; return (V3(p.x, p.y - terra, p.z), V3(-a.x, -a.y, -a.z), V3(u.x, u.y, u.z)) }
    func luce(_ lumen: CGFloat) { sole.light.intensity = 700 * limita(Float(lumen) / 1000, 0.15, 1.5) }

    // MARK: la stanza
    private func asta(_ a: V3, _ b: V3, _ s: Float, _ m: any Material) -> ModelEntity { let e = ModelEntity(mesh: .generateBox(size: V3(s, s, max(0.01, a.dista(b)))), materials: [m]); e.position = (a + b) / 2; e.orientation = simd_quatf(from: V3(0, 0, 1), to: (b - a).unitario); return e }
    private func vuota(_ e: Entity) { for c in Array(e.children) { c.removeFromParent() } }
    func disegna(_ p: Pianta?, mira: V2? = nil, primo: V2? = nil) {
        vuota(linee); if let m = mira { mirino.position = m.alto(0.01); mirino.isEnabled = true } else { mirino.isEnabled = false }; tappeto(p?.pavimento); guard let p else { return }
        let bianco = UnlitMaterial(color: .white), verde = UnlitMaterial(color: .systemGreen), blu = UnlitMaterial(color: .systemTeal), arancio = UnlitMaterial(color: .systemOrange)
        if p.pavimento != nil { var velo = UnlitMaterial(color: .white); velo.blending = .transparent(opacity: .init(scale: 0.22)); if #available(iOS 18.0, *) { velo.faceCulling = .none }
            for m in p.muri where m.finto != true { let e = ModelEntity(mesh: .generatePlane(width: max(0.05, m.lungo), height: 1.6), materials: [velo]), d = m.b - m.a; e.position = ((m.a + m.b) / 2).alto(0.8); e.orientation = Quat(asse: .su, atan2(-d.y, d.x)).simd; linee.addChild(e); linee.addChild(asta(m.a.alto(0.015), m.b.alto(0.015), 0.035, UnlitMaterial(color: .systemYellow))) } }
        for m in p.pavimento == nil ? p.muri : [] { linee.addChild(asta(m.a.alto(0.01), m.b.alto(0.01), 0.025, bianco)); linee.addChild(asta(m.a.alto(0), m.a.alto(m.alto), 0.015, bianco)) }
        for q in p.passaggi { let m = q.tipo == .finestra ? blu : verde, a0 = q.a.alto(q.basso), a1 = q.a.alto(q.alto), b0 = q.b.alto(q.basso), b1 = q.b.alto(q.alto); for (x, y) in [(a0, a1), (b0, b1), (a1, b1), (a0, b0)] { linee.addChild(asta(x, y, 0.03, m)) } }
        for o in p.mobili { let C = [V2(-1, -1), V2(1, -1), V2(1, 1), V2(-1, 1)].map { o.fuori(V2($0.x * o.largo / 2, $0.y * o.fondo / 2)) }; for i in 0..<4 { linee.addChild(asta(C[i].alto(o.alto), C[(i + 1) % 4].alto(o.alto), 0.018, arancio)); linee.addChild(asta(C[i].alto(0), C[i].alto(o.alto), 0.012, arancio)) } }
        if let q = primo { linee.addChild(asta(q.alto(0), q.alto(1.2), 0.03, verde)) }
    }
    /// il pavimento colorato, a mattonelle come sul visore
    func tappeto(_ F: [V2]?) {
        guard let F, !F.isEmpty else { stuoia.model = nil; return }; var P: [V3] = [], I: [UInt32] = []; let m = Segnatura.LATO * 0.46; P.reserveCapacity(F.count * 4); I.reserveCapacity(F.count * 6)
        for q in F { let b = UInt32(P.count); P += [V3(q.x - m, 0.006, q.y - m), V3(q.x - m, 0.006, q.y + m), V3(q.x + m, 0.006, q.y + m), V3(q.x + m, 0.006, q.y - m)]; I += [b, b + 1, b + 2, b, b + 2, b + 3] }
        var d = MeshDescriptor(name: "pavimento"); d.positions = MeshBuffers.Positions(P); d.primitives = .triangles(I); guard let mesh = try? MeshResource.generate(from: [d]) else { return }
        var c = UnlitMaterial(color: UIColor(red: 0.1, green: 0.75, blue: 1, alpha: 1)); c.blending = .transparent(opacity: .init(scale: 0.45)); stuoia.model = ModelComponent(mesh: mesh, materials: [c])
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
    func sposta(mirino p: V2?) { if let p { mirino.position = p.alto(0.01) }; mirino.isEnabled = p != nil }
    /// muri invisibili: chi sta dietro non si vede. I mobili solo senza sensore, che da solo li riconosce meglio
    func alza(_ st: Stanza) {
        vuota(muri); let buio = OcclusionMaterial(); func scatola(_ s: V3, _ p: V3, _ g: Float) { let e = ModelEntity(mesh: .generateBox(size: s), materials: [buio]); e.position = p; e.orientation = Quat(asse: .su, g).simd; muri.addChild(e) }
        for m in st.pezzi { let d = m.b - m.a, c = (m.a + m.b) / 2; scatola(V3(0.03, m.alto, m.lungo), c.alto(m.alto / 2), atan2(d.x, d.y)) }
        for q in st.pianta.porte { let alto = st.pianta.muri.first { distaSegmento(q.centro, $0.a, $0.b) < 0.35 }?.alto ?? 2.7, h = alto - q.alto, d = q.b - q.a; if h > 0.05 { scatola(V3(0.03, h, d.lungo), q.centro.alto(q.alto + h / 2), atan2(d.x, d.y)) } }
        if !Self.sensore { for o in st.pianta.mobili { let h = o.alto - o.basso; scatola(V3(o.largo * 0.96, h, o.fondo * 0.96), o.centro.alto(o.basso + h / 2 - 0.02), o.giro) } }
        scatola(V3(24, 0.02, 24), V3(0, -0.02, 0), 0)
    }

    // MARK: la partita
    func entra(_ n: Nemico, _ M: Modelli) { let c = Corpo(n, M); corpi[n.id] = c; mondo.addChild(c.radice) }
    func esce(_ n: Nemico) { corpi.removeValue(forKey: n.id)?.radice.removeFromParent() }
    func sparo(_ n: Nemico, verso d: V3) { corpi[n.id]?.spara(); scia(n.s.bocca + d * 0.4, n.s.bocca + d * 9) }
    func scia(_ a: V3, _ b: V3) { let e = asta(a, b, 0.006, UnlitMaterial(color: UIColor(red: 1, green: 0.86, blue: 0.55, alpha: 1))); mondo.addChild(e); scie.append((e, 0.045)) }
    func scintilla(_ p: V3) { let e = ModelEntity(mesh: .generateSphere(radius: 0.022), materials: [UnlitMaterial(color: UIColor(red: 1, green: 0.8, blue: 0.4, alpha: 1))]); e.position = p; mondo.addChild(e); scie.append((e, 0.07)) }
    func passo(_ dt: Float, _ occhio: V3) { for c in corpi.values { c.aggiorna(dt, occhio) }; for i in scie.indices.reversed() { scie[i].1 -= dt; if scie[i].1 < 0 { scie[i].0.removeFromParent(); scie.remove(at: i) } } }
    func sgombra() { for c in corpi.values { c.radice.removeFromParent() }; corpi = [:]; for s in scie { s.0.removeFromParent() }; scie = []; vuota(muri) }
}
