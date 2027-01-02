// Le storie, a stagioni. Una stagione sono sette notti con un cattivo e un finale; ogni notte ha una cosa che non si era mai vista.
// Per aggiungere una notte basta una scheda in STAGIONI: prima e epilogo sono le scene, il resto sono le regole di una missione a tre fasi (vedi missioni.js).
// In piu' una notte puo' avere: aspetta(P) vero finche' la fase non e' finita, e scorda() per sgomberare le sue cose.
import * as THREE from 'three';
import * as M from './mostri.js';
import * as Regia from './regia.js';
import * as W from './mondo.js';
import * as Pi from './pianta.js';
import { arma, Pezzi } from './arma.js';
import { fissa } from './varchi.js';
import { MISSIONI, bersagli } from './missioni.js';
import { girotondo } from './rari.js';
import { dati } from './progressi.js';
import { annuncia, su } from './eventi.js';
import { suona } from './suoni.js';
import { vibra } from './vibra.js';
import * as Ca from './compagna.js';
const R = Math.random, caso = a => a[Math.floor(R() * a.length)], D = new THREE.Vector3(), A = new THREE.Vector3(); let C = null; // C = { K, P, avviso, punti, orecchio, varchi, cambia, scheda, gioca } da main.js
export const prove = { get cercati() { return cercati; }, get rapitore() { return rapitore; } }; // solo per le prove
export const collega = c => { C = c; };
const di = Ca.di, n = () => Ca.nome(), sguardo = () => { W.camera.getWorldDirection(D); return Math.atan2(D.x, -D.z); }, fermi = P => !P.coda.length && !P.arrivi?.length && !M.vivi.length;
const manda = (P, x) => Regia.manda(P, C.K, { ang: 0, ...x });

// ===== Notte 1: qualcuno bussa da dentro i muri. Si cerca a orecchio, come a fuochino, e si spara dove bussa
const CALDO = [[.2, 'Fuoco!', 'festa', ['Fuoco! Spara lì!', 'È lì! Spara!', 'Fuocooo!']], [.5, 'Fuochino…', 'furba', ['Fuochino…', 'Ci sei quasi…', 'Brucia!']], [1.15, 'Acqua', 'calma', ['Acqua…', 'Mmh, tiepido.', 'Non proprio…']], [9, 'Acqua, acqua…', 'paura', ['Acqua! Girati!', 'Freddo, freddo!', 'È da un\'altra parte!']]];
let cercati = [], usati = [], toc = 0, zona = -1, zonaT = 0;
// un posto da cui bussare: uno dei varchi di casa ancora chiusi, oppure un punto nuovo del muro
function bussa(P, { tipi, max = 3, grosso = false }) {
  const y = sguardo(), chiusi = C.varchi().filter(v => !v.m.visible && !cercati.some(b => b.v === v)), lontani = chiusi.filter(v => Math.abs(angolo(v.pos)) > .6); let v = caso(lontani.length ? lontani : chiusi);
  if (!v) { let d; for (let i = 0; i < 14; i++) { const a = y + (R() < .5 ? -1 : 1) * (.8 + R() * 1.9); d = W.varcoACaso(a, grosso ? 'muro' : caso(['muro', 'muro', 'muro', 'soffitto', 'pavimento'])); if (![...usati, ...cercati.map(b => b.v)].some(q => q.pos.distanceTo(d.pos) < 1)) break; } const r = Math.hypot(d.pos.x, d.pos.z); if (!d.casa && r > 4.2) { d.pos.x *= 4.2 / r; d.pos.z *= 4.2 / r; } v = fissa(d); v.m.visible = false; }
  const b = { v, pos: v.pos, r: .46, colpi: 0, max, tipi, grosso, eta: 0, botta: () => { b.colpi++; suona('bussa', C.orecchio(b.pos)); vibra(25); W.schizza(b.pos, 0xb8ad9c, 8, 1.8, .025); if (b.colpi >= b.max) scopri(P, b); } }; cercati.push(b); bersagli.push(b); toc = .5; zona = -1; zonaT = 1.5;
}
const angolo = p => { W.camera.getWorldDirection(D); A.subVectors(p, W.camera.position).normalize(); return Math.acos(Math.max(-1, Math.min(1, A.dot(D)))); };
function scorda(b) { cercati = cercati.filter(x => x !== b); const i = bersagli.indexOf(b); if (i >= 0) bersagli.splice(i, 1); }
function scopri(P, b, daSoli) {
  scorda(b); usati.push(b.v); b.v.m.visible = true; b.v.nuovo = true; suona('sfonda', C.orecchio(b.pos)); W.schizza(b.pos, 0xb6f000, 26, 3, .04); vibra([30, 30, 70]); b.tipi.forEach((t, i) => manda(P, { tipo: t.replace('*', ''), piccolo: t.endsWith('*'), v: b.v, fra: .5 + i * .9 })); if (!daSoli) { P.trovati = (P.trovati || 0) + 1; C.punti(150); }
}
const notte1 = {
  nome: 'Notte 1: Rumori nei muri', breve: 'Qualcuno bussa da dentro i muri. Gioca a fuochino: cercalo a orecchio e spara dove bussa.', novita: 'Si gioca a fuochino con i muri',
  liv: [1, 2, 3], ritmo: [3, 3, 2.1], stelle: ['Finisci la notte', 'Finisci con tre quarti di vita', 'Trova tutti prima che escano da soli'],
  sacchi: [['greendemon', 'ghost'], ['greendemon', 'ghost', 'bat'], ['greendemon', 'bat', 'ghost']], titoli: [['Chi bussa?', 'Girati: più sei vicino, più è fuochino'], ['Si parlano tra loro', 'Trovali prima che escano da soli'], ['Quello grosso', 'Questo bussa più forte di tutti']],
  GIRI: [[['greendemon'], ['greendemon', 'ghost'], ['bat', 'bat', 'greendemon']], [['ghost', 'greendemon'], ['bat', 'greendemon', 'bat'], ['greendemon', 'ghost', 'crab']]],
  prima: [['sonno', 'Zzz… zzz… cinque minuti ancora…'], ['paura', 'AAAH! Chi sei?! Perché mi tieni in mano?'], ['calma', 'Ah. Sei tu. Scusa, mi sveglio sempre così.'], ['furba', 'Io sono {n}. Sparo, chiacchiero e ho paura di tutto. In quest\'ordine.'], ['paura', 'Ssst! Lo senti? Qualcuno bussa… da DENTRO il muro.'], ['calma', 'Giochiamo a fuochino: tu ti giri, io ti dico se è acqua o fuoco. Poi spari.'], ['paura', 'E se è un topo? Io odio i topi. Hanno quelle manine.']],
  epilogo: [['festa', 'Ce l\'abbiamo fatta! Hai visto come tremavo? Di coraggio, eh!'], ['calma', 'Aspetta… il piccoletto ha perso un foglietto.'], ['calma', '«Questa casa adesso è MIA. Fate le valigie. Firmato: la Strega Madre.»', 'biglietto'], ['rabbia', 'Sua?! Ma chi si crede di essere?'], ['triste', 'Strano, però. L\'odore di questa melma… io lo conosco.'], ['furba', 'Cosa? No, niente. Non ho detto niente. Buonanotte!'], ['calma', 'Dormi, dormi… domani notte mando qualcuno a prenderti la cosa a cui tieni di più.', 'strega']],
  fase(P, f) { P.coda = []; P.giro = 0; P.pausaT = f ? 2.6 : 2.2; P.atto = 0; if (!f) { usati = []; P.scappati = 0; for (const v of C.varchi()) v.m.visible = false; di('Ssst… ascolta.', 'paura', { fra: 2.4 }); } else if (f === 1) di('Adesso si rispondono! Sono in tanti!', 'paura', { fra: 2.2 }); else di('Questo bussa fortissimo. Io mi nascondo dietro di te.', 'paura', { fra: 1.6 }); },
  passo(P, dt) {
    const f = P.fase - 1, G = this.GIRI[f]; zonaT -= dt;
    if (!cercati.length && fermi(P) && (P.pausaT -= dt) <= 0) {
      if (f < 2 && P.giro < G.length) { bussa(P, { tipi: G[P.giro] }); P.giro++; P.pausaT = 1.1; }
      else if (f === 2 && P.atto === 0) { P.atto = 1; bussa(P, { tipi: ['greendemon*'], max: 7, grosso: true }); P.pausaT = 1.2; }
      else if (f === 2 && P.atto === 1) { P.atto = 2; P.pausaT = 2.6; di('Ma… era TUTTO qui? Ahahah!', 'festa', { urgente: true }); di('Perché sta ridendo anche lui?', 'paura'); suona('risatina', null, 1.5); }
      else if (f === 2 && P.atto === 2) this.tutti(P);
    }
    const b = cercati[0]; if (!b) { P.caldo = 0; return; } b.eta += dt; const a = angolo(b.pos), q = Math.max(0, 1 - a / 1.7); P.caldo = (P.caldo || 0) + (q - (P.caldo || 0)) * Math.min(1, dt * 8);
    if ((toc -= dt) <= 0) { toc = 1.9 - q * 1.1; suona(b.grosso ? 'sfonda' : 'bussa', C.orecchio(b.pos)); if (b.grosso && R() < .3) suona('ruggito', C.orecchio(b.pos)); W.schizza(b.pos, 0xb8ad9c, b.grosso ? 7 : 4, 1.2, .018); if (q > .85) vibra(12); }
    const z = CALDO.findIndex(c => a < c[0]); if (z !== zona && zonaT <= 0) { zona = z; zonaT = z ? 2.1 : .9; di(caso(CALDO[z][3]), CALDO[z][2], { urgente: true }); }
    if (f === 1 && b.eta > 17) { P.scappati++; b.tipi = [...b.tipi, 'greendemon']; di('Sono usciti da soli! Aiuto!', 'paura', { urgente: true }); scopri(P, b, true); }
  },
  // il piccoletto fischia e arrivano tutti insieme
  tutti(P) { P.atto = 3; suona('verso', null, 'stridulo'); C.avviso('Era una trappola!', 'Arrivano tutti', 2); di('Ha fischiato! HA CHIAMATO GLI AMICI!', 'paura', { urgente: true, fra: .4 }); P.coda = ['greendemon', 'bat', 'ghost', 'greendemon', 'crab', 'bat', 'greendemon', 'ghost', 'bat', 'greendemon', 'skull', 'greendemon']; P.tot = P.coda.length; P.attesa = .9; for (const v of usati) if (v.m.parent) v.m.visible = true; },
  aspetta: P => cercati.length > 0 || (P.fase < 3 ? P.giro < 3 : P.atto < 3),
  dove(T) { const L = usati.filter(v => v.m.visible && v.m.parent && !v.occupato); return T.capo || !L.length ? undefined : caso(L); },
  testo(P) { const b = cercati[0]; if (b) return b.colpi ? ['Continua a sparare lì!', b.colpi / b.max] : [CALDO[CALDO.findIndex(c => angolo(b.pos) < c[0])][1], P.caldo || 0]; if (P.fase === 3) { if (P.atto < 3) return ['Ascolta…', 0]; const r = P.coda.length + M.vivi.filter(m => m.stato !== 'muore').length; return [`Ne restano ${r}`, 1 - r / P.tot]; } return fermi(P) ? ['Ascolta…', P.giro / 3] : [`Trovati: ${P.giro} di 3`, P.giro / 3]; },
  quanteStelle: P => 1 + (P.vita >= P.max * .75) + !P.scappati, mancava: P => P.fase < 3 ? `Eri alla parte ${P.fase} di 3.` : 'Mancava solo l\'ultima parte!', vittoria: 'Notte 1 finita!', consiglio: 'Alza l\'audio, meglio con le cuffie: i colpi nel muro si sentono dal lato giusto.',
  scorda() { for (const b of [...cercati]) scorda(b); usati = []; zona = -1; },
};

// ===== Notte 2: i ladri portano via la pistola, e per riprenderla restano le ciabatte
arma('ciabatta', { bocca: .1, od: .0001, or: .0001, oy: 0, oz: 0, my: 0, corpo: new Pezzi().palla(0xff5a9a, .05, 0, 0, 0, .82, .2, 1.75).palla(0xffe9c0, .046, 0, .006, 0, .8, .18, 1.7).metti(new THREE.TorusGeometry(.036, .013, 10, 18, Math.PI).scale(1, .9, 2.1), 0x7a3fd0, 0, .004, -.035).palla(0xffe14a, .012, 0, .042, -.035),
  suo(dt, m, { daTiro }) { const q = Math.max(0, Math.min(1, (daTiro - .16) / .2)), c = m.userData.corpo; c.visible = daTiro > .16; c.position.set(0, .03 - .12 * (1 - q), -.02); c.rotation.set(.75 + (1 - q) * .8, .35, .15); } });
let ciab = null; const volanti = [], GEO = () => { const k = ciab ||= new Pezzi().palla(0xff5a9a, .08, 0, 0, 0, .82, .22, 1.75).palla(0xffe9c0, .073, 0, .01, 0, .8, .18, 1.7).metti(new THREE.TorusGeometry(.058, .02, 8, 14, Math.PI).scale(1, .9, 2.1), 0x7a3fd0, 0, .006, -.055).maglia(); return k; };
// al posto della scia del colpo: la ciabatta vola girando fin li'
function vola(a, b) { let q = volanti.find(x => x.t >= x.d); if (!q) { if (volanti.length > 4) q = volanti[0]; else { q = { m: GEO().clone(), a: new THREE.Vector3(), b: new THREE.Vector3(), t: 1, d: 1 }; volanti.push(q); W.scena.add(q.m); } } q.a.copy(a); q.b.copy(b); q.d = Math.min(.3, .08 + a.distanceTo(b) * .045); q.t = 0; q.m.visible = true; }
export const CIABATTA = { nome: 'Ciabatta', danno: 1, cad: .42, colpi: 10, spinta: .4, scia: vola };
su('sparo', ({ arma: a }) => { const P = C?.P(); if (a === 'ciabatta' && P) P.colpi.ciabatta = Math.max(P.colpi.ciabatta, 9) + 1; }); // le ciabatte non finiscono mai
let ostaggio = null, rapitore = null;
function liberaOstaggio() { if (ostaggio) W.scena.remove(ostaggio); ostaggio = rapitore = null; Ca.grida(null); }
const AIUTO = ['AIUTOOO!', 'Mi fa il solletico!', 'Mi viene il mal di mare!', 'Le ciabatte! Tira le ciabatte!', 'Puzza di pesceee!', 'Non lasciarmi qui!'];
const notte2 = {
  nome: 'Notte 2: Le mani lunghe', breve: 'Arrivano i granchi ladri. Stanotte vogliono la cosa a cui tieni di più.', novita: 'Stanotte perdi qualcosa di importante',
  liv: [2, 3, 4], ritmo: [3.4, 5.5, 2.1], stelle: ['Finisci la notte', 'Finisci con tre quarti di vita', 'Riprendila in meno di 25 secondi'],
  sacchi: [['crab', 'greendemon', 'ghost'], ['crab', 'greendemon', 'ghost'], ['crab', 'greendemon', 'skull', 'bat', 'demon']], titoli: [['Arrivano i ladri', 'I granchi ti rubano i colpi: fermali'], ['Silenzio…', 'Troppo silenzio'], ['La vendetta', 'Adesso è arrabbiata']],
  prima: [['calma', 'Ho pensato tutto il giorno a quel biglietto.'], ['furba', '«La cosa a cui tieni di più.» Secondo me è il telecomando.'], ['paura', 'Oppure il frigo. Oddio, e se prendono il FRIGO?'], ['calma', 'Senti? Zampette. Tante zampette, di lato.'], ['rabbia', 'Granchi ladri! Tu copri il frigo, io copro te.']],
  epilogo: [['festa', 'Mi hai salvata! Con le CIABATTE!'], ['triste', 'Nessuno aveva mai tirato una ciabatta per me.'], ['calma', 'Guarda cosa aveva il granchio in tasca: una mappa di casa tua.'], ['calma', 'C\'è una croce rossa sul contatore della luce, e sotto: «domani notte».', 'biglietto'], ['paura', 'La luce?! No no no. Io al buio non ci sto. Dimmi che hai una torcia.'], ['calma', 'Dolce notte… anzi, notte e basta.', 'strega']],
  fase(P, f) {
    P.coda = []; if (!f) { P.coda = ['crab', 'greendemon', 'ghost', 'crab', 'greendemon', 'crab', 'ghost', 'crab', 'greendemon']; di('Di lato! Camminano di lato!', 'paura', { fra: 3 }); }
    else if (f === 1) { P.rapT = 5; P.ripresa = false; P.senza = 0; di('Visto? Li abbiamo fatti scappare.', 'furba', { fra: 1 }); di('…Perché quel granchio guarda proprio me?', 'paura'); }
    else { P.danno *= 1.5; P.cad *= 1.3; P.coda = ['greendemon', 'crab', 'bat', 'greendemon', 'skull', 'crab', 'bat', 'greendemon', 'demon', 'crab', 'skull', 'greendemon', 'bat', 'demon']; di('Nessuno. Tocca. {n}!', 'rabbia', { fra: 1.2 }); } },
  passo(P, dt) {
    if (P.fase !== 2) { const r = P.coda.length + M.vivi.length; if (P.fase === 3 && r < 4 && !P.detta) { P.detta = true; di('Scappate, scappate! Qui si tirano ciabatte!', 'rabbia'); } return; }
    if (P.ripresa) return; if (!P.rapita) { if ((P.rapT -= dt) <= 0) { P.rapita = true; const y = sguardo(), L = C.K.varchi.filter(v => { const d = Math.hypot(v.pos.x, v.pos.z); return d > 1.2 && d < 6; }); manda(P, { tipo: 'crab', v: caso(L), ang: y + (R() - .5) * .8, fra: .9, vita: 11 * P.danno }); } return; }
    P.senza += dt; if (!rapitore) return; if (!M.vivi.includes(rapitore)) { liberaOstaggio(); P.rapita = false; P.rapT = .3; return; } // se il granchio sparisce ne arriva un altro con lei
    if (rapitore.stato === 'va' && rapitore.dopo <= 0) girotondo(rapitore, dt, 2.3, 1.15);
    if ((P.gridaT -= dt) <= 0 && !Ca.staParlando()) { P.gridaT = 2.4; di(caso(AIUTO), 'paura'); } if (P.coda.length < 1 && P.senza > 6) P.coda.push(caso(['greendemon', 'ghost']));
  },
  // il granchio appena uscito ha gia' la pistola tra le chele
  nato(P, m) {
    if (P.fase !== 2 || rapitore || m.tipo !== 'crab' || P.ripresa) return; rapitore = m; m.ladro = false; P.gridaT = 2.2; P.salvate ||= { armi: P.armi, arma: P.arma, bombe: P.bombe }; P.bombe = 0; P.armi = ['ciabatta']; P.colpi.ciabatta = 10; C.cambia('ciabatta');
    ostaggio = Ca.sagoma(); ostaggio.scale.setScalar(2.1); W.scena.add(ostaggio); Ca.grida(() => C.orecchio(rapitore?.pos || W.camera.position)); C.avviso(`Ha rubato ${n()}!`, 'Tira le ciabatte al granchio', 2.6); di('EHI! METTIMI GIÙ! AIUTOOO!', 'paura', { urgente: true }); suona('restituisce'); vibra([60, 40, 60]); W.schizza(m.pos, 0xff5a9a, 20, 2.5, .03); },
  riprendi(P) { P.ripresa = true; P.rapita = false; P.coda.length = 0; const s = P.salvate; if (s) { P.armi = s.armi; P.bombe = s.bombe; C.cambia(s.arma); P.salvate = null; } liberaOstaggio(); C.avviso('Ripresa!', '', 1.4); C.punti(500); suona('beccato'); di('Mi hai salvata! E adesso tocca a loro.', 'rabbia', { urgente: true, fra: .3 }); },
  dopoMostri() { if (!ostaggio || !rapitore) return; const m = rapitore, t = m.eta; ostaggio.position.copy(m.pos); ostaggio.position.y += m.T.alt * .62 + Math.abs(Math.sin(t * 9)) * .05; ostaggio.rotation.set(Math.sin(t * 7) * .25, m.g.rotation.y + Math.PI, Math.sin(t * 11) * .35); },
  aspetta: P => P.fase === 2 && !P.ripresa,
  testo(P) { const r = P.coda.length + M.vivi.filter(m => m.stato !== 'muore').length; if (P.fase === 2 && !P.ripresa) return rapitore ? [`Riprendi ${n()}!`, 1 - Math.max(0, rapitore.vita) / rapitore.max] : ['Troppo silenzio…', 0]; return [r ? `Ladri in casa: ${r}` : 'Casa libera', 1 - r / Math.max(1, P.fase === 1 ? 9 : P.fase === 3 ? 14 : r || 1)]; },
  quanteStelle: P => 1 + (P.vita >= P.max * .75) + (P.senza < 25), mancava: P => P.fase === 2 && !P.ripresa ? `${n()} è ancora con il granchio!` : `Eri alla parte ${P.fase} di 3.`, vittoria: 'Notte 2 finita!', consiglio: 'Il granchio corre in tondo: tira la ciabatta un po\' davanti a lui, oppure dagli un pugno quando passa.',
  scorda: liberaOstaggio,
};
su('morto', ({ m, P }) => { if (m === rapitore) notte2.riprendi(P); });

// le altre armi sono sempre lei, trasformata
su('sparo', ({ arma: a }) => { const P = C?.P(); if (P?.mis?.storia && (a === 'mitra' || a === 'fucile') && !P.formaDetta) { P.formaDetta = true; di('Ta-daaa! So anche trasformarmi!', 'festa'); } });

export const STAGIONI = [{ nome: 'La Strega Madre', cosa: 'Vuole casa tua. Una notte alla volta.', notti: [{ id: 'n1', ...notte1 }, { id: 'n2', ...notte2 }, { nome: 'Notte 3: Chi ha spento la luce?' }, { nome: 'Notte 4: Il signore di sotto' }, { nome: 'Notte 5: Il forziere ride' }, { nome: 'Notte 6: La guardia' }, { nome: 'Notte 7: La Strega Madre' }] }];
export const NOTTI = STAGIONI.flatMap(s => s.notti), notte = id => NOTTI.find(x => x.id && x.id === id);
NOTTI.forEach(N => { if (N.id) { N.storia = true; MISSIONI[N.id] = N; } });
const fatta = id => dati.stelle[id] > 0;
export const aperta = N => { const i = NOTTI.indexOf(N); return !!N.id && (i === 0 || fatta(NOTTI[i - 1].id) || fatta(N.id)); };
export const prossima = () => NOTTI.find(N => aperta(N) && !fatta(N.id)), dopoDi = id => { const N = NOTTI[NOTTI.indexOf(notte(id)) + 1]; return N?.id ? N.id : null; };
// il tocco su una notte: la prima volta si sceglie il nome, poi la scena, poi si gioca
export function racconta(id) { const N = notte(id), scena = () => Ca.recita(N.prima, { titolo: N.nome, ultimo: 'Giochiamo', scheda: C.scheda, fine: () => C.gioca(id) }); if (Ca.haNome()) scena(); else Ca.battezza({ scheda: C.scheda, fine: scena }); }
export function finale(P, vinta, poi) { const N = P.mis?.storia && P.mis; if (!N || !vinta) { poi(); return; } Ca.recita(N.epilogo, { titolo: N.vittoria, ultimo: 'Continua…', scheda: C.scheda, fine: poi }); }
su('pulito', () => { for (const N of NOTTI) N.scorda?.(); for (const q of volanti) { q.t = q.d; q.m.visible = false; } }); su('fine', () => { for (const b of [...cercati]) scorda(b); liberaOstaggio(); });
su('ferita', ({ P }) => { if (P.mis?.storia && P.vita > 0 && P.vita < P.max * .35 && !P.aiutoDetto) { P.aiutoDetto = true; di('Ehi! Non mollarmi proprio adesso!', 'triste', { urgente: true }); } });
su('stordito', () => { const P = C?.P(); if (P?.mis?.storia && !P.pugnoDetto) { P.pugnoDetto = true; di('Bel pugno! Ma allora io che ci sto a fare?', 'furba'); } });
export function passo(dt, P) { for (const q of volanti) { if (q.t >= q.d) continue; q.t += dt; const k = Math.min(1, q.t / q.d); q.m.position.lerpVectors(q.a, q.b, k); q.m.position.y += Math.sin(k * Math.PI) * .12; q.m.rotation.set(k * 14, k * 5, 0); if (k >= 1) q.m.visible = false; } P.mis?.dopoMostri?.(); }
