// Tre imprese al giorno, uguali per tutti: una facile, una media, una difficile. Si contano da sole giocando e il premio arriva subito.
import { dati, salva, oggi, guadagna, pezzi } from './progressi.js';
import { esperienza, VALE } from './livelli.js';
import { conSeme } from './missioni.js';
import { su, annuncia } from './eventi.js';
const FACILI = { mostri: [30, 'Sconfiggi 30 mostri'], bat: [8, 'Sconfiggi 8 pipistrelli'], ghost: [8, 'Sconfiggi 8 fantasmi'], greendemon: [12, 'Sconfiggi 12 Cornini'], ondate: [5, 'Supera 5 ondate o fasi'] },
  MEDIE = { critici: [12, 'Colpisci 12 volte il punto giallo'], beccati: [3, 'Becca 3 mostri mentre ti spiano'], storditi: [5, 'Stordisci 5 mostri con il pugno'], zombi: [10, 'Sconfiggi 10 zombie'], intatta: [1, 'Supera un\'ondata senza farti toccare'], crab: [5, 'Sconfiggi 5 granchi'] },
  DURE = { capo: [1, 'Sconfiggi un gigante'], serie: [8, 'Fai una serie di 8 mostri'], vittoria: [1, 'Finisci una missione'], sfida: [1, 'Gioca la sfida del giorno'], stelle: [1, 'Finisci una missione con tre stelle'], skull: [6, 'Sconfiggi 6 teschi'] };
const GRUPPI = [[FACILI, { monete: 2 }], [MEDIE, { monete: 3 }], [DURE, { pezzi: 2 }]];
const scelte = {}, diOggi = data => scelte[data] ||= conSeme(`imprese/${data}`, () => GRUPPI.map(([G, premio]) => { const k = Object.keys(G), id = k[Math.floor(Math.random() * k.length)]; return { id, quanti: G[id][0], testo: G[id][1], premio }; }));
function conto() { const o = oggi(); if (dati.imprese?.data !== o) dati.imprese = { data: o, n: [0, 0, 0] }; return dati.imprese.n; }
export const imprese = () => { const n = conto(); return diOggi(oggi()).map((q, i) => ({ ...q, n: Math.min(n[i], q.quanti), fatta: n[i] >= q.quanti })); };
export const fatte = () => imprese().filter(q => q.fatta).length;
// q = di quanto, oppure fino a dove (massimo) per le serie
function avanza(P, id, q = 1, massimo = false) {
  const n = conto(), L = diOggi(oggi()), i = L.findIndex(x => x.id === id); if (i < 0 || n[i] >= L[i].quanti) return; const x = L[i], era = n[i]; n[i] = Math.min(x.quanti, massimo ? Math.max(era, q) : era + q); if (n[i] !== era) (P.mosse ||= new Set()).add(i); if (n[i] < x.quanti) return;
  const c = x.premio.pezzi && pezzi(x.premio.pezzi), m = x.premio.monete || (c ? 0 : 3); if (m) guadagna(P, m); esperienza(VALE.impresa); const tre = n.every((v, j) => v >= L[j].quanti); if (tre) esperienza(VALE.trino); salva();
  const fatta = { testo: x.testo, premio: c ? c.nome : `+${m} monete`, tre }; (P.compiute ||= []).push(fatta); annuncia('impresa', { P, ...fatta });
}
su('morto', ({ m, P }) => { avanza(P, 'mostri'); avanza(P, m.tipo === 'zombina' ? 'zombi' : m.tipo); if (m.T.capo) avanza(P, 'capo'); avanza(P, 'serie', P.combo, true); });
su('ondata', ({ P }) => { P.toccato = false; }); su('ferita', ({ P }) => { P.toccato = true; }); su('ondata-finita', ({ P }) => { avanza(P, 'ondate'); if (!P.toccato) avanza(P, 'intatta'); });
let C = null; export const collega = c => { C = c; }; // C.P() = la partita in corso
const conP = f => x => { const P = C?.P(); if (P) f(P, x); };
su('colpito', conP((P, { critico }) => { if (critico) avanza(P, 'critici'); })); su('beccato', conP(P => avanza(P, 'beccati'))); su('stordito', conP((P, { m }) => { if (!m.T.capo) avanza(P, 'storditi'); }));
su('inizio', ({ P }) => { if (P.sfida && !P.sfida.amico) avanza(P, 'sfida'); }); su('vittoria', ({ P, stelle }) => { avanza(P, 'vittoria'); if (stelle >= 3) avanza(P, 'stelle'); });
