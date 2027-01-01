// Le schede fuori dalla partita: missioni, officina, album, sfida del giorno e il racconto di fine partita.
import { vibra } from './vibra.js';
import * as THREE from 'three';
import * as M from './mostri.js';
import { suona } from './suoni.js';
import { dati, ORDINE, OFFICINA, aperta, consigliata, stelleTotali, livello, costo, compra, siPuoComprare, sfidaFatta, oggi } from './progressi.js';
import { promessa } from './bacchetta.js';
import { MISSIONI, SOGLIE, ONDATE_SFIDA, sfidaDi } from './missioni.js';
const $ = s => document.querySelector(s), it = n => n.toLocaleString('it');
let C = null, tornaA = 'menu'; // C = { R, gioca(id), scheda(id) } da main.js
// crea un elemento: el('div', 'classe', figli o testo...)
const el = (che, cl = '', ...figli) => { const e = document.createElement(che); if (cl) e.className = cl; e.append(...figli.filter(f => f != null && f !== false)); return e; };
const moneta = (n, prima = '') => el('span', 'soldi', prima, el('i', 'moneta'), it(n)), stelle = (n, tot = 3) => { const s = el('span', 'stelle'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} stelle su ${tot}`); for (let i = 0; i < tot; i++) s.append(el('i', i < n ? 'si' : '')); return s; };
const barra = q => { const i = el('i'); i.style.width = Math.max(0, Math.min(1, q)) * 100 + '%'; return el('div', 'barra', i); };

// --- album: che cosa si dice di ognuno
const VOCI = {
  greendemon: ['Dice di essere cattivissimo. Poi inciampa nel tappeto.', 'Colpito, si fa in due. Beccalo mentre spia e resta uno solo.'],
  ghost: ['Si è lavato a novanta gradi e adesso è un po\' ristretto.', 'Se lo fissi svanisce e ricompare di lato. Spara subito.'],
  bat: ['Dorme a testa in giù e poi si lamenta del mal di testa.', 'Un colpo basta. Aspetta che finisca la curva.'],
  crab: ['Cammina di lato perché davanti ha litigato con tutti.', 'Ti ruba metà dei colpi e scappa. Fermalo e riavrai il caricatore pieno.'],
  skull: ['Ha perso il corpo alle carte. Vuole la rivincita.', 'Fa finta di saltarti addosso, poi ride. Spara mentre ride: vale triplo.'],
  alien: ['Tre pianeti visitati, nessuna recensione positiva.', 'Quando si gonfia mira alla bocca. Gli sputi si colpiscono in volo.'],
  cthulhu: ['Otto tentacoli e non trova mai le chiavi di casa.', 'Sputa da lontano: mira agli occhi quando si gonfia.'],
  demon: ['Fa paura a tutti tranne che a sua nonna.', 'Para tutto col coperchio. Aspetta la bocca aperta o dagli un pugno.'],
  zombi: ['Gli hanno detto di aprire la mente. Ha esagerato.', 'Colpito al corpo cade e si rialza. Un colpo alla testa e resta giù.'],
  zombina: ['Dorme da tre secoli e i capelli lo dimostrano.', 'Barcolla piano, poi scatta. Sparale mentre barcolla.'],
  cyclops: ['Un occhio solo, ma vede benissimo che cosa c\'è in frigo.', 'Mira all\'occhio. Dopo il morso resta senza fiato: è il momento.'],
  strega: ['Ha aperto i buchi nei muri solo per far uscire i pipistrelli.', 'Quando alza le braccia colpisci il cuore verde: l\'incantesimo si spezza.'],
  yellowdragon: ['Ha smesso di fumare tre volte.', 'Quando si gonfia, mira alla bocca. Le palle si colpiscono in volo.'],
};
const voce = t => VOCI[t] || ['Nessuno sa da dove venga. Nemmeno lui.', 'Colpiscilo finché non smette.'], quale = {}; let studio = null;
const tipi = () => Object.keys(M.TIPI), scoperti = () => tipi().filter(t => dati.album[t]).length;
// il ritratto e' una foto del modello vero, scattata una volta sola in un angolo della tela
function ritratto(tipo) {
  if (quale[tipo]) return quale[tipo]; const R = C.R; if (!studio) { studio = { s: new THREE.Scene(), c: new THREE.PerspectiveCamera(26, 1, .1, 20) }; const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-1, 2, 3); studio.s.add(new THREE.HemisphereLight(0xffffff, 0x6b7a72, 2.2), l); }
  const m = M.crea(tipo), a = m.T.alt, w = new THREE.Vector2(), n = 192, pr = R.getPixelRatio(); m.mix.stopAllAction(); m.ora = null; M.anima(m, 'Idle'); m.mix.update(.3); m.in_.scale.setScalar(m.k); m.in_.rotation.set(0, 0, 0); m.g.rotation.set(0, .45, 0); m.pos.set(0, 0, 0); for (const x of m.mats) { x.opacity = 1; x.emissive.set(0); } studio.s.add(m.g); m.ombra.visible = m.punto.visible = m.icona.visible = false; const su = m.T.tomba ? .24 : 0; /* gli zombie sono alti e stretti: si fotografa il busto */ studio.c.position.set(0, a * (.1 + su), a * (su ? 1.75 : 3.1)); studio.c.lookAt(0, a * su, 0);
  R.getSize(w); R.setViewport(0, 0, n / pr, n / pr); R.setScissor(0, 0, n / pr, n / pr); R.setScissorTest(true); R.clear(); R.render(studio.s, studio.c); const c = document.createElement('canvas'), t = R.domElement; c.width = c.height = n; c.getContext('2d').drawImage(t, 0, t.height - n, n, n, 0, 0, n, n); R.clear(); R.setScissorTest(false); R.setViewport(0, 0, w.x, w.y); m.g.rotation.set(0, 0, 0); studio.s.remove(m.g); m.mix.stopAllAction(); m.ora = null; M.via(m); return quale[tipo] = c;
}
function mettiRitratto(box, tipo) { setTimeout(() => { try { const c = ritratto(tipo), k = document.createElement('canvas'); k.width = k.height = c.width; k.getContext('2d').drawImage(c, 0, 0); box.prepend(k); } catch (e) { console.error(e); } }, 0); return box; }

// --- schede
const corpo = id => $(`#${id} .corpo`), borse = () => { for (const b of document.querySelectorAll('.borsa')) b.replaceChildren(moneta(dati.monete)); };
const FAI = {
  missioni() { $('#missioni .nota').textContent = `${stelleTotali()} stelle su ${ORDINE.length * 3}`; corpo('missioni').replaceChildren(...ORDINE.map((id, i) => { const K = MISSIONI[id], si = aperta(id), n = dati.stelle[id] || 0, b = el('button', 'carta' + (si ? id === consigliata() ? ' ora' : '' : ' chiusa'), el('span', 'riga', el('b', '', K.nome), stelle(n)), el('span', '', si ? K.breve : `Finisci "${MISSIONI[ORDINE[i - 1]].nome}" per aprirla`), si && n < 3 && el('small', '', `Prossima stella: ${K.stelle[n].toLowerCase()}`), id === 'strega' && el('small', 'palio', promessa())); b.disabled = !si; b.onclick = () => C.gioca(id); return b; })); },
  officina() { const c = corpo('officina'), su = c.scrollTop; c.replaceChildren(...Object.keys(OFFICINA).map(k => { const O = OFFICINA[k], l = livello(k), p = costo(k), max = p === undefined, b = el('button', max ? 'due' : '', max ? 'Al massimo' : moneta(p)); b.disabled = max || p > dati.monete; b.setAttribute('aria-label', max ? `${O.nome}: al massimo` : `Compra ${O.nome} per ${p} monete`); b.onclick = () => { if (!compra(k)) return; suona('monete'); vibra(20); FAI.officina(); borse(); };
    const t = el('span', 'tacche'); for (let i = 0; i < O.costi.length; i++) t.append(el('i', i < l ? 'si' : '')); return el('div', 'carta compra', el('div', '', el('b', '', O.nome), el('span', '', O.cosa), t, !max && p > dati.monete && el('small', '', `Ti mancano ${it(p - dati.monete)} monete`)), b); })); c.scrollTop = su; },
  album() { $('#album .nota').textContent = `${scoperti()} mostri su ${tipi().length}`; corpo('album').replaceChildren(...tipi().map(t => { const n = dati.album[t] || 0, T = M.TIPI[t], [battuta, dritta] = voce(t); return el('div', 'carta mostro' + (n ? '' : ' ignoto'), mettiRitratto(el('div', 'foto'), t), el('div', '', el('span', 'riga', el('b', '', n ? T.nome : '???'), n > 0 && el('small', '', `${it(n)} ${n === 1 ? 'sconfitto' : 'sconfitti'}`)), el('span', '', n ? battuta : T.capo ? 'Un gigante. Si fa vedere quando la partita si fa seria.' : 'Non l\'hai ancora sconfitto.'), n > 0 && el('small', '', dritta))); })); },
  sfida() { const S = sfidaDi(oggi()), fatta = sfidaFatta(); $('#sfida .corpo').replaceChildren(el('div', 'carta ferma', el('small', '', new Date().toLocaleDateString('it', { weekday: 'long', day: 'numeric', month: 'long' })), el('b', 'grande', S.regola.nome), el('span', '', S.regola.cosa)), el('p', '', `${ONDATE_SFIDA} ondate con un gigante in fondo. Oggi i mostri sono gli stessi per tutti: confronta i punti con chi gioca in casa tua.`),
    fatta ? el('div', 'carta ferma', el('small', '', 'Il tuo punteggio di oggi'), el('span', 'num', it(dati.sfida.punti)), el('span', '', `Arrivi all'ondata ${dati.sfida.ondata}. Domani la regola cambia.`)) : el('p', 'forte', 'Hai un solo tentativo che conta. Poi puoi rifarla per allenarti.')); $('#giocaSfida').textContent = fatta ? 'Rigioca per allenarti' : 'Gioca la sfida'; $('#giocaSfida').onclick = () => C.gioca('sfida'); },
};
export function apri(id, da = 'menu') { tornaA = da; FAI[id](); borse(); corpo(id).scrollTop = 0; C.scheda(id); }
export function menuPronto() { const id = consigliata(), nuovo = !dati.partite && !dati.punti; $('#gioca').replaceChildren('Gioca', el('small', '', MISSIONI[id].nome)); $('#gioca').onclick = () => C.gioca(id); $('#strumenti').style.display = ''; $('#menu .borsa').style.display = ''; $('#menu .bollo-o').hidden = !siPuoComprare(); $('#menu .bollo-s').hidden = sfidaFatta(); borse(); if (!nuovo) $('#menu .piede p:nth-child(2)').textContent = 'Occhio ai mobili veri!'; }

// --- fine partita: che cosa e' successo, che cosa si e' aperto, quanto manca al prossimo traguardo
export function racconta(P, { id, vinta, stelle: n, novita, successiva }) {
  const K = MISSIONI[id], F = $('#fine'), v = (a, b) => el('div', '', el('span', '', a), el('div', 'num', b)); F.classList.toggle('vinta', vinta); $('#fine h2').textContent = vinta ? id === 'sfida' ? 'Sfida finita!' : K.vittoria : P.perche && K.persa || 'Ti hanno preso!';
  const st = $('#fineStelle'); st.replaceChildren(); if (K && (vinta || id === 'infinita')) { const s = stelle(n); st.append(s); [...s.children].forEach((x, i) => { x.style.animationDelay = `${.25 + i * .3}s`; if (i < n) setTimeout(() => { if (F.classList.contains('si')) suona('stella', i); }, 250 + i * 300); }); }
  const quasi = id === 'sfida' ? P.sfida.vale ? 'Punteggio registrato per oggi.' : `Era un allenamento: il tuo punteggio di oggi resta ${it(dati.sfida.punti)}.` : id === 'infinita' ? n < 3 ? `Alla prossima stella ${SOGLIE[n] - P.superate === 1 ? 'mancava un\'ondata' : `mancavano ${SOGLIE[n] - P.superate} ondate`}.` : 'Hai tutte le stelle: ora conta il record.' : vinta ? '' : `${P.perche || ''} ${K.mancava(P)}`.trim();
  $('#esito').textContent = quasi; $('#esito').style.display = quasi ? '' : 'none';
  $('#fine .cifre').replaceChildren(v('Punti', it(P.punti)), v('Mostri', P.uccisi), v('Mira', (P.sparati ? Math.round(P.presi / P.sparati * 100) : 0) + '%'), v('Monete', '+' + P.monete));
  const novi = novita.filter(x => x.che !== 'mostro'), mostri = novita.filter(x => x.che === 'mostro'), box = $('#novita'); box.replaceChildren(...novi.map(x => el('div', 'carta nuova', el('small', '', x.che === 'missione' ? 'Missione aperta' : x.titolo || 'Record'), el('b', '', x.che === 'missione' ? MISSIONI[x.id].nome : x.testo))));
  if (mostri.length) box.append(el('div', 'carta nuova facce', el('small', '', mostri.length === 1 ? `Nuovo nell'album: ${M.TIPI[mostri[0].id].nome}` : `${mostri.length} nuovi mostri nell'album`), el('div', '', ...mostri.map(x => mettiRitratto(el('span', 'foto'), x.id)))));
  const mete = [], k = Object.keys(OFFICINA).filter(x => costo(x) !== undefined).sort((a, b) => costo(a) - costo(b)), posso = k.filter(x => costo(x) <= dati.monete), manca = k.find(x => costo(x) > dati.monete);
  if (posso.length) { const x = Object.keys(OFFICINA).filter(y => posso.includes(y)).sort((a, b) => livello(a) - livello(b))[0], b = el('button', 'meta pronta', el('span', '', `Puoi prendere: ${OFFICINA[x].nome}`), el('small', '', 'Vai in officina')); b.onclick = () => apri('officina', 'fine'); mete.push(b); } else if (manca) mete.push(el('div', 'meta', el('span', '', `Ancora ${it(costo(manca) - dati.monete)} monete per ${OFFICINA[manca].nome}`), barra(dati.monete / costo(manca))));
  const avute = K ? dati.stelle[id] || 0 : 3; if (avute < 3) mete.push(el('div', 'meta', el('span', '', `Prossima stella: ${K.stelle[avute].toLowerCase()}`), id === 'infinita' && barra(P.superate / SOGLIE[avute]))); else if (scoperti() < tipi().length) mete.push(el('div', 'meta', el('span', '', `Album: ${scoperti()} mostri su ${tipi().length}`), barra(scoperti() / tipi().length)));
  $('#mete').replaceChildren(...mete); $('#dritta').textContent = !vinta && K ? 'Consiglio: ' + K.consiglio : '';
  const a = $('#avanti'); a.style.display = successiva ? '' : 'none'; if (successiva) { a.replaceChildren(el('small', '', 'Avanti'), MISSIONI[successiva].nome); a.onclick = () => C.gioca(successiva); } $('#ancora').className = successiva ? 'due' : ''; $('#ancora').textContent = id === 'sfida' ? 'Allenati ancora' : 'Gioca ancora'; $('#nuovi').style.display = id === 'sfida' ? 'none' : ''; $('#fine .bollo-o').hidden = !siPuoComprare(); $('#fine .corpo').scrollTop = 0; borse();
}
export function prepara(c) { C = c; for (const b of document.querySelectorAll('[data-apri]')) b.onclick = () => { suona('tasto'); apri(b.dataset.apri, b.closest('.scheda').id); }; for (const b of document.querySelectorAll('[data-indietro]')) b.onclick = () => { suona('tasto'); if (tornaA === 'menu') menuPronto(); $('#fine .bollo-o').hidden = !siPuoComprare(); borse(); C.scheda(tornaA); }; }
