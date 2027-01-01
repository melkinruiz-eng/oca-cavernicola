// Quello che la Strega Madre ti tira addosso: maialini, pipistrelli, zucche e pozioni. Volano verso il punto dov'eri quando li ha lanciati: chi si sposta davvero li schiva, oppure si colpiscono in volo.
import * as THREE from 'three';
import { scena, camera, PAV } from './scena.js';
import { sensori } from './sensori.js';
import { Parti, tavolozza, LUCI } from './strega.js';
import { schizza, luci, LUCE, FUMO, ANELLO, SCINTILLA } from './particelle.js';
import { suona } from './suoni.js';
import { annuncia } from './eventi.js';
const R = Math.random, V = THREE.Vector3, A = new V(), B = new V();
// dura = secondi di volo, alto = quanto si alza a meta' strada, curva = quanto scarta di lato, gira = capriole al secondo
export const COSE = {
  maiale: { tinta: 0xff9fb4, r: .24, danno: .5, dura: 1.5, alto: .55, gira: 1.1, curva: 0 },
  pipistrello: { tinta: 0x8a6cff, r: .23, danno: .45, dura: 1.15, alto: .1, gira: 0, curva: .55 },
  zucca: { tinta: 0xff8a1f, r: .25, danno: .75, dura: 1.9, alto: .8, gira: .6, curva: 0 },
  pozione: { tinta: 0xa6ff2e, r: .2, danno: .35, dura: 1.35, alto: .45, gira: 1.9, curva: .15 },
};
const FORME = {
  maiale() { const p = new Parti(); p.palla('rosa', 0, 0, -.03, .135, .125, .165).palla('rosa', 0, .035, .125, .1, .095, .09).di(new THREE.CylinderGeometry(.045, .052, .05, 14), 'rosa2', 0, .02, .215, Math.PI / 2); for (const s of [-1, 1]) { p.palla('bocca', s * .017, .022, .242, .01, .014, .005).palla('denti', s * .043, .078, .19, .026, .03, .018).palla('nero', s * .04, .078, .206, .011, .015, .008).di(new THREE.ConeGeometry(.035, .075, 4), 'rosa2', s * .07, .135, .11, .3, 0, -s * .5, 1, 1, .5);
      for (const z of [.06, -.11]) p.tubo('rosa', [[s * .07, -.08, z], [s * .1, -.15, z + .02]], .035, .027, 8, 3).palla('nero', s * .101, -.155, z + .021, .027, .018, .027);
      const ala = new THREE.Shape(); ala.moveTo(0, 0); ala.lineTo(.13, .15); ala.lineTo(.29, .1); ala.quadraticCurveTo(.21, .07, .2, 0); ala.quadraticCurveTo(.13, .03, .1, -.04); ala.quadraticCurveTo(.06, .0, 0, -.03); p.di(new THREE.ExtrudeGeometry(ala, { depth: .012, bevelEnabled: false }), 'veste2', s * .1, .05, -.03, 0, s < 0 ? Math.PI : 0, 0); }
    p.tubo('rosa2', [[0, .03, -.19], [.03, .06, -.22], [0, .085, -.24], [-.025, .06, -.255], [.005, .04, -.28]], .013, .006, 6, 14); return p; },
  pipistrello() { const p = new Parti(); p.palla('veste2', 0, 0, 0, .1, .11, .09).palla('capelli2', 0, -.02, .045, .06, .065, .05); for (const s of [-1, 1]) { p.di(new THREE.ConeGeometry(.035, .1, 4), 'veste2', s * .055, .125, 0, 0, 0, -s * .3).palla('occhio', s * .037, .035, .08, .026).palla('nero', s * .034, .035, .102, .009).di(new THREE.ConeGeometry(.01, .035, 5), 'denti', s * .02, -.035, .095, Math.PI); const ala = new THREE.Shape(); ala.moveTo(0, .03); ala.lineTo(.17, .14); ala.lineTo(.36, .05); ala.quadraticCurveTo(.28, .04, .25, -.05); ala.quadraticCurveTo(.18, 0, .14, -.08); ala.quadraticCurveTo(.08, -.02, 0, -.05); p.di(new THREE.ExtrudeGeometry(ala, { depth: .012, bevelEnabled: false }), 'fodera', s * .07, 0, 0, 0, s < 0 ? Math.PI : 0, 0); } return p; },
  zucca() { const p = new Parti(), g = new THREE.SphereGeometry(.17, 40, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 - .1 * Math.abs(Math.sin(Math.atan2(x, z) * 4)) - .12 * Math.max(0, Math.abs(y) / .17 - .7); P.setXYZ(i, x * k, y * .82 * k, z * k); } g.computeVertexNormals(); p.di(g, 'zucca').tubo('pelle2', [[0, .11, 0], [.01, .17, 0], [.05, .2, .01]], .028, .018, 7, 6); const t = (x, y, w, h, giu) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(0, giu ? -h : h); p.di(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), 'occhio', x, y, .125, 0, x * 1.2); };
    t(-.06, .02, .035, .05); t(.06, .02, .035, .05); t(0, -.005, .015, .025); const b = new THREE.Shape(); b.moveTo(-.1, -.03); b.lineTo(-.06, -.045); b.lineTo(-.04, -.03); b.lineTo(-.01, -.048); b.lineTo(.015, -.032); b.lineTo(.05, -.047); b.lineTo(.1, -.03); b.quadraticCurveTo(0, -.13, -.1, -.03); p.di(new THREE.ExtrudeGeometry(b, { depth: .05, bevelEnabled: false }), 'occhio', 0, 0, .115); return p; },
  pozione() { const p = new Parti(); p.di(new THREE.LatheGeometry([[0, -.13], [.07, -.125], [.115, -.07], [.115, -.02], [.075, .04], [.036, .07], [.034, .13], [.046, .135], [.046, .15], [0, .15]].map(q => new THREE.Vector2(...q)), 20), 'gemma').di(new THREE.CylinderGeometry(.03, .027, .05, 10), 'legno', 0, .17).di(new THREE.TorusGeometry(.04, .009, 6, 18), 'oro', 0, .075, 0, Math.PI / 2).palla('denti', 0, -.035, .1, .042, .045, .025); for (const s of [-1, 1]) p.palla('nero', s * .016, -.032, .122, .011, .013, .006); p.di(new THREE.BoxGeometry(.035, .012, .01), 'denti', 0, -.08, .112); return p; },
};
let mat = null; const pronti = {}, scorta = {};
export function pelle() { if (!mat) { const T = tavolozza().image, k = T.getContext('2d'); for (const [x, y, r, c] of LUCI) { k.fillStyle = c; k.fillRect(x - r, y - r, r * 2, r * 2); } const t = new THREE.CanvasTexture(T); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; mat = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .28, side: THREE.DoubleSide }); } return mat; } // la pelle di tutte le cose: la tavolozza della strega, con occhi e gemme che brillano
function forma(c) { if (scorta[c]?.length) return scorta[c].pop(); const g = new THREE.Group(), m = new THREE.Mesh(pronti[c] ||= FORME[c]().maglia(c).geometry, pelle()); g.add(m); return g; }
export const nomi = Object.keys(COSE), ritrova = p => { p.g.scale.setScalar(1); p.g.rotation.set(0, 0, 0); (scorta[p.cosa] ||= []).push(p.g); };
// nasce nella mano di chi la tira e aspetta li'; poi parti() la fa volare
export function crea(c, danno, piccola = 1) { const K = COSE[c], g = forma(c); g.scale.setScalar(.01); scena.add(g); return { g, cosa: c, piccola, r: K.r * piccola, danno: Math.max(4, Math.round(danno * K.danno * (piccola < 1 ? .5 : 1))), tinta: K.tinta, vel: 0, t: 0, inMano: true }; }
export function parti(p, lato = 0, dura = 1) { const K = COSE[p.cosa]; p.inMano = false; p.t = 0; p.p0 = p.g.position.clone(); p.meta = camera.position.clone(); p.meta.y -= .08; p.dura = K.dura * dura * (sensori.ar ? 1 : 1.25); p.curva = lato || K.curva * (R() < .5 ? -1 : 1); p.fase = R() * 6; suona('lancio'); }
// vero quando ha finito: 'preso' se ti ha colpito, 'via' se ha sbattuto altrove
export function vola(p, dt, orecchio) {
  const K = COSE[p.cosa], g = p.g; p.t += dt; g.scale.setScalar(Math.min(1, g.scale.x + dt * 4) * 1); if (p.piccola < 1) g.scale.setScalar(Math.min(p.piccola, g.scale.x)); if (p.inMano) { g.rotation.y = Math.atan2(-g.position.x, -g.position.z); g.rotation.z = Math.sin(p.t * 22) * .15; return null; }
  const k = p.t / p.dura, a = 4 * k * (1 - k); A.subVectors(p.meta, p.p0); B.set(-A.z, 0, A.x).normalize(); g.position.copy(p.p0).addScaledVector(A, k).addScaledVector(B, p.curva * (k < 1 ? a : 0)); g.position.y += K.alto * (k < 1 ? a : -(k - 1) * 4);
  g.rotation.y = Math.atan2(A.x, A.z); if (K.gira) g.rotation.x = -p.t * K.gira * 6.28; else { g.children[0].scale.x = .72 + .3 * Math.sin(p.t * 26 + p.fase); g.rotation.z = p.curva * Math.cos(k * 3.14) * .8; } if (p.cosa === 'maiale') g.children[0].scale.y = 1 + .08 * Math.sin(p.t * 30);
  if (!p.detto && k > .12) { p.detto = true; suona(p.cosa === 'maiale' ? 'oink' : p.cosa === 'pipistrello' ? 'verso' : 'finta', orecchio(g.position), 'stridulo'); } if (R() < dt * 40) { B.set(0, .2, 0); luci.metti(p.cosa === 'pozione' ? LUCE : FUMO, g.position, B, .2, .02, .5, p.tinta, { somma: p.cosa === 'pozione' ? 1 : .5, o: .6 }); }
  const d = A.subVectors(g.position, camera.position).length(); if (k > .55 && d < .4) return 'preso'; if (k > 1.25 || g.position.y < PAV + .08) { botto(p); suona(p.cosa === 'maiale' ? 'oink' : 'sfonda', orecchio(g.position)); annuncia('schivato', { p }); return 'via'; } return null;
}
export function botto(p) { const q = p.g.position; schizza(q, p.tinta, p.cosa === 'pozione' ? 26 : 16, 2.6, .035); luci.metti(ANELLO, q, null, .15, 1.1, .35, p.tinta); for (let i = 0; i < 8; i++) { B.set(R() - .5, R() - .3, R() - .5).multiplyScalar(4); luci.metti(SCINTILLA, q, B, .06, .01, .5, p.tinta, { k: 3, g: 4 }); } }
