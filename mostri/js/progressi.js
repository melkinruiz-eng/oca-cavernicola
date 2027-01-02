// Quello che resta tra una partita e l'altra: record, monete, stelle, officina, album, sfida del giorno.
// Tutto sta nella chiave di sempre: le partite salvate vecchie ({ punti, ondata }) valgono ancora.
import { su } from './eventi.js';
const CHIAVE = 'mostri-in-casa', num = x => Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
const tabella = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) r[k] = num(o[k]); return r; };
// i giorni si contano su un calendario senza ora legale; una data che non esiste vale "mai aperto"
const quale = s => { const [a, m, g] = s.split('-').map(Number), d = new Date(Date.UTC(a, m - 1, g)); return d.getUTCMonth() === m - 1 && d.getUTCDate() === g ? d / 864e5 : NaN; };
const leggiGiorno = g => g && typeof g === 'object' && typeof g.data === 'string' && /^\d{4}-\d\d-\d\d$/.test(g.data) && quale(g.data) ? { data: g.data, fila: Math.max(1, Math.min(7, num(g.fila))), perdono: !!g.perdono } : null;
function leggi() {
  let r = null; try { r = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* memoria chiusa o rovinata: si riparte */ } if (!r || typeof r !== 'object') r = {};
  const s = r.sfida && typeof r.sfida === 'object' && typeof r.sfida.data === 'string' ? { data: r.sfida.data, punti: num(r.sfida.punti), ondata: num(r.sfida.ondata) } : null;
  const bacchetta = Math.min(3, num(r.bacchetta)); // il livello della bacchetta vinta alla strega: 0 = non ce l'ha
  const st = tabella(r.stelle), arrivo = [4, 7, 10].filter(x => num(r.ondata) > x).length; if (arrivo > (st.infinita || 0)) st.infinita = arrivo; // il vecchio record vale le sue stelle
  const album = tabella(r.album), rari = tabella(r.rari), testo = x => typeof x === 'string' ? x : '', im = r.imprese, imprese = im && typeof im === 'object' && typeof im.data === 'string' && Array.isArray(im.n) ? { data: im.data, n: [0, 1, 2].map(i => num(im.n[i])) } : null;
  const esperienza = 'esperienza' in r ? num(r.esperienza) : Math.min(200, Math.floor(Object.values(album).reduce((a, b) => a + b, 0) / 2)); // chi giocava gia' non parte da zero
  return { esperienza, compagna: testo(r.compagna).slice(0, 12), livello: num(r.livello), daVedere: !!r.daVedere, rari, imprese, indosso: { cappello: testo(r.indosso?.cappello), colore: testo(r.indosso?.colore) }, battuti: Array.isArray(r.battuti) ? r.battuti.filter(x => typeof x === 'string').slice(-40) : [], punti: num(r.punti), ondata: num(r.ondata), monete: num(r.monete), partite: num(r.partite), sfide: num(r.sfide), stelle: st, perse: tabella(r.perse), officina: tabella(r.officina), album, carte: tabella(r.carte), giorno: leggiGiorno(r.giorno), sfida: s, bacchetta };
}
export const dati = leggi();
export const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch { /* senza memoria i progressi durano finche' la pagina resta aperta */ } };
addEventListener('pagehide', salva); document.addEventListener('visibilitychange', () => { if (document.hidden) salva(); });
export const primaVolta = () => !dati.partite && !dati.punti;

// --- missioni: si aprono in ordine. Chi perde tre volte la stessa va avanti lo stesso
export const ORDINE = ['varchi', 'tesoro', 'buio', 'infinita', 'zombi', 'strega']; // la notte degli zombie e la strega sono aperte a tutti da subito
export const aperta = id => { const i = ORDINE.indexOf(id); if (i <= 0 || id === 'zombi' || id === 'strega' || dati.stelle[id]) return true; if (id === 'infinita' && dati.punti) return true; const p = ORDINE[i - 1]; return aperta(p) && (dati.stelle[p] > 0 || dati.perse[p] >= 3); };
export const consigliata = () => ORDINE.find(id => aperta(id) && !dati.stelle[id]) || ORDINE.find(id => (dati.stelle[id] || 0) < 3) || 'infinita';
export const stelleTotali = () => ORDINE.reduce((s, id) => s + (dati.stelle[id] || 0), 0);

// --- officina: solo monete guadagnate giocando
export const OFFICINA = {
  pistola: { nome: 'Pistola più cattiva', cosa: 'Danno della pistola +20%', costi: [40, 90, 190], fa: (P, l) => { P.forza.pistola = 1 + .2 * l; } },
  cuore: { nome: 'Cuore grande', cosa: '15 punti vita in più', costi: [50, 100, 200], fa: (P, l) => { P.vita = P.max += 15 * l; } },
  guanti: { nome: 'Guantoni', cosa: 'Il pugno fa più male e torna prima', costi: [30, 70, 140], fa: (P, l) => { P.pugno = 1 + l; P.pugnoOgni = 1.6 - .25 * l; } },
  caricatore: { nome: 'Tasche profonde', cosa: 'Caricatori +15%', costi: [40, 90, 170], fa: (P, l) => { P.cari = 1 + .15 * l; } },
  mitra: { nome: 'Mitra oliato', cosa: 'Danno del mitra +15%', costi: [50, 100, 200], fa: (P, l) => { P.forza.mitra = 1 + .15 * l; } },
  fucile: { nome: 'Fucile a pompa XL', cosa: 'Danno del fucile +15%', costi: [50, 100, 200], fa: (P, l) => { P.forza.fucile = 1 + .15 * l; } },
  bomba: { nome: 'Bomba di scorta', cosa: 'Una bomba in più a ogni partita', costi: [70, 180], fa: (P, l) => { P.bombe += l; } },
  zaino: { nome: 'Mitra nello zaino', get cosa() { return carta('mitra').liv ? 'Il mitra ce l\'hai già con le carte: qui fa il 15% di danno in più' : 'Cominci ogni partita già col mitra'; }, costi: [200], fa: P => { if (carta('mitra').liv) P.forza.mitra = (P.forza.mitra || 1) * 1.15; else P.armi.push('mitra'); } }, // mai sprecato: se il mitra c'e' gia', lo rinforza
};
export const livello = k => Math.min(dati.officina[k] || 0, OFFICINA[k].costi.length);
export const costo = k => OFFICINA[k].costi[livello(k)]; // niente = gia' al massimo
export function compra(k) { const c = costo(k); if (c === undefined || dati.monete < c) return false; dati.monete -= c; dati.officina[k] = livello(k) + 1; salva(); return true; }
export const siPuoComprare = () => Object.keys(OFFICINA).some(k => costo(k) <= dati.monete);
export const equipaggia = P => { for (const k in OFFICINA) { const l = livello(k); if (l) OFFICINA[k].fa(P, l); } for (const k in CARTE) { const { liv } = carta(k), b = bonus(k, liv); if (liv && !P.armi.includes(k)) P.armi.push(k); if (b) P.forza[k] = (P.forza[k] || 1) * (1 + b / 100); } };

// --- carte: i pezzi trovati nei forzieri fanno salire di livello le armi. Si salva solo il totale dei pezzi, il livello si ricava
export const CARTE = { pistola: { nome: 'Pistola', simbolo: 'Pistola', di: 'pistola' }, mitra: { nome: 'Mitra', simbolo: 'Mitra', di: 'mitra' }, fucile: { nome: 'Fucile a pompa', simbolo: 'Fucile a pompa', di: 'fucile' } };
const PASSI = [10, 20, 30, 40, 50], TUTTI = PASSI.reduce((a, b) => a + b, 0), PIU = 5;
export const bonus = (k, liv) => PIU * (k === 'pistola' ? liv : Math.max(0, liv - 1)); // in percento: per mitra e fucile il primo livello e' averli
// liv = livello, ha/serve = pezzi verso il prossimo, max = non sale piu'
export function carta(k, tot = dati.carte[k] || 0) { let ha = Math.min(tot, TUTTI), liv = 0; while (liv < PASSI.length && ha >= PASSI[liv]) ha -= PASSI[liv++]; const max = liv === PASSI.length; return { k, liv, max, ha: max ? 1 : ha, serve: max ? 1 : PASSI[liv], grado: liv ? `Livello ${liv}` : k === 'pistola' ? 'Livello base' : 'Da sbloccare' }; }
const scarse = () => Object.keys(CARTE).filter(k => !carta(k).max);
// da' n pezzi di un'arma a caso e prepara la carta del forziere. Niente = le armi sono tutte al massimo
export function pezzi(n) {
  const L = scarse(); if (!L.length) return null; const k = L[Math.floor(Math.random() * L.length)], prima = carta(k); dati.carte[k] = Math.min(TUTTI, (dati.carte[k] || 0) + n); const dopo = carta(k), sale = dopo.liv > prima.liv, manca = dopo.serve - dopo.ha, N = CARTE[k];
  return { nome: `${n} pezzi di ${N.di}`, simbolo: N.simbolo, cosa: dopo.max ? 'Livello massimo!' : `${manca === 1 ? 'Ne manca 1' : `Ne mancano ${manca}`} ${dopo.liv || k === 'pistola' ? `per il livello ${dopo.liv + 1}` : 'per sbloccarlo'}`, carta: { prima, dopo, festa: !sale ? '' : k !== 'pistola' && !prima.liv ? `${N.nome} sbloccato!` : `${N.nome} al livello ${dopo.liv}!`, poi: k !== 'pistola' && !prima.liv ? 'Lo hai da inizio partita.' : `Danno +${bonus(k, dopo.liv)}% con le carte.` } };
}

// --- rilancio: si paga, il premio si butta e arriva un altro forziere. Nella stessa ondata costa ogni volta il doppio
export const costoRilancio = P => 3 * 2 ** (P.rilanci || 0);
export function rilancia(P) { const c = costoRilancio(P); if (dati.monete < c) return false; dati.monete -= c; P.spese = (P.spese || 0) + c; P.rilanci = (P.rilanci || 0) + 1; salva(); return true; }

// --- forziere del giorno: sette giorni di fila, poi si ricomincia. Una settimana intera vale 33 monete e 17 pezzi
export const SETTIMANA = [{ monete: 3 }, { monete: 4 }, { pezzi: 3 }, { monete: 5 }, { monete: 6 }, { pezzi: 4 }, { monete: 15, pezzi: 10 }];
// pronto, quale giorno tocca (1-7), quanti gia' presi in questa fila, saltato, quando torna. Un giorno saltato si perdona, uno per settimana (perdonato). Conta la data piu' avanti mai vista: con l'orologio indietro si aspetta e basta
export function giorno() {
  const o = oggi(), g = dati.giorno; if (!g) return { pronto: true, tocca: 1, presi: 0 }; let d = quale(o) - quale(g.data); if (d < -31) { g.data = o; d = 0; salva(); } // orologio che era rimasto nel futuro: oggi niente, da domani si riprende
  if (d <= 0) { const [a, m, x] = g.data.split('-').map(Number); return { pronto: false, tocca: g.fila, presi: g.fila, torna: new Date(a, m - 1, x + 1) }; }
  if (d === 2 && !g.perdono && g.fila < 7) return { pronto: true, tocca: g.fila + 1, presi: g.fila, perdonato: true };
  return d === 1 ? { pronto: true, tocca: g.fila % 7 + 1, presi: g.fila % 7 } : { pronto: true, tocca: 1, presi: 0, saltato: g.fila > 1 && g.fila < 7 };
}
export function apriGiorno() {
  const { pronto, tocca, perdonato } = giorno(); if (!pronto) return null; const S = SETTIMANA[tocca - 1]; dati.giorno = { data: oggi(), fila: tocca, perdono: tocca > 1 && (perdonato || !!dati.giorno?.perdono) }; dati.esperienza += 10; const q = S.pezzi && pezzi(S.pezzi), n = (S.monete || 0) + (S.pezzi && !q ? S.pezzi : 0); dati.monete += n; salva(); const g = tocca === 7 ? 3 : tocca > 4 ? 1 : 0;
  if (q && n) q.carta.poi += ` E ${n} monete!`; return q ? { g, ...q, nome: n ? `${q.nome} e ${n} monete` : q.nome } : { g, nome: `${n} monete`, cosa: 'Da spendere in officina', simbolo: 'Monete' };
}

// --- monete e album durante la partita
// poche: l'officina si riempie piano, e il grosso sta nel forziere di fine missione. Un mostro su cinque lascia una moneta
const VALE = { ogni: 5, capo: 3, scoperta: 2, varco: 0, fase: 1, stella: 5, benvenuto: 15 };
export const guadagna = (P, n) => { dati.monete += n; P.monete += n; };
su('inizio', ({ P }) => { P.monete = 0; P.scoperti = []; });
su('morto', ({ m, P }) => { P.contati = (P.contati || 0) + 1; guadagna(P, m.T.capo ? VALE.capo : P.contati % VALE.ogni ? 0 : 1); if (!dati.album[m.tipo]) { P.scoperti.push(m.tipo); guadagna(P, VALE.scoperta); } dati.album[m.tipo] = (dati.album[m.tipo] || 0) + 1; });
su('varco-chiuso', ({ P }) => guadagna(P, VALE.varco));
su('ondata-finita', ({ P }) => { guadagna(P, VALE.fase); if (P.sfida?.vale) segnaSfida(P); salva(); });

// --- sfida del giorno: vale il primo tentativo, segnato appena si comincia
const due = n => String(n).padStart(2, '0');
export const oggi = (d = new Date()) => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
export const sfidaFatta = () => dati.sfida?.data === oggi();
export function apriSfida(P) { P.sfida.vale = !sfidaFatta(); if (P.sfida.vale) { dati.sfida = { data: P.sfida.data, punti: 0, ondata: 1 }; dati.sfide++; salva(); } }
const segnaSfida = P => { if (dati.sfida?.data === P.sfida.data) { dati.sfida.punti = P.punti; dati.sfida.ondata = P.ondata; } };

// chiude i conti e dice che cosa raccontare nella schermata finale
export function chiudi(P, { id, vinta, stelle }) {
  const novita = [], chiuse = ORDINE.filter(k => !aperta(k)), primaRec = dati.punti;
  if (id === 'sfida') { if (P.sfida.vale) { segnaSfida(P); P.forziere = true; } else if (P.sfida.amico && P.superate > 2) P.forziere = true; }
  else {
    const prima = dati.stelle[id] || 0; if (stelle > prima) { dati.stelle[id] = stelle; guadagna(P, (stelle - prima) * VALE.stella); }
    if (vinta || id === 'infinita' && P.superate > 2) P.forziere = true; if (!vinta && !prima) dati.perse[id] = (dati.perse[id] || 0) + 1;
    if (id === 'infinita' && P.punti > dati.punti) { dati.punti = P.punti; dati.ondata = P.ondata; if (primaRec) novita.push({ che: 'record', testo: 'Nuovo record!' }); }
  }
  dati.partite++; if (dati.partite === 1 && !primaRec && dati.monete + (P.spese || 0) < VALE.benvenuto) guadagna(P, VALE.benvenuto - dati.monete - (P.spese || 0));
  for (const k of chiuse) if (aperta(k)) novita.push({ che: 'missione', id: k }); for (const t of P.scoperti) novita.push({ che: 'mostro', id: t });
  salva(); return novita;
}
// che cosa c'e' nel forziere finale: poche monete, ogni tanto parecchie, e una volta ogni tanto un pezzo d'officina regalato. Due volte su cinque, al posto delle monete, pezzi di un'arma
export function forziere(P) {
  const c = Math.random(), g = c < .6 ? 0 : c < .86 ? 1 : c < .96 ? 2 : 3, libere = Object.keys(OFFICINA).filter(k => costo(k) !== undefined); P.forziere = false;
  if (Math.random() < .4) { const [a, b] = [[3, 4], [5, 7], [9, 11], [16, 16]][g], q = pezzi(a + Math.floor(Math.random() * (b - a + 1))); if (q) { salva(); return { g, ...q }; } }
  if (g === 3 && libere.length) { const k = libere.sort((a, b) => costo(a) - costo(b))[Math.floor(Math.random() * Math.min(3, libere.length))]; dati.officina[k] = livello(k) + 1; salva(); return { g, nome: OFFICINA[k].nome, cosa: 'Pezzo d\'officina regalato! ' + OFFICINA[k].cosa, simbolo: 'Officina' }; }
  const [a, b] = [[4, 7], [10, 15], [22, 30], [60, 60]][g], n = a + Math.floor(Math.random() * (b - a + 1)); guadagna(P, n); salva(); return { g, nome: `${n} monete`, cosa: 'Da spendere in officina', simbolo: 'Monete' };
}
