// Avvio, vista drone, comandi e qualità automatica.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { creaScena, quota } from './scena.js';
import { Cinema, FINITURA } from './effetti.js';
import { creaGioco } from './gioco.js';
import { TEL } from './leggero.js';
import { telefono as comando } from './telefono.js';
import { TV, OSPITE, seme } from './insieme.js';

const $ = s => document.querySelector(s), tela = $('#tela'), prova = window.__prova;
const ZONE = { // per ogni zona: titolo, centro e raggio del giro del drone, viste (posizione camera, punto guardato)
  ghiaccio: { titolo: 'La zona di ghiaccio', giro: [-262, 22, -4, 172, 44, 2.32], viste: {
    panorama: ['Panorama', -395, 50, 120, -262, 26, -10], vetta: ['Vetta', -322, 84, 8, -257, 68, -78], ghiacciaio: ['Ghiacciaio', -293, 22, 82, -264, 14, 20], ponte: ['Ponte', -279, 14.6, 62, -267, 10, 40], lago: ['Lago gelato', -229, 10.2, 33, -196, 8.2, 20], mammut: ['Mammut', -324, 8.8, 42.5, -317, 8.3, 53], pinguini: ['Pinguini', -240.5, 3.6, 83.5, -244, 2.8, 79], ossa: ['Ossa', -230, 10.4, 50, -214, 8.6, 44], iceberg: ['Iceberg', -316, 5, 150, -272, 7, 92] } },
  vulcano: { titolo: 'Il vulcano', giro: [2, 30, -8, 208, 46, .97], viste: {
    panorama: ['Panorama', 118, 46, 172, 2, 30, -8], cratere: ['Cratere', 32, 105, 0, -12, 68, -52], colata: ['Colata', 47, 15.5, 86, 14, 21, 6], ponte: ['Ponte', 12, 13.5, 74, 27, 8, 52], sentiero: ['Sentiero', -60, 6.6, 92, -30, 13, 18], pterosauri: ['Pterosauri', -92, 78, 2, -14, 90, -38], mare: ['Mare', 92, 5, 150, 40, 14, 60] } },
  deserto: { titolo: 'Il deserto', giro: [92, 12, 190, 158, 48, 2.62], viste: {
    panorama: ['Panorama', -48, 40, 296, 86, 13, 188], canyon: ['Canyon', 107, 11.2, 91, 111, 12, 122], arco: ['Arco', 120, 10.6, 189, 111.5, 13, 164], oasi: ['Oasi', 73, 7.6, 203, 57, 3.6, 224], avvoltoi: ['Avvoltoi', 88, 10, 207, 104, 24, 224], scheletro: ['Scheletro', 84, 9.4, 214.5, 99, 7.6, 224.5], raptor: ['Velociraptor', 99, 11.5, 226, 121, 7.2, 208], dune: ['Dune', 128, 21, 270, 96, 9, 240], mobili: ['Sabbie mobili', 38, 10.5, 191, 27, 4.8, 200] } },
  giungla: { titolo: 'La giungla', giro: [-128, 14, 200, 158, 52, 2.72], viste: {
    panorama: ['Panorama', -262, 44, 268, -118, 12, 188], cascata: ['Cascata', -124, 12.4, 214, -96, 15, 190], ponte: ['Ponte', -118, 13.5, 231, -133, 9, 214], sauropodi: ['Dinosauri', -164, 11.4, 177.5, -146.5, 14.2, 187], trex: ['T-Rex', -58.4, 8.6, 240.6, -64.8, 9.7, 244.6], triceratopi: ['Triceratopi', -168, 9.6, 214, -160, 8.7, 221.2], tempio: ['Tempio', -186, 9.5, 149, -153, 14, 154], dado: ['Dado', -163, 24, 146, -153, 19, 154] } },
  isola: { titolo: 'L\'Isola dei Cavernicoli', giro: [-95, 8, 70, 345, 125, 2.0], viste: { panorama: ['Dal mare', -290, 128, 372, -92, 0, 92], alto: ['Dall\'alto', -105, 420, 330, -105, 0, 78] } }
};
let zona = 'isola';
async function avvia() {
  const ren = new THREE.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!prova });
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = .76;
  const cam = new THREE.PerspectiveCamera(46, 1, .3, 4200); cam.rotation.order = 'YXZ';
  const W = await creaScena(ren, f => { $('#barra').style.width = f * 100 + '%'; }, prova ? 5 : seme);
  const comp = new EffectComposer(ren, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const telefono = TEL, cine = new Cinema(W.scena, cam, W, telefono); comp.addPass(cine); const bl = new UnrealBloomPass(new THREE.Vector2(4, 4), .13, .35, 1.6); comp.addPass(bl); comp.addPass(new OutputPass());
  const fin = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, uTutto: { value: 1 }, uPx: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FINITURA }); comp.addPass(fin);
  const effetti = si => { cine.attivi = si; fin.uniforms.uTutto.value = W.U.uBordo.value = +si; $('#effetti').setAttribute('aria-pressed', si); $('#effetti').textContent = si ? 'Effetti attivi' : 'Effetti spenti'; };
  $('#effetti').onclick = () => effetti(!cine.attivi); effetti(true);
  let ris = Math.min(devicePixelRatio, telefono ? 1.25 : 1.75), lungi = 1; // lungi: fin dove si vedono gli oggetti piccoli
  let nv = 0; const griglia = n => n < 2 ? [1, 1] : n === 2 ? innerWidth < innerHeight ? [1, 2] : [2, 1] : [2, 2]; // schermo diviso nella corsa
  const misura = () => { const [co, ri] = griglia(nv), w = innerWidth / co, h = innerHeight / ri; ren.setPixelRatio(ris); ren.setSize(innerWidth, innerHeight, false); if (cine.leggero) cine.setSize(Math.max(1, w * ris | 0), Math.max(1, h * ris | 0)); else { comp.setPixelRatio(ris); comp.setSize(w, h); } fin.uniforms.uPx.value.set(1 / (w * ris), 1 / (h * ris)); cam.aspect = w / h; cam.fov = w < h ? 62 : 46; cam.updateProjectionMatrix(); W.UR.value = h * ris / (2 * Math.tan(cam.fov * Math.PI / 360)); };
  addEventListener('resize', misura); misura();

  /* ---------- drone ---------- */
  const D = { p: new THREE.Vector3(), yaw: 0, pit: 0, v: new THREE.Vector3(), volo: null, giro: true }, tasti = new Set();
  // viste sugli animali: il drone segue quello scelto, cercando un lato libero da alberi e rocce
  const CHI = { trex: [13, 3.2, 2.6], triceratopi: [10, 2.6, 1.2], sauropodi: [24, 5, 4.2], mammut: [11, 2.4, 1.9], raptor: [8.5, 2.2, .8] }, S = { b: null, an: 0, k: 1, alto: 0, mano: false, t: 0, c: new THREE.Vector3() };
  const ottimo = (b, k) => { const [d] = CHI[k]; let m = 0, best = -1e9; for (let i = 0; i < 24; i++) { const an = i / 24 * 6.2832, dx = Math.cos(an), dz = -Math.sin(an); let v = Math.cos(an - b.a - .75) * 1.2 + Math.cos(an - S.an) * (S.t ? 2.2 : 0); for (let q = b.S.r * b.s + 1; q <= d + 1.5; q += 1) { const x = b.x + dx * q, z = b.z + dz * q; if (W.fauna.vita.urta(x, z, .7)) v -= 2.5; if (quota(x, z) > b.y + CHI[k][1] * .8) v -= 1.5; } if (v > best) { best = v; m = an; } } return m; };
  const posaSegui = () => { const [d, h, y] = CHI[S.nome], q = d * S.k * (innerWidth < innerHeight ? 1.25 : 1), e = Math.max(-.1, Math.min(1.3, Math.atan2(h, d) + S.alto)), x = S.c.x + Math.cos(S.an) * Math.cos(e) * q, z = S.c.z - Math.sin(S.an) * Math.cos(e) * q; return [x, Math.max(S.c.y + y + Math.sin(e) * q * .8, quota(x, z) + 1.3, 1.3), z, S.c.x, S.c.y + y, S.c.z]; };
  const segui = k => { S.b = W.fauna.soggetti[k]; S.nome = k; S.t = 0; S.k = 1; S.alto = 0; S.mano = false; S.c.set(S.b.x, S.b.y, S.b.z); S.an = ottimo(S.b, k); S.t = 1; };
  const vista = k => k === 'segui' ? posaSegui() : typeof k === 'string' ? ZONE[zona].viste[k].slice(1) : k; const guarda = (p, a) => { const d = new THREE.Vector3(a[3] - a[0], a[4] - a[1], a[5] - a[2]); return { p: new THREE.Vector3(a[0], a[1], a[2]), yaw: Math.atan2(-d.x, -d.z), pit: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const poni = k => { S.b = null; if (CHI[k]) { segui(k); k = 'segui'; } const g = guarda(0, vista(k)); D.p.copy(g.p); D.yaw = g.yaw; D.pit = g.pit; };
  const vola = k => { D.giro = false; S.b = null; const kk = k; if (CHI[k]) { segui(k); k = 'segui'; } const a = guarda(0, vista(k)); if (calmo) { poni(kk); D.volo = null; return; } let dy = (a.yaw - D.yaw) % (2 * Math.PI); if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI; D.volo = { da: D.p.clone(), y0: D.yaw, p0: D.pit, a, dy, t: 0, dur: 2 + Math.min(2.2, D.p.distanceTo(a.p) / 80) }; };
  poni('panorama'); if (calmo) D.giro = false;
  const segna = k => document.querySelectorAll('#viste button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === k));
  const cambia = (z, va) => { zona = z; document.querySelectorAll('#zone button').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === z)); $('#viste').replaceChildren(...Object.entries(ZONE[z].viste).map(([k, v]) => { const b = document.createElement('button'); b.textContent = v[0]; b.dataset.v = k; b.onclick = () => { vola(k); segna(k); }; return b; })); segna('panorama'); if (va) vola('panorama'); };
  document.querySelectorAll('#zone button').forEach(b => b.onclick = () => cambia(b.dataset.z, true)); cambia(zona, false);
  const libero = () => { S.b = null; D.giro = false; D.volo = null; segna(''); };
  const COD = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, KeyQ: 1, KeyE: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
  addEventListener('keydown', e => { if (!drone.libero || e.target.matches?.('input')) return; if (COD[e.code] && !e.metaKey && !e.ctrlKey) { tasti.add(e.code); libero(); e.preventDefault(); } if (e.key === 'Shift') tasti.add('Shift'); });
  addEventListener('keyup', e => { tasti.delete(e.code); if (e.key === 'Shift') tasti.delete('Shift'); }); addEventListener('blur', () => tasti.clear());
  const dita = new Map(); let piz = 0; const av = new THREE.Vector3();
  const avanti = m => { av.set(-Math.sin(D.yaw) * Math.cos(D.pit), Math.sin(D.pit), -Math.cos(D.yaw) * Math.cos(D.pit)); D.v.addScaledVector(av, m); };
  tela.addEventListener('pointerdown', e => { if (!drone.libero) return; tela.setPointerCapture(e.pointerId); dita.set(e.pointerId, [e.clientX, e.clientY]); if (!S.b) libero(); piz = 0; });
  tela.addEventListener('pointermove', e => { const p = dita.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; dita.set(e.pointerId, [e.clientX, e.clientY]);
    if (S.b) { S.mano = true; if (dita.size === 1) { S.an -= dx * .006; S.alto = Math.max(-.5, Math.min(1.1, S.alto + dy * .005)); } else { const [a, b] = [...dita.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (piz && d) S.k = Math.max(.55, Math.min(3, S.k * piz / d)); piz = d; } return; }
    if (dita.size === 1) { const k = cam.fov * Math.PI / 180 / innerHeight * 1.25; D.yaw += dx * k; D.pit = Math.max(-1.45, Math.min(1.2, D.pit + dy * k)); } else { const [a, b] = [...dita.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (piz) avanti((d - piz) * .55); piz = d; } });
  for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, e => { dita.delete(e.pointerId); piz = 0; });
  tela.addEventListener('wheel', e => { e.preventDefault(); if (!drone.libero) return; if (S.b) { S.k = Math.max(.55, Math.min(3, S.k * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .003))); return; } libero(); avanti(-Math.max(-60, Math.min(60, e.deltaY)) * .3); }, { passive: false });

  let T = 20;
  const drone = { libero: false, panorama() { cambia('isola', false); D.giro = !calmo; D.volo = null; poni('panorama'); }, ferma() { D.giro = false; D.volo = null; S.b = null; D.v.set(0, 0, 0); segna(''); } };
  const gioco = await creaGioco({ W, cam, ren, drone }); let G = null; // G: inquadratura decisa dal gioco
  const muovi = dt => {
    G = gioco.regia(dt, D); if (G) { D.p.copy(G.p); D.yaw = G.yaw; D.pit = G.pit; D.giro = false; D.volo = null; D.v.set(0, 0, 0); cam.position.copy(D.p); cam.rotation.set(D.pit, D.yaw, 0); return; }
    if (S.b) { const b = S.b, f = 1 - Math.exp(-dt * 4); if (S.c.distanceTo(b) > 6) S.c.copy(b); S.c.x += (b.x - S.c.x) * f; S.c.y += (b.y - S.c.y) * f; S.c.z += (b.z - S.c.z) * f; if (!S.mano) { if ((S.t += dt) > 1.6) { S.t = 1e-3; S.meta = ottimo(b, S.nome); } if (S.meta !== undefined) { let e = (S.meta - S.an) % 6.2832; if (e > Math.PI) e -= 6.2832; if (e < -Math.PI) e += 6.2832; S.an += e * (1 - Math.exp(-dt * .7)); } } }
    if (D.volo && S.b) { const V = D.volo; V.a = guarda(0, posaSegui()); let e = (V.a.yaw - V.y0 - V.dy) % 6.2832; if (e > Math.PI) e -= 6.2832; if (e < -Math.PI) e += 6.2832; V.dy += e; }
    else if (S.b) { const g = guarda(0, posaSegui()); D.p.copy(g.p); D.yaw = g.yaw; D.pit = g.pit; }
    if (D.giro) { const [cx, cy, cz, R, H, A] = ZONE[zona].giro, a = A + Math.sin(T * .045 - .9) * .42; D.p.set(cx + Math.cos(a) * R, H + Math.sin(T * .06) * 6, cz + Math.sin(a) * R); const g = guarda(0, [D.p.x, D.p.y, D.p.z, cx, cy, cz]); D.yaw = g.yaw; D.pit = g.pit; }
    else if (D.volo) { const V = D.volo; V.t = Math.min(1, V.t + dt / V.dur); const k = V.t * V.t * V.t * (V.t * (V.t * 6 - 15) + 10); D.p.lerpVectors(V.da, V.a.p, k); D.p.y += Math.sin(k * Math.PI) * Math.min(26, V.da.distanceTo(V.a.p) * .13); D.yaw = V.y0 + V.dy * k; D.pit = V.p0 + (V.a.pit - V.p0) * k; if (V.t === 1) D.volo = null; }
    const h = c => tasti.has(c) ? 1 : 0, acc = (tasti.has('Shift') ? 190 : 75) * dt; avanti((h('KeyW') + h('ArrowUp') - h('KeyS') - h('ArrowDown')) * acc); const l = (h('KeyD') + h('ArrowRight') - h('KeyA') - h('ArrowLeft')) * acc; D.v.x += Math.cos(D.yaw) * l; D.v.z -= Math.sin(D.yaw) * l; D.v.y += (h('KeyE') - h('KeyQ')) * acc;
    D.p.addScaledVector(D.v, dt); D.v.multiplyScalar(Math.exp(-dt * 3.4)); const r = Math.hypot(D.p.x + 100, D.p.z - 70); if (r > 460) { D.p.x = -100 + (D.p.x + 100) * 460 / r; D.p.z = 70 + (D.p.z - 70) * 460 / r; }
    D.p.y = Math.min(450, Math.max(D.p.y, Math.max(quota(D.p.x, D.p.z), 0) + 1.6)); cam.position.copy(D.p); cam.rotation.set(D.pit, D.yaw, 0);
  };
  // messa a fuoco: vicino a un soggetto lo sfondo si sfoca, nei panorami tutto resta nitido
  const fuoco = (dt, subito) => { if (G) { const f = dt ? 1 - Math.exp(-dt * 6) : 1; cine.u.uFuoco.value += (G.fuoco - cine.u.uFuoco.value) * f; cine.u.uApr.value += (G.sfoca - cine.u.uApr.value) * f; return; } let s = 2, a = Math.sin(D.pit), k = Math.cos(D.pit); for (; s < 160; s *= 1.12) if (D.p.y + a * s < Math.max(0, quota(D.p.x - Math.sin(D.yaw) * k * s, D.p.z - Math.cos(D.yaw) * k * s)) + 1.2) break;
    const f = dt ? 1 - Math.exp(-dt * 3) : 1, u = cine.u, vic = Math.min(1, Math.max(0, (26 - s) / 14)); u.uFuoco.value += (s - u.uFuoco.value) * f; u.uApr.value += ((D.volo || dita.size || tasti.size ? 0 : vic * .0045) - u.uApr.value) * f; };
  const vD = new THREE.Vector3(), disegna = () => { const vs = drone.libero ? null : gioco.mini.viste(), n = vs ? vs.length : 0; if (n !== nv) { nv = n; ren.setScissorTest(false); misura(); }
    if (vs) { const [co, ri] = griglia(n), w = innerWidth / co, h = innerHeight / ri, q = gioco.R.trema; fin.uniforms.t.value = T % 10; cine.u.uApr.value = cine.u.uMosso.value = 0; vs.forEach((o, i) => { vD.copy(o.c).sub(o.p); cam.position.copy(o.p); cam.rotation.set(Math.atan2(vD.y, Math.hypot(vD.x, vD.z)) + Math.sin(T * 53) * q * .012, Math.atan2(-vD.x, -vD.z) + Math.sin(T * 61) * q * .010, 0); cam.fov = o.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); W.aggiorna(T, cam, i > 0, lungi * (n > 2 ? .45 : n > 1 ? .7 : 1)); const visti = o.via.filter(q => q.visible); for (const q of visti) q.visible = false; const x = i % co * w, y = innerHeight - ((i / co | 0) + 1) * h; ren.setViewport(x, y, w, h); ren.setScissor(x, y, w, h); ren.setScissorTest(n > 1); if (cine.leggero) cine.semplice(ren); else comp.render(); for (const q of visti) q.visible = true; }); return; }
    W.aggiorna(T, cam, false, lungi); fin.uniforms.t.value = T % 10; if (cine.leggero) cine.semplice(ren); else comp.render(); };
  // si prepara tutto durante il caricamento, cosi' niente scatti quando qualcosa appare la prima volta
  // disegna una volta ogni oggetto, anche nascosto, in un quadratino: cosi' la scheda grafica ha gia' tutto pronto quando serve
  const prova1 = () => { W.fauna.scaldaOmbre(); const L = []; W.scena.traverse(o => { L.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : 0]); if (o.isLight) return; o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.min(o.count, 1); if (o.isLOD) o.autoUpdate = false; });
    const t = cine.leggero ? cine.rL : cine.rS; t.viewport.set(0, 0, 32, 32); ren.setRenderTarget(t); ren.clear(); try { ren.render(W.scena, cam); } finally { t.viewport.set(0, 0, t.width, t.height); ren.setRenderTarget(null); for (const [o, v, f, n] of L) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = n; if (o.isLOD) o.autoUpdate = true; } } };
  const scalda = async () => { ren.debug.checkShaderErrors = !!prova; gioco.attori(); const c0 = cam.position.clone(), q0 = cam.quaternion.clone(); gioco.prove(); cam.position.copy(c0); cam.quaternion.copy(q0); const visti = new Set(); W.scena.traverse(o => { for (const q of [].concat(o.material || [])) for (const k in q) { const t = q[k]; if (t && t.isTexture && !t.isRenderTargetTexture && t.image && !visti.has(t)) { visti.add(t); ren.initTexture(t); } } }); W.aggiorna(T, cam); ren.setRenderTarget(cine.leggero ? cine.rL : cine.rS); const f = ren.compileAsync(W.scena, cam); ren.setRenderTarget(null); await Promise.race([f, new Promise(ok => setTimeout(ok, 15000))]); disegna(); await new Promise(ok => setTimeout(ok, 30)); prova1(); await new Promise(ok => setTimeout(ok, 60)); };
  if (!prova) { drone.panorama(); muovi(0); try { await scalda(); } catch (e) { console.warn(e); } } else if (window.__scalda) await scalda();
  drone.panorama(); $('#carica').classList.add('via'); setTimeout(() => $('#carica').remove(), 900);
  if (prova) { window.scatta = (v, t = 20) => { T = t; W.fauna.aggiorna(T, cam); D.giro = false; D.v.set(0, 0, 0); if (typeof v === 'string' && v.includes('.')) { const [z, k] = v.split('.'); cambia(z, false); v = k; } poni(v); muovi(0); fuoco(0); cine.prima = null; ren.info.autoReset = false; ren.info.reset(); disegna(); ren.info.reset(); disegna(); return [ren.info.render.triangles, ren.info.render.calls]; }; window.effetti = effetti; window.gioco = gioco; window.insiemeAvanza = async (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { T += dt; if (window.__ora !== undefined) window.__ora += dt * 1000; if (gioco.insieme.attivo) await gioco.insieme.fotogramma(dt); else { gioco.aggiorna(dt); for (let j = 0; j < 8; j++) await 0; } muovi(dt); if (window.errore) throw window.errore; } }; window.drone = drone; window.avanza = async (s, h = 1 / 30, fine) => { for (let i = 0; i < s / h; i++) { T += h; gioco.aggiorna(h); await 0; await 0; await 0; await 0; muovi(h); if (window.errore) throw window.errore; if (fine && fine()) return i * h; } fuoco(0); W.fauna.aggiorna(T, cam); return s; }; window.foto = () => { cine.prima = null; ren.info.autoReset = false; disegna(); ren.info.reset(); disegna(); return [ren.info.render.triangles, ren.info.render.calls]; }; window.W = W; window.cam = cam; window.scorri = s => { for (let i = 0; i < s * 20; i++) { T += .05; muovi(.05); fuoco(.05); W.fauna.aggiorna(T, cam); } disegna(); return [D.p.x, D.p.y, D.p.z, !!S.b, !!D.volo]; }; window.pronta = 1; return; }
  // qualita' automatica: se il dispositivo non ce la fa si scende di un gradino; se scendere non aiuta (per esempio risparmio energetico) si torna su
  const G0 = Math.min(devicePixelRatio, 1.75), gradini = telefono ? [[1.25, 1, 2], [1.05, 1, 2], [.9, .85, 2], [.76, .7, 0], [.62, .55, 0], [.5, .42, 0]].map(([r, k, m]) => [1, Math.min(devicePixelRatio, r), 0, k, m]) : [[2, G0, 0], [1, G0, 0], [1, G0, 1], [1, G0 * .8, 1], [1, G0 * .62, 1]]; let gr = 0, campioni = [], prima = 0, fermo = 0;
  const vai = i => { gr = i; cine.qualita = gradini[i][0]; if (!telefono) cine.leggero = !!gradini[i][2]; ris = gradini[i][1]; if (telefono) { lungi = gradini[i][3]; if (cine.rL.samples !== gradini[i][4]) { cine.rL.dispose(); cine.rL.samples = gradini[i][4]; } try { localStorage.setItem('ocaGradino', i); } catch (e) { /* facoltativo */ } } misura(); campioni = []; };
  let durata = 0, salta = 2; if (telefono) { let g = 1; try { g = Math.min(gradini.length - 1, Math.max(0, (localStorage.getItem('ocaGradino') ?? 1) - (Math.random() < .25 ? 1 : 0))); } catch (e) { /* facoltativo */ } vai(g | 0); } let pre = performance.now(), medio = 1 / 60, resto = 0;
  ren.setAnimationLoop(() => { const o = performance.now(), vero = (o - pre) / 1000; pre = o; let dt = Math.min(.05, vero);
    // tempo regolare: piccole differenze tra un fotogramma e l'altro non si vedono piu' come tremolio
    if (vero < .05) { medio += (vero - medio) * .12; if (Math.abs(vero - medio) < .012) { resto += vero - medio; const c = resto * .1; resto -= c; dt = medio + c; } else resto = 0; } else resto = 0;
    T += dt; const mostra = () => { muovi(dt); fuoco(dt); cine.u.uMosso.value = calmo || G ? 0 : Math.min(1, .012 / Math.max(vero, .008)); disegna(); }; if (gioco.insieme.attivo) gioco.insieme.fotogramma(vero < .5 ? vero < .05 ? dt : vero : .05, vero).then(mostra); /* su piu' telefoni il tempo va a passi uguali per tutti */ else { gioco.aggiorna(dt); mostra(); }
    if (vero < (telefono ? 1.5 : .5) && !document.hidden) { if (telefono) { // ogni secondo e mezzo si guarda come va: se il telefono fatica si scende subito, anche di piu' gradini
        campioni.push(vero); if ((durata += vero) > 1.5 && campioni.length > 4) { const q = campioni.sort((a, b) => a - b)[campioni.length >> 1]; campioni = []; durata = 0; gioco.insieme.gr = gr; if (salta) salta--; else if (q > 1 / 26 && gr < gradini.length - 1) { vai(Math.min(gradini.length - 1, gr + (q > 1 / 12 ? 3 : q > 1 / 19 ? 2 : 1))); salta = 1; } } }
      else { campioni.push(vero); if (campioni.length === 60) { const q = campioni.sort((a, b) => a - b)[30]; campioni = []; if (fermo > 0) { fermo--; prima = 0; } else if (prima && q > prima * .94) { prima = 0; fermo = 40; if (gr) vai(gr - 1); } else if (q > 1 / 48 && gr < gradini.length - 1) { prima = q; vai(gr + 1); } else prima = 0; } } } });
}
if (TV) comando(TV); else avvia().catch(e => { console.error(e); const c = $('#carica'); if (c) c.querySelector('p').textContent = 'La scena 3D non si è aperta. Ricarica la pagina o prova con un altro browser aggiornato.'; window.errore = String(e.stack || e); });
