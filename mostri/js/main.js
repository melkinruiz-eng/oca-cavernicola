import { vibra, botta as dolore } from './vibra.js';
import * as THREE from 'three';
import * as W from './mondo.js';
import * as M from './mostri.js';
import * as Regia from './regia.js';
import { sensori, chiediMovimento, chiediTelecamera, permessoPagina, risveglia, leggi, trascina, campo } from './sensori.js';
import { ricorda, aggancia, assesta, trova, fotografa } from './ancora.js';
import { annuncia, su, tempo } from './eventi.js';
import { prepara } from './duo.js';
import * as E from './effetti.js';
import { mani, camMani, braccio, modelli, canna as dallaCanna, passo as passoArma } from './arma.js';
import { daiVideo, varchi as tuttiVarchi } from './varchi.js';
import { accendi, suona, musica, tema, zitto, eMuto } from './suoni.js';
import * as Mi from './missioni.js';
import * as Pr from './progressi.js';
import * as Sc from './schermate.js';
import * as F from './forzieri.js';
import * as Co from './cofano.js';
import * as Sg from './scrigno.js';
import * as Ba from './bacchetta.js';
import * as Ra from './rari.js';
import * as Am from './amico.js';
import * as Im from './imprese.js';
import * as Lv from './livelli.js';
import * as St from './storia.js';
import * as Ca from './compagna.js';
import * as Pi from './pianta.js';
import * as Ma from './mappa.js';
import * as Casa from './casa.js';
import { togliFissati } from './varchi.js';
// GLTFLoader di norma legge le immagini con fetch(blob:), che le pagine di Claude bloccano: cosi' usa una normale immagine
try { window.createImageBitmap = undefined; } catch { /* resta com'era */ }
const $ = s => document.querySelector(s), { scena, camera } = W, video = $('#video'), tela = $('#tela');
const R = new THREE.WebGLRenderer({ canvas: tela, alpha: true, antialias: true, powerPreference: 'high-performance' }); R.setClearColor(0, 0); R.autoClear = false; daiVideo(video, R); R.setPixelRatio(Math.min(2, devicePixelRatio));
// --- armi: danno per colpo, cad = secondi tra i colpi, cono = apertura della rosa
const ARMI = { pistola: { nome: 'Pistola', danno: 1, cad: .2, colpi: 12 }, mitra: { nome: 'Mitra', danno: .6, cad: .085, colpi: 45 }, fucile: { nome: 'Fucile a pompa', danno: 4, cad: .75, colpi: 6, cono: .13 } };
ARMI.ciabatta = St.CIABATTA; ARMI.bacchetta = Ba.ARMA; // si vince dalla strega, e non c'e' ne' in due ne' nella sfida
let stato = 'carica', P = null, varchi = [], tasto = false, ultimoT = 0, pronto = false, inPausaDa = '';
const dir = new THREE.Vector3(), inv = new THREE.Quaternion(), vista = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), quadro = new THREE.Vector3();
const daOcchio = p => vista.subVectors(p, camera.position), orecchio = p => tmp2.copy(p).sub(camera.position).applyQuaternion(inv).clone(), caso = a => a[Math.floor(Math.random() * a.length)];
let avT = 0; const scheda = id => { if (id) zittisci(); for (const s of document.querySelectorAll('.scheda')) s.classList.toggle('si', s.id === id); if (id && id !== 'menu') { const s = $('#' + id); s.classList.add('appena'); setTimeout(() => s.classList.remove('appena'), 350); } /* chi stava sparando non preme un tasto per sbaglio */ }, classe = c => { document.body.className = c; };
// gli avvisi che contano passano subito; se il precedente e' appena apparso aspettano un attimo. I consigli (debole) si mostrano solo a spazio libero: falso = non mostrato, ci si riprova la prossima volta
let avDa = 9, avDopo = null; function avviso(t, s = '', d = 1.8, debole = false) { if (avT > 0) { if (debole) return false; if (avDa < .9) { avDopo = [t, s, d]; avT = Math.min(avT, .95 - avDa); return true; } } mostraAvviso(t, s, d); return true; }
const zittisci = () => { avT = 0; avDopo = null; $('#avviso').style.opacity = 0; document.body.toggleAttribute('data-parla', false); };
function mostraAvviso(t, s, d) { avDa = 0; avDopo = null; document.body.toggleAttribute('data-parla', true); const a = $('#avviso'); a.textContent = t; if (s) { const x = document.createElement('small'); x.textContent = s; a.append(x); } a.style.opacity = 1; avT = d; }
// --- partita
const nuova = () => ({ vita: 100, max: 100, punti: 0, ondata: 0, uccisi: 0, sparati: 0, presi: 0, combo: 0, comboT: 0, arma: 'pistola', armi: ['pistola'], colpi: { pistola: 12 }, ricT: 0, cadT: 0, danno: 1, cad: 1, cari: 1, ricVel: 1, bombe: 1, pugnoT: 0, rinculo: 0, coda: [], attesa: 0, buio: false, cuore: 0, male: 0, tempo: 0 });
const ondata = () => P.sfida ? Mi.conSeme(`${P.sfida.data}/${P.ondata}`, () => { ondataLibera(); const r = P.sfida.regola; if (r.sacco) { P.coda = Mi.conSeme(`${P.sfida.data}/${P.ondata}/sacco`, () => P.coda.map(t => M.TIPI[t].capo ? r.capo || t : caso(r.sacco))); Regia.avvia(P, r.sacco); } if (r.buio && !P.buio) { P.buio = true; P.buioT = 1.4; } if (P.ondata === 1) avviso(r.nome, r.cosa, 3.4); }) : ondataLibera();
function ondataLibera() {
  P.ondata++; const n = P.ondata, capo = Regia.prepara(P); P.tot = P.coda.length; P.buio = n % 3 === 0; annuncia('ondata', { n, P }); stato = 'gioco'; classe('gioca'); scheda(''); $('#buio').style.opacity = 0;
  avviso(`Ondata ${n}`, capo === 'strega' ? 'Arriva la Strega Madre!' : capo ? 'Arriva un gigante!' : P.buio ? 'Qualcuno ha spento la luce…' : n === 1 ? sensori.vero ? 'Punta col telefono e tocca per sparare' : 'Trascina per guardarti intorno' : ''); suona('via'); if (P.buio) P.buioT = 1.4; disegna();
}
let scelta = 'infinita'; // la missione in corso: varchi, tesoro, buio, infinita, sfida
function comincia() {
  viaMenu(); M.pulisci(); Mi.pulisci(); togliFissati(); if (Casa.app) { Casa.monta(); rifaiVarchi(); } Pi.pianta.usa = Pi.pianta.chiusa && (scelta !== 'sfida' || Casa.app); /* la sfida e' uguale per tutti: niente mappa */ P = nuova(); Object.assign(P, { id: scelta, fase: 0, superate: 0, gioco: 0, monete: 0, forza: {}, pugno: 1, pugnoOgni: 1.6, moltiplica: 1, duri: 1, mis: Mi.MISSIONI[scelta]?.fase ? Mi.MISSIONI[scelta] : null }); tempo.scala = 1; if (scelta !== 'duo') Pr.equipaggia(P); /* in due si parte pari */
  if (scelta === 'sfida') { const am = Am.partita(); P.sfida = am ? Am.sfida(am) : { ...Mi.sfidaDi(Pr.oggi()) }; P.forza = {}; Object.assign(P, { vita: 100, max: 100, pugno: 1, pugnoOgni: 1.6, cari: 1, bombe: 1, armi: ['pistola'] }); /* armi uguali per tutti */ const r = P.sfida.regola; r.fa(P); P.duri = r.duri || 1; if (!am) Pr.apriSfida(P); }
  if (scelta !== 'sfida' && scelta !== 'duo') Ba.equipaggia(P, R);
  for (const a of P.armi) P.colpi[a] = capienza(a); cambia(P.arma); annuncia('inizio', { P }); $('#schizzi').replaceChildren(); $('#buio').style.opacity = 0; if (scelta !== 'tesoro') Mi.buttaTesoro(); for (const v of varchi) { v.m.visible = !P.sfida || Casa.app; v.pronto = 0; v.occupato = false; } R.compile(scena, camera); /* lampadina e forziere pronti da subito, niente scatti a meta' partita */ avanti();
}
F.collega({ P: () => P }); Im.collega({ P: () => P }); Ra.collega({ avviso: (...a) => avviso(...a), orecchio: p => orecchio(p), punti: n => punti(n), varchi: () => K.varchi, chiamaOro: x => Regia.dorato(P, K, x) }); su('impresa', ({ testo }) => avviso('Impresa fatta!', testo, 1.6, true));
St.collega({ P: () => P, avviso: (...a) => avviso(...a), punti: n => punti(n), orecchio: p => orecchio(p), varchi: () => varchi, cambia: a => cambia(a), scheda, gioca: id => gioca(id), get K() { return K; } });
const avanti = () => P.mis ? fase() : ondata();
function fase() { const [t, s] = Mi.iniziaFase(P); Regia.avvia(P, P.mis.sacchi[P.fase - 1]); annuncia('ondata', { n: P.ondata, P }); stato = 'gioco'; classe('gioca'); scheda(''); if (!P.buio) $('#buio').style.opacity = 0; avviso(t, P.fase === 1 && !Pr.dati.partite ? sensori.vero ? 'Punta col telefono e tocca per sparare' : 'Trascina per mirare, poi premi Spara' : s, 2.8); suona('via'); disegna(); }
const K = { dir, get varchi() { const L = varchi.filter(v => v.m.visible); for (const v of tuttiVarchi) if (v.suo && v.fisso && v.m.visible) L.push(v); return L; }, orecchio: p => orecchio(p), avviso: (...a) => avviso(...a),
  dove: T => Mi.dove(P, T), ritmo: () => Mi.ritmo(P), seme: f => P.sfida ? Mi.conSeme(`${P.sfida.data}/${P.ondata}/${P.chiamati = (P.chiamati || 0) + 1}`, f) : f() };
function fuori() { camera.getWorldDirection(dir); P.attesa = 0; return Regia.passo(P, 0, K); } // fa partire subito il prossimo
function dirige(dt) { // vero quando l'ondata e' finita
  camera.getWorldDirection(dir); const h = mirato(ARMI[P.arma].cono || ARMI[P.arma].guida || 0); $('#mira').classList.toggle('su', !!h); M.fissa(P.cadT > 0 || !h ? null : h.m, dt * tempo.scala); return Regia.passo(P, dt, K);
}
function addenta(m) { // il granchio non morde: ruba meta' dei colpi e scappa
  const c = P.colpi[P.arma]; if (m.tipo === 'crab' && c > 1 && !P.ricT) { const n = Math.ceil(c / 2); P.colpi[P.arma] -= n; M.fuggi(m, n, K.varchi); annuncia('rubato', { m, colpi: n }); avviso('Al ladro!', 'Fermalo prima che entri nel varco', 1.4); vibra(40); disegna(); return; } ferita(Math.round(m.T.danno * m.dm), m.T.tinta);
}
su('a-terra', () => { if (!P.visti.has('terra') && avviso('Non è finita!', 'Colpiscilo mentre è a terra o si rialza', 1.8)) P.visti.add('terra'); });
su('sfonda', ({ v }) => suona('sfonda', orecchio(v.pos)));
// --- sparare
function ripresi(m) { P.colpi[P.arma] = capienza(P.arma); P.ricT = 0; punti(80); suona('restituisce'); avviso('Colpi ripresi!', 'Caricatore pieno', 1); annuncia('ripreso', { m }); }
const tiro = m => { const p = daOcchio(m.pos), a = p.dot(dir); if (a < .1 || !M.mirabile(m)) return null; if (Pi.pianta.usa && Pi.coperto(dir, a) && (!ARMI[P.arma].cono || Pi.nascosto(tmp2.copy(m.pos).setY(m.pos.y + m.T.alt * .35)))) return null; /* c'e' un mobile davanti */ const d = Math.sqrt(Math.max(0, p.lengthSq() - a * a)); return { a, d, r: m.r * .95 + .03 * a }; };
function mirato(cono = 0) { let b = null; for (const m of M.vivi) { const h = tiro(m); if (h && h.d < h.r + cono * h.a && (!b || h.a < b.a)) b = { ...h, m }; } for (const p of M.palle) { const q = daOcchio(p.g.position), a = q.dot(dir); if (a < .1) continue; const d = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if (d < (p.r || .17) + .04 * a + cono * a && (!b || a < b.a)) b = { a, d, p }; }
  for (const o of Mi.bersagli) { const q = daOcchio(o.pos), a = q.dot(dir); if (a < .1) continue; const d = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if (d < o.r + .02 * a + cono * a * .5 && (!b || a < b.a)) b = { a, d, o }; } return b; }
function preso(h, A, quota = 1) {
  if (h.o) { suona('colpito', orecchio(h.o.pos), .4); h.o.botta(A.danno * (A.cono ? 1.6 : A.porta || 1) * P.danno * (P.forza[A.chi || P.arma] || 1) * quota); return; }
  if (h.p?.cosa) { const c = h.p.cosa, mano = h.p.inMano; M.spacca(h.p); M.toglipalla(h.p); suona(c === 'maiale' ? 'oink' : c === 'pozione' ? 'bolla' : 'beccato', orecchio(h.p.g.position)); punti(mano ? 150 : 60); if (c === 'maiale' && !mano) { P.vita = Math.min(P.max, P.vita + 4); avviso('Oink!', 'Maialino liberato, +4 vita', 1, true); disegna(); } return; }
  if (h.p) { W.schizza(h.p.g.position, h.p.tinta, 8, 1.6, .025); M.toglipalla(h.p); suona('colpito', orecchio(tmp.copy(dir).multiplyScalar(h.a)), 1.5); punti(25); return; }
  const m = h.m; if (M.para(m)) { M.parato(m); if (!P.visti.has('para')) { P.visti.add('para'); avviso('Para tutto!', 'Aspetta la bocca aperta o dagli un pugno', 1.8); } return; }
  // cr: 0 corpo, 1 punto debole, 2 punto debole scoperto
  const cr = M.critico(m, dir, A.cono), spia = m.stato === 'spia', da = A.danno * P.danno * (P.forza[A.chi || P.arma] || 1) * quota * Math.min(A.tetto || 9, M.MOLT[cr]) * (spia ? 1.5 : 1); suona(cr > 1 ? 'critico' : 'colpito', orecchio(m.pos), cr); annuncia('colpito', { m, centro: cr > 0, critico: cr > 1, danno: da }); if (cr > 1) { W.schizza(m.pos, 0xffd21f, 8, 3, .02); punti(20); }
  if (spia && !m.beccato) { m.beccato = true; punti(100); suona('beccato'); avviso('Beccato!', '', .8, true); annuncia('beccato', { m }); }
  if (M.colpisci(m, da, dir, A.spinta || (A.cono ? .7 : .22), cr)) morto(m);
}
const punti = n => { const q = P.sfida?.amico?.punti, sotto = P.punti <= q; P.punti += Math.round(n * P.moltiplica * (1 + Math.min(20, P.combo) * .1)); if (q && sotto && P.punti > q && stato === 'gioco') { avviso('L\'hai superato!', 'Adesso sei in testa tu', 1.8); suona('beccato'); } };
function morto(m) { P.uccisi++; P.combo++; P.comboT = 4.5; punti(m.T.punti); suona('muore', orecchio(m.pos)); annuncia('morto', { m, P, ultimo: !P.coda.length && !M.vivi.some(q => q !== m && q.stato !== 'muore') }); if (m.bottino) ripresi(m); if (m.T.capo) { P.vita = Math.min(P.max, P.vita + 30); avviso(m.T.nome + ' sconfitto!', '+30 vita'); } }
function spara() {
  const A = ARMI[P.arma]; if (P.cadT > 0 || P.ricT > 0) return; if (P.colpi[P.arma] <= 0) { suona('vuoto'); ricarica(); P.cadT = .25; return; }
  P.colpi[P.arma]--; P.cadT = A.cad / P.cad; if (!A.guida) P.sparati++; P.rinculo = 1; annuncia('sparo', { arma: P.arma }); suona(P.arma); camera.getWorldDirection(dir); vibra(A.cono ? 45 : 18);
  const canna = dallaCanna(camera, tmp).clone(); W.lampo.position.copy(canna); W.lampo.intensity = 9;
  if (A.guida) Ba.lancia(mirato(A.guida), dir); /* il maialino conta come colpo sparato quando scoppia */
  else if (A.cono) { let n = 0; for (const m of [...M.vivi]) { const h = tiro(m); if (h && h.d < h.r + A.cono * h.a) { n++; preso({ ...h, m }, A, Math.max(.35, Math.min(1, 1.9 / h.a))); } } for (const p of [...M.palle]) { const q = daOcchio(p.g.position); if (q.angleTo(dir) < .2) preso({ p, a: q.length(), d: 0 }, A); } const o = !n && mirato(A.cono); if (o?.o) { n++; preso(o, A, Math.max(.35, Math.min(1, 1.9 / o.a))); } if (n) { P.presi++; botta(); } for (let i = 0; i < 6; i++) { const d = dir.clone().add(tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(A.cono * 1.6)).normalize(); W.scia(canna, n ? d.multiplyScalar(3).add(camera.position) : W.crepa(d)); } }
  else { const h = mirato(); const scia = A.scia || W.scia; if (h) { P.presi++; scia(canna, dir.clone().multiplyScalar(h.a).add(camera.position)); preso(h, A); botta(); } else scia(canna, W.crepa(dir)); }
  if (P.colpi[P.arma] <= 0) ricarica(); disegna();
}
let bT = 0; const botta = () => { $('#mira').classList.add('preso'); bT = .09; };
Ba.collega({ preso, botta, orecchio, dir }); const capienza = a => Math.round(ARMI[a].colpi * P.cari); function ricarica() { if (P.ricT > 0 || P.colpi[P.arma] >= capienza(P.arma)) return; P.ricT = P.ricD = 1.05 / P.ricVel; suona('ricarica'); disegna(); }
function cambia(a) { P.arma = a; P.ricT = 0; P.cadT = .25; suona('tasto'); disegna(); }
function pugno() { if (P.pugnoT > 0) return; P.pugnoT = P.pugnoOgni; P.colpo = 1; suona('pugno'); camera.getWorldDirection(dir); let n = 0; for (const m of [...M.vivi]) { if (m.stato === 'esce' || m.stato === 'muore') continue; if (Math.hypot(m.pos.x, m.pos.z) < 2.1 && tmp.copy(m.pos).setY(0).normalize().dot(tmp2.copy(dir).setY(0).normalize()) > .35) { n++; if (M.colpisci(m, P.pugno * P.danno, dir, 1.6)) morto(m); } } if (Co.pugno(dir, P.pugno * P.danno)) n++; if (n) { botta(); punti(20 * n); } disegna(); }
function bomba() { if (P.bombe <= 0) return; P.bombe--; suona('bomba'); annuncia('bomba', { P }); $('#male').style.boxShadow = 'inset 0 0 300px 200px #fff'; P.male = 1; for (const p of [...M.palle]) M.toglipalla(p); for (const m of [...M.vivi]) if (m.stato !== 'muore' && M.colpisci(m, 8 * P.danno, dir, 1.5)) morto(m); for (const o of [...Mi.bersagli]) if (o.max) o.botta(8 * P.danno); disegna(); }
function ferita(n, tinta) { if (stato !== 'gioco') return; P.vita -= n; P.combo = 0; annuncia('ferita', { danno: n, P }); P.male = 1; $('#male').style.boxShadow = ''; suona('morso'); dolore(n); macchia(tinta); if (P.vita <= 0) { P.vita = 0; if (!duo.caduta()) perso(); } disegna(); }
function macchia(tinta) { const c = '#' + new THREE.Color(tinta).getHexString(), box = $('#schizzi'); for (let i = 0; i < 5; i++) { const e = document.createElement('i'), s = 26 + Math.random() * 70, bx = Math.random() < .5; /* solo ai bordi: in mezzo serve vedere */ e.style.cssText = `left:${bx ? Math.random() < .5 ? -4 : 86 : Math.random() * 90}%;top:${bx ? 10 + Math.random() * 60 : Math.random() < .5 ? -3 : 84}%;width:${s}px;height:${s * (.8 + Math.random() * .5)}px;background:${c};opacity:.65`; box.append(e); setTimeout(() => { e.style.opacity = 0; e.style.transform = 'translateY(90px) scaleY(1.7)'; }, 350); setTimeout(() => e.remove(), 3100); } }
// --- premi tra un'ondata e l'altra
const PREMI = [
  ['Mitra', 'Spara a raffica tenendo premuto', q => q.ondata >= 1 && !q.armi.includes('mitra'), q => { q.armi.push('mitra'); q.colpi.mitra = capienza('mitra'); cambia('mitra'); }, 9],
  ['Fucile a pompa', 'Colpisce tutti quelli davanti e li spinge via', q => q.ondata >= 2 && !q.armi.includes('fucile'), q => { q.armi.push('fucile'); q.colpi.fucile = capienza('fucile'); cambia('fucile'); }, 9],
  ['Cura', 'Recuperi 50 punti vita', q => q.vita < q.max * .8, q => { q.vita = Math.min(q.max, q.vita + 50); }, 5], ['Colpi pesanti', 'Danno +25% con tutte le armi', () => true, q => { q.danno *= 1.25; }, 3], ['Grilletto veloce', 'Spari il 20% più in fretta', q => q.cad < 2, q => { q.cad *= 1.2; }, 3],
  ['Caricatore grande', 'Il 40% di colpi in più', q => q.cari < 2.6, q => { q.cari *= 1.4; for (const a of q.armi) q.colpi[a] = capienza(a); }, 2], ['Mani svelte', 'Ricarichi il 40% più in fretta', q => q.ricVel < 2.5, q => { q.ricVel *= 1.4; }, 2], ['Corazza', 'Vita massima +25', () => true, q => { q.max += 25; q.vita += 25; }, 2], ['Bomba', 'Una in più: colpisce tutta la casa', q => q.bombe < 3, q => { q.bombe++; }, 3] ];
function vinta() { P.superate++; if (P.mis ? P.fase >= Mi.FASI : P.sfida && P.ondata >= Mi.ONDATE_SFIDA) { trionfo(); return; } P.sfida ? Mi.conSeme(`${P.sfida.data}/${P.ondata}/premi`, premia) : premia(); }
function premia() { stato = 'premio'; $('#buio').style.opacity = 0; P.buio = false; tasto = false; suona('premio'); punti(200 * P.ondata); annuncia('ondata-finita', { n: P.ondata, P }); disegna();
  P.rilanci = 0; const p = P, apri = (minimo = 0, scherzo = null) => { stato = 'premio'; tasto = false; F.prepara({ ...conRilancio(minimo), scherzo, titolo: P.mis ? `Fase ${P.fase} di ${Mi.FASI} superata` : `Ondata ${P.ondata} superata`, testo: `${P.id === 'infinita' && Mi.SOGLIE.includes(P.superate) ? 'Hai preso una stella! ' : ''}Colpisci il forziere tre volte!` }); setTimeout(() => { if (stato === 'premio' && P === p) scheda('premio'); }, 900); };
  if (P.sfida || P.id === 'duo' || P.mis?.storia || !Co.prova(P, apri)) apri(); }
// da soli si puo' pagare per buttare il premio e avere un altro forziere. via = i premi gia' buttati in questa ondata
function conRilancio(minimo, via = []) { const q = pesca(minimo, via); if (P.sfida || P.id === 'duo') return q; return { ...q, rilancia: { costo: Pr.costoRilancio(P), monete: Pr.dati.monete, fatto: () => { if (!Pr.rilancia(P)) { q.fatto(); return; } F.prepara({ ...conRilancio(minimo, [...via, q.nome]), testo: 'Un altro forziere: colpiscilo tre volte!' }); } } }; }
// un premio a caso, di grado almeno "minimo" se ce n'e'. La carta e' pronta per F.prepara
function pesca(minimo = 0, via = []) {
  let dispo = PREMI.filter(p => p[2](P) && !P.sfida?.regola.vieta?.includes(p[0]) && !via.includes(p[0])); if (!dispo.length) return pesca(minimo, via.slice(-1)); while (minimo && !dispo.some(p => (F.RARI[p[0]] || 0) >= minimo)) minimo--; const alti = dispo.filter(p => (F.RARI[p[0]] || 0) >= minimo); if (alti.length) dispo = alti; let r = Math.random() * dispo.reduce((s, p) => s + p[4], 0), i = 0; while ((r -= dispo[i][4]) > 0 && i < dispo.length - 1) i++; const q = dispo[i];
  return { g: F.RARI[q[0]] || 0, nome: q[0], cosa: q[1], simbolo: q[0], tasto: 'Lo prendo', fatto: () => { q[3](P); duo.poi(avanti); }, no: () => duo.poi(avanti) };
}
function perso() { zittisci(); stato = 'fine'; tasto = false; $('#buio').style.opacity = 0; suona('fine'); conclusione(false); }
function trionfo() { zittisci(); stato = 'fine'; tasto = false; $('#buio').style.opacity = 0; annuncia('ondata-finita', { n: P.ondata, P }); punti(1000); suona('vittoria'); camera.getWorldDirection(dir); for (const [i, c] of [0xb6f000, 0xff4a2e, 0xffc62e, 0xfff6df].entries()) W.schizza(tmp.copy(dir).multiplyScalar(2).add(camera.position).add(tmp2.set((i - 1.5) * .5, .5, 0)), c, 30, 3, .04); conclusione(true); }
function conclusione(vince) { // conti, novita' e invito a rigiocare
  const id = P.id, stelle = P.mis ? vince ? P.mis.quanteStelle(P) : 0 : id === 'infinita' ? Mi.stelleInfinita(P.superate) : 0; if (vince) annuncia('vittoria', { P, id, stelle }); annuncia('fine', { P, vinta: vince }); const novita = Pr.chiudi(P, { id, vinta: vince, stelle }), controAmico = Am.esito(P), k = Pr.ORDINE.indexOf(id), dopo = Pr.ORDINE[k + 1], successiva = k >= 0 && dopo && (vince || novita.some(x => x.che === 'missione')) && Pr.aperta(dopo) && !Pr.dati.stelle[dopo] ? dopo : P.mis?.storia && vince ? St.dopoDi(id) : null;
  disegna(); const p = P; setTimeout(() => { if (stato !== 'fine' || P !== p) return; if (P.mis?.storia && vince) classe(''); St.finale(P, vince, () => { if (stato !== 'fine' || P !== p) return; const conti = () => { if (stato !== 'fine' || P !== p) return; novita.push(...Lv.avanzati(P)); Sc.racconta(P, { id, vinta: vince, stelle, novita, successiva, controAmico }); classe(''); scheda('fine'); }; if (!P.forziere) { conti(); return; } const dono = vince && id === 'strega' ? Ba.forziere(P) : Pr.forziere(P); if (dono.novita) novita.push(dono.novita);
    F.prepara({ titolo: vince ? 'Missione compiuta!' : 'Ti sei battuto bene!', testo: 'Il tuo forziere: colpiscilo tre volte!', veste: 'reale', ...dono, tasto: 'Prendi', fatto: conti }); classe(''); scheda('premio'); }); }, vince ? 1700 : 1100);
}
// --- quello che si legge sullo schermo
function disegna() { if (!P) return; $('#vita i').style.width = P.vita / P.max * 100 + '%'; $('#vita i').style.background = P.vita < P.max * .3 ? 'var(--rosso)' : ''; $('#colpi').textContent = P.ricT > 0 ? 'Ricarica…' : P.colpi[P.arma]; $('#colpi').style.fontSize = P.ricT > 0 ? '18px' : ''; $('#armaN').textContent = ['pistola', 'mitra', 'fucile'].includes(P.arma) && P.mis?.storia ? Ca.nome() : ARMI[P.arma].nome; $('#punti').textContent = P.punti.toLocaleString('it'); $('#combo').textContent = P.combo > 1 ? `x${P.combo}` : ''; obiettivo(); $('#bomba').textContent = `Bomba (${P.bombe})`; $('#bomba').style.display = P.bombe ? '' : 'none'; $('#cambia').style.display = P.armi.length > 1 ? '' : 'none'; $('#pugno').style.opacity = P.pugnoT > 0 ? .45 : 1;
  const c = M.vivi.find(m => m.T.capo && m.stato !== 'muore') || Co.capo(); $('#capo').style.display = c ? 'block' : 'none'; $('#hud').classList.toggle('conCapo', !!c); document.body.toggleAttribute('data-capo', !!c); $('#colpi').style.color = P.ricT > 0 || P.colpi[P.arma] > capienza(P.arma) * .25 ? '' : '#ff8a70'; if (c) { $('#capo span').textContent = c.T.nome; $('#capo i').style.width = Math.max(0, c.vita / c.max * 100) + '%'; } }
// l'obiettivo resta sempre scritto: che cosa fare e quanto manca
function obiettivo() {
  const n = P.coda.length + M.vivi.filter(m => m.stato !== 'muore' && !m.T.piccolo && !m.oro).length, co = Co.testo(), [t, q] = co || (P.mis ? P.mis.testo(P) : [n ? `Ondata ${P.ondata}, ne restano ${n}` : `Ondata ${P.ondata} superata`, 1 - n / Math.max(1, P.tot)]), due = co ? null : P.mis?.secondo?.(P); $('#ob1').textContent = t; const b = $('#obiettivo .barra'); b.firstChild.style.width = q * 100 + '%'; b.classList.toggle('poca', co ? !!co[2] : P.id === 'tesoro' && q < .4); $('#ob2').style.display = due ? '' : 'none'; if (due) { $('#ob2 span').textContent = due[0]; $('#ob2 i').style.width = due[1] * 100 + '%'; }
  const soglia = Mi.SOGLIE.find(s => s > P.superate); $('#ond').textContent = P.mis ? `Fase ${P.fase} di ${Mi.FASI}` : P.sfida ? P.sfida.amico?.punti ? P.punti > P.sfida.amico.punti ? 'Sei in testa!' : `Da battere: ${P.sfida.amico.punti.toLocaleString('it')}` : `Sfida, ${P.ondata} di ${Mi.ONDATE_SFIDA}` : P.id === 'duo' ? 'In due' : soglia ? `Stella all'ondata ${soglia}` : 'Senza fine'; $('#mon').innerHTML = `<i class="moneta"></i>${P.monete}`;
}
// varchi da chiudere, tesoro e lampadine: rombi sul radar e una freccia verso il piu' vicino fuori campo
const frecciaM = document.createElement('div'); frecciaM.className = 'freccia'; frecciaM.innerHTML = '<svg viewBox="0 0 34 34" style="width:46px;height:46px;left:-23px;top:-23px"><path d="M4 3l26 14L4 31l7-14z" fill="currentColor" stroke="#0c1a17" stroke-width="2"/></svg>'; $('#frecce').append(frecciaM);
function segnali() {
  const yaw = Math.atan2(dir.x, -dir.z); let c = null, visto = false;
  for (const s of Mi.segnali) { const r = Math.hypot(s.pos.x, s.pos.z), a = Math.atan2(s.pos.x, -s.pos.z) - yaw, l = Math.min(78, r * 21), x = Math.sin(a) * l, y = -Math.cos(a) * l; gr.fillStyle = s.colore; gr.strokeStyle = '#0c1a17'; gr.lineWidth = 3; gr.beginPath(); gr.moveTo(x, y - 13); gr.lineTo(x + 11, y); gr.lineTo(x, y + 13); gr.lineTo(x - 11, y); gr.closePath(); gr.fill(); gr.stroke();
    const q = bordo(s.pos, true); if (!q) visto = true; else if (!c || r < c.r) c = { r, s, l: q }; }
  if (visto) c = null; frecciaM.style.display = c ? 'block' : 'none'; if (c) { frecciaM.style.color = c.s.colore; metti(frecciaM, c.l, .8); }
}
const gr = $('#radar').getContext('2d'), frecce = Array.from({ length: 4 }, () => { const d = document.createElement('div'); d.className = 'freccia'; d.innerHTML = '<svg viewBox="0 0 34 34"><path d="M8 4l18 13L8 30l5-13z" fill="currentColor" stroke="#0c1a17" stroke-width="3" paint-order="stroke"/></svg><b></b>'; $('#frecce').append(d); return d; });
// dove mettere una freccia: niente se si vede bene, altrimenti il lato (0 destra, 1 sinistra, 2 su, 3 giu') in una fascia lontana da arma e tasti
const GIRI = [0, Math.PI, -Math.PI / 2, Math.PI / 2], lati = GIRI.map(() => ({ n: 0, r: 0, l: null })), stringi = (x, a, b) => Math.max(a, Math.min(b, x));
function bordo(p, basta = false) { quadro.copy(p).sub(camera.position).applyQuaternion(inv); const fy = Math.tan(camera.fov * Math.PI / 360), dietro = quadro.z > -.1, x = dietro ? (quadro.x < 0 ? -9 : 9) : -quadro.x / quadro.z / fy / camera.aspect, y = dietro ? 0 : -quadro.y / quadro.z / fy; if (Math.abs(x) <= 1 && y <= 1 && y > (basta ? -1 : -.8)) return null; return { k: Math.abs(x) > 1 && Math.abs(x) >= Math.abs(y) ? x > 0 ? 0 : 1 : y > 0 ? 2 : 3, x, y }; }
function metti(e, l, largo, scala = 1) { const w = innerWidth, h = innerHeight, k = l.k, x = k < 2 ? (k ? -1 : 1) * (w * (w > h ? .33 : .41) * largo) : stringi(l.x * w * .5, -w * .3, k === 3 ? w * .04 : w * .3), y = k < 2 ? stringi(-l.y * h * .5, -h * .16, h * .04) + (largo < 1 ? -34 : 0) : k === 2 ? -h * .18 : h * .16; e.style.transform = `translate(${x}px,${y}px) rotate(${GIRI[k]}rad) scale(${scala})`; }
// con la mappa il radar mostra la stanza vera
function pareti(yaw) { if (!Pi.attiva()) return; const c = Math.cos(yaw), s = Math.sin(yaw), T = (x, z) => [(x * c + z * s) * 21, (z * c - x * s) * 21]; gr.save(); gr.beginPath(); gr.arc(0, 0, 88, 0, 7); gr.clip(); gr.lineJoin = 'round'; gr.beginPath(); Pi.pianta.angoli.forEach((a, i) => gr[i ? 'lineTo' : 'moveTo'](...T(a.t.x, a.t.z))); gr.closePath(); gr.strokeStyle = 'rgba(182,240,0,.65)'; gr.lineWidth = 4; gr.stroke(); gr.fillStyle = 'rgba(53,200,255,.4)'; for (const m of Pi.pianta.mobili) { gr.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => gr[i ? 'lineTo' : 'moveTo'](...T(m.c.x + m.ux * u * m.w / 2 + m.vx * v * m.d / 2, m.c.z + m.uz * u * m.w / 2 + m.vz * v * m.d / 2))); gr.closePath(); gr.fill(); } gr.restore(); }
function radar() { camera.getWorldDirection(dir); const yaw = Math.atan2(dir.x, -dir.z); gr.setTransform(1, 0, 0, 1, 0, 0); gr.clearRect(0, 0, 184, 184); gr.translate(92, 92); gr.fillStyle = 'rgba(8,18,15,.72)'; gr.beginPath(); gr.arc(0, 0, 89, 0, 7); gr.fill(); gr.strokeStyle = 'rgba(255,246,223,.35)'; gr.lineWidth = 2; gr.stroke(); gr.fillStyle = 'rgba(182,240,0,.2)'; gr.beginPath(); gr.moveTo(0, 0); gr.arc(0, 0, 90, -Math.PI / 2 - .5, -Math.PI / 2 + .5); gr.fill(); gr.fillStyle = '#fff6df'; gr.beginPath(); gr.arc(0, 0, 5, 0, 7); gr.fill(); pareti(yaw); for (const f of lati) { f.n = 0; f.r = 1e3; }
  for (const m of M.vivi) { if (m.stato === 'muore') continue; const a = Math.atan2(m.pos.x, -m.pos.z) - yaw, r = Math.min(80, Math.hypot(m.pos.x, m.pos.z) * 21), vicino = r < 42; gr.fillStyle = vicino ? '#ff4a2e' : '#b6f000'; gr.beginPath(); gr.arc(Math.sin(a) * r, -Math.cos(a) * r, m.T.capo ? 13 : 8, 0, 7); gr.fill();
    const l = bordo(m.pos); if (l) { const f = lati[l.k]; f.n++; if (r < f.r) { f.r = r; f.l = l; } } }
  for (let k = 0; k < 4; k++) { const f = lati[k], e = frecce[k]; e.style.display = f.n ? 'block' : 'none'; if (f.n) { e.style.color = f.r < 42 ? 'var(--rosso)' : 'var(--melma)'; metti(e, f.l, 1, f.r < 42 ? 1.35 : 1); const q = f.n > 1 ? f.n : ''; if (e.lastChild.textContent !== String(q)) e.lastChild.textContent = q; e.lastChild.style.transform = `rotate(${-GIRI[k]}rad)`; } } }
// la luce dei mostri segue quella della stanza vera
const spia = document.createElement('canvas'); spia.width = spia.height = 8; const gs = spia.getContext('2d', { willReadFrequently: true }); let luceT = 0;
function luce(dt) { if (Casa.app) { const f = .5 + Math.min(1, sensori.ar.luce * .75) * .75, k = Math.min(1, dt * 1.5); W.cielo.intensity += (2.1 * f - W.cielo.intensity) * k; W.sole.intensity += (1.7 * f - W.sole.intensity) * k; return; } if ((luceT -= dt) > 0 || !sensori.video || video.readyState < 2) return; luceT = .4; gs.drawImage(video, 0, 0, 8, 8); const d = gs.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const l = (r + g + b) / 3 / 64 / 255, k = Math.max(r, g, b, 1); W.cielo.color.lerp(new THREE.Color(.5 + .5 * r / k, .5 + .5 * g / k, .5 + .5 * b / k), .3); const f = .5 + Math.min(1, l * 1.5) * .75; W.cielo.intensity += (2.1 * f - W.cielo.intensity) * .3; W.sole.intensity += (1.7 * f - W.sole.intensity) * .3; }
// --- giro principale
const posaMenu = []; function menu() { stato = 'menu'; togliFissati(); Mi.pulisci(); Mi.buttaTesoro(); tempo.scala = 1; annuncia('menu'); resta.set(0, 0, 0); if (sensori.video && Pi.pianta.chiusa) W.stanza.position.set(0, 0, 0); else scorre(W.stanza.position.x, W.stanza.position.z); Pi.pianta.usa = false; Pi.spegniLinee(); classe(''); scheda('menu'); M.pulisci(); for (const v of varchi) v.m.visible = false; const r = Pr.dati; $('#rec').textContent = r.punti ? `Record: ${r.punti.toLocaleString('it')} punti, ondata ${r.ondata}` : ''; Sc.menuPronto(); if (!posaMenu.length) E.POSE.forEach(([t, x, y, z, a]) => { const m = M.crea(t); m.pos.set(x, y, z); m.ombra.visible = false; if (m.coperchio) m.coperchio.visible = false; M.anima(m, a); posaMenu.push(m); }); for (const m of posaMenu) scena.add(m.g); E.copertina(posaMenu); }
const viaMenu = () => { E.copertina(null); for (const m of posaMenu) scena.remove(m.g); };
function misura() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); camera.aspect = camMani.aspect = w / h; camMani.fov = w < h ? 56 : 36; camMani.updateProjectionMatrix(); }
addEventListener('resize', misura); video.addEventListener('resize', misura); misura();
// se il telefono lascia la pagina spostata o di un'altra misura (tastiera, permessi, giro dello schermo) si rimette a posto da sola
let storto = 0; setInterval(() => {
  if (document.hidden || /INPUT/.test(document.activeElement?.tagName) && !document.activeElement.readOnly) return; const w = R.getPixelRatio(); if (Math.abs(tela.width - Math.floor(innerWidth * w)) > 1 || Math.abs(tela.height - Math.floor(innerHeight * w)) > 1) misura();
  const v = window.visualViewport, su = Math.abs(scrollY) + Math.abs(document.body.scrollTop) + Math.abs(v?.offsetTop || 0); if (su < 2) { storto = 0; return; } if (storto++ > 3) return; scrollTo(0, 0); document.body.scrollTop = 0; const m = $('meta[name=viewport]'), c = m.content; m.content = c.replace('viewport-fit=cover', 'viewport-fit=auto'); requestAnimationFrame(() => { m.content = c; misura(); });
}, 700);
// ogni passo contato porta avanti di mezzo metro abbondante, nella direzione in cui si guarda
const scorre = (x, z) => { W.sposta(x, z); Ma.sposta(x, z); M.sposta(x, z); Ba.sposta(x, z); Co.sposta(x, z); };
const PASSO = .58, resta = new THREE.Vector3(); let visti = 0;
function cammina(dt) {
  if (sensori.passi > visti) { camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() > .04 && stato !== 'menu') resta.addScaledVector(tmp.normalize(), PASSO * Math.min(3, sensori.passi - visti)); visti = sensori.passi; }
  if (resta.lengthSq() < 1e-6) return; const k = Math.min(1, dt * 5); let x = resta.x * k, z = resta.z * k; resta.x -= x; resta.z -= z; if (!sensori.video) { const s = W.stanza.position, l = 3.6; x = Math.max(-l, Math.min(l, x - s.x)) + s.x; z = Math.max(-l, Math.min(l, z - s.z)) + s.z; } scorre(x, z);
}
// girandosi il telefono non ruota su se stesso: gira intorno al corpo, tenuto a braccia piegate
const BRACCIA = .33, davanti = new THREE.Vector3(0, 0, -BRACCIA), prima = new THREE.Quaternion();
function braccia() { if (!sensori.vero || Casa.app || stato === 'menu') return; camera.getWorldDirection(tmp); tmp.y = 0; if (tmp.lengthSq() < .06) return; tmp.normalize().multiplyScalar(BRACCIA); const x = tmp.x - davanti.x, z = tmp.z - davanti.z; davanti.copy(tmp); scorre(x, z); }
function giro(t) {
  requestAnimationFrame(giro); const dt = Math.min(.05, (t - ultimoT) / 1000 || .016); ultimoT = t; const fov = stato === 'menu' ? 58 : campo(video, innerWidth, innerHeight); if (Math.abs(camera.fov - fov) > .05 || camera.vecchio !== camera.aspect) { camera.fov = fov; camera.vecchio = camera.aspect; camera.updateProjectionMatrix(); }
  if (stato === 'menu') { camera.quaternion.identity(); for (const m of posaMenu) m.mix.update(dt); } else leggi(camera.quaternion); inv.copy(camera.quaternion).invert(); W.stanza.visible = !sensori.video || stato === 'menu'; avDa += dt; if (avT > 0 && (avT -= dt) <= 0) { if (avDopo) mostraAvviso(...avDopo); else zittisci(); } if (bT > 0 && (bT -= dt) <= 0) $('#mira').classList.remove('preso');
  W.segno.visible = stato === 'porte'; if (Casa.app) Casa.passo(camera, stato === 'menu', scorre); else { cammina(dt); braccia(); } Mi.scorri(); if (stato !== 'menu' && !Casa.app) { const v = 2 * Math.acos(Math.min(1, Math.abs(prima.dot(camera.quaternion)))) / dt; prima.copy(camera.quaternion); const A = ancorati(); fotografa(A, video, camera, v); aggancia(A, video, camera, v); assesta(A, dt, scorre); }
  Pi.passo(dt, (stato === 'mappa' && Ma.inCorso()) || (stato === 'porte' && Pi.pianta.chiusa) || (stato === 'gioco' && P.tempo < 1.4 && Pi.pianta.usa), tuttiVarchi); if (stato === 'mappa') Ma.guida(dt);
  if (stato === 'porte') { W.segno.visible = !Pi.pianta.chiusa; camera.getWorldDirection(dir); W.mettiSegno(W.puntoDaMira(dir)); Mi.guidaTesoro(); }
  if (P && ['gioco', 'premio', 'fine'].includes(stato)) {
    P.tempo += dt; for (const k of ['cadT', 'pugnoT']) P[k] = Math.max(0, P[k] - dt); if (P.ricT > 0 && (P.ricT -= dt) <= 0) { P.ricT = 0; P.colpi[P.arma] = capienza(P.arma); disegna(); } if (P.comboT > 0 && (P.comboT -= dt) <= 0) { P.combo = 0; disegna(); } P.male = Math.max(0, P.male - dt * 1.7); $('#male').style.opacity = Math.max(P.male, P.vita < P.max * .3 && stato === 'gioco' ? .35 + .2 * Math.sin(P.tempo * 6) : 0);
    for (const v of varchi) if (v.pronto) v.pronto = Math.max(0, v.pronto - dt);
    if (stato === 'gioco') { if (P.buioT > 0 && (P.buioT -= dt) <= 0 && P.buio) { suona('buio'); $('#buio').style.opacity = 1; } if (tasto) spara(); if (P.vita < P.max * .3 && (P.cuore -= dt) <= 0) { P.cuore = .9; suona('cuore'); } if (dirige(dt) && !P.mis?.aspetta?.(P) && !Co.attivo() && duo.finita()) vinta(); }
    if (stato === 'gioco' && !Co.attivo()) { Mi.passo(P, dt); P.sfida?.regola.passo?.(P); }
    Ba.passo(dt * tempo.scala, P, stato === 'gioco');
    if (stato !== 'premio') M.passo((stato === 'fine' ? dt * .35 : dt) * tempo.scala, { orecchio, morde: addenta, rientra: (m, perche) => { if (stato === 'gioco') Regia.rientra(P, m, perche); }, evoca: m => { if (stato === 'gioco') { avviso(m.atto > 2 ? 'È furioso!' : 'Si arrabbia!', 'Chiama aiuto', 1.4); Regia.evoca(P, K, m); } }, pipistrello: (v, fra) => { if (stato === 'gioco') Regia.pipistrello(P, K, v, fra); }, palla: p => { suona(p.cosa === 'maiale' ? 'oink' : 'colpito', null, 0); ferita(p.danno, p.tinta); if (p.cosa === 'pozione') for (let i = 0; i < 3; i++) macchia(p.tinta); } }); Mi.dopo(P); Ra.passo(dt * tempo.scala, P, stato === 'gioco' && !Co.attivo()); Co.passo(stato === 'fine' ? dt * .6 : dt); St.passo(dt, P); if (stato === 'gioco') Ca.passo(dt); if (stato === 'gioco') { radar(); segnali(); if ((P.hudT = (P.hudT || 0) - dt) <= 0) { P.hudT = .2; disegna(); } }
  }
  if (stato !== 'pausa') { W.passo(dt * tempo.scala); E.passo(dt, R); luce(dt); } musica(P?.ondata || 1, stato === 'gioco');
  R.clear(); R.render(scena, camera); Casa.disegnato();
  if (P && stato === 'gioco') { P.rinculo = Math.max(0, P.rinculo - dt * 9); P.colpo = Math.max(0, (P.colpo || 0) - dt * 4); passoArma(dt, P, capienza(P.arma), camera, innerWidth < innerHeight); R.clearDepth(); R.render(mani, camMani); }
  if (Sg.passo(dt, innerWidth, innerHeight, stato === 'menu')) { R.clearDepth(); R.render(Sg.scena, Sg.cam); } // il forziere da aprire, sopra a tutto
  else if (Ca.passoScena(dt, innerWidth, innerHeight)) { R.clearDepth(); Ca.disegna(R); } // la compagna che racconta
}
// --- tasti
// dal menu si sceglie la missione; i permessi si chiedono una volta sola
let permessiVisti = false; const vaBene = () => Casa.app || permessiVisti && (!sensori.video || video.srcObject?.getVideoTracks()[0]?.readyState === 'live');
function gioca(id) { scelta = id; accendi(); if (vaBene()) { suona('tasto'); parti(); } else avvia(); }
// la prima volta si spara subito, senza passare dai varchi; la sfida e' uguale per tutti e non li usa
// ?prova da solo apre come prima, dai varchi alle ondate; ?prova=missioni fa il percorso vero
const provaSemplice = /[?&]prova(&|$)/.test(location.search);
function parti() { permessiVisti = true; if (Casa.app) { if (scelta === 'tesoro' && !(stato === 'fine' && Mi.ilTesoro())) segna(); else comincia(); return; } if (stato !== 'fine' && scelta !== 'sfida') { if (Ma.viva()) { segna(); return; } if (Ma.daScegliere()) { Ma.elenco(segna, segna); return; } } if (scelta === 'duo') { segna(); return; } if (provaSemplice && Pr.primaVolta()) { scelta = 'infinita'; segna(); return; } if (scelta === 'tesoro') { if (stato === 'fine' && Mi.ilTesoro()) comincia(); else segna(); } else if (Pr.primaVolta() || scelta === 'sfida' || stato === 'fine') comincia(); else segna(); }
const ancorati = () => { const t = Mi.ilTesoro(), a = Ma.ancore(); elenco.length = 0; elenco.push(...varchi, ...a); for (const v of tuttiVarchi) if (v.fisso && !v.casa && !varchi.includes(v)) elenco.push(v); if (t) elenco.push(t); return elenco; }, elenco = [];
async function avvia() { $('#menu').classList.remove('chiusa'); /* chi arriva da un invito ha gia' toccato: niente velo quando torna al menu */
  if (!pronto) return; accendi(); suona('tasto'); const b = $('#gioca'); b.disabled = true; const m1 = chiediMovimento(); let mov = await m1, cam = await chiediTelecamera(video); if (!mov || !cam) { await permessoPagina(); if (!cam) cam = await chiediTelecamera(video); } b.disabled = false; navigator.wakeLock?.request('screen').catch(() => {}); misura(); const telefono = matchMedia('(pointer:coarse)').matches;
  if (!cam || (!mov && telefono)) { $('#manca h2').textContent = !cam ? 'Non vedo la telecamera' : 'Non sento i movimenti'; $('#manca p').textContent = window.claude ? 'Se sei nell\'app di Claude, telecamera e movimento qui sono bloccati: apri lo stesso link in Safari e tocca Consenti. Oppure prova la stanza finta: ti guardi intorno trascinando il dito.' : !cam ? 'Per vedere i mostri in casa tua serve il permesso della telecamera. Se l\'hai negato, ricarica la pagina e tocca Consenti. Senza, si gioca in una stanza finta.' : 'Serve il permesso di usare movimento e orientamento. Se l\'hai negato, chiudi del tutto il browser, riapri il gioco e tocca Consenti. Senza, ci si guarda intorno trascinando il dito.'; scheda('manca'); return; } dopoPermessi();
}
const dopoPermessi = () => { permessiVisti = true; const f = poiSensi; poiSensi = null; if (f) f(); else parti(); };
// le porte della mappa diventano varchi veri
function rifaiVarchi() { for (let i = varchi.length; i--;) if (varchi[i].casa || Pi.pianta.chiusa) W.togliVarco(varchi.splice(i, 1)[0]); if (Pi.pianta.chiusa) for (const p of Pi.pianta.porte) { const porta = p.tipo === 'porta', v = W.nuovoVarco({ tipo: p.tipo, pos: new THREE.Vector3(p.x, p.y, p.z), nor: new THREE.Vector3(p.nx, 0, p.nz), rx: .62, ry: porta ? 1.15 : .62, casa: true }); v.vita = 1e9; v.fisso = true; v.m.visible = false; varchi.push(v); } /* e quelli sparsi per la stanza, che non si spostano piu' */ if (Pi.pianta.chiusa) for (const d of Pi.diCasa(varchi)) { const v = W.nuovoVarco(d); v.vita = 1e9; v.fisso = true; v.m.visible = false; varchi.push(v); } }
function segna() { togliFissati(); if (Casa.app) { Casa.monta(); rifaiVarchi(); } document.body.toggleAttribute('data-conmappa', Pi.pianta.chiusa); Pi.pianta.usa = false; viaMenu(); M.pulisci(); Mi.pulisci(); P = null; stato = 'porte'; const t = scelta === 'tesoro'; classe(t ? 'porte posa' : 'porte'); if (t) Mi.mostraTesoro(true); else Mi.buttaTesoro(); scheda(''); for (const v of varchi) v.m.visible = !v.casa; contaVarchi(); }
const contaVarchi = () => { $('#inizia').textContent = Pi.pianta.chiusa ? 'Combaciano, si gioca' : varchi.length ? `Inizia (${varchi.length})` : 'Inizia senza varchi'; $('#togli').style.display = varchi.length ? '' : 'none'; $('#segna').disabled = varchi.length >= 8; $('#segna').textContent = varchi.length >= 8 ? 'Otto varchi bastano' : 'Segna un varco qui'; };
$('#riprova').onclick = avvia; $('#lostesso').onclick = dopoPermessi;
Mi.prepara({ camera, avviso, punti, perso, orecchio, varchi: () => varchi, P: () => P, stato: () => stato }); Co.prepara({ orecchio, punti, ferita, disegna, avviso, varchi: () => K.varchi, stato: () => stato, gioco: () => { stato = 'gioco'; classe('gioca'); scheda(''); disegna(); } }); Sc.prepara({ R, scheda, gioca });
$('#posa').onclick = () => { if (stato !== 'porte') return; const t = Mi.posaTesoro(); if (!Casa.app) ricorda(t, video, camera); comincia(); };
$('#lascia').onclick = $('#mancaMenu').onclick = $('#casa').onclick = () => { P = null; poiSensi = null; menu(); };
$('#segna').onclick = () => { camera.getWorldDirection(dir); const d = W.puntoDaMira(dir); d.t ||= d.pos.clone(); const v = W.nuovoVarco(d); v.vita = 1e9; v.fisso = true; const ok = ricorda(v, video, camera); if (sensori.video) avviso(ok ? 'Agganciato!' : 'Segnato', ok ? 'Il varco resta fisso qui' : 'Qui si riconosce poco: se si muove, toglilo e punta un angolo della porta', ok ? 1.3 : 3); varchi.push(v); suona('varco', orecchio(v.pos)); contaVarchi(); }; $('#togli').onclick = () => { const v = varchi.pop(); if (v) W.togliVarco(v); suona('tasto'); contaVarchi(); }; $('#inizia').onclick = () => { if (stato === 'porte') comincia(); }; $('#ancora').onclick = () => { if (stato === 'fine') comincia(); }; $('#nuovi').onclick = segna;
// --- la mappa della stanza
// telecamera e movimento servono anche per segnare: si chiedono qui, dentro lo stesso tocco
async function sensi(f) { accendi(); if (vaBene()) { f(); return; } poiSensi = f; scelta = 'infinita'; await avvia(); }
let poiSensi = null;
Ma.prepara({ camera, video, avviso, orecchio, viaMenu, menu: () => { P = null; menu(); }, scheda, classe, stato: s => { stato = s; }, sensi, azzera: () => { M.pulisci(); Mi.pulisci(); Mi.buttaTesoro(); P = null; for (const v of varchi) v.m.visible = false; $('#buio').style.opacity = 0; }, pronta: rifaiVarchi });
$('#apriMappa').onclick = () => { accendi(); suona('tasto'); if (Casa.app) { Casa.dillo({ esci: true }); return; } Ma.elenco(null, null); };
$('#mappaQui').onclick = () => { suona('tasto'); if (Pi.stanze.length) Ma.elenco(segna, segna); else Ma.nuova(segna); }; $('#riallinea').onclick = () => { suona('tasto'); const s = Pi.stanze.find(x => x.nome === Pi.pianta.nome); if (s) Ma.ritrova(s, segna); else Ma.nuova(segna); }; $('#senzaMappa').onclick = () => { suona('tasto'); Ma.senza(); segna(); };
let ditoSpara = -1; const premi = (id, f) => $(id).addEventListener('pointerdown', e => { e.stopPropagation(); if (stato === 'gioco') f(); });
premi('#spara', () => { tasto = true; spara(); }); $('#spara').addEventListener('pointerdown', e => { ditoSpara = e.pointerId; }); premi('#ricarica', ricarica); premi('#pugno', pugno); premi('#bomba', bomba); premi('#cambia', () => cambia(P.armi[(P.armi.indexOf(P.arma) + 1) % P.armi.length]));
tela.addEventListener('pointerdown', e => { if (stato === 'gioco' && (sensori.vero || document.pointerLockElement)) { tasto = true; ditoSpara = e.pointerId; spara(); } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === ditoSpara) tasto = false; });
addEventListener('keydown', e => { if (stato !== 'gioco' || e.repeat) return; if (e.code === 'Space') { tasto = true; e.preventDefault(); } if (e.key === 'r') ricarica(); if (e.key === 'f') pugno(); if (e.key === 'b') bomba(); if (e.key === 'q') cambia(P.armi[(P.armi.indexOf(P.arma) + 1) % P.armi.length]); }); addEventListener('keyup', () => { tasto = false; });
const ferma = () => { if (stato !== 'gioco') return; stato = 'pausa'; tasto = false; $('#pausaOb').textContent = (P.sfida ? P.sfida.regola.nome + '. ' : '') + $('#ob1').textContent; scheda('pausa'); }; $('#fermo').onclick = ferma; $('#riprendi').onclick = async () => { const b = $('#riprendi'); accendi(); b.disabled = true; const attesa = setTimeout(() => { b.textContent = 'Riaccendo la telecamera…'; }, 300), viva = await risveglia(video).catch(() => false); clearTimeout(attesa); b.disabled = false; b.textContent = 'Riprendi'; if (!viva) { sensori.video = false; permessiVisti = false; avviso('Telecamera spenta', 'Si continua nella stanza finta. Dal menu la richiedo', 3.4); } if (stato !== 'pausa') return; stato = 'gioco'; scheda(''); }; const audio = () => { $('#audio').textContent = eMuto() ? 'Rimetti l\'audio' : 'Togli l\'audio'; $('#nota').classList.toggle('muta', eMuto()); $('#nota').ariaLabel = $('#audio').textContent; }; audio(); $('#audio').onclick = $('#nota').onclick = () => { zitto(!eMuto()); accendi(); audio(); }; $('#passi').onclick = () => { sensori.conta = !sensori.conta; $('#passi').textContent = sensori.conta ? 'Gioco stando fermo' : 'Cammino per le stanze'; }; $('#abbandona').onclick = () => { $('#buio').style.opacity = 0; $('#male').style.opacity = 0; if (P.id === 'infinita') Pr.chiudi(P, { id: P.id, vinta: false, stelle: Mi.stelleInfinita(P.superate) }); else Pr.salva(); P = null; menu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) ferma(); else { risveglia(video); navigator.wakeLock?.request('screen').catch(() => {}); } }); for (const n of ['gesturestart', 'contextmenu', 'dblclick']) addEventListener(n, e => e.preventDefault()); trascina(tela);
// la copertina: il telefono lascia partire la musica solo dopo un tocco, quindi si entra toccando lo schermo
if (!/[?&]prova/.test(location.search) && !Casa.app) $('#menu').classList.add('chiusa');
$('#entra').onclick = () => { accendi(); setTimeout(() => suona('risatina', null, .8), 120); $('#menu').classList.remove('chiusa'); };
setInterval(() => tema((stato === 'menu' || stato === 'carica') && !document.hidden), 100);
// --- gioco in due: da solo questi agganci non fanno niente
const duo = prepara({ get P() { return P; }, get stato() { return stato; }, set stato(s) { stato = s; tasto = false; }, scheda, avviso, avvia: () => { scelta = 'duo'; return avvia(); }, comincia: () => { scelta = document.body.dataset.duo ? 'duo' : 'infinita'; comincia(); }, ondata, morto, disegna, casa: () => { P = null; menu(); }, M, camera, ARMI });
// --- caricamento
try { await M.carica('mod/', k => { $('#gioca').textContent = `Preparo i mostri… ${Math.round(k * 100)}%`; }); E.precarica(R); Sg.scalda(R); Ca.scalda(R);
  pronto = true; $('#gioca').disabled = false; menu(); requestAnimationFrame(giro); if (Casa.app) { accendi(); $('#apriMappa').lastChild.textContent = 'Stanza'; Casa.ascolta(si => { if (si && stato === 'gioco') avviso('Muovi piano il telefono', 'Sto ritrovando la stanza', 2.5); }); requestAnimationFrame(() => Casa.dillo({ pronta: true })); }
} catch (e) { console.error(e); $('#gioca').textContent = 'Non riesco a caricare: ricarica la pagina'; }
if (location.search.includes('prova')) window.G = { St, Ca, morto, Ra, Am, Im, Lv, Sg, Regia, K, Co: Co.prove, Ba, F, Casa, Pi, Ma, segna, scorre, E, Regia, preso, addenta, varchi, trova, mani, camMani, braccio, modelli, M, W, sensori, camera, ARMI, get P() { return P; }, get stato() { return stato; }, fuori, vinta, cambia, THREE, R, Mi, Pr, gioca, comincia, set scelta(x) { scelta = x; } };
