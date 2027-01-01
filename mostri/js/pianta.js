// La pianta della stanza vera: angoli, porte e mobili segnati da chi gioca, in metri, con il telefono sempre al centro.
// Qui c'e' la geometria e quello che cambia nel gioco; le schermate per segnarla stanno in mappa.js.
import * as THREE from 'three';
import { PAV, SOF, scena, camera, dado, U } from './scena.js';
// alt = altezza, sotto = da dove comincia (il tavolo e' vuoto sotto), fondo = quanto e' profondo di solito, sale = i mostri ci montano sopra
export const MOBILI = { divano: { nome: 'Divano', alt: .8, fondo: .9, sale: true, detto: 'Dietro il divano!' }, letto: { nome: 'Letto', alt: .55, fondo: 2, sale: true, detto: 'Sotto il letto!' }, tavolo: { nome: 'Tavolo', alt: .76, sotto: .68, fondo: .85, sale: true, detto: 'Sotto il tavolo!' }, armadio: { nome: 'Armadio', alt: 1.95, fondo: .6, sale: false, detto: 'Dall\'armadio!' } };
export const pianta = { angoli: [], porte: [], mobili: [], chiusa: false, usa: false }; // chiusa = il giro dei muri e' completo, usa = vale nella partita
const croce = (ax, az, bx, bz) => ax * bz - az * bx, TAU = Math.PI * 2;
export const attiva = () => pianta.usa && pianta.chiusa && dentro(0, 0);

// --- geometria
export function dentro(x, z) { const A = pianta.angoli; let si = false; for (let i = 0, j = A.length - 1; i < A.length; j = i++) { const a = A[i].t, b = A[j].t; if (a.z > z !== b.z > z && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) si = !si; } return si; }
// il primo muro guardando in una direzione: quanto e' lontano, da che parte guarda, quanto manca allo spigolo
export function muroVerso(dx, dz) {
  const A = pianta.angoli, h = Math.hypot(dx, dz) || 1; dx /= h; dz /= h; let M = null; if (A.length < 3) return null;
  for (let i = 0; i < A.length; i++) { const a = A[i].t, b = A[(i + 1) % A.length].t, ex = b.x - a.x, ez = b.z - a.z, d = croce(dx, dz, ex, ez); if (Math.abs(d) < 1e-6) continue; const t = croce(a.x, a.z, ex, ez) / d, s = croce(a.x, a.z, dx, dz) / d; if (t < .01 || s < 0 || s > 1 || M && t >= M.t) continue;
    const l = Math.hypot(ex, ez); let nx = -ez / l, nz = ex / l; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } M = { t, i, nx, nz, x: dx * t, z: dz * t, spigolo: Math.min(s, 1 - s) * l, piatto: -(nx * dx + nz * dz) }; }
  return M;
}
export function area() { const A = pianta.angoli; let s = 0; for (let i = 0; i < A.length; i++) { const a = A[i].t, b = A[(i + 1) % A.length].t; s += croce(a.x, a.z, b.x, b.z); } return Math.abs(s) / 2; }
// gli angoli vanno bene nell'ordine del giro; se qualcuno e' stato segnato alla rinfusa i muri si incrociano, e allora si riordinano
export function ordina() {
  const A = pianta.angoli, taglia = (a, b, c, d) => { const s = (p, q, r) => croce(q.x - p.x, q.z - p.z, r.x - p.x, r.z - p.z); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; }, n = A.length; let storto = false;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (taglia(A[i].t, A[(i + 1) % n].t, A[j].t, A[(j + 1) % n].t)) storto = true; if (!storto) return;
  const c = A.reduce((s, a) => [s[0] + a.t.x / n, s[1] + a.t.z / n], [0, 0]); A.sort((a, b) => Math.atan2(a.t.x - c[0], a.t.z - c[1]) - Math.atan2(b.t.x - c[0], b.t.z - c[1]));
}
// un mobile si segna con i due estremi del davanti; il fondo va verso il muro e ci si ferma contro
export function nuovoMobile(tipo, a, b, noto) { // noto = [fondo, lato] per quelli salvati
  const K = MOBILI[tipo], w = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / w, uz = (b.z - a.z) / w, fx = (a.x + b.x) / 2, fz = (a.z + b.z) / 2; const lato = noto ? noto[1] : -uz * fx + ux * fz < 0 ? -1 : 1, vx = -uz * lato, vz = ux * lato; let d = noto ? noto[0] : tipo === 'letto' && w > 1.7 ? 1.4 : K.fondo;
  if (!noto) for (let i = 0, A = pianta.angoli, n = A.length; i < n; i++) { const p = A[i].t, q = A[(i + 1) % n].t, ex = q.x - p.x, ez = q.z - p.z, k = croce(vx, vz, ex, ez); if (Math.abs(k) < 1e-6) continue; const t = croce(p.x - fx, p.z - fz, ex, ez) / k, s = croce(p.x - fx, p.z - fz, vx, vz) / k; if (s >= 0 && s <= 1 && t > .2 && t < d + .3) d = t; }
  return { tipo, K, w, d, lato, h: K.alt, ux, uz, vx, vz, c: new THREE.Vector3(fx + vx * d / 2, PAV, fz + vz * d / 2) };
}
const qui = { u: 0, v: 0 }, inMobile = (m, x, z) => { x -= m.c.x; z -= m.c.z; qui.u = x * m.ux + z * m.uz; qui.v = x * m.vx + z * m.vz; return qui; };
const sopra = (m, x, z, bordo) => { const q = inMobile(m, x, z); return Math.abs(q.u) < m.w / 2 + bordo && Math.abs(q.v) < m.d / 2 + bordo; };
export const libero = (x, z, bordo) => dentro(x, z) && !pianta.mobili.some(m => sopra(m, x, z, bordo));
// lo sguardo contro i mobili: distanza dal primo, oppure niente
const X = [0, 0], V = [0, 0];
function urto(m, dx, dy, dz) {
  const o = inMobile(m, 0, 0); X[0] = o.u; X[1] = o.v; V[0] = dx * m.ux + dz * m.uz; V[1] = dx * m.vx + dz * m.vz; let da = 0, a = 99, n = 0, segno = 0; const lim = [m.w / 2, m.d / 2];
  for (let k = 0; k < 2; k++) { if (Math.abs(V[k]) < 1e-6) { if (Math.abs(X[k]) > lim[k]) return null; continue; } const s = V[k] > 0 ? 1 : -1, t0 = (-s * lim[k] - X[k]) / V[k], t1 = (s * lim[k] - X[k]) / V[k]; if (t0 > da) { da = t0; n = k + 1; segno = -s; } a = Math.min(a, t1); }
  const o_ = PAV - camera.position.y, y0 = o_ + (m.K.sotto || 0), y1 = o_ + m.h; if (Math.abs(dy) < 1e-6) { if (y0 > 0 || y1 < 0) return null; } else { const s = dy > 0 ? 1 : -1, t0 = (s > 0 ? y0 : y1) / dy, t1 = (s > 0 ? y1 : y0) / dy; if (t0 > da) { da = t0; n = 3; segno = -s; } a = Math.min(a, t1); }
  return n && da < a ? { t: da, m, n: n === 3 ? new THREE.Vector3(0, segno, 0) : n === 1 ? new THREE.Vector3(m.ux * segno, 0, m.uz * segno) : new THREE.Vector3(m.vx * segno, 0, m.vz * segno) } : null;
}
export function mobileVerso(d) { let b = null; for (const m of pianta.mobili) { const q = urto(m, d.x, d.y, d.z); if (q && (!b || q.t < b.t)) b = q; } return b; }
const D = new THREE.Vector3();
export const coperto = (dir, lontano) => { if (!attiva() || !pianta.mobili.length) return false; const q = mobileVerso(dir); return !!q && q.t < lontano - .3; };
export const nascosto = p => coperto(D.copy(p).sub(camera.position).normalize(), D.copy(p).sub(camera.position).length());
// dove batte un colpo a vuoto: muro, pavimento, soffitto o mobile
export function raggio(d) {
  if (!attiva()) return null; const h = Math.hypot(d.x, d.z), w = muroVerso(d.x, d.z); let t = w ? w.t / Math.max(.001, h) : 99, n = w && new THREE.Vector3(w.nx, 0, w.nz); const y = d.y < 0 ? (PAV - camera.position.y) / d.y : (SOF - camera.position.y) / Math.max(.001, d.y); if (y < t) { t = y; n = new THREE.Vector3(0, d.y < 0 ? 1 : -1, 0); }
  const q = mobileVerso(d); if (q && q.t < t) return q; return n ? { t, n } : null;
}

// --- da dove entrano i mostri
const suGiu = (t, x, z) => t === 'soffitto' ? { tipo: t, pos: new THREE.Vector3(x, SOF, z), nor: new THREE.Vector3(0, -1, 0), rx: .62, ry: .62 } : { tipo: t, pos: new THREE.Vector3(x, PAV, z), nor: new THREE.Vector3(0, 1, 0), rx: t === 'tomba' ? .56 : .62, ry: t === 'tomba' ? .85 : .62 };
// un punto giusto per questa stanza, il piu' vicino possibile alla direzione voluta: dritto sul muro vero, o sul pavimento libero
export function punto(ang, tipo) {
  if (!attiva()) return null; const alto = tipo === 'soffitto';
  for (const severo of [true, false]) for (let i = 0; i < 26; i++) { const a = ang + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .24, x = Math.sin(a), z = -Math.cos(a), w = muroVerso(x, z); if (!w) continue;
    if (!tipo || tipo === 'muro') { if (w.t < (severo ? 1.5 : 1.1) || w.t > 6.6 || w.piatto < (severo ? .5 : .3) || severo && w.spigolo < .75) continue; const p = new THREE.Vector3(w.x, -.35 + Math.random() * .7, w.z); if (severo && (nascosto(p) || pianta.porte.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.2))) continue; return { tipo: 'muro', pos: p, nor: new THREE.Vector3(w.nx, 0, w.nz), rx: .62, ry: .62, casa: true }; }
    const r = Math.min((tipo === 'tomba' ? 2.3 : alto ? 2 : 2.6) + Math.random() * 1.2, w.t - .7); if (r < (severo ? 1.6 : 1.15) || !alto && !libero(x * r, z * r, severo ? .5 : .1)) continue; return { ...suGiu(tipo, x * r, z * r), casa: true }; }
  return null;
}
// --- stanza chiusa: i varchi hanno un posto loro e da li' non si muovono
export const fissa = () => pianta.usa && pianta.chiusa;
const daiMuri = (x, z) => { const A = pianta.angoli; let d = 99; for (let i = 0; i < A.length; i++) { const a = A[i].t, b = A[(i + 1) % A.length].t, ex = b.x - a.x, ez = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(a.x + ex * k - x, a.z + ez * k - z)); } return d; };
// un posto buono nella stanza, lontano dagli altri varchi. ang = da che parte lo si vorrebbe; senza, non conta dove sta chi gioca. Si prova sempre piu' di buon grado finche' ce n'e' uno
export function posto(tipo, occupati, { ang = null, caso = Math.random, lontano = 1.5 } = {}) {
  tipo ||= 'muro'; const A = pianta.angoli, n = A.length; if (n < 3) return null; const lati = A.map((a, i) => { const b = A[(i + 1) % n].t; return Math.hypot(b.x - a.t.x, b.z - a.t.z); }), giro = lati.reduce((s, l) => s + l, 0), xs = A.map(a => a.t.x), zs = A.map(a => a.t.z), x0 = Math.min(...xs), z0 = Math.min(...zs), lx = Math.max(...xs) - x0, lz = Math.max(...zs) - z0;
  for (const k of [1, .75, .5]) { let B = null; for (let i = 0; i < 70; i++) { let d, piatto = 0;
      if (tipo === 'muro' || tipo === 'porta') { let s = caso() * giro, j = 0; while (s > lati[j] && j < n - 1) s -= lati[j++]; const a = A[j].t, b = A[(j + 1) % n].t, ux = (b.x - a.x) / lati[j], uz = (b.z - a.z) / lati[j]; let nx = -uz, nz = ux; const x = a.x + ux * s, z = a.z + uz * s; if (!dentro(x + nx * .06, z + nz * .06)) { nx = -nx; nz = -nz; }
        const q = .68 * k + .06; piatto = Math.max(daiMuri(x + ux * q, z + uz * q), daiMuri(x - ux * q, z - uz * q)); if (piatto > .1 || !dentro(x + nx * .9 * k, z + nz * .9 * k) || pianta.mobili.some(m => !m.K.sale && sopra(m, x + nx * .2, z + nz * .2, .4))) continue;
        d = { tipo, pos: new THREE.Vector3(x, tipo === 'porta' ? PAV + .92 : -.35 + caso() * .6, z), nor: new THREE.Vector3(nx, 0, nz), rx: .62, ry: tipo === 'porta' ? 1.15 : .62 }; }
      else { const x = x0 + caso() * lx, z = z0 + caso() * lz; if (!dentro(x, z) || daiMuri(x, z) < .85 * k || tipo !== 'soffitto' && !libero(x, z, .5 * k)) continue; d = suGiu(tipo, x, z); }
      let v = 3; for (const o of occupati) v = Math.min(v, o.pos.distanceTo(d.pos)); if (v < lontano * k) continue; let voto = v + caso() * .5; if (ang != null) { const r = Math.hypot(d.pos.x, d.pos.z); if (r < 1.25 * k) continue; voto += 2.4 * (d.pos.x * Math.sin(ang) - d.pos.z * Math.cos(ang)) / r; } if (!B || voto > B.voto) B = { voto, d }; if (B && ang == null && i > 24) break; }
    if (B) return Object.assign(B.d, { casa: true }); }
  return null;
}
// i varchi di casa: sempre gli stessi per la stessa stanza, sparsi tra muri, pavimento e soffitto
export function diCasa(gia) {
  const a = area(), quanti = a < 9 ? 4 : a < 20 ? 5 : 6, r = dado(1 + Math.round(a * 1000) % 9973 + pianta.angoli.length * 31), L = []; for (const t of ['muro', 'muro', 'pavimento', 'muro', 'soffitto', 'muro', 'muro']) { if (gia.length + L.length >= quanti) break; const d = posto(t, [...gia, ...L], { caso: r, lontano: 1.7 }); if (d) L.push(d); }
  return L;
}
// da dietro (o da dentro) un mobile, se ce n'e' uno da quella parte
export function daMobile(ang, occupati) {
  if (!attiva()) return null; const L = pianta.mobili.filter(m => { const a = Math.atan2(m.c.x, -m.c.z) - ang, r = Math.hypot(m.c.x, m.c.z); return Math.abs(((a + Math.PI) % TAU + TAU) % TAU - Math.PI) < 1.3 && r > 1.4 && r < 6.5 && !occupati.some(v => v.mobile === m); }); if (!L.length) return null; const m = L[Math.floor(Math.random() * L.length)];
  if (m.K.sale) return { ...suGiu('pavimento', m.c.x + m.vx * m.d * .15, m.c.z + m.vz * m.d * .15), rx: .5, ry: .5, casa: true, mobile: m };
  return { tipo: 'porta', pos: new THREE.Vector3(m.c.x - m.vx * m.d / 2, PAV + .92, m.c.z - m.vz * m.d / 2), nor: new THREE.Vector3(-m.vx, 0, -m.vz), rx: Math.min(.62, m.w * .46), ry: 1.15, casa: true, mobile: m };
}
// stanza piccola: ne arrivano meno insieme e con piu' respiro. Grande: qualcuno in piu'
export const taglia = () => { if (!attiva()) return 0; const a = area(); return a < 11 ? -1 : a > 28 ? 1 : 0; };

// --- come si muovono i mostri tra i mobili
export function quota(x, z, r = 0) { if (!pianta.usa) return 0; let y = 0; for (const m of pianta.mobili) if (m.K.sale && sopra(m, x, z, .05 + r * .25)) y = Math.max(y, m.h); return y; }
// girano intorno a un armadio invece di attraversarlo. d = direzione verso (tx, tz), viene corretta
const taglio = (m, ax, az, bx, bz, e) => { const p = inMobile(m, ax, az), pu = p.u, pv = p.v, q = inMobile(m, bx, bz), du = q.u - pu, dv = q.v - pv; let a = 0, b = 1; for (const [o, d, l] of [[pu, du, m.w / 2 + e], [pv, dv, m.d / 2 + e]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) >= l) return false; continue; } const t0 = (-l - o) / d, t1 = (l - o) / d; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); } return b - a > 1e-3; };
export function strada(p, d, tx = 0, tz = 0) {
  if (!pianta.usa) return; for (const m of pianta.mobili) { if (m.K.sale) continue; const o = inMobile(m, p.x, p.z), e = Math.min(.3, Math.max(Math.abs(o.u) - m.w / 2, Math.abs(o.v) - m.d / 2) - .01); /* chi e' gia' attaccato al mobile lo costeggia */ if (e < 0 || !taglio(m, p.x, p.z, tx, tz, e)) continue; let b = null;
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const u = i * (m.w / 2 + .4), v = j * (m.d / 2 + .4), x = m.c.x + m.ux * u + m.vx * v, z = m.c.z + m.uz * u + m.vz * v, l = Math.hypot(x - p.x, z - p.z); if (l < .04 || taglio(m, p.x, p.z, x, z, e)) continue; const tot = l + Math.hypot(x - tx, z - tz) + (taglio(m, x, z, tx, tz, .3) ? m.w + m.d : 0); /* meglio lo spigolo da cui si vede gia' la meta */ if (!b || tot < b.tot) b = { tot, x: (x - p.x) / l, z: (z - p.z) / l }; }
    if (b) d.set(b.x, 0, b.z); return; }
}
export function fuoriDaiMobili(p) { if (!pianta.usa) return; for (const m of pianta.mobili) { if (m.K.sale || !sopra(m, p.x, p.z, .22)) continue; const u = qui.u, v = qui.v, lu = m.w / 2 + .23, lv = m.d / 2 + .23, su = lu - Math.abs(u), sv = lv - Math.abs(v), du = su < sv ? Math.sign(u || 1) * su : 0, dv = su < sv ? 0 : (v < 0 ? -1 : 1) * sv; p.x += m.ux * du + m.vx * dv; p.z += m.uz * du + m.vz * dv; } }
// quanto ci si puo' allontanare in quella direzione senza finire dentro il muro
export const limite = (x, z, se = 99) => { if (!attiva()) return se; const w = muroVerso(x, z); return w ? Math.min(se, w.t - .25) : se; };
// il punto piu' lontano, entro r, dove si puo' appoggiare qualcosa per terra
export function appoggio(x, z, r) { if (!pianta.chiusa || !dentro(0, 0)) return r; const w = muroVerso(x, z); if (w) r = Math.min(r, w.t - .4); const h = Math.hypot(x, z) || 1; for (let q = r; q > .7; q -= .1) if (libero(x / h * q, z / h * q, .3)) return q; return Math.max(.7, r); }
export function sposta(x, z) { for (const a of pianta.angoli) { a.t.x -= x; a.t.z -= z; } for (const p of pianta.porte) { p.x -= x; p.z -= z; } for (const m of pianta.mobili) { m.c.x -= x; m.c.z -= z; } gruppo.position.x -= x; gruppo.position.z -= z; }

// --- quello che si vede: linee luminose mentre si segna, sagome invisibili che nascondono i mostri mentre si gioca
export const gruppo = new THREE.Group(); scena.add(gruppo); const linee = new THREE.Group(), sagome = new THREE.Group(); gruppo.add(linee, sagome);
const uL = { t: U.t, forza: { value: 0 } };
const mat = colore => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...uL, c: { value: new THREE.Color(colore) } },
  vertexShader: 'attribute vec2 mis; varying vec2 p,m; void main(){ p=uv*mis; m=mis; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  // una griglia di mezzo metro, i bordi forti e un'onda che sale, come una scansione
  fragmentShader: 'uniform float t,forza; uniform vec3 c; varying vec2 p,m; void main(){ vec2 g=abs(fract(p*2.+.5)-.5)/2.; float q=smoothstep(.014,.004,min(g.x,g.y))*.30; vec2 e=min(p,m-p); float b=smoothstep(.035,.012,min(e.x,e.y)); float s=fract(t*.35)*3.4; float o=smoothstep(.35,0.,abs(p.y-s))*.35; float a=max(b*.95,q+o*.5+.05)*forza; gl_FragColor=vec4(c*a,a*.55); }' });
const MURO_ = mat(0x8fd400), PORTA_ = mat(0xffb020), MOBILE_ = mat(0x35c8ff), VUOTO = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
const foglio = (a, b, y0, y1, m, ordine) => { const g = new THREE.BufferGeometry(), l = Math.hypot(b.x - a.x, b.z - a.z), h = y1 - y0; g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, y0, a.z, b.x, y0, b.z, b.x, y1, b.z, a.x, y1, a.z], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('mis', new THREE.Float32BufferAttribute([l, h, l, h, l, h, l, h], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new THREE.Mesh(g, m); o.renderOrder = ordine; o.frustumCulled = false; return o; };
const cubo = new THREE.BoxGeometry(1, 1, 1);
export function disegna() { // da rifare ogni volta che la pianta cambia
  for (const o of linee.children) o.geometry.dispose(); linee.clear(); sagome.clear(); gruppo.position.set(0, 0, 0); const A = pianta.angoli, n = A.length;
  for (let i = 0; i < n; i++) { const a = A[i].t, b = A[(i + 1) % n].t; if (n > 1 && (pianta.chiusa || i < n - 1)) linee.add(foglio(a, b, PAV, SOF, MURO_, 2)); if (!pianta.chiusa) linee.add(foglio({ x: a.x - .03, z: a.z }, { x: a.x + .03, z: a.z }, PAV, PAV + 1, PORTA_, 3)); }
  for (const p of pianta.porte) { const w = p.tipo === 'porta' ? .45 : .5, y = p.tipo === 'porta' ? [PAV, PAV + 2.05] : [p.y - .5, p.y + .5]; linee.add(foglio({ x: p.x - p.nz * w, z: p.z + p.nx * w }, { x: p.x + p.nz * w, z: p.z - p.nx * w }, ...y, PORTA_, 3)); }
  for (const m of pianta.mobili) { const q = (u, v) => ({ x: m.c.x + m.ux * u * m.w / 2 + m.vx * v * m.d / 2, z: m.c.z + m.uz * u * m.w / 2 + m.vz * v * m.d / 2 }), P = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]; for (let i = 0; i < 4; i++) linee.add(foglio(P[i], P[(i + 1) % 4], PAV, PAV + m.h, MOBILE_, 3));
    const y0 = m.K.sotto || 0, s = new THREE.Mesh(cubo, VUOTO); s.scale.set(m.w, m.h - y0, m.d); s.position.set(m.c.x, PAV + (m.h + y0) / 2, m.c.z); s.rotation.y = Math.atan2(-m.uz, m.ux); s.renderOrder = -8; s.mobile = m; sagome.add(s); }
}
// mostra: vero mentre si segna o si controlla. aperti = i varchi di adesso: un armadio da cui sta uscendo qualcuno non deve coprirne l'interno
export function passo(dt, mostra, aperti) { uL.forza.value += ((mostra ? 1 : 0) - uL.forza.value) * Math.min(1, dt * (mostra ? 6 : 1.6)); linee.visible = uL.forza.value > .02; sagome.visible = pianta.usa && !mostra; if (sagome.visible) for (const s of sagome.children) s.visible = s.mobile.K.sale || !aperti.some(v => v.mobile === s.mobile); }
export const spegniLinee = () => { uL.forza.value = 0; linee.visible = false; };

// --- salvare e ritrovare le stanze: solo numeri, nessuna immagine, e restano nel telefono
const CHIAVE = 'mostri-in-casa-stanze', c2 = x => Math.round(x * 100) / 100, num = x => typeof x === 'number' && Number.isFinite(x);
function leggi() { try { const l = JSON.parse(localStorage.getItem(CHIAVE)); return Array.isArray(l) ? l.filter(s => s && typeof s.nome === 'string' && Array.isArray(s.a) && s.a.length > 2 && s.a.flat().every(num) && Array.isArray(s.p) && s.p.every(p => p.slice(0, 5).every(num)) && Array.isArray(s.m) && s.m.every(m => MOBILI[m[0]] && m.slice(1, 7).every(num))).slice(0, 8) : []; } catch { return []; } }
export const stanze = leggi(); const scrivi = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(stanze)); return true; } catch { return false; } };
export function salva(nome) { const P = pianta, estremi = m => { const x = m.c.x - m.vx * m.d / 2, z = m.c.z - m.vz * m.d / 2; return [x - m.ux * m.w / 2, z - m.uz * m.w / 2, x + m.ux * m.w / 2, z + m.uz * m.w / 2].map(c2); }, s = { nome, a: P.angoli.map(a => [c2(a.t.x), c2(a.t.z)]), p: P.porte.map(p => [p.x, p.z, p.nx, p.nz, p.y].map(c2).concat(p.tipo)), m: P.mobili.map(m => [m.tipo, ...estremi(m), c2(m.d), m.lato]), mq: Math.round(area()) }, i = stanze.findIndex(q => q.nome === nome); if (i >= 0) stanze[i] = s; else { stanze.push(s); if (stanze.length > 8) stanze.shift(); } return scrivi(); }
export function butta(s) { const i = stanze.indexOf(s); if (i >= 0) stanze.splice(i, 1); scrivi(); }
export function vuota() { pianta.angoli = []; pianta.porte = []; pianta.mobili = []; pianta.chiusa = pianta.usa = false; pianta.nome = ''; disegna(); }
// rimette la stanza salvata al suo posto, sapendo dove stanno adesso due dei suoi punti. Falso se le distanze non tornano
export function rimetti(s, m1, m2, p1, p2) {
  const lm = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]), lp = Math.hypot(p2.x - p1.x, p2.z - p1.z), k = lp / lm; if (!(k > .72 && k < 1.38)) return false;
  const g = Math.atan2(p2.z - p1.z, p2.x - p1.x) - Math.atan2(m2[1] - m1[1], m2[0] - m1[0]), C = Math.cos(g), S = Math.sin(g), mx = (m1[0] + m2[0]) / 2, mz = (m1[1] + m2[1]) / 2, px = (p1.x + p2.x) / 2, pz = (p1.z + p2.z) / 2, T = (x, z) => ({ x: px + (x - mx) * C - (z - mz) * S, z: pz + (x - mx) * S + (z - mz) * C });
  vuota(); const P = pianta; P.nome = s.nome; P.angoli = s.a.map(a => { const q = T(...a); return { t: new THREE.Vector3(q.x, PAV, q.z) }; }); P.porte = s.p.map(p => ({ ...T(p[0], p[1]), nx: p[2] * C - p[3] * S, nz: p[2] * S + p[3] * C, y: p[4], tipo: p[5] === 'porta' ? 'porta' : 'muro' }));
  P.chiusa = true; P.mobili = s.m.map(m => nuovoMobile(m[0], T(m[1], m[2]), T(m[3], m[4]), [m[5], m[6]])); disegna(); return true;
}
