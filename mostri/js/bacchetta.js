// La bacchetta che lancia maialini e il forziere della Strega Madre, da cui esce.
// Qui c'e' tutto: il modello in mano, i maialini che volano e scoppiano, che cosa c'e' nel forziere e com'e' vestito. main.js chiama equipaggia, lancia, passo, sposta, forziere.
import * as THREE from 'three';
import { scena, camera, tela, PAV, SOF, MURO } from './scena.js';
import { Pezzi, arma, mani, camMani, braccio, modelli } from './arma.js';
import { Parti } from './strega.js';
import { pelle } from './cose.js';
import { luci, LUCE, FUMO, STELLA, ANELLO, SCINTILLA, STELLINA, schizza, macchia } from './particelle.js';
import * as M from './mostri.js';
import * as Mi from './missioni.js';
import * as Pi from './pianta.js';
import { dati, salva, guadagna } from './progressi.js';
import { SIMBOLI } from './forzieri.js';
import { suona } from './suoni.js';
import { su } from './eventi.js';
const V = THREE.Vector3, R = Math.random, A = new V(), B = new V(), D = new V(), ROSA = 0xff8fc0, VERDE = 0x8dff3a; let C = null; // C = { preso, botta, orecchio, dir } da main.js
export const collega = c => { C = c; // i simboli qui e non fuori: forzieri.js puo' non essere ancora pronto quando questo file si carica
  SIMBOLI.Bacchetta = '<path d="M9 58c5-9 3-11 9-17s5-9 12-14l6 6c-5 7-9 6-14 12s-9 9-13 13z" fill="#b87338"/><path d="M12 50l6 4M18 42l6 4" stroke="#8a46e0" stroke-width="4"/><path d="M34 26l-9-7-9 4 5 3 1 6 6-1 2 5zM38 30l7 9-4 9-3-5-6-1 1-6-5-2z" fill="#a56bff"/><path d="M41 11l11 1 1 11-11 8-9-9z" fill="#8dff3a"/><path d="M41 11l11 1-10 8z" fill="#e6ffc0"/><path d="M58 32l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM28 4l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM58 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>';
  SIMBOLI.Maialino = '<path d="M14 30C2 30 0 18 4 12c6 8 12 6 18 10zM50 30c12 0 14-12 10-18-6 8-12 6-18 10z" fill="#ffe9c0"/><circle cx="32" cy="36" r="20" fill="#ff9fb4"/><path d="M17 22l1-12 11 7zM47 22l-1-12-11 7z" fill="#e8688c"/><ellipse cx="32" cy="42" rx="9" ry="7" fill="#e8688c"/><g fill="#4a0f26"><circle cx="28.500" cy="42" r="2"/><circle cx="35.500" cy="42" r="2"/><circle cx="24" cy="31" r="3"/><circle cx="40" cy="31" r="3"/></g><path d="M14 28q18-14 36 0" fill="none" stroke="#8dff3a" stroke-width="4"/>';
};

// --- l'arma: lenta e con pochi colpi, ma ogni maialino prende anche chi sta vicino. guida = quanto perdona la mira, intorno = quanto danno arriva ai vicini, porta = quanto vale in piu' su varchi e tombe (come il fucile), tetto = il massimo che moltiplica un punto debole, visto che lo cerca da sola
export const ARMA = { nome: 'Bacchetta', chi: 'bacchetta', danno: 3.2, cad: 1, colpi: 4, guida: .11, porta: 1.6, tetto: 2.2, spinta: .5, intorno: .8, raggio: 1.2 };
// livello 1: appena vinta. 2: cinque maialini. 3: nuvola piu' larga e piu' forte
export const MASSIMO = 3, livello = () => Math.min(MASSIMO, dati.bacchetta || 0);
let nuova = false; // appena vinta: la partita dopo comincia con la bacchetta gia' in mano
export function equipaggia(P, R3) { const l = livello(); svuota(); if (!l) return; if (!modelli.bacchetta) { costruisci(); allevamento(); R3.initTexture(pelle().map); R3.initTexture(oink.material.map); } R3.compile(mani, camMani); ARMA.colpi = l > 1 ? 5 : 4; ARMA.raggio = l > 2 ? 1.5 : 1.2; P.forza.bacchetta = l > 2 ? 1.25 : 1; P.armi.splice(1, 0, 'bacchetta'); if (nuova) P.arma = 'bacchetta'; }
su('sparo', ({ arma }) => { if (arma === 'bacchetta') nuova = false; });

// --- com'e' fatta: legno storto con la faccia, due alette e una gemma stretta tra le radici
const GEMMA = new V(.004, .212, -.1);
function ramo(punti, raggi, lati = 9, passi = 26) { // un tubo storto: raggi = quanto e' grosso lungo la strada
  const c = new THREE.CatmullRomCurve3(punti.map(p => new V(...p))), g = new THREE.TubeGeometry(c, passi, 1, lati, false), P = g.attributes.position, q = new V(); for (let i = 0; i <= passi; i++) { c.getPointAt(i / passi, q); const u = i / passi * (raggi.length - 1), k = Math.min(raggi.length - 2, Math.floor(u)), r = raggi[k] + (raggi[k + 1] - raggi[k]) * (u - k); for (let j = 0; j <= lati; j++) { const n = i * (lati + 1) + j, s = r * (1 + .09 * Math.sin(j / lati * 6.283 * 3 + i * .35)); P.setXYZ(n, q.x + (P.getX(n) - q.x) * s, q.y + (P.getY(n) - q.y) * s, q.z + (P.getZ(n) - q.z) * s); } } g.computeVertexNormals(); return g; }
function costruisci() {
  const LEGNO = 0x9a5a2c, SCURO = 0x6a3a1c, CHIARO = 0xc98a4a, VIOLA = 0x8a46e0, CREMA = 0xffe9c0, ORO = 0xffc23a, p = new Pezzi();
  p.metti(ramo([[0, -.15, .035], [.012, -.1, .034], [-.01, -.045, .022], [.016, .02, .0], [-.01, .085, -.035], [.006, .14, -.068], [.002, .172, -.084]], [.02, .024, .022, .031, .029, .021, .024]), LEGNO).palla(SCURO, .027, 0, -.155, .035, 1, .8, 1).palla(ORO, .011, 0, -.18, .035);
  for (const [y, z, x] of [[-.125, .036, .006], [-.103, .035, .01], [-.081, .031, .005], [-.059, .026, -.005]]) p.metti(new THREE.TorusGeometry(.0235, .0072, 7, 18), y === -.059 || y === -.125 ? CREMA : VIOLA, x, y, z, Math.PI / 2 + .18, 0, .12);
  // tre radici che stringono la gemma, e i nodi del legno
  for (let i = 0; i < 3; i++) { const a = [Math.PI - .15, .15, -Math.PI / 2][i], x = Math.cos(a), z = Math.sin(a), G = GEMMA; p.metti(ramo([[G.x + x * .012, G.y - .05, G.z + .016 + z * .012], [G.x + x * .036, G.y - .03, G.z + z * .036], [G.x + x * .043, G.y + .004, G.z + z * .043], [G.x + x * .026, G.y + .031, G.z + z * .026]], [.013, .01, .007, .002], 6, 10), i % 2 ? LEGNO : SCURO); }
  p.palla(CHIARO, .013, .035, .0, .006).palla(SCURO, .0075, .044, .0, .01).metti(ramo([[-.015, .1, -.04], [-.04, .118, -.04], [-.052, .145, -.045]], [.01, .007, .003], 6, 8), LEGNO).palla(0x8fd83a, .016, -.06, .155, -.045, 1.2, .5, .9);
  // alette da pipistrello sotto la gemma
  for (const s of [-1, 1]) { const f = new THREE.Shape(), Q = (a, b, c, d) => f.quadraticCurveTo(a * s, b, c * s, d); f.moveTo(0, .004); Q(.012, .034, .034, .044); Q(.066, .05, .084, .022); Q(.066, .024, .062, .002); Q(.05, .012, .04, -.012); Q(.03, .004, .018, -.018); Q(.01, -.008, 0, -.016); p.metti(new THREE.ExtrudeGeometry(f, { depth: .004, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2 }), VIOLA, s * .016, .142, -.062, -.2, -s * .35); }
  // la faccia: occhi, sopracciglia, naso a pomello e un sorriso storto coi denti
  p.occhi(.0185, .0165, .052, .014).metti(new THREE.CapsuleGeometry(.0045, .022, 4, 8), SCURO, -.021, .076, .022, 0, 0, Math.PI / 2 - .4).metti(new THREE.CapsuleGeometry(.0045, .022, 4, 8), SCURO, .021, .078, .022, 0, 0, Math.PI / 2 + .12).palla(CHIARO, .0115, .002, .031, .034, 1, .9, 1.3).metti(new THREE.TorusGeometry(.016, .0042, 6, 14, 2.5), 0x3a1420, .002, .021, .027, -.1, 0, Math.PI + .32).metti(new THREE.BoxGeometry(.006, .008, .005), CREMA, -.004, .004, .031).metti(new THREE.BoxGeometry(.006, .007, .005), CREMA, .009, .006, .031);
  const g = arma('bacchetta', { corpo: p, od: .0185, or: .0165, oy: .052, oz: .014, bocca: .1, punta: GEMMA, suo: anima }); g.scale.setScalar(.9);
  const gemma = new THREE.Mesh(new THREE.IcosahedronGeometry(.031, 0).scale(.92, 1.2, .92), new THREE.MeshPhongMaterial({ color: 0x5fe81e, emissive: 0x58ff10, flatShading: true, shininess: 120, specular: 0xffffff })), luceT = tela(64, (q, n) => { const k = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); k.addColorStop(0, '#fff'); k.addColorStop(.25, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = k; q.fillRect(0, 0, n, n); });
  const alone = new THREE.Sprite(new THREE.SpriteMaterial({ map: luceT, color: 0x6aff20, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); alone.scale.setScalar(.16);
  const stelleT = tela(64, q => { q.translate(32, 32); q.fillStyle = '#fff'; q.shadowColor = '#fff'; q.shadowBlur = 8; q.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? 5 : 27; q.lineTo(Math.cos(a) * l, Math.sin(a) * l); } q.fill(); }), S = new THREE.BufferGeometry(); S.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); const scintille = new THREE.Points(S, new THREE.PointsMaterial({ map: stelleT, color: 0xd8ff8a, size: .021, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); scintille.frustumCulled = false;
  const punta = new THREE.Group(); punta.position.copy(GEMMA); punta.add(gemma, alone, scintille); g.add(punta); Object.assign(g.userData, { gemma, alone, scintille, punta_: punta, colpetto: 9, giro: 0 });
}
const NS = 9, liscio = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// si muove da sola: la gemma pulsa e si spegne man mano che finiscono i maialini. Per ricaricare fa una giravolta e si riaccende
function anima(dt, g, { P, pieno, ric, p, daTiro }) {
  const k = g.userData, t = P.tempo, c = ric ? liscio((p - .55) / .3) : pieno, batte = .5 + .5 * Math.sin(t * 5), botto = Math.max(0, 1 - daTiro * 4), G = k.gemma; k.viva = (k.viva ?? 1) + ((.12 + .88 * c) - (k.viva ?? 1)) * Math.min(1, dt * 9); const v = k.viva;
  G.material.emissiveIntensity = v * (.55 + .35 * batte) + botto; G.rotation.y += dt * (1.2 + botto * 16); G.scale.setScalar(.9 + .1 * v + .05 * batte * v - botto * .25); k.alone.material.opacity = Math.min(1, v * (.45 + .25 * batte) + botto * .5); k.alone.scale.setScalar(.15 + .03 * batte * v + botto * .14);
  const a = k.scintille.geometry.attributes.position; for (let i = 0; i < NS; i++) { const f = (t * .42 + i / NS) % 1, w = i * 2.4 + t * 2.2, r = (.052 - .03 * f) * (1 + botto); a.setXYZ(i, Math.cos(w) * r, -.05 + f * .14, Math.sin(w) * r); } a.needsUpdate = true; k.scintille.material.opacity = v;
  // colpo di polso in avanti quando tira, giravolta quando ricarica
  const frusta = daTiro < .5 ? Math.sin(Math.min(1, daTiro / .12) * Math.PI / 2) * (1 - liscio((daTiro - .12) / .38)) : 0, q = ric ? liscio((p - .1) / .55) : 0; g.rotation.set(-.12 - frusta * .75, 0, -.1 + Math.sin(t * 1.3) * .02 - q * Math.PI * 2); g.position.set(.004, -.022 + (ric ? Math.sin(Math.min(1, p / .65) * Math.PI) * .05 : 0), -.02 - frusta * .04);
}
// dove si vede la punta sullo schermo, riportato nel mondo grande: i maialini escono proprio da li'
function punta(q) { const g = modelli.bacchetta; g.updateWorldMatrix(true, false); g.localToWorld(q.copy(GEMMA)).project(camMani); q.z = .5; q.unproject(camera).sub(camera.position).normalize(); return q.multiplyScalar(.6).add(camera.position); }

// --- i maialini: una riserva fissa, sempre in scena e quasi sempre invisibili
const porci = []; let oink = null, oinkT = 0;
function allevamento() {
  const p = new Parti(); p.palla('rosa', 0, 0, -.02, .135, .128, .16).palla('rosa', 0, .035, .125, .1, .095, .09).di(new THREE.CylinderGeometry(.045, .052, .05, 14), 'rosa2', 0, .02, .215, Math.PI / 2); // corpo, testa, grugno
  for (const s of [-1, 1]) { p.palla('bocca', s * .017, .022, .242, .01, .014, .005).palla('denti', s * .043, .075, .19, .026, .03, .018).palla('nero', s * .04, .075, .206, .011, .015, .008).di(new THREE.ConeGeometry(.035, .075, 4), 'rosa2', s * .078, .118, .11, .3, 0, -s * .7, 1, 1, .5); for (const z of [.06, -.1]) p.tubo('rosa', [[s * .07, -.08, z], [s * .1, -.14, z - .03]], .035, .027, 8, 3).palla('nero', s * .101, -.145, z - .035, .027, .018, .027); }
  p.palla('legno', 0, .075, .105, .096, .078, .088).di(new THREE.TorusGeometry(.03, .009, 6, 16), 'oro', -.035, .125, .165, -.7).di(new THREE.TorusGeometry(.03, .009, 6, 16), 'oro', .035, .125, .165, -.7).palla('gemma', -.035, .125, .165, .024, .024, .01, -.7).palla('gemma', .035, .125, .165, .024, .024, .01, -.7); // cuffia e occhialoni da aviatore
  p.di(new THREE.TorusGeometry(.098, .022, 7, 20), 'gemma', 0, .015, .06, .1).tubo('gemma', [[.03, .1, .03], [.05, .15, -.08], [.02, .15, -.19], [.06, .19, -.3]], .024, .012, 6, 10).tubo('gemma', [[.0, .1, .03], [-.03, .17, -.06], [-.01, .2, -.16], [-.05, .23, -.24]], .02, .01, 6, 10); // la sciarpa al vento
  p.tubo('rosa2', [[0, .03, -.17], [.03, .06, -.2], [0, .085, -.22], [-.025, .06, -.235], [.005, .04, -.26]], .014, .007, 6, 14); const corpo = p.maglia('porco').geometry;
  const piuma = s => { const q = new Parti(); [[.27, .035, .0], [.24, .032, -.045], [.19, .028, -.085]].forEach(([l, w, z], i) => q.palla('denti', s * l * .5, .012 * (2 - i), z, l * .5, .012, w, 0, s * (.1 + i * .28), s * .12)); q.palla('rosa', 0, 0, -.02, .03, .03, .05); return q.maglia('ala').geometry; }, ali = [piuma(-1), piuma(1)], mat = pelle();
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(), c = new THREE.Group(), a = ali.map((x, j) => { const m = new THREE.Mesh(x, mat); m.position.set(j ? .085 : -.085, .07, -.02); return m; }); c.add(new THREE.Mesh(corpo, mat), ...a); g.add(c); g.visible = false; scena.add(g); porci.push({ g, c, a, v: new V(), meta: new V(), nor: new V(), t: 0, n: 0, m: null, p: null, o: null, muro: false, vola: false, detto: false }); }
  oink = new THREE.Sprite(new THREE.SpriteMaterial({ map: tela(256, q => { q.translate(128, 64); q.rotate(-.07); q.font = '400 76px "Bowlby One",Impact,"Arial Black",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; for (const [w, c] of [[22, '#4a0038'], [9, '#fff']]) { q.lineWidth = w; q.strokeStyle = c; q.strokeText('OINK!', 0, 5, 220); } q.fillStyle = '#ff6fb0'; q.fillText('OINK!', 0, 5, 220); }, 128), transparent: true, depthTest: false })); oink.visible = false; oink.renderOrder = 30; scena.add(oink);
}
const via = q => { q.vola = false; q.g.visible = false; q.m = q.p = q.o = null; };
export function svuota() { for (const q of porci) via(q); if (oink) { oink.visible = false; oinkT = 0; } }
su('menu', svuota);
export const inVolo = () => porci.filter(q => q.vola).length;
// h = chi c'e' nel mirino largo (o niente): il maialino parte verso quello, altrimenti va a sbattere dove si guarda
export function lancia(h, dir) {
  const q = porci.find(x => !x.vola) || porci.reduce((a, b) => a.t > b.t ? a : b); via(q); punta(q.g.position); q.m = h?.m || null; q.p = h?.p || null; q.o = h?.o || null; q.muro = !h; q.t = 0; q.n = 0; q.detto = false; q.vola = true;
  if (!h) { const r = Pi.raggio(dir), y = dir.y < 0 ? (PAV - camera.position.y) / dir.y : (SOF - camera.position.y) / Math.max(.001, dir.y), l = MURO / Math.max(.001, Math.hypot(dir.x, dir.z)), t = r ? r.t : Math.min(y, l); q.meta.copy(dir).multiplyScalar(t).add(camera.position); if (r) q.nor.copy(r.n); else if (y < l) q.nor.set(0, dir.y < 0 ? 1 : -1, 0); else q.nor.set(-dir.x, 0, -dir.z).normalize(); } else dove(q);
  q.v.copy(q.meta).sub(q.g.position).normalize(); q.v.y += .22; q.v.normalize(); q.g.scale.setScalar(.12); q.g.visible = true; q.g.lookAt(A.copy(q.g.position).add(q.v)); const o = q.g.position;
  luci.metti(STELLA, o, null, .03, .11, .12, VERDE); luci.metti(ANELLO, o, null, .02, .17, .22, ROSA, { o: .7 }); for (let i = 0; i < 9; i++) { B.set(R() - .5, R() - .4, R() - .5).multiplyScalar(1.3).addScaledVector(q.v, .6); luci.metti(i % 3 ? SCINTILLA : STELLINA, o, B, .035, .008, .3 + R() * .25, i % 2 ? VERDE : ROSA, { k: i % 3 ? 2 : 0, g: 1.5 }); }
}
// il punto da raggiungere: se il punto debole e' scoperto punta li'. Falso quando il bersaglio non c'e' piu'
function dove(q) { if (q.m) { if (!M.vivi.includes(q.m) || !M.mirabile(q.m)) return false; if (q.m.aperta) M.punto(q.m, q.meta); else q.meta.copy(q.m.pos); return true; } if (q.p) { if (!M.palle.includes(q.p)) return false; q.meta.copy(q.p.g.position); return true; } if (q.o) { if (!Mi.bersagli.includes(q.o)) return false; q.meta.copy(q.o.pos); return true; } return false; }
function unAltro(q) { let b = 2; q.m = q.p = q.o = null; for (const m of M.vivi) { if (!M.mirabile(m)) continue; A.subVectors(m.pos, q.g.position); const d = A.length(); if (d < b && A.dot(q.v) > 0) { b = d; q.m = m; } } return !!q.m && dove(q); }
const distante = (m, p) => { const y = Math.max(0, Math.abs(m.pos.y - p.y) - Math.max(0, m.T.alt / 2 - m.r)); return Math.hypot(m.pos.x - p.x, y, m.pos.z - p.z); };
// un passo di tutti. vale = si sta giocando: altrimenti i maialini in volo scoppiano subito senza fare danni
export function passo(dt, P, vale) {
  if (oinkT > 0) { oinkT -= dt; const k = 1 - oinkT / .8; oink.position.y += dt * .4 * Math.min(1, oink.userData.s); const s = oink.userData.s * Math.min(1, k * 6) * (1 + .15 * Math.max(0, 1 - k * 4)); oink.scale.set(s, s / 2, 1); oink.material.opacity = Math.min(1, oinkT * 4); if (oinkT <= 0) oink.visible = false; }
  for (const q of porci) { if (!q.vola) continue; const g = q.g, p = g.position; q.t += dt; if (!vale && q.t > .25) { scoppia(q, P, null, false); continue; }
    if (!q.muro && !dove(q) && !unAltro(q)) { q.muro = true; q.nor.set(0, 0, 0); q.meta.copy(p).addScaledVector(q.v, .9); } // bersaglio sparito: ancora un metro e poi scoppia
    A.subVectors(q.meta, p); const manca = A.length(); A.multiplyScalar(1 / (manca || 1)); q.v.lerp(A, Math.min(1, dt * (2.6 + q.t * 6))).normalize(); const vel = Math.min(6.5, 2.6 + q.t * 7); p.addScaledVector(q.v, vel * dt);
    // i mobili bassi li scavalca, contro l'armadio ci sbatte
    let urto = null; if (Pi.pianta.usa) for (const m of Pi.pianta.mobili) { const x = p.x - m.c.x, z = p.z - m.c.z, su_ = PAV + m.h; if (Math.abs(x * m.ux + z * m.uz) > m.w / 2 + .12 || Math.abs(x * m.vx + z * m.vz) > m.d / 2 + .12 || p.y > su_ + .15 || p.y < PAV + (m.K.sotto || 0) - .05) continue; if (m.h < 1.3) p.y += Math.min(su_ + .16 - p.y, dt * 5); else urto = q; }
    g.scale.setScalar(Math.min(.8, .12 + q.t * 2.6)); q.c.position.y = Math.sin(q.t * 17) * .03; q.c.rotation.z = Math.sin(q.t * 9) * .3; q.c.scale.set(1, 1 + .07 * Math.sin(q.t * 34), 1); const ala = Math.sin(q.t * 42) * .75; q.a[0].rotation.z = -ala - .15; q.a[1].rotation.z = ala + .15; g.lookAt(B.copy(p).add(q.v));
    if (!q.detto && q.t > .08) { q.detto = true; suona('strillo', C.orecchio(p)); } if ((q.n -= dt) <= 0) { q.n = .035; B.copy(q.v).multiplyScalar(-.5); B.y += .15; D.copy(p).addScaledVector(q.v, -.14); luci.metti(R() < .5 ? LUCE : FUMO, D, B, .14, .02, .45, R() < .6 ? ROSA : VERDE, { somma: .7, o: .6 }); if (R() < .45) { B.x += R() - .5; B.y += R() * .6; B.z += R() - .5; luci.metti(STELLINA, D, B, .07, .01, .5, R() < .5 ? VERDE : 0xfff0a0, { vr: 5 }); }
      if (Pi.attiva()) { const w = Pi.muroVerso(p.x, p.z); if (w && Math.hypot(p.x, p.z) > w.t - .1) urto = q; } else if (Math.hypot(p.x, p.z) > 7) urto = q; }
    if (vale) { let chi = null; for (const m of M.vivi) if (M.mirabile(m) && distante(m, p) < .13 + m.r * .75) { chi = m; break; } if (!chi) for (const x of M.palle) if (x.g.position.distanceTo(p) < .17 + (x.r || .17)) { chi = x; break; } if (!chi) for (const o of Mi.bersagli) if (o.pos.distanceTo(p) < .14 + Math.min(.42, o.r)) { chi = o; break; } if (chi) { scoppia(q, P, chi, true); continue; } }
    if (urto || q.muro && manca < .22 || q.t > 2.6 || p.y < PAV + .1 || p.y > SOF + .05) { if (q.muro && manca < .4 && q.nor.lengthSq()) macchia(R() * 4 | 0, q.meta, q.nor, .75, ROSA, 8, { cresce: .2 }); scoppia(q, P, null, vale); }
  }
}
// la nuvola rosa. chi = preso in pieno (o niente); quelli intorno prendono un po' meno. Un maialino vale un colpo solo nel conto della mira
const presi = [];
function scoppia(q, P, chi, vale) {
  const p = D.copy(q.g.position); via(q); nuvola(p, vale); if (!vale) return; P.sparati++; presi.length = 0; const r = ARMA.raggio;
  for (const m of M.vivi) if (m !== chi && M.mirabile(m) && distante(m, p) < r + m.r * .4) presi.push(m); for (const x of M.palle) if (x !== chi && x.g.position.distanceTo(p) < r) presi.push(x); for (const o of Mi.bersagli) if (o !== chi && o.pos.distanceTo(p) < r * .7 + o.r * .5) presi.push(o);
  if (!chi && !presi.length) return; P.presi++; C.botta(); if (chi) { const m = chi.T ? chi : null; if (m?.aperta) M.punto(m, C.dir); else C.dir.copy(p); C.dir.sub(camera.position).normalize(); colpo(chi, 1); } C.dir.set(0, 1, 0); for (const x of presi) colpo(x, ARMA.intorno); camera.getWorldDirection(C.dir); // dir verso l'alto: la nuvola non fa colpi critici
}
const H = { m: null, p: null, o: null, a: 0, d: 0 };
function colpo(x, quota) { H.m = H.p = H.o = null; if (x.T) { if (!M.vivi.includes(x) || !M.mirabile(x)) return; H.m = x; } else if (x.g) { if (!M.palle.includes(x)) return; H.p = x; } else { if (!Mi.bersagli.includes(x)) return; H.o = x; } C.preso(H, ARMA, quota); }
function nuvola(p, forte) {
  const d = A.subVectors(p, camera.position).length() || 1, k = ARMA.raggio * Math.min(1, .25 + d / 3.2); /* da vicino e' piu' piccola: non deve coprire tutto lo schermo */ suona('scoppio', C.orecchio(p)); luci.metti(LUCE, p, null, .5, k * 1.9, .28, ROSA, { o: .8 }); luci.metti(STELLA, p, null, .25, k * .95, .15, 0xffffff); luci.metti(ANELLO, p, null, .2, k * 1.9, .4, ROSA); luci.metti(ANELLO, p, null, .1, k * 1.2, .5, VERDE, { o: .7 });
  for (let i = 0; i < 11; i++) { B.set(R() - .5, R() - .4, R() - .5).normalize().multiplyScalar(k * (1.1 + R() * 1.3)); luci.metti(FUMO, p, B, .3, k * (.55 + R() * .35), .5 + R() * .45, [0xff9fd0, 0xffc4e2, 0xff78b4][i % 3], { somma: .15, o: .6, freno: 3.4, vr: R() - .5 }); } for (let i = 0; i < 9; i++) { B.set(R() - .5, R() - .2, R() - .5).multiplyScalar(5); luci.metti(i % 3 ? SCINTILLA : STELLINA, p, B, .08, .01, .5 + R() * .3, i % 2 ? VERDE : 0xfff0a0, { g: 4, freno: 1, k: i % 3 ? 3 : 0 }); }
  if (!forte) return; schizza(p, ROSA, 12, 2.6, .03); oink.position.copy(p); oink.position.y += .22; oink.userData.s = Math.max(1, d) * .38; oink.scale.setScalar(.001); oink.visible = true; oinkT = .8;
}
// chi gioca cammina: scorrono anche i maialini in volo
export function sposta(x, z) { for (const q of porci) if (q.vola) { q.g.position.x -= x; q.g.position.z -= z; q.meta.x -= x; q.meta.z -= z; } if (oinkT > 0) { oink.position.x -= x; oink.position.z -= z; } }

// --- il forziere della strega: solo se la sconfiggi. La prima volta c'e' la bacchetta, poi monete (un po' piu' del solito) o ogni tanto un potenziamento
const MONETE = [[.65, 7, 11, 1], [.93, 12, 18, 2], [1, 30, 30, 3]], POTENZIA = 1 / 3, VESTE = { titolo: 'Il forziere della strega!', testo: 'Colpiscilo tre volte, se hai coraggio!', veste: 'strega', colpo: n => suona(['incanto', 'risatina', 'risata', 'strillo'][n], null) };
export function forziere(P) {
  P.forziere = false; const l = livello();
  if (!l) { dati.bacchetta = 1; nuova = true; salva(); return { ...VESTE, g: 3, nome: 'Bacchetta dei maialini', cosa: 'Lancia maialini con le ali. È tua per sempre, in ogni partita!', simbolo: 'Bacchetta', novita: { che: 'arma', titolo: 'Arma nuova', testo: 'Bacchetta dei maialini' } }; }
  if (l < MASSIMO && R() < POTENZIA) { dati.bacchetta = l + 1; salva(); const [nome, cosa] = l === 1 ? ['Un maialino in più', 'Adesso la bacchetta ne tiene cinque'] : ['Nuvola gigante', 'I maialini scoppiano più forte e più largo']; return { ...VESTE, g: l + 1, nome, cosa, simbolo: 'Maialino', novita: { che: 'arma', titolo: 'Bacchetta più forte', testo: nome } }; }
  const c = R(), [, a, b, g] = MONETE.find(x => c < x[0]), n = a + Math.floor(R() * (b - a + 1)); guadagna(P, n); salva(); return { ...VESTE, g, nome: `${n} monete`, cosa: 'Le teneva nascoste nel cappello', simbolo: 'Monete' };
}
// la riga nella scheda della missione
export const promessa = () => { const l = livello(); return !l ? 'In palio: la bacchetta che lancia maialini' : l < MASSIMO ? 'In palio: monete, o la bacchetta più forte' : 'In palio: un forziere pieno di monete'; };
// il vestito del forziere: pezzi aggiunti una volta sola al disegno di index.html, nascosti finche' non serve (colori e fumo nel CSS, [data-veste=strega])
{ const f = document.querySelector('#forziere svg'), metti = (s, dove, x) => f.querySelector(s)?.insertAdjacentHTML(dove, x);
  metti('.raggi', 'afterend', '<g class="strega"><g class="ali"><path d="M44 120C20 66-14 62-34 74c12 6 14 16 12 28 10-4 18 0 22 10 8-6 16-4 20 6 8-4 16-2 24 2z"/><path d="M196 120c24-54 58-58 78-46-12 6-14 16-12 28-10-4-18 0-22 10-8-6-16-4-20 6-8-4-16-2-24 2z"/></g></g>');
  metti('.coperchio', 'beforeend', '<g class="strega"><path d="M46 86c2-18 8-30 20-40M46 62l22 24M58 44l10 42M42 78c10-2 18 0 26 8M48 60c8 2 14 8 18 18" class="tela"/><g class="cappello"><path d="M84 26c12-22 20-46 24-74 8-18 34-26 58-10-16-2-26 4-26 18 0 24 8 46 18 66z" fill="#2b1446"/><path d="M90 14q31 14 60 0l7 14q-37 14-74 0z" fill="#8dff3a"/><path d="M108 14h24v18h-24zM114 20v7h12v-7z" fill="#ffc62e" fill-rule="evenodd"/><path d="M50 30c20-10 120-10 140 0 4 14-144 14-140 0z" fill="#3b1c5e"/><path d="M84 23q36 12 73 0l2 4q-38 13-77 0z" fill="#8dff3a"/><circle cx="166" cy="-58" r="7" fill="#8dff3a"/></g></g>');
  metti('.cassa', 'beforeend', '<g class="strega"><path d="M206 150c-16 2-30 12-40 34M206 168c-10 2-18 8-24 18M206 138l-46 56M190 140c0 10 6 18 16 22M176 152c2 16 12 28 24 34" class="tela"/><path d="M120 82c-20 0-29 12-29 26 0 9 4 14 10 17v11h38v-11c6-3 10-8 10-17 0-14-9-26-29-26z" fill="#f4ecd2"/><path d="M110 127v9M120 127v9M130 127v9" stroke="#5b4a63" stroke-width="3"/><path d="M116 120l4-7 4 7z" fill="#3b2447"/><g class="occhi"><ellipse cx="108" cy="108" rx="8" ry="9"/><ellipse cx="132" cy="108" rx="8" ry="9"/></g></g>');
  f.insertAdjacentHTML('beforeend', '<defs><radialGradient id="fumoS"><stop stop-color="#8dff3a"/><stop offset=".45" stop-color="#7dff3a" stop-opacity=".6"/><stop offset="1" stop-color="#5fd020" stop-opacity="0"/></radialGradient></defs><g class="strega fumo">' + [[52, 92, 20], [96, 98, 15], [150, 96, 17], [194, 92, 21], [26, 190, 19], [214, 192, 20], [120, 200, 16]].map(([x, y, r], i) => `<circle fill="url(#fumoS)" cx="${x}" cy="${y}" r="${r * 1.6}" style="animation-delay:${-i * .43}s"/>`).join('') + '</g>'); }
