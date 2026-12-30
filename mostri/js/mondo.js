// La casa vista dal telefono: pavimento, soffitto, varchi, schizzi, crepe.
import * as THREE from 'three';
export const PAV = -1.4, SOF = 1.2, MURO = 3.4; // metri rispetto al telefono, tenuto all'altezza del petto
const Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), o = new THREE.Object3D();
export const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 40);
export const cielo = new THREE.HemisphereLight(0xffffff, 0x6b6258, 2.1), sole = new THREE.DirectionalLight(0xfff1da, 1.7); sole.position.set(1.5, 4, 2); scena.add(cielo, sole);
export const lampo = new THREE.PointLight(0xffc060, 0, 8, 1.4); scena.add(lampo);
const tela = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const TOMBRA = tela(64, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.55, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
const TCREPA = tela(128, (g, n) => { g.translate(n / 2, n / 2); g.strokeStyle = 'rgba(12,10,8,.9)'; for (let i = 0; i < 9; i++) { let a = i / 9 * 6.28 + Math.random() * .4, r = 8, x = 0, y = 0; g.lineWidth = 3.4; while (r < 58 * (.5 + Math.random() * .5)) { g.beginPath(); g.moveTo(x, y); a += (Math.random() - .5) * .7; x = Math.cos(a) * r; y = Math.sin(a) * r; g.lineTo(x, y); g.stroke(); g.lineWidth *= .72; r += 11; } } g.fillStyle = '#050403'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); });
export const TLUCE = tela(64, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
const PIANO = new THREE.PlaneGeometry(1, 1);
export const nuovaOmbra = () => { const m = new THREE.Mesh(PIANO, new THREE.MeshBasicMaterial({ map: TOMBRA, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = PAV + .005; m.renderOrder = 1; scena.add(m); return m; };
// --- varchi: strappi nel muro, nel pavimento o nel soffitto
const tempo = { value: 0 }, varchi = [];
const matVarco = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: tempo, a: { value: 0 }, s: { value: Math.random() * 9 }, tinta: { value: new THREE.Color(0xb6f000) } },
  vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float t,a,s; uniform vec3 tinta; varying vec2 p;
  void main(){ float r=length(p), g=atan(p.y,p.x); float bordo=.74+.07*sin(g*5.+s+t*1.3)+.05*sin(g*11.-t*2.1+s)+.03*sin(g*23.+t*3.);
    bordo*=a; float d=bordo-r; if(a<.01) discard; float dentro=smoothstep(0.,.03,d); float orlo=exp(-abs(d)*16.); float alone=exp(-max(-d,0.)*7.)*.45*(1.-dentro)*smoothstep(1.,.8,r);
    float sp=sin(g*3.+r*11.-t*4.+s)*.5+.5; vec3 c=mix(vec3(.01,.02,.015),tinta*.30,sp*smoothstep(.05,.8,r)); c=mix(c,tinta*1.25,orlo);
    float al=max(dentro,max(orlo*smoothstep(1.,.85,r),alone)); gl_FragColor=vec4(mix(tinta,c,max(dentro,orlo)),al); }` });
const GVARCO = new THREE.PlaneGeometry(2, 2);
export function nuovoVarco(d) { // d = { pos, nor, rx, ry }
  const m = new THREE.Mesh(GVARCO, matVarco()); m.position.copy(d.pos).addScaledVector(d.nor, .01); m.quaternion.setFromUnitVectors(v.set(0, 0, 1), d.nor); if (Math.abs(d.nor.y) < .5) { o.position.set(0, 0, 0); o.lookAt(d.nor); m.quaternion.copy(o.quaternion); }
  m.scale.set(d.rx, d.ry, 1); m.renderOrder = 2; scena.add(m); const q = { ...d, m, eta: 0, vita: 3, fisso: false }; varchi.push(q); return q;
}
export const togliVarco = q => { const i = varchi.indexOf(q); if (i >= 0) varchi.splice(i, 1); scena.remove(q.m); q.m.material.dispose(); };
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
  const x = Math.sin(ang), z = -Math.cos(ang), n = new THREE.Vector3(-x, 0, -z), r = 2.6 + Math.random() * 1.2;
  if (tipo === 'pavimento') return { tipo, pos: new THREE.Vector3(x * r, PAV, z * r), nor: new THREE.Vector3(0, 1, 0), rx: .62, ry: .62 };
  if (tipo === 'soffitto') return { tipo, pos: new THREE.Vector3(x * r * .8, SOF, z * r * .8), nor: new THREE.Vector3(0, -1, 0), rx: .62, ry: .62 };
  return { tipo: 'muro', pos: new THREE.Vector3(x * (r + .8), -.35 + Math.random() * .7, z * (r + .8)), nor: n, rx: .66, ry: .66 };
}
// --- pezzetti di melma
const NP = 220, pezzi = [], IM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), NP); IM.frustumCulled = false; scena.add(IM);
for (let i = 0; i < NP; i++) { pezzi.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, d: 1, s: 0 }); IM.setColorAt(i, new THREE.Color(1, 1, 1)); } let ip = 0; const col = new THREE.Color();
export function schizza(p, tinta, n = 10, forza = 2, s = .03) { col.set(tinta); for (let i = 0; i < n; i++) { const k = ip++ % NP, q = pezzi[k]; q.p.copy(p); q.v.set(Math.random() - .5, Math.random() - .2, Math.random() - .5).normalize().multiplyScalar(forza * (.4 + Math.random())); q.t = q.d = .7 + Math.random() * .7; q.s = s * (.5 + Math.random()); IM.setColorAt(k, col); } IM.instanceColor.needsUpdate = true; }
// --- crepe dei colpi a vuoto
const crepe = []; for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(PIANO, new THREE.MeshBasicMaterial({ map: TCREPA, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.renderOrder = 1; scena.add(m); crepe.push({ m, t: 0 }); } let ic = 0;
export function crepa(dir) { let t, n; const h = Math.hypot(dir.x, dir.z), tm = MURO / Math.max(.001, h), ty = dir.y < 0 ? PAV / dir.y : SOF / Math.max(.001, dir.y); if (ty < tm) { t = ty; n = v.set(0, dir.y < 0 ? 1 : -1, 0); } else { t = tm; n = v.set(-dir.x / h, 0, -dir.z / h); }
  const c = crepe[ic++ % crepe.length], p = dir.clone().multiplyScalar(t); c.m.position.copy(p).addScaledVector(n, .01); c.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); c.m.scale.setScalar(.16 + Math.random() * .1); c.m.visible = true; c.t = 7; schizza(p, 0xb8ad9c, 5, 1.1, .014); return p; }
// --- scie dei colpi
const scie = []; for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 5).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; scena.add(m); scie.push({ m, t: 0 }); } let is = 0;
export function scia(a, b) { const s = scie[is++ % scie.length]; s.m.position.copy(a).lerp(b, .5); s.m.lookAt(b); s.m.scale.set(1, 1, a.distanceTo(b)); s.m.visible = true; s.t = .07; }
// --- stanza finta, per chi gioca senza telecamera
export const stanza = new THREE.Group(); { const M = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.BackSide }); const L = 9; const b = new THREE.Mesh(new THREE.BoxGeometry(L, SOF - PAV + .1, L), [M(0x35544d), M(0x35544d), M(0x27403b), M(0x6b4a34), M(0x3d6057), M(0x3d6057)]); b.position.y = (SOF + PAV) / 2; b.material[2].emissive.set(0x1c2f2b); stanza.add(b);
  const B = (x, y, z, w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.set(x, PAV + y, z); stanza.add(m); };
  B(1.6, 1, -4.44, 1, 2, .08, 0x8a5a3a); B(1.96, 1, -4.38, .06, .06, .06, 0xffd23f); B(-1.7, 1.5, -4.46, 1.3, 1, .05, 0x101c2b); B(-4.1, .4, .6, .8, .8, 2.4, 0xa3452f); B(-4.4, .85, .6, .25, .9, 2.4, 0xa3452f); B(4.2, 1, 1, .5, 2, 1.6, 0x6d4630); B(0, .01, 0, 3.4, .015, 2.6, 0x9c3b2c); B(0, .35, 4, 1.8, .7, .6, 0x6d4630); B(0, 1.2, 4.3, 1.5, .85, .06, 0x0b0f12); scena.add(stanza); }
// chi gioca sta sempre al centro: quando cammina e' tutta la casa a scorrere dalla parte opposta
export function sposta(x, z) { for (const q of varchi) { q.pos.x -= x; q.pos.z -= z; if (q.t) { q.t.x -= x; q.t.z -= z; } q.m.position.x -= x; q.m.position.z -= z; } for (const l of [crepe, scie]) for (const q of l) { q.m.position.x -= x; q.m.position.z -= z; } for (const q of pezzi) { q.p.x -= x; q.p.z -= z; } stanza.position.x -= x; stanza.position.z -= z; }
export function passo(dt) {
  tempo.value += dt; lampo.intensity = Math.max(0, lampo.intensity - dt * 90);
  for (let i = varchi.length; i--;) { const q = varchi[i]; q.eta += dt; if (q.vita > 9e8) { q.m.material.uniforms.a.value = Math.min(1, q.eta * 3); continue; } q.vita -= dt; const a = Math.min(1, q.eta * 2.2, q.vita * 2.2); q.m.material.uniforms.a.value = Math.max(0, a); if (q.vita <= 0) togliVarco(q); }
  for (let i = 0; i < NP; i++) { const q = pezzi[i]; if (q.t > 0) { q.t -= dt; q.v.y -= 5.5 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < PAV + .01) { q.p.y = PAV + .01; q.v.set(0, 0, 0); } } o.position.copy(q.p); o.quaternion.identity(); o.scale.setScalar(q.t > 0 ? q.s * Math.min(1, q.t * 4) : 0); o.updateMatrix(); IM.setMatrixAt(i, o.matrix); } IM.instanceMatrix.needsUpdate = true;
  for (const c of crepe) if (c.t > 0) { c.t -= dt; c.m.material.opacity = Math.min(.9, c.t); c.m.visible = c.t > 0; }
  for (const s of scie) if (s.t > 0) { s.t -= dt; s.m.visible = s.t > 0; }
}
