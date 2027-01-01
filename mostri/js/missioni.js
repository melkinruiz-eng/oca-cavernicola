// Le missioni: tre fasi ciascuna, un obiettivo sempre scritto sullo schermo e un finale vero.
// main.js fa nascere i mostri dalla coda P.coda; qui si decide che cosa ci entra, quando la fase e' finita e che cos'altro si puo' colpire.
import { vibra } from './vibra.js';
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/three/examples/jsm/utils/BufferGeometryUtils.js';
import * as W from './mondo.js';
import * as M from './mostri.js';
import * as Pi from './pianta.js';
import { annuncia, su, tempo } from './eventi.js';
import { suona } from './suoni.js';
import { dati } from './progressi.js';
import { U } from './scena.js';
import { varchi as tutti, fissa, chiudiSuoi } from './varchi.js';
const caso = a => a[Math.floor(Math.random() * a.length)], minuti = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const v1 = new THREE.Vector3(), casa = new THREE.Vector3(); let C = null; // C = quello che serve da main.js
export const bersagli = [], segnali = []; // bersagli: { pos, r, botta(danno) } · segnali: { pos, colore } da mostrare su radar e frecce
export const prepara = c => { C = c; };
const togli = (l, x) => { const i = l.indexOf(x); if (i >= 0) l.splice(i, 1); };
const sguardo = () => { C.camera.getWorldDirection(v1); return Math.atan2(v1.x, -v1.z); };
// fine fase: chi e' rimasto sparisce, e quando non c'e' piu' nessuno main.js passa avanti da solo
function chiudiFase(P) { P.chiusa = true; P.coda.length = 0; for (const a of P.arrivi) a.v.occupato = false; P.arrivi.length = 0; for (const m of [...M.vivi]) { if (m.stato === 'svanito') M.via(m); else if (m.stato !== 'muore') { m.atto = 3; M.colpisci(m, 1e9, v1.set(0, 0, 0), .1); } } for (const p of [...M.palle]) M.toglipalla(p); }

// --- Chiudi i varchi
const porte = []; // aperte adesso: { v, pos, r, vita, max, mia, madre }
let attese = [], fatti = 0, inTutto = 0;
const RAGGIO = 1.22, ROSSO = new THREE.Color(0xff4a2e), VERDE = new THREE.Color(0xb6f000), BIANCO = new THREE.Color(0xffffff);
function apri(P, o) {
  const occupato = v => porte.some(p => p.v === v), libere = C.varchi().filter(v => !occupato(v) && Math.hypot(v.pos.x, v.pos.z) > 1.2 && Math.hypot(v.pos.x, v.pos.z) < 7); let v = !o.madre && libere.length && !P.mis.tombe ? caso(libere) : null, mia = false;
  if (!v) { let a = 0, tenta = 0; const y = sguardo(); do { a = !fatti && !porte.length && P.fase === 1 ? y : o.madre ? y + (Math.random() - .5) : y + (Math.random() < .5 ? -1 : 1) * (.7 + Math.random() * 1.7); } while (++tenta < 12 && porte.some(p => Math.cos(Math.atan2(p.pos.x, -p.pos.z) - a) > .55));
    const T_ = P.mis.tombe, d = W.varcoACaso(a, T_ ? 'tomba' : o.madre || (!fatti && P.fase === 1) ? 'muro' : caso(['muro', 'muro', 'pavimento', 'soffitto'])), r = Math.hypot(d.pos.x, d.pos.z), k = d.casa ? 1 : Math.min(1, 3.5 / r) * (o.madre ? .95 : 1); d.pos.x *= k; d.pos.z *= k; const g = T_ ? o.madre ? 1.5 : 1 : o.madre ? 2 : RAGGIO; d.rx *= g; d.ry *= g; if (o.madre && !T_) d.pos.y = -.15;
    v = W.nuovoVarco(d); if (T_) v.m.scale.z = g; v.vita = 1e9; v.fisso = true; mia = true; }
  v.eta = 0; v.pronto = 0; v.m.visible = true; const p = { v, mia, madre: o.madre, pos: v.pos, r: (v.rx + v.ry) / 2 * .86, vita: o.vita, max: o.vita, scossa: 0, sx: v.rx, sy: v.ry, sz: v.m.scale.z, prima: v.pz.uB.tinta.value.clone(), colore: '#ffffff' };
  if (v.tipo === 'tomba') { p.pos = new THREE.Vector3(); p.r = .72 * p.sz; alLapide(p); } // si mira alla lapide, non al buco per terra
  p.botta = da => { C.P().bucato = true; colpisciPorta(p, da); }; porte.push(p); bersagli.push(p); segnali.push(p); suona('varco', C.orecchio(v.pos)); annuncia('varco', { v }); if (o.madre) C.avviso(...P.mis.detti.madre, 2.6);
}
const alLapide = p => { v1.set(0, .45, .3 * p.sz).applyQuaternion(p.v.m.quaternion); p.pos.copy(p.v.pos).add(v1); };
function chiudiPorta(p) { togli(porte, p); togli(bersagli, p); togli(segnali, p); { const P = C.P(); if (P?.arrivi) P.arrivi = P.arrivi.filter(a => a.v !== p.v); p.v.occupato = false; } if (!p.v.m.parent) return; p.v.pz?.uB.tinta.value.copy(p.prima); p.v.m.scale.set(p.sx, p.sy, 1); if (p.mia) W.togliVarco(p.v); else p.v.m.visible = false; }
const tinta = (p, q, luce) => { const u = p.v.pz?.uB.tinta; if (u) u.value.copy(ROSSO).lerp(VERDE, q).lerp(BIANCO, luce * .8); };
function colpisciPorta(p, da) {
  if (p.vita <= 0) return; p.vita -= da; p.scossa = 1; W.schizza(p.pos, 0xb6f000, 4, 1.6, .025); const P = C.P(); if (p.vita > 0) return;
  W.schizza(p.pos, 0xb6f000, p.madre ? 90 : 36, p.madre ? 4 : 2.8, .05); suona('sigillo'); vibra([30, 30, 60]); C.punti(p.madre ? 1500 : 300); chiudiPorta(p); fatti++; annuncia('varco-chiuso', { P, v: p.v, madre: !!p.madre });
  const resta = inTutto - fatti; if (resta) C.avviso(P.mis.detti.chiuso, resta === 1 ? P.mis.detti.uno : `Ne mancano ${resta}`, 1.4); else chiudiFase(P);
}

// ogni mostro sconfitto indebolisce il varco da cui e' uscito: anche chi si difende soltanto va avanti
su('morto', ({ m }) => { const p = porte.find(q => q.v === m.varco); if (p) colpisciPorta(p, 2); });

// --- Proteggi il tesoro
const O = 0xffc62e, LEGNO = 0x8a4f26, SCURO = 0x5c3216; let tesoro = null;
function forziere() {
  const pezzo = (g, c, x, y, z, rx = 0, rz = 0) => { g.rotateX(rx).rotateZ(rz).translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), g = new THREE.Group();
  const cassa = new THREE.Mesh(mergeGeometries([pezzo(B(.62, .3, .4), LEGNO, 0, .15, 0), pezzo(B(.64, .05, .42), O, 0, .29, 0), pezzo(B(.64, .05, .42), O, 0, .03, 0), pezzo(B(.06, .31, .43), O, -.2, .15, 0), pezzo(B(.06, .31, .43), O, .2, .15, 0), pezzo(B(.12, .13, .03), 0xfff0b0, 0, .22, .22), pezzo(B(.03, .06, .035), 0x2a1708, 0, .21, .225),
    pezzo(new THREE.CylinderGeometry(.2, .2, .62, 14, 1, false, 0, Math.PI), SCURO, 0, .42, -.3, -.5, Math.PI / 2), pezzo(new THREE.CylinderGeometry(.212, .212, .06, 14, 1, false, 0, Math.PI), O, -.2, .42, -.3, -.5, Math.PI / 2), pezzo(new THREE.CylinderGeometry(.212, .212, .06, 14, 1, false, 0, Math.PI), O, .2, .42, -.3, -.5, Math.PI / 2)]), mat);
  const mucchio = []; for (let i = 0; i < 22; i++) { const a = i * 2.4, r = .024 * i ** .5 * 2; mucchio.push(pezzo(new THREE.CylinderGeometry(.055, .055, .016, 10), i % 4 ? O : 0xffe07a, Math.cos(a) * r * 1.1, .12 - r * .3 + (i % 3) * .012, Math.sin(a) * r * .65, (i * 7 % 5 - 2) * .16, (i * 3 % 5 - 2) * .14)); } mucchio.push(pezzo(new THREE.OctahedronGeometry(.05, 0).toNonIndexed(), 0xff5b8a, .08, .15, .06)); mucchio[22].setIndex([...Array(mucchio[22].attributes.position.count).keys()]);
  const oro = new THREE.Mesh(mergeGeometries(mucchio), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6b4300 })); oro.position.y = .27;
  const cerchio = new THREE.Mesh(new THREE.RingGeometry(.46, .52, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: O, transparent: true, opacity: .8, depthWrite: false })); cerchio.position.y = .012; const ombra = W.nuovaOmbra(); ombra.position.set(0, .006, 0); ombra.scale.set(1.15, .85, 1); g.add(ombra, cerchio, cassa, oro); g.scale.setScalar(.95);
  return { m: g, cassa, oro, cerchio, pos: new THREE.Vector3(), t: new THREE.Vector3(), nor: new THREE.Vector3(0, 1, 0), foto: null, persi: 0, vita: 100, max: 100, scossa: 0, avvisoT: 0, colore: '#ffc62e' };
}
export const ilTesoro = () => tesoro?.posato ? tesoro : null;
// segue lo sguardo finche' non viene posato
export function mostraTesoro(si) { if (!si) { if (tesoro && !tesoro.posato) W.scena.remove(tesoro.m); return; } tesoro ||= forziere(); if (!tesoro.m.parent) W.scena.add(tesoro.m); tesoro.posato = false; tesoro.corr = null; tesoro.foto = null; tesoro.m.visible = true; }
export function guidaTesoro() { if (!tesoro || tesoro.posato || !tesoro.m.parent) return; C.camera.getWorldDirection(v1); const h = Math.hypot(v1.x, v1.z) || .001, r = Pi.appoggio(v1.x, v1.z, Math.max(1.3, Math.min(3, v1.y < -.05 ? W.PAV / v1.y * h : 3))); tesoro.pos.set(v1.x / h * r, W.PAV, v1.z / h * r); tesoro.t.copy(tesoro.pos); tesoro.m.position.copy(tesoro.pos); tesoro.m.rotation.y = Math.atan2(-v1.x, -v1.z); }
export function posaTesoro() { guidaTesoro(); tesoro.posato = true; W.schizza(tesoro.pos, O, 24, 2, .03); suona('monete'); return tesoro; }
const versoTesoro = m => tesoro.posato && !m.oro && m.ladro && m.stato === 'va';
function ladri(dt) { // la pausa tiene fermi i mostri nel loro modulo; il cammino verso il forziere lo fa questo
  for (const m of M.vivi) { if (m.eta < .1 && m.visto !== m.varco) { m.visto = m.varco; m.ladro = m.T.capo || Math.random() < .75; m.morsoT = .5; if (m.T.capo) m.vita = m.max = 26; /* qui ha fretta: meno duro che nelle ondate */ } if (!versoTesoro(m)) continue; m.pausa = .5; if (m.dopo > 0) continue;
    const p = m.pos; v1.subVectors(tesoro.pos, p).setY(0); const d = v1.length(), arrivo = .42 + m.r * .7; if (d > arrivo) { v1.multiplyScalar(1 / d); if (m.T.vol == null) Pi.strada(p, v1, tesoro.pos.x, tesoro.pos.z); const z = Math.sin(m.eta * 1.9 + m.fase) * Math.min(.7, m.T.zigzag || .25) * Math.min(1, d - arrivo); p.x += (v1.x * m.T.vel - v1.z * z) * dt; p.z += (v1.z * m.T.vel + v1.x * z) * dt; }
    else if ((m.morsoT -= dt) <= 0) { m.morsoT = 1.25; M.anima(m, 'Bite_Front', true, 1.3); rosicchia(Math.min(4, m.T.danno * .22)); }
    if (m.T.vol != null) p.y += (W.PAV + .45 + m.T.alt * .4 - p.y) * Math.min(1, dt * 5) * Math.max(0, 1 - d / 2.2); }
}
function rosicchia(n) { const P = C.P(); if (P.chiusa || C.stato() !== 'gioco') return; tesoro.vita = Math.max(0, tesoro.vita - n); tesoro.scossa = 1; v1.copy(tesoro.pos).y += .4; W.schizza(v1, O, 6, 2.2, .022); suona('monete', C.orecchio(tesoro.pos)); if (tesoro.avvisoT <= 0) { tesoro.avvisoT = 7; C.avviso('Ti mangiano il tesoro!', '', 1.3); } annuncia('tesoro', { vita: tesoro.vita, P }); if (tesoro.vita <= 0) { P.perche = 'Il forziere è vuoto. Uno di loro ha fatto pure il ruttino.'; C.perso(); } }

// --- Resisti al buio
let lampada = null, prossima = 0, torciaVista = -1; const velo = document.querySelector('#buio');
const torcia = q => { const k = Math.round((.5 + .5 * q) * 25) / 25; if (k !== torciaVista) { torciaVista = k; U.tor.value = k; } };
const LAMP = new THREE.Group(); { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.TLUCE, color: 0xffd84a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.scale.setScalar(.75); LAMP.add(l, new THREE.Mesh(mergeGeometries([new THREE.SphereGeometry(.1, 16, 12), new THREE.CylinderGeometry(.05, .045, .1, 10).translate(0, -.12, 0)]), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }))); LAMP.visible = false; W.scena.add(LAMP); }
function accendiLampada(P) { const a = sguardo() + (Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * 1.4); const l = Pi.limite(Math.sin(a), -Math.cos(a), 2.3); LAMP.position.set(Math.sin(a) * l, -.15 + Math.random() * .5, -Math.cos(a) * l); LAMP.visible = true; lampada = { pos: LAMP.position, y: LAMP.position.y, r: .24, vita: 13, colore: '#ffd84a', eta: 0, botta: () => { W.schizza(LAMP.position, 0xffd84a, 20, 2.4, .03); spegniLampada(); P.torcia = 1; P.lampade = (P.lampade || 0) + 1; C.punti(150); suona('lampadina'); } }; bersagli.push(lampada); segnali.push(lampada); if (!P.dettoLampada) { P.dettoLampada = true; C.avviso('Spara alla lampadina!', 'Ricarica la torcia', 2.4); } }
function spegniLampada() { if (!lampada) return; togli(bersagli, lampada); togli(segnali, lampada); lampada = null; LAMP.visible = false; prossima = 9; }

// --- le tre missioni. ritmo = secondi tra un mostro e l'altro, liv = ondata equivalente
const DURATE = [50, 60, 70];
const M3 = {
  varchi: { nome: 'Chiudi i varchi', breve: 'I mostri escono da buchi nei muri. Spara ai buchi finché si chiudono.', liv: [1, 2, 3], ritmo: [4, 4.2, 3.2], stelle: ['Chiudi tutti i varchi', 'Finisci con tre quarti di vita', 'Finisci in meno di 2 minuti'],
    sacchi: [['greendemon', 'greendemon', 'ghost'], ['greendemon', 'greendemon', 'ghost', 'bat', 'crab'], ['ghost', 'bat', 'bat', 'crab', 'skull', 'alien', 'demon']], titoli: [['Chiudi il varco!', 'Spara al buco verde e ai mostri che ne escono'], ['Si riaprono!', 'Tre varchi da chiudere'], ['Ultimo assalto', 'Tre varchi, poi il varco madre']],
    fase(P, f) { for (const v of C.varchi()) v.m.visible = false; attese = [[16, 16], [22, 22, 22], [30, 30, 30, 80]][f].map((vita, i) => ({ vita, madre: f === 2 && i === 3 })); fatti = 0; inTutto = attese.length; P.coda = ['greendemon', 'greendemon']; },
    passo(P, dt) { const max = this.insieme[P.fase - 1]; if (!P.bucato && P.gioco > 7) { P.bucato = true; C.avviso(...this.detti.invito, 2.6); } if (!P.chiusa && attese.length && porte.length < max && !(attese[0].madre && porte.length)) apri(P, attese.shift()); if (!P.chiusa && P.coda.length < 4) P.coda.push(caso(this.sacchi[P.fase - 1]));
      for (const p of porte) { p.v.pronto = Math.max(0, (p.v.pronto || 0) - dt); p.scossa = Math.max(0, p.scossa - dt * 5); const q = p.vita / p.max, k = (.62 + .38 * q) * (1 + p.scossa * .07); p.v.m.scale.set(p.sx * k, p.sy * k, p.sz * (p.v.tipo === 'tomba' ? .7 + .3 * q : 1)); if (p.v.tipo === 'tomba') { alLapide(p); if (p.scossa > .9) p.v.urto = 1; } tinta(p, q, p.scossa); } },
    insieme: [1, 2, 2], detti: { madre: ['Il varco madre!', 'Chiudi questo e hai vinto'], chiuso: 'Varco chiuso!', uno: 'Ne manca uno', invito: ['Spara anche al buco!', 'A forza di colpi si chiude'] },
    ritmoOra: () => porte.some(p => p.madre) ? 2.1 : 0,
    dove() { let b = null; for (const p of porte) if (!b || (p.v.pronto || 0) + Math.random() * .3 < (b.v.pronto || 0)) b = p; return b?.v; },
    testo(P) { const p = porte[0]; return [porte.some(x => x.madre) ? 'Chiudi il varco madre' : `Chiudi i varchi: ${fatti} di ${inTutto}`, (fatti + (p ? 1 - Math.max(0, p.vita) / p.max : 0)) / inTutto]; },
    quanteStelle: P => 1 + (P.vita >= P.max * .75) + (P.gioco < 120), mancava: () => inTutto - fatti === 1 ? 'Mancava un solo varco!' : `Mancavano ${inTutto - fatti} varchi.`, vittoria: 'Casa sigillata!', consiglio: 'Prima il mostro più vicino, poi il varco: chi ti salta addosso ti fa perdere la serie.' },
  tesoro: { nome: 'Proteggi il tesoro', breve: 'Metti il forziere sul pavimento e tieni lontani i ladri.', liv: [2, 3, 4], ritmo: [4.6, 4, 3.2], stelle: ['Salva il forziere', 'Salvane almeno metà', 'Salvane almeno il 95%'],
    sacchi: [['greendemon', 'greendemon', 'ghost', 'crab'], ['greendemon', 'crab', 'crab', 'skull', 'alien'], ['crab', 'skull', 'alien', 'ghost', 'cthulhu', 'greendemon', 'greendemon']], titoli: [['Arrivano i ladri!', 'Fermali prima che tocchino il forziere'], ['Hanno chiamato i cugini', 'Tieni d\'occhio la freccia d\'oro'], ['Il capo ha fame', 'Resisti: arriva il Ciclope']],
    fase(P, f) { P.coda = Array.from({ length: [8, 12, 15][f] }, () => caso(this.sacchi[f])); if (f === 0) { P.coda[0] = 'greendemon'; tesoro.vita = tesoro.max; } else tesoro.vita = Math.min(tesoro.max, tesoro.vita + 15); if (f === 2) P.coda.splice(8, 0, 'cyclops'); P.tot = P.coda.length; },
    passo(P, dt) { ladri(dt * tempo.scala); tesoro.avvisoT -= dt; tesoro.scossa = Math.max(0, tesoro.scossa - dt * 3); const s = tesoro.scossa, q = tesoro.vita / tesoro.max; tesoro.cassa.rotation.z = Math.sin(P.gioco * 45) * .06 * s; tesoro.oro.scale.set(.4 + .6 * q, .05 + .95 * q, .4 + .6 * q); tesoro.cerchio.material.color.setHex(q < .35 ? 0xff4a2e : O); tesoro.cerchio.scale.setScalar(1 + .05 * Math.sin(P.gioco * 4)); if (!segnali.includes(tesoro)) segnali.push(tesoro); },
    dopo() { for (const m of M.vivi) if (versoTesoro(m)) m.g.rotation.y = Math.atan2(tesoro.pos.x - m.pos.x, tesoro.pos.z - m.pos.z); },
    dove(T) { const sotto = !T.capo && Math.random() < .25 && Pi.daMobile(Math.random() * 6.28, M.vivi.map(m => m.varco)); if (sotto) return sotto; const L = C.varchi().filter(v => !v.pronto && Math.hypot(v.pos.x, v.pos.z) > 1.2 && Math.hypot(v.pos.x, v.pos.z) < 7 && v.pos.distanceTo(tesoro.pos) > 1.4); if (L.length && !T.capo && Math.random() < .7) return caso(L); let d; for (let i = 0; i < 10; i++) { d = W.varcoACaso(Math.random() * 6.28, T.capo ? 'pavimento' : caso(['muro', 'muro', 'pavimento', 'soffitto'])); if (Math.hypot(d.pos.x - tesoro.pos.x, d.pos.z - tesoro.pos.z) > 2.1) break; } return d; },
    testo: P => [`Tesoro al ${Math.ceil(tesoro.vita)}%, ladri: ${P.coda.length + M.vivi.filter(m => m.stato !== 'muore' && !m.T.piccolo).length}`, tesoro.vita / tesoro.max],
    quanteStelle: () => 1 + (tesoro.vita >= 50) + (tesoro.vita >= 95), mancava: P => { const n = P.coda.length + M.vivi.length; return P.fase < 3 ? `Eri alla fase ${P.fase} di 3.` : n > 1 ? `Restavano ${n < 7 ? 'solo ' : ''}${n} ladri${n < 7 ? '!' : '.'}` : 'Ne restava uno solo!'; }, vittoria: 'Tesoro salvo!', persa: 'Tesoro rubato!', consiglio: 'Mettiti tra il forziere e la porta: i ladri li vedi arrivare tutti.' },
  buio: { nome: 'Resisti al buio', breve: 'Qualcuno ha spento la luce. Resisti tre minuti con una torcia che si scarica.', liv: [2, 4, 5], ritmo: [4.4, 3.2, 2.6], stelle: ['Resisti fino all\'alba', 'Finisci con metà vita', 'Prendi 8 lampadine'],
    sacchi: [['ghost', 'ghost', 'bat', 'greendemon'], ['ghost', 'bat', 'skull', 'crab', 'zombi'], ['skull', 'cthulhu', 'demon', 'crab', 'ghost', 'zombi']], titoli: [['Salta la corrente', 'Le lampadine ricaricano la torcia'], ['Ancora buio', 'Il radar vede quello che tu non vedi'], ['Manca poco all\'alba', 'Settanta secondi, poi torna la luce']],
    fase(P, f) { P.secondi = DURATE[f]; P.torcia = 1; torcia(1); prossima = f ? 5 : 9; P.coda = [caso(this.sacchi[f]), caso(this.sacchi[f])]; P.buio = true; suona('buio'); velo.style.opacity = 1; },
    passo(P, dt) { if (P.chiusa) return; P.secondi -= dt; P.torcia = Math.max(0, P.torcia - dt / 34); torcia(P.torcia); if (P.coda.length < 4) P.coda.push(caso(this.sacchi[P.fase - 1])); if (P.fase === 3 && P.secondi < 15 && !P.furia) { P.furia = true; C.avviso('Arrivano tutti!', 'Quindici secondi', 1.8); }
      if (lampada) { lampada.eta += dt; lampada.pos.y = lampada.y + Math.sin(lampada.eta * 2.2) * .07; if ((lampada.vita -= dt) <= 0) spegniLampada(); } else if ((prossima -= dt) <= 0) accendiLampada(P);
      if (P.secondi <= 0) { P.secondi = 0; spegniLampada(); P.buio = false; velo.style.opacity = 0; torcia(1); chiudiFase(P); if (P.fase === 3) C.avviso('È l\'alba!', 'La luce li fa sciogliere', 2); } },
    ritmoOra: P => P.furia ? 1.2 : 0, testo: P => [`La luce torna tra ${minuti(Math.ceil(P.secondi))}`, 1 - P.secondi / DURATE[P.fase - 1]], secondo: P => [`Torcia ${Math.round(P.torcia * 100)}%`, P.torcia],
    quanteStelle: P => 1 + (P.vita >= P.max / 2) + ((P.lampade || 0) >= 8), mancava: P => { const s = Math.ceil(P.secondi + DURATE.slice(P.fase).reduce((a, b) => a + b, 0)); return s < 60 ? `Mancavano solo ${s} secondi all'alba!` : `L'alba era tra ${minuti(s)}.`; }, vittoria: 'Buongiorno!', consiglio: 'Con le cuffie li senti arrivare: girati verso il rumore.' },
};
// le stesse regole dei varchi, ma con le tombe: spuntano dal pavimento e da li' escono gli zombie
M3.zombi = { ...M3.varchi, tombe: true, nome: 'Zombie in salotto', breve: 'Dal pavimento spuntano le tombe e gli zombie escono da sottoterra. Spara alle lapidi per chiuderle.', liv: [2, 4, 5], ritmo: [3.4, 2.9, 2.2], insieme: [1, 2, 3], stelle: ['Chiudi tutte le tombe', 'Finisci con tre quarti di vita', 'Finisci in meno di 2 minuti e mezzo'],
  sacchi: [['zombi', 'zombi', 'zombina'], ['zombi', 'zombina'], ['zombi', 'zombi', 'zombina', 'zombina', 'ghost', 'bat']], titoli: [['Si muove il pavimento!', 'Spara agli zombie e alla lapide'], ['Il cimitero si allarga', 'Tre tombe da chiudere'], ['La notte più lunga', 'Tre tombe, poi la tomba grande']],
  detti: { madre: ['La tomba grande!', 'Chiudi questa e hai vinto'], chiuso: 'Tomba chiusa!', uno: 'Ne manca una', invito: ['Spara anche alla lapide!', 'A forza di colpi la tomba si chiude'] },
  fase(P, f) { for (const v of C.varchi()) v.m.visible = false; attese = [[26, 26], [34, 34, 34], [42, 42, 42, 110]][f].map((vita, i) => ({ vita, madre: f === 2 && i === 3 })); fatti = 0; inTutto = attese.length; P.coda = ['zombi', 'zombina']; },
  testo(P) { const p = porte[0]; return [porte.some(x => x.madre) ? 'Chiudi la tomba grande' : `Chiudi le tombe: ${fatti} di ${inTutto}`, (fatti + (p ? 1 - Math.max(0, p.vita) / p.max : 0)) / inTutto]; },
  quanteStelle: P => 1 + (P.vita >= P.max * .75) + (P.gioco < 150), mancava: () => inTutto - fatti === 1 ? 'Mancava una sola tomba!' : `Mancavano ${inTutto - fatti} tombe.`, vittoria: 'Riposino in pace!', consiglio: 'Colpisci gli zombie alla testa: così non si rialzano.' };
// la Strega Madre: tre scontri. Nei primi due, quando sta per cadere, scappa nei muri e torna piu' cattiva
const lei = () => M.vivi.find(m => m.T.strega && m.stato !== 'muore');
M3.strega = { nome: 'La Strega Madre', breve: 'Vive nei muri, apre i varchi che vuole e chiama i pipistrelli da ogni buco. Tre scontri per farla fuori.', liv: [4, 6, 7], ritmo: [9, 9, 9], stelle: ['Sconfiggi la Strega Madre', 'Finisci con metà vita', 'Finisci in meno di 3 minuti e mezzo'],
  sacchi: [['strega', 'bat', 'bat'], ['strega', 'bat', 'bat'], ['strega', 'bat', 'bat']], titoli: [['Si sente ridere nei muri…', 'Quando alza le braccia, colpisci il cuore verde'], ['È tornata!', 'Apre nuovi varchi: occhio alle spalle'], ['Adesso è furiosa', 'L\'ultimo scontro']],
  fase(P) { P.coda = ['strega']; P.fuggita = false; if (!Pi.fissa()) for (let i = tutti.filter(v => v.fisso && v.m.visible && v.tipo !== 'tomba').length; i < 4; i++) { const d = W.varcoACaso(sguardo() + [.35, -1.5, 1.7, 3.1][i], ['muro', 'muro', 'soffitto', 'muro'][i]); fissa(d).nuovo = false; } },
  // qui la vita e' una sola per i tre scontri
  nato(P, m) { if (!m.T.strega) return; m.aFasi = true; m.atto = P.fase; m.vita = m.max * (4 - P.fase) / 3; if (P.fase === 3) m.aFasi = false; },
  passo(P, dt) { const m = lei(); P.leiVita = m ? m.vita / m.max : P.fuggita ? (3 - P.fase) / 3 : P.leiVita ?? 1; },
  testo(P) { const m = lei(), t = P.fuggita || P.chiusa ? 'È scappata nei muri' : !m ? 'Sta arrivando…' : m.stato === 'canta' ? 'Colpisci il cuore verde!' : m.stato === 'dentro' ? 'È nei muri: ascolta da dove ride' : m.stato === 'cucu' ? 'Gioca a nascondino: cercala!' : m.stato === 'stordito' ? 'È stordita: spara!' : 'Sconfiggi la Strega Madre'; return [t, 1 - (P.leiVita ?? 1)]; },
  quanteStelle: P => 1 + (P.vita >= P.max / 2) + (P.gioco < 210), mancava: P => `Le restava il ${Math.max(1, Math.round((P.leiVita ?? 1) * 100))}% della vita.`, vittoria: 'La strega è spacciata!', consiglio: 'Mentre fa l\'incantesimo sta ferma: tutti i colpi sul cuore verde, e i pipistrelli dopo.' };
su('strega-scappa', () => { const P = C.P(); if (P?.mis !== M3.strega) return; P.fuggita = true; C.avviso('È scappata nei muri!', 'Tornerà più cattiva', 2.2); C.punti(500); chiudiFase(P); });
su('strega-spezza', () => { C.avviso('Incantesimo spezzato!', 'È stordita: spara!', 1.4); C.punti(200); });
su('strega-scoppio', () => { C.avviso('Le è scoppiato in mano!', 'È stordita: spara!', 1.5); C.punti(300); });
su('schivato', () => { if (C.P()) { C.punti(40); C.avviso('Schivato!', '', .7, true); } });
su('strega-canta', ({ m }) => { const P = C.P(); if (P && !P.visti?.has('canta') && C.avviso('Chiama i pipistrelli!', 'Colpisci il cuore verde', 1.6, true)) P.visti.add('canta'); });
su('strega-apre', () => { const P = C.P(); if (P && !P.visti?.has('apre') && C.avviso('Ha aperto un varco!', 'Resta lì fino alla fine', 1.5, true)) P.visti.add('apre'); });
su('morto', ({ m }) => { if (!m.T.strega) return; const P = C.P(); chiudiSuoi(); if (P?.mis === M3.strega) { P.leiVita = 0; chiudiFase(P); } else for (const q of [...M.vivi]) if (q.tipo === 'bat' && q.stato !== 'muore') M.colpisci(q, 1e9, v1.set(0, 0, 0), .1); });
export const MISSIONI = { ...M3, infinita: { nome: 'Senza fine', breve: 'Ondate sempre più grosse, un gigante ogni cinque. Fin dove arrivi?', stelle: ['Supera l\'ondata 4', 'Supera l\'ondata 7', 'Supera l\'ondata 10'], consiglio: 'Il fucile a pompa si prende dall\'ondata 2: colpisce tutto il gruppo insieme.' } };
export const SOGLIE = [4, 7, 10], stelleInfinita = superate => SOGLIE.filter(s => superate >= s).length;
export const FASI = 3;

// --- quello che chiama main.js
export function pulisci() { while (porte.length) chiudiPorta(porte[0]); attese = []; spegniLampada(); bersagli.length = segnali.length = 0; torcia(1); for (const m of M.vivi) m.ladro = false; annuncia('pulito'); }
export function buttaTesoro() { if (tesoro) { W.scena.remove(tesoro.m); tesoro.posato = false; } }
export function iniziaFase(P) { const K = P.mis, f = P.fase++; P.chiusa = false; if (f) P.vita = Math.min(P.max, P.vita + 25); P.ondata = K.liv[f]; P.buio = false; K.fase(P, f); P.tot = P.coda.length; return K.titoli[f]; }
export function passo(P, dt) { // prima dei mostri
  P.gioco = (P.gioco || 0) + dt; const K = P.mis; if (!K) return; K.passo(P, dt);
}
// secondi prima del prossimo mostro; chi ha gia' perso ha un po' piu' di respiro
export const ritmo = P => P.mis ? (P.mis.ritmoOra?.(P) || P.mis.ritmo[P.fase - 1]) * (1 + .12 * Math.min(3, dati.stelle[P.id] ? 0 : dati.perse[P.id] || 0)) * (Pi.taglia() < 0 ? 1.2 : 1) : 0; // stanza piccola: piu' respiro
export const dopo = P => P.mis?.dopo?.();
export const dove = (P, T) => P.mis?.dove?.(T);
// forziere e lampadina stanno fermi in casa: scorrono insieme alla stanza quando si cammina
export function scorri() { const s = W.stanza.position, x = s.x - casa.x, z = s.z - casa.z; casa.copy(s); if (!x && !z) return; if (tesoro?.posato) { tesoro.pos.x += x; tesoro.pos.z += z; tesoro.t.x += x; tesoro.t.z += z; tesoro.m.position.x += x; tesoro.m.position.z += z; } if (lampada) { lampada.pos.x += x; lampada.pos.z += z; } }

// --- sfida del giorno: stessa data, stessa partita per tutti
export const conSeme = (testo, f) => { let h = 1779033703; for (let i = 0; i < testo.length; i++) { h = Math.imul(h ^ testo.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } const vera = Math.random; Math.random = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try { return f(); } finally { Math.random = vera; } };
export const ONDATE_SFIDA = 5;
const REGOLE = [
  { nome: 'Tre colpi in canna', cosa: 'Il caricatore tiene tre colpi, ma ognuno vale il triplo.', vieta: ['Mitra', 'Fucile a pompa', 'Caricatore grande'], fa: P => { P.cari = .25; P.danno *= 3; P.ricVel = 1.5; P.colpi.pistola = 3; } },
  { nome: 'Pugile di casa', cosa: 'La pistola fa il solletico, il pugno stende chiunque.', vieta: ['Mitra', 'Fucile a pompa'], fa: P => { P.forza.pistola = .4; P.pugno = 8; P.pugnoOgni = .7; } },
  { nome: 'Bolletta non pagata', cosa: 'Si gioca tutto al buio, con danno e vita da eroe.', buio: true, fa: P => { P.danno *= 1.4; P.vita = P.max += 40; } },
  { nome: 'Solo roba che vola', cosa: 'Niente zampe oggi: arrivano tutti dall\'alto.', capo: 'yellowdragon', sacco: ['bat', 'bat', 'ghost', 'ghost', 'skull', 'cthulhu'], fa: () => {} },
  { nome: 'Giocatore di cristallo', cosa: 'Hai pochissima vita, ma danno e punti raddoppiano.', fa: P => { P.vita = P.max = 35; P.danno *= 2; P.moltiplica = 2; } },
  { nome: 'Mitra impazzito', cosa: 'Mitra senza ricarica, contro mostri dalla pelle dura.', vieta: ['Caricatore grande', 'Mani svelte'], duri: 1.7, fa: P => { if (!P.armi.includes('mitra')) P.armi.push('mitra'); P.arma = 'mitra'; }, passo: P => { P.colpi.mitra = 45; } },
  { nome: 'Festa dei granchi', cosa: 'Quasi solo granchi. Camminano di lato e non chiedono scusa.', sacco: ['crab', 'crab', 'crab', 'crab', 'greendemon', 'alien'], fa: P => { P.bombe += 2; } },
];
export function sfidaDi(data) { const [a, m, g] = data.split('-').map(Number); return { data, regola: REGOLE[(Math.floor(Date.UTC(a, m - 1, g) / 864e5) % REGOLE.length + REGOLE.length) % REGOLE.length] }; }
export const TUTTE_REGOLE = REGOLE;
