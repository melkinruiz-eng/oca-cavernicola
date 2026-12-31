# Soldati in casa, app per iPhone

Prima versione di prova: scansiona la stanza, i soldati entrano dalle porte vere, si riparano dietro i mobili e tu spari.

## Come metterla sull'iPhone

Servono un Mac con Xcode 16 o più nuovo e un iPhone con iOS 17 o più nuovo.
La scansione automatica funziona solo sugli iPhone Pro (dal 12 Pro in poi). Sugli altri si passa il telefono sul pavimento libero, che si colora: lì i soldati possono camminare.

1. Sul Mac scarica il ramo `claude/funny-franklin-9dd67u` di questo progetto e apri `iphone/SoldatiInCasa.xcodeproj`.
2. In Xcode: Settings, Accounts, aggiungi il tuo Apple ID da sviluppatore.
3. Clicca su SoldatiInCasa in alto a sinistra, poi Signing & Capabilities. In Team scegli il tuo nome. In Bundle Identifier cambia `it.esempio.soldatiincasa` con uno tuo.
4. Collega l'iPhone col cavo e sbloccalo. Se lo chiede, tocca "Autorizza". Sull'iPhone attiva Impostazioni, Privacy e sicurezza, Modalità sviluppatore.
5. In alto in Xcode scegli il tuo iPhone e premi il triangolo ▶.

Il simulatore non basta: l'app usa la fotocamera.

## Per giocare

- Apri le porte da cui possono entrare e accendi la luce.
- Senza sensore: "Prepara una stanza nuova", colora il pavimento libero, poi segui con il telefono la linea dove ogni muro tocca terra: il muro nasce da solo e si illumina. Premi "Fatto", controlla i muri ("Togli muro" se uno è sbagliato, un punto se ne manca uno), segna da dove entrano e premi "Gioca".
- Con il sensore (iPhone Pro): "Scansiona una stanza nuova", gira piano, inquadra muri, porte e mobili, poi "Fatto".
- Controlla che le righe combacino con la stanza, dai un nome e gioca.
- La volta dopo scegli la stanza dal menu e inquadra il punto da cui avevi cominciato.

## Per Claude sul Mac

Da qui non si poteva usare Xcode. Stato delle verifiche:

- Provato con il compilatore Swift su Linux: tutta la cartella `Nucleo` (soldato, stanza, percorsi, partita, pavimento colorato). Non usa librerie Apple.
- La cartella `App` è passata solo per un controllo dei tipi con dichiarazioni Apple finte: vanno ancora provati compilazione vera, scansione, grafica, suoni e vibrazione.
- `soldato.usdz` e `mitra.usdz` sono validi per USD e si aprono in Blender. Da controllare in RealityKit: che `jointNames` del soldato non sia vuoto (in quel caso l'app mostra "ossa del soldato").

Compilare senza firma, per vedere subito gli errori:

    xcodebuild -project iphone/SoldatiInCasa.xcodeproj -scheme SoldatiInCasa -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build

Si lavora solo sul ramo di prova: `main` non si tocca senza il sì del proprietario.
