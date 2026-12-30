// Le schermate della mappa: si segnano angoli, porte e mobili puntando il telefono, si salva la stanza e la si ritrova la volta dopo con due punti.
import * as THREE from 'three';
import * as Pi from './pianta.js';
import * as W from './mondo.js';
import { PAV } from './scena.js';
import { ricorda } from './ancora.js';
import { suona } from './suoni.js';
import { vibra } from './vibra.js';
const $ = s => document.querySelector(s), P = Pi.pianta, dir = new THREE.Vector3(), MAX = { angoli: 10, porte: 6, mobili: 6 };
let C = null, passo = '', tipo = 'divano', primo = null, S = null, punti = [], fatti = [], dopo = null, tempo = 0, saltata = false;
const el = (t, c, ...f) => { const e = document.createElement(t); if (c) e.className = c; e.append(...f.filter(x => x != null && x !== false)); return e; };
const mq = n => `${n} m²`, quanti = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
export const inCorso = () => !!passo, viva = () => P.chiusa, daScegliere = () => !P.chiusa && !saltata && Pi.stanze.length > 0;

// --- dove si sta puntando
function pavimento() { const h = Math.hypot(dir.x, dir.z); if (dir.y > -.15 * h) return null; const r = PAV / dir.y * h; return r > 8.5 || r < .25 ? null : new THREE.Vector3(dir.x / h * r, PAV, dir.z / h * r); }
function parete() { const h = Math.hypot(dir.x, dir.z), w = h > .1 && Pi.muroVerso(dir.x, dir.z); if (!w || w.t < .4) return null; const y = dir.y / h * w.t, porta = y < PAV + .75; return { tipo: porta ? 'porta' : 'muro', x: w.x, z: w.z, nx: w.nx, nz: w.nz, y: porta ? PAV + .92 : Math.max(-.55, Math.min(.7, y)), t: new THREE.Vector3(w.x, y, w.z) }; }
const aggancio = t => { const v = { casa: true, t: t.clone() }; v.ok = ricorda(v, C.video, C.camera); return v; };

// --- i passi
const PASSI = {
  angoli: { titolo: 'Gli angoli della stanza', testo: () => P.angoli.length < 1 ? 'Mettiti verso il centro. Punta il mirino dove un angolo tocca il pavimento e segna. Se è nascosto da un mobile, punta dove dovrebbe essere.' : P.angoli.length < 3 ? 'Bene! Gira e segna il prossimo, facendo tutto il giro.' : 'Segna tutti gli angoli, poi tocca Avanti.', tasto: 'Segna un angolo', avanti: () => P.angoli.length > 2 },
  porte: { titolo: 'Porte e finestre', testo: () => 'Punta una porta in basso, oppure il centro di una finestra. I mostri entreranno da lì.', tasto: 'Segna la porta', avanti: () => true },
  mobili: { titolo: 'I mobili grandi', testo: () => primo ? 'Ora punta l\'altro angolo davanti, sempre a terra.' : 'Scegli il mobile e punta il pavimento sotto un angolo del davanti. I mostri ci si nascondono dietro.', tasto: 'Segna il primo angolo', avanti: () => true },
  ritrova: { titolo: '', testo: () => 'Punta il mirino a terra, nel punto che lampeggia nella piantina, e segna.', tasto: 'È qui', avanti: () => false },
};
function mostra() {
  const K = PASSI[passo], b = $('#mSegna'), n = P[passo]?.length || 0; document.body.dataset.mappa = passo; $('#mTitolo').textContent = passo === 'ritrova' ? `${S.nome}: punto ${fatti.length + 1} di 2` : K.titolo; $('#mTesto').textContent = K.testo(); b.textContent = passo === 'mobili' && primo ? 'Segna il secondo angolo' : K.tasto;
  $('#mTogli').style.display = passo === 'ritrova' ? fatti.length ? '' : 'none' : n || primo ? '' : 'none'; const a = $('#mAvanti'); a.style.display = passo === 'ritrova' ? 'none' : ''; a.disabled = !K.avanti(); a.textContent = passo === 'mobili' ? 'Fine' : n ? `Avanti (${n})` : passo === 'angoli' ? 'Avanti' : 'Nessuna';
  $('#mTipi').style.display = passo === 'mobili' && !primo ? '' : 'none'; for (const x of $('#mTipi').children) x.setAttribute('aria-pressed', x.dataset.tipo === tipo); $('#mPiantina').style.display = passo === 'ritrova' ? '' : 'none';
}
const vai = p => { passo = p; primo = null; C.stato('mappa'); C.classe('mappa'); C.scheda(''); mostra(); };
export function nuova(poi) { dopo = poi; saltata = false; C.viaMenu(); C.azzera(); Pi.vuota(); vai('angoli'); }
export function ritrova(s, poi) {
  dopo = poi; saltata = false; S = s; C.viaMenu(); C.azzera(); Pi.vuota(); fatti = []; // due punti lontani tra loro; le porte si riconoscono meglio degli angoli
  const L = [...s.p.filter(p => p[5] === 'porta').map(p => ({ x: p[0], z: p[1], k: 1.35, nome: 'la porta' })), ...s.a.map(a => ({ x: a[0], z: a[1], k: 1, nome: 'l\'angolo' }))]; let b = null;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z) * L[i].k * L[j].k; if (!b || d > b.d) b = { d, l: [L[i], L[j]] }; } punti = b.l; vai('ritrova');
}
function segna() {
  C.camera.getWorldDirection(dir); if (passo === 'porte') { if (P.porte.length >= MAX.porte) { C.avviso('Bastano così', '', 1.2); return; } const q = parete(); if (!q) { C.avviso('Punta un muro', '', 1.2); return; } if (P.porte.some(o => Math.hypot(o.x - q.x, o.z - q.z) < .7)) { C.avviso('Qui c\'è già', '', 1.2); return; } q.v = aggancio(q.t); P.porte.push(q); bene(q.tipo === 'porta' ? 'Porta segnata' : 'Finestra segnata'); return; }
  const p = pavimento(); if (!p) { C.avviso('Punta più in basso', 'Il mirino deve toccare il pavimento', 1.6); suona('vuoto'); return; }
  if (passo === 'angoli') { if (P.angoli.length >= MAX.angoli) { C.avviso('Bastano così', '', 1.2); return; } if (P.angoli.some(a => a.t.distanceTo(p) < .35)) { C.avviso('Qui c\'è già', '', 1.2); return; } P.angoli.push(aggancio(p)); bene('', p); }
  else if (passo === 'mobili') { if (!primo) { if (P.mobili.length >= MAX.mobili) { C.avviso('Bastano così', '', 1.2); return; } primo = p; bene('', p); return; } const w = primo.distanceTo(p); if (w < .35 || w > 4.5) { C.avviso(w < .35 ? 'Troppo vicino al primo' : 'Troppo largo', 'Punta l\'altro angolo del davanti', 1.6); return; } P.mobili.push(Pi.nuovoMobile(tipo, primo, p)); primo = null; bene(Pi.MOBILI[tipo].nome + ' segnato'); }
  else if (passo === 'ritrova') { fatti.push(p); if (fatti.length < 2) { bene('', p); return; } const [a, b] = punti; if (!Pi.rimetti(S, [a.x, a.z], [b.x, b.z], ...fatti)) { fatti = []; mostra(); C.avviso('Non mi torna', 'Sono i punti giusti? Riproviamo dal primo', 2.6); suona('vuoto'); return; }
    // i due punti appena guardati aiutano a tenere ferma la mappa; gli altri si agganciano mirandoli
    suona('stella', 2); vibra(40); finito(); }
}
function bene(t, p) { Pi.disegna(); suona('varco', C.orecchio(p || dir)); vibra(25); if (p) W.schizza(p, 0xb6f000, 10, 1.4, .025); if (t) C.avviso(t, '', 1); mostra(); }
function togli() { if (passo === 'ritrova') fatti.pop(); else if (primo) primo = null; else P[passo].pop(); suona('tasto'); Pi.disegna(); mostra(); }
function avanti() {
  suona('tasto'); if (passo === 'angoli') { Pi.ordina(); if (Pi.area() < 2) { C.avviso('Stanza troppo piccola', 'Controlla gli angoli', 2); return; } P.chiusa = true; if (!Pi.dentro(0, 0)) { P.chiusa = false; C.avviso('Risulti fuori dalla stanza', 'Manca un angolo, o uno è storto', 2.6); return; } Pi.disegna(); vai('porte'); }
  else if (passo === 'porte') vai('mobili'); else riassunto();
}
export const finito = () => { passo = ''; delete document.body.dataset.mappa; C.pronta(); const f = dopo; dopo = null; (f || C.menu)(); };
export function esci() { passo = ''; primo = null; delete document.body.dataset.mappa; Pi.vuota(); C.pronta(); C.menu(); }
// "si gioca cosi'": che cosa cambia in base alla stanza
export function carattere() { const t = P.chiusa ? (a => a < 11 ? -1 : a > 28 ? 1 : 0)(Pi.area()) : 0; return t < 0 ? 'Stanza piccola: ne arrivano meno insieme, ma da vicino.' : t > 0 ? 'Stanza grande: ne arrivano di più, e da lontano.' : 'Stanza media: ritmo giusto.'; }
const NOMI = ['Salotto', 'Cucina', 'Camera', 'Cameretta', 'Corridoio', 'Altra stanza'];
function riassunto() {
  passo = 'nome'; C.stato('mappa'); C.classe(''); $('#mFine h2').textContent = 'Stanza mappata!'; const f = P.porte.filter(p => p.tipo !== 'porta').length, n = P.porte.length - f;
  $('#mDati').textContent = [mq(Math.round(Pi.area())), n && quanti(n, 'porta', 'porte'), f && quanti(f, 'finestra', 'finestre'), P.mobili.length && quanti(P.mobili.length, 'mobile', 'mobili')].filter(Boolean).join(', '); $('#mCome').textContent = carattere(); disegnaPiantina($('#mDisegno'), attuale());
  $('#mNomi').replaceChildren(...NOMI.map(x => { const b = el('button', 'due', x); b.onclick = () => { P.nome = x; if (!Pi.salva(x)) C.avviso('Non riesco a salvarla', 'Vale solo per adesso', 2); suona('stella', 1); finito(); }; if (Pi.stanze.some(s => s.nome === x)) b.append(el('small', '', 'sostituisce')); return b; })); suona('premio'); C.scheda('mFine');
}
const attuale = () => ({ a: P.angoli.map(a => [a.t.x, a.t.z]), p: P.porte.map(p => [p.x, p.z, p.nx, p.nz, p.y, p.tipo]), m: P.mobili.map(m => [m.tipo, m.c.x - m.vx * m.d / 2 - m.ux * m.w / 2, m.c.z - m.vz * m.d / 2 - m.uz * m.w / 2, m.c.x - m.vx * m.d / 2 + m.ux * m.w / 2, m.c.z - m.vz * m.d / 2 + m.uz * m.w / 2, m.d, m.lato]) });

// --- la piantina vista dall'alto
function disegnaPiantina(c, s, segnati = null) {
  const g = c.getContext('2d'), n = c.width, X = s.a.map(a => a[0]), Z = s.a.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), k = (n - 56) / Math.max(x1 - x0, z1 - z0, .5), T = (x, z) => [n / 2 + (x - (x0 + x1) / 2) * k, n / 2 + (z - (z0 + z1) / 2) * k];
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.lineJoin = 'round'; g.beginPath(); s.a.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](...T(...a))); g.closePath(); g.fillStyle = 'rgba(182,240,0,.12)'; g.fill(); g.strokeStyle = '#b6f000'; g.lineWidth = 6; g.stroke();
  for (const m of s.m) { const [, ax, az, bx, bz, d, l] = m, w = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / w, uz = (bz - az) / w, vx = -uz * l * d, vz = ux * l * d; g.beginPath(); for (const [i, q] of [[ax, az], [bx, bz], [bx + vx, bz + vz], [ax + vx, az + vz]].entries()) g[i ? 'lineTo' : 'moveTo'](...T(...q)); g.closePath(); g.fillStyle = 'rgba(53,200,255,.35)'; g.fill(); g.strokeStyle = '#35c8ff'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff6df'; g.font = `700 ${n > 400 ? 30 : 19}px Rubik,sans-serif`; g.textAlign = 'center'; const [tx, ty] = T((ax + bx + vx) / 2, (az + bz + vz) / 2 + .1), nome = Pi.MOBILI[m[0]].nome, l_ = g.measureText(nome).width / 2 + 34; g.fillText(nome, Math.max(l_, Math.min(n - l_, tx)), ty); }
  for (const p of s.p) { g.beginPath(); g.moveTo(...T(p[0] - p[3] * .45, p[1] + p[2] * .45)); g.lineTo(...T(p[0] + p[3] * .45, p[1] - p[2] * .45)); g.strokeStyle = p[5] === 'porta' ? '#ffb020' : '#bfe9ff'; g.lineWidth = 11; g.stroke(); }
  if (segnati) segnati.forEach((q, i) => { const [x, y] = T(q.x, q.z), ora = i === fatti.length; g.beginPath(); g.arc(x, y, ora ? 13 + 7 * Math.abs(Math.sin(tempo * 4)) : 10, 0, 7); g.fillStyle = ora ? '#ff4a2e' : i < fatti.length ? '#b6f000' : 'rgba(255,246,223,.35)'; g.fill(); if (ora) { g.strokeStyle = '#fff6df'; g.lineWidth = 4; g.stroke(); } });
}
// --- l'elenco delle stanze salvate
let sicuro = null; export function elenco(poi, da) {
  sicuro = null; const giu = () => { $('#stanze .nota').textContent = Pi.stanze.length ? da ? 'In che stanza sei?' : 'Scegli la stanza in cui sei' : 'Così i mostri conoscono casa tua'; const c = $('#stanze .corpo'), vai_ = f => () => { suona('tasto'); C.sensi(() => f()); };
    c.replaceChildren(...Pi.stanze.map(s => { const f = el('canvas', 'pianta'); f.width = f.height = 220; const b = el('button', 'carta stanza', f, el('span', '', el('b', '', s.nome), el('span', '', `${mq(s.mq)}${s.p.length ? `, ${quanti(s.p.length, 'entrata', 'entrate')}` : ''}${s.m.length ? `, ${quanti(s.m.length, 'mobile', 'mobili')}` : ''}`), P.nome === s.nome && P.chiusa && el('small', '', 'In uso adesso'))); b.onclick = vai_(() => ritrova(s, poi)); const x = el('button', 'due butta', sicuro === s ? 'Sicuro?' : 'Togli'); x.onclick = () => { suona('tasto'); if (sicuro !== s) { sicuro = s; giu(); return; } Pi.butta(s); sicuro = null; if (P.nome === s.nome) { Pi.vuota(); C.pronta(); } giu(); }; disegnaPiantina(f, s); return el('div', 'rigaStanza', b, x); }),
      !Pi.stanze.length && el('div', 'carta', el('b', '', 'Mappa la stanza'), el('span', '', 'Punti gli angoli, le porte e i mobili grandi: ci vuole circa un minuto. Poi i mostri entrano dalle porte vere, sbucano da dietro il divano e girano intorno all\'armadio.')) || '');
    $('#stanzaNuova').onclick = vai_(() => nuova(poi)); $('#stanzaNo').style.display = da ? '' : 'none'; $('#stanzaNo').onclick = () => { suona('tasto'); saltata = true; Pi.vuota(); C.pronta(); da(); }; $('#stanzaVia').onclick = () => { suona('tasto'); C.menu(); }; }; giu(); C.scheda('stanze');
}
export function senza() { saltata = true; Pi.vuota(); C.pronta(); }
// --- ogni fotogramma, mentre si segna
export function guida(dt) {
  tempo += dt; if (passo === 'nome') { W.segno.visible = false; return; } C.camera.getWorldDirection(dir); const q = passo === 'porte' ? parete() : null, p = passo === 'porte' ? null : pavimento(); W.segno.visible = !!(p || q);
  if (p) W.mettiSegno({ t: p, tipo: 'porta' }); else if (q) { W.mettiSegno(q.tipo === 'porta' ? { t: new THREE.Vector3(q.x, PAV + .03, q.z), tipo: 'porta' } : { pos: new THREE.Vector3(q.x, q.y, q.z), tipo: 'muro', nor: new THREE.Vector3(q.nx, 0, q.nz) }); const t = q.tipo === 'porta' ? 'Segna la porta' : 'Segna la finestra'; if ($('#mSegna').textContent !== t) $('#mSegna').textContent = t; }
  const no = !p && !q; if ($('#mSegna').classList.contains('spento') !== no) $('#mSegna').classList.toggle('spento', no); if (passo === 'ritrova') disegnaPiantina($('#mPiantina'), S, punti);
}
// i punti della casa riconoscibili dalla telecamera
export const ancore = () => { if (!P.angoli.length) return []; const l = []; for (const a of P.angoli) if (a.ok) l.push(a); for (const p of P.porte) if (p.v?.ok) l.push(p.v); return l; };
export function sposta(x, z) { Pi.sposta(x, z); for (const p of P.porte) if (p.v) { p.v.t.x -= x; p.v.t.z -= z; } for (const q of [primo, ...fatti]) if (q) { q.x -= x; q.z -= z; } }
export function prepara(c) { C = c; $('#mTipi').replaceChildren(...Object.keys(Pi.MOBILI).map(k => { const b = el('button', 'due', Pi.MOBILI[k].nome); b.dataset.tipo = k; b.onclick = () => { tipo = k; suona('tasto'); mostra(); }; return b; })); $('#mSegna').onclick = segna; $('#mTogli').onclick = togli; $('#mAvanti').onclick = avanti; $('#mEsci').onclick = esci; $('#mRifai').onclick = () => { suona('tasto'); P.chiusa = false; vai('angoli'); Pi.disegna(); }; }
