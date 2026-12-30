// Le tre lingue del gioco. Il gioco scrive sempre in italiano; qui ogni scritta viene cambiata un attimo prima di apparire.
// Cosi' ogni telefono puo' avere la sua lingua nella stessa partita, e si puo' cambiare al volo.
import { FRASI } from './frasi.js';
export const LINGUE = [['it', 'Italiano'], ['es', 'Español'], ['en', 'English']];
const K = 'ocaLingua', NOMI = 'Grog|Bruto|Fiamma|Sasso|Ciuffo', prova = !!window.__prova, sigla = l => LINGUE.some(x => x[0] === l) ? l : null;
const prima = () => { try { const v = sigla(localStorage.getItem(K)); if (v) return v; } catch (e) { /* facoltativo */ } if (prova) return sigla(window.__lingua) || 'it'; for (const l of navigator.languages || [navigator.language || '']) { const v = sigla(String(l).slice(0, 2).toLowerCase()); if (v) return v; } return 'en'; };
let L = prima();
const fisse = new Map(), modelli = []; for (const f of FRASI) { fisse.set(f[0], f); if (f[0].includes('{}')) { const pezzi = f[0].split('{}'); modelli.push({ f, re: new RegExp('^' + pezzi.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$'), n: pezzi.join('').length }); } } modelli.sort((a, b) => b.n - a.n); // prima i modelli piu' precisi
const ELENCO = new RegExp(`^(?:${NOMI})(?:, (?:${NOMI}))*(?: e (?:${NOMI}))?$`), SOLO = new RegExp(`^(?:${NOMI})[!:]?$`); let memoria = new Map(); export const mancanti = new Set();
const riempi = (t, a) => { let i = 0; return t.replace(/\{(\d?)\}/g, (_, k) => a[k === '' ? i++ : +k]); };
const cerca = s => { const j = L === 'es' ? 1 : 2, f = fisse.get(s); if (f) return f[j]; if (SOLO.test(s)) return s; if (ELENCO.test(s)) return s.replace(' e ', L === 'es' ? ' y ' : ' and '); let m;
  if ((m = /^(\d+)°$/.exec(s))) return L === 'es' ? s : m[1] + (['', 'st', 'nd', 'rd'][m[1]] || 'th');
  if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
  for (const q of modelli) if ((m = q.re.exec(s))) return riempi(q.f[j], m.slice(1).map(tr));
  if ((m = /^Uova: (.+)$/.exec(s))) return (L === 'es' ? 'Huevos: ' : 'Eggs: ') + m[1].split(', ').map(tr).join(', ');
  if ((m = /^(.+)!$/.exec(s)) && fisse.has(m[1])) return (L === 'es' ? '¡' : '') + fisse.get(m[1])[j] + '!';
  if ((m = /^(.+?): (.+)$/.exec(s))) { const b = fisse.get(m[2]) || fisse.get(m[2][0].toUpperCase() + m[2].slice(1)), a = fisse.get(m[1]); if (a && b) return a[j] + ': ' + (b[0] === m[2] ? b[j] : b[j][0].toLowerCase() + b[j].slice(1)); }
  if (prova) mancanti.add(s); return s; };
// traduce una scritta tenendo gli spazi ai lati
export const tr = t => { if (L === 'it' || typeof t !== 'string' || !/[a-zà-ù°]/i.test(t)) return t; let r = memoria.get(t); if (r === undefined) { const s = t.trim(), i = t.indexOf(s); r = t.slice(0, i) + cerca(s) + t.slice(i + s.length); if (memoria.size > 3000) memoria = new Map(); memoria.set(t, r); } return r; };
export const lingua = () => L;

/* ---------- le scritte della pagina ---------- */
const testi = new WeakMap(), voci = new WeakMap(), FERMI = 'script,style,.lingue,#codice,#qr', ATTR = ['aria-label', 'alt'];
const nodo = n => { const p = n.parentElement; if (!p || p.closest(FERMI)) return; const v = testi.get(n), s = v && v[1] === n.data ? v[0] : n.data, r = tr(s); if (r !== s || v) testi.set(n, [s, r]); if (n.data !== r) n.data = r; };
const segno = (e, a) => { const x = e.getAttribute(a); if (!x || e.closest(FERMI)) return; let q = voci.get(e); const v = q && q[a], s = v && v[1] === x ? v[0] : x, r = tr(s); if (r !== s || v) { if (!q) voci.set(e, q = {}); q[a] = [s, r]; } if (x !== r) e.setAttribute(a, r); };
const tutto = r => { if (r.nodeType === 3) return nodo(r); if (r.nodeType !== 1) return; for (const a of ATTR) { if (r.hasAttribute(a)) segno(r, a); for (const e of r.querySelectorAll(`[${a}]`)) segno(e, a); } const w = document.createTreeWalker(r, 4); while (w.nextNode()) nodo(w.currentNode); };
const occhio = new MutationObserver(M => { if (L === 'it') return; for (const m of M) { if (m.type === 'childList') m.addedNodes.forEach(tutto); else if (m.type === 'characterData') nodo(m.target); else segno(m.target, m.attributeName); } occhio.takeRecords(); });
occhio.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
const segna = () => { document.documentElement.lang = L; document.querySelectorAll('.lingue button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === L)); };
export const cambia = l => { if (!sigla(l) || l === L) return; L = l; memoria = new Map(); try { localStorage.setItem(K, l); } catch (e) { /* facoltativo */ } tutto(document.body); occhio.takeRecords(); segna(); dispatchEvent(new Event('lingua')); };
// i tre pulsanti per scegliere
export const scelta = () => { const d = document.createElement('div'); d.className = 'lingue'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Lingua, idioma, language'); for (const [l, n] of LINGUE) { const b = document.createElement('button'); b.type = 'button'; b.lang = l; b.dataset.l = l; b.textContent = n; b.setAttribute('aria-pressed', l === L); b.onclick = () => cambia(l); d.append(b); } return d; };
// scritte disegnate nella scena 3D: si ridisegnano quando cambia la lingua
export const alCambio = f => { f(); addEventListener('lingua', f); };
document.querySelectorAll('[data-lingue]').forEach(e => e.replaceWith(scelta())); segna(); if (L !== 'it') { tutto(document.body); occhio.takeRecords(); }
if (prova) window.lingua = { cambia, tr, mancanti, lingua };
