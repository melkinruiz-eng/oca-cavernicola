// I suoni arrivano dal punto giusto della stanza: con le cuffie senti da dove entra il soldato.
import AVFoundation

@MainActor final class Suoni {
    private let motore = AVAudioEngine(), spazio = AVAudioEnvironmentNode(); private var voci: [AVAudioPlayerNode] = [], miei: [AVAudioPlayerNode] = [], buf: [String: AVAudioPCMBuffer] = [:], n = 0, m = 0
    static let NOMI = ["sparo", "mio", "passo", "stoffa", "corpo", "elmo", "cade", "tonfo", "ferro", "radio", "fischio", "vuoto"]
    init() {
        for x in Self.NOMI { guard let u = Bundle.main.url(forResource: x, withExtension: "wav"), let f = try? AVAudioFile(forReading: u), let b = AVAudioPCMBuffer(pcmFormat: f.processingFormat, frameCapacity: AVAudioFrameCount(f.length)) else { continue }; do { try f.read(into: b); buf[x] = b } catch { continue } }
        guard let mono = buf["sparo"]?.format else { return }
        motore.attach(spazio); motore.connect(spazio, to: motore.mainMixerNode, format: nil); spazio.distanceAttenuationParameters.referenceDistance = 1.5
        for i in 0..<16 { let v = AVAudioPlayerNode(); motore.attach(v); if i < 12 { motore.connect(v, to: spazio, format: mono); v.renderingAlgorithm = .HRTFHQ; voci.append(v) } else { motore.connect(v, to: motore.mainMixerNode, format: mono); miei.append(v) } }
    }
    func accendi() { try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers]); try? AVAudioSession.sharedInstance().setActive(true); parte() }
    private func parte() { if !motore.isRunning && !voci.isEmpty { motore.prepare(); try? motore.start() } }
    func ferma() { for v in voci + miei { v.stop() }; motore.pause() }
    func orecchio(_ p: V3, avanti a: V3, alto u: V3) { spazio.listenerPosition = AVAudio3DPoint(x: p.x, y: p.y, z: p.z); spazio.listenerVectorOrientation = AVAudio3DVectorOrientation(forward: AVAudio3DVector(x: a.x, y: a.y, z: a.z), up: AVAudio3DVector(x: u.x, y: u.y, z: u.z)) }
    /// senza punto: il suono e' di chi gioca
    func suona(_ nome: String, _ p: V3? = nil, forza: Float = 1) {
        parte(); guard motore.isRunning, let b = buf[nome] else { return }; let v: AVAudioPlayerNode
        if let p { v = voci[n % voci.count]; n += 1; v.position = AVAudio3DPoint(x: p.x, y: p.y, z: p.z) } else { v = miei[m % miei.count]; m += 1 }
        v.volume = forza; v.scheduleBuffer(b, at: nil, options: .interrupts, completionHandler: nil); v.play()
    }
}
