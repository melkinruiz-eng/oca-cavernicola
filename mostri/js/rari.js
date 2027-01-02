// I mostri rari: ogni tanto uno arriva di un altro colore e finisce nell'album. E poi c'e' il dorato, che non morde: scappa, e va preso prima che trovi un varco.
// Mai nelle sfide e in due, dove la partita deve essere uguale per tutti.
import * as M from './mostri.js';
import * as Pi from './pianta.js';
import { luci, STELLINA, ANELLO, schizza } from './particelle.js';
import { dati, guadagna, salva } from './progressi.js';
import { PAV } from './scena.js';
import { suona } from './suoni.js';
import { vibra } from './vibra.js';
import { su } from './eventi.js';
import * as THREE from 'three';
export const RARI = { greendemon: ['Cornino di ghiaccio', 0x4fc4ff], ghost: ['Lenzuolo alla fragola', 0xff5fa8], bat: ['Pipistrello di fuoco', 0xff5a14], crab: ['Granchio blu', 0x2f6bff], skull: ['Teschio di lava', 0xff3a1a], alien: ['Lumacone al limone', 0xffe01f], cthulhu: ['Tentacolone viola', 0xa23cff], demon: ['Diavolaccio alla menta', 0x2fffa0], zombi: ['Cervellone di gelatina', 0xff4fc0], zombina: ['Spettinata elettrica', 0xfff02a], oro: ['Il Dorato', 0xffb30a] };
export const prove = { raro: false, oro: false }; // solo con ?prova
const QUANTO = .015, DORATO = .3, DURA = 11, MONETE = { raro: 2, oro: 5 }, R = Math.random, A = new THREE.Vector3(), B = new THREE.Vector3(); let C = null;
export const collega = c => { C = c; }; // C = { P, avviso, orecchio, punti, varchi, chiamaOro } da main.js
const liberi = P => !P.sfida && P.id !== 'duo' && (dati.partite > 0 || prove.raro || prove.oro);
// chi sta nascendo e' raro? quelli che mancano all'album capitano un po' piu' spesso
export const sorte = (P, tipo) => !!RARI[tipo] && liberi(P) && (prove.raro || R() < QUANTO * (dati.rari[tipo] ? 1 : 1.6));
su('inizio', ({ P }) => { P.oroA = liberi(P) && P.id !== 'strega' && !P.mis?.storia && (prove.oro || R() < DORATO) ? 1 + (R() * 2 | 0) : 0; P.oroT = 4 + R() * 7; });
su('nasce', ({ m }) => { if (!m.raro || m.oro) return; C.avviso('Uno raro!', RARI[m.tipo][0], 1.6); suona('raro', C.orecchio(m.pos)); });
su('morto', ({ m, P }) => {
  const k = m.oro ? 'oro' : m.raro ? m.tipo : ''; if (!k) return; if (!dati.rari[k]) (P.rariNuovi ||= []).push(k); dati.rari[k] = (dati.rari[k] || 0) + 1; const n = m.oro ? MONETE.oro : MONETE.raro; guadagna(P, n); C.punti(m.oro ? 500 : 200); salva(); suona('monete'); suona('critico', C.orecchio(m.pos)); vibra([40, 40, 90]);
  C.avviso(m.oro ? 'Dorato preso!' : 'Raro preso!', `+${n} monete`, 1.5); schizza(m.pos, RARI[k][1], 26, 3.4, .04); luci.metti(ANELLO, m.pos, null, .2, 1.8, .45, RARI[k][1]); });
su('dorato-via', () => C.avviso('Scappato!', 'Il Dorato tornerà un\'altra volta', 1.6));
// correre in cerchio intorno a chi gioca, cambiando verso ogni tanto: lo fanno il dorato e il granchio che ruba la pistola
export function girotondo(m, dt, lontano, svelto = 1.5) {
  const p = m.pos; m.pausa = .5; m.oroV ||= R() < .5 ? -1 : 1; if ((m.oroT = (m.oroT || 1.5) - dt) <= 0) { m.oroT = .9 + R() * 1.6; if (R() < .6) m.oroV = -m.oroV; }
  const a = Math.atan2(p.x, -p.z), r = Math.hypot(p.x, p.z) || .01, a2 = a + m.oroV * svelto / r * dt, r2 = r + Math.max(-1.6, Math.min(1.6, (lontano - r) * 2)) * dt; B.set(Math.sin(a2), 0, -Math.cos(a2)); const l = Math.min(r2, Math.max(1.2, Pi.limite(B.x * r2, B.z * r2) - .15)); if (l < r2 - .6) m.oroV = -m.oroV;
  const x = B.x * l, z = B.z * l; m.g.rotation.y = Math.atan2(x - p.x, z - p.z); p.x = x; p.z = z; if (m.dopo <= 0) p.y += Math.abs(Math.sin(m.eta * 11)) * .05;
}
const corre = (m, dt) => { if (m.eta > DURA) M.fuggi(m, 0, C.varchi()); else girotondo(m, dt, 2.5 + .6 * Math.sin(m.eta * 1.3)); };
export function passo(dt, P, gioca) {
  if (gioca && P.oroA && P.superate >= P.oroA && !P.chiusa && P.coda.length && (P.oroT -= dt) <= 0) { P.oroA = 0; C.chiamaOro({ vita: 6 * P.danno + P.ondata }); C.avviso('Il Dorato!', 'Prendilo prima che scappi', 2); suona('raro'); }
  for (const m of M.vivi) { if (!m.raro) continue; if (gioca && m.oro && m.stato === 'va' && m.dopo <= 0) corre(m, dt); if (m.stato !== 'muore' && R() < dt * (m.oro ? 16 : 7)) { A.copy(m.pos); A.x += (R() - .5) * m.T.alt; A.y += (R() - .5) * m.T.alt; A.z += (R() - .5) * m.T.alt; if (A.y < PAV) A.y = PAV + .05; luci.metti(STELLINA, A, B.set(0, .25, 0), .1, .02, .6, RARI[m.oro ? 'oro' : m.tipo][1], { vr: 3 }); } }
}
