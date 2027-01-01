// La sfida a un amico: si gioca una partita con mostri e regola decisi da un seme, poi si manda un collegamento. Chi lo apre trova gli stessi mostri e il punteggio da battere.
import { dati, salva, guadagna } from './progressi.js';
import { TUTTE_REGOLE } from './missioni.js';
import { esperienza, VALE } from './livelli.js';
import { suona } from './suoni.js';
const LETTERE = 'abcdefghjkmnpqrstuvwxyz23456789', PREMIO = 3; let adesso = null; // la partita scelta: { seme, regola, punti, ondata } con punti 0 se la si sta lanciando
export const partita = () => adesso, scegli = q => { adesso = q; };
export const nuova = () => ({ seme: Array.from({ length: 6 }, () => LETTERE[Math.floor(Math.random() * LETTERE.length)]).join(''), regola: Math.floor(Math.random() * TUTTE_REGOLE.length), punti: 0, ondata: 0 });
export const sfida = q => ({ data: q.seme, regola: TUTTE_REGOLE[q.regola], vale: false, amico: q });
// --- il collegamento: seme_regola_punti_ondata
const buono = t => { const m = /^([a-z0-9-]{4,12})_(\d{1,2})_(\d{1,8})_(\d{1,2})$/.exec(t || ''); return m && +m[2] < TUTTE_REGOLE.length && +m[3] > 0 ? { seme: m[1], regola: +m[2], punti: +m[3], ondata: +m[4] } : null; };
export const ricevuta = () => buono(new URLSearchParams(location.search).get('batti'));
export function dimentica() { const u = new URL(location.href); if (!u.searchParams.has('batti')) return; u.searchParams.delete('batti'); try { history.replaceState(null, '', u); } catch { /* pagina chiusa in un riquadro */ } }
// dentro Claude e dentro l'app l'indirizzo della pagina non si puo' aprire da fuori
export const siManda = () => /^https?:$/.test(location.protocol) && !window.claude && !/claude/.test(location.hostname);
function indirizzo(q) { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('batti', `${q.seme}_${q.regola}_${q.punti}_${q.ondata}`); return u.href; }
export async function manda(q, b) {
  const url = indirizzo(q), text = `Ho fatto ${q.punti.toLocaleString('it')} punti a Mostri in casa. Stessi mostri per te: battimi!`; suona('tasto'); try { if (navigator.share) { await navigator.share({ title: 'Mostri in casa', text, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const era = b.textContent; try { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = 'Copiato! Incollalo in un messaggio'; } catch { b.textContent = 'Non riesco a copiare il link'; } setTimeout(() => { b.textContent = era; }, 2600);
}
// che cosa mandare dopo una partita: quella appena fatta, della sfida del giorno o di quella con l'amico
export const daMandare = P => ({ seme: P.sfida.data, regola: TUTTE_REGOLE.indexOf(P.sfida.regola), punti: P.punti, ondata: P.ondata });
// fine partita contro un punteggio: chi lo batte prende qualcosa, ma una volta sola per ogni sfida
export function esito(P) { const q = P.sfida?.amico; if (!q?.punti) return null; const vinta = P.punti > q.punti, chiave = `${q.seme}_${q.punti}`; let premio = 0; if (vinta && !dati.battuti.includes(chiave)) { dati.battuti = [...dati.battuti, chiave].slice(-40); premio = PREMIO; guadagna(P, PREMIO); esperienza(VALE.amico); salva(); } return { vinta, loro: q.punti, manca: q.punti - P.punti, premio }; }
