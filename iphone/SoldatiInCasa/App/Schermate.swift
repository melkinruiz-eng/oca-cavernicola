// Le schermate sopra la fotocamera.
import ARKit
import RealityKit
import SwiftUI

struct VistaAR: UIViewRepresentable { let vista: ARView; func makeUIView(context: Context) -> ARView { vista }; func updateUIView(_ v: ARView, context: Context) {} }

struct Tutto: View {
    @StateObject private var g = Gioco()
    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if let m = g.mostri { VistaMostri(vista: m.vista).id(ObjectIdentifier(m)).ignoresSafeArea() } else if let v = g.vistaScansione { VistaScansione(vista: v).ignoresSafeArea() } else if let s = g.scena { VistaAR(vista: s.vista).id(ObjectIdentifier(s)).ignoresSafeArea() }
            switch g.schermo {
            case .menu: Menu0(g: g)
            case .scansione: Scansiona(g: g)
            case .elabora: Cartello("Metto insieme la stanza…") { ProgressView(); Button("Torna al menu") { g.menu() } }
            case .segna: Segna(g: g)
            case .ritrova: Ritrova(g: g)
            case .controlla: Controlla(g: g, nome: g.pianta.nome == "Stanza" ? "" : g.pianta.nome)
            case .gioca: Mirino(g: g)
            case .mostri: EmptyView()
            case .fine(let vinta): Fine(g: g, vinta: vinta)
            }
            if g.carica { ZStack { Color.black.ignoresSafeArea(); Cartello("Preparo i soldati…") { ProgressView() } } }
        }
        .alert("Attenzione", isPresented: Binding(get: { g.errore != nil }, set: { if !$0 { g.errore = nil; g.negata = false } })) { if g.negata { Button("Apri Impostazioni") { g.impostazioni() } }; Button("Va bene") {} } message: { Text(g.errore ?? "") }
    }
}

struct Pulsante: View {
    let testo: String; var pieno = true; let fai: () -> Void
    init(_ t: String, pieno: Bool = true, fai: @escaping () -> Void) { testo = t; self.pieno = pieno; self.fai = fai }
    var body: some View { Button(action: fai) { Text(testo).font(.headline).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.vertical, 15).padding(.horizontal, 10).foregroundStyle(pieno ? Color.black : Color.white).background(pieno ? Color.yellow : Color.white.opacity(0.18)).clipShape(RoundedRectangle(cornerRadius: 14)) } }
}
struct Cartello<C: View>: View {
    let testo: String; let sotto: C
    init(_ t: String, @ViewBuilder sotto: () -> C) { testo = t; self.sotto = sotto() }
    var body: some View { VStack(spacing: 14) { Text(testo).font(.title3).bold().multilineTextAlignment(.center); sotto }.padding(20).frame(maxWidth: 360).background(Color.black.opacity(0.72)).clipShape(RoundedRectangle(cornerRadius: 20)).padding(16) }
}

struct Menu0: View {
    @ObservedObject var g: Gioco; @State private var via: Salvata?; @State private var crediti = false
    var body: some View {
        ScrollView { VStack(spacing: 14) {
            Text(g.quale == .mostri ? "MOSTRI IN CASA" : "SOLDATI IN CASA").font(.system(size: 34, weight: .black)).multilineTextAlignment(.center).padding(.top, 60)
            HStack { Pulsante("Mostri", pieno: g.quale == .mostri) { g.quale = .mostri }; Pulsante("Soldati", pieno: g.quale == .soldati) { g.quale = .soldati } }
            Text(g.quale == .mostri ? "Escono da varchi fissi nei muri di casa tua. E c'è anche la Strega Madre." : "Entrano dalle porte di casa tua e si riparano dietro i tuoi mobili.").foregroundStyle(Color.gray).multilineTextAlignment(.center)
            ForEach(g.stanze) { s in HStack { Pulsante("Gioca in: " + s.pianta.nome) { g.riapri(s) }; Button { via = s } label: { Image(systemName: "trash").padding(14) }.accessibilityLabel("Togli " + s.pianta.nome) } }
            Pulsante(g.scansiona ? "Scansiona una stanza nuova" : "Prepara una stanza nuova", pieno: g.stanze.isEmpty) { g.nuovaStanza() }
            if g.scansiona { Button("Preferisco colorare il pavimento") { g.nuovaStanza(aMano: true) }.font(.subheadline).padding(6) } else { Text("Passi il telefono sul pavimento, dici da dove entrano e giochi.").font(.footnote).foregroundStyle(Color.gray).multilineTextAlignment(.center) }
            Text("Lascia aperte le porte da cui possono entrare. Guarda dove metti i piedi e tieni libero lo spazio intorno a te.").font(.footnote).foregroundStyle(Color.gray).multilineTextAlignment(.center).padding(.top, 8)
            Button("Crediti") { crediti = true }.font(.footnote).padding(.top, 10)
        }.padding(24) }.background(Color.black)
        .alert("Togliere questa stanza?", isPresented: Binding(get: { via != nil }, set: { if !$0 { via = nil } })) { Button("Togli", role: .destructive) { if let v = via { g.butta(v) }; via = nil }; Button("No", role: .cancel) { via = nil } } message: { Text(via?.pianta.nome ?? "") }
        .sheet(isPresented: $crediti) { ScrollView { Text(Self.testo).font(.footnote).padding(24) } }
    }
    static var testo: String { Bundle.main.url(forResource: "crediti", withExtension: "txt").flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? "" }
}
struct Scansiona: View {
    @ObservedObject var g: Gioco
    var body: some View { VStack { HStack { Button("Esci") { g.menu() }.padding(12).background(Color.black.opacity(0.6)).clipShape(Capsule()); Spacer() }; Spacer(); Text("Gira piano per la stanza e inquadra muri, porte e mobili. Quando è tutta disegnata, premi Fatto.").font(.subheadline).multilineTextAlignment(.center).padding(12).background(Color.black.opacity(0.6)).clipShape(RoundedRectangle(cornerRadius: 14)); Pulsante("Fatto") { g.finisciScansione() } }.padding(18) }
}
struct Ritrova: View {
    @ObservedObject var g: Gioco
    var body: some View { VStack { Spacer(); Cartello(g.avviso ?? "Cerco la stanza…") { if g.fermoTroppo { Text("Non la riconosco: forse è cambiata la luce, o qualche mobile.").font(.footnote).multilineTextAlignment(.center); Pulsante("La sistemo io a mano") { g.aMano() }; Pulsante("Scansiono di nuovo", pieno: false) { g.nuovaStanza() } }; Button("Torna al menu") { g.menu() } } } }
}
/// si tiene premuto mentre si segue la base del muro. Un tocco breve vale un punto
struct Tieni: View {
    @ObservedObject var g: Gioco; let testo: String; let pieno: Bool; @GestureState private var premuto = false
    var body: some View {
        Text(g.segue ? g.saltato ? "Torna alla riga verde" : "Segui la base… poi lascia" : testo).font(.headline).multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.vertical, 15).padding(.horizontal, 10).foregroundStyle(pieno || g.segue ? Color.black : Color.white).background(g.segue ? Color.green : pieno ? Color.yellow : Color.white.opacity(0.18)).clipShape(RoundedRectangle(cornerRadius: 14)).contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).updating($premuto) { _, giu, _ in giu = true }).onChange(of: premuto) { _, giu in g.premi(giu) }.accessibilityLabel(testo)
    }
}
struct Segna: View {
    @ObservedObject var g: Gioco
    private var chiusa: Bool { g.stato.scoperti == 0 && g.stato.dubbi == 0 && g.stato.muri >= 3 }
    var spiega: String {
        if !g.pavimentoVisto { return "Inquadra il pavimento libero e muovi piano il telefono: lo cerco io." }; let s = g.stato
        switch s.passo {
        case .pavimento where !g.aColori: return s.storto ? "La riga si incrocia: torna indietro di un pezzo, o ricomincia." : g.segue ? g.saltato ? "Sei andato lontano: torna dove finisce la riga verde." : "Segui piano la base di tutti i muri, anche dietro i mobili, e vai dritto davanti alle porte. Quando torni dove hai cominciato, la stanza si chiude da sola." : "Punta dove un muro tocca terra e premi Comincia. Poi gira intorno a tutta la stanza."
        case .pavimento: return g.sulMuro ? "Qui c'è un muro: oltre non coloro." : g.sulMobile ? "Questo non è pavimento: salto." : "Colora il pavimento, poi fai una riga lungo il bordo: il muro nasce da solo."
        case .muri: return s.scoperti > 0 ? "Manca un muro dove vedi rosso: tieni premuto e segui la sua base." : s.dubbi > 0 ? "I muri arancioni li ho indovinati (\(s.dubbi)). Tieni premuto e segui la base: vanno a posto. Puoi fare anche tutto il giro in una volta." : chiusa ? "Stanza chiusa. È giusta? Premi Confermo. Se un muro è storto, tieni premuto e segui la sua base." : s.muri == 0 ? "Non ho trovato muri. Punta dove un muro tocca terra e premi." : "Muri trovati: \(s.muri). Ne manca uno? Punta dove tocca terra e premi."
        case .porte: return "Da dove entrano? Punta per terra in mezzo a una porta e premi. Segnate: \(s.porte)"
        case .ripari: return s.aMeta ? "Adesso l'altro angolo davanti dello stesso mobile." : "Scegli il mobile, poi punta per terra un angolo davanti. Fatti: \(s.ripari)" }
    }
    var body: some View {
        ZStack {
            Circle().stroke(g.miraVa ? Color.yellow : Color.gray, lineWidth: 2).frame(width: 26, height: 26).allowsHitTesting(false)
            VStack(spacing: 10) {
                Text(g.avviso ?? spiega).font(.subheadline).multilineTextAlignment(.center).padding(12).background(Color.black.opacity(0.65)).clipShape(RoundedRectangle(cornerRadius: 14))
                if g.stato.passo == .muri, let t = g.tavola { HStack { Spacer(); DisegnoVivo(t: t, telefono: g.telefono).frame(width: 150, height: 150).background(Color.black.opacity(0.65)).clipShape(RoundedRectangle(cornerRadius: 14)) }.allowsHitTesting(false) }
                Spacer()
                switch g.stato.passo {
                case .pavimento where !g.aColori:
                    if g.segue { HStack { Pulsante("Torna indietro", pieno: false) { g.indietro() }; Pulsante("Ricomincia", pieno: false) { g.comincia(daQui: false) }; Pulsante("Chiudi", pieno: g.stato.strada > 60) { g.chiudi() } } }
                    else if g.pavimentoVisto { Pulsante("Comincia da qui") { g.comincia(daQui: true) }.opacity(g.miraVa ? 1 : 0.4); Button("Preferisco colorare il pavimento") { g.colori(true) }.font(.footnote) }
                case .pavimento:
                    if g.pavimentoVisto { Text(g.stato.avanti ? "Metri quadri: \(g.stato.metri)   Muri: \(g.stato.muri)" : "Colora ancora un po' di pavimento").bold().padding(10).background(Color.black.opacity(0.65)).clipShape(Capsule()); HStack { Pulsante("Ricomincia", pieno: false) { g.annulla() }; Pulsante("Fatto") { g.avanti() }.opacity(g.stato.avanti ? 1 : 0.4) } }
                case .muri:
                    if chiusa { HStack { Tieni(g: g, testo: "Segui il muro", pieno: false); Pulsante("Togli muro", pieno: false) { g.togliMuro() }; Pulsante("Annulla", pieno: false) { g.annulla() } }; Pulsante("Confermo") { g.avanti() } }
                    else { Tieni(g: g, testo: "Tieni premuto e segui il muro", pieno: true); HStack { Pulsante("Togli muro", pieno: false) { g.togliMuro() }; Pulsante("Annulla", pieno: false) { g.annulla() }; Pulsante("Avanti", pieno: false) { g.avanti() } } }
                case .porte:
                    Pulsante("Entrano da qui", pieno: g.stato.porte == 0) { g.punto() }.opacity(g.miraVa ? 1 : 0.4); Pulsante("Gioca", pieno: g.stato.porte > 0) { g.pronta() }
                    HStack { Pulsante("Annulla", pieno: false) { g.annulla() }; Pulsante("Aggiungi ripari", pieno: false) { g.avanti() } }
                case .ripari:
                    HStack { ForEach([Mobile.Tipo.divano, .letto, .armadio, .altro], id: \.self) { t in Button(t.nome) { g.tipo = t }.padding(.horizontal, 14).padding(.vertical, 9).foregroundStyle(g.tipo == t ? Color.black : Color.white).background(g.tipo == t ? Color.yellow : Color.black.opacity(0.6)).clipShape(Capsule()) } }
                    HStack { Pulsante("Annulla", pieno: false) { g.annulla() }; Pulsante("Segna", pieno: false) { g.punto() }.opacity(g.miraVa ? 1 : 0.4) }; Pulsante("Gioca") { g.pronta() }.opacity(g.stato.avanti ? 1 : 0.4)
                }
                Button("Esci") { g.menu() }.font(.footnote)
            }.padding(16)
        }
    }
}
struct Controlla: View {
    @ObservedObject var g: Gioco; @State var nome: String; @State private var prima = CGSize.zero
    var body: some View {
        ZStack {
            Color.white.opacity(0.001).ignoresSafeArea().gesture(DragGesture(minimumDistance: 4).onChanged { v in g.trascina(v.translation.width - prima.width, v.translation.height - prima.height); prima = v.translation }.onEnded { _ in prima = .zero })
            VStack(spacing: 10) {
                Text(g.avviso ?? "Il disegno combacia con la stanza? Se no, trascinalo con un dito e giralo con i pulsanti.").font(.subheadline).multilineTextAlignment(.center).padding(12).background(Color.black.opacity(0.65)).clipShape(RoundedRectangle(cornerRadius: 14)); Spacer()
                HStack { ForEach([("rotate.left", "Gira a sinistra", 0), ("rotate.right", "Gira a destra", 1), ("arrow.up", "Alza", 2), ("arrow.down", "Abbassa", 3)], id: \.2) { x in Button { switch x.2 { case 0: g.gira(1); case 1: g.gira(-1); case 2: g.alza(0.02); default: g.alza(-0.02) } } label: { Image(systemName: x.0).font(.title3).frame(width: 52, height: 44).background(Color.black.opacity(0.65)).clipShape(RoundedRectangle(cornerRadius: 12)) }.buttonRepeatBehavior(.enabled).accessibilityLabel(x.1) } }
                VStack(spacing: 10) {
                    Disegno(t: Tavola(pianta: g.pianta)).frame(height: 170); Text("Porte: \(g.pianta.porte.count)   Mobili: \(g.pianta.mobili.count)").font(.footnote); if g.pianta.porte.isEmpty { Text("Non vedo porte: entreranno da altri punti della stanza.").font(.footnote).foregroundStyle(Color.yellow).multilineTextAlignment(.center) }
                    TextField("Nome, per esempio Salotto", text: $nome).textFieldStyle(.roundedBorder); Pulsante("Va bene, gioca") { g.gioca(nome: nome) }; Button("Torna al menu") { g.menu() }.font(.footnote)
                }.padding(16).background(Color.black.opacity(0.72)).clipShape(RoundedRectangle(cornerRadius: 20))
            }.padding(14)
        }
    }
}
struct Mirino: View {
    @ObservedObject var g: Gioco; @GestureState private var premuto = false
    private func velo(_ k: Double) -> some View { RadialGradient(colors: [.clear, .red.opacity(0.75)], center: .center, startRadius: 120, endRadius: 460).opacity(k).ignoresSafeArea().allowsHitTesting(false) }
    var body: some View {
        ZStack {
            // con poca vita il bordo resta rosso, e sbiadisce quando riprendi fiato
            velo(g.vita <= 1 ? 0.45 : g.vita == 2 ? 0.2 : 0).animation(.easeOut(duration: 0.5), value: g.vita); velo(g.rosso)
            ZStack { Circle().stroke(g.centro ? Color.red : Color.white.opacity(0.85), lineWidth: 2).frame(width: 34, height: 34); Circle().fill(g.centro ? Color.red : Color.white).frame(width: 4, height: 4) }.allowsHitTesting(false)
            if let f = g.freccia { Image(systemName: "chevron.up").font(.system(size: 34, weight: .black)).foregroundStyle(Color.red).offset(y: -115).rotationEffect(.degrees(f)).allowsHitTesting(false) }
            VStack {
                HStack { HStack(spacing: 3) { ForEach(0..<Int(Partita.VITA), id: \.self) { i in Image(systemName: i < g.vita ? "heart.fill" : "heart").foregroundStyle(Color.red) } }.animation(.easeOut(duration: 0.3), value: g.vita).accessibilityElement(children: .ignore).accessibilityLabel("Vita \(g.vita) su \(Int(Partita.VITA))"); Spacer(); Text("Soldati \(g.restanti)").bold(); Button { g.menu() } label: { Image(systemName: "xmark").padding(10) }.accessibilityLabel("Esci") }.padding(12).background(Color.black.opacity(0.45)).clipShape(Capsule())
                if let a = g.avviso { Text(a).bold().padding(10).background(Color.black.opacity(0.65)).clipShape(Capsule()) }; Spacer()
                HStack(alignment: .bottom) {
                    Button { g.ricaricaOra() } label: { VStack { Text(g.ricarica ? "…" : "\(g.colpi)").font(.title).bold(); Text("Ricarica").font(.caption) }.frame(width: 84, height: 84).background(Color.black.opacity(0.5)).clipShape(Circle()) }.foregroundStyle(g.colpi < 8 ? Color.yellow : Color.white); Spacer()
                    Image(systemName: "scope").font(.system(size: 46)).frame(width: 118, height: 118).background(Color.red.opacity(0.75)).clipShape(Circle()).gesture(DragGesture(minimumDistance: 0).updating($premuto) { _, giu, _ in giu = true }).onChange(of: premuto) { _, giu in g.grilletto = giu }.accessibilityLabel("Spara")
                }
            }.padding(18)
        }.onDisappear { g.grilletto = false }
    }
}
struct Fine: View {
    @ObservedObject var g: Gioco; let vinta: Bool
    var body: some View { Cartello(vinta ? "Casa libera!" : "Ti hanno preso") { Text(vinta ? "Li hai fermati tutti." : "Ne restavano \(g.restanti). Quando un soldato punta, spostati: ti manca.").multilineTextAlignment(.center); Pulsante("Gioca ancora") { g.comincia() }; Button("Torna al menu") { g.menu() } } }
}
