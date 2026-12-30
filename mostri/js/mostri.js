// I mostri: come escono dai varchi, come si muovono, come attaccano.
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from '../../lib/three/examples/jsm/utils/SkeletonUtils.js';
import { scena, nuovaOmbra, nuovoVarco, togliVarco, schizza, PAV, TLUCE } from './mondo.js';
import { suona } from './suoni.js';
// alt = altezza in metri, vol = quota di volo (niente = cammina), vel = metri al secondo, spara = ogni quanti secondi
export const TIPI = {
  greendemon: { nome: 'Cornino', alt: .95, vita: 2, vel: .85, danno: 9, punti: 100, tinta: 0x2fae72, verso: 'ringhio' },
  ghost: { nome: 'Lenzuolo', alt: .85, vol: -.45, vita: 2, vel: .8, danno: 8, punti: 120, tinta: 0xe8eef0, verso: 'spettro', svanisce: true },
  bat: { nome: 'Pipistrello', alt: .5, vol: .1, vita: 1, vel: 1.7, danno: 6, punti: 130, tinta: 0x56607a, verso: 'stridulo', zigzag: 1.5 },
  crab: { nome: 'Granchio', alt: .8, vita: 3, vel: 1.05, danno: 10, punti: 150, tinta: 0xc0353a, verso: 'ringhio', zigzag: 1.7 },
  skull: { nome: 'Teschio', alt: .5, vol: -.1, vita: 1.6, vel: 2.1, danno: 12, punti: 180, tinta: 0xe5dcae, verso: 'spettro' },
  alien: { nome: 'Lumacone', alt: 1.05, vita: 4, vel: .8, danno: 12, punti: 200, tinta: 0x8a35c0, verso: 'ringhio', spara: 5 },
  cthulhu: { nome: 'Tentacolone', alt: .8, vol: 0, vita: 4, vel: .8, danno: 11, punti: 240, tinta: 0x4f9a6a, verso: 'spettro', spara: 3.4, resta: 2.4 },
  demon: { nome: 'Diavolaccio', alt: 1.15, vita: 6, vel: 1.15, danno: 16, punti: 280, tinta: 0xc52b2b, verso: 'ringhio' },
  cyclops: { nome: 'Ciclope', alt: 1.75, vita: 45, vel: .55, danno: 26, punti: 2500, tinta: 0xe0a05a, verso: 'gigante', capo: true, spara: 4 },
  yellowdragon: { nome: 'Drago', alt: 1.35, vol: .1, vita: 60, vel: .7, danno: 24, punti: 4000, tinta: 0xd9ac27, verso: 'gigante', capo: true, spara: 2.2, resta: 2.6 },
};
const CARTE = {}, riserva = {}, C = new THREE.Vector3(), D = new THREE.Vector3(), LATO = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export const vivi = [], palle = [];
// i modelli sono file glb scritti in base64 dentro un json: certe pagine non servono i .glb
export const modello = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const s = atob((await r.json()).glb), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return new GLTFLoader().parseAsync(b.buffer, ''); };
export async function carica(url, avanza) {
  let fatti = 0; const nomi = Object.keys(TIPI);
  await Promise.all(nomi.map(async n => { const g = await modello(`${url}${n}.json`), clip = {}; for (const a of g.animations) { const k = a.name.split('|').pop().replace(/\.\d+$/, ''); if (!clip[k]) clip[k] = a; }
    g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene, true); CARTE[n] = { s: g.scene, clip, h: b.max.y - b.min.y, y0: b.min.y }; avanza(++fatti / nomi.length); }));
}
const LONTANO = 1e4;
export function crea(tipo) {
  const p = (riserva[tipo] ||= []).pop(); if (p) return p; const K = CARTE[tipo], T = TIPI[tipo], g = new THREE.Group(), s = clone(K.s), piano = new THREE.Plane(new THREE.Vector3(0, 1, 0), LONTANO), mats = [];
  s.traverse(o => { if (o.isMesh) { const m = new THREE.MeshLambertMaterial({ map: o.material.map, transparent: !!T.svanisce, clippingPlanes: [piano], side: THREE.DoubleSide }); o.material = m; o.frustumCulled = false; mats.push(m); } });
  const k = T.alt / K.h, in_ = new THREE.Group(); s.position.y = -K.y0 - K.h / 2; in_.add(s); in_.scale.setScalar(k); g.add(in_); const mix = new THREE.AnimationMixer(s), az = {}; for (const c in K.clip) az[c] = mix.clipAction(K.clip[c]);
  return { tipo, T, g, in_, k, mix, az, mats, piano, ombra: nuovaOmbra(), pos: g.position };
}
export function anima(m, n, una = false, vel = 1) { const a = m.az[n] || m.az.Flying || m.az.Walk; if (m.ora === a && !una) return; a.reset(); a.timeScale = vel; a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = una; if (m.ora && m.ora !== a) a.crossFadeFrom(m.ora, .15); a.play(); m.ora = a; }
export function nasce(tipo, dove, durezza = 1) {
  const m = crea(tipo), T = m.T, v = dove.fisso ? dove : nuovoVarco(dove); if (T.capo && !dove.fisso) { v.m.scale.multiplyScalar(1.7); }
  if (v.fisso) v.pronto = 1.2; Object.assign(m, { vita: T.vita * durezza, max: T.vita * durezza, stato: 'esce', t: 0, varco: v, fase: Math.random() * 6, lampo: 0, sparo: (T.spara || 0) * (.6 + Math.random() * .5), verso: 1 + Math.random() * 4, r: T.alt * .55, spinta: 0, ora: null, eta: 0 });
  m.mix.stopAllAction(); anima(m, T.vol != null ? 'Flying' : 'Jump'); for (const x of m.mats) { x.emissive.set(0); x.opacity = 1; } m.in_.rotation.set(0, 0, 0); m.in_.scale.setScalar(m.k);
  m.piano.normal.copy(v.nor); m.piano.constant = -v.nor.dot(v.pos); m.da = v.pos.clone().addScaledVector(v.nor, -T.alt * .75); m.a = v.pos.clone().addScaledVector(v.nor, T.alt * .75);
  if (v.tipo === 'porta' && T.vol == null) m.da.y = m.a.y = PAV + T.alt / 2; m.pos.copy(m.da); scena.add(m.g); m.ombra.visible = true; vivi.push(m); return m;
}
export function via(m) { const i = vivi.indexOf(m); if (i >= 0) vivi.splice(i, 1); scena.remove(m.g); m.ombra.visible = false; (riserva[m.tipo] ||= []).push(m); }
export function colpisci(m, danno, dir, spinta = .25) { // vero se e' morto
  if (m.stato === 'muore') return false; m.vita -= danno; m.lampo = 1; m.spinta = Math.max(m.spinta, m.T.capo ? spinta * .15 : spinta); schizza(m.pos, m.T.tinta, 7, 1.8, .025);
  if (m.vita <= 0) { m.stato = 'muore'; m.t = 0; m.piano.constant = LONTANO; m.mix.timeScale = 1; if (m.az.Death) anima(m, 'Death', true); schizza(m.pos, m.T.tinta, m.T.capo ? 80 : 24, m.T.capo ? 4 : 2.8, m.T.capo ? .07 : .045); return true; }
  if (m.stato === 'carica' && !m.T.capo) { m.stato = 'va'; m.pausa = .7; m.t = 0; } if (m.az.HitRecieve && m.stato === 'va' && !m.T.capo) { anima(m, 'HitRecieve', true, 1.4); m.dopo = .3; } return false;
}
export function spara(m) { const T = m.T, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TLUCE, color: T.tinta, transparent: true, depthWrite: false })), g = new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 1), new THREE.MeshLambertMaterial({ color: T.tinta, emissive: T.tinta, emissiveIntensity: .5 })); s.scale.setScalar(.5); g.add(s); g.position.copy(m.pos); g.position.y += T.alt * .1; scena.add(g); palle.push({ g, danno: T.danno * .7, tinta: T.tinta, vel: T.capo ? 2.4 : 1.9 }); }
export const toglipalla = p => { const i = palle.indexOf(p); if (i >= 0) palle.splice(i, 1); scena.remove(p.g); p.g.geometry.dispose(); p.g.material.dispose(); p.g.children[0].material.dispose(); };
export function sposta(x, z) { for (const m of vivi) { m.pos.x -= x; m.pos.z -= z; for (const k of ['da', 'a', 'p0', 'p1']) if (m[k]) { m[k].x -= x; m[k].z -= z; } if (m.stato === 'esce') m.piano.constant += m.piano.normal.x * x + m.piano.normal.z * z; m.ombra.position.x -= x; m.ombra.position.z -= z; } for (const p of palle) { p.g.position.x -= x; p.g.position.z -= z; } }
export function pulisci() { while (vivi.length) via(vivi[0]); while (palle.length) toglipalla(palle[0]); }
// un passo di tutti. morde(m) quando il mostro arriva addosso, palla(p) quando un proiettile colpisce
export function passo(dt, { morde, palla, orecchio }) {
  for (let i = vivi.length; i--;) { const m = vivi[i], T = m.T, p = m.pos; m.t += dt; m.eta += dt; m.mix.update(dt);
    if (m.lampo > 0) { m.lampo = Math.max(0, m.lampo - dt * 6); for (const x of m.mats) x.emissive.setScalar(m.lampo * .8); }
    if (m.stato === 'muore') { if (T.vol != null) { p.y = Math.max(PAV + T.alt * .3, p.y - dt * 2.4); m.in_.rotation.z += dt * 7; } const k = Math.max(0, 1 - Math.max(0, m.t - .45) * 3); m.in_.scale.setScalar(m.k * Math.max(.001, k)); m.ombra.scale.setScalar(Math.max(.001, k * T.alt)); if (k <= 0) via(m); continue; }
    if (m.stato === 'esce') { const u = Math.max(0, (m.t - .55) / .95); const e = u < 1 ? u * u * (3 - 2 * u) : 1; p.lerpVectors(m.da, m.a, e); if (!m.detto && m.t > .5) { m.detto = true; suona('verso', orecchio(p), T.verso); } if (u >= 1) { m.stato = 'va'; m.detto = false; m.piano.constant = LONTANO; m.t = 0; m.cade = 0; anima(m, T.vol != null ? 'Flying' : 'Walk', false, 1.1); } }
    const r = Math.hypot(p.x, p.z) || .01, vicino = T.capo ? 2.1 : 1.45; D.set(-p.x / r, 0, -p.z / r);
    if (m.spinta > 0 && m.stato !== 'esce') { const s = m.spinta * Math.min(1, dt * 9); m.spinta = m.spinta - s < .01 ? 0 : m.spinta - s; if (r < 4.2) p.addScaledVector(D, -s); }
    if (m.stato === 'va') { m.pausa = Math.max(0, (m.pausa || 0) - dt); if (m.dopo) { m.dopo -= dt; if (m.dopo <= 0) { m.dopo = 0; anima(m, 'Walk', false, 1.1); } }
      LATO.set(-D.z, 0, D.x); const fermo = m.dopo > 0 || m.pausa > 0; let av = T.resta && m.eta < 14 ? Math.sign(r - T.resta) * Math.min(1, Math.abs(r - T.resta) * 2) : 1; if (fermo) av = 0; p.addScaledVector(D, av * T.vel * dt); p.addScaledVector(LATO, Math.sin(m.eta * 1.9 + m.fase) * (T.zigzag || .3) * dt * (fermo ? 0 : 1) * Math.min(1, r / 1.6));
      for (const q of vivi) if (q !== m && q.stato === 'va') { C.subVectors(p, q.pos).setY(0); const d = C.length(), l = (m.r + q.r) * 1.05; if (d < l && d > .001) p.addScaledVector(C, (l - d) / d * dt * 3); }
      const y = T.vol != null ? T.vol + Math.sin(m.eta * 2.3 + m.fase) * .16 : PAV + T.alt / 2; if (T.vol != null) p.y += (y - p.y) * Math.min(1, dt * 2.2); else if (p.y > y) { m.cade += 9 * dt; p.y = Math.max(y, p.y - m.cade * dt); } else p.y += (y - p.y) * Math.min(1, dt * 8);
      if (T.svanisce) { const o = .25 + .75 * Math.max(0, Math.min(1, .6 + Math.sin(m.eta * 1.7 + m.fase) * 1.1)); for (const x of m.mats) x.opacity = o; }
      if (T.spara && r > 1.4) { m.sparo -= dt; if (m.sparo <= 0) { m.sparo = T.spara * (.8 + Math.random() * .5); spara(m); suona('sputo', orecchio(p)); } }
      m.verso -= dt; if (m.verso <= 0) { m.verso = 3.5 + Math.random() * 5; suona('verso', orecchio(p), T.verso); }
      if (r < vicino && !m.pausa) { m.stato = 'carica'; m.t = 0; m.p0 = p.clone(); anima(m, 'Bite_InPlace', false, .7); if (T.svanisce) for (const x of m.mats) x.opacity = 1; suona('carica', orecchio(p)); } }
    // prima si carica (e' il momento di colpirlo), poi salta in faccia
    else if (m.stato === 'carica') { const k = m.t / (T.capo ? 1 : .75); m.in_.scale.setScalar(m.k * (1 + .12 * Math.sin(m.t * 30) * k)); for (const x of m.mats) x.emissive.setRGB(Math.max(m.lampo, .45 * k), m.lampo * .5, m.lampo * .5); if (k >= 1) { m.stato = 'salta'; m.t = 0; m.p0.copy(p); anima(m, 'Bite_Front', true, 1.2); } }
    else if (m.stato === 'salta') { const k = Math.min(1, m.t / .24); C.copy(m.p0).addScaledVector(D, 0).multiplyScalar(.52 / m.p0.length() * (T.capo ? 1.8 : 1)); C.y = -.12; p.lerpVectors(m.p0, C, k * k); if (k >= 1) { m.stato = 'torna'; m.t = 0; m.p1 = p.clone(); morde(m); } }
    else if (m.stato === 'torna') { const k = Math.min(1, m.t / .5); C.copy(m.p1).setY(0).normalize().multiplyScalar(vicino + .9); C.y = T.vol != null ? T.vol : PAV + T.alt / 2; p.lerpVectors(m.p1, C, k); p.y += Math.sin(k * Math.PI) * .25; m.in_.scale.setScalar(m.k); if (k >= 1) { m.stato = 'va'; m.t = 0; m.pausa = .8; m.cade = 0; for (const x of m.mats) x.emissive.set(0); anima(m, T.vol != null ? 'Flying' : 'Walk', false, 1.1); } }
    m.g.rotation.y = Math.atan2(-p.x, -p.z); m.in_.rotation.x = p.y < -.6 ? -.18 : 0;
    const q = Math.max(0, 1 - (p.y - T.alt / 2 - PAV) / 2.6); m.ombra.position.x = p.x; m.ombra.position.z = p.z; m.ombra.scale.setScalar(T.alt * 1.35 * (.5 + .5 * q)); m.ombra.material.opacity = m.stato === 'esce' ? Math.min(1, m.t * .6) * q : q;
  }
  for (let i = palle.length; i--;) { const p = palle[i], d = p.g.position.length(); if (d < .42) { palla(p); toglipalla(p); continue; } p.g.position.addScaledVector(D.copy(p.g.position).normalize(), -p.vel * dt); p.g.rotation.x += dt * 4; }
}
