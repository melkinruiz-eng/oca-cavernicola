// Il soldato: gambe e corpo si muovono con movimenti registrati da persone vere, braccia, arma e sguardo si calcolano sul momento.
// Le ossa a riposo non hanno rotazione, quindi la rotazione di un osso e' gia' quella che subisce il corpo in quel punto.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), lim = (x, a, b) => Math.max(a, Math.min(b, x)), dolce = (dt, k) => 1 - Math.exp(-dt * k);
const SU = V(0, 1, 0), AVANTI = V(0, 0, 1), LATO = V(1, 0, 0);
let dati = null;
export async function carica(su = () => {}) {
  if (dati) return dati; const base = new URL('../mod/', import.meta.url), J = await (await fetch(new URL('soldato.json', base))).json(), bin = await (await fetch(new URL('soldato.bin', base))).arrayBuffer(); let fatti = 0;
  const tl = new THREE.TextureLoader(), imm = (n, colore) => new Promise((ok, no) => tl.load(new URL(n + '.webp', base).href, t => { t.flipY = false; t.anisotropy = 8; if (colore) t.colorSpace = THREE.SRGBColorSpace; su(++fatti / 19); ok(t); }, undefined, () => no(new Error('immagine ' + n))));
  const parti = await Promise.all(J.parti.map(async q => {
    const g = new THREE.BufferGeometry(), at = (r, T, n, norm) => new THREE.BufferAttribute(new T(bin, r[0], r[1]), n, norm);
    g.setAttribute('position', at(q.p, Float32Array, 3)); g.setAttribute('normal', at(q.no, Int16Array, 3, true)); g.setAttribute('uv', at(q.uv, Float32Array, 2)); g.setIndex(at(q.i, Uint16Array, 1)); if (q.j) { g.setAttribute('skinIndex', at(q.j, Uint8Array, 4)); g.setAttribute('skinWeight', at(q.w, Uint8Array, 4, true)); }
    if (q.nome === 'head') { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 16 / 9); } // della testa si tiene solo la parte usata dell'immagine
    if (q.nome === 'opacity') { const map = await imm(q.nome, true); return { nome: q.nome, g, m: new THREE.MeshStandardMaterial({ map, color: 0x9aa6a4, roughness: .08, metalness: .35, envMapIntensity: 1.6, transparent: true, opacity: .86 }) }; }
    const [map, normalMap, r] = await Promise.all([imm(q.nome, true), imm(q.nome + '_n'), imm(q.nome + '_r')]);
    return { nome: q.nome, g, m: new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1 }) };
  }));
  const clip = {}; for (const [n, c] of Object.entries(J.clip)) clip[n] = { n: c.f, v: c.v, dur: (c.f - 1) / 30, q: new Int16Array(bin, c.q[0], c.q[1]), p: new Float32Array(bin, c.p[0], c.p[1]) };
  return dati = { J, parti, clip, corpo: J.corpo };
}
const qa = Q(), qb = Q(), qc = Q(), va = V(), vb = V(), vc = V(), vd = V(), ve = V(), vf = V(), ma = new THREE.Matrix4(), mb = new THREE.Matrix4();
// rotazione che porta la coppia (direzione, piano) di partenza su quella di arrivo
function telaio(m, d, n) { const z = vd.copy(d).normalize(), x = ve.crossVectors(n, z).normalize(), y = vf.crossVectors(z, x); return m.makeBasis(x, y, z); }
function daA(out, d0, n0, d1, n1) { telaio(ma, d1, n1); telaio(mb, d0, n0); return out.setFromRotationMatrix(ma.multiply(mb.transpose())); }
export class Soldato {
  constructor(D) {
    this.D = D; this.g = new THREE.Group(); this.ix = {}; this.pad = []; this.off = []; this.rip = []; this.ossa = []; this.L = []; this.R = []; this.P = []; const inv = [];
    D.J.ossa.forEach(([n, p, x, y, z], i) => { this.ix[n] = i; this.pad[i] = p; this.rip[i] = V(x, y, z); this.off[i] = p < 0 ? V(x, y, z) : V(x, y, z).sub(this.rip[p]); const b = new THREE.Bone(); b.position.copy(this.off[i]); if (p < 0) this.g.add(b); else this.ossa[p].add(b); this.ossa[i] = b; this.L[i] = Q(); this.R[i] = Q(); this.P[i] = V(x, y, z); inv.push(new THREE.Matrix4().makeTranslation(-x, -y, -z)); });
    const sk = new THREE.Skeleton(this.ossa, inv); this.mat = [];
    this.arma = new THREE.Group(); this.g.add(this.arma);
    for (const p of D.parti) { const m = p.m.clone(); this.mat.push(m); let o; if (p.g.attributes.skinIndex) { o = new THREE.SkinnedMesh(p.g, m); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; this.g.add(o); } else { o = new THREE.Mesh(p.g, m); this.arma.add(o); } o.castShadow = o.receiveShadow = true; if (p.nome === 'opacity') o.castShadow = false; }
    this.bocca = new THREE.Object3D(); this.bocca.position.set(.012, .118, .3); this.arma.add(this.bocca);
    this.pos = V(); this.dir = 0; this.vel = 0; this.fase = 0; this.t = Math.random() * 9; this.pesi = { fermo: 1 }; this.buf = new Float32Array(D.corpo * 4 + 3); this.tmp = new Float32Array(D.corpo * 4 + 3);
    this.mira = 0; this.vuoleMira = false; this.basso = 'su'; this.tg = 0; this.meta = null; this.ritmo = 'passo'; this.rinculo = 0; this.colpo = V(); this.colpoV = V(); this.vita = 3; this.giu = null; this.palpebra = 2; this.sguardo = V(0, 1.6, 3); this.eventi = [];
    // mani: come sono fatte a riposo (verso delle dita e dal mignolo all'indice)
    this.mano = {}; for (const l of ['L', 'R']) { const r = n => this.rip[this.ix[l + ' ' + n]]; this.mano[l] = { d: r('Finger2').clone().sub(r('Hand')).normalize(), a: r('Finger1').clone().sub(r('Finger4')).normalize() }; }
  }
  // ---- movimenti registrati
  campiona(n, t, out) {
    const c = this.D.clip[n], N = this.D.corpo, f = lim(t, 0, 1) * (c.n - 1), i = Math.min(c.n - 2, f | 0), k = f - i, a = i * N * 4, b = a + N * 4, s = 1 / 32767; for (let j = 0; j < N * 4; j++) out[j] = (c.q[a + j] * (1 - k) + c.q[b + j] * k) * s; for (let j = 0; j < 3; j++) out[N * 4 + j] = c.p[i * 3 + j] * (1 - k) + c.p[i * 3 + 3 + j] * k;
  }
  somma(o, k) { const b = this.buf, N = this.D.corpo * 4; for (let j = 0; j < N; j += 4) { const s = b[j] * o[j] + b[j + 1] * o[j + 1] + b[j + 2] * o[j + 2] + b[j + 3] * o[j + 3] < 0 ? -k : k; for (let u = 0; u < 4; u++) b[j + u] = b[j + u] * (1 - k) + o[j + u] * s; } for (let u = 0; u < 3; u++) b[N + u] = b[N + u] * (1 - k) + o[N + u] * k; }
  catena(da = 0) { const { L, R, P, pad, off } = this; for (let i = da; i < L.length; i++) { const p = pad[i]; if (p < 0) { R[i].copy(L[i]); continue; } R[i].multiplyQuaternions(R[p], L[i]); P[i].copy(off[i]).applyQuaternion(R[p]).add(P[p]); } }
  gira(n, q) { const i = this.ix[n], p = this.pad[i]; qc.multiplyQuaternions(q, this.R[i]); this.L[i].copy(p < 0 ? qc : qb.copy(this.R[p]).invert().multiply(qc)); this.catena(i); } // ruota un osso nello spazio del soldato
  metti(n, q) { const i = this.ix[n], p = this.pad[i]; this.L[i].copy(qb.copy(this.R[p]).invert().multiply(q)); this.catena(i); }
  // braccio o gamba: porta la fine dell'arto sul punto t, col gomito (o ginocchio) verso polo
  arto(a, b, c, t, polo, fine) {
    const A = this.P[this.ix[a]], rA = this.rip[this.ix[a]], rB = this.rip[this.ix[b]], rC = this.rip[this.ix[c]], l1 = rA.distanceTo(rB), l2 = rB.distanceTo(rC), d = V().subVectors(t, A), D = lim(d.length(), .12, (l1 + l2) * .995); d.normalize(); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(1e-6, l1 * l1 - x * x));
    const o = V().copy(polo).addScaledVector(d, -polo.dot(d)).normalize(), g = V().copy(A).addScaledVector(d, x).addScaledVector(o, h), T = V().copy(A).addScaledVector(d, D), d1 = V().subVectors(g, A), d2 = V().subVectors(T, g), n1 = V().crossVectors(d1, d2), r1 = V().subVectors(rB, rA), r2 = V().subVectors(rC, rB), n0 = V().crossVectors(r1, r2);
    this.metti(a, daA(Q(), r1, n0, d1, n1)); const f = daA(Q(), r2, n0, d2, n1);
    if (fine) { // il polso non puo' torcersi da solo: meta' della torsione la fa l'avambraccio
      const as = r2.normalize(), rel = qa.copy(f).invert().multiply(fine), tw = Q().set(as.x * (va.set(rel.x, rel.y, rel.z).dot(as)), as.y * va.dot(as), as.z * va.dot(as), rel.w); if (tw.lengthSq() > 1e-6) { tw.normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); f.multiply(qa.identity().slerp(tw, .55)); }
    }
    this.metti(b, f); if (fine) this.metti(c, fine);
  }
  // ---- comandi
  vai(p, ritmo = 'passo') { this.meta = p && V(p.x, 0, p.z); this.ritmo = ritmo; if (p && this.basso !== 'su') this.alza(); }
  inginocchia() { if (this.basso === 'su' && !this.giu) { this.basso = 'scende'; this.tg = 0; this.meta = null; this.eventi.push('stoffa'); } }
  alza() { if (this.basso === 'ginocchio' || this.basso === 'scende') { this.tg = this.basso === 'scende' ? 1 - this.tg : 0; this.basso = 'sale'; this.eventi.push('stoffa'); } }
  spara() { if (this.giu || this.mira < .85) return false; this.rinculo = 1; return true; }
  colpisci(punto, verso, testa) { // punto e verso nello spazio in cui sta il soldato
    if (this.giu) return false; this.vita -= testa ? 3 : 1; const v = V().copy(verso).applyAxisAngle(SU, -this.dir), y = punto.y; this.colpoV.x += v.x * 9 * (y > 1 ? 1 : .5); this.colpoV.z += 7; this.colpoV.y += 3; if (this.vita <= 0) { this.cade(punto, verso, testa); return true; } return false;
  }
  // ---- ogni fotogramma
  passo(dt, occhio) {
    dt = Math.min(dt, .05); this.t += dt; this.g.position.copy(this.pos); this.g.rotation.y = this.dir; if (this.giu) { this.crolla(dt); return; }
    const C = this.D.clip, dist = this.meta ? Math.hypot(this.meta.x - this.pos.x, this.meta.z - this.pos.z) : 0; const vMax = { lento: C.lento.v, passo: C.passo.v, svelto: C.svelto.v, corsa: C.corsa.v }[this.ritmo]; let verso = 0;
    if (this.meta && dist < .12) { this.meta = null; this.eventi.push('arrivato'); }
    const vuole = this.meta && this.basso === 'su' ? Math.min(vMax, .35 + dist * 1.6) : 0; this.vel += (vuole - this.vel) * dolce(dt, 5); if (this.vel < .03 && !vuole) this.vel = 0;
    // da fermo guarda verso di te, quando cammina guarda dove va (ma l'arma puo' restare puntata)
    const aTe = Math.atan2(occhio.x - this.pos.x, occhio.z - this.pos.z); verso = this.meta ? Math.atan2(this.meta.x - this.pos.x, this.meta.z - this.pos.z) : aTe; let g = Math.atan2(Math.sin(verso - this.dir), Math.cos(verso - this.dir)); const fermo = !this.meta; if (fermo && Math.abs(g) < .35 && !this.gira_) g = 0; else this.gira_ = fermo && Math.abs(g) > .06; const gm = lim(g * 4, -2.6, 2.6) * (this.basso === 'su' ? 1 : .5); this.dir += gm * dt; const girando = fermo && Math.abs(gm) > .2 ? .55 : 0;
    this.pos.x += Math.sin(this.dir) * this.vel * dt; this.pos.z += Math.cos(this.dir) * this.vel * dt;
    // quale movimento, e quanto
    const w = { fermo: 0, lento: 0, passo: 0, svelto: 0, corsa: 0, giu: 0, ginocchio: 0, su: 0 }, v = Math.max(this.vel, girando * .8);
    if (this.basso === 'scende') { this.tg += dt / (C.giu.dur / 2.3); w.giu = 1; if (this.tg >= 1) { this.basso = 'ginocchio'; this.pesi = { ginocchio: 1 }; } } else if (this.basso === 'sale') { this.tg += dt / (C.su.dur / 2.3); w.su = 1; if (this.tg >= 1) { this.basso = 'su'; this.pesi = { fermo: 1 }; } }
    if (this.basso === 'ginocchio') w.ginocchio = 1; else if (this.basso === 'su') { const S = [['fermo', 0], ['lento', C.lento.v], ['passo', C.passo.v], ['svelto', C.svelto.v], ['corsa', C.corsa.v]]; let i = 0; while (i < 3 && v > S[i + 1][1]) i++; const k = lim((v - S[i][1]) / (S[i + 1][1] - S[i][1]), 0, 1); w[S[i][0]] = 1 - k; w[S[i + 1][0]] += k; }
    let tot = 0; for (const n in w) { const p = this.pesi[n] || 0; this.pesi[n] = p + (w[n] - p) * dolce(dt, n === 'giu' || n === 'su' ? 14 : 9); if (this.pesi[n] < .004) this.pesi[n] = 0; tot += this.pesi[n]; }
    let cad = 0, pc = 0; for (const n of ['lento', 'passo', 'svelto', 'corsa']) { const p = this.pesi[n]; if (p) { pc += p; cad += p * v / C[n].v / C[n].dur; } } const prima = this.fase; if (pc) this.fase += dt * lim(cad / pc, .35, 2.2) * (v < C.lento.v ? 1 : 1); if (pc > .3 && Math.floor(prima * 2 + .55) !== Math.floor(this.fase * 2 + .55)) this.eventi.push('passo');
    const fz = this.fase - Math.floor(this.fase); let fatto = 0; for (const n in this.pesi) { const p = this.pesi[n]; if (!p) continue; const t = n === 'lento' ? (fz + .5) % 1 : n === 'giu' || n === 'su' ? this.tg : n === 'fermo' || n === 'ginocchio' ? (this.t / C[n].dur) % 1 : fz; this.campiona(n, t, fatto ? this.tmp : this.buf); fatto += p; if (fatto > p) this.somma(this.tmp, p / fatto); }
    const N = this.D.corpo; for (let i = 0; i < N; i++) this.L[i].set(this.buf[i * 4], this.buf[i * 4 + 1], this.buf[i * 4 + 2], this.buf[i * 4 + 3]).normalize(); for (let i = N; i < this.L.length; i++) this.L[i].identity(); this.P[0].set(this.buf[N * 4], this.buf[N * 4 + 1], this.buf[N * 4 + 2]);
    this.catena(); this.posa(dt, occhio); this.scrivi();
  }
  posa(dt, occhio) {
    const { ix, P, R } = this, inPiedi = lim((P[0].y - .55) / .3, 0, 1), piano = 1 - lim((this.vel - 1.6) / 1, 0, 1); this.mira += ((this.vuoleMira ? 1 : 0) - this.mira) * dolce(dt, this.vuoleMira ? 9 : 5); this.rinculo *= Math.exp(-dt * 13);
    const m = this.mira * this.mira * (3 - 2 * this.mira), E = V().copy(occhio).sub(this.pos).applyAxisAngle(SU, -this.dir); this.sguardo.lerp(E, dolce(dt, 6));
    // molla della botta ricevuta
    this.colpoV.addScaledVector(this.colpo, -140 * dt); this.colpoV.multiplyScalar(Math.exp(-dt * 13)); this.colpo.addScaledVector(this.colpoV, dt);
    // gambe piu' larghe e ginocchia piegate, come chi e' pronto a scattare
    const S = {}; for (const l of ['L', 'R']) S[l] = { p: P[ix[l + ' Foot']].clone(), r: R[ix[l + ' Foot']].clone() }; const fermo = inPiedi * (1 - lim(this.vel / .5, 0, 1)) * (this.gira_ ? .3 : 1), pi = this.passoLargo = (this.passoLargo ?? 1) + (fermo - (this.passoLargo ?? 1)) * dolce(dt, 5); P[0].y -= (.045 + .035 * pi + .1 * lim(this.colpo.y, 0, .5)) * inPiedi; P[0].z -= .02 * pi; P[0].x += Math.sin(this.t * .7) * .008 * pi; this.catena(1);
    if (inPiedi > .02) for (const l of ['L', 'R']) { const s = l === 'L' ? 1 : -1, q = S[l]; q.p.x += s * .055 * pi; q.p.z += s * .15 * pi; q.r.premultiply(qa.setFromAxisAngle(SU, (l === 'L' ? .12 : -.5) * pi)); this.arto(l + ' Thigh', l + ' Calf', l + ' Foot', q.p, V(s * .18, 0, 1).applyQuaternion(R[0]), null); this.metti(l + ' Foot', q.r); }
    // il busto si gira verso di te
    const petto = P[ix.Spine2], aY = Math.atan2(this.sguardo.x - petto.x, this.sguardo.z - petto.z), aP = Math.atan2(this.sguardo.y - petto.y - .2, Math.hypot(this.sguardo.x - petto.x, this.sguardo.z - petto.z)); const f = va.set(0, 0, 1).applyQuaternion(R[ix.Spine2]), ora = Math.atan2(f.x, f.z), segue = lim(.35 + .65 * m, 0, 1), dy = lim((lim(aY, -1.1, 1.1) - ora - .22 * m) * segue, -1, 1), su = Math.asin(lim(f.y, -1, 1)), dp = lim(-(aP * .6 * m - .1 * piano - .04 * m) + su * .8 * m, -.7, .7), k = 1 / 3;
    for (const n of ['Spine', 'Spine1', 'Spine2']) { qa.setFromAxisAngle(SU, dy * k + this.colpo.x * .5); const q2 = Q().setFromAxisAngle(LATO, dp * k - this.colpo.z * .45); this.gira(n, Q().copy(qa).multiply(q2)); }
    // testa e occhi
    const T = P[ix.Head], hy = Math.atan2(this.sguardo.x - T.x, this.sguardo.z - T.z), hp = Math.atan2(this.sguardo.y - T.y - .1, Math.hypot(this.sguardo.x - T.x, this.sguardo.z - T.z)), pf = va.set(0, 0, 1).applyQuaternion(R[ix.Spine2]), py = Math.atan2(pf.x, pf.z), ey = py + lim(Math.atan2(Math.sin(hy - py), Math.cos(hy - py)), -1.15, 1.15), G = Q().setFromEuler(new THREE.Euler(-lim(hp, -.7, .6) + .07 * m - this.colpo.z * .8, ey + this.colpo.x * .6, -.1 * m + Math.sin(this.t * .43) * .02, 'YXZ'));
    this.metti('Neck', Q().copy(R[ix.Neck]).slerp(G, .45)); this.metti('Head', G); this.occhi(dt);
    // l'arma: bassa davanti al petto, oppure puntata
    const h = P[ix.Head], b = V().copy(this.sguardo).sub(h).setY(0).normalize(); const resp = Math.sin(this.t * 1.5) * .004, trema = V(Math.sin(this.t * 2.3) + Math.sin(this.t * 3.7 + 1), Math.sin(this.t * 1.9 + 2) + Math.sin(this.t * 4.1), 0).multiplyScalar(.0035);
    const Rm = Q().setFromEuler(new THREE.Euler(-lim(Math.atan2(this.sguardo.y - (h.y - .1), Math.hypot(this.sguardo.x - h.x, this.sguardo.z - h.z)), -.8, .8) + trema.y - this.rinculo * .11, Math.atan2(b.x, b.z) + trema.x, 0, 'YXZ')), pm = V(-.035, -.19, .33 - this.rinculo * .045).applyQuaternion(Rm).add(h); // puntata
    const cq = R[ix.Spine2], cp = Math.atan2(pf.x, pf.z), cb = Q().setFromEuler(new THREE.Euler(0, cp, 0)), corre = 1 - piano, Rp = Q().copy(cb).multiply(Q().setFromEuler(new THREE.Euler(.72 - corre * .9, .5 + corre * .35, .18, 'YXZ'))), pp = V(-.1, -.36 + resp + corre * .06, .265).applyQuaternion(cb).add(h); // pronta
    const A = this.arma; A.position.copy(pp).lerp(pm, m); A.position.y += Math.sin(m * Math.PI) * .015; A.quaternion.copy(Rp).slerp(Rm, m); if (this.colpo.lengthSq() > 1e-4) A.quaternion.premultiply(qa.setFromEuler(new THREE.Euler(-this.colpo.z * .7, this.colpo.x, 0)));
    // clavicole un po' in avanti, poi le due mani sulle impugnature
    for (const l of ['L', 'R']) this.gira(l + ' Clavicle', Q().setFromAxisAngle(SU, (l === 'L' ? -1 : 1) * (l === 'L' ? .2 + .12 * m : .1 + .06 * m)));
    this.impugna('R', V(.012, -.002, .004), V(0, .97, .24), V(0, -.24, .97), V(-1, -.75 + .12 * m, -.25)); this.impugna('L', V(...this.D.J.mitra.davanti).add(V(.004, 0, 0)), V(0, .99, .12), V(-.18, -.1, 1), V(1, -1.15, .15));
  }
  impugna(l, punto, asse, avanti, gomito) { // punto dell'impugnatura, verso dell'asse (dal mignolo all'indice) e delle nocche, nello spazio dell'arma
    const q = this.arma.quaternion, M = this.mano[l], s = l === 'R' ? -1 : 1, a1 = asse.applyQuaternion(q), d1 = avanti.applyQuaternion(q), H = daA(Q(), M.d, M.a, d1, a1); const palmo = V(s, 0, 0).applyQuaternion(q), p = punto.applyQuaternion(q).add(this.arma.position).addScaledVector(d1.normalize(), -.078).addScaledVector(palmo, .032);
    this.arto(l + ' UpperArm', l + ' Forearm', l + ' Hand', p, gomito.applyQuaternion(this.R[this.ix.Spine2]), H); this.dita(l);
  }
  dita(l) { // le dita si chiudono intorno all'impugnatura; l'indice destro resta sul grilletto
    const M = this.mano[l], asse = V().copy(M.a), s = l === 'R' ? -1 : 1; for (let f = 1; f < 5; f++) { const g = l === 'R' && f === 1 ? [.35, .75, .4] : [1.05, 1.35, .85]; ['', '1', '2'].forEach((j, i) => this.L[this.ix[l + ' Finger' + f + j]].setFromAxisAngle(asse, s * g[i])); }
    const po = V().copy(M.d); this.L[this.ix[l + ' Finger0']].setFromAxisAngle(po, -s * .75); this.L[this.ix[l + ' Finger01']].setFromAxisAngle(asse, s * .5); this.L[this.ix[l + ' Finger02']].setFromAxisAngle(asse, s * .55); this.catena(this.ix[l + ' Finger0']);
  }
  occhi(dt) { this.palpebra -= dt; if (this.palpebra < 0) this.palpebra = 1.6 + Math.random() * 3.6; const c = this.giu ? 1 : lim(1 - Math.abs(this.palpebra - .09) / .085, 0, 1); this.chiusi = c; for (const l of ['L', 'R']) { this.L[this.ix[l + 'EyeBlinkTop']].identity(); this.ossa[this.ix[l + 'EyeBlinkTop']].position.copy(this.off[this.ix[l + 'EyeBlinkTop']]).y -= .0016 + c * .0072; } }
  scrivi() { for (let i = 0; i < this.L.length; i++) this.ossa[i].quaternion.copy(this.L[i]); this.ossa[0].position.copy(this.P[0]); }
  // ---- la caduta: il corpo diventa un insieme di punti pesanti legati tra loro
  cade(punto, verso, testa) {
    const { ix, P } = this, G = { bacino: 'Pelvis', petto: 'Spine2', collo: 'Neck', sL: 'L UpperArm', sR: 'R UpperArm', gL: 'L Forearm', gR: 'R Forearm', mL: 'L Hand', mR: 'R Hand', aL: 'L Thigh', aR: 'R Thigh', kL: 'L Calf', kR: 'R Calf', pL: 'L Foot', pR: 'R Foot' }, K = {}; const v = V().copy(verso).setY(0).normalize().applyAxisAngle(SU, -this.dir), y = punto.y;
    for (const n in G) K[n] = { p: P[ix[G[n]]].clone(), o: null, r: { bacino: .13, petto: .13, collo: .08, sL: .08, sR: .08, aL: .1, aR: .1, pL: .09, pR: .09 }[n] || .06 }; K.cima = { p: V(0, .17, .02).applyQuaternion(this.R[ix.Head]).add(P[ix.Head]), r: .13 };
    const cam = V(0, 0, this.vel); for (const n in K) { const alto = lim((K[n].p.y - .3) / 1.2, 0, 1), sp = V().copy(cam).addScaledVector(v, (testa ? 1.5 : 1.15) * alto); if (n === 'cima' && testa) sp.addScaledVector(v, 1.8); if (n[0] === 'k') sp.addScaledVector(V(0, 0, 1), .9); K[n].o = K[n].p.clone().addScaledVector(sp, -1 / 120); }
    K.sR.o.addScaledVector(v, -.004 * (Math.random() < .5 ? 1 : -.6)); const L = [], lega = (a, b, k = 1, min = 0) => L.push([K[a], K[b], min || K[a].p.distanceTo(K[b].p), k, !!min]);
    const T = ['bacino', 'petto', 'sL', 'sR', 'aL', 'aR']; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) lega(T[i], T[j], .9); for (const x of ['petto', 'sL', 'sR']) lega('collo', x); lega('cima', 'collo'); lega('cima', 'sL', .1); lega('cima', 'sR', .1); lega('cima', 'petto', .15);
    for (const l of ['L', 'R']) { lega('s' + l, 'g' + l); lega('g' + l, 'm' + l); lega('a' + l, 'k' + l); lega('k' + l, 'p' + l); lega('s' + l, 'm' + l, 1, .22); lega('a' + l, 'p' + l, 1, .36); lega('k' + l, 'petto', 1, .4); } lega('kL', 'kR', 1, .15); lega('pL', 'pR', 1, .14); lega('mL', 'bacino', 1, .2); lega('mR', 'bacino', 1, .2); lega('gL', 'petto', 1, .24); lega('gR', 'petto', 1, .24);
    const arm = { a: this.arma.position.clone(), b: V(0, 0, .25).applyQuaternion(this.arma.quaternion).add(this.arma.position), q: this.arma.quaternion.clone() }; arm.va = V(0, -.5, 0).addScaledVector(v, .5); arm.w = V((Math.random() - .5) * 4, (Math.random() - .5) * 3, -2);
    this.giu = { K, L, t: 0, arm, resto: 0, prima: null, tonfo: false }; this.eventi.push('cade');
  }
  crolla(dt) {
    const g = this.giu, { K, L } = g, { ix, P, R } = this; g.t += dt; g.resto = Math.min(.1, g.resto + dt); const h = 1 / 120, quieto = lim((g.t - 1.2) / 1.2, 0, 1);
    if (!g.dir) { const d = (a, b) => V().subVectors(K[b].p, K[a].p); g.dir = d; g.vecchi = {}; }
    const tronco = () => { const f = (a, b, c, e) => { const x = V().subVectors(K[a].p, K[b].p).normalize(), y = V().subVectors(K[c].p, K[e].p); y.addScaledVector(x, -y.dot(x)).normalize(); return Q().setFromRotationMatrix(ma.makeBasis(x, y, vf.crossVectors(x, y))); }; return [f('aL', 'aR', 'petto', 'bacino'), f('sL', 'sR', 'collo', 'bacino')]; };
    const ARTI = [['L UpperArm', 'sL', 'gL'], ['L Forearm', 'gL', 'mL'], ['R UpperArm', 'sR', 'gR'], ['R Forearm', 'gR', 'mR'], ['L Thigh', 'aL', 'kL'], ['L Calf', 'kL', 'pL'], ['R Thigh', 'aR', 'kR'], ['R Calf', 'kR', 'pR']];
    if (!g.prima) { const [a, b] = tronco(); g.bac = a.invert().multiply(R[0]); g.pet = b.invert().multiply(R[ix.Spine2]); g.prima = ARTI.map(([n, a, b]) => ({ d: g.dir(a, b).normalize(), q: R[ix[n]].clone() })); g.testa = { d: g.dir('collo', 'cima').normalize(), q: R[ix.Head].clone() }; }
    while (g.resto >= h) { g.resto -= h; for (const n in K) { const k = K[n], a = k.p.y < k.r + .012, at = a ? .9 - .25 * quieto : .998; va.subVectors(k.p, k.o).multiplyScalar(at); k.o.copy(k.p); k.p.add(va); k.p.y -= 9.8 * h * h * (g.t < .28 && (n[0] === 'k' || n[0] === 'a') ? .55 : 1); }
      // i ginocchi si piegano in avanti e i gomiti all'indietro
      const av = va.subVectors(K.aL.p, K.aR.p).cross(vb.subVectors(K.petto.p, K.bacino.p)).normalize(); for (const l of ['L', 'R']) { const m = vc.addVectors(K['a' + l].p, K['p' + l].p).multiplyScalar(.5), s = vd.subVectors(K['k' + l].p, m).dot(av); if (s < .02) { K['k' + l].p.addScaledVector(av, (.02 - s) * .3); K['p' + l].p.addScaledVector(av, -(.02 - s) * .15); } }
      for (let i = 0; i < 7; i++) { for (const [a, b, l, k, min] of L) { va.subVectors(b.p, a.p); const d = va.length() || 1e-4; if (min && d >= l) continue; va.multiplyScalar((d - l) / d * .5 * k); a.p.add(va); b.p.sub(va); } for (const n in K) { const k = K[n]; if (k.p.y < k.r) { if (!g.tonfo && (n === 'petto' || n === 'bacino') ) { g.tonfo = true; this.eventi.push('tonfo'); } k.p.y = k.r; } } } }
    const [qB, qP] = tronco(); qB.multiply(g.bac); qP.multiply(g.pet); this.L[0].copy(qB); P[0].copy(K.bacino.p); this.catena(); this.metti('Spine', Q().copy(qB).slerp(qP, .35)); this.metti('Spine1', Q().copy(qB).slerp(qP, .7)); this.metti('Spine2', qP); { const m = Math.min(P[ix['L UpperArm']].y, P[ix['R UpperArm']].y, P[ix['L Thigh']].y, P[ix['R Thigh']].y); if (m < .07) { P[0].y += .07 - m; this.catena(1); } }
    const segui = (o, d) => { o.q.premultiply(qa.setFromUnitVectors(o.d, d)).normalize(); o.d.copy(d); return o.q; }; const te = segui(g.testa, g.dir('collo', 'cima').normalize()); this.metti('Neck', Q().copy(qP).slerp(te, .5)); this.metti('Head', te); ARTI.forEach(([n, a, b], i) => this.metti(n, segui(g.prima[i], g.dir(a, b).normalize())));
    const molle = lim(g.t * 2, 0, 1); for (const l of ['L', 'R']) for (let f = 0; f < 5; f++) for (const j of ['', '1', '2']) { const L = this.L[ix[l + ' Finger' + f + j]]; L.slerp(qa.setFromAxisAngle(this.mano[l].a, (l === 'R' ? -1 : 1) * (f ? .35 : .1)), dolce(dt, 6)); } this.catena(6);
    for (const [n, f, alto] of [['L UpperArm', 'L Forearm', .05], ['L Forearm', 'L Hand', .04], ['R UpperArm', 'R Forearm', .05], ['R Forearm', 'R Hand', .04], ['L Thigh', 'L Calf', .06], ['R Thigh', 'R Calf', .06], ['L Foot', 'L Toe0', .035], ['R Foot', 'R Toe0', .035], ['L Hand', 'L Finger22', .02], ['R Hand', 'R Finger22', .02]]) { const a = P[ix[n]], b = P[ix[f]]; if (b.y < alto) { const l = a.distanceTo(b), d = V().subVectors(b, a), v = V(d.x, 0, d.z), y = lim(alto - a.y, -l, l); if (v.lengthSq() < 1e-4) v.set(0, 0, 1).applyQuaternion(qP).setY(0); v.normalize().multiplyScalar(Math.sqrt(Math.max(1e-6, l * l - y * y))).setY(y); this.gira(n, Q().setFromUnitVectors(d.normalize(), v.normalize())); } } // punte e dita restano sopra il pavimento
    this.occhi(dt);
    // l'arma cade per conto suo e si ferma di piatto
    const a = g.arm, A = this.arma; if (!a.ferma) { a.va.y -= 9.8 * dt; A.position.addScaledVector(a.va, dt); qa.setFromEuler(new THREE.Euler(a.w.x * dt, a.w.y * dt, a.w.z * dt)); A.quaternion.premultiply(qa); if (A.position.y < .07) { A.position.y = .07; if (a.va.y < -1) { this.eventi.push('ferro'); a.va.set(a.va.x * .4, -a.va.y * .22, a.va.z * .4); a.w.multiplyScalar(.4); a.tocca = true; } else { a.ferma = .001; a.q0 = A.quaternion.clone(); a.y0 = A.position.y; va.set(0, 0, 1).applyQuaternion(A.quaternion); a.q1 = Q().setFromEuler(new THREE.Euler(0, Math.atan2(va.x, va.z), Math.PI / 2, 'YXZ')); } } } else if (a.ferma < 1) { a.ferma = Math.min(1, a.ferma + dt * 5); A.quaternion.copy(a.q0).slerp(a.q1, a.ferma); A.position.y = a.y0 + (.02 - a.y0) * a.ferma; }
    this.scrivi();
  }
  // dove passa un raggio (nello spazio in cui sta il soldato): testa o corpo, con sfere e cilindri semplici
  tocca(o, d) {
    let best = null; const w = n => V().copy(this.P[this.ix[n]]).applyAxisAngle(SU, this.dir).add(this.pos), prova = (a, b, r, testa) => { const n = 7; for (let i = 0; i <= n; i++) { const c = V().lerpVectors(a, b, i / n), t = V().subVectors(c, o).dot(d); if (t < .1) continue; const p = V().copy(o).addScaledVector(d, t), q = p.distanceTo(c); if (q < r) { const e = t - Math.sqrt(r * r - q * q); if (!best || e < best.t) best = { t: e, testa, p: V().copy(o).addScaledVector(d, e) }; } } };
    const T = w('Head'); T.y += .1; prova(T, T.clone().add(V(0, .02, 0)), .145, true); prova(w('Pelvis'), w('Neck'), .2); for (const l of ['L', 'R']) { prova(w(l + ' UpperArm'), w(l + ' Forearm'), .08); prova(w(l + ' Forearm'), w(l + ' Hand'), .075); prova(w(l + ' Thigh'), w(l + ' Calf'), .11); prova(w(l + ' Calf'), w(l + ' Foot'), .09); } return best;
  }
  svanisce(k) { for (const m of this.mat) { m.transparent = true; m.opacity = k; } }
  butta() { this.g.removeFromParent(); for (const m of this.mat) m.dispose(); }
}
