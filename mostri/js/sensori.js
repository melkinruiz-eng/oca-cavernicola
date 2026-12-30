// Telecamera e movimento del telefono: da qui arriva la direzione in cui il giocatore sta puntando.
import * as THREE from 'three';
const G = Math.PI / 180, Z = new THREE.Vector3(0, 0, 1), ALZA = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const eu = new THREE.Euler(), giro = new THREE.Quaternion(), qa = new THREE.Quaternion(), av = new THREE.Vector3();
// l'immagine della telecamera arriva in ritardo rispetto al giroscopio: usando la posa di poco fa i mostri restano incollati alla casa
const RITARDO = 50;
export const sensori = { vero: false, video: false, posa: new THREE.Quaternion(), yaw: 0, pitch: 0 };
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
// va chiamata dentro il tocco del giocatore: l'iPhone chiede il permesso solo cosi'
export async function chiediMovimento() {
  try { const D = window.DeviceOrientationEvent; if (!D) return false;
    const Mo = window.DeviceMotionEvent, chieste = []; if (D.requestPermission) chieste.push(D.requestPermission()); if (Mo?.requestPermission) chieste.push(Mo.requestPermission());
    if (chieste.length && !(await Promise.allSettled(chieste)).some(r => r.value === 'granted')) return false;
    addEventListener('deviceorientation', arriva); await new Promise(r => { const t0 = Date.now(), k = setInterval(() => { if (sensori.vero || Date.now() - t0 > 1200) { clearInterval(k); r(); } }, 50); });
    return sensori.vero;
  } catch { return false; }
}
export async function chiediTelecamera(video) {
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = s; await video.play(); sensori.video = true; return true;
  } catch { return false; }
}
// tornando da un'altra app l'iPhone puo' aver spento la telecamera
export async function risveglia(video) { if (!sensori.video) return; const t = video.srcObject?.getVideoTracks()[0]; if (!t || t.readyState === 'ended') await chiediTelecamera(video); else video.play().catch(() => {}); }
export function leggi(out) {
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
  if (!sensori.video || !video.videoWidth) return 62; const V = video.videoWidth, H = video.videoHeight, s = Math.max(w / V, h / H), f = Math.max(V, H) * s / 2 / Math.tan(32.5 * G);
  return 2 * Math.atan(h / 2 / f) / G;
}
