// La casa vista dal telefono: dove cade lo sguardo, le ombre a terra, e lo scorrere di tutto quando si cammina.
// Il disegno vero sta nei moduli vicini (scena, stanza, varchi, particelle): da qui passano tutti gli altri.
import * as THREE from 'three';
import { PAV, SOF, MURO, scena, camera, U, lampo, cielo, tela } from './scena.js';
import { stanza } from './stanza.js';
import { varchi, passoVarchi } from './varchi.js';
import * as Pi from './pianta.js';
import { luci, LUCE, FUMO, SCINTILLA, macchia, schizza, passoParticelle, spostaParticelle } from './particelle.js';
export { PAV, SOF, MURO, scena, camera, cielo, sole, lampo } from './scena.js'; export { stanza } from './stanza.js'; export { nuovoVarco, togliVarco } from './varchi.js'; export { schizza, scia } from './particelle.js';
const Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3();
export const TLUCE = tela(64, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
// l'ombra ha un cuore scuro dove il corpo tocca terra e una sfumatura larga intorno
const TOMBRA = tela(128, (g, n) => { for (const [q, a] of [[1, .42], [.62, .5]]) { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2 * q); for (let i = 0; i <= 8; i++) { const e = i / 8; r.addColorStop(e, `rgba(6,4,14,${a * (1 - e * e) ** 1.6})`); } g.fillStyle = r; g.fillRect(0, 0, n, n); } }); const PIANO = new THREE.PlaneGeometry(1, 1);
export const nuovaOmbra = () => { const m = new THREE.Mesh(PIANO, new THREE.MeshBasicMaterial({ map: TOMBRA, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = PAV + .005; m.renderOrder = 1; scena.add(m); return m; };
// dove cade lo sguardo dentro la casa: sotto l'orizzonte e' la base di una porta, in alto il soffitto, altrimenti il muro
export function puntoDaMira(dir) {
  const p = new THREE.Vector3(), n = new THREE.Vector3(), h = Math.hypot(dir.x, dir.z);
  if (dir.y > .5) { const t = SOF / dir.y; p.copy(dir).multiplyScalar(t); return { tipo: 'soffitto', pos: p, nor: n.set(0, -1, 0), rx: .55, ry: .55 }; }
  const r = dir.y < 0 ? -PAV / -dir.y * h : 99;
  if (r < 1.3) { p.copy(dir).multiplyScalar(PAV / dir.y); return { tipo: 'pavimento', pos: p, nor: n.set(0, 1, 0), rx: .6, ry: .6 }; }
  n.set(-dir.x / h, 0, -dir.z / h);
  if (r < 6) return { tipo: 'porta', pos: p.set(dir.x / h * r, PAV + .92, dir.z / h * r), nor: n, rx: .62, ry: 1.15, t: new THREE.Vector3(dir.x / h * r, PAV, dir.z / h * r) };
  return { tipo: 'muro', pos: p.set(dir.x / h * MURO, Math.min(.9, dir.y / h * MURO), dir.z / h * MURO), nor: n, rx: .62, ry: .62 };
}
// il cerchietto che mostra dove si sta puntando mentre si segna: resta piccolo, il varco compare solo quando si preme
export const segno = new THREE.Mesh(new THREE.RingGeometry(.1, .14, 32), new THREE.MeshBasicMaterial({ color: 0xb6f000, transparent: true, opacity: .95, side: THREE.DoubleSide, depthTest: false })); segno.visible = false; segno.renderOrder = 5; scena.add(segno);
export function mettiSegno(d) { const a = d.t || d.pos; segno.position.copy(a); segno.quaternion.setFromUnitVectors(v.set(0, 0, 1), d.tipo === 'porta' ? Y : d.nor); segno.scale.setScalar(Math.max(.5, a.length() * .35)); }
export function varcoACaso(ang, tipo) {
  if (Pi.fissa()) { const q = Pi.posto(tipo, varchi, { ang }); if (q) return q; }
  const qui = Pi.punto(ang, tipo); if (qui) return qui; // la stanza e' mappata: muri veri e pavimento libero
  const x = Math.sin(ang), z = -Math.cos(ang), n = new THREE.Vector3(-x, 0, -z), r = 3.3 + Math.random() * .5; // lontani: se ne vede la forma intera e non si entra dentro col telefono
  if (tipo === 'pavimento') return { tipo, pos: new THREE.Vector3(x * r, PAV, z * r), nor: new THREE.Vector3(0, 1, 0), rx: .62, ry: .62 };
  if (tipo === 'tomba') { const q = 3 + Math.random() * .8; return { tipo, pos: new THREE.Vector3(x * q, PAV, z * q), nor: new THREE.Vector3(0, 1, 0), rx: .56, ry: .85 }; }
  if (tipo === 'soffitto') return { tipo, pos: new THREE.Vector3(x * r * .9, SOF, z * r * .9), nor: new THREE.Vector3(0, -1, 0), rx: .62, ry: .62 };
  return { tipo: 'muro', pos: new THREE.Vector3(x * (r + .8), -.35 + Math.random() * .7, z * (r + .8)), nor: n, rx: .66, ry: .66 };
}
// un colpo a vuoto: buco, polvere del colore del muro, due scintille
export function crepa(dir) { let t, n; const h = Math.hypot(dir.x, dir.z), tm = MURO / Math.max(.001, h), ty = dir.y < 0 ? (PAV - camera.position.y) / dir.y : (SOF - camera.position.y) / Math.max(.001, dir.y); if (ty < tm) { t = ty; n = v.set(0, dir.y < 0 ? 1 : -1, 0); } else { t = tm; n = v.set(-dir.x / h, 0, -dir.z / h); } const vero = Pi.raggio(dir); if (vero) { t = vero.t; n = v.copy(vero.n); }
  const p = dir.clone().multiplyScalar(t).add(camera.position); macchia(4 + (Math.random() * 2 | 0), p, n, .2 + Math.random() * .12, 0x14100c, 7, { da: .8, cresce: .05, o: .9 }); schizza(p, 0xb8ad9c, 5, 1.1, .014); w.copy(n).multiplyScalar(.35); luci.metti(FUMO, p, w, .08, .36, .7, 0xcfc4b0, { somma: 0, o: .45, freno: 1.5 }); luci.metti(LUCE, p, null, .3, .05, .14, 0xffd27a); for (let i = 0; i < 4; i++) { w.copy(n).multiplyScalar(1.4 + Math.random()); w.x += Math.random() * 2 - 1; w.y += Math.random() * 2 - .6; w.z += Math.random() * 2 - 1; luci.metti(SCINTILLA, p, w, .035, .012, .35, 0xffc861, { g: 5, k: 2.5 }); } return p; }
// chi gioca sta sempre al centro: quando cammina e' tutta la casa a scorrere dalla parte opposta
export function sposta(x, z) { for (const q of varchi) { q.pos.x -= x; q.pos.z -= z; if (q.t) { q.t.x -= x; q.t.z -= z; } q.m.position.x -= x; q.m.position.z -= z; } spostaParticelle(x, z); stanza.position.x -= x; stanza.position.z -= z; }
export function passo(dt) { U.t.value += dt; lampo.intensity = Math.max(0, lampo.intensity - dt * 90); U.luce.value.copy(cielo.color).multiplyScalar(Math.min(1.1, .25 + cielo.intensity / 2.1 * .75)); passoVarchi(dt); passoParticelle(dt); }
