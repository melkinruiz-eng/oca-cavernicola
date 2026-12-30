import * as THREE from 'three';
import * as W from './mondo.js';
import * as M from './mostri.js';
import * as Regia from './regia.js';
import { sensori, chiediMovimento, chiediTelecamera, permessoPagina, risveglia, leggi, trascina, campo } from './sensori.js';
import { ricorda, aggancia, assesta, trova } from './ancora.js';
import { annuncia, su, tempo } from './eventi.js';
import { prepara } from './duo.js';
import * as E from './effetti.js';
import { mani, camMani, braccio, modelli, canna as dallaCanna, passo as passoArma } from './arma.js';
import { daiVideo } from './varchi.js';
import { accendi, suona, musica, zitto, eMuto } from './suoni.js';
// GLTFLoader di norma legge le immagini con fetch(blob:), che le pagine di Claude bloccano: cosi' usa una normale immagine
try { window.createImageBitmap = undefined; } catch { /* resta com'era */ }
const $ = s => document.querySelector(s), { scena, camera } = W, video = $('#video'), tela = $('#tela');
const R = new THREE.WebGLRenderer({ canvas: tela, alpha: true, antialias: true, powerPreference: 'high-performance' }); R.setClearColor(0, 0); R.autoClear = false; daiVideo(video, R); R.setPixelRatio(Math.min(2, devicePixelRatio));
// --- armi: danno per colpo, cad = secondi tra i colpi, cono = apertura della rosa
const ARMI = { pistola: { nome: 'Pistola', danno: 1, cad: .2, colpi: 12 }, mitra: { nome: 'Mitra', danno: .6, cad: .085, colpi: 45 }, fucile: { nome: 'Fucile a pompa', danno: 4, cad: .75, colpi: 6, cono: .13 } };
let stato = 'carica', P = null, varchi = [], tasto = false, ultimoT = 0, pronto = false, inPausaDa = '';
const dir = new THREE.Vector3(), inv = new THREE.Quaternion(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), quadro = new THREE.Vector3();
const orecchio = p => tmp2.copy(p).applyQuaternion(inv).clone(), caso = a => a[Math.floor(Math.random() * a.length)];
const record = { leggi: () => { try { return JSON.parse(localStorage.getItem('mostri-in-casa')) || {}; } catch { return {}; } }, scrivi: q => { try { localStorage.setItem('mostri-in-casa', JSON.stringify(q)); } catch { /* memoria chiusa: pazienza */ } } };
let avT = 0; const scheda = id => { if (id) { avT = 0; $('#avviso').style.opacity = 0; } for (const s of document.querySelectorAll('.scheda')) s.classList.toggle('si', s.id === id); }, classe = c => { document.body.className = c; };
const avviso = (t, s = '', d = 1.8) => { const a = $('#avviso'); a.textContent = t; if (s) { const x = document.createElement('small'); x.textContent = s; a.append(x); } a.style.opacity = 1; avT = d; };
// --- partita
const nuova = () => ({ vita: 100, max: 100, punti: 0, ondata: 0, uccisi: 0, sparati: 0, presi: 0, combo: 0, comboT: 0, arma: 'pistola', armi: ['pistola'], colpi: { pistola: 12 }, ricT: 0, cadT: 0, danno: 1, cad: 1, cari: 1, ricVel: 1, bombe: 1, pugnoT: 0, rinculo: 0, coda: [], attesa: 0, buio: false, cuore: 0, male: 0, tempo: 0 });
function ondata() {
  P.ondata++; const n = P.ondata, capo = Regia.prepara(P); P.tot = P.coda.length; P.buio = n % 3 === 0; annuncia('ondata', { n, P }); stato = 'gioco'; classe('gioca'); scheda(''); $('#buio').style.opacity = 0;
  avviso(`Ondata ${n}`, capo ? 'Arriva un gigante!' : P.buio ? 'Qualcuno ha spento la luce…' : n === 1 ? sensori.vero ? 'Punta col telefono e tocca per sparare' : 'Trascina per guardarti intorno' : ''); suona('via'); if (P.buio) setTimeout(() => { if (P.buio && stato === 'gioco') { suona('buio'); $('#buio').style.opacity = 1; } }, 1400); disegna();
}
function comincia() { M.pulisci(); P = nuova(); tempo.scala = 1; annuncia('inizio', { P }); $('#schizzi').replaceChildren(); for (const v of varchi) { v.m.visible = true; v.occupato = false; } ondata(); }
// quello che serve alla regia per far arrivare i mostri (vedi regia.js)
const K = { dir, get varchi() { return varchi; }, orecchio: p => orecchio(p), avviso: (...a) => avviso(...a) };
function fuori() { camera.getWorldDirection(dir); P.attesa = 0; return Regia.passo(P, 0, K); } // fa partire subito il prossimo
function dirige(dt) { // vero quando l'ondata e' finita
  camera.getWorldDirection(dir); const h = mirato(ARMI[P.arma].cono || 0); $('#mira').classList.toggle('su', !!h); M.fissa(P.cadT > 0 || !h ? null : h.m, dt * tempo.scala); return Regia.passo(P, dt, K);
}
function addenta(m) { // il granchio non morde: ruba meta' dei colpi e scappa
  const c = P.colpi[P.arma]; if (m.tipo === 'crab' && c > 1 && !P.ricT) { const n = Math.ceil(c / 2); P.colpi[P.arma] -= n; M.fuggi(m, n, varchi); annuncia('rubato', { m, colpi: n }); avviso('Al ladro!', 'Fermalo prima che entri nel varco', 1.4); navigator.vibrate?.(40); disegna(); return; } ferita(Math.round(m.T.danno * m.dm), m.T.tinta);
}
su('sfonda', ({ v }) => suona('sfonda', orecchio(v.pos)));
// --- sparare
function ripresi(m) { P.colpi[P.arma] = capienza(P.arma); P.ricT = 0; punti(80); suona('restituisce'); avviso('Colpi ripresi!', 'Caricatore pieno', 1); annuncia('ripreso', { m }); }
const tiro = m => { const p = m.pos, a = p.dot(dir); if (a < .1 || !M.mirabile(m)) return null; const d = Math.sqrt(Math.max(0, p.lengthSq() - a * a)); return { a, d, r: m.r * .95 + .03 * a }; };
function mirato(cono = 0) { let b = null; for (const m of M.vivi) { const h = tiro(m); if (h && h.d < h.r + cono * h.a && (!b || h.a < b.a)) b = { ...h, m }; } for (const p of M.palle) { const q = p.g.position, a = q.dot(dir); if (a < .1) continue; const d = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if (d < .17 + .04 * a + cono * a && (!b || a < b.a)) b = { a, d, p }; } return b; }
function preso(h, A, quota = 1) {
  if (h.p) { W.schizza(h.p.g.position, h.p.tinta, 8, 1.6, .025); M.toglipalla(h.p); suona('colpito', orecchio(tmp.copy(dir).multiplyScalar(h.a)), 1.5); punti(25); return; }
  const m = h.m; if (M.para(m)) { M.parato(m); if (!P.visti.has('para')) { P.visti.add('para'); avviso('Para tutto!', 'Aspetta la bocca aperta o dagli un pugno', 1.8); } return; }
  // cr: 0 corpo, 1 punto debole, 2 punto debole scoperto
  const cr = M.critico(m, dir, A.cono), spia = m.stato === 'spia', da = A.danno * P.danno * quota * M.MOLT[cr] * (spia ? 1.5 : 1); suona(cr > 1 ? 'critico' : 'colpito', orecchio(m.pos), cr); annuncia('colpito', { m, centro: cr > 0, critico: cr > 1, danno: da }); if (cr > 1) { W.schizza(m.pos, 0xffd21f, 8, 3, .02); punti(20); }
  if (spia && !m.beccato) { m.beccato = true; punti(100); suona('beccato'); avviso('Beccato!', '', .8); annuncia('beccato', { m }); }
  if (M.colpisci(m, da, dir, A.cono ? .7 : .22)) morto(m);
}
const punti = n => { P.punti += Math.round(n * (1 + Math.min(20, P.combo) * .1)); };
function morto(m) { P.uccisi++; P.combo++; P.comboT = 4.5; punti(m.T.punti); suona('muore', orecchio(m.pos)); annuncia('morto', { m, P, ultimo: !P.coda.length && !M.vivi.some(q => q !== m && q.stato !== 'muore') }); if (m.bottino) ripresi(m); if (m.T.capo) { P.vita = Math.min(P.max, P.vita + 30); avviso(m.T.nome + ' sconfitto!', '+30 vita'); } }
function spara() {
  const A = ARMI[P.arma]; if (P.cadT > 0 || P.ricT > 0) return; if (P.colpi[P.arma] <= 0) { suona('vuoto'); ricarica(); P.cadT = .25; return; }
  P.colpi[P.arma]--; P.cadT = A.cad / P.cad; P.sparati++; P.rinculo = 1; annuncia('sparo', { arma: P.arma }); suona(P.arma); camera.getWorldDirection(dir); navigator.vibrate?.(A.cono ? 45 : 18);
  const canna = dallaCanna(camera, tmp).clone(); W.lampo.position.copy(canna); W.lampo.intensity = 9;
  if (A.cono) { let n = 0; for (const m of [...M.vivi]) { const h = tiro(m); if (h && h.d < h.r + A.cono * h.a) { n++; preso({ ...h, m }, A, Math.max(.35, Math.min(1, 1.9 / h.a))); } } for (const p of [...M.palle]) { const q = p.g.position; if (q.angleTo(dir) < .2) preso({ p, a: q.length(), d: 0 }, A); } if (n) { P.presi++; botta(); } for (let i = 0; i < 6; i++) { const d = dir.clone().add(tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(A.cono * 1.6)).normalize(); W.scia(canna, n ? d.multiplyScalar(3) : W.crepa(d)); } }
  else { const h = mirato(); if (h) { P.presi++; W.scia(canna, dir.clone().multiplyScalar(h.a)); preso(h, A); botta(); } else W.scia(canna, W.crepa(dir)); }
  if (P.colpi[P.arma] <= 0) ricarica(); disegna();
}
let bT = 0; const botta = () => { $('#mira').classList.add('preso'); bT = .09; };
const capienza = a => Math.round(ARMI[a].colpi * P.cari); function ricarica() { if (P.ricT > 0 || P.colpi[P.arma] >= capienza(P.arma)) return; P.ricT = P.ricD = 1.05 / P.ricVel; suona('ricarica'); disegna(); }
function cambia(a) { P.arma = a; P.ricT = 0; P.cadT = .25; suona('tasto'); disegna(); }
function pugno() { if (P.pugnoT > 0) return; P.pugnoT = 1.6; P.colpo = 1; suona('pugno'); camera.getWorldDirection(dir); let n = 0; for (const m of [...M.vivi]) { if (m.stato === 'esce' || m.stato === 'muore') continue; if (Math.hypot(m.pos.x, m.pos.z) < 2.1 && tmp.copy(m.pos).setY(0).normalize().dot(tmp2.copy(dir).setY(0).normalize()) > .35) { n++; if (M.colpisci(m, 1 * P.danno, dir, 1.6)) morto(m); } } if (n) { botta(); punti(20 * n); } disegna(); }
function bomba() { if (P.bombe <= 0) return; P.bombe--; suona('bomba'); annuncia('bomba', { P }); $('#male').style.boxShadow = 'inset 0 0 300px 200px #fff'; P.male = 1; for (const p of [...M.palle]) M.toglipalla(p); for (const m of [...M.vivi]) if (m.stato !== 'muore' && M.colpisci(m, 8 * P.danno, dir, 1.5)) morto(m); disegna(); }
function ferita(n, tinta) { if (stato !== 'gioco') return; P.vita -= n; P.combo = 0; annuncia('ferita', { danno: n, P }); P.male = 1; $('#male').style.boxShadow = ''; suona('morso'); navigator.vibrate?.([60, 40, 90]); macchia(tinta); if (P.vita <= 0) { P.vita = 0; if (!duo.caduta()) perso(); } disegna(); }
function macchia(tinta) { const c = '#' + new THREE.Color(tinta).getHexString(), box = $('#schizzi'); for (let i = 0; i < 7; i++) { const e = document.createElement('i'), s = 26 + Math.random() * 90; e.style.cssText = `left:${Math.random() * 90}%;top:${Math.random() * 80}%;width:${s}px;height:${s * (.8 + Math.random() * .5)}px;background:${c};opacity:.88`; box.append(e); setTimeout(() => { e.style.opacity = 0; e.style.transform = 'translateY(90px) scaleY(1.7)'; }, 350); setTimeout(() => e.remove(), 3100); } }
// --- premi tra un'ondata e l'altra
const PREMI = [
  ['Mitra', 'Spara a raffica tenendo premuto', q => q.ondata >= 1 && !q.armi.includes('mitra'), q => { q.armi.push('mitra'); q.colpi.mitra = capienza('mitra'); cambia('mitra'); }, 9],
  ['Fucile a pompa', 'Colpisce tutti quelli davanti e li spinge via', q => q.ondata >= 2 && !q.armi.includes('fucile'), q => { q.armi.push('fucile'); q.colpi.fucile = capienza('fucile'); cambia('fucile'); }, 9],
  ['Cura', 'Recuperi 50 punti vita', q => q.vita < q.max * .8, q => { q.vita = Math.min(q.max, q.vita + 50); }, 5], ['Colpi pesanti', 'Danno +25% con tutte le armi', () => true, q => { q.danno *= 1.25; }, 3], ['Grilletto veloce', 'Spari il 20% più in fretta', q => q.cad < 2, q => { q.cad *= 1.2; }, 3],
  ['Caricatore grande', 'Il 40% di colpi in più', q => q.cari < 2.6, q => { q.cari *= 1.4; for (const a of q.armi) q.colpi[a] = capienza(a); }, 2], ['Mani svelte', 'Ricarichi il 40% più in fretta', q => q.ricVel < 2.5, q => { q.ricVel *= 1.4; }, 2], ['Corazza', 'Vita massima +25', () => true, q => { q.max += 25; q.vita += 25; }, 2], ['Bomba', 'Una in più: colpisce tutta la casa', q => q.bombe < 3, q => { q.bombe++; }, 3] ];
function vinta() { stato = 'premio'; $('#buio').style.opacity = 0; P.buio = false; tasto = false; suona('premio'); punti(200 * P.ondata); annuncia('ondata-finita', { n: P.ondata, P }); $('#premio h2').textContent = `Ondata ${P.ondata} superata`; const dispo = PREMI.filter(p => p[2](P)), tre = []; while (tre.length < 3 && dispo.length) { let r = Math.random() * dispo.reduce((s, p) => s + p[4], 0), i = 0; while ((r -= dispo[i][4]) > 0 && i < dispo.length - 1) i++; tre.push(dispo.splice(i, 1)[0]); }
  $('#scelte').replaceChildren(...tre.map(p => { const b = document.createElement('button'), t = document.createElement('b'); t.textContent = p[0]; b.append(t, p[1]); b.onclick = () => { if (stato !== 'premio') return; p[3](P); suona('tasto'); duo.poi(ondata); }; return b; })); setTimeout(() => { if (stato === 'premio') scheda('premio'); }, 900); disegna(); }
function perso() { stato = 'fine'; annuncia('fine', { P }); tasto = false; suona('fine'); $('#buio').style.opacity = 0; const r = record.leggi(), meglio = P.punti > (r.punti || 0); if (meglio) record.scrivi({ punti: P.punti, ondata: P.ondata }); $('#fine .cifre').innerHTML = [['Punti', P.punti], ['Ondata', P.ondata], ['Mostri', P.uccisi]].map(([a, b]) => `<div><span>${a}</span><div class="num">${b}</div></div>`).join(''); $('#esito').textContent = (meglio ? 'Nuovo record! ' : `Il tuo record è ${r.punti}. `) + `Mira: ${P.sparati ? Math.round(P.presi / P.sparati * 100) : 0}%`; setTimeout(() => { if (stato === 'fine') scheda('fine'); }, 1100); }
// --- quello che si legge sullo schermo
function disegna() { if (!P) return; $('#vita i').style.width = P.vita / P.max * 100 + '%'; $('#vita i').style.background = P.vita < P.max * .3 ? 'var(--rosso)' : ''; $('#colpi').textContent = P.ricT > 0 ? 'Ricarica…' : P.colpi[P.arma]; $('#colpi').style.fontSize = P.ricT > 0 ? '18px' : ''; $('#armaN').textContent = ARMI[P.arma].nome; $('#punti').textContent = P.punti.toLocaleString('it'); $('#combo').textContent = P.combo > 1 ? `x${P.combo}` : ''; $('#ond').textContent = `Ondata ${P.ondata}, ne restano ${P.coda.length + M.vivi.filter(m => m.stato !== 'muore').length}`; $('#bomba').textContent = `Bomba (${P.bombe})`; $('#bomba').style.display = P.bombe ? '' : 'none'; $('#cambia').style.display = P.armi.length > 1 ? '' : 'none'; $('#pugno').style.opacity = P.pugnoT > 0 ? .45 : 1;
  const c = M.vivi.find(m => m.T.capo && m.stato !== 'muore'); $('#capo').style.display = c ? 'block' : 'none'; if (c) { $('#capo span').textContent = c.T.nome; $('#capo i').style.width = Math.max(0, c.vita / c.max * 100) + '%'; } }
const gr = $('#radar').getContext('2d'), frecce = Array.from({ length: 5 }, () => { const d = document.createElement('div'); d.className = 'freccia'; d.innerHTML = '<svg viewBox="0 0 34 34"><path d="M8 4l18 13L8 30l5-13z" fill="currentColor"/></svg>'; $('#frecce').append(d); return d; });
function radar() { camera.getWorldDirection(dir); const yaw = Math.atan2(dir.x, -dir.z); gr.setTransform(1, 0, 0, 1, 0, 0); gr.clearRect(0, 0, 184, 184); gr.translate(92, 92); gr.fillStyle = 'rgba(8,18,15,.72)'; gr.beginPath(); gr.arc(0, 0, 90, 0, 7); gr.fill(); gr.fillStyle = 'rgba(182,240,0,.2)'; gr.beginPath(); gr.moveTo(0, 0); gr.arc(0, 0, 90, -Math.PI / 2 - .5, -Math.PI / 2 + .5); gr.fill(); gr.fillStyle = '#fff6df'; gr.beginPath(); gr.arc(0, 0, 5, 0, 7); gr.fill(); let i = 0; const w = innerWidth, h = innerHeight;
  for (const m of M.vivi) { if (m.stato === 'muore') continue; const a = Math.atan2(m.pos.x, -m.pos.z) - yaw, r = Math.min(80, Math.hypot(m.pos.x, m.pos.z) * 21), vicino = r < 42; gr.fillStyle = vicino ? '#ff4a2e' : '#b6f000'; gr.beginPath(); gr.arc(Math.sin(a) * r, -Math.cos(a) * r, m.T.capo ? 13 : 8, 0, 7); gr.fill();
    quadro.copy(m.pos).applyQuaternion(inv); const fy = Math.tan(camera.fov * Math.PI / 360), fuori = quadro.z > -.1 || Math.abs(quadro.x / quadro.z) > fy * camera.aspect || Math.abs(quadro.y / quadro.z) > fy; if (fuori && i < frecce.length) { const g = Math.atan2(-quadro.y, quadro.x), f = frecce[i++]; f.style.display = 'block'; f.style.color = vicino ? 'var(--rosso)' : 'var(--melma)'; f.style.transform = `translate(${Math.cos(g) * w * .41}px,${Math.sin(g) * Math.min(h * .3, w * .8)}px) rotate(${g}rad)`; } }
  for (; i < frecce.length; i++) frecce[i].style.display = 'none'; }
// la luce dei mostri segue quella della stanza vera
const spia = document.createElement('canvas'); spia.width = spia.height = 8; const gs = spia.getContext('2d', { willReadFrequently: true }); let luceT = 0;
function luce(dt) { if ((luceT -= dt) > 0 || !sensori.video || video.readyState < 2) return; luceT = .4; gs.drawImage(video, 0, 0, 8, 8); const d = gs.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const l = (r + g + b) / 3 / 64 / 255, k = Math.max(r, g, b, 1); W.cielo.color.lerp(new THREE.Color(.5 + .5 * r / k, .5 + .5 * g / k, .5 + .5 * b / k), .3); const f = .5 + Math.min(1, l * 1.5) * .75; W.cielo.intensity += (2.1 * f - W.cielo.intensity) * .3; W.sole.intensity += (1.7 * f - W.sole.intensity) * .3; }
// --- giro principale
const posaMenu = []; function menu() { stato = 'menu'; tempo.scala = 1; annuncia('menu'); resta.set(0, 0, 0); W.sposta(-W.stanza.position.x, -W.stanza.position.z); classe(''); scheda('menu'); M.pulisci(); for (const v of varchi) v.m.visible = false; const r = record.leggi(); $('#rec').textContent = r.punti ? `Record: ${r.punti.toLocaleString('it')} punti, ondata ${r.ondata}` : ''; if (!posaMenu.length) E.POSE.forEach(([t, x, y, z, a]) => { const m = M.crea(t); m.pos.set(x, y, z); m.ombra.visible = false; M.anima(m, a); posaMenu.push(m); }); for (const m of posaMenu) scena.add(m.g); E.copertina(posaMenu); }
const viaMenu = () => { E.copertina(null); for (const m of posaMenu) scena.remove(m.g); };
function misura() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); camera.aspect = camMani.aspect = w / h; camMani.fov = w < h ? 56 : 36; camMani.updateProjectionMatrix(); }
addEventListener('resize', misura); video.addEventListener('resize', misura); misura();
// ogni passo contato porta avanti di mezzo metro abbondante, nella direzione in cui si guarda
const PASSO = .58, resta = new THREE.Vector3(); let visti = 0;
function cammina(dt) {
  if (sensori.passi > visti) { camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() > .04 && ['gioco', 'porte'].includes(stato)) resta.addScaledVector(tmp.normalize(), PASSO * Math.min(3, sensori.passi - visti)); visti = sensori.passi; }
  if (resta.lengthSq() < 1e-6) return; const k = Math.min(1, dt * 5); let x = resta.x * k, z = resta.z * k; resta.x -= x; resta.z -= z; if (!sensori.video) { const s = W.stanza.position, l = 3.6; x = Math.max(-l, Math.min(l, x - s.x)) + s.x; z = Math.max(-l, Math.min(l, z - s.z)) + s.z; } W.sposta(x, z); M.sposta(x, z);
}
// girandosi il telefono non ruota su se stesso: gira intorno al corpo, tenuto a braccia piegate
const BRACCIA = .33, davanti = new THREE.Vector3(0, 0, -BRACCIA), prima = new THREE.Quaternion();
function braccia() { if (!sensori.vero || stato === 'menu') return; camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() < .06) return; tmp.normalize().multiplyScalar(BRACCIA); const x = tmp.x - davanti.x, z = tmp.z - davanti.z; davanti.copy(tmp); W.sposta(x, z); M.sposta(x, z); }
function giro(t) {
  requestAnimationFrame(giro); const dt = Math.min(.05, (t - ultimoT) / 1000 || .016); ultimoT = t; const fov = stato === 'menu' ? 58 : campo(video, innerWidth, innerHeight); if (Math.abs(camera.fov - fov) > .05 || camera.vecchio !== camera.aspect) { camera.fov = fov; camera.vecchio = camera.aspect; camera.updateProjectionMatrix(); }
  if (stato === 'menu') { camera.quaternion.identity(); for (const m of posaMenu) m.mix.update(dt); } else leggi(camera.quaternion); inv.copy(camera.quaternion).invert(); W.stanza.visible = !sensori.video || stato === 'menu'; if (avT > 0 && (avT -= dt) <= 0) $('#avviso').style.opacity = 0; if (bT > 0 && (bT -= dt) <= 0) $('#mira').classList.remove('preso');
  W.segno.visible = stato === 'porte'; cammina(dt); braccia(); if (stato !== 'menu') { const v = 2 * Math.acos(Math.min(1, Math.abs(prima.dot(camera.quaternion)))) / dt; prima.copy(camera.quaternion); aggancia(varchi, video, camera, v); assesta(varchi, dt); }
  if (stato === 'porte') { camera.getWorldDirection(dir); W.mettiSegno(W.puntoDaMira(dir)); }
  if (P && ['gioco', 'premio', 'fine'].includes(stato)) {
    P.tempo += dt; for (const k of ['cadT', 'pugnoT']) P[k] = Math.max(0, P[k] - dt); if (P.ricT > 0 && (P.ricT -= dt) <= 0) { P.ricT = 0; P.colpi[P.arma] = capienza(P.arma); disegna(); } if (P.comboT > 0 && (P.comboT -= dt) <= 0) { P.combo = 0; disegna(); } P.male = Math.max(0, P.male - dt * 1.7); $('#male').style.opacity = Math.max(P.male, P.vita < P.max * .3 && stato === 'gioco' ? .35 + .2 * Math.sin(P.tempo * 6) : 0);
    for (const v of varchi) if (v.pronto) v.pronto = Math.max(0, v.pronto - dt);
    if (stato === 'gioco') { if (tasto) spara(); if (P.vita < P.max * .3 && (P.cuore -= dt) <= 0) { P.cuore = .9; suona('cuore'); } if (dirige(dt) && duo.finita()) vinta(); }
    if (stato !== 'premio') M.passo((stato === 'fine' ? dt * .35 : dt) * tempo.scala, { orecchio, morde: addenta, rientra: (m, perche) => { if (stato === 'gioco') Regia.rientra(P, m, perche); }, evoca: m => { if (stato === 'gioco') { avviso(m.atto > 2 ? 'È furioso!' : 'Si arrabbia!', 'Chiama aiuto', 1.4); Regia.evoca(P, K, m); } }, palla: p => { suona('colpito', null, 0); ferita(p.danno, p.tinta); } }); if (stato === 'gioco') { radar(); if ((P.hudT = (P.hudT || 0) - dt) <= 0) { P.hudT = .2; disegna(); } }
  }
  if (stato !== 'pausa') { W.passo(dt * tempo.scala); E.passo(dt, R); luce(dt); } musica(P?.ondata || 1, stato === 'gioco');
  R.clear(); R.render(scena, camera);
  if (P && stato === 'gioco') { P.rinculo = Math.max(0, P.rinculo - dt * 9); P.colpo = Math.max(0, (P.colpo || 0) - dt * 4); passoArma(dt, P, capienza(P.arma), camera, innerWidth < innerHeight); R.clearDepth(); R.render(mani, camMani); }
}
// --- tasti
async function avvia() {
  if (!pronto) return; accendi(); suona('tasto'); const b = $('#gioca'); b.disabled = true; const m1 = chiediMovimento(); let mov = await m1, cam = await chiediTelecamera(video); if (!mov || !cam) { await permessoPagina(); if (!cam) cam = await chiediTelecamera(video); } b.disabled = false; navigator.wakeLock?.request('screen').catch(() => {}); misura(); const telefono = matchMedia('(pointer:coarse)').matches;
  if (!cam || (!mov && telefono)) { $('#manca h2').textContent = !cam ? 'Non vedo la telecamera' : 'Non sento i movimenti'; $('#manca p').textContent = window.claude ? 'Se sei nell\'app di Claude, telecamera e movimento qui sono bloccati: apri lo stesso link in Safari e tocca Consenti. Oppure prova la stanza finta: ti guardi intorno trascinando il dito.' : !cam ? 'Per vedere i mostri in casa tua serve il permesso della telecamera. Se l\'hai negato, ricarica la pagina e tocca Consenti. Senza, si gioca in una stanza finta.' : 'Serve il permesso di usare movimento e orientamento. Se l\'hai negato, chiudi del tutto il browser, riapri il gioco e tocca Consenti. Senza, ci si guarda intorno trascinando il dito.'; scheda('manca'); return; } segna();
}
function segna() { viaMenu(); M.pulisci(); P = null; stato = 'porte'; classe('porte'); scheda(''); for (const v of varchi) v.m.visible = true; contaVarchi(); }
const contaVarchi = () => { $('#inizia').textContent = varchi.length ? `Inizia (${varchi.length} ${varchi.length === 1 ? 'varco' : 'varchi'})` : 'Inizia senza varchi'; $('#togli').style.display = varchi.length ? '' : 'none'; $('#segna').disabled = varchi.length >= 8; $('#segna').textContent = varchi.length >= 8 ? 'Otto varchi bastano' : 'Segna un varco qui'; };
$('#gioca').onclick = $('#riprova').onclick = avvia; $('#lostesso').onclick = segna;
$('#segna').onclick = () => { camera.getWorldDirection(dir); const d = W.puntoDaMira(dir); d.t ||= d.pos.clone(); const v = W.nuovoVarco(d); v.vita = 1e9; v.fisso = true; const ok = ricorda(v, video, camera); if (sensori.video) avviso(ok ? 'Agganciato!' : 'Segnato', ok ? 'Il varco resta fisso qui' : 'Qui si riconosce poco: se si muove, toglilo e punta un angolo della porta', ok ? 1.3 : 3); varchi.push(v); suona('varco', orecchio(v.pos)); contaVarchi(); }; $('#togli').onclick = () => { const v = varchi.pop(); if (v) W.togliVarco(v); suona('tasto'); contaVarchi(); }; $('#inizia').onclick = comincia; $('#ancora').onclick = comincia; $('#nuovi').onclick = segna;
let ditoSpara = -1; const premi = (id, f) => $(id).addEventListener('pointerdown', e => { e.stopPropagation(); if (stato === 'gioco') f(); });
premi('#spara', () => { tasto = true; spara(); }); $('#spara').addEventListener('pointerdown', e => { ditoSpara = e.pointerId; }); premi('#ricarica', ricarica); premi('#pugno', pugno); premi('#bomba', bomba); premi('#cambia', () => cambia(P.armi[(P.armi.indexOf(P.arma) + 1) % P.armi.length]));
tela.addEventListener('pointerdown', e => { if (stato === 'gioco' && (sensori.vero || document.pointerLockElement)) { tasto = true; ditoSpara = e.pointerId; spara(); } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === ditoSpara) tasto = false; });
addEventListener('keydown', e => { if (stato !== 'gioco' || e.repeat) return; if (e.code === 'Space') { tasto = true; e.preventDefault(); } if (e.key === 'r') ricarica(); if (e.key === 'f') pugno(); if (e.key === 'b') bomba(); if (e.key === 'q') cambia(P.armi[(P.armi.indexOf(P.arma) + 1) % P.armi.length]); }); addEventListener('keyup', () => { tasto = false; });
const ferma = () => { if (stato !== 'gioco') return; stato = 'pausa'; tasto = false; scheda('pausa'); }; $('#fermo').onclick = ferma; $('#riprendi').onclick = () => { accendi(); stato = 'gioco'; scheda(''); }; $('#audio').onclick = () => { zitto(!eMuto()); $('#audio').textContent = eMuto() ? 'Rimetti l\'audio' : 'Togli l\'audio'; }; $('#passi').onclick = () => { sensori.conta = !sensori.conta; $('#passi').textContent = sensori.conta ? 'Gioco stando fermo' : 'Cammino per le stanze'; }; $('#abbandona').onclick = () => { $('#buio').style.opacity = 0; $('#male').style.opacity = 0; P = null; menu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) ferma(); else { risveglia(video); navigator.wakeLock?.request('screen').catch(() => {}); } }); for (const n of ['gesturestart', 'contextmenu', 'dblclick']) addEventListener(n, e => e.preventDefault()); trascina(tela);
// --- gioco in due: da solo questi agganci non fanno niente
const duo = prepara({ get P() { return P; }, get stato() { return stato; }, set stato(s) { stato = s; tasto = false; }, scheda, avviso, avvia, comincia, ondata, morto, disegna, casa: () => { P = null; menu(); }, M, camera, ARMI });
// --- caricamento
try { await M.carica('mod/', k => { $('#gioca').textContent = `Preparo i mostri… ${Math.round(k * 100)}%`; }); E.precarica(R);
  pronto = true; $('#gioca').disabled = false; $('#gioca').textContent = 'Gioca'; menu(); requestAnimationFrame(giro);
} catch (e) { console.error(e); $('#gioca').textContent = 'Non riesco a caricare: ricarica la pagina'; }
if (location.search.includes('prova')) window.G = { E, Regia, preso, addenta, varchi, trova, mani, camMani, braccio, modelli, M, W, sensori, camera, ARMI, get P() { return P; }, get stato() { return stato; }, fuori, vinta, cambia, THREE, R };
