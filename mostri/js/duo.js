// Gioco in due: due telefoni collegati direttamente (WebRTC, presentati da PeerJS con un codice).
// I due telefoni NON conoscono la stessa mappa della casa: ognuno ha i suoi mostri. In comune ci sono punti, cuori, ondate, vita dei giganti e dispetti.
// Ogni telefono manda di continuo tutto il suo stato in un solo messaggio, con contatori che crescono soltanto: se un messaggio si perde
// o il collegamento cade, il messaggio dopo rimette a posto le cose senza doppioni.
import { aggancia as tastierina } from './tastiera.js';
import { vibra } from './vibra.js';
import * as THREE from 'three';
import { su, annuncia } from './eventi.js';
import { suona } from './suoni.js';
const $ = s => document.querySelector(s), ora = () => performance.now(), PROVA = new URLSearchParams(location.search).has('prova');
const NOME = 'mostri-in-casa-', LETTERE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LUNGO = 5; // niente lettere che si confondono a voce o scritte
const SOLITO = { cuori: 3, salva: 15, bolle: 5, sfida: 180, caduta: 5, quota: .6 }, INSIEME = 0, SFIDA = 1, MODI = ['Insieme', 'Sfida'];
const DISPETTI = ['mostro', 'melma', 'buio'], DETTO = { mostro: 'Mostro in regalo', melma: 'Melma', buio: 'Buio' }, SPEDIBILI = [['greendemon', 1], ['ghost', 1], ['bat', 2], ['crab', 3], ['skull', 3], ['zombi', 3], ['zombina', 4], ['alien', 5]];
const FASI = ['invito', 'sala', 'conto', 'gioco', 'premio', 'pronto', 'aspetta', 'caduto', 'pausa', 'fine'], DENTRO = ['gioco', 'premio', 'pronto', 'aspetta', 'caduto', 'pausa'];
let G = null, S = null, Q = null; // G = agganci di main.js, S = collegamento, Q = partita in corso
// --- quello che arriva dall'altro telefono non e' fidato: solo campi conosciuti, numeri nei limiti, testo corto e senza simboli
const num = (x, a, b, d = 0) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d, int = (x, a, b, d = 0) => Math.round(num(x, a, b, d));
const pulisciNome = x => typeof x === 'string' ? x.slice(0, 40).replace(/[^\p{L}\p{N} .'’-]/gu, '').trim().slice(0, 12) : '';
const pulisciCodice = x => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LUNGO), codiceOk = c => c.length === LUNGO && [...c].every(l => LETTERE.includes(l));
function leggi(m) {
  if (!m || typeof m !== 'object' || m.v !== 1 || typeof m.id !== 'string' || !/^[a-z0-9]{6,12}$/.test(m.id) || !FASI.includes(m.fa)) return null;
  const inv = Array.isArray(m.inv) ? m.inv.slice(-8).map(x => x && typeof x === 'object' && ['mostro', 'melma', 'buio', 'regalo'].includes(x.k) ? { i: int(x.i, 0, 1e6), k: x.k, t: typeof x.t === 'string' && Object.hasOwn(G.M.TIPI, x.t) && !G.M.TIPI[x.t].capo ? x.t : '' } : null).filter(Boolean) : [];
  return { id: m.id, fa: m.fa, no: pulisciNome(m.no), mo: m.mo === 1 ? 1 : 0, gi: int(m.gi, 0, 9999), pr: m.pr === true, ad: m.ad === true, on: int(m.on, 0, 999), res: int(m.res, 0, 99), vi: num(m.vi, 0, 1), pt: int(m.pt, 0, 1e8), uc: int(m.uc, 0, 1e5), cp: int(m.cp, 0, 99), cb: int(m.cb, 0, 99), cd: int(m.cd, 0, 2e6), sv: int(m.sv, -1, 2e6, -1), sa: int(m.sa, 0, 999), tp: int(m.tp, 0, 999), dc: Array.isArray(m.dc) ? [int(m.dc[0], 0, 999), num(m.dc[1], 0, 9)] : [0, 0], ch: int(m.ch, 0, 1e5), ak: int(m.ak, 0, 1e6), te: num(m.te, 0, SOLITO.sfida, SOLITO.sfida), tot: int(m.tot, 0, 1e8), cu: int(m.cu, 0, 99, SOLITO.cuori), ap: int(m.ap, 0, 1e8), inv };
}
// --- i due modi di trasportare i messaggi. Tutti e due: { aperta, stato, manda(m), chiudi() } e chiamano arriva(m), pieno()
const script = {}, carica = n => script[n] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../../lib/' + n, import.meta.url).href; s.onload = ok; s.onerror = () => { delete script[n]; s.remove(); no(new Error(n)); }; document.head.append(s); });
function filoVero(cod, ruolo, id, { arriva, pieno }) {
  const Peer = window.Peer, rete = () => window.__retePeer || {}; let peer = null, c = null, chiuso = false, tenta = 0, sveglia = 0, stato = 'apro', muri = 0, via_ = 0; // muri: quante volte l'altro telefono c'era ma il filo diretto non si e' aperto
  const dopo = (s, f) => { clearTimeout(sveglia); sveglia = setTimeout(f, s * 1000); }, attesa = () => Math.min(8, 1.2 * 1.5 ** Math.min(6, tenta)), via = x => { try { x?.close(); } catch { /* gia' chiuso */ } };
  // i due telefoni si sono trovati ma non riescono a parlarsi: reti separate, o la pagina dell'altro e' rimasta indietro
  const muro = () => { if (++muri >= 2 && !chiuso) stato = 'muro'; };
  const filo = x => { x.sentito = ora();
    x.on('open', () => { x.sentito = ora(); x.riuscito = true; muri = 0; if (ruolo === 'p') tenta = 0; if (x === c) stato = 'ok'; });
    x.on('data', m => { if (x !== c || chiuso) return; x.sentito = ora(); if (m?.pieno === 1) { fine(true); return pieno(); } arriva(m); if (m?.ad === true) x.sentito = -1e9; /* ha salutato: il posto e' libero */ });
    const giu = () => { if (x !== c) return; c = null; if (chiuso) return; if (!x.riuscito) muro(); if (ruolo === 'p') { if (stato !== 'muro') stato = 'cerco'; dopo(.6, collega); } }; x.on('close', giu); x.on('error', giu); };
  // chi invita aspetta; se l'altro si era perso, il nuovo filo prende il posto del vecchio. Un terzo telefono viene mandato via
  const entra = x => { if (ruolo !== 'h' || chiuso) return via(x); if (c && c.open && ora() - c.sentito < 3500 && x.metadata?.id !== c.metadata?.id) { x.on('open', () => { try { x.send({ pieno: 1 }); } catch { /* pazienza */ } setTimeout(() => via(x), 600); }); return; } const v = c; c = x; if (v && !v.riuscito) muro(); filo(x); via(v); };
  const collega = () => { if (chiuso || ruolo !== 'p') return; if (!peer || peer.destroyed) return apri(); if (peer.disconnected) { try { peer.reconnect(); } catch { return apri(); } return dopo(2, collega); } if (!peer.open) return dopo(1, collega); if (c?.open) return; const v = c; c = null; if (v && !v.riuscito) muro(); via(v); tenta++; if (stato !== 'muro') stato = 'cerco'; const x = peer.connect(NOME + cod, { reliable: true, serialization: 'json', metadata: { id } }); if (x) { c = x; filo(x); } dopo(Math.min(12, 6 + tenta), collega); };
  const risveglia = () => { if (chiuso) return; if (ruolo === 'p') return collega(); if (!peer || peer.destroyed) return apri(); if (peer.open || !peer.disconnected) return; try { peer.reconnect(); } catch { apri(); } };
  const apri = () => { if (chiuso) return; try { peer?.destroy(); } catch { /* gia' chiuso */ } const P = peer = ruolo === 'h' ? new Peer(NOME + cod, rete()) : new Peer(rete());
    P.on('open', () => { if (P !== peer) return; if (ruolo === 'h') { stato = 'ok'; tenta = 0; } else collega(); }); P.on('connection', entra);
    P.on('disconnected', () => { if (P === peer && !chiuso && ruolo === 'h') { tenta++; dopo(attesa(), risveglia); } });
    P.on('error', e => { if (P !== peer || chiuso) return; const k = e?.type; if (k === 'webrtc') return; if (k === 'peer-unavailable') { stato = 'assente'; muri = 0; if (c && !c.riuscito) { const v = c; c = null; via(v); } return dopo(Math.min(4, 1 + tenta * .5), collega); } stato = k === 'unavailable-id' ? 'apro' : 'rete'; tenta++; /* codice ancora occupato dopo una ricarica, o niente internet: si riprova */ dopo(attesa(), risveglia); }); };
  // un filo muto da troppo si butta e si rifa'; tornando da un'altra app si da' il tempo di risvegliarsi
  const guardia = setInterval(() => { if (c?.open && !document.hidden && ora() - c.sentito > 7000) { const v = c; c = null; via(v); if (ruolo === 'p') { stato = 'cerco'; dopo(.3, collega); } } }, 1000);
  const torna = () => { if (chiuso) return; if (document.hidden) { via_ = ora(); return; }
    // dopo una pausa lunga il telefono crede ancora di essere collegato al centralino, ma il filo e' morto: si rifa'
    if (via_ && ora() - via_ > 4500 && !c?.open && peer && !peer.destroyed && !peer.disconnected) try { peer.disconnect(); } catch { /* si riapre sotto */ } if (c) c.sentito = Math.max(c.sentito, ora() - 3500); tenta = 0; risveglia(); }; document.addEventListener('visibilitychange', torna);
  const fine = subito => { if (chiuso) return; chiuso = true; clearTimeout(sveglia); clearInterval(guardia); document.removeEventListener('visibilitychange', torna); const P = peer; if (subito === 'ora') P?.destroy(); else setTimeout(() => { try { P?.destroy(); } catch { /* gia' chiuso */ } }, 500); };
  apri(); return { get aperta() { return !!c?.open; }, get stato() { return stato; }, manda: m => { if (c?.open && !(c.dataChannel?.bufferedAmount > 20000)) try { c.send(m); } catch { /* se ne accorge la guardia */ } }, chiudi: fine };
}
// solo per le prove (?prova): due schede dello stesso browser. taglia(true) fa cadere il collegamento
function filoFinto(cod, ruolo, id, { arriva, pieno }) {
  const canale = new BroadcastChannel(NOME + cod); let altro = '', sentito = -1e9, tagliato = false, chiuso = false; const via = (a, m) => { if (!tagliato && !chiuso) canale.postMessage({ da: id, a, m: JSON.stringify(m) }); };
  canale.onmessage = ({ data: d }) => { if (tagliato || chiuso || d.a !== id && d.a !== ruolo) return; const m = JSON.parse(d.m); if (m.busso) { if (altro && altro !== d.da && ora() - sentito < 3500) return via(d.da, { pieno: 1 }); altro = d.da; sentito = ora(); return via(d.da, { entra: 1 }); } if (m.pieno) { chiuso = true; return pieno(); } if (m.entra) { altro = d.da; sentito = ora(); return; } if (d.da !== altro) return; sentito = m.ad ? -1e9 : ora(); arriva(m); };
  const k = setInterval(() => { if (altro && ora() - sentito > 7000) altro = ''; if (!altro && ruolo === 'p') via('h', { busso: 1 }); }, 300);
  return { get aperta() { return !!altro && !tagliato; }, get stato() { return altro ? 'ok' : ruolo === 'h' ? 'ok' : 'assente'; }, manda: m => { if (altro) via(altro, m); }, chiudi: () => { clearInterval(k); setTimeout(() => { chiuso = true; canale.close(); }, 300); }, taglia: x => { tagliato = x; if (x) altro = ''; } };
}
const FINTO = PROVA && !new URLSearchParams(location.search).has('vero');
const impossibile = () => !FINTO && (!!window.claude || /claude/.test(location.hostname) || !window.RTCPeerConnection);
// --- memoria
const ricordo = { sala: q => { try { if (q) sessionStorage.setItem('mostri-in-due', JSON.stringify(q)); else sessionStorage.removeItem('mostri-in-due'); } catch { /* facoltativo */ } }, leggiSala: () => { try { const q = JSON.parse(sessionStorage.getItem('mostri-in-due')); return q && codiceOk(q.cod) && Date.now() - q.t < 9e5 ? q : null; } catch { return null; } }, tutto: () => { try { return JSON.parse(localStorage.getItem('mostri-in-due')) || {}; } catch { return {}; } }, scrivi: q => { try { localStorage.setItem('mostri-in-due', JSON.stringify({ ...ricordo.tutto(), ...q })); } catch { /* memoria chiusa */ } } };
// lo stesso telefono si riconosce anche dopo aver ricaricato la pagina, e riprende il suo posto
const telefono = () => { const n = 't' + Math.random().toString(36).slice(2, 12); try { const v = sessionStorage.getItem('mostri-telefono'); if (v && /^t[a-z0-9]{4,12}$/.test(v)) return v; sessionStorage.setItem('mostri-telefono', n); } catch { /* facoltativo */ } return n; };
// --- presenza dell'altro
const muto = () => S ? ora() - S.visto : 1e9, presente = () => !!(S && S.tu && !S.tu.ad && S.rete?.aperta && muto() < 3500), chi = (grande = true) => S?.tu?.no || (grande ? 'L\'altro' : 'l\'altro'), a_ = () => S?.tu?.no ? 'a ' + S.tu.no : 'all\'altro';
const stessa = () => !!(Q && S.tu && S.tu.gi === S.gi), inCorso = () => presente() && S.tu.gi > S.gi && DENTRO.includes(S.tu.fa), pausaSua = () => stessa() && S.tu.fa === 'pausa' && !S.tu.ad && muto() < 20000;
const scrivi = (s, t) => { const e = typeof s === 'string' ? $(s) : s; if (e.textContent !== t) e.textContent = t; }, vedi = (s, si) => { const e = $(s); if (e.hidden === si) e.hidden = !si; };
const cuori = () => Math.max(0, SOLITO.cuori + Math.max(Q.cb, Q.tuCb) - Q.cp - Q.tuCp), numero = n => Math.round(n).toLocaleString('it');
// --- collegarsi e lasciarsi
async function apri(ruolo, cod) {
  esci(true); const mia = S = { cod, ruolo, id: Math.random().toString(36).slice(2, 12).padEnd(8, '0'), rete: null, visto: -1e9, tu: null, mo: ricordo.tutto().mo === 1 ? 1 : 0, gi: 0, pr: false, preparato: false, fase: ruolo === 'h' ? 'invito' : 'sala', da: ora(), vinte: [0, 0], inviato: 0, conta: [0, 0], errore: '', attende: '' };
  $('#duoNome').value = ricordo.tutto().nome || ''; mostraInvito(); G.scheda('duoInvito');
  try { if (ruolo === 'h') { await carica('qrcode.min.js').then(() => { if (S === mia) disegnaQR(); }).catch(() => { $('#duoQR').hidden = true; }); } if (!FINTO) await carica('peerjs.min.js'); if (S !== mia) return; S.rete = (FINTO ? filoFinto : filoVero)(cod, ruolo, telefono(), { arriva: m => { if (S === mia) arrivo(m); }, pieno: () => { if (S !== mia) return; S.errore = 'In questa partita ci sono già due telefoni.'; mostraInvito(); } }); ricordo.sala({ cod, ruolo, t: Date.now() }); }
  catch (e) { console.warn(e); if (S === mia) { S.errore = 'Non riesco a preparare il collegamento. Controlla internet e riprova.'; mostraInvito(); } }
}
function esci(zitto = false) { // chiude il collegamento; la partita, se c'e', continua da soli
  if (!S) return; const s = S; if (s.rete) { s.rete.manda({ ...stato(), ad: true }); s.rete.chiudi(); } S = null; togliBolle(); Q = null; $('#duoHud').hidden = true; vedi('#duoNota', false); delete document.body.dataset.duo; dispettiVia(); ricordo.sala(null); if (!zitto && collegamentoNelLink()) { const u = new URL(location.href); u.searchParams.delete('stanza'); u.hash = ''; try { history.replaceState(null, '', u); } catch { /* pagina chiusa in un riquadro */ } } tastoMenu();
}
const collegamentoNelLink = () => { const c = pulisciCodice(new URLSearchParams(location.search).get('stanza') || (location.hash.match(/^#(?:stanza=)?([a-z0-9]{5})$/i) || [])[1]); return codiceOk(c) ? c : ''; };
const indirizzo = () => { const u = new URL(location.href); const p = u.searchParams.has('prova'); u.search = ''; u.hash = ''; if (p) u.searchParams.set('prova', ''); u.searchParams.set('stanza', S.cod); return u.href; };
const disegnaQR = () => { const e = $('#duoQR'); e.replaceChildren(); e.hidden = false; new window.QRCode(e, { text: indirizzo(), width: 176, height: 176, correctLevel: window.QRCode.CorrectLevel.M }); };
// --- schermate prima della partita
function mostraInvito() { const h = S.ruolo === 'h'; scrivi('#duoInvito h2', h ? 'Invita l\'altro' : 'Entro nella partita'); vedi('#duoCome', h); vedi('#duoManda', h && !S.errore); if (!h || S.errore) $('#duoQR').hidden = true; scrivi('#duoCodice', S.cod); vedi('#duoRitenta', !!S.errore); statoInvito(); }
function statoInvito() { const s = S.rete?.stato, t = (ora() - S.da) / 1000; scrivi('#duoStato', S.errore ? S.errore : s === 'rete' ? 'Non riesco a raggiungere internet. Riprovo…' : s === 'muro' ? 'Ho trovato l\'altro telefono, ma i due non riescono a parlarsi. Mettetevi sullo stesso Wi-Fi, oppure uno accenda l\'hotspot e l\'altro ci si colleghi. Tenete aperto il gioco su tutti e due: riprovo da solo.' : S.ruolo === 'h' ? s === 'ok' ? 'Aspetto l\'altro telefono. Tieni aperta questa pagina.' : 'Preparo l\'invito…' : t < 12 ? 'Cerco l\'altro telefono…' : 'Non trovo ancora la partita. Sull\'altro telefono il gioco deve restare aperto, in primo piano. Se continua, mettete i telefoni sulla stessa rete Wi-Fi.'); }
function mostraSala() {
  const corso = inCorso(); if (S.ruolo === 'p' || (corso && !S.gi)) { if (S.tu) S.mo = S.tu.mo; } scrivi('#duoSala h2', presente() ? 'Siete collegati!' : `Cerco ${chi(false)}…`); document.querySelectorAll('#duoModi button').forEach((b, i) => { const v = String(S.mo === i); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); b.disabled = S.ruolo === 'p' || corso; });
  scrivi('#duoSceglie', corso ? 'La partita è già iniziata: preparati e rientri subito.' : S.ruolo === 'p' ? `Il gioco lo sceglie ${chi(false)}.` : 'Scegli il gioco:'); scrivi('#duoPronto', S.preparato ? 'Sono pronto' : 'Prepara la casa');
}
function pronto() { S.pr = true; S.preparato = true; S.fase = 'sala'; S.da = ora(); G.scheda('duoAspetta'); aspetta(); manda(); }
function aspetta() { const c = presente(); scrivi('#duoAspetta h2', c ? `Aspetto ${chi(false)}` : 'Collegamento perso'); scrivi('#duoAspetta p', c ? 'Sta preparando la sua casa. Si parte insieme.' : `Cerco di ritrovare ${chi(false)}. Se non vuoi aspettare, gioca da solo.`); scrivi('#duoOltre', 'Gioca da solo'); }
function conto() { S.pr = false; S.fase = 'conto'; S.fino = ora() + 3000; S.detto = 0; G.scheda('duoAspetta'); scrivi('#duoOltre', 'Gioca da solo'); }
// --- partita
function inizia(rientro) {
  S.pr = false; S.fase = 'partita'; S.attende = ''; const tu = S.tu; if (rientro) { S.gi = tu.gi; S.mo = tu.mo; }
  Q = { mo: S.mo, ric: 0, uc: 0, cp: 0, cb: 0, cd: 1 + Math.floor(Math.random() * 1e6), cdV: -1, sv: -1, sa: 0, tp: 0, dc: [0, 0], ch: 0, chT: 0, inv: [], invI: 0, te: SOLITO.sfida, serie: 0, prossimo: 0, arrivi: [], tuPt: 0, tuUc: 0, tuCp: 0, tuCb: 0, tuSa: 0, visti: { id: '', pt: 0, uc: 0, cp: 0, inv: 0, ch: 0, sa: 0 }, bolle: null, cade: null, capo: null, colpo: 0, avanti: 0, avT: 0, c: true, ultimi: false, esito: '', P: null };
  if (rientro) Object.assign(Q.visti, { id: tu.id, pt: tu.pt, uc: tu.uc, cp: tu.cp, inv: tu.inv.at(-1)?.i || 0, ch: tu.ch, sa: tu.sa });
  $('#duoHud').hidden = false; document.body.dataset.duo = MODI[Q.mo]; dispettiVia(); G.comincia(); Q.P = G.P; const P = G.P;
  if (rientro) { if (Q.mo === INSIEME) { P.punti = Q.ric = tu.tot; Q.cb = Q.tuCb = tu.cb; Q.tuCp = SOLITO.cuori + tu.cb - tu.cu; Q.tuUc = tu.uc; } else { P.punti = tu.ap; Q.tuPt = tu.pt; Q.te = tu.te; } if (tu.on > 1) { if (!P.armi.includes('mitra')) { P.armi.push('mitra'); P.colpi.mitra = G.ARMI.mitra.colpi; } if (Q.mo === INSIEME) { G.M.pulisci(); P.ondata = tu.on - 1; G.ondata(); } } G.disegna(); }
  else setTimeout(() => { if (Q && S?.fase === 'partita' && G.stato === 'gioco') nota(Q.mo === INSIEME ? 'Ognuno ha i suoi mostri, i cuori sono di tutti e due' : 'Mostri di fila = un dispetto ' + a_(), 6); }, 1500);
  manda();
}
let notaT = 0; const nota = (t, s = 3) => { scrivi('#duoNota', t); vedi('#duoNota', !!t); notaT = ora() + s * 1000; };
const resto = () => (G.P ? G.P.coda.length : 0) + G.M.vivi.filter(m => m.stato !== 'muore').length;
const spedisci = (k, t = '') => { Q.inv.push({ i: ++Q.invI, k, t }); if (Q.inv.length > 8) Q.inv.shift(); };
function fa() { if (S.fase !== 'partita') return S.fase; if (document.hidden) return 'pausa'; const s = G.stato; return s === 'attesa' ? S.attende === 'pronto' ? 'pronto' : 'aspetta' : DENTRO.includes(s) ? s : 'aspetta'; }
function stato() { const q = { v: 1, id: S.id, fa: fa(), no: pulisciNome($('#duoNome').value), mo: S.mo, gi: S.gi, pr: S.pr }; if (!Q) return q; const P = Q.P || G.P; if (!P) return q;
  return { ...q, on: P.ondata, res: resto(), vi: +(P.vita / P.max).toFixed(2), pt: P.punti - Q.ric, uc: Q.uc, cp: Q.cp, cb: Q.cb, cd: Q.cd, sv: Q.sv, sa: Q.sa, tp: Q.tp, dc: [Q.dc[0], +Q.dc[1].toFixed(4)], ch: Q.ch, ak: Q.visti.inv, te: +Q.te.toFixed(1), tot: P.punti, cu: cuori(), ap: Q.tuPt, inv: Q.inv }; }
function manda() { if (!S?.rete) return; S.inviato = ora(); S.faDetta = fa(); S.rete.manda(stato()); }
function arrivo(m) {
  const t = ora(); if (t - S.conta[0] > 1000) S.conta = [t, 0]; if (++S.conta[1] > 60) return; // nessun telefono onesto ne manda tanti
  const tu = leggi(m); if (!tu || tu.id === S.id) return; const primo = !S.tu; S.tu = tu; S.visto = t; if (S.errore) S.errore = '';
  if (S.fase === 'invito' || (primo && S.fase === 'sala' && S.ruolo === 'p' && !S.pr)) { S.fase = 'sala'; mostraSala(); if ($('#duoInvito').classList.contains('si')) { G.scheda('duoSala'); suona('premio'); } manda(); }
  if (Q && Q.P && tu.gi === S.gi && tu.fa !== 'sala' && tu.fa !== 'conto') applica(tu);
}
function applica(tu) {
  const v = Q.visti; if (v.id !== tu.id) Object.assign(v, { id: tu.id, pt: 0, uc: 0, cp: 0, inv: 0, ch: 0, sa: 0 }); // l'altro ha ricaricato la pagina: riparte da zero
  if (Q.mo === INSIEME) { const d = Math.max(0, Math.min(1e5, tu.pt - v.pt)); Q.P.punti += d; Q.ric += d; Q.tuPt += d; v.pt = Math.max(v.pt, tu.pt); } else Q.tuPt = tu.pt;
  Q.tuUc += Math.max(0, tu.uc - v.uc); v.uc = Math.max(v.uc, tu.uc); Q.tuCp += Math.max(0, tu.cp - v.cp); v.cp = Math.max(v.cp, tu.cp); Q.tuSa += Math.max(0, tu.sa - v.sa); v.sa = Math.max(v.sa, tu.sa); Q.tuCb = Math.max(Q.tuCb, tu.cb);
  for (const x of tu.inv) if (x.i > v.inv) { v.inv = x.i; if (Q.arrivi.length < 6 && (x.k === 'regalo' ? Q.mo === INSIEME : Q.mo === SFIDA)) Q.arrivi.push(x); }
  if (tu.ch > v.ch) { v.ch = tu.ch; regala(); }
}
// chi ha gia' ripulito la casa si prende meta' dei mostri che l'altro deve ancora affrontare
function regala() { if (Q.mo !== INSIEME || S.fase !== 'partita' || !['gioco', 'caduto'].includes(G.stato)) return; const c = Q.P.coda; let n = Math.min(4, Math.floor(c.length / 2)), dati = 0; for (let i = c.length; i-- && dati < n;) if (!G.M.TIPI[c[i]].capo) { spedisci('regalo', c.splice(i, 1)[0]); dati++; } if (dati) { nota(`${chi()} ti toglie ${dati === 1 ? 'un mostro' : dati + ' mostri'} di torno`); manda(); } }
function ricevi() { while (Q.arrivi.length) { const x = Q.arrivi.shift(), P = Q.P;
  if (x.k === 'regalo' || x.k === 'mostro') { const t = x.t || 'greendemon'; if (P.coda.length > 40) continue; P.coda.splice(P.arrivi.filter(a => !a.extra).length, 0, t); P.attesa = Math.min(P.attesa, .4); if (x.k === 'regalo') nota(`Aiuti ${chi(false)}: mostri in più per te`); else { suona('arrivato'); G.avviso('Posta in arrivo!', `${chi()} ti ha spedito: ${G.M.TIPI[t].nome}`, 2); } }
  else { suona('arrivato'); G.avviso(x.k === 'melma' ? 'Splat!' : 'Luce spenta!', `Dispetto da ${S.tu?.no || 'chi gioca con te'}`, 1.6); x.k === 'melma' ? melma() : buio(); } annuncia('dispetto', { k: x.k, t: x.t }); } }
let buioT = 0, melmaT = 0; const buio = () => { suona('buio'); $('#duoBuio').style.opacity = 1; clearTimeout(buioT); buioT = setTimeout(() => { $('#duoBuio').style.opacity = 0; }, 6000); };
const melma = () => { const b = $('#duoMelma'), pezzi = []; for (let i = 0; i < 9; i++) { const e = document.createElement('i'), s = 34 + Math.random() * 30; e.style.cssText = `left:${(i % 3) * 33 - 8 + Math.random() * 10}%;top:${Math.floor(i / 3) * 27 - 4 + Math.random() * 10}%;width:${s}vmin;height:${s * (.8 + Math.random() * .4)}vmin;animation-delay:${(Math.random() * .25).toFixed(2)}s;animation-duration:${(4.4 + Math.random() * 1.6).toFixed(2)}s`; pezzi.push(e); } b.replaceChildren(...pezzi); clearTimeout(melmaT); melmaT = setTimeout(() => b.replaceChildren(), 6400); };
const dispettiVia = () => { clearTimeout(buioT); clearTimeout(melmaT); $('#duoBuio').style.opacity = 0; $('#duoMelma').replaceChildren(); };
// --- cadere, essere salvati, salvare
function caduta() { // da main.js, quando la vita finisce. Vero = ci pensa il gioco in due
  if (!Q || !S || S.fase !== 'partita') return false; Q.cd++; Q.tp = 0; Q.cade = { t: 0, insieme: false, solo: !presente() }; G.stato = 'caduto'; togliBolle(); suona('fine'); Q.P.male = 0; $('#male').style.opacity = 0; if (Q.mo === SFIDA) { Q.P.punti = Math.floor(Q.P.punti * .9); Q.serie = 0; } annuncia('caduto', { P: Q.P }); vedi('#duoNota', false); disegnaCaduta(); G.scheda('duoCade'); manda(); return true;
}
function disegnaCaduta() { const c = Q.cade, sfida = Q.mo === SFIDA, lim = limite(); scrivi('#duoConta', String(Math.max(0, Math.ceil(lim - c.t)))); scrivi('#duoCade h2', c.insieme ? 'Tutti e due a terra!' : 'Sei in una bolla!');
  scrivi('#duoCade p', sfida ? 'Hai perso un decimo dei punti. Tra poco si riparte.' : c.insieme ? 'La casa perde un cuore, poi vi rialzate.' : c.solo ? 'Nessuno può salvarti: la casa perde un cuore, poi ti rialzi.' : `${chi()} sta scoppiando le bolle per liberarti. Tocca lo schermo a raffica per aiutare!`); vedi('#duoAgita', !sfida && !c.insieme && !c.solo); $('#duoAgita i').style.width = Math.min(1, Q.tp / 24) * 100 + '%'; }
const limite = () => Q.mo === SFIDA ? SOLITO.caduta : Q.cade.insieme ? 3 : Q.cade.solo ? 5 : SOLITO.salva;
function rialzati(salvato) { const P = Q.P; Q.cade = null; if (Q.mo === INSIEME && cuori() <= 0) return finisci(); P.vita = Math.round(P.max * (salvato ? .7 : .5)); P.combo = 0;
  for (const m of G.M.vivi) if (m.stato !== 'esce' && m.stato !== 'muore') { const r = Math.hypot(m.pos.x, m.pos.z) || .01, k = Math.max(1, 3.1 / r); m.pos.x *= k; m.pos.z *= k; m.stato = 'va'; m.t = 0; m.pausa = 1.2; m.cade = 0; m.in_.rotation.z = 0; m.in_.scale.setScalar(m.k); for (const x of m.mats) x.emissive.set(0); G.M.anima(m, m.T.vol != null ? 'Flying' : 'Walk', false, 1.1); } for (const p of [...G.M.palle]) G.M.toglipalla(p);
  G.stato = 'gioco'; G.scheda(''); if (P.buio) $('#buio').style.opacity = 1; suona(salvato ? 'salvo' : 'via'); G.avviso(salvato ? 'Libero!' : 'In piedi!', salvato ? S.tu?.no ? `Ti ha salvato ${S.tu.no}` : 'Ti hanno salvato in tempo' : Q.mo === INSIEME ? 'La casa ha perso un cuore' : '', 1.8); annuncia('rialzato', { salvato, P }); G.disegna(); manda(); }
let cuoreM = null; const guarda = new THREE.Vector3(), dentro = new THREE.Vector3(), giu = new THREE.Quaternion();
function materiaCuore() { if (cuoreM) return cuoreM; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff4a6e'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 54); g.bezierCurveTo(2, 32, 10, 8, 24, 10); g.quadraticCurveTo(31, 11, 32, 20); g.quadraticCurveTo(33, 11, 40, 10); g.bezierCurveTo(54, 8, 62, 32, 32, 54); g.fill(); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return cuoreM = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }); }
// le bolle sono "palle" ferme del gioco: si colpiscono con ogni arma e con la bomba, senza toccare la mira di main.js
function mettiBolle() { G.camera.getWorldDirection(guarda); const y = Math.atan2(guarda.x, -guarda.z), l = []; for (let i = 0; i < SOLITO.bolle; i++) { const a = y + [0, .42, -.42, .85, -.85][i] + (Math.random() - .5) * .16, r = 2.3 + Math.random() * .7, p0 = new THREE.Vector3(Math.sin(a) * r, -.05 + Math.random() * .5, -Math.cos(a) * r); G.M.spara({ T: { tinta: 0xff7ab8, danno: 0, alt: 0 }, pos: p0 }); const p = G.M.palle.at(-1), h = new THREE.Sprite(materiaCuore()); p.vel = 0; p.danno = 0; p.g.scale.setScalar(2.1); h.scale.setScalar(.16); h.renderOrder = 6; p.g.add(h); l.push({ p, h, y: p.g.position.y, f: i * 1.7 }); }
  Q.bolle = { l, t: 0, aiuti: 0 }; suona('bolla'); G.avviso(`${chi()} è a terra!`, `Scoppia le ${SOLITO.bolle} bolle in ${SOLITO.salva} secondi`, 2.6); requestAnimationFrame(muovi); }
const smonta = b => { b.p.g.remove(b.h); b.p.g.scale.setScalar(1); };
function togliBolle() { if (!Q?.bolle) return; for (const b of Q.bolle.l) { smonta(b); if (G.M.palle.includes(b.p)) G.M.toglipalla(b.p); } Q.bolle = null; $('#duoFreccia').style.display = 'none'; }
function muovi(t) { const f = $('#duoFreccia'); if (!Q?.bolle) { f.style.display = 'none'; return; } requestAnimationFrame(muovi); let vicina = null, quanto = 9; giu.copy(G.camera.quaternion).invert(); G.camera.getWorldDirection(guarda);
  for (const b of Q.bolle.l) { const p = b.p.g.position, r = Math.hypot(p.x, p.z) || .01; if (r < 1.2) { p.x *= 1.2 / r; p.z *= 1.2 / r; } p.y = b.y + Math.sin(t / 600 + b.f) * .08; const a = p.angleTo(guarda); if (a < quanto) { quanto = a; vicina = p; } }
  if (!vicina) return; dentro.copy(vicina).applyQuaternion(giu); const fy = Math.tan(G.camera.fov * Math.PI / 360), fuori = dentro.z > -.1 || Math.abs(dentro.x / dentro.z) > fy * G.camera.aspect || Math.abs(dentro.y / dentro.z) > fy; if (!fuori || G.stato !== 'gioco') { f.style.display = 'none'; return; } const g = Math.atan2(-dentro.y, dentro.x), w = innerWidth, h = innerHeight; f.style.display = 'block'; f.style.transform = `translate(${Math.cos(g) * w * .32}px,${Math.min(h * .06, Math.sin(g) * Math.min(h * .18, w * .5))}px) rotate(${g}rad)`; }
function salvataggio(dt) { const tu = S.tu, giuLui = presente() && stessa() && tu.fa === 'caduto';
  if (giuLui && tu.cd !== Q.cdV && G.stato === 'gioco') { togliBolle(); Q.cdV = tu.cd; mettiBolle(); }
  const b = Q.bolle; if (!b) return; if (!giuLui) { const perso = b.t > SOLITO.salva - 1.5; togliBolle(); if (perso) G.avviso('Troppo tardi!', 'La casa perde un cuore', 1.6); return; }
  b.t += dt; if (Math.min(2, Math.floor(tu.tp / 12)) > b.aiuti && b.l.length > 1) { b.aiuti++; G.M.toglipalla(b.l.at(-1).p); nota(`${chi()} ha rotto una bolla da dentro!`); }
  b.l = b.l.filter(x => { if (G.M.palle.includes(x.p)) return true; smonta(x); suona('bolla'); return false; }); if (!b.l.length) { Q.sv = Q.cdV; Q.sa++; togliBolle(); suona('salvo'); G.avviso('Salvataggio!', `${chi()} torna in gioco`, 1.8); annuncia('salvato', { P: Q.P }); manda(); } }
// il gigante e' uno per telefono ma la vita e' in comune: ogni colpo toglie la stessa parte a tutti e due
function gigante() { const P = Q.P; if (Q.dc[0] !== P.ondata) { Q.dc = [P.ondata, 0]; Q.colpo = 0; Q.capo = null; } const m = G.M.vivi.find(x => x.T.capo && x.stato !== 'muore'); if (!m) { if (Q.capo) { Q.dc[1] = Math.max(Q.dc[1], 1.01 - Q.colpo); Q.capo = null; } return; } if (Q.capo !== m) { Q.capo = m; Q.capoV = m.max; }
  Q.dc[1] = Math.max(0, Q.dc[1] + Math.max(0, Q.capoV - m.vita) / m.max); if (stessa() && S.tu.dc[0] === P.ondata && S.tu.dc[1] > Q.colpo) { const d = S.tu.dc[1] - Q.colpo; Q.colpo = S.tu.dc[1]; if (m.vita - d * m.max <= 0) { Q.capo = null; if (G.M.uccidi(m, guarda)) { nota(`${chi()} ha dato il colpo di grazia!`); G.morto(m); } return; } G.M.toglivita(m, d * m.max); } Q.capoV = m.vita; }
// --- agganci chiamati da main.js
function finita() { // l'ondata e' davvero finita? In due si aspetta che anche l'altro abbia ripulito, e intanto lo si aiuta
  if (!Q || Q.mo !== INSIEME || S.fase !== 'partita' || !presente() || !stessa()) return true; const tu = S.tu, n = Q.P.ondata; if (Q.arrivi.length || Q.bolle || tu.fa === 'caduto') return false; if (tu.on !== n || ['premio', 'pronto'].includes(tu.fa)) return true; if (tu.res === 0 && tu.ak >= Q.invI) return true;
  if (tu.res > 2 && ora() - Q.chT > 2500) { Q.chT = ora(); Q.ch++; manda(); } nota(`Casa ripulita! ${chi()}: ne ${tu.res === 1 ? 'resta 1' : 'restano ' + tu.res}`, .5); return false;
}
function poi(f) { // dopo il premio: in "Insieme" l'ondata nuova parte per tutti e due
  if (!Q || Q.mo !== INSIEME || S.fase !== 'partita' || !presente() || !stessa()) return f(); S.attende = 'pronto'; S.poi = f; S.da = ora(); G.stato = 'attesa'; scrivi('#duoAspetta h2', 'Bella scelta!'); scrivi('#duoAspetta p', `Aspetto che scelga anche ${chi(false)}.`); scrivi('#duoOltre', 'Vai senza aspettare'); G.scheda('duoAspetta'); manda(); attese();
}
function attese() {
  if (G.stato === 'attesa' && S.attende === 'pronto') { const tu = S.tu, n = Q.P.ondata; if (!presente() || !stessa() || ['pronto', 'fine'].includes(tu.fa) || tu.on !== n || S.salta || ora() - S.da > 25000) { S.salta = false; S.attende = ''; if (tu.on > n + 1) Q.P.ondata = tu.on - 1; const f = S.poi; S.poi = null; f(); manda(); } return; }
  if (S.tu && S.tu.fa !== 'pausa') S.senza = false;
  if (G.stato === 'gioco' && pausaSua() && !S.senza) { S.attende = 'pausa'; G.stato = 'attesa'; scrivi('#duoAspetta h2', `${chi()} è in pausa`); scrivi('#duoAspetta p', 'Si riprende appena torna.'); scrivi('#duoOltre', 'Continua senza aspettare'); G.scheda('duoAspetta'); }
  else if (G.stato === 'attesa' && S.attende === 'pausa' && (!pausaSua() || S.salta)) { if (S.salta) S.senza = true; S.salta = false; S.attende = ''; G.stato = 'gioco'; G.scheda(''); G.avviso('Si riprende!', '', 1); }
}
function finisci() { const P = Q.P; S.fase = 'fine'; S.pr = false; Q.cade = null; G.stato = 'fine'; togliBolle(); dispettiVia(); G.scheda(''); $('#buio').style.opacity = 0; suona(Q.mo === INSIEME ? 'fine' : 'premio'); G.avviso(Q.mo === INSIEME ? 'La casa è dei mostri!' : 'Tempo!', '', 1.2); annuncia('fine', { P, duo: MODI[Q.mo] }); Q.record = false; if (Q.mo === INSIEME) { const r = ricordo.tutto(); if (P.punti > (r.punti || 0)) { Q.record = true; ricordo.scrivi({ punti: P.punti, ondata: P.ondata }); } } manda(); const q = Q; setTimeout(() => { if (Q === q && S?.fase === 'fine') { disegnaFine(); G.scheda('duoFine'); } }, 1200); }
function disegnaFine() { const P = Q.P, c = presente(), io = [P.punti - Q.ric, Q.uc, Q.sa], lui = [Q.tuPt, Q.tuUc, Q.tuSa], insieme = Q.mo === INSIEME, ancora = !insieme && c && stessa() && DENTRO.includes(S.tu.fa);
  if (insieme) { scrivi('#duoFine h2', Q.record ? 'Record in due!' : 'Vi hanno presi!'); scrivi('#duoEsito', `Ondata ${P.ondata}, ${numero(P.punti)} punti insieme`); }
  else { if (!Q.esito && !ancora) { Q.esito = io[0] > lui[0] ? 'io' : io[0] < lui[0] ? 'lui' : 'pari'; if (Q.esito === 'io') S.vinte[0]++; if (Q.esito === 'lui') S.vinte[1]++; } scrivi('#duoFine h2', ancora ? 'Tempo!' : { io: 'Hai vinto!', lui: `Vince ${chi(false)}!`, pari: 'Pari!' }[Q.esito]); scrivi('#duoEsito', ancora ? `${chi()} sta finendo…` : `Partite vinte: ${S.vinte[0]} a ${S.vinte[1]}`); }
  scrivi('#duoLui', chi()); [...document.querySelectorAll('#duoTabella [data-io]')].forEach((e, i) => scrivi(e, numero(io[i]))); [...document.querySelectorAll('#duoTabella [data-lui]')].forEach((e, i) => scrivi(e, numero(lui[i]))); vedi('#duoSalvi', insieme);
  scrivi('#duoAncora', S.pr ? `Aspetto ${chi(false)}…` : c && S.tu.pr ? `${chi()} vuole la rivincita!` : insieme ? 'Un\'altra!' : 'Rivincita!'); $('#duoAncora').disabled = S.pr || !c; vedi('#duoAltro', S.ruolo === 'h'); scrivi('#duoFineNota', !c ? S.tu?.ad ? `${chi()} è uscito dal gioco.` : `Cerco di ritrovare ${chi(false)}…` : S.ruolo === 'p' ? `Prossimo gioco: ${MODI[S.tu.mo]}` : ''); }
// --- ogni decimo di secondo
let prima = 0; function battito() {
  const t = ora(), dt = Math.min(1, (t - prima) / 1000); prima = t; if (!S) return; const c = presente();
  if (S.fase === 'invito' || $('#duoInvito').classList.contains('si')) statoInvito();
  if (S.fase === 'sala') { if ($('#duoSala').classList.contains('si')) mostraSala(); if (S.pr) { if ($('#duoAspetta').classList.contains('si')) aspetta(); if (inCorso()) inizia(true); else if (c && S.tu.fa === 'conto' && S.tu.gi > S.gi) { S.gi = S.tu.gi; S.mo = S.tu.mo; conto(); } } }
  if (S.fase === 'fine') { if ($('#duoFine').classList.contains('si')) disegnaFine(); if (S.pr) { if (inCorso()) { inizia(true); return; } if (c && S.tu.fa === 'conto' && S.tu.gi > S.gi) { S.gi = S.tu.gi; S.mo = S.tu.mo; conto(); } } }
  if (S.ruolo === 'h' && S.pr && c && S.tu.pr && ['sala', 'fine'].includes(S.fase)) { S.gi = Math.max(S.gi, S.tu.gi) + 1; conto(); manda(); }
  if (S.fase === 'conto') { const n = Math.ceil((S.fino - t) / 1000); if (n !== S.detto) { S.detto = n; scrivi('#duoAspetta h2', n > 0 ? String(n) : 'Via!'); scrivi('#duoAspetta p', S.mo === INSIEME ? 'Insieme: difendete la casa' : 'Sfida: tre minuti, vince chi fa più punti'); suona('tasto'); } if (n <= 0) inizia(false); }
  if (S.fase === 'partita') partita(dt, c); if (S && (t - S.inviato > (S.fase === 'partita' ? 200 : 600) || (S.fase === 'partita' && fa() !== S.faDetta))) manda();
}
function partita(dt, c) {
  if (c !== Q.c) { Q.c = c; if (c) nota(`Di nuovo insieme ${S.tu.no ? 'con ' + S.tu.no : ''}!`); else { Q.persoDa = ora(); G.avviso(S.tu?.ad ? `${chi()} è uscito` : 'Collegamento perso', 'Intanto vai avanti tu', 2); togliBolle(); } manda(); }
  if (Q.mo === SFIDA && !['pausa', 'attesa'].includes(G.stato)) { Q.te = Math.max(0, Q.te - dt); if (Q.te <= 30 && !Q.ultimi) { Q.ultimi = true; G.avviso('Ultimi 30 secondi!', '', 1.6); suona('via'); } if (Q.te <= 0) return finisci();
    const d = Math.sign(Q.P.punti - Q.tuPt); if (d && d !== Q.avanti && ora() - Q.avT > 8000) { if (Q.avanti && G.stato === 'gioco') nota(d > 0 ? 'Sorpasso! Sei in testa' : `${chi()} ti ha superato!`); Q.avanti = d; Q.avT = ora(); } }
  if (Q.mo === INSIEME && (cuori() <= 0 || (stessa() && S.tu.fa === 'fine' && c))) return finisci();
  if (G.stato === 'caduto' && Q.cade) { const k = Q.cade; if (!pausaSua() || k.solo) k.t += dt; if (Q.mo === INSIEME && !k.insieme) { if (stessa() && S.tu.sv === Q.cd) return rialzati(true); if (c && stessa() && S.tu.fa === 'caduto') { k.insieme = true; k.t = 0; } else if (!c && !k.solo && !pausaSua()) { k.solo = true; k.t = Math.min(k.t, 2); } }
    disegnaCaduta(); if (k.t > limite() + (k.solo || k.insieme || Q.mo === SFIDA ? 0 : .7)) { if (Q.mo === INSIEME && !(k.insieme && S.ruolo === 'p')) Q.cp++; manda(); return rialzati(false); } }
  if (G.stato === 'gioco') { if (Q.P.combo === 0) Q.serie = 0; if (Q.arrivi.length) ricevi(); if (Q.mo === INSIEME) gigante(); } if (Q.mo === INSIEME) salvataggio(dt);
  attese(); if (S?.fase === 'partita') schermo(c);
}
function schermo(c) { if (notaT && ora() > notaT) { notaT = 0; vedi('#duoNota', false); } const tu = S.tu, sfida = Q.mo === SFIDA; vedi('#duoTempo', sfida); vedi('#duoCuori', !sfida); vedi('#duoSerie', sfida && c); vedi('#duoVita', c);
  scrivi('#duoChi', c ? tu.fa === 'caduto' ? `${chi()} è a terra` : sfida ? `${chi()} ${numero(Q.tuPt)}` : chi() : tu?.ad ? 'Giochi da solo' : `Cerco ${chi(false)}…`); $('#duoHud').classList.toggle('perso', !c);
  if (sfida) { const s = Math.ceil(Q.te); scrivi('#duoTempo', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); $('#duoTempo').classList.toggle('poco', s <= 30); const k = DISPETTI[Q.prossimo % 3], q = soglia(), l = $('#duoPalline'); scrivi('#duoDono', DETTO[k]); if (l.children.length !== q) l.replaceChildren(...Array.from({ length: q }, () => document.createElement('i'))); [...l.children].forEach((e, i) => e.classList.toggle('si', i < Q.serie)); }
  else { const n = cuori(); if (Q.cuoriDetti !== n) { Q.cuoriDetti = n; $('#duoCuori').replaceChildren(...Array.from({ length: Math.max(SOLITO.cuori, n) }, (_, i) => { const s = document.createElement('span'); s.textContent = '♥'; if (i >= n) s.className = 'no'; return s; })); $('#duoCuori').setAttribute('aria-label', `Cuori della casa: ${n}`); } }
  if (c) $('#duoVita i').style.width = tu.vi * 100 + '%'; if (Q.bolle) nota(`Salva ${chi(false)}! ${Math.max(0, Math.ceil(SOLITO.salva - Q.bolle.t))} secondi, bolle: ${Q.bolle.l.length}`, .5); }
const soglia = () => Q.P && Q.tuPt - Q.P.punti > 600 ? 3 : 4; // chi e' indietro spedisce prima: la partita resta aperta
// --- inizio
function tastoMenu() { const b = $('#duoMenu'); if (b) b.textContent = ricordo.leggiSala() ? 'Torna alla partita in due' : 'Gioca in due'; }
const casa = () => { esci(); if (G.stato === 'menu') G.scheda('menu'); else G.casa(); };
export function prepara(gancio) {
  G = gancio; const b = document.createElement('button'); b.id = 'duoMenu'; b.className = 'due soloWeb'; $('#laStoria').after(b); tastoMenu(); $('#hud').before($('#duoMelma'), $('#duoBuio')); // i dispetti coprono la stanza, non i tasti
  b.onclick = () => { if (impossibile()) return G.scheda('duoNo'); const r = ricordo.leggiSala(); if (r) return apri(r.ruolo === 'h' ? 'h' : 'p', r.cod); G.scheda('duoCasa'); };
  $('#duoInvita').onclick = () => { const x = crypto.getRandomValues(new Uint8Array(LUNGO)); apri('h', [...x].map(n => LETTERE[n % LETTERE.length]).join('')); };
  $('#duoScrivi').onsubmit = e => { e.preventDefault(); const c = pulisciCodice($('#duoCod').value), ok = codiceOk(c); vedi('#duoSbaglio', !ok); if (ok) { $('#duoCod').blur(); apri('p', c); } }; $('#duoCod').oninput = () => vedi('#duoSbaglio', false);
  for (const s of ['#duoIndietro', '#duoAnnulla', '#duoLascia', '#duoNoOk']) $(s).onclick = casa; $('#duoRitenta').onclick = () => apri(S.ruolo, S.cod);
  $('#duoManda').onclick = async () => { const url = indirizzo(); try { if (navigator.share) return await navigator.share({ title: 'Mostri in casa', text: 'Vieni a giocare con me!', url }); await navigator.clipboard.writeText(url); scrivi('#duoManda', 'Copiato!'); setTimeout(() => scrivi('#duoManda', 'Manda il collegamento'), 1800); } catch { /* ha chiuso la finestra */ } };
  document.querySelectorAll('#duoModi button').forEach((x, i) => { x.onclick = () => { if (!S || S.ruolo !== 'h') return; S.mo = i; ricordo.scrivi({ mo: i }); suona('tasto'); mostraSala(); manda(); }; });
  tastierina($('#duoCod'), { titolo: 'Codice', tasti: LETTERE, lungo: LUNGO, fatto: 'Entra', ok: () => $('#duoScrivi').requestSubmit() }); tastierina($('#duoNome'), { titolo: 'Il tuo nome', tasti: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÈÉÌÒÙ', lungo: 12, piccole: true, fatto: 'Fatto' });
  $('#duoNome').onchange = () => { ricordo.scrivi({ nome: pulisciNome($('#duoNome').value) }); if (S) manda(); }; $('#duoNome').onkeydown = $('#duoCod').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'duoNome') e.target.blur(); };
  $('#duoPronto').onclick = () => { if (!S) return; $('#duoNome').blur(); if (S.preparato) pronto(); else G.avvia(); }; // il permesso di telecamera e movimento si chiede dentro questo tocco
  addEventListener('click', e => { if (S && S.fase === 'sala' && G.stato === 'porte' && e.target.closest?.('#inizia')) { e.stopPropagation(); e.preventDefault(); pronto(); } }, true);
  $('#duoOltre').onclick = () => { if (!S) return; if (S.fase === 'partita') { S.salta = true; return; } esci(); G.comincia(); };
  $('#duoAncora').onclick = () => { S.pr = true; disegnaFine(); manda(); }; $('#duoAltro').onclick = () => { S.fase = 'sala'; mostraSala(); G.scheda('duoSala'); manda(); }; $('#duoFineVia').onclick = () => { esci(); G.casa(); };
  $('#duoCade').addEventListener('pointerdown', e => { if (!Q?.cade || Q.mo === SFIDA) return; e.preventDefault(); Q.tp++; vibra(12); if (Q.tp % 4 === 0) suona('bolla'); });
  su('ondata', ({ P }) => { if (!Q || !S || S.fase !== 'partita' || Q.mo !== INSIEME) return; Q.P = P; if (!presente()) return; const capi = P.coda.filter(k => G.M.TIPI[k].capo), altri = P.coda.filter(k => !G.M.TIPI[k].capo); altri.length = Math.max(2, Math.ceil(altri.length * SOLITO.quota)); altri.splice(2, 0, ...capi); P.coda = altri; P.tot = altri.length; });
  su('nasce', ({ m }) => { if (Q && Q.mo === INSIEME && m.T.capo && presente()) { m.vita *= 1.6; m.max *= 1.6; } });
  su('morto', ({ m, P }) => { if (!Q || S?.fase !== 'partita') return; Q.uc++; if (Q.mo === INSIEME) { if (m.T.capo) { Q.cb++; nota('Gigante sconfitto: la casa guadagna un cuore!'); } return; } Q.serie = P.combo <= 1 ? 1 : Q.serie + 1; if (Q.serie < soglia() || !presente()) return; Q.serie = 0; const k = DISPETTI[Q.prossimo++ % 3], buoni = SPEDIBILI.filter(x => P.ondata >= x[1]), t = k === 'mostro' ? buoni[Math.floor(Math.random() * buoni.length)][0] : ''; spedisci(k, t); suona('spedito'); nota(`${k === 'mostro' ? G.M.TIPI[t].nome + ' spedito' : DETTO[k] + ' spedit' + (k === 'melma' ? 'a' : 'o')} ${a_()}!`); manda(); });
  let entrato = false; su('menu', () => { if (S) esci(); setTimeout(() => { tastoMenu(); const c = !entrato && collegamentoNelLink(); entrato = true; if (!c) return; if (impossibile()) return G.scheda('duoNo'); apri('p', c); }); });
  document.addEventListener('visibilitychange', () => { if (S) { manda(); if (!document.hidden) S.visto = Math.max(S.visto, S.tu ? ora() - 2500 : -1e9); } }); addEventListener('pagehide', () => { if (S?.rete) { S.rete.manda({ ...stato(), ad: true }); S.rete.chiudi('ora'); } }); addEventListener('pageshow', e => { if (e.persisted && S) location.reload(); });
  setInterval(battito, 100); if (PROVA) window.D = { get S() { return S; }, get Q() { return Q; }, cuori: () => Q && cuori(), presente, arrivo, leggi, SOLITO };
  return { caduta, finita, poi };
}
