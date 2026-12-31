// La scansione automatica della stanza (RoomPlan) e la sua traduzione nella pianta del gioco.
import ARKit
import RoomPlan
import SwiftUI

/// riceve il risultato finale della scansione
@objc(AscoltoScansione) final class AscoltoScansione: NSObject, RoomCaptureViewDelegate {
    nonisolated(unsafe) var finito: ((CapturedRoom?, Error?) -> Void)?
    nonisolated override init() { super.init() }
    nonisolated required init?(coder: NSCoder) { super.init() }
    nonisolated func encode(with coder: NSCoder) {}
    nonisolated func captureView(shouldPresent roomDataForProcessing: CapturedRoomData, error: Error?) -> Bool { true }
    nonisolated func captureView(didPresent processedResult: CapturedRoom, error: Error?) { let f = finito; DispatchQueue.main.async { f?(processedResult, error) } }
}

struct VistaScansione: UIViewRepresentable {
    let vista: RoomCaptureView
    func makeUIView(context: Context) -> RoomCaptureView { vista }
    func updateUIView(_ v: RoomCaptureView, context: Context) {}
}

extension Pianta {
    /// le superfici di RoomPlan hanno la larghezza lungo x e l'altezza lungo y; gli oggetti anche la profondita' lungo z
    init(_ r: CapturedRoom) {
        self.init()
        let base = r.walls.map { $0.transform.columns.3.y - $0.dimensions.y / 2 }.sorted(), pav = r.floors.first?.transform.columns.3.y
        terra = pav ?? (base.isEmpty ? 0 : base[base.count / 2])
        func capi(_ s: CapturedRoom.Surface) -> (V2, V2) { let c = s.transform.columns.3, x = s.transform.columns.0, m = s.dimensions.x / 2; return (V2(c.x - x.x * m, c.z - x.z * m), V2(c.x + x.x * m, c.z + x.z * m)) }
        muri = r.walls.map { let (a, b) = capi($0); return Muro(a: a, b: b, alto: $0.transform.columns.3.y + $0.dimensions.y / 2 - terra) }
        func passa(_ s: CapturedRoom.Surface, _ t: Passaggio.Tipo) -> Passaggio {
            let (a, b) = capi(s), y = s.transform.columns.3.y - terra, h = s.dimensions.y / 2; var ap = t == .apertura; if case .door(let isOpen) = s.category { ap = isOpen }
            return Passaggio(tipo: t, a: a, b: b, basso: max(0, y - h), alto: y + h, aperta: ap)
        }
        passaggi = r.doors.map { passa($0, .porta) } + r.openings.map { passa($0, .apertura) } + r.windows.map { passa($0, .finestra) }
        mobili = r.objects.map { o in
            let c = o.transform.columns.3, x = o.transform.columns.0, d = o.dimensions, alto = c.y + d.y / 2 - terra, basso = max(0, c.y - d.y / 2 - terra), t: Mobile.Tipo
            switch o.category { case .sofa: t = .divano; case .bed: t = .letto; case .table: t = .tavolo; case .chair: t = .sedia; case .storage, .refrigerator, .fireplace: t = alto > 1.35 ? .armadio : .altro; default: t = .altro }
            return Mobile(tipo: t, centro: V2(c.x, c.z), giro: atan2(-x.z, x.x), largo: d.x, fondo: d.z, alto: alto, basso: t == .tavolo ? max(basso, alto - 0.12) : basso < 0.15 ? 0 : basso)
        }
    }
}
