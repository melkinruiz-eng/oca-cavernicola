// Telecamera e movimento del telefono: da qui arriva la direzione in cui il giocatore sta puntando.
import * as THREE from 'three';
const G = Math.PI / 180, Z = new THREE.Vector3(0, 0, 1), ALZA = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const eu = new THREE.Euler(), giro = new THREE.Quaternion(), qa = new THREE.Quaternion(), av = new THREE.Vector3();
// l'immagine della telecamera arriva in ritardo rispetto al giroscopio: usando la posa di poco fa i mostri restano incollati alla casa
const RITARDO = 50;
export const sensori = { vero: false, video: false, posa: new THREE.Quaternion(), fuoco: 1, conta: false, giro: 0, yaw: 0, pitch: 0 };
const storia = []; let base = null;
function arriva(e) {
  if (e.alpha == null || e.beta == null) return;
  const o = (screen.orientation?.angle ?? window.orientation ?? 0) * G;
  const q = new THREE.Quaternion().setFromEuler(eu.set(e.beta * G, e.alpha * G, -e.gamma * G, 'YXZ')).multiply(ALZA).multiply(giro.setFromAxisAngle(Z, -o));
  if (!base) { av.set(0, 0, -1).applyQuaternion(q); base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(-av.x, -av.z)); }
  storia.push({ t: performance.now(), q: q.premultiply(base) }); if (storia.length > 30) storia.shift(); sensori.vero = true;
}
// dentro una pagina di Claude telecamera e movimento passano da un permesso della pagina; sul sito questo non esiste e si salta
let permessi = null; try { window.claude?.use?.('permissions').then(p => { permessi = p; }).catch(() => {}); } catch { /* niente permessi da chiedere */ }
export async function permessoPagina() { if (!permessi) return; try { await Promise.race([permessi.request(['camera', 'motion']), new Promise(r => setTimeout(r, 60000))]); } catch { /* si prova lo stesso */ } }
// di norma i passi non si contano: una mano che si muove sembrava un passo e portava via tutti i varchi. Chi vuole li accende dalla pausa.
// passi: il giroscopio sente solo le rotazioni; che si cammina lo dice l'accelerometro, dal su e giu' del corpo.
// Serve un ritmo regolare (quattro colpi alla stessa distanza), altrimenti muovere le braccia, girarsi di scatto o toccare lo schermo sembrerebbe camminare
const cam = { liscio: 0, su: false, ultimo: -9, ritmo: 0, t: 0 }; sensori.passi = 0;
function scossa(e) {
  const a = e.acceleration, g = e.accelerationIncludingGravity; if (!a || a.x == null || !g || g.x == null) return; const x = g.x - a.x, y = g.y - a.y, z = g.z - a.z, n = Math.hypot(x, y, z); if (n < 5) return;
  const t = performance.now() / 1000, dt = Math.min(.1, t - cam.t || .016), r = e.rotationRate, gira = r ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0; cam.t = t; cam.liscio += ((a.x * x + a.y * y + a.z * z) / n - cam.liscio) * Math.min(1, dt / .07);
  if (!cam.su && cam.liscio > 1.15) { cam.su = true; const d = t - cam.ultimo; if (d < .3) { cam.ritmo = 0; return; } cam.ultimo = t; const regolare = d > .38 && d < .9 && (!cam.ritmo || Math.abs(d - cam.d) < cam.d * .3); cam.d = d; if (gira > 80 || !sensori.conta) { cam.ritmo = 0; return; } cam.ritmo = regolare ? cam.ritmo + 1 : 0; if (cam.ritmo === 3) sensori.passi += 3; else if (cam.ritmo > 3) sensori.passi++; }
  else if (cam.su && cam.liscio < .1) cam.su = false;
}
// va chiamata dentro il tocco del giocatore: l'iPhone chiede il permesso solo cosi'
export async function chiediMovimento() {
  try { const D = window.DeviceOrientationEvent; if (!D) return false;
    const Mo = window.DeviceMotionEvent, chieste = []; if (D.requestPermission) chieste.push(D.requestPermission()); if (Mo?.requestPermission) chieste.push(Mo.requestPermission());
    if (chieste.length && !(await Promise.allSettled(chieste)).some(r => r.value === 'granted')) return false;
    addEventListener('deviceorientation', arriva); addEventListener('devicemotion', scossa); await new Promise(r => { const t0 = Date.now(), k = setInterval(() => { if (sensori.vero || Date.now() - t0 > 1200) { clearInterval(k); r(); } }, 50); });
    return sensori.vero;
  } catch { return false; }
}
export async function chiediTelecamera(video) {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = s; await video.play(); sensori.video = true; return true;
  } catch { return false; }
}
// tornando da un'altra app l'iPhone puo' aver spento la telecamera
export async function risveglia(video) { if (!sensori.video || sensori.ar) return true; const t = video.srcObject?.getVideoTracks()[0]; if (!t || t.readyState === 'ended') return chiediTelecamera(video); await Promise.race([video.play().catch(() => {}), new Promise(r => setTimeout(r, 1200))]); return t.readyState === 'live'; } // play() a volte non risponde: non si aspetta oltre
const SU = new THREE.Vector3(0, 1, 0), correzione = new THREE.Quaternion();
export function leggi(out) { if (sensori.ar) return out.copy(sensori.ar.q); posa(out); return sensori.vero && sensori.giro ? out.premultiply(correzione.setFromAxisAngle(SU, sensori.giro)) : out; } // giro = quanto l'aggancio visivo ha corretto la bussola
function posa(out) {
  if (!sensori.vero) return out.setFromEuler(eu.set(sensori.pitch, sensori.yaw, 0, 'YXZ'));
  const t = performance.now() - (sensori.video ? RITARDO : 0); let i = storia.length - 1; while (i > 0 && storia[i].t > t) i--;
  const a = storia[i], b = storia[i + 1]; if (!b || a.t > t) return out.copy(a.q); return out.copy(a.q).slerp(qa.copy(b.q), (t - a.t) / Math.max(1, b.t - a.t));
}
// senza giroscopio (computer) ci si guarda intorno trascinando
export function trascina(el) {
  let p = null, dito = -1; el.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; dito = e.pointerId; });
  addEventListener('pointermove', e => { if (sensori.vero) return; if (document.pointerLockElement) { sensori.yaw -= e.movementX * .003; sensori.pitch = Math.max(-1.4, Math.min(1.4, sensori.pitch - e.movementY * .003)); return; }
    if (!p || e.pointerId !== dito) return; sensori.yaw += (e.clientX - p[0]) * .005; sensori.pitch = Math.max(-1.4, Math.min(1.4, sensori.pitch + (e.clientY - p[1]) * .005)); p = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === dito) p = null; });
}
// quanto e' largo il campo visivo di cio' che si vede davvero, dopo il ritaglio del video a tutto schermo
export function campo(video, w, h) {
  if (sensori.ar) return sensori.ar.fov;
  if (!sensori.video || !video.videoWidth) return 62; const V = video.videoWidth, H = video.videoHeight, s = Math.max(w / V, h / H), f = Math.max(V, H) * s / 2 / Math.tan(32.5 * G) * sensori.fuoco;
  return 2 * Math.atan(h / 2 / f) / G;
}
