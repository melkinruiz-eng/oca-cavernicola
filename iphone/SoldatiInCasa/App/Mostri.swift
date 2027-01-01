// Mostri in casa dentro l'app: il gioco e' quello del browser, qui riceve la posizione vera del telefono e la stanza segnata.
// L'immagine della fotocamera la mostriamo noi sotto la pagina, e cambia solo quando il gioco ha disegnato quello stesso fotogramma: cosi' i varchi stanno fermi sul muro.
import ARKit
import AVFoundation
import CoreHaptics
import CoreImage
import CoreMedia
import SwiftUI
import UIKit
import WebKit

struct VistaMostri: UIViewRepresentable { let vista: UIView; func makeUIView(context: Context) -> UIView { vista }; func updateUIView(_ v: UIView, context: Context) {} }

/// la fotocamera dietro la pagina. I fotogrammi arrivano coricati, quindi il livello e' girato di un quarto
final class VistaCamera: UIView {
    private let livello = AVSampleBufferDisplayLayer()
    override init(frame: CGRect) { super.init(frame: frame); backgroundColor = UIColor.black; clipsToBounds = true; livello.videoGravity = .resizeAspectFill; layer.addSublayer(livello) }
    required init?(coder: NSCoder) { nil }
    override func layoutSubviews() {
        super.layoutSubviews(); CATransaction.begin(); CATransaction.setDisableActions(true)
        livello.setAffineTransform(.identity); livello.bounds = CGRect(x: 0, y: 0, width: bounds.height, height: bounds.width); livello.position = CGPoint(x: bounds.midX, y: bounds.midY); livello.setAffineTransform(CGAffineTransform(rotationAngle: .pi / 2)); CATransaction.commit()
        for v in subviews { v.frame = bounds }
    }
    func mostra(_ b: CVPixelBuffer) {
        if livello.status == .failed { livello.flush() }; var f: CMVideoFormatDescription?, s: CMSampleBuffer?
        guard CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: b, formatDescriptionOut: &f) == noErr, let f else { return }
        var t = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: CMTime(seconds: CACurrentMediaTime(), preferredTimescale: 1_000_000), decodeTimeStamp: .invalid)
        guard CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: b, formatDescription: f, sampleTiming: &t, sampleBufferOut: &s) == noErr, let s else { return }
        if let a = CMSampleBufferGetSampleAttachmentsArray(s, createIfNecessary: true), CFArrayGetCount(a) > 0 { let d = unsafeBitCast(CFArrayGetValueAtIndex(a, 0), to: CFMutableDictionary.self); CFDictionarySetValue(d, Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(), Unmanaged.passUnretained(kCFBooleanTrue).toOpaque()) }
        livello.enqueue(s)
    }
}

/// i file del gioco, letti dall'app: casa://gioco/mostri/index.html
final class FileDelGioco: NSObject, WKURLSchemeHandler {
    private static let tipi = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json", "css": "text/css", "txt": "text/plain; charset=utf-8", "png": "image/png", "jpg": "image/jpeg", "glb": "model/gltf-binary", "wasm": "application/wasm"]
    func webView(_ w: WKWebView, start t: any WKURLSchemeTask) {
        guard let u = t.request.url, let base = Bundle.main.resourceURL?.standardizedFileURL else { t.didFailWithError(URLError(.badURL)); return }
        let f = base.appendingPathComponent(u.path).standardizedFileURL, buono = ["mostri", "lib"].contains { f.path.hasPrefix(base.path + "/" + $0 + "/") }, dati = buono ? try? Data(contentsOf: f) : nil
        let r = HTTPURLResponse(url: u, statusCode: dati == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": Self.tipi[f.pathExtension.lowercased()] ?? "application/octet-stream", "Content-Length": "\(dati?.count ?? 0)", "Cache-Control": "no-cache"])!
        t.didReceive(r); t.didReceive(dati ?? Data()); t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: any WKURLSchemeTask) {}
}

/// i colpi che si sentono in mano
@MainActor final class Scosse {
    private var motore: CHHapticEngine?
    init() { guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }; motore = try? CHHapticEngine(); motore?.playsHapticsOnly = true; motore?.isAutoShutdownEnabled = true }
    /// come nel browser: millisecondi accesi, spenti, accesi...
    func suona(_ ms: [Double], forza: Float) {
        guard let m = motore else { return }; var t = 0.0, E: [CHHapticEvent] = []
        for (i, x) in ms.prefix(12).enumerated() { let s = min(max(x, 0), 600) / 1000; if i % 2 == 0 && s > 0 { E.append(CHHapticEvent(eventType: s < 0.03 ? .hapticTransient : .hapticContinuous, parameters: [CHHapticEventParameter(parameterID: .hapticIntensity, value: forza), CHHapticEventParameter(parameterID: .hapticSharpness, value: s < 0.03 ? 0.7 : 0.35)], relativeTime: t, duration: s)) }; t += s }
        guard !E.isEmpty, let p = try? CHHapticPattern(events: E, parameters: []) else { return }; try? m.start(); try? m.makePlayer(with: p).start(atTime: 0)
    }
    func spegni() { motore?.stop(completionHandler: nil) }
}

@MainActor final class Mostri: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    let vista = VistaCamera(frame: UIScreen.main.bounds); private let pagina: WKWebView, scosse = Scosse(), stanza: String
    private let esci: (String?) -> Void; private var pronta = false, chiusa = false, numero = 0, coda: [(id: Int, b: CVPixelBuffer, t: Double)] = [], visto: CVPixelBuffer?, perso = false, daPerso: Double?
    init(_ p: Pianta, esci: @escaping (String?) -> Void) {
        self.esci = esci; stanza = Self.racconta(p); let c = WKWebViewConfiguration(); c.setURLSchemeHandler(FileDelGioco(), forURLScheme: "casa"); c.mediaTypesRequiringUserActionForPlayback = []; c.allowsInlineMediaPlayback = true
        pagina = WKWebView(frame: UIScreen.main.bounds, configuration: c); super.init()
        pagina.configuration.userContentController.add(self, name: "casa"); pagina.navigationDelegate = self; pagina.isOpaque = false; pagina.backgroundColor = UIColor.clear; pagina.scrollView.backgroundColor = UIColor.clear; pagina.scrollView.isScrollEnabled = false; pagina.scrollView.contentInsetAdjustmentBehavior = .never
        vista.addSubview(pagina); pagina.load(URLRequest(url: URL(string: "casa://gioco/mostri/index.html?app")!))
    }
    func chiudi() { guard !chiusa else { return }; chiusa = true; coda = []; visto = nil; pagina.stopLoading(); pagina.configuration.userContentController.removeScriptMessageHandler(forName: "casa"); pagina.loadHTMLString("", baseURL: nil); pagina.removeFromSuperview(); scosse.spegni() }
    private func js(_ s: String) { if pronta && !chiusa { pagina.evaluateJavaScript(s, completionHandler: nil) } }

    // MARK: la stanza
    /// il giro dei muri, un angolo dopo l'altro
    static func angoli(_ p: Pianta) -> [V2] {
        var M = p.muri.filter { $0.finto != true && $0.lungo > 0.05 }; guard !M.isEmpty else { return [] }; let m0 = M.removeFirst(); var A = [m0.a, m0.b]
        while let u = A.last, let i = M.indices.min(by: { min(M[$0].a.dista(u), M[$0].b.dista(u)) < min(M[$1].a.dista(u), M[$1].b.dista(u)) }) { let m = M.remove(at: i), dritto = m.a.dista(u) <= m.b.dista(u), a = dritto ? m.a : m.b, b = dritto ? m.b : m.a; if a.dista(u) > 0.08 { A.append(a) }; A.append(b) }
        if A.count > 2, A[0].dista(A[A.count - 1]) <= 0.08 { A.removeLast() }; return A.count > 2 ? A : []
    }
    static func racconta(_ p: Pianta) -> String {
        func c(_ v: V2) -> [Double] { [Double(v.x), Double(v.y)] }
        let M: [[String: Any]] = p.mobili.map { m in let u = m.assi.0; return ["tipo": m.tipo.rawValue, "x": Double(m.centro.x), "z": Double(m.centro.y), "ux": Double(u.x), "uz": Double(u.y), "w": Double(m.largo), "d": Double(m.fondo), "h": Double(m.alto), "sotto": Double(m.basso)] }
        let o: [String: Any] = ["nome": p.nome, "terra": Double(p.terra), "angoli": angoli(p).map(c), "porte": p.porte.map { c($0.centro) }, "mobili": M]
        return (try? JSONSerialization.data(withJSONObject: o)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
    }

    // MARK: ogni fotogramma
    func quadro(_ f: ARFrame) {
        guard !chiusa else { return }; let t = f.timestamp, b = f.capturedImage; segui(f.camera.trackingState, t); guard pronta else { vista.mostra(b); return }
        // se la pagina si ferma un momento la fotocamera va avanti lo stesso. E mai piu' di tre fotogrammi in mano, o ARKit resta senza
        if let p = coda.first, t - p.t > 0.3 { coda = []; visto = b; vista.mostra(b) }; if coda.count > 2 { return }
        let R = vista.bounds.size; guard R.width > 1, R.height > R.width else { return }; numero += 1; coda.append((numero, b, t))
        let m = f.camera.viewMatrix(for: .portrait).inverse, q = simd_quatf(m).vector, P = f.camera.projectionMatrix(for: .portrait, viewportSize: R, zNear: 0.05, zFar: 50), campo = 2 * atan(1 / P.columns.1.y) * 180 / .pi, luce = f.lightEstimate.map { Float($0.ambientIntensity) / 1000 } ?? 1
        let n = [m.columns.3.x, m.columns.3.y, m.columns.3.z, q.x, q.y, q.z, q.w, campo, max(0.05, luce)]; guard n.allSatisfy({ $0.isFinite }) else { coda.removeLast(); return }
        js("casa.posa([" + n.map { String($0) }.joined(separator: ",") + ",\(numero)])")
    }
    /// girarsi di scatto e' normale: la partita si ferma solo se il telefono si perde davvero
    private func segui(_ s: ARCamera.TrackingState, _ t: Double) { switch s { case .normal, .limited(.excessiveMotion), .limited(.insufficientFeatures): daPerso = nil; smarrito(false); default: let da = daPerso ?? t; daPerso = da; if t - da > 1.2 { smarrito(true) } } }
    func smarrito(_ si: Bool) { if si != perso { perso = si; js("casa.perso(\(si))") } }

    // MARK: la pagina che parla
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard !chiusa, let o = m.body as? [String: Any] else { return }
        if let id = o["visto"] as? Int { guard let i = coda.lastIndex(where: { $0.id <= id }) else { return }; visto = coda[i].b; vista.mostra(coda[i].b); coda.removeFirst(i + 1) }
        else if let n = o["foto"] as? Int { foto(n, id: o["id"] as? Int ?? 0) }
        else if o["pronta"] != nil { pronta = true; js("casa.stanza(\(stanza)); casa.perso(\(perso))") }
        else if o["esci"] != nil { esci(nil) }
        else if let d = o["botta"] as? Double { let k = min(1, d / 25); scosse.suona([90 + 60 * k, 45, 130 + 130 * k], forza: 1) }
        else if let v = o["vibra"] as? [Double] { scosse.suona(v, forza: 0.75) }
    }
    /// la foto del muro vero, tagliata come lo schermo: serve a far crollare proprio quei mattoni
    private func foto(_ n: Int, id: Int) {
        guard let b = coda.first(where: { $0.id == id })?.b ?? visto else { js("casa.foto(\(n), null)"); return }; let R = vista.bounds.size
        DispatchQueue.global(qos: .userInitiated).async {
            var i = CIImage(cvPixelBuffer: b).oriented(.right); let e = i.extent, k = min(e.width / R.width, e.height / R.height), w = R.width * k, h = R.height * k; i = i.cropped(to: CGRect(x: e.midX - w / 2, y: e.midY - h / 2, width: w, height: h)); let s = min(1, 720 / w); i = i.transformed(by: CGAffineTransform(scaleX: s, y: s))
            let d = CGColorSpace(name: CGColorSpace.sRGB).flatMap { CIContext().jpegRepresentation(of: i, colorSpace: $0, options: [:]) }?.base64EncodedString(); DispatchQueue.main.async { self.js("casa.foto(\(n), " + (d.map { "'\($0)'" } ?? "null") + ")") }
        }
    }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: any Error) { if !chiusa { esci("Il gioco dei mostri non si apre: \(e.localizedDescription)") } }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if !chiusa { esci("Il gioco si è chiuso da solo: forse il telefono era troppo pieno. Riprova.") } }
}
