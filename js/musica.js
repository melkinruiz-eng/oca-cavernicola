// Musichette originali suonate nota per nota: marimba, flauto, chitarrina, basso e percussioni. Nessun file audio.
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = n => 440 * Math.pow(2, ((n - 69) / 12)), num = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
const leggi = t => t.trim().split(/[\s|]+/).map(x => x === '.' ? null : x === '-' ? '-' : num(x)), AC = { C: [0, 4, 7], Cm: [0, 3, 7], Dm: [2, 5, 9], Em: [4, 7, 11], E: [4, 8, 11], F: [5, 9, 12], Fm: [5, 8, 12], G: [7, 11, 14], Am: [9, 12, 16] };
// ogni battuta ha 8 ottavi; un accordo per battuta
export const TEMI = {
  isola: { bpm: 112, swing: .16, voci: ['marimba', 'flauto'], perc: 'isola', acc: 'C Am F G C Am Dm C F C F G Am F G C', mel: `G4 . C5 E5 . D5 C5 . | A4 . C5 E5 . D5 C5 A4 | F4 . A4 C5 . D5 C5 A4 | G4 - - . B4 D5 G5 . | E5 . G5 E5 . C5 D5 E5 | C5 . A4 C5 . E5 D5 C5 | D5 . F5 D5 A4 . D5 B4 | C5 - . G4 C5 . . . |
    A5 . A5 F5 . C5 F5 A5 | G5 . E5 C5 . E5 G5 . | F5 . A5 F5 . C5 A4 C5 | D5 - . B4 D5 G5 . . | E5 . C5 A4 . C5 E5 . | F5 . E5 D5 C5 . A4 . | B4 . D5 G5 . F5 D5 B4 | C5 . E5 G5 C6 . . .` },
  corsa: { bpm: 158, swing: 0, voci: ['chitarra', 'marimba'], perc: 'corsa', acc: 'Am Am F G Am Dm E Am', mel: `A4 A4 . A4 C5 . E5 . | D5 C5 . A4 G4 . A4 . | F4 . A4 C5 . A4 C5 F5 | E5 D5 . B4 G4 . B4 D5 | E5 E5 . C5 A4 . C5 E5 | F5 . E5 D5 . F5 A5 . | G#5 . E5 B4 . D5 B4 G#4 | A4 . E5 . A5 . . .` },
  gara: { bpm: 168, swing: 0, voci: ['chitarra', 'flauto'], perc: 'corsa', acc: 'C C F G C Am Dm G F G Em Am F Dm G C', mel: `E5 . G5 . E5 C5 D5 E5 | G4 . C5 . E5 . D5 C5 | A4 . C5 F5 . E5 D5 C5 | D5 - . G4 B4 . D5 . | E5 . G5 . A5 G5 E5 C5 | A4 . E5 . C5 . A4 C5 | D5 F5 . A5 . F5 D5 F5 | G5 - . D5 B4 . G4 . |
    A5 . A5 G5 F5 . C5 . | B5 . B5 A5 G5 . D5 . | G5 . E5 . B4 . E5 G5 | A5 - . E5 C5 . E5 . | F5 E5 . C5 A4 . C5 F5 | A5 . F5 . D5 . F5 A5 | G5 . B5 . D6 . B5 G5 | C6 - . G5 C6 . . .` },
  pensa: { bpm: 104, swing: .22, voci: ['pizzico', 'marimba'], perc: 'pensa', acc: 'Cm Cm Fm Fm G G Cm Cm', mel: `C4 . Eb4 . G4 . F#4 . | G4 . . Eb4 C4 . . . | F4 . Ab4 . C5 . B4 . | C5 . . Ab4 F4 . . . | G4 . B4 . D5 . C#5 . | D5 . . B4 G4 . F4 . | Eb4 . D4 . C4 . G4 . | C5 . . G4 C5 . . .` },
  passi: { bpm: 132, swing: .22, voci: ['pizzico', 'pizzico'], perc: 'pensa', acc: 'Am Am Dm E', mel: `A4 . C5 . B4 . A4 . | E5 . . . A4 . . . | F5 . E5 . D5 . F5 . | E5 . D5 . B4 . G#4 .` },
  ritmo: { bpm: 112, swing: 0, voci: ['marimba', 'marimba'], perc: 'soffuso', acc: '', mel: `. . . . . . . .` } };
for (const t of Object.values(TEMI)) { t.note = leggi(t.mel); t.acc = t.acc.split(' ').filter(Boolean); }

// c = contesto audio, u = uscita, ru = rumore
export function creaMusica(c, u, ru) {
  const eco = c.createDelay(1), ri = c.createGain(), fl = c.createBiquadFilter(), en = c.createGain(); eco.delayTime.value = .27; ri.gain.value = .26; fl.type = 'lowpass'; fl.frequency.value = 2200; en.gain.value = .22; en.connect(eco); eco.connect(fl).connect(ri).connect(eco); fl.connect(u);
  const osc = (f, t, d, tipo, v, att = .004, fine = .001, dest = u, vib = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(fine, t + d); if (vib) { const l = c.createOscillator(), q = c.createGain(); l.frequency.value = 5.6; q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(f * .010, t + d * .6); l.connect(q).connect(o.frequency); l.start(t); l.stop(t + d + .03); } o.connect(g).connect(dest); if (dest === u) g.connect(en); o.start(t); o.stop(t + d + .03); return o; };
  const sof = (t, d, v, f, q = 1, tipo = 'bandpass') => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = ru; k.type = tipo; k.frequency.value = f; k.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(k).connect(g).connect(u); s.start(t, Math.random() * .7); s.stop(t + d + .02); };
  const VOCI = {
    marimba: (n, t, d, v) => { const f = hz(n); osc(f, t, .42, 'sine', .34 * v); osc(f * 4, t, .10, 'sine', .11 * v); osc(f * 10, t, .03, 'sine', .035 * v); },
    flauto: (n, t, d, v) => { const f = hz(n + 12), l = Math.max(.16, d * .95); osc(f, t, l + .08, 'sine', .15 * v, .025, .004, u, 1); osc(f * 2, t, l, 'sine', .022 * v, .03, .001); sof(t, .05, .035 * v, 3200, 1.2); },
    chitarra: (n, t, d, v) => { const f = hz(n); osc(f, t, .30, 'triangle', .28 * v); osc(f * 2, t, .16, 'square', .032 * v); },
    pizzico: (n, t, d, v) => { const f = hz(n); osc(f, t, .19, 'triangle', .34 * v); osc(f * 3, t, .05, 'sine', .07 * v); } };
  const basso = (n, t, v = 1) => { const f = hz(n); osc(f, t, .34, 'triangle', .34 * v, .006, .001, u); osc(f * 2, t, .12, 'sine', .10 * v); }, strum = (a, t, v) => a.forEach((q, i) => osc(hz(60 + q), t + i * .012, .17, 'triangle', .068 * v));
  const conga = (t, f, v) => osc(f, t, .18, 'sine', v).frequency.exponentialRampToValueAtTime(f * .62, t + .16), legnetto = (t, v, f = 1250) => osc(f, t, .05, 'sine', v), mara = (t, v) => sof(t, .05, v, 6200, .8, 'highpass'), cassa = t => osc(125, t, .20, 'sine', .42).frequency.exponentialRampToValueAtTime(44, t + .16);
  const PERC = { isola: (i, t) => { mara(t, i % 2 ? .075 : .035); if (i === 0 || i === 5) cassa(t); if (i === 3 || i === 6) conga(t, 260, .16); if (i === 7) conga(t, 340, .11); if (i === 2) legnetto(t, .07); },
    corsa: (i, t) => { mara(t, i % 2 ? .055 : .09); if (i % 2 === 0) cassa(t); if (i % 4 === 2) sof(t, .10, .20, 1900, .8); if (i === 3 || i === 7) conga(t, 300, .15); },
    pensa: (i, t) => { if (i % 4 === 0) legnetto(t, .10, 950); if (i % 4 === 2) legnetto(t, .06, 1350); if (i === 7) mara(t, .05); }, soffuso: (i, t) => mara(t, i % 4 ? .02 : .045) };
  // suona l'ottavo numero k del tema al tempo t; torna quanto dura
  return (T, k, t, vel) => { const n = T.note.length, i = k % n, giro = Math.floor(k / n), b = i >> 3, e = i & 7, ott = 30 / (T.bpm * vel), dur = ott * (e % 2 ? 1 - T.swing : 1 + T.swing), nota = T.note[i], a = T.acc.length && AC[T.acc[b % T.acc.length]];
    if (typeof nota === 'number') { let l = 1; while (T.note[(i + l) % n] === '-') l++; VOCI[T.voci[giro % 2]](nota, t, l * ott, 1); if (giro % 4 === 3) VOCI.marimba(nota + 12, t, ott, .28); }
    if (a) { if (e === 0) basso(36 + a[0], t); if (e === 4) basso(36 + (a[2] > 12 ? a[2] - 12 : a[2]), t, .8); if (e === 6 && T.perc !== 'pensa') basso(36 + a[0], t, .55); if (e % 4 === 2 || T.perc === 'corsa' && e % 2) strum(a.map(q => q > 12 ? q - 12 : q), t, T.perc === 'pensa' ? .6 : 1); }
    PERC[T.perc](e, t); return dur; };
}
