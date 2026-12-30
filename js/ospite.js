// Chi ha inquadrato il codice: sceglie il cavernicolo e poi vede e gioca la stessa partita sul suo telefono.
import { scelta } from './lingua.js';
import { apriStanza } from './stanza.js';
export function creaOspite({ codice, insieme, esci, colori, collega, suona, dentro, guarda, finita }) {
  document.body.classList.add('ospite'); const NOME = 'Partita ' + codice.toUpperCase(), NO = 'Controlla che questo telefono sia su internet. Se continua, mettete i telefoni sulla stessa rete Wi-Fi.';
  const el = document.createElement('section'); el.id = 'osp'; el.innerHTML = '<div class="q"><h2></h2><p></p><div class="carte" hidden></div><div class="aiuto" hidden><button class="ri">Riprova</button><button class="so piatto">Gioca da solo</button><small></small></div></div>'; el.firstChild.append(scelta()); document.body.append(el);
  const $ = s => el.querySelector(s), carte = $('.carte'), aiuto = $('.aiuto'); let visto = '';
  // mostra un pannello; si ridisegna solo se cambia qualcosa
  const mostra = (a, b = '', { c = false, x = false, sotto = false } = {}) => { const k = [a, b, c, x, sotto].join('|'); if (k === visto) return; visto = k; el.hidden = !a; el.classList.toggle('sotto', sotto); $('h2').textContent = a; $('p').textContent = b; $('p').hidden = !b; carte.hidden = !c; aiuto.hidden = !x; };
  $('.ri').onclick = () => location.reload(); $('.so').onclick = () => { location.hash = 'gioco'; location.reload(); };
  const KC = 'ocaCavernicolo'; let c = null; try { const v = JSON.parse(sessionStorage.getItem(KC) || 'null'); if (v && v[0] === codice && v[1] >= 0 && v[1] < colori.length) c = v[1]; } catch (e) { /* facoltativo */ }
  const scegli = i => { c = i; try { sessionStorage.setItem(KC, JSON.stringify([codice, i])); } catch (e) { /* facoltativo */ } manda(); };
  colori.forEach((x, i) => { const b = document.createElement('button'); b.style.setProperty('--c', x.c); b.innerHTML = `<img src="volti/${x.n.toLowerCase()}.jpg" alt=""><b>${x.n}</b>`; b.onclick = () => { suona(); entro = Date.now(); scegli(i); giro(); }; carte.append(b); });
  let st = null, s = null, x = null, rotta = false, entro = 0, fermi = 0; const nati = Date.now(), manda = () => { if (st) st.manda({ id: insieme.id, c, pf: 1 }); };
  mostra('Mi collego…', NOME); st = apriStanza(codice, 'p', L => { if (rotta) return; x = L[0] || null; s = x && x.q; if (s) { if (s.g) insieme.arriva(s); giro(); } }, () => { rotta = true; giro(); }); collega(st); manda();
  const mio = () => s && s.pl && Number.isInteger(s.pl[insieme.id]) ? s.pl[insieme.id] : -1;
  const giro = () => { $('small').textContent = st ? st.dettagli() : ''; const t = Date.now(); if (rotta) return mostra('Non riesco a collegarmi', NO, { x: true });
    if (!s) return mostra('Cerco la partita…', t - nati > 14000 ? 'Sull\'altro telefono il gioco deve restare aperto e in primo piano. Continuo a cercare.' : NOME, { x: t - nati > 14000 });
    if (t - x.visto > 12000 || insieme.fermo()) { fermi++; return fermi < 14 && s.g ? mostra('Aspetto l\'altro telefono…', '', { sotto: true }) : mostra('Partita in pausa', 'Sull\'altro telefono il gioco non è in primo piano. Quando torna, riparte da solo.', { x: t - x.visto > 20000 }); } fermi = 0;
    if (!s.g) { if (insieme.attivo || finita()) { insieme.spegni(); esci(); } const io = mio(); if (io >= 0) { entro = 0; return mostra('Sei ' + colori[io].n + '!', 'Aspetto che il tuo amico cominci. Puoi ancora cambiare.', { c: segna(io) }); }
      if (c !== null && !(s.li || []).includes(c)) c = null; if (c !== null) { if (entro && t - entro > 12000) return mostra('Non riesco a entrare', st.soloLettura ? 'Questo account può solo guardare. Chi ha creato il gioco deve aprire Condividi e invitare la tua email come Editor.' : 'L\'altro telefono non risponde. Tocca Riprova.', { x: true }); entro ||= t; return mostra('Entro in gioco…', NOME); }
      return mostra('Scegli il tuo cavernicolo', (s.li || []).length ? '' : 'Adesso sono tutti presi. Chiedi al tuo amico di liberarne uno.', { c: segna(-1) }); }
    if (!insieme.attivo) return mostra(s.cp ? 'Entro nella partita…' : 'Rientri tra poco', s.cp ? NOME : 'La partita è già cominciata: la vedi dal prossimo turno.');
    if (insieme.indietro()) return mostra('Raggiungo la partita…', '', { sotto: true });
    if (dentro()) { entro = 0; return mostra(''); }
    if ((s.li || []).length && !s.w) return mostra(guarda() ? 'Stai guardando' : '', 'Vuoi giocare? Prendi il posto di un cavernicolo del computer.', { c: segna(-1), sotto: true }); mostra(''); };
  // spegne i cavernicoli gia' presi e segna il proprio
  const segna = io => { [...carte.children].forEach((b, i) => { b.disabled = i !== io && !(s.li || []).includes(i); b.classList.toggle('io', i === io); }); return 'c' + io + (s.li || []).join(''); };
  setInterval(giro, 500); return { giro };
}
