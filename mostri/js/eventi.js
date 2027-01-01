// Bacheca del gioco: main.js annuncia cosa succede, gli altri moduli ascoltano senza doversi conoscere.
// inizio {P} · ondata {n,P} · varco {v} · nasce {m} · sparo {arma} · colpito {m,centro} · morto {m,P,ultimo} · ferita {danno,P} · ondata-finita {n,P} · fine {P,vinta} · menu {} · bomba {P} · bussa {v} (un colpo da dietro il muro) · sfonda {v} (il muro cede)
// in due (duo.js): caduto {P} · rialzato {salvato,P} · salvato {P} · dispetto {k,t} · fine porta anche duo: "Insieme" o "Sfida"
// mostri: annuncio {v,tipo,spalle,fra} (si sente ma non si vede ancora) · beccato {m} (colpito mentre spia) · rientrato {m,perche} · parato {m} · stordito {m} · svanito {m} · finta {m} · sdoppia {m,piccoli} · rubato {m,colpi} · ripreso {m} · alle-spalle {m} · capo-fase {m,fase} · colpito ha anche {critico,danno}
// pulito {}: si sgombera la scena (nuova partita, menu, mappa)
// missioni: varco-chiuso {P,v,madre} · tesoro {vita,P} quando lo mordono · vittoria {P,id,stelle} subito prima di fine. Li' ondata.n e' la difficolta', la fase e' P.fase
const chi = {};
export const su = (n, f) => { (chi[n] ||= []).push(f); return () => { chi[n] = chi[n].filter(x => x !== f); }; };
export const annuncia = (n, d = {}) => { for (const f of chi[n] || []) { try { f(d); } catch (e) { console.error(n, e); } } };
// tempo.scala: 1 = normale, .25 = rallentatore. Rallenta mostri ed effetti, non la mira
export const tempo = { scala: 1 };
