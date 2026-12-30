// I mostri: come escono dai varchi, come si muovono, come attaccano.
import * as Pi from './pianta.js';
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from '../../lib/three/examples/jsm/utils/SkeletonUtils.js';
import { scena, nuovaOmbra, nuovoVarco, varcoACaso, schizza, PAV, TLUCE } from './mondo.js';
import { suona } from './suoni.js';
import { annuncia } from './eventi.js';
import { materialeMostro } from './materiali.js';
// alt = altezza in metri, vol = quota di volo (niente = cammina), vel = metri al secondo, spara = ogni quanti secondi
// debole = altezza del punto debole (bocca, occhio) in quote di alt dal centro, dritto = consiglio mostrato la prima volta
export const TIPI = {
  greendemon: { nome: 'Cornino', alt: .95, vita: 2, vel: .85, danno: 9, punti: 100, tinta: 0x2fae72, verso: 'ringhio', debole: .06, dritto: 'Colpito, si fa in due!' },
  ghost: { nome: 'Lenzuolo', alt: .85, vol: -.45, vita: 2, vel: .8, danno: 8, punti: 120, tinta: 0xe8eef0, verso: 'spettro', svanisce: true, debole: 0, dritto: 'Non fissarlo: spara subito' },
  bat: { nome: 'Pipistrello', alt: .5, vol: .1, vita: 1, vel: 1.7, danno: 6, punti: 130, tinta: 0x56607a, verso: 'stridulo', zigzag: 1.5, debole: .08, dritto: 'Veloce ma fragile' },
  crab: { nome: 'Granchio', alt: .8, vita: 3, vel: 1.05, danno: 10, punti: 150, tinta: 0xff8a1f, verso: 'ringhio', zigzag: 1.7, debole: .03, dritto: 'Ruba i colpi e scappa' },
  skull: { nome: 'Teschio', alt: .5, vol: -.1, vita: 1.6, vel: 2.1, danno: 12, punti: 180, tinta: 0xe5dcae, verso: 'spettro', debole: -.1, dritto: 'Fa finta! Spara quando ride' },
  alien: { nome: 'Lumacone', alt: 1.05, vita: 4, vel: .8, danno: 12, punti: 200, tinta: 0x8a35c0, verso: 'ringhio', spara: 5, debole: -.24, dritto: 'Si gonfia, poi sputa: mira alla bocca' },
  cthulhu: { nome: 'Tentacolone', alt: .8, vol: 0, vita: 4, vel: .8, danno: 11, punti: 240, tinta: 0x4f9a6a, verso: 'spettro', spara: 3.4, resta: 2.4, debole: .1, dritto: 'Sputa da lontano: mira agli occhi' },
  demon: { nome: 'Diavolaccio', alt: 1.15, vita: 6, vel: 1.15, danno: 16, punti: 280, tinta: 0xff4fb8, verso: 'ringhio', debole: -.2, dritto: 'Para i colpi: aspetta la bocca o dagli un pugno' },
  // gli zombie escono solo dalle tombe. rialza = la prima volta cade e torna su, scatti = barcolla e poi corre, davanti e largo = corpo piu' stretto di quello dei mostri tondi
  zombi: { nome: 'Cervellone', alt: 1.25, vita: 3.6, vel: .62, danno: 13, punti: 170, tinta: 0x6fae3c, verso: 'zombi', debole: .3, davanti: .24, largo: .46, passo: .85, tomba: true, rialza: true, dritto: 'Cade e si rialza: mira alla testa!' },
  zombina: { nome: 'Spettinata', alt: 1.12, vita: 2.4, vel: .72, danno: 10, punti: 190, tinta: 0x4fb8a8, verso: 'zombi', debole: .3, davanti: .24, largo: .46, tomba: true, scatti: true, dritto: 'Barcolla, poi scatta all\'improvviso' },
  cyclops: { nome: 'Ciclope', alt: 1.75, vita: 45, vel: .55, danno: 20, punti: 2500, tinta: 0xe0a05a, verso: 'gigante', capo: true, spara: 4, debole: .08, dritto: 'Mira all\'occhio!' },
  yellowdragon: { nome: 'Drago', alt: 1.35, vol: .1, vita: 50, vel: .7, danno: 16, punti: 4000, tinta: 0xd9ac27, verso: 'gigante', capo: true, spara: 3, resta: 2.6, debole: 0, dritto: 'Quando si gonfia, mira alla bocca' },
};
const CARTE = {}, riserva = {}, C = new THREE.Vector3(), D = new THREE.Vector3(), LATO = new THREE.Vector3(), PD = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export const vivi = [], palle = [];
// i modelli sono file glb scritti in base64 dentro un json: certe pagine non servono i .glb
export const modello = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const s = atob((await r.json()).glb), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return new GLTFLoader().parseAsync(b.buffer, ''); };
export async function carica(url, avanza) {
  let fatti = 0; const nomi = Object.keys(TIPI);
  await Promise.all(nomi.map(async n => { const g = await modello(`${url}${n}.json`), clip = {}; for (const a of g.animations) { const k = a.name.split('|').pop().replace(/\.\d+$/, ''); if (!clip[k]) clip[k] = a; }
    g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene, true); CARTE[n] = { s: g.scene, clip, h: b.max.y - b.min.y, y0: b.min.y }; avanza(++fatti / nomi.length); }));
}
const LONTANO = 1e4;
// --- segni che spiegano senza parole: l'anello sul punto debole, le icone sopra la testa, il coperchio del diavolaccio
const segno = f => { const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); };
const scritta = (t, col, px) => segno(g => { g.font = `900 ${px}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#1a0f05'; g.strokeText(t, 64, 66); g.fillStyle = col; g.fillText(t, 64, 66); });
const stella = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); };
const ANELLO = segno(g => { for (const [l, c] of [[22, 'rgba(40,10,0,.75)'], [12, '#ffd21f']]) { g.lineWidth = l; g.strokeStyle = c; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 64, 48, i * Math.PI / 2 + .28, (i + 1) * Math.PI / 2 - .28); g.stroke(); } } });
const ICONE = { ride: scritta('AH AH', '#fff', 36), spia: scritta('?', '#b6f000', 96), attento: scritta('!', '#ff4a2e', 104), stelle: segno(g => { g.lineWidth = 8; g.strokeStyle = '#5a3200'; g.fillStyle = '#ffd21f'; stella(g, 28, 74, 22); stella(g, 100, 74, 22); stella(g, 64, 48, 27); }), colpi: segno(g => { g.lineWidth = 7; g.strokeStyle = '#3a1d00'; for (const x of [22, 52, 82]) { g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(x, 108); g.lineTo(x, 52); g.quadraticCurveTo(x + 12, 8, x + 24, 52); g.lineTo(x + 24, 108); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#d9542b'; g.fillRect(x, 50, 24, 9); } }) };
const COPERCHIO = new THREE.LatheGeometry([[0, .2], [.09, .2], [.12, .15], [.07, .1], [.05, .07], [.5, .02], [.86, -.07], [.94, -.12], [1, -.1], [1, -.17], [.93, -.18]].map(([x, y]) => new THREE.Vector2(x, y)), 26).rotateX(Math.PI / 2);
// prepara subito gli shader di segni e varchi, cosi' non scattano a meta' partita
{ const x = new THREE.Sprite(ANELLO); x.scale.setScalar(1e-5); x.position.z = -3; x.frustumCulled = false; x.onAfterRender = () => { x.visible = false; }; scena.add(x);
  const o = nuovaOmbra(); o.scale.setScalar(1e-5); o.frustumCulled = false; o.onAfterRender = () => { o.visible = false; }; }
export function crea(tipo) {
  const p = (riserva[tipo] ||= []).pop(); if (p) return p; const K = CARTE[tipo], T = TIPI[tipo], g = new THREE.Group(), s = clone(K.s), piano = new THREE.Plane(new THREE.Vector3(0, 1, 0), LONTANO), mats = [];
  s.traverse(o => { if (o.isMesh) { const m = materialeMostro(tipo, o.material.map, T); o.material = m; o.frustumCulled = false; mats.push(m); } });
  const k = T.alt / K.h, in_ = new THREE.Group(); s.position.y = -K.y0 - K.h / 2; in_.add(s); in_.scale.setScalar(k); g.add(in_); const mix = new THREE.AnimationMixer(s), az = {}; for (const c in K.clip) az[c] = mix.clipAction(K.clip[c]);
  const punto = new THREE.Sprite(ANELLO), icona = new THREE.Sprite(ICONE.stelle); punto.visible = icona.visible = false; punto.renderOrder = icona.renderOrder = 4; g.add(punto, icona);
  const m = { tipo, T, g, in_, k, mix, az, mats, piano, ombra: nuovaOmbra(), pos: g.position, punto, icona }; if (tipo === 'demon') { m.coperchio = new THREE.Mesh(COPERCHIO, new THREE.MeshLambertMaterial({ color: 0xc3ccd2, clippingPlanes: [piano], side: THREE.DoubleSide })); m.coperchio.scale.setScalar(T.alt * .4); m.coperchio.position.set(-.1, -.06, T.alt * .62); g.add(m.coperchio); } return m;
}
// tiene pronti i mostri dell'ondata: copiarli mentre si gioca farebbe scattare l'immagine
export function prepara(tipo, quanti) { const l = (riserva[tipo] ||= []); for (let n = quanti - l.length - vivi.filter(m => m.tipo === tipo).length; n > 0; n--) { const m = crea(tipo); m.ombra.visible = false; l.push(m); } }
export function anima(m, n, una = false, vel = 1) { const a = m.az[n] || m.az.Flying || m.az.Walk; if (m.ora === a && !una) return; a.reset(); a.timeScale = vel; a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = una; if (m.ora && m.ora !== a) a.crossFadeFrom(m.ora, .15); a.play(); m.ora = a; }
const passeggia = m => anima(m, m.T.vol != null ? 'Flying' : 'Walk', false, (m.T.passo || 1.1) * m.vm);
const mini = T => T.mini ||= { ...T, nome: 'Cornetto', alt: T.alt * .58, vita: .8, vel: T.vel * 1.35, danno: Math.round(T.danno * .5), punti: 50, piccolo: true };
// opz: spia = sporge solo la testa e poi si ritira, piccolo, divide, vm = quanto e' svelto, dm = quanto fa male, vita
export function nasce(tipo, dove, durezza = 1, opz = {}) {
  const m = crea(tipo), T = m.T = opz.piccolo ? mini(TIPI[tipo]) : TIPI[tipo], v = dove.m ? dove : nuovoVarco(dove); if (T.capo && !dove.fisso && !dove.m) v.m.scale.multiplyScalar(1.7);
  if (v.fisso) v.pronto = v.tipo === 'tomba' ? 2.6 : 1.2; const max = T.vita * durezza; Object.assign(m, { vita: opz.vita || max, max, stato: opz.spia ? 'spia' : 'esce', t: 0, varco: v, fase: Math.random() * 6, lampo: 0, sparo: (T.spara || 0) * (.6 + Math.random() * .5), verso: 1 + Math.random() * 4, r: T.alt * (T.largo || .55), giu: 0, rialzato: false, scatto: false, spinta: 0, ora: null, eta: 0, vm: opz.vm || 1, dm: opz.dm || 1, divide: opz.divide !== false && tipo === 'greendemon' && !T.piccolo, k: T.alt / CARTE[tipo].h, da: null, a: null, p0: null, p1: null, pausa: 0, dopo: 0, cade: 0, detto: false, dura: opz.spia || 0, atto: 1, aperta: false, fisso: 0, finte: 0, bottino: 0, meta: null, sorte: 0, gonfia: false, bocca: false, guardia: 1.2 + Math.random(), sbalza: false, evocato: false, beccato: false });
  m.mix.stopAllAction(); m.mix.timeScale = 1; anima(m, T.vol != null ? 'Flying' : opz.spia && !T.tomba ? 'Idle' : 'Jump'); for (const x of m.mats) { x.emissive.set(0); x.opacity = 1; } m.in_.rotation.set(0, 0, 0); m.in_.position.set(0, 0, 0); m.in_.scale.setScalar(m.k); m.punto.visible = m.icona.visible = false;
  m.piano.normal.copy(v.nor); m.piano.constant = -v.nor.dot(v.pos); m.da = v.pos.clone().addScaledVector(v.nor, -T.alt * .75); m.a = v.pos.clone().addScaledVector(v.nor, T.alt * (v.tipo === 'tomba' ? .52 : .75));
  if (v.tipo === 'porta' && T.vol == null) m.da.y = m.a.y = PAV + T.alt / 2;
  if (opz.spia) { m.p0 = v.pos.clone().addScaledVector(v.nor, v.tipo === 'tomba' ? T.alt * -.14 : v.tipo === 'pavimento' ? T.alt * .12 : v.tipo === 'soffitto' ? T.alt * .12 : -T.alt * .08); if (v.tipo === 'porta') { m.p0.y = PAV + Math.max(T.alt / 2, 1); LATO.set(-v.nor.z, 0, v.nor.x).multiplyScalar(Math.random() < .5 ? .3 : -.3); m.p0.add(LATO); m.da.add(LATO); m.in_.rotation.z = .3; } if (v.tipo === 'soffitto') m.in_.rotation.z = Math.PI; if (!v.fisso) v.vita = Math.max(v.vita, m.dura + 1.4); }
  m.pos.copy(m.da); scena.add(m.g); m.ombra.visible = !opz.spia; vivi.push(m); if (m.coperchio) alza(m, 1); return m;
}
export function via(m) { const i = vivi.indexOf(m); if (i >= 0) vivi.splice(i, 1); scena.remove(m.g); m.g.visible = true; m.ombra.visible = m.punto.visible = m.icona.visible = false; m.g.scale.set(1, 1, 1); m.in_.position.set(0, 0, 0); m.in_.rotation.set(0, 0, 0); for (const x of m.mats) if (x.userData.buca) x.userData.buca.bC.value = -1e4; (riserva[m.tipo] ||= []).push(m); }
// --- cosa capita quando lo si colpisce
export const mirabile = m => !(m.stato === 'muore' || m.stato === 'svanito' || (m.stato === 'esce' && m.t < .8) || (m.stato === 'spia' && m.t < .2));
export const para = m => !!m.coperchio && !m.aperta && m.stato !== 'spia' && m.stato !== 'muore';
const locale = (m, q) => { const x = m.in_.rotation.x, y = m.T.debole * (Math.abs(m.in_.rotation.z) > 3 ? -1 : 1); const f = m.T.davanti || .42; return q.set(0, y * Math.cos(x) - f * Math.sin(x), f * Math.cos(x) + y * Math.sin(x)).multiplyScalar(m.T.alt); }; // rispetto al centro del mostro, che guarda sempre il giocatore
export const punto = (m, q) => locale(m, q).applyAxisAngle(Y, Math.atan2(-m.pos.x, -m.pos.z)).add(m.pos);
// 0 = corpo, 1 = punto debole, 2 = punto debole scoperto (quando si vede l'anello)
export function critico(m, dir, cono = 0) { punto(m, PD); const a = PD.dot(dir), d = Math.sqrt(Math.max(0, PD.lengthSq() - a * a)); return d < m.T.alt * .2 + .018 * a + cono * a * .4 ? m.aperta ? 2 : 1 : 0; }
export const MOLT = [1, 1.6, 3];
const ACCADE = m => { m.piano.constant = LONTANO; m.mix.timeScale = 1; m.punto.visible = m.icona.visible = false; };
export function stordisci(m, t = 1.6) { if (m.T.capo && m.stato === 'ruggito') return; if (['muore', 'spia', 'esce', 'svanito', 'entra', 'terra'].includes(m.stato)) return; m.stato = 'stordito'; m.t = 0; m.dura = t; m.dopo = 0; m.in_.scale.setScalar(m.k); for (const x of m.mats) { x.opacity = 1; x.emissive.set(0); } anima(m, 'No', false, .8); suona('stordito', senti(m.pos)); annuncia('stordito', { m }); }
// lo zombie colpito al corpo cade di schiena e dopo un po' si rialza: una volta sola, e mai se il colpo era alla testa
function atterra(m) { m.stato = 'terra'; m.t = 0; m.rialzato = true; m.vita = m.max * .35; m.pausa = m.dopo = 0; m.bocca = m.gonfia = false; m.in_.scale.setScalar(m.k); for (const x of m.mats) x.emissive.set(0); anima(m, 'Idle', false, .5); suona('tonfo', senti(m.pos)); annuncia('a-terra', { m }); }
export function colpisci(m, danno, dir, spinta = .25, testa = 0) { // vero se e' morto
  if (m.stato === 'muore' || m.stato === 'svanito') return false; if (m.stato === 'ruggito') danno *= .15; const spiava = m.stato === 'spia'; m.vita -= danno; m.lampo = 1; m.fisso = 0; m.spinta = Math.max(m.spinta, m.T.capo ? spinta * .15 : spinta); schizza(m.pos, m.T.tinta, 7, 1.8, .025);
  // i giganti cambiano modo di combattere a due terzi e a un terzo della vita, e nessun colpo salta una fase
  if (m.T.capo && m.atto < 3 && m.vita <= m.max * (3 - m.atto) / 3) { m.vita = m.max * (3 - m.atto) / 3; if (m.stato !== 'esce') { m.atto++; m.stato = 'ruggito'; m.t = 0; m.evocato = false; m.pausa = m.dopo = 0; m.in_.scale.setScalar(m.k); anima(m, 'Bite_InPlace', false, .55); suona('ruggito', senti(m.pos)); annuncia('capo-fase', { m, fase: m.atto }); } return false; }
  if (m.vita <= 0 && m.T.rialza && !m.rialzato && !testa && danno < 8 && !spiava && m.stato !== 'esce') { atterra(m); return false; }
  if (m.vita <= 0) { m.stato = 'muore'; m.t = 0; m.sbalza = spiava; ACCADE(m); if (Math.abs(m.in_.rotation.z) > 3) m.in_.rotation.z = 0; if (m.az.Death) anima(m, 'Death', true); schizza(m.pos, m.T.tinta, m.T.capo ? 80 : 24, m.T.capo ? 4 : 2.8, m.T.capo ? .07 : .045); if (m.divide && !spiava && danno < 8) sdoppia(m); return true; }
  if (spiava) { m.t = Math.max(m.t, m.dura - .3); return false; }
  if (spinta >= 1.6 && !m.T.capo) { stordisci(m, m.coperchio ? 2.6 : 1.4); return false; } // il pugno
  if (m.stato === 'carica' && !m.T.capo) { m.stato = 'va'; m.pausa = .7; m.t = 0; m.icona.visible = false; } if (m.az.HitRecieve && m.stato === 'va' && !m.T.capo && !m.bocca) { anima(m, 'HitRecieve', true, 1.4); m.dopo = .3; } return false;
}
// in due la vita del gigante e' in comune: qui arriva il danno fatto dall'altro telefono. Le fasi avanzano, la vita non risale mai e il colpo di grazia lo da' uccidi
export function toglivita(m, danno) { m.vita = Math.max(.001, m.vita - danno); m.lampo = Math.max(m.lampo, .5); let sale = false; while (m.T.capo && m.atto < 3 && m.vita <= m.max * (3 - m.atto) / 3) { m.atto++; sale = true; } if (sale && m.stato !== 'esce' && m.stato !== 'muore') { m.stato = 'ruggito'; m.t = 0; m.evocato = false; m.pausa = m.dopo = 0; m.in_.scale.setScalar(m.k); anima(m, 'Bite_InPlace', false, .55); suona('ruggito', senti(m.pos)); annuncia('capo-fase', { m, fase: m.atto }); } }
export function uccidi(m, dir) { m.atto = 3; m.vita = 0; return colpisci(m, 1, dir, 0); }
// il Cornino si apre in due piccoli che saltano ai lati
function sdoppia(m) {
  const due = []; LATO.set(-m.pos.z, 0, m.pos.x).normalize(); for (const l of [-1, 1]) { const q = nasce(m.tipo, m.varco, 1, { piccolo: true, vm: m.vm, dm: m.dm }); q.varco.pronto = 0; q.stato = 'sbalzo'; q.piano.constant = LONTANO; q.pos.copy(m.pos); q.p0 = m.pos.clone(); q.p1 = m.pos.clone().addScaledVector(LATO, l * .75); q.p1.addScaledVector(D.copy(m.pos).setY(0).normalize(), .35); q.p1.y = PAV + q.T.alt / 2; due.push(q); annuncia('nasce', { m: q }); }
  suona('sdoppia', senti(m.pos)); annuncia('sdoppia', { m, piccoli: due });
}
// il ladro scappa verso il varco piu' vicino; se non ce n'e' ne apre uno
export function fuggi(m, bottino, fissi = []) {
  let v = null, b = 6; for (const q of fissi) { const d = q.pos.distanceTo(m.pos); if (d < b && Math.hypot(q.pos.x, q.pos.z) > 1.6) { b = d; v = q; } }
  if (!v) { const s = Math.random() < .5 ? -1 : 1; v = nuovoVarco(varcoACaso(Math.atan2(m.pos.x, -m.pos.z) + s * (.35 + Math.random() * .4), 'pavimento')); v.vita = 9; } m.meta = v; m.bottino = bottino; m.stato = 'fugge'; m.t = 0; m.spinta = 0; for (const x of m.mats) x.emissive.set(0); m.in_.scale.setScalar(m.k); anima(m, 'Dance', false, 1.8); suona('ruba', senti(m.pos));
}
// tenerlo nel mirino senza sparare: il fantasma si dissolve e riappare da un'altra parte
export const FISSA = 1.25;
export function fissa(chi, dt) { for (const m of vivi) if (m.T.svanisce) m.fisso = m === chi && m.stato === 'va' ? m.fisso + dt : Math.max(0, m.fisso - dt * 1.5); }
// --- palle sputate
const GPALLA = new THREE.IcosahedronGeometry(.09, 1), scorta = [];
export function spara(m, lato = 0) { const T = m.T; let g = scorta.pop(); if (!g) { g = new THREE.Mesh(GPALLA, new THREE.MeshLambertMaterial({ emissiveIntensity: .5 })); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TLUCE, transparent: true, depthWrite: false })); s.scale.setScalar(.5); g.add(s); } g.material.color.set(T.tinta); g.material.emissive.set(T.tinta); g.children[0].material.color.set(T.tinta); if (m.in_) punto(m, g.position); else g.position.copy(m.pos); if (lato) g.position.addScaledVector(LATO.set(-m.pos.z, 0, m.pos.x).normalize(), lato); scena.add(g); palle.push({ g, danno: Math.round(T.danno * (T.capo ? .45 : .7) * (m.dm || 1)), tinta: T.tinta, vel: (T.capo ? 2.4 : 1.9) * Math.min(1, m.vm || 1) }); }
export const toglipalla = p => { const i = palle.indexOf(p); if (i < 0) return; palle.splice(i, 1); scena.remove(p.g); scorta.push(p.g); };
export function sposta(x, z) { for (const m of vivi) { m.pos.x -= x; m.pos.z -= z; for (const k of ['da', 'a', 'p0', 'p1']) if (m[k]) { m[k].x -= x; m[k].z -= z; } if (m.stato === 'esce' || m.stato === 'spia') m.piano.constant += m.piano.normal.x * x + m.piano.normal.z * z; m.ombra.position.x -= x; m.ombra.position.z -= z; } for (const p of palle) { p.g.position.x -= x; p.g.position.z -= z; } }
let quiete = 0; // dopo un attacco alle spalle, per un po' nessun altro puo' attaccare da dietro
export function pulisci() { quiete = 0; while (vivi.length) via(vivi[0]); while (palle.length) toglipalla(palle[0]); }
let senti = p => p;
const dietro = p => { const q = senti(p); return -q.z < Math.hypot(q.x, q.y, q.z) * .5; }; // fuori da un cono di 60 gradi dallo sguardo
function alza(m, k) { const c = m.coperchio, a = m.T.alt; c.position.x += ((m.aperta ? .52 * a : -.02) - c.position.x) * k; c.position.y += ((m.aperta ? -.3 * a : -.1 * a) - c.position.y) * k; c.position.z += ((m.aperta ? .3 * a : .6 * a) - c.position.z) * k; c.rotation.y += ((m.aperta ? 1.1 : 0) - c.rotation.y) * k; }
export function parato(m) { m.scossa = 1; m.spinta = Math.max(m.spinta, .1); if (m.coperchio) { C.copy(m.coperchio.position).applyAxisAngle(Y, m.g.rotation.y).add(m.pos); schizza(C, 0xffe9a0, 6, 2.4, .014); } suona('parata', senti(m.pos)); annuncia('parato', { m }); }
// un passo di tutti. morde(m) quando il mostro arriva addosso, palla(p) quando un proiettile colpisce, rientra(m, perche') quando torna in un varco, evoca(m) quando un gigante chiama aiuto
export function passo(dt, { morde, palla, orecchio, rientra, evoca }) {
  senti = orecchio; quiete = Math.max(0, quiete - dt); let attacchi = 0; for (const m of vivi) if (m.stato === 'carica' || m.stato === 'salta') attacchi++;
  for (let i = vivi.length; i--;) { const m = vivi[i], T = m.T, p = m.pos; m.t += dt; m.eta += dt; m.mix.update(dt); const vola = T.vol != null, capo = T.capo, furia = capo ? [1, 1.25, 1.55][m.atto - 1] : 1, vel = T.vel * m.vm * furia;
    if (m.lampo > 0) { m.lampo = Math.max(0, m.lampo - dt * 6); for (const x of m.mats) x.emissive.setScalar(m.lampo * .8); }
    if (m.stato === 'muore') { if (m.sbalza) p.lerp(m.a, Math.min(1, dt * 9)); else if (vola) p.y = Math.max(PAV + T.alt * .3, p.y - dt * 2.4); if (vola) m.in_.rotation.z += dt * 7; const k = Math.max(0, 1 - Math.max(0, m.t - .45) * 3); m.in_.scale.setScalar(m.k * Math.max(.001, k)); if (m.coperchio) m.coperchio.scale.setScalar(T.alt * .4 * Math.max(.001, k)); m.ombra.scale.setScalar(Math.max(.001, k * T.alt)); if (k <= 0) { if (m.coperchio) m.coperchio.scale.setScalar(T.alt * .4); via(m); } continue; }
    if (m.stato === 'spia') { // sporge la testa, guarda, ridacchia e si ritira
      const u = Math.min(1, m.t / .35), g = Math.max(0, (m.t - m.dura) / .28); p.lerpVectors(m.da, m.p0, u * u * (3 - 2 * u) * Math.max(0, 1 - g)); if (g <= 0) p.addScaledVector(m.varco.nor, Math.sin(m.eta * 9) * .02 * u);
      if (!m.detto && m.t > .45) { m.detto = true; anima(m, 'Yes', false, 1.5); suona('risatina', orecchio(p), Math.min(1.5, .95 / T.alt)); } if (g >= 1) { const v = m.varco; if (!v.fisso) v.vita = Math.min(v.vita, .4); via(m); rientra?.(m, 'spia'); continue; } }
    if (m.stato === 'esce') { let u = Math.max(0, (m.t - .55) / .95), e = u < 1 ? u * u * (3 - 2 * u) : 1; const liscio = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      // dalla tomba: prima le mani e gli occhi, poi si tira su
      if (m.varco.tipo === 'tomba') { u = m.t / 2.1; e = u >= 1 ? 1 : .35 * liscio(m.t / .45) + .03 * Math.sin(m.t * 13) * liscio(m.t / .4) * liscio((1.2 - m.t) / .3) + .65 * liscio((m.t - 1.05) / 1); }
      p.lerpVectors(m.da, m.a, e); if (!m.detto && m.t > .5) { m.detto = true; suona('verso', orecchio(p), T.verso); } if (u >= 1) { m.stato = 'va'; m.detto = false; m.piano.constant = LONTANO; m.t = 0; m.cade = 0; passeggia(m); } }
    const r = Math.hypot(p.x, p.z) || .01, vicino = capo ? 2.1 : T.piccolo ? 1.2 : 1.45; D.set(-p.x / r, 0, -p.z / r); const su_ = vola || !Pi.pianta.usa ? 0 : Pi.quota(p.x, p.z, m.r), alto = vola ? T.vol : PAV + T.alt / 2 + su_; /* sul divano e sul letto ci si sale */
    if (m.spinta > 0 && !['esce', 'spia', 'svanito', 'fugge', 'entra', 'terra'].includes(m.stato)) { const s = m.spinta * Math.min(1, dt * 9); m.spinta = m.spinta - s < .01 ? 0 : m.spinta - s; if (r < 4.2 && r + s < Pi.limite(p.x, p.z)) p.addScaledVector(D, -s); }
    if (m.stato === 'va') { m.pausa = Math.max(0, m.pausa - dt); if (m.dopo) { m.dopo -= dt; if (m.dopo <= 0) { m.dopo = 0; passeggia(m); } }
      // il diavolaccio tiene alto il coperchio, poi non resiste e spalanca la bocca
      if (m.coperchio && r < 4.6) { m.guardia -= dt; if (m.guardia <= 0) { m.bocca = !m.bocca; m.guardia = m.bocca ? 1.7 : 1.9 + Math.random(); if (m.bocca) { anima(m, 'Bite_InPlace', false, .6); suona('apre', orecchio(p)); } else passeggia(m); } }
      if (!vola) Pi.strada(p, D); LATO.set(-D.z, 0, D.x); const fermo = m.dopo > 0 || m.pausa > 0 || m.bocca, pronto = r < vicino && !m.pausa && !m.bocca; const resta = T.resta && Math.min(T.resta, Pi.limite(p.x, p.z) - .1); /* non indietreggia oltre il muro */ let av = resta && m.eta < 14 ? Math.sign(r - resta) * Math.min(1, Math.abs(r - resta) * 2) : r < vicino * .9 ? 0 : 1; if (fermo) av = 0; if (T.scatti) { const via = (m.eta + m.fase) % 2.7 > 1.75; if (via !== m.scatto) { m.scatto = via; if (via && !fermo && r > vicino + .3) suona('finta', orecchio(p)); } av *= via ? 2.5 : .55; if (m.ora === m.az.Walk) m.ora.timeScale = (via ? 2.4 : .8) * m.vm; } p.addScaledVector(D, av * vel * dt); p.addScaledVector(LATO, Math.sin(m.eta * 1.9 + m.fase) * (T.zigzag || .3) * m.vm * dt * (fermo ? 0 : 1) * Math.min(1, r / 1.6));
      for (const q of vivi) if (q !== m && q.stato === 'va') { C.subVectors(p, q.pos).setY(0); const d = C.length(), l = (m.r + q.r) * 1.05; if (d < l && d > .001) p.addScaledVector(C, (l - d) / d * dt * 3); }
      if (!vola) Pi.fuoriDaiMobili(p);
      const y = vola ? alto + Math.sin(m.eta * 2.3 + m.fase) * .16 : alto; if (vola) p.y += (y - p.y) * Math.min(1, dt * 2.2); else if (p.y > y) { m.cade += 9 * dt; p.y = Math.max(y, p.y - m.cade * dt); } else p.y += (y - p.y) * Math.min(1, dt * 8);
      if (T.svanisce) { const k = Math.max(0, m.fisso - .3) / (FISSA - .3), o = 1 - .8 * k; for (const x of m.mats) x.opacity = o; m.in_.position.x = k > 0 ? Math.sin(m.eta * 45) * .03 * k : 0; if (m.fisso >= FISSA) { m.stato = 'svanito'; m.t = 0; m.fisso = 0; m.detto = false; m.in_.position.x = 0; suona('sparisce', orecchio(p)); annuncia('svanito', { m }); } }
      // chi sputa prima si gonfia: e' il momento buono per colpirlo in bocca
      if (T.spara && r > 1.4) { m.sparo -= dt * furia; if (!m.gonfia && m.sparo < .75) { const spalle = dietro(p); if (spalle && quiete > 0) m.sparo = .76; else { m.gonfia = true; suona('soffiata', orecchio(p)); if (spalle) { quiete = 1.8; annuncia('alle-spalle', { m }); } } } if (m.sparo <= 0) { m.sparo = T.spara * (.8 + Math.random() * .5); m.gonfia = false; m.in_.scale.setScalar(m.k); spara(m); if (capo && m.atto > 1) { spara(m, .6); if (m.atto > 2) spara(m, -.6); } suona('sputo', orecchio(p)); } else if (m.gonfia) m.in_.scale.setScalar(m.k * (1 + .16 * (1 - m.sparo / .75))); }
      m.verso -= dt; if (m.verso <= 0) { m.verso = 3.5 + Math.random() * 5; suona('verso', orecchio(p), T.verso); }
      if (m.stato === 'va' && m.tipo === 'skull' && !m.finte && r < 2.6 && !m.pausa) { m.stato = 'finta'; m.t = 0; m.p0 = p.clone(); m.sorte = Math.random() < .5 ? -1 : 1; suona('finta', orecchio(p)); annuncia('finta', { m }); }
      // al massimo due attaccano insieme, e da dietro uno solo alla volta e sempre con l'avviso
      else if (m.stato === 'va' && pronto && attacchi < (m.vm < .8 ? 1 : 2)) { const spalle = dietro(p); if (!spalle || quiete <= 0) { attacchi++; m.stato = 'carica'; m.t = 0; m.gonfia = false; m.p0 = p.clone(); m.dura = (capo ? 1 : .75) * (m.vm < 1 ? 1.35 : 1) + (spalle ? .6 : 0); anima(m, 'Bite_InPlace', false, .7); for (const x of m.mats) x.opacity = 1; suona('carica', orecchio(p)); if (spalle) { quiete = 1.8; suona('spalle', orecchio(p)); annuncia('alle-spalle', { m }); } } } }
    // prima si carica (e' il momento di colpirlo), poi salta in faccia
    else if (m.stato === 'carica') { const k = m.t / m.dura; m.in_.scale.setScalar(m.k * (1 + .12 * Math.sin(m.t * 30) * k)); for (const x of m.mats) x.emissive.setRGB(Math.max(m.lampo, .45 * k), m.lampo * .5, m.lampo * .5); if (k >= 1) { m.stato = 'salta'; m.t = 0; m.p0.copy(p); anima(m, 'Bite_Front', true, 1.2); } }
    else if (m.stato === 'salta') { const k = Math.min(1, m.t / .24); C.copy(m.p0).multiplyScalar(.52 / m.p0.length() * (capo ? 1.8 : 1)); C.y = -.12; p.lerpVectors(m.p0, C, k * k); if (k >= 1) { m.stato = 'torna'; m.t = 0; m.finte = 0; m.p1 = p.clone(); morde(m); } }
    else if (m.stato === 'torna') { const k = Math.min(1, m.t / .5); C.copy(m.p1).setY(0).normalize().multiplyScalar(Math.max(vicino * .75, Math.min(vicino + .9, Pi.limite(p.x, p.z)))); C.y = alto; p.lerpVectors(m.p1, C, k); p.y += Math.sin(k * Math.PI) * .25; m.in_.scale.setScalar(m.k); if (k >= 1) { m.stato = 'va'; m.t = 0; m.pausa = .8; m.cade = 0; for (const x of m.mats) x.emissive.set(0); if (capo) stordisci(m, 1.7); else passeggia(m); } } // il gigante resta senza fiato
    // il teschio scatta, si ferma a un palmo e ride a bocca aperta: e' li' che va colpito
    else if (m.stato === 'finta') { const k = Math.min(1, m.t / .5), e = 1 - (1 - k) ** 2; C.copy(m.p0).setY(0).normalize().multiplyScalar(1.35); LATO.set(-D.z, 0, D.x); p.lerpVectors(m.p0, C.setY(alto), e); p.addScaledVector(LATO, Math.sin(k * Math.PI) * .55 * m.sorte); if (k >= 1) { m.stato = 'ride'; m.t = 0; m.finte = 1; anima(m, 'Bite_InPlace', false, 1.6); suona('risatina', orecchio(p), .8); } }
    else if (m.stato === 'ride') { p.y = alto + Math.abs(Math.sin(m.t * 11)) * .09; m.in_.rotation.z = Math.sin(m.t * 11) * .16; if (r < 2) p.addScaledVector(D, -dt * .25); if (m.t > 1.5) { m.in_.rotation.z = 0; m.stato = 'va'; m.t = 0; m.pausa = .5; passeggia(m); } }
    else if (m.stato === 'stordito') { m.in_.rotation.z = Math.sin(m.t * 7) * .22; p.y += (alto - p.y) * Math.min(1, dt * 6); if (m.t >= m.dura) { m.in_.rotation.z = 0; m.stato = 'va'; m.t = 0; m.cade = 0; m.pausa = .25; m.bocca = false; m.guardia = 2; passeggia(m); } }
    else if (m.stato === 'terra') { const cade = Math.min(1, m.t / .38), su = Math.max(0, (m.t - 2) / .6); m.giu = Math.min(1, cade * cade * 1.08) * (1 - Math.min(1, su) ** 2 * (3 - 2 * Math.min(1, su))); if (m.t > 1.5 && m.t < 2) m.in_.position.x = Math.sin(m.t * 60) * .012; else m.in_.position.x = 0; if (!m.detto && m.t > 1.6) { m.detto = true; suona('verso', orecchio(p), 'zombi'); }
      p.y += (PAV + su_ + T.alt * (.5 - .36 * m.giu) - p.y) * Math.min(1, dt * 14); if (su >= 1) { m.giu = 0; m.in_.position.x = 0; m.detto = false; m.stato = 'va'; m.t = 0; m.cade = 0; m.pausa = .3; passeggia(m); } }
    else if (m.stato === 'sbalzo') { const k = Math.min(1, m.t / .5); p.lerpVectors(m.p0, m.p1, k); p.y += Math.sin(k * Math.PI) * .55; m.in_.scale.setScalar(m.k * (.4 + .6 * k)); m.in_.rotation.y = (1 - k) * 6.28; if (k >= 1) { m.in_.rotation.y = 0; m.stato = 'va'; m.t = 0; m.cade = 0; m.pausa = .3; passeggia(m); } }
    else if (m.stato === 'svanito') { const giu = m.t / .4, su = (m.t - .75) / .4; if (!m.detto && giu >= 1) { m.detto = true; p.applyAxisAngle(Y, (Math.random() < .5 ? -1 : 1) * (.8 + Math.random() * .6)); const q = Math.max(1.2, Math.min(Math.max(2.2, r), Pi.limite(p.x, p.z))) / r; p.x *= q; p.z *= q; m.in_.scale.setScalar(m.k); suona('riappare', orecchio(p)); } const o = m.detto ? Math.max(0, Math.min(1, su)) : 1 - Math.min(1, giu); for (const x of m.mats) x.opacity = o; m.in_.scale.setScalar(m.k * (m.detto ? 1 : 1 + giu * .5)); if (su >= 1) { m.stato = 'va'; m.t = 0; m.detto = false; suona('risatina', orecchio(p), 1.2); } }
    // il ladro festeggia un attimo, poi corre al varco: girato di spalle, coi colpi sulla testa
    else if (m.stato === 'fugge') { const v = m.meta, dx = v.pos.x - p.x, dz = v.pos.z - p.z, d = Math.hypot(dx, dz) || .01; if (!v.fisso) v.vita = Math.max(v.vita, 1.2); if (m.t < .7) { C.copy(p).setY(0).normalize(); if (r < 1.7) p.addScaledVector(C, dt * 2.4); p.y += (alto - p.y) * Math.min(1, dt * 10); } else { if (m.ora !== m.az.Walk) anima(m, 'Walk', false, 2.2); const s = Math.min(d, T.vel * 1.55 * m.vm * dt); p.x += dx / d * s; p.z += dz / d * s; p.y = alto + Math.abs(Math.sin(m.t * 12)) * .08; if (d < .12) { m.stato = 'entra'; m.t = 0; suona('risatina', orecchio(p), 1.1); } } }
    else if (m.stato === 'entra') { const k = Math.min(1, m.t / .35); m.in_.scale.setScalar(m.k * Math.max(.001, 1 - k)); if (m.meta.tipo === 'pavimento') p.y = PAV + T.alt / 2 * (1 - k); if (k >= 1) { if (!m.meta.fisso) m.meta.vita = Math.min(m.meta.vita, .4); via(m); rientra?.(m, 'fuga'); continue; } }
    else if (m.stato === 'ruggito') { m.in_.scale.setScalar(m.k * (1 + .1 * Math.sin(m.t * 34) * Math.max(0, 1 - m.t / 1.5))); p.y += (alto - p.y) * Math.min(1, dt * 6); if (!m.evocato && m.t > .7) { m.evocato = true; evoca?.(m); } if (m.t > 1.6) { m.stato = 'va'; m.t = 0; m.cade = 0; m.sparo = Math.min(m.sparo, 1.2); m.in_.scale.setScalar(m.k); passeggia(m); } }
    if (capo && m.atto > 1 && !m.lampo && m.stato !== 'carica') { const f = (m.atto - 1) * (.09 + .05 * Math.sin(m.eta * 6)); for (const x of m.mats) x.emissive.setRGB(f, 0, 0); }
    m.g.rotation.y = m.stato === 'fugge' && m.t > .7 ? Math.atan2(m.meta.pos.x - p.x, m.meta.pos.z - p.z) : Math.atan2(-p.x, -p.z); m.in_.rotation.x = m.stato === 'terra' ? -.18 - 1.3 * m.giu : p.y < -.6 && m.stato !== 'spia' && m.stato !== 'muore' ? -.18 * (T.tomba ? .4 : 1) : 0;
    // punto debole scoperto: anello giallo che pulsa
    m.aperta = m.stato === 'carica' || m.stato === 'terra' && m.t > .4 || m.stato === 'stordito' || m.stato === 'ride' || m.stato === 'spia' && m.t > .25 || m.stato === 'va' && (m.bocca || m.gonfia); m.punto.visible = m.aperta; if (m.aperta) { locale(m, m.punto.position).addScaledVector(C.set(0, -p.y, r).normalize(), T.alt * .25); /* un po' verso l'occhio, cosi' resta sopra la bocca vista da ogni altezza */ m.punto.scale.setScalar(Math.min(T.alt * (T.tomba ? .36 : .5), r * .3) * (1 + .15 * Math.sin(m.eta * 13))); }
    const ic = m.stato === 'stordito' || m.stato === 'terra' ? ICONE.stelle : m.stato === 'ride' ? ICONE.ride : m.bottino ? ICONE.colpi : m.stato === 'carica' ? ICONE.attento : null; m.icona.visible = !!ic; if (ic) { m.icona.material = ic; m.icona.position.set(0, T.alt * (.5 - .22 * m.giu) + .2 + Math.sin(m.eta * 8) * .03, 0); m.icona.scale.setScalar(Math.min(.34 + T.alt * .12, .1 + r * .2)); }
    if (m.coperchio) { alza(m, Math.min(1, dt * 11)); if (m.scossa > 0) { m.scossa = Math.max(0, m.scossa - dt * 5); m.coperchio.material.emissive.setScalar(m.scossa * .5); m.coperchio.rotation.z = Math.sin(m.scossa * 22) * .2 * m.scossa; m.coperchio.position.z -= m.scossa * dt * 1.5; } }
    const q = Math.max(0, 1 - (p.y - T.alt / 2 - PAV - su_) / 2.6); m.ombra.position.x = p.x; m.ombra.position.z = p.z; m.ombra.position.y = PAV + .005 + su_; m.ombra.scale.setScalar(T.alt * 1.35 * (.5 + .5 * q)); m.ombra.material.opacity = m.stato === 'esce' ? Math.min(1, m.t * .6) * q : m.stato === 'svanito' ? q * m.mats[0].opacity : q;
  }
  for (let i = palle.length; i--;) { const p = palle[i]; if (!p) continue; const d = p.g.position.length(); if (d < .42) { palla(p); toglipalla(p); continue; } p.g.position.addScaledVector(D.copy(p.g.position).normalize(), -p.vel * dt); p.g.rotation.x += dt * 4; }
}
