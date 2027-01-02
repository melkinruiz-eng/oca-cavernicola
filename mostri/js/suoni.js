// Suoni creati sul momento. Quelli dei mostri arrivano dalla loro direzione: con le cuffie si sente chi e' alle spalle.
let A = null, M = null, MU = null, TE = null, R = null, muto = false; try { muto = !!localStorage.getItem('mostri-muto'); } catch { /* navigazione privata */ }
export function accendi() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* solo iPhone recenti */ }
  if (A) { A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A = new C(); A.resume();
  M = A.createGain(); M.gain.value = muto ? 0 : .9; const co = A.createDynamicsCompressor(); M.connect(co).connect(A.destination); MU = A.createGain(); MU.gain.value = .5; MU.connect(M); TE = A.createGain(); TE.gain.value = 0; TE.connect(M);
  R = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = R.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
for (const n of ['pointerup', 'touchend', 'pageshow']) addEventListener(n, () => { if (A && A.state !== 'running' && !document.hidden) A.resume().catch(() => {}); }, true);
export const zitto = si => { muto = si; try { localStorage.setItem('mostri-muto', si ? 1 : ''); } catch { /* navigazione privata */ } if (M) M.gain.setTargetAtTime(si ? 0 : .9, A.currentTime, .03); };
export const eMuto = () => muto;
// p = posizione rispetto alla testa di chi gioca (destra, alto, dietro)
const uscita = (p, dopo = 3) => { if (!p) return M; const n = A.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1.6; n.rolloffFactor = .7; if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z); n.connect(M); setTimeout(() => n.disconnect(), dopo * 1000 + 500); return n; };
// lo stesso punto girato di un angolo intorno alla testa, oppure a meta' strada (k) verso il punto q
const attorno = (p, a, k = 0, q = p) => { const x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, l = Math.hypot(x, z) || 1, r = Math.max(1.2, l) / l, c = Math.cos(a), s = Math.sin(a); return { x: (x * c - z * s) * r, y: p.y + (q.y - p.y) * k, z: (x * s + z * c) * r }; };
function nota(f, d, { tipo = 'triangle', v = .25, f2 = 0, w = 0, a = .004, u = M, trema = 0, q = 0 } = {}) {
  const t = A.currentTime + w, o = A.createOscillator(), g = A.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  if (trema) { const l = A.createOscillator(), h = A.createGain(); l.frequency.value = trema; h.gain.value = f * .25; l.connect(h).connect(o.frequency); l.start(t); l.stop(t + d); }
  if (q) { const z = A.createBiquadFilter(); z.type = 'lowpass'; z.frequency.value = q; z.Q.value = 4; o.connect(z).connect(g); } else o.connect(g); g.connect(u); o.start(t); o.stop(t + d + .05);
}
function soffio(d, { v = .3, f = 900, f2 = 0, Q = 1, w = 0, u = M, tipo = 'bandpass', a = .003 } = {}) {
  const t = A.currentTime + w, s = A.createBufferSource(), z = A.createBiquadFilter(), g = A.createGain(); s.buffer = R; s.loop = true; z.type = tipo; z.Q.value = Q; z.frequency.setValueAtTime(f, t); if (f2) z.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(z).connect(g).connect(u); s.start(t, Math.random()); s.stop(t + d + .05);
}
const V = {
  pistola: () => { soffio(.16, { v: .8, f: 2600, f2: 300, tipo: 'lowpass' }); nota(190, .13, { v: .7, f2: 48, tipo: 'square', q: 900 }); soffio(.5, { v: .08, f: 700, w: .05 }); },
  mitra: () => { soffio(.09, { v: .6, f: 3200, f2: 500, tipo: 'lowpass' }); nota(240, .08, { v: .45, f2: 70, tipo: 'square', q: 1100 }); },
  fucile: () => { soffio(.32, { v: 1, f: 1900, f2: 140, tipo: 'lowpass' }); nota(130, .25, { v: .9, f2: 32, tipo: 'square', q: 600 }); soffio(.8, { v: .14, f: 420, w: .08 }); nota(900, .03, { v: .12, w: .38, tipo: 'square' }); nota(620, .04, { v: .12, w: .5, tipo: 'square' }); },
  vuoto: () => nota(1500, .03, { v: .12, tipo: 'square' }), ricarica: () => { [[700, 0], [520, .16], [980, .5]].forEach(([f, w]) => { nota(f, .04, { v: .16, tipo: 'square', w }); soffio(.05, { v: .2, f: 2500, w }); }); },
  colpito: (p, k = 0) => { nota(420 + 160 * k, .07, { v: .28, f2: 900 + 200 * k, tipo: 'sine' }); soffio(.1, { v: .35, f: 500, u: uscita(p, .2) }); },
  muore: p => { const u = uscita(p, 1); nota(330, .4, { v: .5, f2: 60, tipo: 'sawtooth', q: 1400, u, trema: 22 }); soffio(.35, { v: .7, f: 900, f2: 160, u, tipo: 'lowpass' }); nota(784, .12, { v: .13, tipo: 'sine', w: .05 }); nota(1175, .2, { v: .13, tipo: 'sine', w: .12 }); },
  varco: p => { const u = uscita(p, 1.6); soffio(1.4, { v: .9, f: 180, f2: 900, Q: 3, u, a: .5 }); nota(55, 1.4, { v: .8, f2: 110, tipo: 'sawtooth', q: 400, u, trema: 9, a: .3 }); },
  verso: (p, k) => { const u = uscita(p, 1.2), r = .9 + Math.random() * .25; if (k === 'spettro') { nota(420 * r, 1.1, { v: .5, f2: 640 * r, tipo: 'sine', trema: 6, u, a: .25 }); return; } if (k === 'stridulo') { for (let i = 0; i < 3; i++) nota(1700 * r, .09, { v: .3, f2: 2600 * r, tipo: 'sawtooth', q: 4000, u, w: i * .11 }); return; }
    if (k === 'strega') { V.risata(p); return; }
    if (k === 'zombi') { nota(118 * r, 1.25, { v: .9, f2: 84 * r, tipo: 'sawtooth', q: 620, trema: 5, u, a: .3 }); nota(236 * r, 1.1, { v: .28, f2: 150 * r, tipo: 'triangle', trema: 5, u, a: .35 }); soffio(1.1, { v: .3, f: 520, f2: 300, u, a: .3, Q: 4 }); return; }
    const b = k === 'gigante' ? 48 : 92; nota(b * r, .75, { v: 1, f2: b * r * .62, tipo: 'sawtooth', q: 900, trema: 27, u, a: .08 }); soffio(.7, { v: .4, f: 380, u, a: .08, Q: 2 }); },
  // la lapide che gratta il pavimento salendo, e il tonfo di chi cade di schiena
  lapide: p => { const u = uscita(p, 1.8); soffio(1, { v: 1, f: 240, f2: 420, u, a: .12, Q: 2 }); for (let i = 0; i < 9; i++) soffio(.07, { v: .7, f: 900 + Math.random() * 900, u, w: i * .105, Q: 4 }); nota(62, 1, { v: .8, f2: 88, tipo: 'sawtooth', q: 300, trema: 17, u, a: .1 }); nota(90, .22, { v: 1, f2: 40, tipo: 'sine', u, w: .95 }); },
  tonfo: p => { const u = uscita(p, .8); nota(110, .22, { v: 1, f2: 42, tipo: 'sine', u, w: .22 }); soffio(.18, { v: .8, f: 500, f2: 160, tipo: 'lowpass', u, w: .22 }); nota(300, .3, { v: .5, f2: 120, tipo: 'sawtooth', q: 900, u }); },
  carica: p => { const u = uscita(p, .7); nota(140, .6, { v: .8, f2: 420, tipo: 'sawtooth', q: 1500, trema: 32, u, a: .2 }); },
  ronzio: (a, b) => { nota(155, a, { v: 1, tipo: 'square', q: 700, a: .008 }); nota(155, b, { v: 1, tipo: 'square', q: 700, a: .008, w: a + .045 }); },
  morso: () => { soffio(.2, { v: 1, f: 700, f2: 120, tipo: 'lowpass' }); nota(95, .35, { v: .9, f2: 36, tipo: 'square', q: 500 }); },
  sputo: p => { const u = uscita(p, .5); soffio(.3, { v: .6, f: 600, f2: 1800, u }); nota(300, .25, { v: .4, f2: 110, tipo: 'sine', u }); },
  pugno: () => { soffio(.22, { v: .6, f: 400, f2: 1600, a: .06 }); nota(120, .2, { v: .8, f2: 45, tipo: 'sine', w: .06 }); }, bomba: () => { soffio(1.6, { v: 1, f: 900, f2: 60, tipo: 'lowpass' }); nota(90, 1.3, { v: 1, f2: 24, tipo: 'square', q: 300 }); },
  premio: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, .35, { v: .2, w: i * .09 })), via: () => [196, 196, 294].forEach((f, i) => nota(f, .25, { v: .3, tipo: 'sawtooth', q: 1600, w: i * .16 })), fine: () => [392, 370, 349, 262].forEach((f, i) => nota(f, .5, { v: .25, w: i * .24, tipo: 'sawtooth', q: 1100 })),
  // il forziere trattiene il fiato e poi scoppia: piu' e' raro, piu' lunga la fanfara
  rullo: (p, d) => { for (let i = 0; i < 16; i++) { const w = d * (1 - (1 - i / 16) ** 1.6); nota(150 + i * 26, .07, { v: .25 + i * .035, f2: 90 + i * 20, tipo: 'square', q: 900 + i * 120, w }); } nota(220, d, { v: .3, f2: 1250, tipo: 'sawtooth', q: 2600, trema: 24, a: d * .8 }); },
  apriti: (p, g = 0) => { soffio(.6, { v: 1, f: 2600, f2: 160, tipo: 'lowpass' }); nota(90, .4, { v: .9, f2: 40, tipo: 'sine' }); [523, 659, 784, 1047, 1319, 1568, 2093].slice(0, 4 + g).forEach((f, i) => nota(f, .5, { v: .22, w: .05 + i * .07 })); for (let i = 0; i < 9 + g * 4; i++) nota(1900 + Math.random() * 1500, .09, { v: .12, tipo: 'sine', w: .15 + i * .06 }); },
  // la voce della compagna: una sillaba alla volta, diversa per ogni umore
  parla: (p, um) => { const u = p ? uscita(p, .5) : M, [b, s] = { paura: [820, 1.35], rabbia: [430, .8], sonno: [330, .85], triste: [500, .8], festa: [760, 1.4], furba: [560, 1.1] }[um] || [620, 1.1], f = b * (.86 + Math.random() * .34); nota(f, .085, { v: .2, f2: f * s * (.9 + Math.random() * .2), tipo: 'triangle', u, a: .012 }); nota(f * 2.01, .06, { v: .05, tipo: 'square', q: 2400, u, a: .01 }); },
  ciabatta: () => { soffio(.2, { v: .5, f: 500, f2: 1700, Q: 2 }); nota(300, .1, { v: .2, f2: 520, tipo: 'sine' }); soffio(.05, { v: .6, f: 1300, w: .16 }); }, fruscio: () => { soffio(.16, { v: .3, f: 3200, f2: 1500 }); soffio(.14, { v: .22, f: 4200, f2: 2200, w: .17 }); },
  raro: p => { const u = p ? uscita(p, 1.4) : M; [1047, 1319, 1568, 2093, 2637].forEach((f, i) => nota(f, .3, { v: .3, tipo: 'sine', w: i * .07, u })); },
  tasto: () => nota(660, .08, { v: .2, f2: 990, tipo: 'sine' }), cuore: () => { nota(58, .14, { v: .8, tipo: 'sine' }); nota(50, .18, { v: .6, tipo: 'sine', w: .2 }); }, buio: () => { nota(220, 1.3, { v: .35, f2: 40, tipo: 'sawtooth', q: 900 }); soffio(.08, { v: .5, f: 4000 }); },
  // gioco in due
  spedito: () => { soffio(.35, { v: .5, f: 500, f2: 3200, a: .05 }); nota(520, .3, { v: .22, f2: 1400, tipo: 'sine' }); }, arrivato: () => { nota(900, .3, { v: .4, f2: 180, tipo: 'sawtooth', q: 1800, trema: 14 }); soffio(.25, { v: .6, f: 700, f2: 200, tipo: 'lowpass', w: .22 }); },
  bolla: () => { nota(500, .09, { v: .3, f2: 1500, tipo: 'sine' }); soffio(.05, { v: .25, f: 2600, w: .06 }); }, salvo: () => [523, 659, 880, 1047, 1319].forEach((f, i) => nota(f, .3, { v: .22, w: i * .07 })),
  // --- la regia dei mostri: annunci, dispetti, punti deboli.
  bussa: p => { const u = uscita(p, 1.4); [0, .17, .34, .72].forEach((w, i) => { nota(i === 3 ? 125 : 165, .11, { v: 1, f2: 70, tipo: 'sine', u, w }); soffio(.05, { v: .7, f: 900, u, w, Q: 2 }); }); },
  risatina: (p, k = 1) => { const u = uscita(p, 1.4), r = k * (.92 + Math.random() * .16); for (let i = 0; i < 6; i++) nota((720 - i * 45) * r, .1, { v: .55, f2: (520 - i * 45) * r, tipo: 'triangle', u, w: i * .125 }); },
  passetti: (p, q) => { for (let i = 0; i < 7; i++) { const u = uscita(q ? attorno(p, 0, i / 6, q) : attorno(p, (i - 3) * .09), 1.6), w = i * .13; nota(i % 2 ? 210 : 260, .06, { v: .8, f2: 95, tipo: 'sine', u, w }); soffio(.035, { v: .55, f: i % 2 ? 1500 : 2100, u, w }); } },
  spalle: p => { const u = uscita(p, .8); nota(500, .16, { v: .7, f2: 760, tipo: 'square', q: 2200, u }); nota(500, .22, { v: .7, f2: 900, tipo: 'square', q: 2400, u, w: .2 }); },
  beccato: () => [660, 880, 1320].forEach((f, i) => nota(f, .16, { v: .22, tipo: 'square', q: 3000, w: i * .06 })),
  critico: p => { const u = uscita(p, .6); nota(980, .2, { v: .5, f2: 1960, tipo: 'sine', u }); nota(1470, .25, { v: .3, tipo: 'triangle', w: .05 }); soffio(.12, { v: .5, f: 1200, u }); },
  parata: p => { const u = uscita(p, .8); [820, 1230, 2090, 3010].forEach((f, i) => nota(f * (.97 + Math.random() * .06), .5 - i * .08, { v: .34 - i * .05, tipo: 'sine', u })); soffio(.05, { v: .7, f: 5000, u }); },
  apre: p => { const u = uscita(p, 1.2); nota(150, .8, { v: .9, f2: 260, tipo: 'sawtooth', q: 1300, trema: 18, u, a: .12 }); }, soffiata: p => { const u = uscita(p, 1); soffio(.65, { v: .7, f: 300, f2: 1300, u, a: .5, Q: 3 }); nota(180, .65, { v: .4, f2: 420, tipo: 'sine', u, a: .4 }); },
  stordito: p => { const u = uscita(p, 1.6); for (let i = 0; i < 6; i++) nota(1500 + 420 * (i % 2), .12, { v: .3, f2: 1900 + 300 * (i % 2), tipo: 'sine', u, w: i * .16 }); },
  ruba: p => { const u = uscita(p, 1.2); for (let i = 0; i < 4; i++) { nota(1900 + i * 210, .06, { v: .35, tipo: 'square', q: 4000, u, w: i * .07 }); } for (let i = 0; i < 4; i++) nota(560 - i * 40, .1, { v: .5, f2: 400, tipo: 'triangle', u, w: .36 + i * .12 }); },
  restituisce: () => [523, 784, 1047, 1568].forEach((f, i) => { nota(f, .12, { v: .2, tipo: 'triangle', w: i * .05 }); soffio(.03, { v: .2, f: 3000, w: i * .05 }); }),
  sparisce: p => { const u = uscita(p, .8); nota(380, .5, { v: .45, f2: 1500, tipo: 'sine', trema: 11, u }); soffio(.45, { v: .4, f: 700, f2: 4000, u }); }, riappare: p => { const u = uscita(p, .8); nota(1300, .4, { v: .45, f2: 420, tipo: 'sine', trema: 11, u }); },
  finta: p => { const u = uscita(p, .5); soffio(.35, { v: .9, f: 500, f2: 2200, u, a: .1 }); }, sdoppia: p => { const u = uscita(p, .6); nota(300, .1, { v: .7, f2: 900, tipo: 'sine', u }); nota(380, .12, { v: .7, f2: 1200, tipo: 'sine', u, w: .1 }); },
  sfonda: p => { const u = uscita(p, 1.2); nota(110, .35, { v: 1, f2: 38, tipo: 'square', q: 500, u }); soffio(.5, { v: .9, f: 1500, f2: 180, tipo: 'lowpass', u }); for (let i = 0; i < 5; i++) soffio(.05, { v: .4, f: 1800 + Math.random() * 1800, u, w: .16 + i * .09 + Math.random() * .05, Q: 3 }); },
  // la strega: risata che sale e si spezza, strillo, incantesimo
  risata: p => { const u = uscita(p, 2.4), r = .94 + Math.random() * .12; for (let i = 0; i < 9; i++) { const f = (430 + 46 * Math.min(i, 5) - 30 * Math.max(0, i - 5)) * r, w = .05 + i * .135 - i * i * .002; nota(f * 1.35, .115, { v: .75, f2: f * .9, tipo: 'sawtooth', q: 2600, trema: 31, u, w, a: .012 }); soffio(.08, { v: .28, f: 2300, u, w, Q: 5 }); } },
  urlo: p => { const u = uscita(p, 1.4); nota(620, .85, { v: .8, f2: 1450, tipo: 'sawtooth', q: 3200, trema: 26, u, a: .05 }); nota(625, .8, { v: .35, f2: 990, tipo: 'square', q: 2000, trema: 19, u, a: .05 }); soffio(.7, { v: .5, f: 2600, f2: 1200, Q: 3, u, a: .05 }); },
  incanto: p => { const u = uscita(p, 3.2); [147, 175, 208, 294].forEach((f, i) => nota(f, 2.4, { v: .42, f2: f * 1.5, tipo: i % 2 ? 'sawtooth' : 'triangle', q: 1200, trema: 7, u, a: .5, w: i * .09 })); soffio(2.3, { v: .6, f: 300, f2: 2600, Q: 5, u, a: 1.4 }); },
  oink: p => { const u = uscita(p, .9), r = .9 + Math.random() * .25; [0, .16, .3].forEach((w, i) => { nota((620 + i * 190) * r, .13, { v: .8, f2: (980 + i * 260) * r, tipo: 'sawtooth', q: 2600, trema: 38, u, w, a: .01 }); soffio(.1, { v: .45, f: 1500 + i * 300, u, w, Q: 4 }); }); }, lancio: () => { soffio(.4, { v: .6, f: 400, f2: 2400, a: .08, Q: 2 }); },
  // la bacchetta: tintinnio e soffio, il maialino che strilla in volo, lo scoppio morbido
  bacchetta: () => { [1319, 1760, 2349, 2794].forEach((f, i) => nota(f, .22, { v: .15, tipo: 'sine', w: i * .035 })); soffio(.35, { v: .55, f: 500, f2: 3200, a: .04, Q: 2 }); nota(260, .25, { v: .4, f2: 900, tipo: 'sine' }); },
  strillo: p => { const u = uscita(p, 1), r = .95 + Math.random() * .2; nota(900 * r, .55, { v: .6, f2: 1900 * r, tipo: 'sawtooth', q: 3400, trema: 34, u, a: .03 }); nota(1250 * r, .5, { v: .25, f2: 2300 * r, tipo: 'square', q: 2800, trema: 27, u, a: .04 }); },
  scoppio: p => { const u = uscita(p, 1); nota(210, .28, { v: 1, f2: 52, tipo: 'sine', u }); soffio(.5, { v: .8, f: 1400, f2: 260, tipo: 'lowpass', u }); nota(640, .14, { v: .5, f2: 1500, tipo: 'sine', u, w: .03 }); nota(760, .12, { v: .55, f2: 1180, tipo: 'sawtooth', q: 2600, trema: 38, u, w: .12 }); },
  ruggito: p => { const u = uscita(p, 2); nota(70, 1.4, { v: 1, f2: 42, tipo: 'sawtooth', q: 1100, trema: 23, u, a: .15 }); nota(105, 1.3, { v: .7, f2: 60, tipo: 'square', q: 700, trema: 17, u, a: .2 }); soffio(1.3, { v: .7, f: 500, f2: 250, u, a: .15, Q: 2 }); },
  // il forziere con le gambe: strilletto, morso coi denti di legno, gli ultimi secondi
  strillino: (p, k = 1) => { const u = uscita(p, .8), r = k * (.94 + Math.random() * .12); nota(880 * r, .13, { v: .5, f2: 1750 * r, tipo: 'sawtooth', q: 3600, trema: 30, u, a: .01 }); nota(1700 * r, .3, { v: .5, f2: 1150 * r, tipo: 'sawtooth', q: 3200, trema: 24, u, a: .01, w: .12 }); },
  gnam: (p, k = 1) => { const u = p ? uscita(p, .6) : M; for (const w of [0, .11]) { soffio(.04, { v: .8 * k, f: 1900, u, w, Q: 3 }); nota(210, .07, { v: .8 * k, f2: 85, tipo: 'square', q: 900, u, w }); } }, tic: () => { nota(1320, .07, { v: .25, tipo: 'square', q: 3000 }); nota(880, .07, { v: .2, tipo: 'square', q: 2400, w: .12 }); },
  sigillo: () => { soffio(.5, { v: .7, f: 2400, f2: 120, tipo: 'lowpass' }); nota(700, .3, { v: .5, f2: 60, tipo: 'square', q: 900 }); [523, 784].forEach((f, i) => nota(f, .3, { v: .2, w: .16 + i * .09 })); }, monete: p => { const u = p ? uscita(p, .5) : M; [1568, 2093, 1760].forEach((f, i) => nota(f, .12, { v: .16, w: i * .05, tipo: 'sine', u })); },
  lampadina: () => [880, 1175, 1760].forEach((f, i) => nota(f, .2, { v: .2, w: i * .06, tipo: 'sine' })), stella: k => nota(523 * [1, 1.26, 1.5][k || 0], .45, { v: .3 }), vittoria: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => nota(f, i === 5 ? .9 : .22, { v: .28, w: i * .13 })),
};
export const suona = (n, ...a) => { if (!A || muto || A.state !== 'running') return; V[n](...a); };
// musica: un basso che incalza man mano che le ondate crescono
const LINEA = [0, 0, 12, 0, 3, 0, 10, 7, 0, 0, 12, 0, 6, 5, 3, 1]; let passo = 0, prossimo = 0;
export function musica(ondata, attiva) {
  if (!A || !attiva || muto || A.state !== 'running') { prossimo = 0; return; } if (prossimo < A.currentTime) prossimo = A.currentTime + .05; const d = 60 / (104 + Math.min(50, ondata * 5)) / 4 * 2;
  while (prossimo < A.currentTime + .15) { const w = prossimo - A.currentTime, i = passo++ % 16; nota(55 * 2 ** (LINEA[i] / 12), d * .9, { v: .34, tipo: 'sawtooth', q: 420 + 300 * (i % 4 === 0), u: MU, w }); if (i % 4 === 0) nota(110, .13, { v: .7, f2: 40, tipo: 'sine', u: MU, w }); if (i % 2) soffio(.04, { v: .1, f: 7000, u: MU, w }); if (i % 8 === 4) soffio(.14, { v: .28, f: 1700, u: MU, w }); prossimo += d; }
}
// il tema del menu: un valzerino storto da casa stregata, scritto per questo gioco. 8 battute, prima pizzicate e poi con la voce da fantasma. Semitoni sopra il re; null = pausa
const _ = null, CANTO = [[0, _, 3, 7, _, 6, 7, _], [10, _, 7, _, 6, 7, 3, _], [8, _, 7, 3, _, 0, 3, _], [2, _, -1, 2, _, 7, _, _], [0, _, 3, 7, _, 6, 7, _], [12, _, 10, 8, _, 10, 8, _], [7, _, 5, 2, _, -1, 2, _], [0, _, 7, _, 0, _, _, _]],
  GIRO = [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-5, -1, 2], [0, 3, 7], [5, 8, 12], [-5, -1, 2], [0, 3, 7]], RE = 293.66, alto = s => RE * 2 ** (s / 12); let tPasso = 0, tDopo = 0, acceso = false;
export function tema(attivo) {
  if (!A || A.state !== 'running') return; attivo = attivo && !muto; if (attivo !== acceso) { acceso = attivo; TE.gain.cancelScheduledValues(A.currentTime); TE.gain.setTargetAtTime(attivo ? .8 : 0, A.currentTime, attivo ? .05 : .12); if (attivo) { tPasso = 0; tDopo = A.currentTime + .1; } } if (!attivo) return;
  if (tDopo < A.currentTime) tDopo = A.currentTime + .05; const d = 60 / 118 / 2;
  while (tDopo < A.currentTime + .45) {
    const n = tPasso++ % 128, b = (n >> 3) % 8, i = n % 8, fantasma = n >= 64, w = tDopo - A.currentTime + (i % 2 ? d * .16 : 0), acc = GIRO[b], c = CANTO[b][i], u = TE;
    if (i === 0 || i === 4) { nota(alto(acc[i ? 2 : 0] - 24), d * 1.5, { v: .55, tipo: 'triangle', u, w }); nota(alto(acc[i ? 2 : 0] - 12), .09, { v: .12, tipo: 'square', q: 900, u, w }); }
    if (i % 4 === 2) { for (const s of acc) nota(alto(s), .12, { v: .13, tipo: 'square', q: 1500, u, w }); soffio(.05, { v: .14, f: 6500, u, w }); }
    if (c !== _) { nota(alto(c + 12), .22, { v: fantasma ? .12 : .3, tipo: 'triangle', u, w }); nota(alto(c + 24), .1, { v: .07, tipo: 'sine', u, w }); if (fantasma) nota(alto(c + 12) * .97, d * 1.9, { v: .22, f2: alto(c + 12), tipo: 'sine', a: .07, trema: 0, u, w }); }
    if (i === 7 && b % 4 === 3) for (let k = 0; k < 3; k++) soffio(.04, { v: .25, f: 1100 + k * 500, Q: 6, u, w: w + k * .07 }); // ossicini
    tDopo += d;
  }
}
