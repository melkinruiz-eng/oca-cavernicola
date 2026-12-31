// Le stanze salvate nel telefono: la pianta e la "memoria visiva" che serve a ritrovarla.
import ARKit

struct Salvata: Identifiable, Codable { var id = UUID(); var pianta: Pianta }

enum Archivio {
    private static var casa: URL { let u = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("stanze", isDirectory: true); try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true); return u }
    private static func file(_ id: UUID, _ x: String) -> URL { casa.appendingPathComponent(id.uuidString + "." + x) }
    static func tutte() -> [Salvata] {
        let f = (try? FileManager.default.contentsOfDirectory(at: casa, includingPropertiesForKeys: nil)) ?? []
        return f.filter { $0.pathExtension == "json" }.compactMap { try? JSONDecoder().decode(Salvata.self, from: Data(contentsOf: $0)) }.sorted { $0.pianta.nome < $1.pianta.nome }
    }
    static func salva(_ s: Salvata) throws { try JSONEncoder().encode(s).write(to: file(s.id, "json"), options: .atomic) }
    static func salva(_ m: ARWorldMap, _ id: UUID) throws { try NSKeyedArchiver.archivedData(withRootObject: m, requiringSecureCoding: true).write(to: file(id, "mappa"), options: .atomic) }
    static func mappa(_ id: UUID) -> ARWorldMap? { guard let d = try? Data(contentsOf: file(id, "mappa")) else { return nil }; return try? NSKeyedUnarchiver.unarchivedObject(ofClass: ARWorldMap.self, from: d) }
    static func butta(_ id: UUID) { for x in ["json", "mappa"] { try? FileManager.default.removeItem(at: file(id, x)) } }
}
