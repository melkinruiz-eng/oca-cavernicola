// La fortuna del gioco. Da soli e' quella normale; quando si gioca su piu' telefoni parte da un numero comune,
// cosi' dadi, sorprese e computer fanno le stesse cose su tutti gli schermi. Gli effetti solo belli da vedere usano Math.random.
let s = 0, comune = false;
export const rnd = () => { if (!comune) return Math.random(); s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const fortuna = { get stato() { return s; }, comune(n) { comune = true; s = n | 0; }, propria() { comune = false; } };
export const mischiati = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; };
// un numero sempre uguale per la stessa parola: serve a costruire la stessa isola su tutti i telefoni
export const numeroDi = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1e9; };
