// I varchi: il muro si gonfia, si crepa e salta via a pezzi; dietro resta una gola profonda che respira, con l'orlo di mattoni o di assi rotte.
// Ogni varco e' un gruppo (q.m) di quattro disegni al massimo: buca, orlo, raggi di luce e, solo mentre si apre, il tappo che si rompe.
import * as THREE from 'three';
import { scena, camera, U, VETRO, TORCIA, crudo, dado, PAV } from './scena.js';
import { sensori } from './sensori.js';
import { TINTE, stanza } from './stanza.js';
import { annuncia } from './eventi.js';
// contorno della buca per angolo: n = quanto e' squadrato, s = numero della variante. La stessa formula vive qui e negli shader
export const ORLO = `float orlo(float g,float n,float s,float t){ return .8*pow(pow(abs(cos(g)),n)+pow(abs(sin(g)),n),-1./n)*(1.+.012*sin(t*2.1+s))+.045*sin(g*5.+s)+.03*sin(g*11.-s*2.)+.018*sin(g*23.+s*3.); }`;
const orlo = (g, n, s) => .8 * (Math.abs(Math.cos(g)) ** n + Math.abs(Math.sin(g)) ** n) ** (-1 / n) + .045 * Math.sin(g * 5 + s) + .03 * Math.sin(g * 11 - s * 2) + .018 * Math.sin(g * 23 + s * 3);
const BASE = -.8, FORME = { muro: { n: 2, tinta: 0xb6f000, rx: .66, ry: .66 }, pavimento: { n: 3, tinta: 0xff8a1f, rx: .62, ry: .62 }, soffitto: { n: 2.3, tinta: 0x35d6ff, rx: .62, ry: .62 }, porta: { n: 5, tinta: 0xc070ff, rx: .62, ry: 1.15, base: BASE }, tomba: { n: 4, tinta: 0x4dff9a, rx: .56, ry: .85 } };
// --- forme preparate una volta sola: orli e tappi, due varianti per tipo
const c = new THREE.Color(), e = new THREE.Euler(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const MURO = 'intonaco'; // colore segnaposto: diventa quello del muro vero
class Mucchio { // accumula solidi storti con i colori nei vertici
  constructor(r) { this.p = []; this.c = []; this.r = r; }
  prisma(poli, z0, z1, m, col, storto = .006) { // poligono convesso o quasi, spesso da z0 a z1
    const r = this.r, n = poli.length, su = poli.map(([x, y]) => new THREE.Vector3(x + (r() - .5) * storto, y + (r() - .5) * storto, z1).applyMatrix4(m)), giu = poli.map(([x, y]) => new THREE.Vector3(x, y, z0).applyMatrix4(m)); if (col === MURO) c.setRGB(3, 3, 3); else c.set(col); const k = .82 + r() * .36, C = [c.r * k, c.g * k, c.b * k];
    const tri = (a, b, d, l) => { for (const v of [a, b, d]) { this.p.push(v.x, v.y, v.z); this.c.push(C[0] * l, C[1] * l, C[2] * l); } }; for (let i = 1; i < n - 1; i++) { tri(su[0], su[i], su[i + 1], 1); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(giu[i], giu[j], su[j], .7); tri(giu[i], su[j], su[i], .7); }
  }
  forma(rx, ry) { const g = new THREE.BufferGeometry(); for (let i = 0; i < this.p.length; i += 3) { this.p[i] /= rx; this.p[i + 1] /= ry; } g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.2); return g; }
}
const ret = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const posa = (x, y, z, a, b, g) => M4.compose(A.set(x, y, z), Q.setFromEuler(e.set(a, b, g)), B.set(1, 1, 1));
// un'asse spezzata: parte da lontano (y = 0) e finisce con denti di legno (y = l), sollevata di alza radianti
function asse(k, x, y, ang, w, l, alza, col) { const r = k.r, d = [[-w / 2, 0], [w / 2, 0], [w / 2, l * (.72 + r() * .2)]]; const n = 2 + (r() * 2 | 0); for (let i = n; i > 0; i--) { const f = i / (n + .4) - .5; d.push([f * w + w * .12, l * (.93 + r() * .16)], [(f - .5 / (n + 1)) * w, l * (.66 + r() * .16)]); } d.push([-w / 2, l * (.7 + r() * .2)]);
  posa(x, y, .004, 0, 0, ang); M4.multiply(M5.makeRotationX(alza)); const z = .012 + r() * .01; for (let i = 1; i < d.length - 1; i++) k.prisma([d[0], d[i], d[i + 1]], -z, z, M4, col, 0); k.prisma([[-w / 2 + .012, l * .1], [w / 2 - .012, l * .12], [w / 2 - .02, l * .13], [-w / 2 + .02, l * .11]], z, z + .001, M4, 0x3a2415, 0); }
function faiOrlo(tipo, s) {
  const F = FORME[tipo], { rx, ry, n } = F, r = dado(Math.round(s * 977) + 13), k = new Mucchio(r), dentro = (x, y) => Math.hypot(x / rx, y / ry) / orlo(Math.atan2(y / ry, x / rx), n, s);
  if (tipo === 'muro') { const h = .078, l = .2; for (let j = -10; j <= 10; j++) for (let i = -5; i <= 5; i++) { const x = (i + (j & 1) * .5) * l, y = j * h, q = dentro(x, y); if (q < .97 || q > 1.42 || r() < (q - 1.12) * 3.2) continue; const orl = q < 1.14, z = orl ? r() * .05 : r() * .014 - .006, mezzo = r() < .2 ? .6 : 1; posa(x, y, z, (r() - .5) * (orl ? .42 : .06), (r() - .5) * (orl ? .42 : .06), (r() - .5) * (orl ? .22 : .03)); k.prisma(ret((l - .014) * mezzo, h - .013), orl ? -.12 : -.02, .012, M4, ['#b5523a', '#c4634a', '#a34733', '#cf7a5a', '#94402f'][r() * 5 | 0], .014); }
    for (let i = 0; i < 34; i++) { const g = i / 34 * 6.283 + r() * .2, q = orlo(g, n, s) * (1.3 + r() * .2); posa(Math.cos(g) * q * rx, Math.sin(g) * q * ry, .004, (r() - .5) * .3, (r() - .5) * .3, r() * 6); const w = .03 + r() * .06; k.prisma([[-w, -w * .6], [w * .7, -w], [w, w * .5], [-w * .2, w * .9]], -.012, .008, M4, MURO, .03); } }
  if (tipo === 'soffitto') { for (let j = -7; j <= 7; j++) for (const v of [-1, 1]) { const y = j * .085, g = Math.atan2(y / ry, v * .6); let x = v * rx * 1.3; while (dentro(x, y) > 1.02 && Math.abs(x) > .05) x -= v * .02; const l = Math.max(.1, rx * 1.36 - Math.abs(x)) + r() * .1; if (Math.abs(y) > ry * .86 && r() < .5) continue; asse(k, v * rx * 1.36, y, v * Math.PI / 2, .05, l + r() * .12, .1 + r() * .5, ['#c79a62', '#b58850', '#d7ae78'][r() * 3 | 0]); }
    for (let i = 0; i < 30; i++) { const g = i / 30 * 6.283 + r() * .1, q = orlo(g, n, s) * (1.04 + r() * .3), w = .07 + r() * .09; posa(Math.cos(g) * q * rx, Math.sin(g) * q * ry, .01 + r() * .05, (r() - .5) * .9, (r() - .5) * .9, r() * 6); k.prisma([[-w, -w * .6], [w * .5, -w], [w, w * .4], [0, w * .8], [-w * .8, w * .5]], -.02, .015, M4, MURO, .03); } }
  if (tipo === 'pavimento') { const w = .118; for (let i = -5; i <= 5; i++) for (const v of [-1, 1]) { const x = i * w; if (Math.abs(x) > rx * .98) continue; let y = v * ry * 1.25; while (dentro(x, y) > .99 && Math.abs(y) > .03) y -= v * .02; const l = Math.max(.12, ry * 1.25 - Math.abs(y)); const eo = r() * .16 - .04; asse(k, x, v * (Math.abs(y) + l + eo), v > 0 ? Math.PI : 0, w - .01, (l + eo) * (1.05 + r() * .25), .12 + r() * .62, ['#e2b27c', '#cf9a62', '#f0c794'][r() * 3 | 0]); } 
    for (const v of [-1, 1]) for (let j = 0; j < 7; j++) { const y = (j - 3) * .13, q = rx * (.86 + r() * .1); asse(k, v * (q + .16), y, v * Math.PI / 2, .1, .17 + r() * .1, .35 + r() * .5, ['#cf9a62', '#b98650'][r() * 2 | 0]); } }
  if (tipo === 'porta') { const w = .13; for (let i = -4; i <= 4; i++) { const x = i * w; if (Math.abs(x) > rx * .92) continue; let y = ry; while (dentro(x, y) > .98 && y > 0) y -= .02; asse(k, x, ry * 1.0, Math.PI, w - .012, Math.max(.16, ry * 1.0 - y) * (1.1 + r() * .7), .1 + r() * .4, ['#e8c9a2', '#d2ad80', '#f2dabb'][r() * 3 | 0]); if (r() < .8) asse(k, x, ry * BASE, 0, w - .012, .1 + r() * .24, .15 + r() * .5, ['#e8c9a2', '#d2ad80'][r() * 2 | 0]); }
    for (const v of [-1, 1]) { for (let j = 0; j < 2; j++) asse(k, v * rx * (.84 + j * .13), ry * BASE - .02, v * -.012, .085, ry * (1.5 + r() * .3), .012 + j * .008, ['#d2ad80', '#e8c9a2'][j]); for (let j = 0; j < 4; j++) asse(k, v * rx * (.86 + r() * .08), ry * (BASE + .15) + j * .38 + r() * .1, v * (Math.PI / 2 + (r() - .5) * 1.1), .04 + r() * .05, .14 + r() * .14, .15 + r() * .5, '#c09a6c'); } }
  if (tipo === 'tomba') { const TERRA = ['#6b4426', '#7d5230', '#5a3820', '#8a5d38']; // zolle ammucchiate intorno alla fossa, ciuffi d'erba, qualche sasso
    for (let i = 0; i < 120; i++) { const g = i / 120 * 6.283 + r() * .1, f = r(), q = orlo(g, n, s) * (.99 + f * .42), w = (.1 - f * .045) * (.7 + r() * .6); if (Math.sin(g) > .55 && f > .3) continue; posa(Math.cos(g) * q * rx, Math.sin(g) * q * ry, .055 * (1 - f) + r() * .03, (r() - .5) * 1.1, (r() - .5) * 1.1, r() * 6); k.prisma([[-w, -w * .6], [w * .3, -w * .9], [w, -w * .1], [w * .5, w * .8], [-w * .6, w * .7]], -.05, .02 + r() * .03, M4, TERRA[r() * 4 | 0], .02); }
    for (let i = 0; i < 16; i++) { const g = r() * 6.283, q = orlo(g, n, s) * (1.3 + r() * .22), x = Math.cos(g) * q * rx, y = Math.sin(g) * q * ry; for (let j = 0; j < 4; j++) { posa(x + (r() - .5) * .06, y + (r() - .5) * .06, 0, 1.2 + (r() - .5) * .7, 0, 0); M4.multiply(M5.makeRotationY((r() - .5) * 2)); const h = .07 + r() * .09; k.prisma([[-.012, 0], [.012, 0], [(r() - .5) * .05, h]], -.002, .002, M4, ['#5f9a2e', '#7ab83a', '#4a7f28'][r() * 3 | 0], 0); } }
    for (let i = 0; i < 9; i++) { const g = r() * 6.283, q = orlo(g, n, s) * (1.2 + r() * .3), w = .025 + r() * .03; posa(Math.cos(g) * q * rx, Math.sin(g) * q * ry, .02, r(), r(), r() * 6); k.prisma([[-w, -w * .7], [w * .6, -w], [w, w * .5], [-w * .4, w]], -.02, .02, M4, '#9aa09a', .01); } }
  return k.forma(rx, ry);
}
// la lapide: sta in fondo alla fossa, rivolta verso chi gioca, e sale dal pavimento prima che la terra si apra
const ALTA = .98;
function faiLapide(s) {
  const { rx, ry } = FORME.tomba, r = dado(Math.round(s * 311) + 3), k = new Mucchio(r), rotta = s > 3, base = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), Z, new THREE.Vector3(0, -1, 0)).setPosition(0, ry * 1.04, 0);
  const m = new THREE.Matrix4().multiplyMatrices(base, M5.makeRotationFromEuler(new THREE.Euler(-.07, 0, rotta ? -.07 : .05))), l = .29, spalla = .56; const pietra = (q, z0, z1, col, st = 0) => k.prisma(q, z0, z1, m, col, st);
  const sagoma = (a, b) => { const p = [[-a, -.1], [a, -.1]]; if (rotta) p.push([a, spalla - .06], [a * .55, spalla + .07], [a * .2, spalla + .02], [-a * .35, spalla + b * .8], [-a, spalla + .06]); else for (let i = 0; i <= 10; i++) { const g = i / 10 * Math.PI; p.push([Math.cos(g) * a, spalla + Math.sin(g) * b]); } return p; };
  k.prisma([[-.4, -.1], [.4, -.1], [.38, .09], [-.38, .09]], -.12, .12, base, '#7e8782', .01); pietra(sagoma(l, .27), -.065, .05, '#a3ada6'); pietra(sagoma(l - .045, .225), .05, .058, '#b9c3bb');
  // R.I.P. scavato nella pietra
  const segno = (x, y, w, h, g = 0) => { const c = Math.cos(g), z = Math.sin(g); pietra([[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [x + (a * c - b * z) / 2, y + (a * z + b * c) / 2]), .058, .061, '#2c3430'); }, y0 = rotta ? .4 : .5, P = x => { segno(x - .035, y0, .026, .17); segno(x + .008, y0 + .073, .085, .024); segno(x + .008, y0 + .002, .085, .024); segno(x + .045, y0 + .038, .026, .08); };
  P(-.13); segno(-.105, y0 - .045, .026, .1, .55); segno(0, y0, .028, .17); P(.14); for (const x of [-.055, .045, .2]) segno(x, y0 - .078, .02, .02); segno(0, y0 - .15, .3, .014); segno(0, y0 - .19, .2, .012);
  segno(-.17, .17, .012, .16, .5); segno(-.13, .1, .012, .1, -.4); segno(.16, spalla + .08, .012, .12, -.5); // crepe
  for (let i = 0; i < 16; i++) { const alto = i < 5, x = (r() - .5) * .5, w = .025 + r() * .03; pietra([[-w, -w * .5], [w * .6, -w * .7], [w, w * .3], [-w * .3, w * .6]].map(([a, b]) => [x + a, (alto ? spalla + (rotta ? -.02 : Math.sqrt(Math.max(0, 1 - (x / l) ** 2)) * .24) : .02 + r() * .1) + b]), .05, .066 + r() * .01, ['#6f9a3a', '#5a8230', '#86ad48'][r() * 3 | 0], .01); } // muschio
  return k.forma(rx, ry);
}
// il tappo: il pezzo di muro ancora intero, gia' diviso in schegge. an = dove sta il centro della scheggia, ar = numeri a caso, al = 1 faccia, 0 fianco
function faiTappo(tipo, s) {
  const { rx, ry, n } = FORME[tipo], r = dado(Math.round(s * 577) + 5), P = [], C = [], K = [], L = [], N = [], celle = [], largo = 1.05, R = g => orlo(g, n, s) * largo;
  if (tipo === 'muro' || tipo === 'soffitto') { const an = [0, .3, .62, 1], q = [6, 10, 13]; let off = 0; for (let a = 0; a < 3; a++) { const m = q[a]; off += r(); for (let i = 0; i < m; i++) { const g0 = (i + off) / m * 6.2832, g1 = (i + 1 + off) / m * 6.2832, gm = (g0 + g1) / 2, z = (g, l) => [Math.cos(g) * R(g) * an[l], Math.sin(g) * R(g) * an[l]]; celle.push(a ? [z(g0, a), z(gm, a), z(g1, a), z(g1, a + 1), z(gm, a + 1), z(g0, a + 1)].reverse() : [z(g0, 0), z(g0, 1), z(gm, 1), z(g1, 1)]); } } }
  else { const col = tipo === 'porta' ? 7 : 8; for (let i = 0; i < col; i++) { const x0 = (i / col * 2 - 1) * .92, x1 = ((i + 1) / col * 2 - 1) * .92, giu = x => { let y = -1.1; while (Math.hypot(x, y) > R(Math.atan2(y, x)) && y < 0) y += .02; return tipo === 'porta' ? Math.max(BASE, y) : y; }, su = x => { let y = 1.1; while (Math.hypot(x, y) > R(Math.atan2(y, x)) && y > 0) y -= .02; return y; }; const a0 = giu(x0), a1 = giu(x1), b0 = su(x0), b1 = su(x1), t = [0, .22 + r() * .16, .52 + r() * .2, 1]; for (let j = 0; j < 3; j++) { const k0 = r() * .06 * (j > 0), k1 = r() * .06 * (j < 2); celle.push([[x0, a0 + (b0 - a0) * (t[j] + k0)], [x1, a1 + (b1 - a1) * t[j]], [x1, a1 + (b1 - a1) * t[j + 1]], [x0, b0 && a0 + (b0 - a0) * (t[j + 1] + k1)]]); } } }
  for (const q of celle) { const cx = q.reduce((a, v) => a + v[0], 0) / q.length, cy = q.reduce((a, v) => a + v[1], 0) / q.length, k = [r(), r(), r()], v = (p, z, nn, l) => { P.push(p[0], p[1], z); C.push(cx, cy); K.push(...k); L.push(l); N.push(...nn); }; for (let i = 1; i < q.length - 1; i++) for (const p of [q[0], q[i], q[i + 1]]) v(p, 0, [0, 0, 1], 1);
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nn = [(b[1] - a[1]) / l, (a[0] - b[0]) / l, 0]; for (const [p, z] of [[a, -.035], [b, -.035], [b, 0], [a, -.035], [b, 0], [a, 0]]) v(p, z, nn, 0); } }
  const g = new THREE.BufferGeometry(), F = (n, a, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, i)); F('position', P, 3); F('an', C, 2); F('ar', K, 3); F('al', L, 1); F('normal', N, 3); return g;
}
const SEMI = [1.7, 4.3], ORLI = {}, TAPPI = {}; for (const t in FORME) { ORLI[t] = SEMI.map(s => faiOrlo(t, s)); TAPPI[t] = SEMI.map(s => faiTappo(t, s)); } const LAPIDI = SEMI.map(faiLapide);
// --- materiali
const GBUCA = new THREE.PlaneGeometry(3.6, 3.6), GRAGGI = new THREE.CylinderGeometry(1.45, .82, 1, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
const matBuca = u => new THREE.ShaderMaterial({ ...VETRO, side: THREE.DoubleSide, uniforms: u,
  vertexShader: `uniform vec2 sc; varying vec2 p; varying vec3 d; void main(){ p=position.xy; mat3 M=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz)); d=vec3(p*sc,0.)-(cameraPosition-modelMatrix[3].xyz)*M; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float t,a,crepa,occhi; uniform vec2 sc; uniform vec3 tinta,malta; uniform vec4 bF; varying vec2 p; varying vec3 d; ${ORLO} ${TORCIA}
  float caso(float x){ return fract(sin(x*91.17+bF.y*7.3)*4375.5); }
  void main(){ if(p.y<bF.w) discard; float r=length(p), g=atan(p.y,p.x), o0=orlo(g,bF.x,bF.y,t), o=o0*a, luce=1.-torcia();
    if(r<o){ // dentro: un tubo che si stringe, colpito dal raggio dello sguardo
      vec2 m=d.xy/sc/max(.02,-d.z); float Ro=1.03,k=-.3, A=dot(m,m)-k*k, B=dot(p,m)-Ro*k, C=r*r-Ro*Ro, w=-C/max(1e-4,B+sqrt(max(0.,B*B-A*C))); float D=1.7; bool f=w>D; w=min(w,D); vec2 h=p+m*w; float gh=atan(h.y,h.x), rh=length(h);
      vec3 col; if(f){ float gi=sin(gh*3.+rh*16.-t*3.)*.5+.5; float cuore=smoothstep(.62,.0,rh); col=mix(tinta*.62,mix(tinta,vec3(1.),.55),cuore*(.7+.3*gi)); }
      else { float x=w*11.-t*1.5+.9*sin(gh*3.+bF.y)+.5*sin(gh*7.-t), an=sin(x)*.5+.5, lato=cos(x); float vene=smoothstep(.93,1.,sin(gh*9.+sin(w*9.+gh*2.)*1.6)); float fon=smoothstep(.05,D,w);
        col=mix(tinta*vec3(.10,.09,.16),tinta*vec3(.42,.36,.5),an)*(.35+fon*1.15); if(bF.x>3.5&&bF.x<4.5) col=mix(vec3(.17,.10,.055),vec3(.36,.22,.12),an*.6+.4*fract(sin(floor(gh*9.)*7.+floor(w*12.)*3.)*43.))*(1.-fon*.4)+tinta*fon*.3; col+=tinta*pow(max(0.,-lato),6.)*(.12+.5*fon); col+=tinta*vene*.35; col=mix(col,tinta*.62,smoothstep(D*.62,D,w)); col*=smoothstep(-.02,.22,w)*.85+.15; }
      if(occhi>.5){ float z=.75; if(z<w){ vec2 q=p+m*z; q-=vec2(.16*sin(t*.37+bF.y),.05*sin(t*.6)); float ap=smoothstep(.0,.12,abs(fract(t*.23+bF.y)-.5)-.03)*step(.35,fract(t*.071+bF.y*.37)); float s=1e3,pu=1e3; for(int i=0;i<2;i++){ vec2 e=q-vec2(i==0?-.17:.17,0.); s=min(s,length(e*vec2(1.,1./max(.02,ap)))); pu=min(pu,length(e*vec2(1.6,1.)-vec2(.03*sin(t*.9),0.))); } float oc=smoothstep(.125,.105,s); col=mix(col,mix(vec3(1.,.95,.55),vec3(.02),smoothstep(.06,.05,pu)),oc*step(.02,ap)); } }
      col+=tinta*exp(-(o-r)*26.)*.5; gl_FragColor=vec4(col,1.); return; }
    // fuori: malta, crepe e luce che si allarga sul muro
    float x=r/max(.01,o0); float ma=a*smoothstep(1.34,1.26,x+.05*sin(g*17.+bF.y)); vec3 cm=mix(malta,vec3(.52,.47,.42),.6)*(.40+.10*sin(p.x*23.+sin(p.y*31.))+.07*sin(p.y*47.+3.*sin(p.x*19.))); vec4 c=vec4(cm*luce,1.)*ma*(crepa>1.&&bF.x<2.9?1.:0.);
    float n=11., gg=g+.05*(abs(fract(r*4.1+bF.y)-.5)*4.-1.)+.018*(abs(fract(r*10.7+bF.y*2.)-.5)*4.-1.), cel=mod(floor(gg/6.2832*n),n), lun=o0*(1.15+.62*caso(cel)); float ll=min(1.,crepa)*lun; float dd=abs(fract(gg/6.2832*n)-.5)/n*6.2832*r, gr=.012+.03*(1.-r/max(.01,ll)); float cr=r<ll?smoothstep(gr,gr*.35,dd):0.; float ch=r<ll?smoothstep(gr*2.6,gr,abs(dd-gr*.4)):0.;
    c.rgb=mix(c.rgb,vec3(.03,.025,.02),cr); c.a=max(c.a,cr*.95); c.rgb+=tinta*cr*exp(-r*2.2)*.7; c.rgb+=vec3(.16)*ch*(1.-cr)*(1.-ma);
    float dif=max(0.,r-o); float f1=a*exp(-dif*3.6)*smoothstep(1.8,1.1,r); float ombra=a*exp(-dif*9.)*.4*(1.-c.a); c.a+=ombra*luce; c.rgb+=tinta*f1*(.34+.05*sin(t*3.+bF.y))*(crepa>1.?1.:crepa*.6);
    if(c.a<.004&&max(c.r,max(c.g,c.b))<.004) discard; gl_FragColor=c; }` });
const matRaggi = u => new THREE.ShaderMaterial({ ...VETRO, side: THREE.DoubleSide, transparent: true, uniforms: u, vertexShader: 'varying float z,g,f; void main(){ z=position.z; g=atan(position.y,position.x); vec4 v=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); f=abs(dot(n,normalize(v.xyz))); gl_Position=projectionMatrix*v; }',
  fragmentShader: 'uniform float t,forza; uniform vec3 tinta; uniform vec4 bF; varying float z,g,f; void main(){ float s=.5+.5*sin(g*7.+t*.5+bF.y)*sin(g*4.-t*.8); float a=pow(1.-z,2.)*s*smoothstep(0.,.6,f)*forza; gl_FragColor=vec4(tinta*a,0.); }' });
function matOrlo(b, tinta, intonaco) { // come i mostri: dietro il piano del muro si vede solo attraverso l'apertura
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: false });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, b, { tinta, intonaco, t: U.t, ris: U.ris, buio: U.buio, tor: U.tor }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMondo; varying vec3 vL;').replace('#include <project_vertex>', '#include <project_vertex>\nvMondo=(modelMatrix*vec4(transformed,1.)).xyz; vL=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMondo; varying vec3 vL; uniform vec3 bN,bP,bU,bV,tinta,intonaco; uniform float bC,t; uniform vec4 bF; ${TORCIA} ${ORLO}`)
      .replace('#include <clipping_planes_fragment>', `{ float q=dot(bN,vMondo), e=dot(bN,cameraPosition); vec3 h=q<bC?cameraPosition+(vMondo-cameraPosition)*((bC-e)/(q-e))-bP:vMondo-bP; vec2 p=vec2(dot(h,bU),dot(h,bV)); if(p.y<bF.w) discard; if(q<bC-.004&&length(p)>orlo(atan(p.y,p.x),bF.x,bF.y,t)*1.02) discard; }`)
      .replace('#include <color_fragment>', 'if(vColor.b>1.5) diffuseColor.rgb=pow(intonaco,vec3(2.2))*vColor.rgb*.36; else diffuseColor.rgb*=vColor.rgb;')
      .replace('#include <opaque_fragment>', `float rr=length(vL.xy)/orlo(atan(vL.y,vL.x),bF.x,bF.y,t); outgoingLight*=1.-torcia(); outgoingLight*=smoothstep(-.16,.0,vL.z)*.75+.25; outgoingLight+=tinta*tinta*(bF.x>2.9?.45:1.)*(exp(-max(0.,rr-.92)*10.)*.4+smoothstep(-.01,-.1,vL.z)*.35);\n#include <opaque_fragment>`); };
  return m;
}
const matTappo = u => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u,
  vertexShader: `attribute vec2 an; attribute vec3 ar; attribute float al; uniform float fase,urto; uniform vec2 sc; uniform mat4 scatto; uniform vec4 ritaglio; uniform vec3 giu; uniform float pav; varying vec2 uvf; varying float viso; varying vec3 nn; varying float somb;
  mat3 gira(vec3 a,float g){ float c=cos(g),s=sin(g),k=1.-c; return mat3(k*a.x*a.x+c,k*a.x*a.y+s*a.z,k*a.x*a.z-s*a.y,k*a.x*a.y-s*a.z,k*a.y*a.y+c,k*a.y*a.z+s*a.x,k*a.x*a.z+s*a.y,k*a.y*a.z-s*a.x,k*a.z*a.z+c); }
  void main(){ float d=length(an), T=max(0.,fase-1.), k=smoothstep(d*.75,d*.75+.25,min(1.,fase)); vec3 c=vec3(an*sc,0.), r=vec3(position.xy*sc,position.z)-c;
    vec4 q=scatto*vec4(position.xy,0.,1.); uvf=((q.xy/q.w)-ritaglio.xy)*ritaglio.zw*.5+.5;
    r.xy*=1.-.10*k; float ang=k*(ar.x-.5)*.5+T*(3.+9.*ar.y); mat3 G=gira(normalize(ar-.5+vec3(.01,0.,0.)),ang); r=G*r; nn=G*normal; r*=1.-smoothstep(1.3+ar.z*.5,1.7+ar.z*.5,T);
    float gonfia=max(0.,1.-d*d*1.1)*(.03+.15*min(1.,fase)*min(1.,fase)+urto*.07)*min(1.,fase*3.);
    vec3 v=vec3(an*sc*(2.+2.*ar.y)*vec2(1.,min(1.,.6/sc.y)),1.1+2.2*ar.x*(1.1-d)); vec3 P=c+r+vec3(0.,0.,.004+gonfia)+v*T+giu*T*T*2.7;
    mat3 M=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz)); vec3 w=M*P+modelMatrix[3].xyz; w.y=max(w.y,pav+.012+.03*ar.z); viso=al; somb=smoothstep(0.,.3,k+T); nn=M*nn; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  fragmentShader: `uniform sampler2D foto; uniform float conFoto; uniform vec3 intonaco; varying vec2 uvf; varying float viso,somb; varying vec3 nn; ${TORCIA}
  void main(){ vec3 n=normalize(gl_FrontFacing?nn:nn); float l=.62+.42*max(0.,dot(n,normalize(vec3(.35,.8,.5)))); vec3 f=intonaco; if(conFoto>.5){ f=texture2D(foto,clamp(uvf,.002,.998)).rgb; if(conFoto>1.5) f=pow(f,vec3(1./2.2)); } vec3 c=viso>.5?f*mix(1.,l+.12,somb):intonaco*vec3(.72,.66,.6)*l; gl_FragColor=vec4(c*(1.-torcia()),1.); }` });
// --- i varchi veri e propri, presi da una riserva
const riserva = []; export const varchi = []; const X = new THREE.Vector3(), Y = new THREE.Vector3(), o = new THREE.Object3D(), GIU = new THREE.Vector3(0, -1, 0);
function fabbrica() {
  const m = new THREE.Group(), tinta = { value: new THREE.Color() }, tL = { value: new THREE.Color() }, bF = { value: new THREE.Vector4() }, sc = { value: new THREE.Vector2(1, 1) }, b = { bN: { value: new THREE.Vector3() }, bC: { value: 0 }, bP: { value: new THREE.Vector3() }, bU: { value: new THREE.Vector3() }, bV: { value: new THREE.Vector3() }, bF };
  const k = document.createElement('canvas'); k.width = k.height = 256; const foto = new THREE.CanvasTexture(k); foto.generateMipmaps = false; foto.minFilter = THREE.LinearFilter;
  const intonaco = { value: new THREE.Color() }, uB = { t: U.t, ris: U.ris, buio: U.buio, tor: U.tor, a: { value: 0 }, crepa: { value: 0 }, occhi: { value: 0 }, sc, tinta, malta: intonaco, bF }, uR = { t: U.t, forza: { value: 0 }, tinta, bF }, uT = { ris: U.ris, buio: U.buio, tor: U.tor, fase: { value: 0 }, urto: { value: 0 }, sc, scatto: { value: new THREE.Matrix4() }, ritaglio: { value: new THREE.Vector4(0, 0, 1, 1) }, giu: { value: new THREE.Vector3() }, pav: { value: PAV }, foto: { value: foto }, conFoto: { value: 0 }, intonaco };
  const buca = new THREE.Mesh(GBUCA, matBuca(uB)), bordo = new THREE.Mesh(ORLI.muro[0], matOrlo(b, tL, intonaco)), raggi = new THREE.Mesh(GRAGGI, matRaggi(uR)), tappo = new THREE.Mesh(TAPPI.muro[0], matTappo(uT)), lapide = new THREE.Mesh(LAPIDI[0], bordo.material); lapide.renderOrder = -4; lapide.visible = false; buca.position.z = .008; buca.renderOrder = -5; bordo.renderOrder = -4; tappo.renderOrder = -3; raggi.renderOrder = 3; tappo.frustumCulled = false; raggi.position.z = .02; m.add(buca, bordo, raggi, tappo, lapide); m.visible = false; scena.add(m);
  return { m, buca, bordo, raggi, tappo, lapide, b, uB, uR, uT, tinta, tL, bF, sc, intonaco, foto, g: k.getContext('2d') };
}
// fotografa il pezzo di casa che sta per rompersi: le schegge sono fatte del muro vero
const punto = new THREE.Vector4(), occhio = document.createElement('canvas'); occhio.width = occhio.height = 4; const go = occhio.getContext('2d', { willReadFrequently: true });
// il rettangolo di schermo che contiene il varco, oppure niente se non si vede tutto
function inquadra(q) {
  const u = q.pz.uT; q.m.updateMatrixWorld(true); camera.updateMatrixWorld(true); u.scatto.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(q.m.matrixWorld); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (let i = 0; i < 8; i++) { const g = i * .785; punto.set(Math.cos(g) * 1.15, Math.max(FORME[q.tipo].base || -9, Math.sin(g) * 1.15), 0, 1).applyMatrix4(u.scatto.value); if (punto.w < .1) return null; const x = punto.x / punto.w, y = punto.y / punto.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return x0 < -1.5 || x1 > 1.5 || y0 < -1.5 || y1 > 1.5 ? null : [x0, x1, y0, y1]; }
function fotografa(q, video) {
  const p = q.pz, u = p.uT; u.conFoto.value = 0; p.intonaco.value.copy(crudo(TINTE[q.tipo] || 0xcfc8ba, c)); u.foto.value = p.foto; if (!sensori.video) { ritrai(q); return; } if (sensori.ar) { dalVero(q); return; } p.intonaco.value.copy(crudo(q.tipo === 'pavimento' || q.tipo === 'porta' || q.tipo === 'tomba' ? 0x9a7450 : 0xcfc8ba, c)).multiply(U.luce.value); if (!video || video.readyState < 2 || !video.videoWidth) return;
  const f = inquadra(q); if (!f) return; const [x0, x1, y0, y1] = f, w = innerWidth, h = innerHeight, s = Math.max(w / video.videoWidth, h / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s, kx = 512 / ((x1 - x0) * w), ky = 512 / ((y1 - y0) * h), px = (x0 + 1) / 2 * w, py = (1 - y1) / 2 * h;
  try { const X0 = ((w - vw) / 2 - px) * kx, Y0 = ((h - vh) / 2 - py) * ky; p.g.fillStyle = '#' + p.intonaco.value.getHexString(THREE.LinearSRGBColorSpace); p.g.fillRect(0, 0, 256, 256); p.g.drawImage(video, X0, Y0, vw * kx, vh * ky); p.foto.needsUpdate = true; go.drawImage(video, X0 / 64, Y0 / 64, vw * kx / 64, vh * ky / 64); const d = go.getImageData(1, 1, 2, 2).data; p.intonaco.value.setRGB((d[0] + d[4] + d[8] + d[12]) / 1020, (d[1] + d[5] + d[9] + d[13]) / 1020, (d[2] + d[6] + d[10] + d[14]) / 1020, THREE.LinearSRGBColorSpace); } catch { return; }
  u.ritaglio.value.set((x0 + x1) / 2, (y0 + y1) / 2, 2 / (x1 - x0), 2 / (y1 - y0)); u.conFoto.value = 1;
}
// dentro l'app la foto la manda il telefono: arriva un attimo dopo, mentre il muro si sta ancora crepando
function dalVero(q) {
  const p = q.pz, u = p.uT; p.intonaco.value.copy(crudo(q.tipo === 'pavimento' || q.tipo === 'porta' || q.tipo === 'tomba' ? 0x9a7450 : 0xcfc8ba, c)).multiply(U.luce.value); const f = inquadra(q); if (!f) return; const [x0, x1, y0, y1] = f;
  sensori.ar.scatta().then(im => { if (!im || q.pz !== p || !varchi.includes(q)) return; const w = im.width, h = im.height, sx = (x0 + 1) / 2 * w, sy = (1 - y1) / 2 * h, sw = (x1 - x0) / 2 * w, sh = (y1 - y0) / 2 * h; p.g.fillStyle = '#' + p.intonaco.value.getHexString(THREE.LinearSRGBColorSpace); p.g.fillRect(0, 0, 256, 256); const kx = 256 / sw, ky = 256 / sh; p.g.drawImage(im, -sx * kx, -sy * ky, w * kx, h * ky); p.foto.needsUpdate = true;
    go.drawImage(p.g.canvas, 0, 0, 4, 4); const d = go.getImageData(1, 1, 2, 2).data; p.intonaco.value.setRGB((d[0] + d[4] + d[8] + d[12]) / 1020, (d[1] + d[5] + d[9] + d[13]) / 1020, (d[2] + d[6] + d[10] + d[14]) / 1020, THREE.LinearSRGBColorSpace); u.ritaglio.value.set((x0 + x1) / 2, (y0 + y1) / 2, 2 / (x1 - x0), 2 / (y1 - y0)); u.conFoto.value = 1; }).catch(() => {});
}
// senza telecamera la foto si fa alla stanza finta, che sta anche nel livello 1
function ritrai(q) { const p = q.pz, u = p.uT, R = pittore; if (!R) return; const f = inquadra(q); if (!f) return; const [x0, x1, y0, y1] = f, vis = stanza.visible, a = camera.aspect, W = 1000 * a; p.rt ||= new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType }); stanza.visible = true; camera.setViewOffset(W, 1000, (x0 + 1) / 2 * W, (1 - y1) * 500, (x1 - x0) / 2 * W, (y1 - y0) * 500); camera.layers.set(1); R.setRenderTarget(p.rt); R.clear(); R.render(scena, camera); R.setRenderTarget(null); camera.layers.set(0); camera.clearViewOffset(); stanza.visible = vis;
  u.foto.value = p.rt.texture; u.ritaglio.value.set((x0 + x1) / 2, (y0 + y1) / 2, 2 / (x1 - x0), 2 / (y1 - y0)); u.conFoto.value = 2; }
let filmato = null, pittore = null; export const daiVideo = (v, R) => { filmato = v; pittore = R; };
export function nuovoVarco(d) { // d = { tipo, pos, nor, rx, ry }
  const p = riserva.pop() || fabbrica(), F = FORME[d.tipo] || FORME.muro, tipo = FORME[d.tipo] ? d.tipo : 'muro', v = Math.random() * SEMI.length | 0, m = p.m; m.position.copy(d.pos).addScaledVector(d.nor, .01); m.quaternion.setFromUnitVectors(Z, d.nor); if (Math.abs(d.nor.y) < .5) { o.position.set(0, 0, 0); o.lookAt(d.nor); m.quaternion.copy(o.quaternion); }
  if (tipo === 'tomba') { const g = Math.atan2(d.pos.x, d.pos.z) + (Math.random() - .5) * .5; Y.set(Math.sin(g), 0, Math.cos(g)); X.crossVectors(Y, d.nor); m.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, d.nor)); p.lapide.geometry = LAPIDI[v]; } p.lapide.visible = tipo === 'tomba'; // la lapide guarda chi gioca
  m.scale.set(d.rx, d.ry, 1); m.visible = true; p.bordo.geometry = ORLI[tipo][v]; p.tappo.geometry = TAPPI[tipo][v]; p.bF.value.set(F.n, SEMI[v], 1, F.base ?? -9); crudo(F.tinta, p.tinta.value); p.tL.value.setHex(F.tinta); p.uB.occhi.value = 0;
  const q = { ...d, tipo, m, pz: p, eta: 0, vita: 3.7, fisso: false, urto: 0 }; varchi.push(q); aggiorna(q, 0); fotografa(q, filmato); const legno = tipo === 'porta' || tipo === 'pavimento'; if (legno) { const a = p.intonaco.value; p.bordo.material.color.setRGB(a.r, a.g, a.b, THREE.SRGBColorSpace); const l = Math.max(a.r, a.g, a.b, .25); p.bordo.material.color.multiplyScalar(Math.min(2.2, .95 / l)); } else p.bordo.material.color.set(0xffffff); return q;
}
export const togliVarco = q => { const i = varchi.indexOf(q); if (i < 0) return; varchi.splice(i, 1); q.m.visible = false; riserva.push(q.pz); };
// un varco aperto durante la partita che resta li' fino alla fine: si crepa, salta via e non si muove piu'
export function fissa(d) { const q = d.m ? d : nuovoVarco(d); Object.assign(q, { vita: 1e9, fisso: true, perm: true, svelto: true, nuovo: true, pronto: 0 }); return q; }
// quelli della strega, quando lei muore, si richiudono
export function chiudiSuoi() { for (const q of varchi) if (q.suo) { q.perm = q.suo = q.fisso = false; q.vita = .6 + Math.random() * 1.4; } }
export function togliFissati() { for (const q of varchi.filter(q => q.perm)) togliVarco(q); }
export const colpetto = (q, k = 1) => { q.urto = k; };
// tempi: prima CREPA secondi di crepe e colpi da dietro, poi salta tutto
export const CREPA = 1; const molla = x => x >= 1 ? 1 : 1 + Math.pow(2, -9 * x) * Math.sin((x - .11) * 13) ;
function aggiorna(q, dt) {
  const p = q.pz, m = q.m; if (q.eta < 0) { q.eta += dt; q.vita -= dt; m.visible = false; q.cela = true; return; } /* annunciato a orecchio: le crepe arrivano dopo */ if (!q.fisso || q.cela) { m.visible = true; q.cela = false; } if (q.fisso && !q.svelto) { q.svelto = true; q.eta = Math.max(q.eta, CREPA * .5); } const pri = q.eta; q.eta += dt; if (!q.fisso) q.vita -= dt;
  const T = q.eta - CREPA, chiude = q.fisso ? 1 : Math.max(0, Math.min(1, q.vita * 2.4)); if (pri < CREPA && T >= 0) { q.urto = 1; annuncia('sfonda', { v: q }); }
  q.urto = Math.max(0, q.urto - dt * 5); if (T < 0) { const c = q.eta * 3.4; if (Math.floor(c) !== Math.floor(pri * 3.4)) { q.urto = 1; annuncia('bussa', { v: q }); } }
  const a = Math.min(1, q.eta * 6) * chiude, k = (T > 0 ? .78 + .22 * molla(T * 2.2) : 0) * chiude * (1 + q.urto * (T > .2 ? .05 : 0)); p.uB.a.value = a; p.uB.crepa.value = T > 0 ? 1.01 + chiude * 0 : q.eta / CREPA; if (T > 0 && chiude < 1) p.uB.crepa.value = Math.max(1.01, 1); p.uB.occhi.value = q.fisso && T > 1.5 && !(q.pronto > 0) ? 1 : 0;
  if (q.tipo === 'tomba') { const su = Math.max(0, Math.min(1, (T + .9) / .75)), e = 1 - (1 - su) ** 2; p.lapide.position.z = -ALTA * (1 - e * chiude); p.lapide.position.x = su < 1 ? Math.sin(q.eta * 70) * .012 : q.urto * Math.sin(q.eta * 60) * .02; p.lapide.visible = e * chiude > .02; }
  p.bordo.visible = T > 0; p.bordo.scale.set(k, k, 1); p.tappo.visible = T < 2.3; p.uT.fase.value = q.eta < CREPA ? q.eta / CREPA : 1 + T; p.uT.urto.value = q.urto; p.uR.forza.value = T > 0 ? chiude * (q.fisso ? .32 : .4) + Math.max(0, .7 - T) * .8 : 0; p.raggi.visible = T > 0 && U.buio.value < 2;
  const D = X.subVectors(camera.position, m.position).length(), davanti = X.dot(q.nor) > 0; p.buca.visible = davanti; if (!davanti) p.bordo.visible = p.raggi.visible = p.tappo.visible = false; /* da dietro il muro non si vede */ p.buca.renderOrder = -5 - D * .02; p.sc.value.set(m.scale.x, m.scale.y); p.raggi.scale.set(1, 1, .55 * m.scale.x / .62 * (.95 + .05 * Math.sin(U.t.value * 2)));
  const b = p.b; X.set(1, 0, 0).applyQuaternion(m.quaternion); Y.set(0, 1, 0).applyQuaternion(m.quaternion); b.bN.value.copy(q.nor); b.bP.value.copy(m.position); b.bC.value = q.nor.dot(m.position); b.bU.value.copy(X).divideScalar(m.scale.x); b.bV.value.copy(Y).divideScalar(m.scale.y); p.bF.value.z = a; p.uT.giu.value.set(X.dot(GIU), Y.dot(GIU), q.nor.dot(GIU));
}
export function passoVarchi(dt) { for (let i = varchi.length; i--;) { const q = varchi[i]; aggiorna(q, dt); if (q.vita <= 0) togliVarco(q); } }
// prepara la riserva e un varco di ogni genere, perche' gli shader si compilino prima di giocare
export function scaldaVarchi() { while (riserva.length < 12) riserva.push(fabbrica()); }
