// Il ponte con l'app per iPhone: la' dentro il telefono sa davvero dove si trova nella stanza, quindi la casa sta ferma e chi gioca cammina.
// Nel browser questo file non fa niente. L'app apre la pagina con ?app, chiama window.casa.* e ascolta i messaggi di dillo().
import * as THREE from 'three';
import { PAV } from './scena.js';
import { sensori } from './sensori.js';
import * as Pi from './pianta.js';
export const app = /[?&]app(&|=|$)/.test(location.search);
const ponte = window.webkit?.messageHandlers?.casa, attese = new Map(); let nFoto = 0, pianta = null, ora = null, qua = null, perso = false, quandoPerso = null;
export const dillo = o => { ponte?.postMessage(o); };
if (app) {
  document.documentElement.classList.add('app'); Object.assign(sensori, { vero: true, video: true, conta: false });
  sensori.ar = { fov: 60, luce: 1, q: new THREE.Quaternion(), scatta: () => new Promise(si => { const n = ++nFoto; attese.set(n, si); dillo({ foto: n, id: ora?.id || 0 }); setTimeout(() => { if (attese.delete(n)) si(null); }, 1500); }) };
  window.casa = {
    // [x, y, z, qx, qy, qz, qw, campo visivo verticale in gradi, luce (1 = normale), numero del fotogramma], nel mondo dell'app
    posa(a) { ora = { x: a[0], y: a[1], z: a[2], id: a[9] || 0 }; sensori.ar.q.set(a[3], a[4], a[5], a[6]); if (a[7]) sensori.ar.fov = a[7]; if (a[8]) sensori.ar.luce = a[8]; },
    // { nome, terra, angoli: [[x,z]], porte: [[x,z]], mobili: [{ tipo, x, z, ux, uz, w, d, h, sotto }] }
    stanza(s) { pianta = s; }, perso(si) { if (si !== perso) { perso = si; quandoPerso?.(si); } },
    foto(n, dati) { const si = attese.get(n); if (!attese.delete(n)) return; if (!dati) { si(null); return; } const im = new Image(); im.onload = () => si(im); im.onerror = () => si(null); im.src = 'data:image/jpeg;base64,' + dati; },
  };
}
export const ascolta = f => { quandoPerso = f; };
// la stanza segnata nell'app, messa intorno a chi gioca com'e' adesso
export function monta() {
  if (!pianta || !ora) return false; qua = { x: ora.x, z: ora.z }; Pi.vuota(); const P = Pi.pianta; P.nome = pianta.nome; P.angoli = pianta.angoli.map(([x, z]) => ({ t: new THREE.Vector3(x - qua.x, PAV, z - qua.z) })); P.chiusa = P.angoli.length > 2;
  P.porte = pianta.porte.map(([x, z]) => laPorta(x - qua.x, z - qua.z)).filter(Boolean);
  P.mobili = pianta.mobili.map(m => { const t = Pi.MOBILI[m.tipo] ? m.tipo : m.h > 1.3 ? 'armadio' : 'tavolo', K = { ...Pi.MOBILI[t], sale: m.h <= 1.3, sotto: m.sotto || 0, alt: m.h }; if (!Pi.MOBILI[m.tipo]) K.detto = 'Attento al mobile!'; return { tipo: t, K, w: m.w, d: m.d, lato: 1, h: m.h, ux: m.ux, uz: m.uz, vx: -m.uz, vz: m.ux, c: new THREE.Vector3(m.x - qua.x, PAV, m.z - qua.z) }; }); Pi.disegna(); return P.chiusa;
}
// una porta sta sul muro piu' vicino e guarda verso la stanza
function laPorta(x, z) {
  const A = Pi.pianta.angoli; let b = null; for (let i = 0; i < A.length; i++) { const p = A[i].t, q = A[(i + 1) % A.length].t, ex = q.x - p.x, ez = q.z - p.z, l = Math.hypot(ex, ez); if (l < .1) continue; const m = Math.min(.5, .5 * 1 / l * .9), k = Math.max(m, Math.min(1 - m, ((x - p.x) * ex + (z - p.z) * ez) / (l * l))), px = p.x + ex * k, pz = p.z + ez * k, d = Math.hypot(px - x, pz - z); if (!b || d < b.d) b = { d, px, pz, nx: -ez / l, nz: ex / l }; }
  if (!b) return null; if (!Pi.dentro(b.px + b.nx * .06, b.pz + b.nz * .06)) { b.nx = -b.nx; b.nz = -b.nz; } return { x: b.px, z: b.pz, nx: b.nx, nz: b.nz, y: PAV + .92, tipo: 'porta' };
}
// a ogni fotogramma: chi gioca resta al centro e la casa scorre di quanto si e' mosso davvero
export function passo(camera, nelMenu, scorre) {
  if (nelMenu || !ora) { camera.position.y = 0; qua = null; return; } const x = ora.x, z = ora.z; if (qua) { const dx = x - qua.x, dz = z - qua.z; if (dx || dz) scorre(dx, dz); } qua = { x, z }; camera.position.y = Math.max(PAV + .25, Math.min(1.1, ora.y - (pianta?.terra || 0) + PAV));
}
export const disegnato = () => { if (app) dillo({ visto: ora?.id || 0 }); };
