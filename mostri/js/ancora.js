// Aggancio visivo: di ogni varco segnato si ricorda com'e' fatta la casa in quel punto e lo si ritrova nell'immagine della telecamera.
// Cosi' il varco resta sulla porta vera anche se i sensori sbagliano. Le immagini restano nel telefono.
import * as THREE from 'three';
import { sensori } from './sensori.js';
const N = 26, LATO = 240, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); let w = 0, h = 0, luce = new Float32Array(0), quando = 0, giro = 0;
const inv = new THREE.Quaternion(), p = new THREE.Vector3(), q = new THREE.Vector3(), mx = new Float32Array(N * N), my = new Float32Array(N * N);
function guarda(video, cam) { // la stessa inquadratura che si vede sullo schermo, piccola e in bianco e nero
  if (!sensori.video || video.readyState < 2 || !video.videoWidth) return false; const a = cam.aspect, W = Math.round(a < 1 ? LATO * a : LATO), H = Math.round(a < 1 ? LATO : LATO / a); if (W !== w || H !== h) { w = c.width = W; h = c.height = H; luce = new Float32Array(W * H); }
  const s = Math.max(W / video.videoWidth, H / video.videoHeight), vw = video.videoWidth * s, vh = video.videoHeight * s; g.drawImage(video, (W - vw) / 2, (H - vh) / 2, vw, vh); const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < luce.length; i++) luce[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return true;
}
const colore = (x, y) => { const i = x | 0, j = y | 0; if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1 || x < 0 || y < 0) return -1; const u = x - i, v = y - j, k = j * w + i; return (luce[k] * (1 - u) + luce[k + 1] * u) * (1 - v) + (luce[k + w] * (1 - u) + luce[k + w + 1] * u) * v; };
const fuoco = cam => h / 2 / Math.tan(cam.fov * Math.PI / 360);
// dove cadono sullo schermo i punti memorizzati, secondo i sensori
function proietta(v, cam) { inv.copy(cam.quaternion).invert(); const f = fuoco(cam); p.copy(v.t).applyQuaternion(inv); if (p.z > -.2) return null; const cx = w / 2 - p.x / p.z * f, cy = h / 2 + p.y / p.z * f; for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { q.copy(v.t).addScaledVector(v.ax, (i / (N - 1) - .5) * 2 * v.mx).addScaledVector(v.ay, (.5 - j / (N - 1)) * 2 * v.my).applyQuaternion(inv); const z = Math.min(-.05, q.z); mx[k] = w / 2 - q.x / z * f - cx; my[k] = h / 2 + q.y / z * f - cy; } return [cx, cy]; }
// memorizza il punto. Falso se il muro e' troppo liscio per riconoscerlo
export function ricorda(v, video, cam) {
  v.foto = null; if (!guarda(video, cam)) return false; const d = v.t.length(); const tg = d * Math.tan(cam.fov * Math.PI / 360); /* larga quasi quanto lo schermo: deve comprendere i bordi della porta */ v.mx = tg * Math.min(.62, cam.aspect * .93); v.my = tg * .5; v.ax = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); v.ay = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  const o = proietta(v, cam); if (!o) return false; const f = new Float32Array(N * N); let m = 0, s = 0; for (let k = 0; k < f.length; k++) { f[k] = colore(o[0] + mx[k], o[1] + my[k]); if (f[k] < 0) return false; m += f[k]; } m /= f.length; for (const x of f) s += (x - m) ** 2; if (Math.sqrt(s / f.length) < 5) return false; v.foto = f; v.persi = 0; v.visto = 0;
  // se spostandosi di lato o in su l'immagine resta identica (una riga sola), il punto non e' unico
  if (simile(v, o[0] + 5, o[1], 1, 1) > .985 || simile(v, o[0], o[1] + 5, 1, 1) > .985) return false; return true;
}
function simile(v, x, y, s, salto) { let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0, tot = 0; const f = v.foto; for (let j = 0; j < N; j += salto) for (let i = 0; i < N; i += salto) { tot++; const k = j * N + i; if (f[k] < 0) { tot--; continue; } const z = colore(x + mx[k] * s, y + my[k] * s); if (z < 0) continue; const t = f[k]; n++; a += t; b += z; aa += t * t; bb += z * z; ab += t * z; } if (n < tot * (v.solo ? .45 : .6)) return -1; const va = aa - a * a / n, vb = bb - b * b / n; return va < n * 9 || vb < n * 9 ? -1 : (ab - a * b / n) / Math.sqrt(va * vb); }
const SCALE = [1, .84, 1.19], SOLO = [1], QUASI = [.96, 1, 1.04]; // chi gioca sta fermo: il muro non puo' essere diventato molto piu' grande o piu' piccolo
export function trova(v, cam) { // { x, y } sullo schermo e s = quanto appare piu' grande del previsto
  const o = proietta(v, cam); if (!o) return null; const [cx, cy] = o, m = v.solo ? -w * .25 : 3; if (cx < m || cy < m || cx > w - m || cy > h - m) return null; const largo = v.persi > 6 ? v.solo ? 66 : 45 : 24, alto = v.solo ? Math.min(largo, 27) : largo; /* in su e giu' il giroscopio non sbaglia quasi */ let B = { k: -9 };
  const prova = (x, y, s, salto) => { const c0 = simile(v, x, y, s, salto), k = c0 - .07 * (Math.hypot(x - cx, y - cy) / largo) ** 2 - .16 * Math.abs(Math.log(s)); if (k > B.k) B = { k, c0, x, y, s }; };
  for (const s of v.solo ? SOLO : SCALE) for (let y = -alto; y <= alto; y += 3) for (let x = -largo; x <= largo; x += 3) prova(cx + x, cy + y, s, 3); const A = B; B = { k: -9 }; for (const s of v.solo ? QUASI : [A.s * .92, A.s, A.s * 1.08]) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) prova(A.x + x, A.y + y, s, 1);
  v.ultimo = B; return B.c0 > (v.solo ? .82 : .74) ? { ...B, cx, cy } : null;
}
// ogni tanto, quando il telefono e' quasi fermo, riporta al suo posto il varco inquadrato
export function aggancia(varchi, video, cam, velocita) {
  const t = performance.now(); if (velocita > .5 || t - quando < 110) return; quando = t; const V = varchi.filter(v => v.foto && v.t); if (!V.length || !guarda(video, cam)) return;
  // la ricerca costa: una sola per volta, a turno tra i varchi inquadrati (per gli altri trova() esce subito)
  for (let n = 0, fatto = false; n < V.length && !fatto; n++) { const i = (giro + n) % V.length, v = V[i], prima = v.ultimo, r = trova(v, cam); if (v.ultimo !== prima) { fatto = true; giro = i + 1; } if (!r) { v.persi++; continue; } 
    if (v.solo) { const sx = r.x - r.cx, sy = r.y - r.cy, uguale = Math.hypot(sx - (v.sx ?? 99), sy - (v.sy ?? 99)) < 4; v.sx = sx; v.sy = sy; if (Math.hypot(sx, sy) > 9 && !uguale) { v.persi++; continue; } } // una correzione grande vale solo se due occhiate di fila dicono la stessa cosa
    v.persi = 0; v.visto = t;
    // se piu' ci si allontana dal centro piu' si sbaglia, e' l'obiettivo ad avere un campo diverso dal previsto
    const ux = r.cx - w / 2, uy = r.cy - h / 2, u2 = ux * ux + uy * uy; if (u2 > (h * .13) ** 2) { const k = (ux * (r.x - w / 2) + uy * (r.y - h / 2)) / u2; if (k > .8 && k < 1.25) sensori.fuoco = Math.max(.88, Math.min(1.14, sensori.fuoco * (1 + (k - 1) * (v.solo ? .1 : .25)))); }
    const f = fuoco(cam), d = v.t.length(), dist = Math.abs(Math.log(r.s)) > .07 ? Math.max(.6, Math.min(9, d / r.s)) : d; q.set((r.x - w / 2) / f, -(r.y - h / 2) / f, -1).applyQuaternion(cam.quaternion).normalize().multiplyScalar(d + (dist - d) * .3); if (v.solo) { q.normalize().multiplyScalar(d); /* di lato e in su si corregge, la distanza non cambia mai */ } q.sub(v.t).multiplyScalar(v.solo ? .7 : .45); (v.corr ||= new THREE.Vector3()).copy(q); }
}
// Ogni varco fermo si aggancia da solo: appena lo si guarda col telefono quasi fermo si fotografa il muro che ha intorno, e da li' in poi resta attaccato a quel pezzo di casa
let calmo = 0, occhiata = 0;
export function fotografa(varchi, video, cam, velocita) {
  const t = performance.now(); if (velocita > .25) { calmo = t; return; } if (t - calmo < 180 || t - occhiata < 160) return; occhiata = t; let fatta = false;
  for (const v of varchi) { if (!v.fisso || v.foto || v.casa || (v.dopoFoto || 0) > t || v.prove > 14) continue; inv.copy(cam.quaternion).invert(); p.copy(v.pos).applyQuaternion(inv); const ty = Math.tan(cam.fov * Math.PI / 360); if (p.z > -.5 || Math.abs(p.x / p.z) > ty * cam.aspect * .7 || Math.abs(p.y / p.z) > ty * .5) continue;
    if (!fatta && !guarda(video, cam)) return; fatta = true; (v.t ||= new THREE.Vector3()).copy(v.pos); v.solo = true; if (!scatta(v, cam, 1) && !scatta(v, cam, 0)) { v.dopoFoto = t + 500; v.prove = (v.prove || 0) + 1; } return; }
}
// un pezzo di muro largo la meta' dello schermo, orientato come lo si vede adesso. Se li' il muro e' liscio (vicino = 0) si ricorda tutto quello che si vede
function scatta(v, cam, vicino) {
  const d = v.pos.length(); if (!vicino) v.t.set(0, 0, -d).applyQuaternion(cam.quaternion); const tg = d * Math.tan(cam.fov * Math.PI / 360); v.mx = tg * (vicino ? Math.min(.4, cam.aspect * .62) : cam.aspect * .96); v.my = tg * (vicino ? .36 : .8); (v.ax ||= new THREE.Vector3()).set(1, 0, 0).applyQuaternion(cam.quaternion); (v.ay ||= new THREE.Vector3()).set(0, 1, 0).applyQuaternion(cam.quaternion); const o = proietta(v, cam); if (!o) return false;
  const f = new Float32Array(N * N); let m = 0, s = 0, n = 0; for (let k = 0; k < f.length; k++) { f[k] = colore(o[0] + mx[k], o[1] + my[k]); if (f[k] >= 0) { n++; m += f[k]; } } /* cio' che resta fuori dallo schermo vale -1 e non conta */ if (n < f.length * .55) return false; m /= n; for (const x of f) if (x >= 0) s += (x - m) ** 2; if (Math.sqrt(s / n) < 3.5) return false;
  v.foto = f; v.persi = 0; v.visto = performance.now(); if (simile(v, o[0] + 7, o[1], 1, 1) > .99) { /* solo righe orizzontali: di lato non si riconosce. In su e giu' basta il giroscopio */ v.foto = null; return false; } return true;
}
// la correzione arriva dolce, senza scatti
// i punti di una stanza mappata non si muovono da soli: gira e scorre la casa intera, un po' per volta, finche' vanno d'accordo
export function assesta(varchi, dt, sposta) { const k = Math.min(1, dt * 7); for (const v of varchi) if (v.corr && v.casa) { q.copy(v.corr).multiplyScalar(k); v.corr.sub(q); const g = Math.atan2(v.t.x + q.x, v.t.z + q.z) - Math.atan2(v.t.x, v.t.z); sensori.giro -= .6 * Math.atan2(Math.sin(g), Math.cos(g)); sposta(-q.x * .4, -q.z * .4); } else if (v.corr) { q.copy(v.corr).multiplyScalar(k); v.corr.sub(q); v.t.add(q); v.pos.add(q); v.m.position.add(q); } }
