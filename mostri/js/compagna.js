// La compagna: la pistola che parla. Ha un nome scelto da chi gioca, una faccia che cambia umore, una vocina di versetti e le sue battute in un fumetto.
import * as THREE from 'three';
import { modelli, mani } from './arma.js';
import { dati, salva } from './progressi.js';
import { suona } from './suoni.js';
import { su } from './eventi.js';
import { aggancia as tastierina } from './tastiera.js';
const $ = s => document.querySelector(s);
export const NOMI = ['Sputacchia', 'Bollicina', 'Pernacchia'], LUNGO = 12;
export const pulisci = t => String(t ?? '').replace(/[^\p{L}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, LUNGO).trim();
export const haNome = () => !!pulisci(dati.compagna), nome = () => pulisci(dati.compagna) || NOMI[0];
export const con = t => t.replaceAll('{n}', nome());

// --- la faccia: palpebre e bocca, sull'arma vera e sulla sua copia grande delle scene
// umori: su = quanto sono alzate le palpebre (-1.5 spalancate, 1.3 chiuse), storte = arrabbiata o triste, pup = pupille, trema
const UMORI = { calma: { su: -1, storte: 0, pup: 1, trema: 0 }, paura: { su: -1.6, storte: -.25, pup: .55, trema: 1 }, rabbia: { su: -.45, storte: .5, pup: .9, trema: .25 }, sonno: { su: 1.25, storte: 0, pup: 1, trema: 0 }, furba: { su: -.25, storte: .12, pup: 1.1, trema: 0 }, triste: { su: -.55, storte: -.5, pup: 1.15, trema: 0 }, festa: { su: -1.3, storte: 0, pup: 1.35, trema: 0 } };
const K = modelli.pistola.userData, matPelle = new THREE.MeshLambertMaterial({ color: 0x18a596 }), matBocca = new THREE.MeshBasicMaterial({ color: 0x4a1030 });
function vestiFaccia() { const c = K.corpo.geometry.attributes.color; matPelle.color.setRGB(c.getX(0), c.getY(0), c.getZ(0)); } // segue il colore scelto nell'armadio
function trucca(g, pup) {
  const f = { pup, palp: [], bocca: new THREE.Mesh(new THREE.SphereGeometry(.0125, 16, 10).scale(1.25, 1, .5), matBocca), su: -1, storte: 0, apre: 0, batte: 2, p: 1 };
  for (const v of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(K.or * 1.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), matPelle); m.position.set(v * K.od, K.oy, K.oz); m.rotation.order = 'ZXY'; m.userData.v = v; g.add(m); f.palp.push(m); }
  matPelle.side = THREE.DoubleSide; f.bocca.position.set(0, -.0175, .075); f.bocca.rotation.x = .35; g.add(f.bocca); return f;
}
const viva = trucca(modelli.pistola, K.pup); vestiFaccia(); su('inizio', () => setTimeout(vestiFaccia, 0));
let umore = 'calma', voce = 0; // voce: quanto e' aperta la bocca, da 0 a 1
function anima(f, dt, t, grande) {
  const U = UMORI[umore] || UMORI.calma, k = Math.min(1, dt * 11); if ((f.batte -= dt) < -.13) f.batte = 1.6 + Math.random() * 3; const su_ = f.batte < 0 ? 1.25 : U.su;
  f.su += (su_ - f.su) * Math.min(1, dt * 26); f.storte += (U.storte - f.storte) * k; f.apre += (voce - f.apre) * Math.min(1, dt * 24); f.p += (U.pup - f.p) * k;
  for (const m of f.palp) m.rotation.set(f.su, 0, -f.storte * m.userData.v); for (const m of f.pup.children) m.scale.set(f.p * (f.kp || 1), f.p * (f.kp || 1), f.kp || 1); const b = f.k || 1; f.bocca.scale.set((1 - f.apre * .25) * b, (.16 + f.apre * .95) * b, b);
  if (grande) { const tr = U.trema; f.pup.position.set(Math.sin(t * .9) * .0025 + Math.sin(t * 41) * .0006 * tr, Math.sin(t * .63) * .0012, 0); }
}

// --- parlare: le lettere escono una alla volta e ogni tanto un versetto
let dette = null; // { dove, testo, n, t, dopo }
function scrivi(dove, testo, um) { umore = um || 'calma'; dette = { dove, testo, n: 0, t: 0, v: 0, lungo: testo.length }; dove.textContent = ''; }
function finisci() { if (!dette) return; dette.dove.textContent = dette.testo; dette = null; voce = 0; }
function batti(dt, pos = null) {
  if (!dette) { voce = 0; return; } dette.t += dt * 42; const n = Math.min(dette.lungo, Math.floor(dette.t)); voce *= Math.exp(-dt * 13); if (n !== dette.n) { dette.n = n; dette.dove.textContent = dette.testo.slice(0, n); if (n >= dette.v && /\p{L}/u.test(dette.testo[n - 1])) { dette.v = n + 3; voce = .5 + Math.random() * .5; suona('parla', pos, umore); } } if (n >= dette.lungo) { dette = null; }
}
// il fumetto durante la partita: non ferma niente. Le battute si mettono in fila; urgente = passa davanti
const box = $('#fumetto'), FILA = []; let resta = 0, lontana = null;
export function di(testo, um = 'calma', { urgente = false, fra = 0 } = {}) { const q = { testo: con(testo), um, fra }; if (urgente) { FILA.length = 0; resta = 0; FILA.push(q); } else if (FILA.length < 3) FILA.push(q); }
export const staParlando = () => resta > 0 || FILA.length > 0;
export function zitta() { FILA.length = 0; resta = 0; box.classList.remove('si'); if (dette && box.contains(dette.dove)) { dette = null; voce = 0; } umore = 'calma'; }
export const grida = f => { lontana = f; box.classList.toggle('lontana', !!f); }; // f() = da dove arriva la voce quando non e' in mano
su('menu', () => { grida(null); zitta(); }); su('fine', zitta);
export function passo(dt) { // in partita
  if (resta > 0 && !dette && (resta -= dt) <= 0) { box.classList.remove('si'); umore = 'calma'; }
  if (resta <= 0 && FILA.length && (FILA[0].fra -= dt) <= 0) { const q = FILA.shift(); box.firstElementChild.textContent = nome(); box.classList.add('si'); scrivi(box.lastElementChild, q.testo, q.um); resta = 1.3 + q.testo.length * .022; }
  if (dette && box.contains(dette.dove)) batti(dt, lontana?.()); anima(viva, dt, 0, false);
}

// --- le scene: lei in grande in mezzo allo schermo e le battute sotto. Si va avanti toccando
const scena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .05, 10), perno = new THREE.Group(); scena.add(perno, new THREE.HemisphereLight(0xffffff, 0x50406a, 2.3)); { const l = new THREE.DirectionalLight(0xfff1da, 2.4); l.position.set(-1, 2, 3); const c = new THREE.DirectionalLight(0x9dff5a, 1.4); c.position.set(2, .5, -2); scena.add(l, c); }
const velo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, uniforms: { k: { value: .8 }, asp: { value: 1 }, c: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform float k,asp; uniform vec2 c; varying vec2 u; void main(){ vec2 d=(u-c)*vec2(asp,1.); float q=exp(-dot(d,d)*3.2); gl_FragColor=vec4(mix(vec3(.012,.03,.028),vec3(.09,.2,.13),q),k); }' })); velo.frustumCulled = false; velo.renderOrder = -9; scena.add(velo);
const OCCHIO = new THREE.SphereGeometry(.0225, 24, 18), matOcchio = new THREE.MeshPhongMaterial({ color: 0xfffdf2, shininess: 90, specular: 0x777777 }); let gran = null, faccia = null, tempo = 0, salto = 0, pop = 0, seg = 0; const posto = { x: 0, y: 0, k: 1 };
function copia() { // la stessa arma, con il cappello e il colore di adesso
  if (gran) perno.remove(gran); vestiFaccia(); const g = modelli.pistola, u = g.userData; g.userData = {}; const c = g.clone(true); g.userData = u; const di_ = o => c.children[g.children.indexOf(o)];
  c.visible = true; c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); const v = di_(u.vetro); v.position.set(0, u.vy, 0); v.rotation.set(0, 0, 0); v.material = v.material.clone(); v.material.uniforms.livello.value = .8; v.material.uniforms.luce.value = new THREE.Color(1, 1, 1);
  // da vicino gli occhi sono piu' grandi e stanno davanti al serbatoio
  const pup = di_(u.pup), palp = viva.palp.map(di_), bocca = di_(viva.bocca), od = .0235, oy = .1, oz = .066; palp.forEach((m, i) => { const v = i ? 1 : -1, o = new THREE.Mesh(OCCHIO, matOcchio); o.position.set(v * od, oy, oz); c.add(o); m.position.copy(o.position); m.scale.setScalar(.0225 / K.or); const q = pup.children[i]; q.position.set(v * od, oy, oz + .0185); });
  bocca.position.set(0, -.019, .0765); faccia = { ...viva, pup, palp, bocca, k: 1.5, kp: 1.55 }; c.position.y = -.045; gran = c; perno.add(c);
}
// solo la sagoma, per farla portare via dal ladro
export function sagoma() { copia(); const g = gran; perno.remove(g); gran = null; return g; }
const aperta = () => $('#scena').classList.contains('si') ? '#volto' : $('#battesimo').classList.contains('si') ? '#voltoNome' : '';
export function passoScena(dt, w, h) { // vero se c'e' da disegnare
  const q = aperta(); if (!q) { seg = 0; return false; } if (!gran) copia(); if (cam.aspect !== w / h) { cam.aspect = w / h; cam.updateProjectionMatrix(); seg = 0; }
  if ((seg -= dt) <= 0) { seg = .25; const r = $(q).getBoundingClientRect(), D = 1, alto = 2 * D * Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 0, D); posto.x = ((r.left + r.width / 2) / w - .5) * alto * w / h; posto.y = (.5 - (r.top + r.height / 2) / h) * alto; posto.k = Math.min(r.width / w * alto * w / h / .225, r.height / h * alto / .2); velo.material.uniforms.c.value.set((r.left + r.width / 2) / w * 2 - 1, 1 - (r.top + r.height / 2) / h * 2); velo.material.uniforms.asp.value = w / h; }
  tempo += dt; batti(dt); anima(faccia, dt, tempo, true); const U = UMORI[umore], dorme = umore === 'sonno' ? 1 : 0; pop = Math.min(1, pop + dt * 2.6); salto = Math.max(0, salto - dt * 3); const e = 1 - Math.pow(1 - pop, 3) * Math.cos(pop * 9), sq = 1 + voce * .05 + Math.sin(salto * 9) * salto * .12;
  perno.position.set(posto.x + Math.sin(tempo * 47) * .0016 * U.trema, posto.y + Math.sin(tempo * (dorme ? 1.2 : 2)) * .004 + Math.abs(Math.sin(salto * 6)) * .02 * salto, 0); perno.scale.set(posto.k * e * (2 - sq), posto.k * e * sq, posto.k * e); perno.rotation.set(.1 + dorme * .18, -.42 + Math.sin(tempo * .7) * .14, Math.sin(tempo * 1.1) * .03 + dorme * .16 + (umore === 'rabbia' ? Math.sin(tempo * 30) * .012 : 0)); return true;
}
export const disegna = R => R.render(scena, cam);
// righe = [[umore, testo, chi?]]; chi 'biglietto' o 'strega' = non parla lei. fine() si chiama dentro il tocco, cosi' i permessi del telefono funzionano
let corrente = null;
export function recita(righe, { titolo = '', ultimo = 'Avanti', scheda, fine }) { corrente = { righe, i: -1, ultimo, fine }; gran && perno.remove(gran); gran = null; pop = 0; $('#scenaTitolo').textContent = titolo; $('#salta').hidden = righe.length < 2; scheda('scena'); prossima(); }
function prossima() {
  const c = corrente; if (!c) return; if (dette) { finisci(); return; } if (++c.i >= c.righe.length) { chiudi(); return; }
  const [um, testo, chi = 'lei'] = c.righe[c.i], p = $('#parole'); p.dataset.chi = chi; p.firstElementChild.textContent = chi === 'biglietto' ? 'Un biglietto' : chi === 'strega' ? 'Una voce nei muri' : nome(); $('#poi').textContent = c.i === c.righe.length - 1 ? c.ultimo : 'Avanti'; salto = 1; const qui = p.children[1];
  if (chi === 'lei') scrivi(qui, con(testo), um); else { umore = um; dette = null; voce = 0; qui.textContent = con(testo); suona(chi === 'strega' ? 'risatina' : 'fruscio', null, .62); }
}
function chiudi() { const c = corrente; corrente = null; finisci(); umore = 'calma'; c?.fine(); }
$('#scena').addEventListener('click', e => { if (e.target.id === 'salta') { suona('tasto'); chiudi(); } else prossima(); });

// --- il nome: tre gia' pronti, oppure quello che si vuole
export function battezza({ scheda, fine }) {
  gran && perno.remove(gran); gran = null; pop = 0; umore = 'festa'; const campo = $('#ilNome'), dai = n => { dati.compagna = n; salva(); umore = 'calma'; finisci(); fine(); }; campo.value = haNome() && !NOMI.includes(nome()) ? nome() : ''; $('#nomi').replaceChildren(...NOMI.map(n => { const b = document.createElement('button'); b.className = 'due'; b.textContent = n; b.ariaPressed = haNome() && nome() === n; b.onclick = () => { suona('beccato'); dai(n); }; return b; }));
  const ok = $('#okNome'), vede = () => { ok.disabled = !pulisci(campo.value); }; campo.oninput = vede; vede(); ok.onclick = () => { const n = pulisci(campo.value); if (n) { suona('beccato'); dai(n); } }; campo.onkeydown = e => { if (e.key === 'Enter') ok.click(); }; $('#chiedeNome').textContent = ''; scheda('battesimo'); scrivi($('#chiedeNome'), 'Ehi! Parlo! Ma… come mi chiamo?', 'festa');
}
tastierina($('#ilNome'), { titolo: 'Scrivi il suo nome', tasti: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÈÉÌÒÙ', lungo: LUNGO, piccole: true, fatto: 'Fatto', ok: () => { if (pulisci($('#ilNome').value)) $('#okNome').click(); } });
export function scalda(R) { copia(); R.render(scena, cam); perno.remove(gran); gran = null; R.compile(mani, cam); }
