// Vibrazione. Android la offre ai siti; Safari su iPhone no: li' si prova con l'interruttore di sistema, che quando scatta da' un colpetto (iOS 17.4 e seguenti, non garantito),
// e nei colpi ricevuti si aggiunge un ronzio basso dall'altoparlante, che si sente nella mano.
import { suona } from './suoni.js';
import { app, dillo } from './casa.js';
const vera = typeof navigator.vibrate === 'function', iphone = !vera && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0; let leva = null, fino = 0, orologio = 0;
function scatta() { if (!leva) { leva = document.createElement('label'); leva.ariaHidden = 'true'; leva.style.display = 'none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); leva.append(i); leva.addEventListener('click', e => e.stopPropagation()); document.head.append(leva); } leva.click(); }
export const conLeva = iphone;
export function vibra(schema) { if (app) { dillo({ vibra: [].concat(schema) }); return; } if (vera) { navigator.vibrate(schema); return; } if (iphone) scatta(); }
// quando un mostro ti fa male: piu' e' forte il morso, piu' dura
export function botta(danno) {
  if (app) { dillo({ botta: danno }); return; }
  const k = Math.min(1, danno / 25), a = Math.round(90 + 60 * k), b = Math.round(130 + 130 * k); if (vera) { navigator.vibrate([a, 45, b]); return; } if (!iphone) return;
  suona('ronzio', a / 1000, b / 1000); fino = performance.now() + a + 45 + b; scatta(); clearInterval(orologio); orologio = setInterval(() => { if (performance.now() > fino) clearInterval(orologio); else scatta(); }, 45);
}
