#!/bin/sh
# Prepara in una cartella nuova il gioco da solo, con le librerie dentro: serve per provarlo come pagina privata, senza pubblicarlo sul sito.
# uso: sh mostri/pagina.sh /percorso/cartella-nuova
set -e; q=$(cd "$(dirname "$0")" && pwd); d=$1; [ -n "$d" ] && [ ! -e "$d" ]; mkdir -p "$d/lib/three/build" "$d/lib/three/examples/jsm/loaders" "$d/lib/three/examples/jsm/utils"
cp -r "$q/js" "$q/mod" "$q/crediti.txt" "$d/"; sed 's#\.\./lib/#./lib/#' "$q/index.html" > "$d/index.html"; sed -i 's#\.\./\.\./lib/#../lib/#' "$d"/js/*.js
cp "$q/../lib/peerjs.min.js" "$q/../lib/qrcode.min.js" "$d/lib/"; t=$q/../lib/three; cp "$t"/build/*.js "$d/lib/three/build/"; cp "$t/LICENSE" "$d/lib/three/LICENSE.txt"; cp "$t/examples/jsm/loaders/GLTFLoader.js" "$d/lib/three/examples/jsm/loaders/"; cp "$t/examples/jsm/utils/SkeletonUtils.js" "$t/examples/jsm/utils/BufferGeometryUtils.js" "$d/lib/three/examples/jsm/utils/"
