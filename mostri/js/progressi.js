// Quello che resta tra una partita e l'altra: record, monete, stelle, officina, album, sfida del giorno.
// Tutto sta nella chiave di sempre: le partite salvate vecchie ({ punti, ondata }) valgono ancora.
import { su } from './eventi.js';
const CHIAVE = 'mostri-in-casa', num = x => Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
const tabella = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o)) r[k] = num(o[k]); return r; };
function leggi() {
  let r = null; try { r = JSON.parse(localStorage.getItem(CHIAVE)); } catch { /* memoria chiusa o rovinata: si riparte */ } if (!r || typeof r !== 'object') r = {};
  const s = r.sfida && typeof r.sfida === 'object' && typeof r.sfida.data === 'string' ? { data: r.sfida.data, punti: num(r.sfida.punti), ondata: num(r.sfida.ondata) } : null;
  const bacchetta = Math.min(3, num(r.bacchetta)); // il livello della bacchetta vinta alla strega: 0 = non ce l'ha
  const st = tabella(r.stelle), arrivo = [4, 7, 10].filter(x => num(r.ondata) > x).length; if (arrivo > (st.infinita || 0)) st.infinita = arrivo; // il vecchio record vale le sue stelle
  return { punti: num(r.punti), ondata: num(r.ondata), monete: num(r.monete), partite: num(r.partite), sfide: num(r.sfide), stelle: st, perse: tabella(r.perse), officina: tabella(r.officina), album: tabella(r.album), sfida: s, bacchetta };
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
  zaino: { nome: 'Mitra nello zaino', cosa: 'Cominci ogni partita già col mitra', costi: [200], fa: P => { P.armi.push('mitra'); } },
};
export const livello = k => Math.min(dati.officina[k] || 0, OFFICINA[k].costi.length);
export const costo = k => OFFICINA[k].costi[livello(k)]; // niente = gia' al massimo
export function compra(k) { const c = costo(k); if (c === undefined || dati.monete < c) return false; dati.monete -= c; dati.officina[k] = livello(k) + 1; salva(); return true; }
export const siPuoComprare = () => Object.keys(OFFICINA).some(k => costo(k) <= dati.monete);
export const equipaggia = P => { for (const k in OFFICINA) { const l = livello(k); if (l) OFFICINA[k].fa(P, l); } };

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
  if (id === 'sfida') { if (P.sfida.vale) { segnaSfida(P); P.forziere = true; } }
  else {
    const prima = dati.stelle[id] || 0; if (stelle > prima) { dati.stelle[id] = stelle; guadagna(P, (stelle - prima) * VALE.stella); }
    if (vinta || id === 'infinita' && P.superate > 2) P.forziere = true; if (!vinta && !prima) dati.perse[id] = (dati.perse[id] || 0) + 1;
    if (id === 'infinita' && P.punti > dati.punti) { dati.punti = P.punti; dati.ondata = P.ondata; if (primaRec) novita.push({ che: 'record', testo: 'Nuovo record!' }); }
  }
  dati.partite++; if (dati.partite === 1 && !primaRec && dati.monete < VALE.benvenuto) guadagna(P, VALE.benvenuto - dati.monete);
  for (const k of chiuse) if (aperta(k)) novita.push({ che: 'missione', id: k }); for (const t of P.scoperti) novita.push({ che: 'mostro', id: t });
  salva(); return novita;
}
// che cosa c'e' nel forziere finale: quasi sempre poche monete, ogni tanto parecchie, e una volta ogni tanto un pezzo d'officina regalato
export function forziere(P) {
  const c = Math.random(), g = c < .6 ? 0 : c < .86 ? 1 : c < .96 ? 2 : 3, libere = Object.keys(OFFICINA).filter(k => costo(k) !== undefined); P.forziere = false;
  if (g === 3 && libere.length) { const k = libere.sort((a, b) => costo(a) - costo(b))[Math.floor(Math.random() * Math.min(3, libere.length))]; dati.officina[k] = livello(k) + 1; salva(); return { g, nome: OFFICINA[k].nome, cosa: 'Pezzo d\'officina regalato! ' + OFFICINA[k].cosa, simbolo: 'Officina' }; }
  const [a, b] = [[4, 7], [10, 15], [22, 30], [60, 60]][g], n = a + Math.floor(Math.random() * (b - a + 1)); guadagna(P, n); salva(); return { g, nome: `${n} monete`, cosa: 'Da spendere in officina', simbolo: 'Monete' };
}
