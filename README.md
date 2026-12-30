# L'oca cavernicola

Gioco dell'oca in 3D su un'isola preistorica, da 2 a 4 giocatori, con diciotto minigiochi. I personaggi sono cinque: Grog, Bruto, Fiamma, Sasso e Ciuffo, la scimmia dispettosa.

Si gioca nel browser, senza installare niente. Chi invita mostra un codice QR, gli altri lo inquadrano e giocano la stessa partita dal loro telefono. I telefoni si collegano direttamente tra loro (WebRTC). Il servizio pubblico PeerJS serve a presentarli all'inizio e, quando il collegamento diretto non riesce, a fare da ponte.

Librerie: three.js, PeerJS e QRCode.js, tutte con licenza MIT. Voci CC0: elenco in `voci/crediti.txt`.

## Mostri in casa

Nella cartella `mostri/` c'è un secondo gioco, separato: uno sparatutto in realtà aumentata. La telecamera mostra la casa, il giroscopio dice dove punta il telefono e i mostri escono da porte, muri, pavimento e soffitto. Serve un indirizzo https. I nemici sono schede in `mostri/js/mostri.js` (`TIPI`). Modelli CC0: elenco in `mostri/crediti.txt`. Aggiungendo `?prova` all'indirizzo si apre l'accesso per le prove.
