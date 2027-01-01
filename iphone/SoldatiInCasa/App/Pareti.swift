// I muri che si vedono mentre prepari la stanza: nascono da terra e seguono il loro muro senza essere ricreati.
import RealityKit
import UIKit

@MainActor enum Pezzi {
    /// una scatola sola per tutto: la misura si da' con scale, cosi' non si creano forme nuove mentre l'app gira
    static let cubo = MeshResource.generateBox(size: 1)
    static func scatola(_ m: any Material) -> ModelEntity { ModelEntity(mesh: cubo, materials: [m]) }
    static func velo(_ c: UIColor, _ k: Float) -> UnlitMaterial { var m = UnlitMaterial(color: c); m.blending = .transparent(opacity: .init(scale: k)); return m }
    static let bianco = UnlitMaterial(color: .white), giallo = UnlitMaterial(color: .systemYellow), rosso = UnlitMaterial(color: .systemRed), verde = UnlitMaterial(color: .systemGreen), blu = UnlitMaterial(color: .systemTeal), arancio = UnlitMaterial(color: .systemOrange)
    /// dal muro appena nato (forte) a quello di sempre (leggero)
    static let veli = [Float(0.2), 0.27, 0.34, 0.42].map { velo(UIColor(red: 1, green: 0.9, blue: 0.5, alpha: 1), $0) }
}

@MainActor final class Parete {
    static let BASSA: Float = 1.6, NOVITA: Float = 0.9, PAZIENZA: Float = 1
    /// certa = confermata da te (verde), dubbia = indovinata dal colore (arancione), vista = gialla
    enum Tinta { case vista, dubbia, certa }
    private var colore = Tinta.vista; private(set) var muro: Muro; let e = Entity(); private let velo = Pezzi.scatola(Pezzi.veli[0]), base = Pezzi.scatola(Pezzi.giallo), cima = Pezzi.scatola(Pezzi.bianco), lati = [Pezzi.scatola(Pezzi.bianco), Pezzi.scatola(Pezzi.bianco)]
    private var a: V2, b: V2, h: Float = 0, meta: Float, novita: Float, livello = 0
    /// quando scade il muro se ne va. nil = c'e' ancora
    private(set) var scade: Float?; private(set) var ferma = false
    /// quanto e' alto adesso nel disegno
    var alta: Float { h }
    init(_ m: Muro, bassa: Bool) {
        muro = m; a = m.a; b = m.b; meta = bassa ? Self.BASSA : m.alto; novita = Self.NOVITA
        for x in [velo, base, cima] + lati { e.addChild(x) }; spigoli(!bassa); posa()
    }
    func tinta(_ t: Tinta) { if t == colore { return }; colore = t; base.model?.materials = [t == .certa ? Pezzi.verde : t == .dubbia ? Pezzi.arancio : Pezzi.giallo]; cima.model?.materials = [t == .certa ? Pezzi.verde : t == .dubbia ? Pezzi.arancio : Pezzi.bianco] }
    private func spigoli(_ si: Bool) { for x in [cima] + lati where x.isEnabled != si { x.isEnabled = si } }
    /// quanto un altro muro somiglia a questo: piu' basso e' meglio, nil = e' un altro
    func scarto(_ m: Muro) -> Float? {
        let d = (muro.b - muro.a).unitario, e = (m.b - m.a).unitario; if abs(d.per(e)) < 0.85 { return nil }
        let c = min(distaSegmento((m.a + m.b) / 2, muro.a, muro.b), distaSegmento((muro.a + muro.b) / 2, m.a, m.b)); if c > 0.5 { return nil }
        return c * 4 + min(m.a.dista(muro.a) + m.b.dista(muro.b), m.a.dista(muro.b) + m.b.dista(muro.a))
    }
    func segue(_ m: Muro, bassa: Bool) {
        let gira = m.a.dista(muro.a) + m.b.dista(muro.b) > m.a.dista(muro.b) + m.b.dista(muro.a), n = gira ? Muro(a: m.b, b: m.a, alto: m.alto, finto: m.finto) : m, q = bassa ? Self.BASSA : m.alto
        if n == muro && q == meta && scade == nil { return }; muro = n; meta = q; scade = nil; ferma = false; spigoli(!bassa)
    }
    /// il muro non c'e' piu'. Con pazienza aspetta un attimo: spesso il telefono lo ritrova subito
    func vattene(_ pazienza: Bool) { if !pazienza { scade = 0 } else if scade == nil { scade = Self.PAZIENZA }; ferma = false }
    /// falso quando e' finito e si puo' togliere
    func passo(_ dt: Float) -> Bool {
        if ferma { return true }; var giu = false; if let s = scade { scade = s - dt; giu = s - dt <= 0 }
        let k = dolce(dt, 9), q = giu ? 0 : meta; h += (q - h) * k; a += (muro.a - a) * k; b += (muro.b - b) * k; novita = max(0, novita - dt)
        if abs(q - h) < 0.01 && a.dista(muro.a) < 0.004 && b.dista(muro.b) < 0.004 { h = q; a = muro.a; b = muro.b; if giu { return false }; if novita == 0 && scade == nil { ferma = true } }
        let l = min(3, Int((novita / Self.NOVITA * 4).rounded(.up))); if l != livello { livello = l; velo.model?.materials = [Pezzi.veli[l]] }
        posa(); return true
    }
    private func posa() {
        let d = b - a, l = max(0.05, d.lungo), y = max(0.01, h); e.position = ((a + b) / 2).alto(0); e.orientation = Quat(asse: .su, atan2(-d.y, d.x)).simd
        velo.position = V3(0, y / 2, 0); velo.scale = V3(l, y, 0.004); base.position = V3(0, 0.015, 0); base.scale = V3(l, 0.03, 0.035)
        cima.position = V3(0, y, 0); cima.scale = V3(l + 0.02, 0.02, 0.02); for (i, x) in lati.enumerated() { x.position = V3(i == 0 ? -l / 2 : l / 2, y / 2, 0); x.scale = V3(0.02, y, 0.02) }
    }
}
