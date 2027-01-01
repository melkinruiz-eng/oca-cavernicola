// La Strega Madre: com'e' fatta (tutta di forme nostre, niente file) e come combatte.
// Entra ed esce dai varchi, ne apre di nuovi, chiama i pipistrelli da buchi diversi, lancia palle di melma e graffia. Il suo punto debole e' il cuore verde sul petto: si scopre quando alza le braccia.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAV, SOF, crudo, dado } from './scena.js';
import { luci, LUCE, SCINTILLA, FUMO, ANELLO } from './particelle.js';
import { varchi, CREPA, fissa, colpetto } from './varchi.js';
import * as Pi from './pianta.js';
import { suona } from './suoni.js';
import { annuncia } from './eventi.js';
const V = THREE.Vector3, R = Math.random, VERDE = 0xa6ff2e, VIOLA = 0xa040ff;

// --- com'e' fatta. I colori stanno in una tavolozza 256x256 a quadretti di 32; 'occhio' e 'gemma' brillano di luce propria (vedi OCCHI in materiali.js)
const TINTE = { pelle: '#5b9a45', pelle2: '#39692f', veste: '#2b1740', veste2: '#46205e', fodera: '#8c1f74', nero: '#0d0812', oro: '#b5852b', capelli: '#a9a2ba', capelli2: '#6d6484', denti: '#e6d9a6', artigli: '#1b1018', bocca: '#4a0f26', labbra: '#7a2b3f', rosa: '#ff9fb4', rosa2: '#e8688c', zucca: '#f47a14', legno: '#8a5a30', legno2: '#4f2a12', bianco: '#f6f2e8', oro2: '#f2982c' }, NOMI = Object.keys(TINTE);
export const LUCI = [[240, 240, 15, '#c8ff3a', 1], [240, 200, 15, '#7dff3a', 1]]; // gli occhi e il cuore
const casella = n => n === 'occhio' ? [246, 240] : n === 'gemma' ? [246, 200] : [16 + 32 * (NOMI.indexOf(n) % 7), 16 + 32 * Math.floor(NOMI.indexOf(n) / 7)];
export function tavolozza() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#123'; g.fillRect(0, 0, 256, 256); for (const n of NOMI) { const [x, y] = casella(n); g.fillStyle = TINTE[n]; g.fillRect(x - 16, y - 16, 32, 32); } return { image: c, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }; }
export class Parti { // mette insieme forme di colori diversi in un disegno solo
  constructor() { this.g = []; }
  di(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { g = (g.index ? g.toNonIndexed() : g).applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz))); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); const n = g.attributes.position.count, [u, v] = casella(col), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = u / 256; a[i * 2 + 1] = v / 256; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); this.g.push(g); return this; }
  palla(col, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, n = 14) { return this.di(new THREE.SphereGeometry(1, n, Math.round(n * .7)), col, x, y, z, rx, ry, rz, sx, sy, sz); }
  // un tubo che si stringe lungo una curva: dita, ciocche, naso, la punta del cappello
  tubo(col, punti, r0, r1, lati = 8, passi = 10) { const c = new THREE.CatmullRomCurve3(punti.map(p => new V(...p))), g = new THREE.TubeGeometry(c, passi, 1, lati, false), P = g.attributes.position, q = new V(); for (let i = 0; i <= passi; i++) { c.getPointAt(i / passi, q); const r = r0 + (r1 - r0) * (i / passi) ** .9; for (let j = 0; j <= lati; j++) { const k = i * (lati + 1) + j; P.setXYZ(k, q.x + (P.getX(k) - q.x) * r, q.y + (P.getY(k) - q.y) * r, q.z + (P.getZ(k) - q.z) * r); } } g.computeVertexNormals(); return this.di(g, col); }
  // stoffa: anelli [raggio, altezza, avanti] con le pieghe; l'ultimo anello e' strappato a punte
  stoffa(col, anelli, { pieghe = 9, onda = .07, strappo = 0, schiaccia = .8, n = 72, seme = 7, taglio = null } = {}) { const r = dado(seme), T = Array.from({ length: n }, () => r()), P = [], X = [], A = anelli.length; for (let j = 0; j < A; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = i % n, [q, y, z = 0] = anelli[j], f = j / (A - 1), w = 1 + onda * f * Math.cos(a * pieghe) + onda * .5 * f * Math.sin(a * (pieghe * 2 - 3)), giu = j === A - 1 ? -strappo * (i % 4 === 2 ? 1 : i % 2 ? .45 : 0) * (.45 + T[(k >> 2) << 2] * .9) : 0; P.push(Math.sin(a) * q * w, y + giu, Math.cos(a) * q * w * schiaccia + z); }
    for (let j = 0; j < A - 1; j++) for (let i = 0; i < n; i++) { if (taglio && taglio((i + .5) / n * Math.PI * 2)) continue; const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; X.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(X); g.computeVertexNormals(); return this.di(g, col); }
  maglia(nome) { const m = new THREE.Mesh(mergeGeometries(this.g), new THREE.MeshBasicMaterial({ map: tavolozza.una ||= tavolozza() })); m.name = nome + '_m'; return m; }
}
const gruppo = (nome, x, y, z, parti, ...figli) => { const g = new THREE.Group(); g.name = nome; g.position.set(x, y, z); if (parti) g.add(parti.maglia(nome)); if (figli.length) g.add(...figli); return g; };
function faiTesta() {
  const p = new Parti(), r = dado(91); // faccia lunga, mento in fuori, naso a becco, occhi accesi sotto sopracciglia cattive
  p.palla('pelle', 0, .13, 0, .135, .175, .135).palla('pelle', 0, .02, .05, .085, .1, .09).tubo('pelle', [[0, .0, .09], [0, -.05, .14], [0, -.06, .19], [0, -.035, .215]], .052, .014).palla('pelle', -.082, .09, .07, .05, .038, .05).palla('pelle', .082, .09, .07, .05, .038, .05);
  p.tubo('pelle', [[0, .165, .115], [0, .15, .2], [0, .1, .265], [0, .035, .272]], .034, .01).palla('pelle', -.026, .1, .165, .024).palla('pelle', .026, .1, .165, .024).palla('pelle2', .021, .135, .205, .013).palla('pelle2', -.07, .03, .11, .011);
  for (const s of [-1, 1]) { p.palla('nero', s * .058, .165, .1, .043, .034, .034, 0, 0, s * .35).palla('occhio', s * .058, .163, .118, .029, .024, .024, 0, 0, s * .35).palla('nero', s * .054, .16, .14, .007, .015, .006); p.tubo('capelli2', [[s * .012, .187, .14], [s * .05, .212, .142], [s * .105, .245, .1]], .013, .005, 6, 6); p.tubo('pelle', [[s * .115, .14, 0], [s * .19, .175, -.02], [s * .27, .25, -.05]], .04, .004, 7, 8).tubo('pelle2', [[s * .13, .145, .014], [s * .19, .177, 0], [s * .24, .22, -.025]], .018, .003, 6, 6); }
  const bocca = new THREE.Shape(); bocca.moveTo(-.082, .032); bocca.quadraticCurveTo(0, -.02, .082, .032); bocca.quadraticCurveTo(0, -.085, -.082, .032); p.di(new THREE.ExtrudeGeometry(bocca, { depth: .02, bevelEnabled: false, curveSegments: 10 }), 'bocca', 0, .015, .122); // il ghigno, coi denti storti
  for (const [x, y, h, su] of [[-.055, .03, .026, 1], [-.03, .013, .034, 1], [.006, .004, .024, 1], [.034, .014, .036, 1], [.056, .03, .02, 1], [-.018, -.03, .024, -1], [.022, -.028, .028, -1]]) p.di(new THREE.ConeGeometry(.009, h, 5), 'denti', x, y + (su > 0 ? -h / 2 + .008 : h / 2), .146, su > 0 ? Math.PI : 0);
  for (let i = 0; i < 26; i++) { const a = .75 + i / 25 * (Math.PI * 2 - 1.5), x = Math.sin(a), z = Math.cos(a), l = .34 + r() * .3, w = .05 + r() * .09; p.tubo(i % 3 ? 'capelli' : 'capelli2', [[x * .1, .24, z * .1], [x * .165, .16, z * .15], [x * (.19 + w), .16 - l * .5, z * .17 - .02], [x * (.16 + w * 1.6), .16 - l, z * .17 - .03 - w * .4]], .027, .004, 5, 7); }
  // cappello: falda ondulata, cono piegato, fascia d'oro con un pipistrello
  const falda = new THREE.RingGeometry(.1, .33, 40, 4).rotateX(-Math.PI / 2), F = falda.attributes.position; for (let i = 0; i < F.count; i++) { const x = F.getX(i), z = F.getZ(i), q = Math.hypot(x, z), a = Math.atan2(x, z); F.setXYZ(i, x * (1 + .06 * Math.sin(a * 5)), (q - .1) * .24 * Math.sin(a * 2 + .7) - (q - .1) * .18, z * (1 + .05 * Math.sin(a * 4 + 1))); } falda.computeVertexNormals(); p.di(falda.clone(), 'veste', 0, .262, -.01, .1).di(falda, 'fodera', 0, .255, -.01, .1);
  p.tubo('veste', [[0, .245, -.01], [0, .4, -.02], [.02, .54, -.06], [.1, .63, -.15], [.19, .6, -.25]], .168, .006, 18, 18).tubo('veste2', [[.0, .438, -.03], [.0, .47, -.04]], .118, .106, 18, 2).di(new THREE.TorusGeometry(.157, .021, 7, 28), 'oro', 0, .29, -.01, Math.PI / 2 + .1, 0, 0, 1, 1, 1);
  p.di(new THREE.TorusGeometry(.038, .009, 6, 4), 'oro', 0, .305, .158, 0, 0, Math.PI / 4).palla('gemma', 0, .305, .158, .019); for (const s of [-1, 1]) p.di(new THREE.ConeGeometry(.03, .085, 3), 'nero', s * .07, .305, .146, 0, s * .45, -s * 1.45, 1, 1, .4);
  p.palla('gemma', .19, .6, -.25, .018); return p;
}
function faiCorpo() {
  const p = new Parti(); p.stoffa('veste', [[.06, 1.43], [.15, 1.4, -.01], [.215, 1.32, -.02], [.19, 1.16], [.165, 1.02], [.2, .93]], { pieghe: 7, onda: .05, schiaccia: .72 }).palla('pelle', 0, 1.45, .0, .062, .09, .06);
  p.stoffa('fodera', [[.13, 1.38, -.03], [.2, 1.5, -.09], [.27, 1.64, -.16]], { pieghe: 11, onda: .06, strappo: -.1, schiaccia: .8, n: 48, seme: 31, taglio: a => a < .95 || a > Math.PI * 2 - .95 }).stoffa('veste', [[.137, 1.375, -.035], [.208, 1.5, -.097], [.28, 1.645, -.168]], { pieghe: 11, onda: .06, strappo: -.1, schiaccia: .8, n: 48, seme: 31, taglio: a => a < .95 || a > Math.PI * 2 - .95 }); // il colletto alto
  p.di(new THREE.TorusGeometry(.185, .022, 7, 30), 'oro', 0, 1.0, 0, Math.PI / 2, 0, 0, 1, .74, 1); // cintura
  const d = .155; p.palla('gemma', 0, 1.235, d + .012, .05, .06, .035).di(new THREE.TorusGeometry(.064, .014, 7, 22), 'oro', 0, 1.235, d + .002); for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.3; p.palla(i % 2 ? 'denti' : 'oro', Math.sin(a) * .165, 1.3 + Math.abs(a) * .062 - .01, .085 + Math.cos(a) * .075, .013); } // il cuore, appeso a una collana di dentini
  for (const s of [-1, 1]) p.palla('veste2', s * .2, 1.345, -.01, .085, .07, .085, 0, 0, -s * .3); return p;
}
const faiGonna = () => new Parti().stoffa('veste', [[.19, .06], [.235, -.1], [.31, -.33], [.39, -.56], [.47, -.74]], { pieghe: 9, onda: .13, strappo: .24, schiaccia: .85, seme: 5 }).stoffa('veste2', [[.17, .03], [.2, -.15], [.27, -.42], [.34, -.68], [.38, -.84]], { pieghe: 8, onda: .15, strappo: .2, schiaccia: .85, seme: 17 }).stoffa('fodera', [[.15, 0], [.16, -.3], [.24, -.62], [.27, -.88]], { pieghe: 7, onda: .16, strappo: .14, schiaccia: .85, n: 48, seme: 23 });
const faiBraccio = s => new Parti().stoffa('veste', [[.062, .03], [.07, -.1], [.082, -.28]], { pieghe: 5, onda: .06, schiaccia: 1, n: 20 });
function faiAvambraccio(s) { // manica a campana e mano con dita lunghissime
  const p = new Parti().stoffa('veste', [[.08, .03], [.095, -.08], [.14, -.2], [.18, -.27]], { pieghe: 6, onda: .1, strappo: .12, schiaccia: .9, n: 40, seme: 40 + s }).stoffa('fodera', [[.07, .0], [.085, -.09], [.128, -.2], [.165, -.262]], { pieghe: 6, onda: .1, strappo: .09, schiaccia: .9, n: 40, seme: 44 + s }).tubo('pelle', [[0, 0, 0], [0, -.16, .005], [0, -.33, .02]], .036, .028, 9, 6).palla('pelle', 0, -.365, .025, .046, .055, .026);
  [[-.034, .15, -.2], [-.012, .18, -.06], [.012, .175, .07], [.034, .145, .2]].forEach(([x, l, a]) => { const q = Math.sin(a), y0 = -.4; p.tubo('pelle', [[x, y0, .025], [x + q * l * .5, y0 - l * .5, .055], [x + q * l, y0 - l * .86, .04]], .0155, .01, 6, 7).tubo('artigli', [[x + q * l * .97, y0 - l * .82, .043], [x + q * l * 1.15, y0 - l * 1.08, .03], [x + q * l * 1.2, y0 - l * 1.3, -.005]], .0125, .001, 5, 6).palla('pelle2', x + q * l * .5, y0 - l * .5, .057, .0175); });
  p.tubo('pelle', [[-s * .035, -.36, .03], [-s * .085, -.4, .07], [-s * .09, -.455, .085]], .016, .01, 6, 6).tubo('artigli', [[-s * .09, -.45, .085], [-s * .092, -.5, .08], [-s * .085, -.53, .06]], .012, .001, 5, 5); return p;
}
// --- le mosse del corpo: pose scritte a mano, [tempo, x, y, z] in radianti per ogni giuntura
const E3 = new THREE.Euler(), Q4 = new THREE.Quaternion();
function clip(nome, d, pose) { const T = []; for (const k in pose) { const P = pose[k], t = P.map(x => x[0] * d), v = []; if (k.endsWith('!')) { for (const x of P) v.push(x[1], x[2], x[3]); T.push(new THREE.VectorKeyframeTrack(k.slice(0, -1) + '.position', t, v, THREE.InterpolateSmooth)); } else { for (const x of P) { Q4.setFromEuler(E3.set(x[1], x[2], x[3])); v.push(Q4.x, Q4.y, Q4.z, Q4.w); } T.push(new THREE.QuaternionKeyframeTrack(k + '.quaternion', t, v)); } } return new THREE.AnimationClip(nome, d, T); }
const due = (n, f) => ({ [n + 'S']: f(-1), [n + 'D']: f(1) });
function mosse() {
  const giro = (...P) => [...P, [1, ...P[0].slice(1)]], volo = (b, a, q) => ({ gonna: giro([0, .12 * q, 0, 0], [.25, .24 * q, 0, .07 * q], [.5, .12 * q, 0, 0], [.75, .2 * q, 0, -.07 * q]), testa: giro([0, .06, 0, .05], [.5, .02, .1, -.06]), ...due('braccio', s => giro([0, b, 0, s * a], [.5, b + .12, 0, s * (a + .16)])), ...due('avambraccio', s => giro([0, -1.15, 0, s * -.2], [.5, -1.35, 0, s * -.1])) });
  return Object.fromEntries([
    clip('Idle', 2.6, volo(.1, .28, 1)), clip('Flying', 2.2, volo(-.25, .42, 1.6)), clip('Walk', 2.2, volo(-.25, .42, 1.6)),
    clip('Jump', 1.4, { gonna: [[0, .5, 0, 0], [1, .15, 0, 0]], testa: [[0, .5, 0, 0], [.6, .1, 0, 0], [1, 0, 0, 0]], ...due('braccio', s => [[0, -.1, 0, s * .06], [.55, -.5, 0, s * .2], [1, -.25, 0, s * .5]]), ...due('avambraccio', () => [[0, -.3, 0, 0], [1, -1.2, 0, 0]]) }),
    // artigli tirati indietro, poi la sferzata
    clip('Bite_InPlace', .8, { testa: giro([0, .12, 0, 0], [.5, -.12, 0, .05]), gonna: giro([0, .3, 0, 0], [.5, .1, 0, 0]), ...due('braccio', s => giro([0, -1.5, 0, s * 1.0], [.5, -1.7, 0, s * 1.15])), ...due('avambraccio', s => giro([0, -1.5, 0, s * -.3], [.5, -1.75, 0, s * -.3])) }),
    clip('Bite_Front', .5, { testa: [[0, -.2, 0, 0], [.4, .3, 0, 0], [1, .1, 0, 0]], gonna: [[0, 0, 0, 0], [1, .5, 0, 0]], ...due('braccio', s => [[0, -2.2, 0, s * .9], [.35, -1.5, 0, s * -.15], [1, -.5, 0, s * .1]]), ...due('avambraccio', () => [[0, -1.2, 0, 0], [.35, -.15, 0, 0], [1, -.7, 0, 0]]) }),
    // l'incantesimo: braccia al cielo, petto scoperto
    clip('Incanto', .9, { testa: giro([0, -.35, 0, .08], [.5, -.45, 0, -.08]), corpo: giro([0, -.1, 0, 0], [.5, -.14, 0, 0]), gonna: giro([0, .25, 0, .06], [.5, .3, 0, -.06]), ...due('braccio', s => giro([0, -.25, 0, s * 2.35], [.5, -.35, 0, s * 2.55])), ...due('avambraccio', s => giro([0, -.35, 0, s * .3], [.5, -.55, 0, s * .15])) }),
    // il lancio: la mano con la cosa va dietro la testa, trema, e poi parte
    clip('Lancio', 1.1, { testa: [[0, .1, 0, 0], [.35, -.2, -.25, .1], [.68, -.25, -.3, .12], [.82, .35, .1, 0], [1, .15, 0, 0]], corpo: [[0, 0, 0, 0], [.4, -.18, -.35, 0], [.68, -.2, -.4, 0], [.82, .35, .3, 0], [1, .15, 0, 0]], gonna: [[0, .2, 0, 0], [.6, .05, 0, 0], [1, .3, 0, 0]], braccioD: [[0, -.3, 0, .5], [.35, -2.5, 0, .75], [.68, -2.7, 0, .8], [.82, -1.3, 0, .1], [1, -.7, 0, .2]], avambraccioD: [[0, -1.2, 0, 0], [.35, -1.5, 0, 0], [.68, -1.7, 0, 0], [.82, -.1, 0, 0], [1, -.6, 0, 0]], braccioS: [[0, -.2, 0, -.5], [.5, -1.3, 0, -.5], [1, .3, 0, -.7]], avambraccioS: [[0, -1, 0, 0], [.5, -.5, 0, 0], [1, -1.2, 0, 0]] }),
    clip('Indica', .9, { testa: [[0, 0, 0, 0], [.35, .1, 0, .1], [1, .05, 0, .05]], gonna: [[0, .15, 0, 0], [1, .2, 0, 0]], braccioD: [[0, -.3, 0, .4], [.3, -2.6, 0, .3], [.5, -1.55, 0, .05], [1, -1.55, 0, .05]], avambraccioD: [[0, -1.2, 0, 0], [.3, -.8, 0, 0], [.5, -.05, 0, 0], [1, -.05, 0, 0]], braccioS: [[0, -.3, 0, -.4], [1, .2, 0, -.7]], avambraccioS: [[0, -1.2, 0, 0], [1, -1.5, 0, 0]] }),
    clip('Yes', .7, { testa: giro([0, -.4, 0, 0], [.25, -.28, 0, .05], [.5, -.45, 0, 0], [.75, -.3, 0, -.05]), 'corpo!': giro([0, 0, .95, 0], [.25, 0, .97, 0], [.5, 0, .95, 0], [.75, 0, .97, 0]), gonna: giro([0, .1, 0, 0], [.5, .2, 0, 0]), ...due('braccio', s => giro([0, -.2, 0, s * .6], [.5, -.3, 0, s * .7])), ...due('avambraccio', s => giro([0, -1.9, 0, s * -.5], [.5, -2, 0, s * -.5])) }),
    clip('No', 1.1, { testa: giro([0, .35, 0, .3], [.25, .4, .3, 0], [.5, .35, 0, -.3], [.75, .4, -.3, 0]), corpo: giro([0, .2, 0, .08], [.5, .2, 0, -.08]), gonna: giro([0, -.1, 0, .1], [.5, -.1, 0, -.1]), ...due('braccio', s => giro([0, .15, 0, s * .2], [.5, .05, 0, s * .3])), ...due('avambraccio', () => giro([0, -.3, 0, 0], [.5, -.4, 0, 0])) }),
    clip('Death', 1, { testa: [[0, 0, 0, 0], [.3, -.8, 0, .2], [1, .7, 0, .5]], corpo: [[0, 0, 0, 0], [.3, -.35, 0, 0], [1, .5, 0, 0]], gonna: [[0, 0, 0, 0], [1, .9, 0, 0]], ...due('braccio', s => [[0, -.3, 0, s * .4], [.3, -.4, 0, s * 2.4], [1, .1, 0, s * .2]]), ...due('avambraccio', () => [[0, -1, 0, 0], [1, -.1, 0, 0]]) }),
  ].map(c => [c.name, c]));
}
export function costruisci() {
  const arto = (s, n) => gruppo('braccio' + n, s * .215, 1.35, 0, faiBraccio(s), gruppo('avambraccio' + n, 0, -.27, 0, faiAvambraccio(s))); const s = new THREE.Group(), corpo = faiCorpo(); for (const g of corpo.g) g.translate(0, -.95, 0);
  const bs = arto(-1, 'S'), bd = arto(1, 'D'), testa = gruppo('testa', 0, .53, .02, faiTesta()); for (const b of [bs, bd]) b.position.y -= .95; s.add(gruppo('corpo', 0, .95, 0, corpo, gruppo('gonna', 0, 0, 0, faiGonna()), testa, bs, bd)); s.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(s, true); return { s, clip: mosse(), h: b.max.y - b.min.y, y0: b.min.y };
}

// --- come combatte
const MAX = 12, A = new V(), B = new V(), C = new V(), D = new V(), caso = a => a[Math.floor(R() * a.length)], ang = p => Math.atan2(p.x, -p.z), liscio = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const SUE = { va: 1, canta: 1, indica: 1, lancia: 1, plana: 1, tuffo: 1, dentro: 1, tira: 1, cucu: 1 }; // gli stati che si muovono da qui; gli altri (esce, carica, salta, torna, stordito, ruggito, muore) sono quelli di tutti
const buoni = () => varchi.filter(v => v.fisso && v.m.visible && v.eta > CREPA && v.tipo !== 'tomba' && !v.gigante), pipi = vivi => vivi.reduce((n, m) => n + (m.tipo === 'bat' && m.stato !== 'muore'), 0);
const LIVELLI = [{ sciame: 4, tetto: 7, cd: 1.9 }, { sciame: 6, tetto: 9, cd: 1.5 }, { sciame: 8, tetto: 12, cd: 1.1 }];
export const inizia = m => { Object.assign(m, { cd: .5, ferite: 0, fuori: 0, mossa: '', fatte: 0, verso_: R() < .5 ? -1 : 1, incl: 0, volta: null, scappa: false, subito: 0, lista: [], poi: '', cosa: null, ultima: '', visti: [] }); };
const mani = (m, n, k = 1) => { for (let i = 0; i < n; i++) { const s = R() < .5 ? 'S' : 'D', o = m.ossa[s]; o.getWorldPosition(A); B.set(R() - .5, R() - .1, R() - .5).multiplyScalar(.9 * k); luci.metti(R() < .6 ? LUCE : SCINTILLA, A, B, .13 * k, .02, .35 + R() * .3, R() < .7 ? VERDE : VIOLA, { k: 2 }); } };
function cambia(m, stato, K, clip, una = false, vel = 1) { m.stato = stato; m.t = 0; m.subito = 0; m.passi = 0; if (clip) K.anima(m, clip, una, vel); }
// la cosa da tirare: compare nella mano, e se le scoppia li' resta stordita
const mano = (m, q) => m.ossa.D.localToWorld(q.set(0, -.56, .1));
function prendi(m, K) { const L = ['maiale', 'pipistrello', 'zucca', 'pozione'].filter(c => c !== m.ultima); m.ultima = caso(L); m.cosa = K.tira(m, m.ultima); mano(m, m.cosa.g.position); luci.metti(ANELLO, m.cosa.g.position, null, .6, .05, .3, VERDE); }
// un lancio dura 1.1 secondi. Vero quando la cosa e' partita
function lancio(m, dt, K, t) { if (t < 0) return; if (!m.passi) { m.passi = 1; prendi(m, K); K.anima(m, 'Lancio', true); } if (m.cosa) { if (!K.palle.includes(m.cosa)) { m.cosa = null; m.scoppio = true; return; } mano(m, m.cosa.g.position); if (t > .8) { K.lascia(m.cosa); m.cosa = null; if (m.stato === 'cucu' && R() < .5) suona('risatina', K.orecchio(m.pos), .7); } } }
const scoppiata = (m, K) => { if (!m.scoppio) return false; m.scoppio = false; annuncia('strega-scoppio', { m }); K.stordisci(m, 2.2); return true; };
// dove aprire il prossimo varco: meglio alle spalle o di lato, mai addosso a un altro
function nuovo(K) { const sg = K.sguardo(), a = sg + (R() < .5 ? -1 : 1) * (.9 + R() * 2), tipo = caso(['muro', 'muro', 'muro', 'pavimento', 'soffitto']); const d = Pi.fissa() ? Pi.posto(tipo, varchi, { ang: a, lontano: 1.35 }) || Pi.posto('muro', varchi, { ang: a, lontano: 1.2 }) || Pi.posto('pavimento', varchi, { ang: a, lontano: 1.2 }) : K.libero(a, tipo); if (!d) return null; const v = fissa(d); v.nuovo = false; v.suo = true; crudo(VIOLA, v.pz.tinta.value); v.pz.tL.value.setHex(VIOLA); return v; }
export function apri(K) { const v = nuovo(K); if (v) { suona('bussa', K.orecchio(v.pos)); annuncia('strega-apre', { v }); } return v; }
export const puoAprire = () => varchi.filter(v => v.fisso && v.m.visible && v.tipo !== 'tomba').length < MAX;
function entraDa(m, v) { const T = m.T; m.varco = v; m.da = v.pos.clone().addScaledVector(v.nor, -T.alt * .78); m.a = v.pos.clone().addScaledVector(v.nor, T.alt * .62); if (v.tipo === 'pavimento') m.a.y = PAV + T.alt * .6; if (v.tipo === 'soffitto') m.a.y = SOF - T.alt * .62; m.piano.normal.copy(v.nor); m.piano.constant = -v.nor.dot(v.pos); for (const x of m.mats) { const b = x.userData.buca, d = v.pz.b; for (const n of ['bN', 'bP', 'bU', 'bV', 'bF']) b[n].value = d[n].value; b.bC.value = d.bC.value; } }
export const nasce = m => { m.ossa ||= { S: m.g.getObjectByName('avambraccioS'), D: m.g.getObjectByName('avambraccioD'), C: m.g.getObjectByName('corpo') }; inizia(m); entraDa(m, m.varco); m.pos.copy(m.da); };
function tuffati(m, K, scappa = false) { const L = buoni().filter(v => scappa || v !== m.varco || R() < .2); if (!L.length) return false; L.sort((a, b) => a.pos.distanceTo(m.pos) - b.pos.distanceTo(m.pos)); const v = L[Math.min(L.length - 1, scappa ? 0 : R() * 2 | 0)]; cambia(m, 'tuffo', K, 'Flying', false, 1.6); m.meta = v; m.scappa = scappa; m.p0 = m.pos.clone(); m.lancio = 0; for (const x of m.mats) x.emissive.set(0); suona(scappa ? 'urlo' : 'risata', K.orecchio(m.pos)); return true; }
// all'ultimo colpo di ogni fase non muore: scappa nei muri, e la partita va alla fase dopo
export const fuggi = (m, K) => { m.pausa = m.dopo = 0; if (!tuffati(m, K, true)) { m.sparita = true; } };
function scegli(m, K, L) {
  const n = pipi(K.vivi), apribile = puoAprire(), O = []; if (!m.fatte && n < L.tetto) return 'canta'; if (m.fatte === 1 && apribile) return 'indica';
  const M = (x, w) => { if (w > 0 && x !== m.mossa) O.push([x, w]); }; M('canta', n < L.tetto - 2 ? 3.2 : 0); M('indica', apribile ? 1.5 + .4 * m.atto : 0); M('lancia', 1.3); M('tira', 2.6); M('cucu', buoni().length > 2 && m.fatte > 2 ? 2.6 : 0); M('plana', 1.8 + .3 * m.atto); M('tuffo', m.fuori > 5 && buoni().length > 1 ? 1.6 : 0);
  let r = R() * O.reduce((s, o) => s + o[1], 0); for (const o of O) if ((r -= o[1]) <= 0) return o[0]; return 'lancia';
}
// il prossimo varco: dietro = quanto le piace spuntare alle spalle di chi gioca (negativo: davanti)
function scegliVarco(m, K, no = [], dietro = .3) { const L = buoni().filter(v => Math.hypot(v.pos.x, v.pos.z) > 1.1), nuovi = L.filter(v => !no.includes(v)), sg = K.sguardo(), voto = new Map(); for (const v of nuovi.length ? nuovi : L) voto.set(v, -Math.cos(ang(v.pos) - sg) * dietro + R() * 1.4); let b = null; for (const [v, x] of voto) if (!b || x > voto.get(b)) b = v; return b || m.varco; }
function esciDa(m, v, K) { entraDa(m, v); m.pos.copy(m.da); m.fuori = 0; m.fatte = R() < .5 ? 0 : 2; m.cd = .35; m.ferite = m.ferite0 = 0; m.vx = m.vz = 0; cambia(m, 'esce', K, 'Jump', true); m.t = .3; m.detto = false; annuncia('strega-torna', { m }); }
function sbuca(m, v, K) { entraDa(m, v); m.a.copy(v.pos).addScaledVector(v.nor, v.tipo === 'pavimento' || v.tipo === 'soffitto' ? .22 : .02); m.pos.copy(m.da); cambia(m, 'cucu', K, 'Idle'); m.cosa = null; m.scoppio = false; const k = Math.abs(v.nor.y) > .5; m.incl = v.tipo === 'soffitto' ? Math.PI : k ? 0 : .85; m.volta = k ? null : Math.atan2(v.nor.x, v.nor.z); colpetto(v); }
// un passo. K = { vivi, anima, spara, orecchio, sguardo, libero, pipistrello(v, fra), occhio }
export function passo(m, dt, K) {
  const T = m.T, p = m.pos, L = LIVELLI[m.atto - 1], furia = [1, 1.2, 1.45][m.atto - 1], r = Math.hypot(p.x, p.z) || .01; m.fuori += dt; if (m.sparita) { K.via(m); return true; }
  const alto = Math.max(PAV + T.alt * .56, Math.min(SOF - T.alt * .42, T.vol + Math.sin(m.eta * 1.7) * .1)); D.set(-p.x / r, 0, -p.z / r);
  // vola in cerchio intorno a chi gioca, senza attraversare i muri
  const gira = (dist, svelta = 1) => { const a = ang(p) + m.verso_ * .55; let q = Math.min(dist, Pi.limite(Math.sin(a), -Math.cos(a)) - .25); if (q < 1.15) { m.verso_ *= -1; q = Math.min(dist, Math.max(1.15, Pi.limite(p.x, p.z) - .25)); } A.set(Math.sin(a) * q - p.x, 0, -Math.cos(a) * q - p.z); const l = A.length() || 1; m.vx = (m.vx || 0) + (A.x / l * Math.min(1, l) * T.vel * furia * svelta - (m.vx || 0)) * Math.min(1, dt * 2.5); m.vz = (m.vz || 0) + (A.z / l * Math.min(1, l) * T.vel * furia * svelta - (m.vz || 0)) * Math.min(1, dt * 2.5); p.x += m.vx * dt; p.z += m.vz * dt; p.y += (alto - p.y) * Math.min(1, dt * 2.6); if (R() < dt * .12) m.verso_ *= -1; };
  if (m.stato === 'va') {
    m.pausa = 0; m.dopo = 0; gira(2.5); if (m.ora !== m.az.Flying) K.anima(m, 'Flying'); m.verso -= dt; if (m.verso <= 0) { m.verso = 5 + R() * 5; suona('risata', K.orecchio(p)); }
    if (m.ferite > 8 + 2 * m.atto || m.fuori > 15) { m.ferite = 0; if (tuffati(m, K)) return false; }
    if ((m.cd -= dt * furia) > 0) return false; const x = scegli(m, K, L); m.mossa = x; m.fatte++; m.cd = L.cd * (.75 + R() * .5); m.ferite0 = m.ferite;
    if (x === 'canta') { cambia(m, 'canta', K, 'Incanto'); suona('incanto', K.orecchio(p)); annuncia('strega-canta', { m }); m.lista = []; } else if (x === 'indica') cambia(m, 'indica', K, 'Indica', true); else if (x === 'lancia') { cambia(m, 'lancia', K, 'Bite_InPlace', false, .7); suona('soffiata', K.orecchio(p)); } else if (x === 'tira') { cambia(m, 'tira', K, 'Flying'); m.tiri = m.atto > 1 ? 2 : 1; m.fatti = 0; } else if (x === 'cucu') { if (tuffati(m, K)) m.poi = 'cucu'; else m.cd = .3; } else if (x === 'plana') { cambia(m, 'plana', K, 'Bite_InPlace', false, .8); suona('urlo', K.orecchio(p)); } else if (!tuffati(m, K)) m.cd = .3;
  } else if (m.stato === 'canta') { // i pipistrelli escono uno alla volta, ognuno da un buco diverso. Se la colpisci abbastanza l'incantesimo si spezza
    gira(2.6, .25); mani(m, R() < dt * 70 ? 2 : 0, 1.2); m.in_.scale.setScalar(m.k * (1 + .03 * Math.sin(m.t * 24)));
    if (m.ferite - m.ferite0 > 9) { m.ferite0 = m.ferite; m.in_.scale.setScalar(m.k); annuncia('strega-spezza', { m }); K.stordisci(m, 1.9); return false; }
    const quanti = Math.floor((m.t - .7) / (.34 / furia)); while (m.passi < Math.min(quanti, L.sciame)) { m.passi++; if (pipi(K.vivi) + m.passi * .5 >= L.tetto + 2) continue; let V_ = buoni().filter(v => !m.lista.includes(v)); if (!V_.length) { m.lista = []; V_ = buoni(); } const v = caso(V_); if (!v) { if (puoAprire()) apri(K); continue; } m.lista.push(v); colpetto(v); K.pipistrello(v, .35); }
    if (m.t > .7 + L.sciame * .34 / furia + .5) { m.in_.scale.setScalar(m.k); cambia(m, 'va', K, 'Flying'); }
  } else if (m.stato === 'indica') { // punta un muro e li' si apre un varco, che resta
    gira(2.5, .2); if (!m.passi && m.t > .42) { m.passi = 1; const v = puoAprire() && apri(K); if (v) { m.ossa.D.getWorldPosition(A); for (let i = 0; i < 16; i++) { B.lerpVectors(A, v.pos, i / 15); C.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.4); luci.metti(i % 3 ? LUCE : SCINTILLA, B, C, .2, .03, .35 + i * .03, i % 2 ? VIOLA : VERDE, { k: 2 }); } luci.metti(ANELLO, v.pos, null, .2, 1.6, .5, VIOLA); } } if (m.t > 1) cambia(m, 'va', K, 'Flying');
  } else if (m.stato === 'lancia') { // tre palle di melma, che si possono colpire in volo
    gira(2.7, .5); mani(m, R() < dt * 50 ? 1 : 0); const n = 2 + m.atto; if (m.t > .8 + m.passi * .32 && m.passi < n) { const l = (m.passi - (n - 1) / 2) * .34; m.passi++; K.spara(m, l); K.anima(m, 'Bite_Front', true, 1.3); suona('sputo', K.orecchio(p)); } if (m.t > .8 + n * .32 + .4) cambia(m, 'va', K, 'Flying');
  } else if (m.stato === 'tira') { // ti tira addosso la prima cosa che le viene in mente, e spesso poi si va a nascondere
    gira(2.6, .3); lancio(m, dt * furia, K, m.t - .15); if (scoppiata(m, K)) return false; if (m.t > 1.35) { if (++m.fatti < m.tiri) { m.t = 0; m.passi = 0; } else if (buoni().length > 2 && R() < .45 && tuffati(m, K)) m.poi = 'cucu'; else cambia(m, 'va', K, 'Flying'); }
  } else if (m.stato === 'cucu') { // nascondino: sbuca a mezzo busto da un varco, tira, si rinfila e risbuca da un altro
    const v = m.varco, su = .32 / furia, resta = su + 1.15; if (!varchi.includes(v)) { esciDa(m, buoni()[0] || v, K); return false; } const k = m.t < su ? liscio(m.t / su) : m.t < resta ? 1 : 1 - liscio((m.t - resta) / .26); p.lerpVectors(m.da, m.a, k); lancio(m, dt, K, m.t - su + .1); if (scoppiata(m, K)) return false; if (m.ferite - m.ferite0 > 7 && m.t > su && m.t < resta) { m.ferite0 = m.ferite; if (m.cosa) { K.lascia(m.cosa); m.cosa = null; } m.t = resta; suona('urlo', K.orecchio(p)); }
    if (m.t > resta + .3) { m.visti.push(v); if (++m.fatti >= m.tiri) { esciDa(m, scegliVarco(m, K, m.visti), K); return false; } sbuca(m, scegliVarco(m, K, m.visti), K); m.t = -.35; }
    if (m.t < 0 && R() < dt * 30) colpetto(m.varco, .7);
  } else if (m.stato === 'plana') { // viene addosso: da vicino carica l'artigliata
    const v = 2.3 * furia; p.addScaledVector(D, Math.min(v * dt, Math.max(0, r - 1.35))); p.y += (Math.min(alto, K.occhio.y - .1) - p.y) * Math.min(1, dt * 3); if (R() < dt * 30) { B.set(0, .1, 0); luci.metti(FUMO, p, B, .3, .7, .7, 0x6a3a90, { somma: .5, o: .35 }); } if (r < 1.6 || m.t > 2.5) { m.p0 = p.clone(); m.dura = 1.05 / (.8 + .2 * m.atto); cambia(m, 'carica', K, 'Bite_InPlace', false, 1); suona('carica', K.orecchio(p)); }
  } else if (m.stato === 'tuffo') { // vola al varco e ci si infila di testa
    const v = m.meta; if (!varchi.includes(v)) { cambia(m, 'va', K, 'Flying'); m.incl = 0; m.volta = null; return false; } A.copy(v.pos).addScaledVector(v.nor, T.alt * .62); if (v.tipo === 'soffitto') A.y = Math.max(A.y, PAV + T.alt * .5); if (v.tipo === 'pavimento') A.y = Math.max(A.y, PAV + T.alt * .58);
    if (!m.lancio) { B.subVectors(A, p); const l = B.length(), s = (m.scappa ? 4.2 : 3.2) * dt; m.volta = Math.atan2(-v.nor.x, -v.nor.z); if (Math.abs(v.nor.y) > .5) m.volta = null; if (l <= s + .05 || m.t > 2.5) { p.copy(A); m.lancio = 1; m.t = 0; m.p0.copy(p); entraDa(m, v); m.a.copy(p); colpetto(v); } else p.addScaledVector(B, s / l); m.incl += (.35 - m.incl) * Math.min(1, dt * 5); }
    else { const k = Math.min(1, m.t / .55); m.incl = v.tipo === 'pavimento' ? Math.PI * liscio(k * 2.2) : v.tipo === 'soffitto' ? 0 : .35 + 1.1 * liscio(k * 2.2); p.lerpVectors(m.a, m.da, k * k * (k < 1 ? 1 : 1)); if (k >= 1) { suona('risatina', K.orecchio(v.pos), .7); m.in_.scale.setScalar(m.k); if (m.scappa) { K.via(m); return true; } cambia(m, 'dentro', K, 'Idle'); m.dura = (m.poi ? .5 : 1.5 + R()) / furia; m.meta = null; m.fuori = 0; } }
  } else if (m.stato === 'dentro') { // invisibile nei muri: il varco da cui sta per uscire si agita e si sente ridere da li'
    if (!m.meta && m.t > m.dura * .35) { m.meta = scegliVarco(m, K, [m.varco], m.poi ? -.2 : 1); suona('risata', K.orecchio(m.meta.pos)); }
    if (m.meta && R() < dt * 9) { colpetto(m.meta, .8); A.copy(m.meta.pos).addScaledVector(m.meta.nor, .1); B.copy(m.meta.nor).multiplyScalar(.7); luci.metti(LUCE, A, B, .3, .05, .5, VIOLA); } if (m.t > m.dura + .6) { const v = m.meta || m.varco; m.meta = null; m.ferite = 0; if (m.poi) { m.poi = ''; m.visti = []; m.fatti = 0; m.tiri = 2 + m.atto; m.ferite0 = 0; sbuca(m, v, K); } else esciDa(m, v, K); }
  }
  return false;
}
// come sta messa: di testa quando esce da un muro o ci rientra, dritta quando combatte
export function posa(m, dt) {
  if (m.stato === 'esce') { const v = m.varco, k = liscio((m.t - .85) / .6); m.incl = v.tipo === 'soffitto' ? Math.PI * (1 - k) : v.tipo === 'pavimento' ? 0 : 1.45 * (1 - k); m.volta = Math.abs(v.nor.y) > .5 || k > .6 ? null : Math.atan2(v.nor.x, v.nor.z); }
  else if (m.stato !== 'tuffo' && m.stato !== 'dentro' && m.stato !== 'cucu') { m.volta = null; m.incl += ((m.stato === 'plana' || m.stato === 'salta' ? .45 : 0) - m.incl) * Math.min(1, dt * 7); }
  const meta = m.volta ?? Math.atan2(-m.pos.x, -m.pos.z), d = Math.atan2(Math.sin(meta - m.g.rotation.y), Math.cos(meta - m.g.rotation.y)); m.g.rotation.y += m.stato === 'esce' && m.t < .6 || m.stato === 'cucu' && m.t < .05 ? d : d * Math.min(1, dt * 9); m.in_.rotation.x = m.incl;
}
// dove sta davvero il cuore in questo momento, visto dal centro del corpo
export const cuore = (m, q) => m.g.worldToLocal(m.ossa.C.localToWorld(q.set(0, .285, .19)));
export const scoperta = m => m.stato === 'canta' && m.t > .25 || m.stato === 'lancia' && m.t > .2 && m.t < .9 || (m.stato === 'tira' || m.stato === 'cucu') && !!m.cosa;
