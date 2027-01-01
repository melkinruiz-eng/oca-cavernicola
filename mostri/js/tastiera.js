// Su un telefono la tastiera di sistema puo' lasciare la pagina tagliata a meta' quando si chiude mentre parte la telecamera.
// Per il codice e il nome c'e' quindi una tastierina nostra: quella del telefono non si apre mai. Col mouse resta la tastiera vera.
import { suona } from './suoni.js';
const el = (che, cl, t = '') => { const e = document.createElement(che); if (cl) e.className = cl; e.textContent = t; return e; };
let box = null, campo = null, K = null;
// K = { titolo, tasti, fatto: scritta del tasto finale, ok(campo) }
export function aggancia(c, k) {
  if (!matchMedia('(pointer:coarse)').matches) return; c.readOnly = true; c.inputMode = 'none'; const su = e => { e.preventDefault(); c.blur(); apri(c, k); }; c.addEventListener('click', su); c.addEventListener('focus', () => c.blur());
}
export function chiudi() { if (!box || box.hidden) return; box.hidden = true; const c = campo; campo = null; c?.dispatchEvent(new Event('change')); }
function apri(c, k) {
  if (!box) { box = el('div'); box.id = 'tastiera'; box.setAttribute('role', 'dialog'); document.body.append(box); } campo = c; K = k; box.hidden = false; box.setAttribute('aria-label', k.titolo);
  const testo = el('output'), lettere = el('div', 'lettere'), giu = el('div', 'giu'), tasto = (t, f, cl = 'due') => { const b = el('button', cl, t); b.type = 'button'; b.onclick = () => { suona('tasto'); f(); }; return b; };
  const mostra = () => { testo.textContent = c.value || k.titolo; testo.classList.toggle('vuoto', !c.value); c.dispatchEvent(new Event('input')); }, metti = l => { if (c.value.length < k.lungo) c.value += k.piccole && c.value && !/[ ]$/.test(c.value) ? l.toLowerCase() : l; mostra(); };
  for (const l of k.tasti) lettere.append(tasto(l, () => metti(l))); const canc = tasto('⌫', () => { c.value = c.value.slice(0, -1); mostra(); }); canc.ariaLabel = 'Cancella';
  giu.append(canc); if (k.piccole) giu.append(tasto('Spazio', () => c.value && metti(' '))); giu.append(tasto(k.fatto, () => { chiudi(); k.ok?.(); }, '')); box.replaceChildren(testo, lettere, giu); mostra();
}
addEventListener('pointerdown', e => { if (campo && !box.contains(e.target) && e.target !== campo) chiudi(); }, true);
