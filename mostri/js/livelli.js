// Il livello di chi gioca: si guadagna esperienza giocando e ogni livello apre un cappello o un colore per le armi.
// Serve solo a farsi belli: in partita non da' nessun vantaggio.
import * as THREE from 'three';
import { modelli, Pezzi, ricolora } from './arma.js';
import { dati, salva, guadagna } from './progressi.js';
import { su } from './eventi.js';
const serve = l => 40 + 30 * (l - 1), PREMIO = 3; // monete nei livelli senza regalo
export const VALE = { mostro: 1, capo: 12, ondata: 5, vittoria: 15, impresa: 10, trino: 20, giorno: 10, amico: 15 };
export function livello(e = dati.esperienza) { let liv = 1; while (liv < 999 && e >= serve(liv)) e -= serve(liv++); return { liv, ha: Math.min(e, serve(liv)), serve: serve(liv) }; }
if (!dati.livello) { dati.livello = livello().liv; dati.daVedere = dati.livello > 1; } // salvataggio vecchio: le cose gia' meritate si trovano aperte
export const esperienza = n => { dati.esperienza += n; };
su('inizio', ({ P }) => { P.espPrima = dati.esperienza; });
su('morto', ({ m }) => esperienza(m.T.capo ? VALE.capo : VALE.mostro)); su('ondata-finita', () => esperienza(VALE.ondata)); su('vittoria', () => esperienza(VALE.vittoria));

// --- cappelli e colori. Misure dei cappelli: 1 = mezza larghezza della faccia dell'arma, y = 0 sulla testa
const C = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r0, r1, h, n), cono = (r, h, n = 18) => new THREE.ConeGeometry(r, h, n), toro = (r, s, n = 22) => new THREE.TorusGeometry(r, s, 8, n).rotateX(Math.PI / 2), scatola = (a, b, c) => new THREE.BoxGeometry(a, b, c);
const giro = (n, f, da = 0) => { for (let i = 0; i < n; i++) f(da + i / n * Math.PI * 2, i); };
const CAPPELLI = {
  festa: p => { p.metti(cono(.62, 1.35), 0xff5a9a, 0, .68).palla(0xffe14a, .2, 0, 1.4, 0).metti(toro(.58, .09), 0xffe14a, 0, .05); giro(9, (a, i) => { const y = .25 + (i % 3) * .28, r = .62 * (1 - y / 1.35) + .02; p.palla([0x35c8ff, 0xb6f000, 0xffffff][i % 3], .08, Math.sin(a) * r, y, Math.cos(a) * r); }); },
  cuoco: p => { p.metti(C(.58, .55, .5), 0xfffaf0, 0, .25).palla(0xffffff, .5, 0, .85, 0, 1, .8, 1); giro(6, a => p.palla(0xffffff, .38, Math.sin(a) * .45, .75, Math.cos(a) * .45)); p.metti(toro(.58, .07), 0xff4a2e, 0, .08); },
  pirata: p => { const s = new THREE.Shape(); s.moveTo(-1.15, .1); s.quadraticCurveTo(-.9, .95, 0, 1.05); s.quadraticCurveTo(.9, .95, 1.15, .1); s.quadraticCurveTo(0, .35, -1.15, .1); const g = z => new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2 }).translate(0, 0, z); p.metti(g(.32), 0x1d1826).metti(g(-.42), 0x1d1826).palla(0x1d1826, .58, 0, .25, 0, 1.1, .85, .9).palla(0xfff6df, .19, 0, .68, .49, 1, 1, .5).metti(scatola(.2, .1, .1), 0xfff6df, 0, .5, .5); for (const v of [-1, 1]) p.palla(0x1d1826, .055, v * .07, .68, .59).metti(scatola(.5, .06, .05), 0xfff6df, 0, .42, .5, 0, 0, v * .5); },
  fiore: p => { giro(7, a => p.palla(0xff6ad5, .3, Math.sin(a) * .5, .62 + Math.cos(a) * .5, .1, 1, 1, .4)); p.palla(0xffe14a, .32, 0, .62, .18, 1, 1, .6).metti(C(.07, .07, .5), 0x2fae50, 0, .05, 0).palla(0x2fae50, .24, .3, .05, 0, 1.3, .35, .7); },
  vichingo: p => { p.palla(0xb9c4cc, .72, 0, .12, 0, 1, .95, 1).metti(toro(.72, .1), 0xffc62e, 0, .1).metti(toro(.7, .07), 0xffc62e, 0, .1, 0, 0, 0, Math.PI / 2); for (const v of [-1, 1]) [[.78, .38, .2], [.98, .58, .165], [1.08, .84, .12], [1.06, 1.08, .07]].forEach(([x, y, r]) => p.palla(0xfff0cf, r, v * x, y, 0)); },
  cilindro: p => { p.metti(C(1, 1, .09, 26), 0x241a38, 0, .05).metti(C(.62, .55, 1, 24), 0x241a38, 0, .55).metti(C(.585, .575, .2, 24), 0xff4a2e, 0, .2); },
  elica: p => { p.palla(0xff4a2e, .66, 0, .05, 0, 1, .85, 1).metti(C(.05, .05, .4), 0xffe14a, 0, .75).palla(0xffe14a, .1, 0, .95, 0); for (const v of [-1, 1]) p.palla(0x35c8ff, .42, v * .42, .93, 0, 1, .12, .32); giro(3, a => p.palla(0xffe14a, .2, Math.sin(a) * .5, .3, Math.cos(a) * .5, 1, 1, 1)); },
  mago: p => { p.metti(cono(.66, 1.75), 0x3b46d8, 0, .9).metti(C(1.05, 1.1, .08, 26), 0x3b46d8, 0, .05).metti(toro(.62, .08), 0xffe14a, 0, .14); giro(7, (a, i) => { const y = .4 + (i % 4) * .27, r = .66 * (1 - y / 1.78); p.metti(new THREE.OctahedronGeometry(.1), 0xffe14a, Math.sin(a) * r, y, Math.cos(a) * r, .3, a, .6); }); },
  coniglio: p => { for (const v of [-1, 1]) p.palla(0xfff6ef, .27, v * .36, .72, 0, 1, 2.9, .6).palla(0xff9fb4, .15, v * .36, .74, .1, 1, 3.5, .5); p.metti(toro(.55, .08), 0xfff6ef, 0, .03); },
  corona: p => { p.metti(C(.66, .58, .36, 24), 0xffc21a, 0, .2); giro(7, (a, i) => p.metti(cono(.15, .5, 8), 0xffc21a, Math.sin(a) * .58, .55, Math.cos(a) * .58).palla([0xff4a2e, 0x35c8ff, 0xb6f000][i % 3], .1, Math.sin(a) * .58, .84, Math.cos(a) * .58).palla([0x35c8ff, 0xb6f000, 0xff4a2e][i % 3], .08, Math.sin(a) * .64, .22, Math.cos(a) * .64)); },
};
// ogni colore ridipinge le tinte di partenza delle armi: verde, viola, arancio, lime, rosa, crema, rosso, lilla
const B = [0x18a596, 0x7a3fd0, 0xff7a2a, 0xb6f000, 0xff5a9a, 0xffe9c0, 0xe23c4c, 0xd8c8ff], tinte = (...n) => h => { const i = B.indexOf(h); return i < 0 ? h : n[i]; }, arco = new THREE.Color();
const COLORI = {
  ghiaccio: tinte(0x5fc8ff, 0x2f7fe0, 0xbfeaff, 0xffffff, 0x8fe0ff, 0xeaf8ff, 0x3fa4f0, 0xcfeeff), caramella: tinte(0xff6ab0, 0xfff0f6, 0xff3f78, 0xff9fd0, 0xffffff, 0xfff0f6, 0xff4f92, 0xffd0e6), anguria: tinte(0x2fb04a, 0xff4a5f, 0x1f7f38, 0xd8ffb0, 0x1a1a1a, 0xeaffd0, 0x35b850, 0xff8a98),
  notte: tinte(0x23284a, 0x12152c, 0x3a2f6a, 0x35e0ff, 0xb060ff, 0x6a78ff, 0x1d2140, 0x4a55b0), lava: tinte(0x2a1a1a, 0xff5a1a, 0x401f1a, 0xffc61a, 0xff2f1a, 0xff9a2a, 0x301c1a, 0xff7a2a), fantasma: tinte(0xf4f6ff, 0xdfe4f6, 0xc9d0ea, 0xa8ffea, 0xffffff, 0xffffff, 0xf4f6ff, 0xeef0ff), oro: tinte(0xffc21a, 0xffa200, 0xe88a00, 0xfff3b0, 0xffe26a, 0xfff3c8, 0xffc21a, 0xffe9a0),
  arcobaleno: (h, x, y, z) => B.includes(h) ? arco.setHSL((((z + y * .4) * 3.6) % 1 + 1) % 1, .95, h === 0xffe9c0 || h === 0xb6f000 ? .8 : .56).getHex() : h,
};
// quando si apre: liv = a quel livello, rari = con tanti mostri rari nell'album
export const COSE = { cappello: { festa: ['Festa', { liv: 2 }], cuoco: ['Cuoco', { liv: 4 }], pirata: ['Pirata', { liv: 6 }], fiore: ['Fiore', { liv: 8 }], vichingo: ['Vichingo', { liv: 10 }], cilindro: ['Cilindro', { liv: 13 }], elica: ['Elica', { liv: 15 }], mago: ['Mago', { liv: 18 }], coniglio: ['Coniglio', { rari: 3 }], corona: ['Corona', { rari: 6 }] },
  colore: { ghiaccio: ['Ghiaccio', { liv: 3 }], caramella: ['Caramella', { liv: 5 }], anguria: ['Anguria', { liv: 7 }], notte: ['Notte', { liv: 9 }], lava: ['Lava', { liv: 12 }], arcobaleno: ['Arcobaleno', { liv: 16 }], fantasma: ['Fantasma', { liv: 20 }], oro: ['Oro', { rari: 11 }] } };
export const rariPresi = () => Object.values(dati.rari).filter(Boolean).length, RARI_TUTTI = 11;
export const aperto = (che, k) => { const q = COSE[che][k]?.[1]; return !!q && (q.liv ? livello().liv >= q.liv : rariPresi() >= q.rari); };
export const condizione = (che, k) => { const q = COSE[che][k][1]; return q.liv ? `Livello ${q.liv}` : `${q.rari} rari`; };
const tutte = () => Object.entries(COSE).flatMap(([che, L]) => Object.entries(L).map(([k, [nome, q]]) => ({ che, k, nome, ...q })));
export const regaloDi = l => tutte().find(x => x.liv === l), prossimo = () => { const { liv } = livello(); return tutte().filter(x => x.liv > liv).sort((a, b) => a.liv - b.liv)[0]; }, conRari = n => tutte().find(x => x.rari === n), prossimoRari = () => { const n = rariPresi(); return tutte().filter(x => x.rari > n).sort((a, b) => a.rari - b.rari)[0]; };
// i livelli passati dall'ultima volta: dice che cosa si e' aperto e paga quelli senza regalo
export function avanzati(P) { const l = livello().liv, n = []; for (let i = dati.livello + 1; i <= l; i++) { const q = regaloDi(i); if (!q) { if (P) guadagna(P, PREMIO); else dati.monete += PREMIO; } n.push({ che: 'livello', liv: i, regalo: q, monete: q ? 0 : PREMIO }); } if (l > dati.livello) { dati.livello = l; dati.daVedere = true; salva(); } return n; }

// --- vestire le armi
const geo = {}, CAPPELLO = 'cappello'; let addosso = '';
const faiCappello = k => { if (!geo[k]) { const p = new Pezzi(); CAPPELLI[k](p); geo[k] = p.maglia(); } const m = new THREE.Mesh(geo[k].geometry, geo[k].material); m.name = CAPPELLO; m.frustumCulled = false; return m; };
export function metti(nome, { cappello = '', colore = '' }) {
  const g = modelli[nome], k = g.userData, v = g.getObjectByName(CAPPELLO); if (v) v.parent.remove(v); if (cappello) { const m = faiCappello(cappello), s = (k.od + k.or) * .98; m.scale.setScalar(s); m.position.set(0, k.oy + k.or * .62, k.oz - k.or * .35); m.rotation.x = -.12; g.add(m); }
  if ((k.colore || '') !== colore) { k.colore = colore; const f = COLORI[colore] || (h => h); g.traverse(o => { if (o.geometry?.userData.h && o.name !== CAPPELLO) ricolora(o.geometry, f); }); }
}
export const scelti = () => ({ cappello: aperto('cappello', dati.indosso.cappello) ? dati.indosso.cappello : '', colore: aperto('colore', dati.indosso.colore) ? dati.indosso.colore : '' });
export function vesti(sempre) { const s = scelti(), c = `${s.cappello}/${s.colore}/${Object.keys(modelli).length}`; if (c === addosso && !sempre) return; addosso = c; for (const n in modelli) metti(n, s); }
export function indossa(che, k) { dati.indosso[che] = k; salva(); vesti(); }
su('inizio', () => vesti());
