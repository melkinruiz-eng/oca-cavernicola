// La regia: chi arriva, da dove, con quale ritmo e con quale annuncio. Tutto lo stato sta dentro la partita P.
import * as M from './mostri.js';
import * as W from './mondo.js';
import { CREPA, varchi as aperti, fissa } from './varchi.js';
import * as Pi from './pianta.js';
import { suona } from './suoni.js';
import { annuncia, tempo } from './eventi.js';
import { sorte, RARI } from './rari.js';
const ENTRA = [['greendemon', 1, 5], ['ghost', 1, 4], ['bat', 2, 4], ['crab', 3, 4], ['skull', 4, 4], ['alien', 5, 3], ['cthulhu', 6, 3], ['demon', 7, 3], ['zombi', 2, 4], ['zombina', 3, 3]]; // [chi, da quale ondata, quanto spesso]
const caso = a => a[Math.floor(Math.random() * a.length)], TAU = Math.PI * 2, giro = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, angolo = p => Math.atan2(p.x, -p.z);
// l'ondata e' fatta di gruppi: due piccoli, poi un picco da direzioni opposte, poi si respira
const grande = (n, i) => i % 3 === 2 ? 2 + Math.min(4, Math.floor(n / 2)) : 1 + Math.min(2, Math.floor((n + (i % 3)) / 4));
export function prepara(P) {
  const n = P.ondata, sacco = [], quanti = n === 1 ? 6 : Math.min(28, 5 + n * 2); for (const [k, da, q] of ENTRA) if (n >= da) for (let i = 0; i < q; i++) sacco.push(k);
  P.coda = []; for (let i = 0; i < quanti; i++) P.coda.push(caso(sacco));
  const nuovo = ENTRA.filter(e => e[1] === n).map(e => e[0]); if (n === 1) P.coda[0] = 'greendemon', P.coda[1] = 'ghost'; else if (nuovo.length) { P.coda[0] = nuovo[0]; P.coda[3] = nuovo[1] || nuovo[0]; } // chi debutta entra per primo e da solo
  const capo = n % 5 === 0 ? ['cyclops', 'strega', 'yellowdragon'][(n / 5 - 1) % 3] : ''; if (capo) { P.coda.length = Math.round(P.coda.length * (n < 10 ? .5 : .6)); P.coda.splice(3, 0, capo); }
  avvia(P, P.coda); return capo;
}
// tutto pronto per una nuova ondata o fase. pool = chi puo' arrivare
export function avvia(P, pool) {
  const n = P.ondata; P.gruppo = 0; P.resta = 1; P.lato = null; P.arrivi = []; P.attesa = n === 1 ? .9 : 1.2; P.fiato = false; P.nati = 0; P.dopoSpia = null; P.spie = 0; P.visti ||= new Set(); P.svelti = [.7, .85][n - 1] ?? Math.min(1.35, .95 + (n - 3) * .035); P.grinta = [.5, .7, .85, .9, .85][n - 1] ?? Math.min(1.5, 1 + (n - 3) * .04);
  const conta = {}; for (const t of [...P.coda, ...pool]) conta[t] = (conta[t] || 0) + 1; for (const t in conta) M.prepara(t, Math.min(M.TIPI[t].capo ? 1 : t === 'greendemon' && n > 1 ? 6 : 3, conta[t] * 3));
}
// sceglie il varco: quello segnato piu' vicino alla direzione voluta, oppure uno strappo nuovo
// gli zombie vengono solo da sottoterra: da una tomba gia' aperta li' vicino, oppure da una nuova che spunta dove c'e' posto
function scegliTomba(ang) {
  const lontana = v => Math.hypot(v.pos.x, v.pos.z), tombe = aperti.filter(v => v.tipo === 'tomba'), libere = tombe.filter(v => !v.occupato && !M.vivi.some(m => m.varco === v && m.stato === 'esce') && v.eta > CREPA && v.vita > 1 && lontana(v) > 1.3 && lontana(v) < 6);
  if (libere.length && (tombe.length > 2 - (Pi.taglia() < 0) || Math.random() < .65)) { libere.sort((a, b) => Math.abs(giro(angolo(a.pos) - ang)) - Math.abs(giro(angolo(b.pos) - ang))); if (tombe.length > 2 - (Pi.taglia() < 0) || Math.abs(giro(angolo(libere[0].pos) - ang)) < 1.5) return libere[0]; }
  let d; for (let i = 0; i < 14; i++) { d = W.varcoACaso(ang + (i % 2 ? 1 : -1) * i * .22, 'tomba'); if (aperti.every(v => Math.hypot(v.pos.x - d.pos.x, v.pos.z - d.pos.z) > 1.7 || v.tipo === 'soffitto' || !v.m.visible && v.eta >= 0)) break; } return W.nuovoVarco(d);
}
// stanza chiusa: si esce solo dai varchi che ci sono gia', e quelli nuovi (una tomba, la buca di un gigante) restano li' per tutta la partita
function scegliFisso(T, ang, varchi, lontanoDa, imposto) {
  if (imposto?.m && (!T.tomba || imposto.tipo === 'tomba')) return imposto; const meno = (L, f) => L.reduce((b, v) => { const x = f(v); return !b || x < b.x ? { v, x } : b; }, null)?.v, fila = v => (v.occupato ? 3 : 0) + (v.pronto || 0) + P_(v), P_ = v => M.vivi.some(m => m.varco === v && m.stato === 'esce') ? 2 : 0;
  if (T.tomba) { const t = aperti.filter(v => v.tipo === 'tomba' && v.fisso && v.m.visible), q = t.length < 2 && (t.every(v => fila(v) > 1) || Math.random() < .4) && Pi.posto('tomba', aperti, { ang }); return q ? fissa(q) : meno(t, v => fila(v) + Math.random()) || fissa(W.varcoACaso(ang, 'tomba')); }
  if (T.capo && !T.strega) { const g = aperti.find(v => v.gigante), q = !g && Pi.posto('pavimento', aperti, { ang, lontano: 1.9 }); if (g) return g; if (q) { const v = fissa(q); v.gigante = true; v.m.scale.multiplyScalar(1.7); return v; } }
  const L = varchi.length ? varchi : aperti.filter(v => v.fisso && v.tipo !== 'tomba' && !v.gigante); for (const v of L) v.m.visible = true;
  return meno(L, v => fila(v) + Math.abs(giro(angolo(v.pos) - ang)) + Math.random() * .9 + (Math.hypot(v.pos.x, v.pos.z) < 1.1 ? 3 : 0) + (lontanoDa && v.pos.distanceTo(lontanoDa) < .8 ? 2 : 0)) || fissa(W.varcoACaso(ang, 'muro'));
}
function scegliVarco(T, ang, varchi, n, lontanoDa, imposto) {
  if (Pi.fissa()) return scegliFisso(T, ang, varchi, lontanoDa, imposto);
  if (T.tomba && imposto?.tipo !== 'tomba') return scegliTomba(ang);
  if (imposto?.m) return imposto; if (imposto) { const v = W.nuovoVarco(imposto); if (T.capo) v.m.scale.multiplyScalar(1.7); return v; } // lo decide la missione
  if (!T.capo && Math.random() < .35) { const q = Pi.daMobile(ang, aperti); if (q) return W.nuovoVarco(q); } // dietro il divano, dentro l'armadio
  const liberi = varchi.filter(v => { const r = Math.hypot(v.pos.x, v.pos.z); return !v.pronto && !v.occupato && r > 1.2 && r < 7 && !(lontanoDa && v.pos.distanceTo(lontanoDa) < .8); }); let v = null;
  if (liberi.length && !T.capo && Math.random() < (Pi.attiva() ? .6 : .75)) { let b = 9; for (const q of liberi) { const d = Math.abs(giro(angolo(q.pos) - ang)) + Math.random() * .9; if (d < b) { b = d; v = q; } } }
  if (v) return v; const c = Math.random(), d = W.varcoACaso(ang, T.capo ? 'pavimento' : n === 1 ? c < .3 ? 'pavimento' : 'muro' : c < .34 ? 'pavimento' : c < .56 ? 'soffitto' : 'muro'); if (T.capo && !d.casa) { d.pos.multiplyScalar(3.9 / Math.hypot(d.pos.x, d.pos.z)); d.pos.y = W.PAV; }
  if (d.tipo === 'muro' && !d.casa) { const r = Math.hypot(d.pos.x, d.pos.z), k = Math.min(r, 4.2) / r; d.pos.x *= k; d.pos.z *= k; } // piu' in la' sparirebbe dietro il muro della stanza finta
  v = W.nuovoVarco(d); if (T.capo) v.m.scale.multiplyScalar(1.7); return v;
}
// si sente prima di vederlo: bussa ai muri, zampetta su soffitto e pavimento, ridacchia. Alle spalle l'anticipo e' maggiore
function chiama(P, K, extra) {
  const spia_ = P.dopoSpia, tipo = extra ? extra.tipo : P.coda[P.arrivi.filter(a => !a.extra).length], T = M.TIPI[tipo], n = P.ondata, yaw = Math.atan2(K.dir.x, -K.dir.z), picco = P.gruppo % 3 === 2, primo = !P.nati && !P.arrivi.length; let ang;
  if (extra) ang = extra.ang; else if (spia_) ang = n === 1 ? yaw + (giro(angolo(spia_.pos) - yaw) > 0 ? -1 : 1) * (.25 + Math.random() * .4) : angolo(spia_.pos) + (Math.random() < .5 ? -1 : 1) * (1 + Math.random() * 1.4);
  else { if (P.lato == null) P.lato = n === 1 ? yaw + (primo ? (Math.random() - .5) * .3 : (Math.random() - .5) * 1.7) : yaw + (Math.random() * 2 - 1) * (n === 2 ? 1.6 : Math.PI); // di fronte all'inizio, poi da qualunque parte
    ang = P.lato + (Math.random() - .5) * .7; if (picco && P.resta % 2 && n > 1) ang = P.lato + (n === 2 ? Math.sign(giro(yaw - P.lato) || 1) * 1.7 : Math.PI + (Math.random() - .5) * .6); }
  const v = extra?.v || scegliVarco(T, ang, K.varchi, n, spia_?.pos, K.dove(T)), spalle = Math.abs(giro(angolo(v.pos) - yaw)) > 1.05, prima = extra?.fra ?? (T.capo ? 1.6 : spalle ? 1.6 : 1); let t = prima; if (v.occupato) t = Math.max(t, ...P.arrivi.filter(a => a.v === v).map(a => a.t + .8)); if (spalle && !extra?.v) for (const a of P.arrivi) if (a.spalle && Math.abs(a.t - t) < 1) t = a.t + 1;
  const spia = !extra && !spia_ && !T.capo && (primo && n === 1 || P.spie < 1 + n / 2 && Math.random() < .3) ? n === 1 ? 2.6 : 1.9 : 0; if (spia) P.spie++;
  v.occupato = true; if (v.nuovo) { v.nuovo = false; v.eta = CREPA - t; } else if (!v.fisso) { if (v.tipo === 'tomba' && v.eta > CREPA) v.vita = Math.max(v.vita, 5 + t); else { v.eta = CREPA - t; v.vita = (v.tipo === 'tomba' ? 8 : 3) + t; } } P.arrivi.push({ tipo, v, t, spalle, spia, vita: extra ? extra.vita || 0 : spia_?.vita || 0, raro: !extra && !!spia_?.raro, oro: !!extra?.oro, extra: !!extra, piccolo: !!extra?.piccolo, polvere: 0 });
  const p = K.orecchio(v.pos), voce = Math.min(1.5, .95 / T.alt); if (T.capo) suona('ruggito', p); else if (spia_ && !extra) suona('passetti', K.orecchio(spia_.pos), p); else if (extra?.v) suona('verso', p, 'stridulo'); else if (v.tipo === 'tomba') suona('lapide', p); else if (Math.random() < .25 && n > 1) suona('risatina', p, voce); else suona(v.tipo === 'muro' || v.tipo === 'porta' ? 'bussa' : 'passetti', p);
  if (v.mobile && !P.visti.has(v.mobile.tipo) && K.avviso(v.mobile.K.detto, '', 1.3, true)) P.visti.add(v.mobile.tipo);
  annuncia('annuncio', { v, tipo, spalle, fra: t }); if (!extra) P.dopoSpia = null;
}
function nato(P, K, a) {
  const { v, tipo, spia } = a; v.occupato = P.arrivi.some(x => x.v === v); if (!a.extra) { const i = P.coda.indexOf(tipo); if (i < 0) { if (!v.fisso) v.vita = Math.min(v.vita, .3); return; } P.coda.splice(i, 1); } P.nati++; const n = P.ondata, T = M.TIPI[tipo];
  const raro = a.oro ? RARI.oro[1] : a.raro || !a.extra && !T.capo && sorte(P, tipo) ? RARI[tipo][1] : null, m = M.nasce(tipo, v, (raro && !a.oro ? 1.5 : 1) * (a.extra ? 1 : 1 + Math.max(0, n - 4) * .09) * (P.duri || 1), { spia, piccolo: a.piccolo, vita: a.vita, raro, oro: a.oro, vm: T.capo ? 1 : P.svelti, dm: P.grinta, divide: n > 1 }); if (a.vita) m.max = Math.max(m.max, a.vita); P.mis?.nato?.(P, m);
  suona('varco', K.orecchio(v.pos)); annuncia('varco', { v }); annuncia('nasce', { m });
  if (spia && !P.visti.has('spia')) { if (K.avviso('Ti spia!', 'Colpiscilo prima che si nasconda', 2.2, true)) P.visti.add('spia'); } else if (T.dritto && !a.piccolo && !P.visti.has(tipo) && (n > 1 || tipo !== 'greendemon')) { if (K.avviso(T.nome + (T.capo ? '!' : ''), T.dritto, 2.4, !T.capo)) P.visti.add(tipo); } else if (T.capo) K.avviso(T.nome + '!', '', 1.6);
}
export function rientra(P, m, perche) { // e' tornato nel varco: ricompare da un'altra parte
  if (m.oro) { annuncia('dorato-via', { m }); return; } const i = P.arrivi.filter(a => !a.extra).length; P.coda.splice(i, 0, m.tipo); P.dopoSpia = { pos: m.pos.clone(), vita: m.vita, raro: m.raro }; if (P.resta <= 0) P.resta = 1; else P.resta++; P.attesa = Math.min(Math.max(P.attesa, .3), .5); annuncia('rientrato', { m, perche });
}
export const manda = (P, K, x) => chiama(P, K, x); // qualcuno fuori programma, da un varco preciso: le storie
export function dorato(P, K, { vita }) { chiama(P, K, { tipo: 'greendemon', oro: true, vita, ang: Math.atan2(K.dir.x, -K.dir.z) + (Math.random() - .5) * .9 }); }
// un pipistrello della strega, da un buco preciso
export function pipistrello(P, K, v, fra = .35) { chiama(P, K, { tipo: 'bat', v, fra, ang: angolo(v.pos) }); }
export function evoca(P, K, m) { const a = angolo(m.pos), t = m.tipo === 'cyclops' ? 'greendemon' : 'bat'; for (const l of [-1, 1]) chiama(P, K, { tipo: t, piccolo: t === 'greendemon', ang: a + l * (.7 + .5 * m.atto) }); }
// un passo della regia. Vero quando l'ondata e' finita. K = { dir, varchi, orecchio, avviso }
export function passo(P, dt, K) {
  dt *= tempo.scala; for (let i = P.arrivi.length; i--;) { const a = P.arrivi[i]; a.t -= dt; if ((a.polvere -= dt) <= 0) { a.polvere = .28; W.schizza(a.v.pos, a.v.fisso ? 0xb6f000 : 0xb8ad9c, 3, 1.1, .016); } if (a.t <= 0) { P.arrivi.splice(i, 1); nato(P, K, a); } }
  let vivi = 0, capo = false; for (const m of M.vivi) if (m.stato !== 'muore') { vivi++; capo ||= !!m.T.capo; } const arrivi = P.arrivi.length, fuoriCoda = P.arrivi.filter(a => a.extra).length, restano = P.coda.length - (arrivi - fuoriCoda), n = P.ondata; P.attesa -= dt;
  if (restano > 0) {
    if (!vivi && !arrivi && P.nati) P.attesa = Math.min(P.attesa, P.mis ? .3 : P.fiato ? .8 : .15); // campo vuoto: non si aspetta
    const inizio = P.resta === grande(n, P.gruppo) || !P.nati, posto = vivi + arrivi < (capo ? 3 : Math.max(2, Math.min(7, 2 + Math.ceil(n / 2)) + Pi.taglia()));
    if (P.attesa <= 0 && posto && !(P.fiato && inizio && vivi > 1 && P.attesa > -7)) { K.seme(() => chiama(P, K)); const r = K.ritmo(); if (r) { P.attesa = r; P.resta = 1; P.fiato = false; } else if (--P.resta > 0) { P.attesa = .75; P.fiato = false; } else { const picco = P.gruppo % 3 === 2; P.gruppo++; P.resta = grande(n, P.gruppo); P.lato = null; P.fiato = picco; P.attesa = picco ? 2 : Math.max(1, 2.8 - n * .2); } }
    return false;
  }
  return !P.coda.length && !arrivi && !M.vivi.length;
}
