// Le fondamenta comuni a tutta la grafica: scena, camera, luci, valori condivisi tra gli shader, piccoli attrezzi.
import * as THREE from 'three';
export const PAV = -1.4, SOF = 1.2, MURO = 3.4; // metri rispetto al telefono, tenuto all'altezza del petto
export const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 40);
export const cielo = new THREE.HemisphereLight(0xffffff, 0x6b6258, 2.1), sole = new THREE.DirectionalLight(0xfff1da, 1.7); sole.position.set(1.5, 4, 2); scena.add(cielo, sole);
export const lampo = new THREE.PointLight(0xffc060, 0, 8, 1.4); scena.add(lampo); for (const l of [cielo, sole, lampo]) l.layers.enable(1); // il livello 1 e' la stanza finta da sola
// valori che molti materiali leggono insieme. ris = pixel del canvas, buio = 0..1, luce = colore della stanza vera, orlo = luce di contorno dei mostri
export const U = { t: { value: 0 }, ris: { value: new THREE.Vector2(1, 1) }, buio: { value: 0 }, tor: { value: 1 }, luce: { value: new THREE.Color(1, 1, 1) }, orlo: { value: new THREE.Color(.75, .95, 1) } };
// colore scritto cosi' com'e' sullo schermo, senza conversioni: per gli shader fatti in casa
export const crudo = (h, c = new THREE.Color()) => c.setHex(h, THREE.LinearSRGBColorSpace);
export const tela = (w, f, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
// colore gia' moltiplicato per la trasparenza: nello stesso disegno convivono fumo (alfa 1) e luce (alfa 0), e la luce si somma anche al video sotto
export const VETRO = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, depthWrite: false };
// la torcia nelle ondate al buio: 0 = si vede, 1 = nero. tor = quanto e' carica, da .5 a 1
export const TORCIA = `uniform vec2 ris; uniform float buio,tor;
float torcia(){ float r=length(gl_FragCoord.xy-ris*.5)/min(ris.x,ris.y)/tor; return buio*(r<.17?mix(.05,.12,r/.17):mix(.12,.95,smoothstep(.17,.46,r))); }`;
// numeri a caso ma sempre uguali, per le forme preparate al caricamento
export const dado = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// il buio copre il video e la stanza finta, ma non i mostri ne' le luci, che si oscurano per conto loro: cosi' gli occhi brillano
const velo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...VETRO, depthTest: false, uniforms: { ris: U.ris, buio: U.buio, tor: U.tor }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: TORCIA + 'void main(){ gl_FragColor=vec4(vec3(.012,.02,.035)*buio,torcia()); }' }));
velo.frustumCulled = false; velo.renderOrder = -9; scena.add(velo);
export function oscura(k) { U.buio.value = k; velo.visible = k > .01; } oscura(0);
