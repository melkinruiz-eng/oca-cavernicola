// Regole del gioco dell'oca, senza grafica. Le caselle vanno da 1 a 63.
export const FINE = 63;
export const PERSONE = [
  { n: 'Grog', s: 'Il mazziere', c: '#e9a21b' }, { n: 'Bruto', s: 'Il gigante buono', c: '#b5652b' },
  { n: 'Fiamma', s: 'La più veloce', c: '#e5484d' }, { n: 'Sasso', s: 'La saggia avventuriera', c: '#25a596' },
  { n: 'Ciuffo', s: 'La scimmia dispettosa', c: '#a873ea' } ];
// segno dipinto sulla pietra: nome ed effetto
export const SEGNI = {
  freccia: ['Freccia', 'Avanzi ancora dello stesso numero'], fiocco: ['Ghiaccio', 'Scivoli avanti, non si sa quanto'], pesce: ['Pesce', 'Mangi e tiri ancora'],
  orma: ['Orma', 'Un dinosauro ti insegue: corri avanti di 5'], palma: ['Palma', 'Voli avanti con la liana, da 2 a 5'], mano: ['Mano', 'Vi date la mano e vi scambiate il posto'],
  spirale: ['Spirale', 'Sorpresa: può succedere di tutto'], mammut: ['Mammut', 'Un mammut ti insegue: indietro di 3'], fiamma: ['Fuoco', 'Scotta! Scappi indietro, da 2 a 4'],
  scorpione: ['Scorpione', 'Uno scorpione gigante ti insegue: indietro da 2 a 4'], sole: ['Sole', 'Troppo caldo: salti un turno'], teschio: ['Teschio', 'Cadi nel buco e riparti dall\'inizio'] };
const ZONE = [ // prima e ultima casella, segni da mettere
  [3, 15, ['fiocco', 'fiocco', 'pesce', 'mammut', 'freccia', 'spirale']], [17, 31, ['fiamma', 'fiamma', 'freccia', 'teschio', 'spirale', 'mano']],
  [33, 47, ['sole', 'scorpione', 'palma', 'freccia', 'spirale', 'pesce']], [49, 61, ['orma', 'orma', 'freccia', 'palma', 'mano']] ];
// segni in posti sempre diversi, mai due vicini
export function mescola(R = Math.random) {
  const m = {}; for (const [a, b, L] of ZONE) for (;;) { const libere = []; for (let i = a; i <= b; i++) libere.push(i); const p = {}; let ok = true;
    for (const s of L) { const q = libere.filter(i => !p[i - 1] && !p[i + 1] && !p[i] && !m[i - 1]); if (!q.length) { ok = false; break; } p[q[R() * q.length | 0]] = s; } if (ok) { Object.assign(m, p); break; } }
  return m;
}
// caselle toccate avanzando di n: se si supera l'arrivo si torna indietro
export const avanti = (da, n) => { const L = []; let d = 1; for (let i = 0; i < n; i++) { if (da === FINE) d = -1; da += d; L.push(da); } return L; };
export const indietro = (da, n) => { const L = []; for (let i = 0; i < n && da > 1; i++) L.push(--da); return L; };
