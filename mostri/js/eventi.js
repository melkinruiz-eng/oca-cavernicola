// Bacheca del gioco: main.js annuncia cosa succede, gli altri moduli ascoltano senza doversi conoscere.
// inizio {P} · ondata {n,P} · varco {v} · nasce {m} · sparo {arma} · colpito {m,centro} · morto {m,P,ultimo} · ferita {danno,P} · ondata-finita {n,P} · fine {P,vinta} · menu {}
// missioni: varco-chiuso {P,v,madre} · tesoro {vita,P} quando lo mordono · vittoria {P,id,stelle} subito prima di fine. Li' ondata.n e' la difficolta', la fase e' P.fase
const chi = {};
export const su = (n, f) => { (chi[n] ||= []).push(f); return () => { chi[n] = chi[n].filter(x => x !== f); }; };
export const annuncia = (n, d = {}) => { for (const f of chi[n] || []) { try { f(d); } catch (e) { console.error(n, e); } } };
// tempo.scala: 1 = normale, .25 = rallentatore. Rallenta mostri ed effetti, non la mira
export const tempo = { scala: 1 };
