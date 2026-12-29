// Collegamento diretto tra i telefoni (WebRTC): i messaggi vanno da un telefono all'altro senza passare da un server.
// Il servizio PeerJS serve solo a presentarli all'inizio, usando il codice della partita. Chi invita sta al centro, gli altri si collegano a lui.
export const EDIZIONE = 33, OGNI = 32;
const NOME = 'oca-cavernicola-', RETE = () => window.__retePeer || {};
export function apriStanza(codice, ruolo, arriva, finita) {
  const altro = ruolo === 'h' ? 'p' : 'h', gente = new Map(), fili = new Set(), nati = Date.now(); let peer = null, ultimo = null, ora = 0, chiuso = false, nota = null, stato = 'apro', riprova = 0, tenta = 0, rtt = 0, via = '';
  const pulito = q => JSON.parse(JSON.stringify(q)), dopo = (s, f) => { clearTimeout(riprova); riprova = setTimeout(f, s * 1000); };
  if (!window.Peer || !window.RTCPeerConnection) { setTimeout(finita); return { annota() {}, manda() {}, veloce() {}, dettagli: () => 'questo browser non sa collegarsi', connessa: false, soloLettura: false }; }
  const elenco = () => { const t = Date.now(); for (const [id, x] of gente) if (t - x.visto > 15000) gente.delete(id); arriva([...gente.values()].map(x => ({ q: { ...x.base, f: x.f, n: x.n }, k: 'diretta', visto: x.visto }))); };
  const spedisci = (c, m) => { if (!c.open) return; try { c.send(m); } catch (e) { /* il controllo qui sotto se ne accorge */ } }, tutti = m => { for (const c of fili) spedisci(c, m); };
  // ogni filo: messaggi interi {q} oppure solo la parte veloce {f, n}. Possono arrivare in disordine: di ogni parte vale la piu' nuova
  const filo = c => { let id = ''; c.nato = c.sentito = Date.now();
    c.on('open', () => { c.sentito = Date.now(); if (ruolo === 'p') { stato = 'ok'; tenta = 0; } fili.add(c); if (ultimo) spedisci(c, { q: ultimo }); percorso(c); });
    c.on('data', m => { if (!m || typeof m !== 'object') return; c.sentito = Date.now(); if (typeof m.p === 'number') return spedisci(c, { o: m.p }); if (typeof m.o === 'number') { const g = performance.now() - m.o; if (g >= 0 && g < 20000) rtt = rtt ? rtt + (g - rtt) * .3 : g; return; }
      if (m.q && typeof m.q === 'object') { const q = m.q; if (q.r !== altro || q.cod !== codice || typeof q.n !== 'number') return; const io = altro === 'h' ? 'h' : q.id; if (typeof io !== 'string' || io.length > 14) return; id = io; let x = gente.get(id); if (!x || x.filo !== c) { if (x && x.filo.nato > c.nato) return; if (x) x.filo.close(); if (gente.size > 7 && !x) return; gente.set(id, x = { base: q, f: q.f, n: q.n, nb: q.n, filo: c, visto: Date.now() }); } if (q.n >= x.nb) { x.base = q; x.nb = q.n; } if (q.n >= x.n) { x.f = q.f; x.n = q.n; } x.visto = Date.now(); }
      else if (m.f && typeof m.f === 'object' && typeof m.n === 'number') { const x = gente.get(id); if (!x || x.filo !== c || m.n <= x.n) return; x.f = m.f; x.n = m.n; x.visto = Date.now(); } else return;
      elenco(); });
    const fine = () => { if (!fili.delete(c) && c.finito) return; c.finito = true; if (ruolo === 'p' && !chiuso) { stato = 'ricollego'; dopo(.6, collega); } }; c.on('close', fine); c.on('error', fine); };
  const percorso = c => setTimeout(async () => { try { const s = await c.peerConnection.getStats(); let k = null; s.forEach(r => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) k = r; }); const l = k && s.get(k.localCandidateId), r = k && s.get(k.remoteCandidateId); via = !l ? '' : l.candidateType === 'relay' || r?.candidateType === 'relay' ? 'con ponte' : l.candidateType === 'host' && r?.candidateType === 'host' ? 'stessa rete' : 'diretto'; } catch (e) { /* solo informativo */ } }, 2500);
  // chi segue cerca chi invita; se non lo trova riprova, sempre piu' piano fino a 4 secondi
  let mio = null; const collega = () => { if (chiuso || ruolo !== 'p' || !peer) return; if (peer.destroyed) return apri(); if (peer.disconnected) { try { peer.reconnect(); } catch (e) { return apri(); } return dopo(2, collega); } if (!peer.open) return dopo(1, collega); if (mio && mio.open) return; if (mio) { mio.finito = true; try { mio.close(); } catch (e) { /* gia' chiuso */ } } tenta++; stato = 'cerco'; mio = peer.connect(NOME + codice, { reliable: false, serialization: 'json' }); if (mio) filo(mio); dopo(Math.min(12, 6 + tenta), collega); };
  const apri = () => { if (chiuso) return; if (peer) { try { peer.destroy(); } catch (e) { /* gia' chiuso */ } } const P = peer = ruolo === 'h' ? new Peer(NOME + codice, RETE()) : new Peer(RETE());
    P.on('open', () => { if (P !== peer) return; if (ruolo === 'h') { stato = 'ok'; tenta = 0; } else collega(); }); P.on('connection', c => { if (ruolo !== 'h') return c.close(); if (fili.size > 11) return c.close(); filo(c); });
    const attesa = () => Math.min(10, 1.2 * 1.6 ** Math.min(6, tenta)); // se il servizio non risponde si riprova sempre piu' piano
    P.on('disconnected', () => { if (P !== peer || chiuso || ruolo !== 'h') return; tenta++; dopo(attesa(), risveglia); });
    P.on('error', e => { if (P !== peer || chiuso) return; const k = e?.type || 'no'; if (k === 'peer-unavailable') { stato = 'cerco'; return dopo(Math.min(4, 1 + tenta * .5), collega); } if (k === 'browser-incompatible') { chiuso = true; return finita(); } if (k === 'webrtc') return; stato = k; if (P.destroyed) tenta++; /* codice ancora occupato dopo una ricarica, o rete assente: si riprova */ dopo(attesa(), ruolo === 'h' ? risveglia : collega); }); };
  const risveglia = () => { if (chiuso || !peer || peer.open) return; if (peer.destroyed || !peer.disconnected) return apri(); try { peer.reconnect(); } catch (e) { apri(); } };
  apri();
  const manda = q => { ora = Math.max(ora + 1, Date.now()); ultimo = pulito({ ...q, ...(ultimo && ultimo.f ? { f: ultimo.f } : {}), r: ruolo, cod: codice, n: ora }); tutti({ q: ultimo }); };
  const veloce = (f, tutto) => { if (!ultimo) return; ora = Math.max(ora + 1, Date.now()); ultimo = { ...ultimo, f, n: ora }; const m = tutto ? { q: ultimo } : { f, n: ora }; for (const c of fili) if (tutto || !(c.dataChannel?.bufferedAmount > 6000)) spedisci(c, m); /* se la rete e' piena si salta un giro: il prossimo contiene tutto */ };
  // segnale di vita e controllo: un filo muto da troppo tempo si chiude e si rifa'
  let giro = 0; setInterval(() => { if (chiuso) return; const t = Date.now(); for (const c of [...fili]) { if (t - c.sentito > 7000 && !document.hidden) { fili.delete(c); c.finito = true; try { c.close(); } catch (e) { /* gia' chiuso */ } if (c === mio) { mio = null; stato = 'ricollego'; dopo(.3, collega); } } else spedisci(c, { p: performance.now() }); } if (++giro % 3 === 0 && ultimo) manda(ultimo); elenco(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden || chiuso) return; for (const c of fili) c.sentito = Date.now() - 3500; if (ultimo) manda(ultimo); tenta = 0; risveglia(); });
  addEventListener('pagehide', () => { try { peer?.destroy(); } catch (e) { /* si sta chiudendo */ } }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const dettagli = () => `${stato === 'ok' ? fili.size ? 'collegati ' + fili.size : 'pronto' : stato}${rtt && fili.size ? ` · ${rtt.toFixed(0)} ms andata e ritorno` : ''}${via && fili.size ? ' · ' + via : ''} · ed. ${EDIZIONE}`;
  window.ocaRete = () => dettagli() + (nota ? ' | ' + nota() : '');
  return { annota: f => { nota = f; }, manda, veloce, dettagli, get connessa() { return !chiuso && (ruolo === 'h' ? !!peer && (peer.open || fili.size > 0) : fili.size > 0); }, soloLettura: false };
}
