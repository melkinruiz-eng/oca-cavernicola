# Soldati in casa, app per iPhone

Prima versione di prova: scansiona la stanza, i soldati entrano dalle porte vere, si riparano dietro i mobili e tu spari.

## Come metterla sull'iPhone

Servono un Mac con Xcode 16 o più nuovo e un iPhone con iOS 17 o più nuovo.
La scansione automatica funziona solo sugli iPhone Pro (dal 12 Pro in poi). Sugli altri si gira intorno alla stanza seguendo con il telefono la base dei muri.

1. Sul Mac scarica il ramo `claude/funny-franklin-9dd67u` di questo progetto e apri `iphone/SoldatiInCasa.xcodeproj`.
2. In Xcode: Settings, Accounts, aggiungi il tuo Apple ID da sviluppatore.
3. Clicca su SoldatiInCasa in alto a sinistra, poi Signing & Capabilities. In Team scegli il tuo nome. In Bundle Identifier cambia `it.esempio.soldatiincasa` con uno tuo.
4. Collega l'iPhone col cavo e sbloccalo. Se lo chiede, tocca "Autorizza". Sull'iPhone attiva Impostazioni, Privacy e sicurezza, Modalità sviluppatore.
5. In alto in Xcode scegli il tuo iPhone e premi il triangolo ▶.

Il simulatore non basta: l'app usa la fotocamera.

## I due giochi

Nel menu si sceglie Mostri o Soldati: la stanza segnata vale per tutti e due. I mostri sono lo stesso gioco della cartella `mostri/` (con `lib/`), copiato dentro l'app dal progetto Xcode: chi cambia il gioco del browser cambia anche questo. Il ponte è `mostri/js/casa.js` da una parte e `App/Mostri.swift` dall'altra.

## Per giocare

- Apri le porte da cui possono entrare e accendi la luce.
- Senza sensore: "Prepara una stanza nuova", punta dove un muro tocca terra e premi "Comincia da qui". Segui piano la base di tutti i muri (anche dietro i mobili, e dritto davanti alle porte). Quando torni al punto di partenza la stanza si chiude da sola e quello che sta dentro diventa pavimento. Se un muro è storto tieni premuto e segui la sua base, poi premi "Confermo", segna da dove entrano e premi "Gioca". Chi preferisce può ancora colorare il pavimento.
- I muri si alzano a grandezza vera, trasparenti, sopra quelli della stanza. Girati e confrontali. In alto a destra c'è la pianta: la punta gialla sei tu. Verde = confermato da te, arancione = indovinato, rosso = manca.
- Muro rosso o arancione: tieni premuto e segui la sua base. Muro sbagliato: guardalo e premi "Togli muro". "Annulla" torna indietro di una mossa.
- Quando leggi "Stanza chiusa" premi "Confermo", segna da dove entrano e premi "Gioca".
- Con il sensore (iPhone Pro): "Scansiona una stanza nuova", gira piano, inquadra muri, porte e mobili, poi "Fatto".
- Controlla che le righe combacino con la stanza, dai un nome e gioca.
- Se ti colpiscono, resta qualche secondo al riparo: i cuori tornano. Con pochi cuori il bordo dello schermo resta rosso.
- Se arriva una telefonata la partita aspetta: poi inquadra di nuovo la stanza e riparte.
- La volta dopo scegli la stanza dal menu e inquadra il punto da cui avevi cominciato.

## Per Claude sul Mac

Da qui non si poteva usare Xcode. Stato delle verifiche:

- Provato con il compilatore Swift su Linux: tutta la cartella `Nucleo` (soldato, stanza, percorsi, partita, pavimento colorato). Non usa librerie Apple.
- La cartella `App` è passata solo per un controllo dei tipi con dichiarazioni Apple finte: vanno ancora provati compilazione vera, scansione, grafica, suoni e vibrazione.
- `soldato.usdz` e `mitra.usdz` sono validi per USD e si aprono in Blender. Da controllare in RealityKit: che `jointNames` del soldato non sia vuoto (in quel caso l'app mostra "ossa del soldato").

Compilare senza firma, per vedere subito gli errori:

    xcodebuild -project iphone/SoldatiInCasa.xcodeproj -scheme SoldatiInCasa -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build

Si lavora solo sul ramo di prova: `main` non si tocca senza il sì del proprietario.
