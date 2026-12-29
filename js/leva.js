// Comandi per i minigiochi in cui ci si muove: una levetta sotto il dito (8 direzioni) oppure due frecce, piu' un tasto tondo.
// Direzioni della levetta: 0 fermo, 1 destra, 3 lontano (su), 5 sinistra, 7 vicino (giu'), i numeri pari sono le diagonali.
import { PERSONE } from './regole.js';
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), R2 = Math.SQRT1_2, VERSI = [[0, 0], [1, 0], [R2, R2], [0, 1], [-R2, R2], [-1, 0], [-R2, -R2], [0, -1], [R2, -R2]];
export const verso8 = v => VERSI[v] || VERSI[0]; // [verso destra, verso lontano]
const FRECCIA = d => `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${d < 0 ? 'M42 10 16 32l26 22z' : 'M22 10l26 22-26 22z'}" fill="currentColor"/></svg>`;
const TASTI = [['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'], ['KeyJ', 'KeyL', 'KeyI', 'KeyK', 'KeyU']];

export function creaLeva({ mio, insieme, chiedi, premi }) {
  const el = document.createElement('div'); el.id = 'leve'; el.hidden = true; document.querySelector('#mani').after(el); let locali = [], premuti = new Map(), avanti = 0;
  const manda = (p, v) => { const m = p.m; if (!m || m.vq === v) return; m.vq = v; if (insieme().ospite) insieme().gira(v); chiedi('v', p.ci, v); };
  const tieni = (b, giu, su, muovi) => { b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* facoltativo */ } b.classList.add('giu'); giu(e); }; if (muovi) b.onpointermove = e => { if (b.classList.contains('giu')) muovi(e); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { if (!b.classList.contains('giu')) return; b.classList.remove('giu'); su && su(); }; b.oncontextmenu = e => e.preventDefault(); };
  // tipo: 8 levetta, 2 frecce. tasto: scritta del tasto tondo ('' = nessun tasto)
  const comandi = (tipo, tasto) => ({ guida: true, leva: tipo, tasto: tasto || 'Pronto', tondo: tasto, tieni: 0,
    sterza(p, v) { if (p.m && !p.m.morto) p.m.v = v; },
    comandi(L, pronto) { locali = L; premuti.clear(); el.replaceChildren(); el.hidden = pronto || !L.length; el.dataset.n = L.length; return L.map(p => { const c = document.createElement('section'); c.style.setProperty('--c', PERSONE[p.ci].c); if (L.length > 1) { const n = document.createElement('small'); n.textContent = PERSONE[p.ci].n; c.append(n); }
      if (tipo === 8) { const b = document.createElement('div'), k = document.createElement('i'); b.className = 'leva'; b.setAttribute('role', 'application'); b.setAttribute('aria-label', 'Muovi ' + PERSONE[p.ci].n); b.append(k); let r = null; const leggi = e => { const x = e.clientX - r.left - r.width / 2, y = r.top + r.height / 2 - e.clientY, d = Math.hypot(x, y), m = r.width * .36, f = Math.min(1, m / (d || 1)); k.style.transform = `translate(${x * f}px,${-y * f}px)`; manda(p, d < r.width * .12 ? 0 : (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8 + 1); }; tieni(b, e => { r = b.getBoundingClientRect(); leggi(e); }, () => { k.style.transform = ''; manda(p, 0); }, leggi); c.append(b); }
      else { const g = document.createElement('div'); g.className = 'lati'; for (const d of [-1, 1]) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', d < 0 ? 'Sinistra' : 'Destra'); b.innerHTML = FRECCIA(d); tieni(b, () => manda(p, d), () => { if (p.m && p.m.vq === d) manda(p, 0); }); g.append(b); } c.append(g); }
      if (tasto) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tondo'; b.textContent = tasto; tieni(b, () => premi(p)); c.append(b); } el.append(c); return [p, c]; }); },
    giuTasto(e, si) { for (let i = 0; i < locali.length; i++) { let k = TASTI[i] ? TASTI[i].indexOf(e.code) : -1; if (locali.length === 1 && k < 0) k = TASTI[1].indexOf(e.code); if (k < 0) continue; e.preventDefault(); const p = locali[i]; if (k === 4) { if (si && !e.repeat && tasto) premi(p); return true; } let s = premuti.get(p); if (!s) premuti.set(p, s = new Set()); s[si ? 'add' : 'delete'](k); const x = s.has(1) - s.has(0), y = s.has(2) - s.has(3); manda(p, tipo === 2 ? x : x || y ? (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8 + 1 : 0); return true; } return false; } });
  // Chi gioca da un altro telefono riceve la partita con un po' di ritardo: per lui si calcola dove sara' il suo cavernicolo con i comandi gia' dati.
  // copia: stato di partenza (oggetto nuovo). avanza(stato, v, dt): un passo, SENZA fortuna e SENZA toccare la partita. Ritorna lo stato previsto, o null se non serve.
  const anticipa = (p, copia, avanza, dt) => { const I = insieme(); if (!p || !p.m || p.m.morto || !I.attivo || !I.ospite || !mio(p)) { return null; } const F = I.futuri(p.ci, Math.round((p.rit || .2) * 60)); avanti += (lim(I.anticipo() / 60, .03, 1.6) - avanti) * Math.min(1, dt * 1.5); const n = Math.round(avanti * 60); let v = p.m.v || 0, j = 0; for (let i = 1; i <= n; i++) { while (j < F.length && F[j][0] <= I.passo + i) v = F[j++][1]; avanza(copia, v, 1 / 60); } return copia; };
  const chiudi = () => { el.hidden = true; el.replaceChildren(); locali = []; premuti.clear(); };
  return { comandi, anticipa, chiudi };
}
