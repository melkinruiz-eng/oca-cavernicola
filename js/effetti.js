// Effetti "da cinema" sopra la scena: ombre di contatto, riflessi a specchio,
// aria calda che trema, messa a fuoco, mosso di camera e correzione del colore. Tutto parte dal colore e dalla profondità della scena.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { COMUNE } from './glsl.js';

const V = 'varying vec2 vU; varying vec3 vWp; void main(){ vU = uv; vWp = vec3(0.); gl_Position = vec4(position.xy, 0., 1.); }';
// COMUNE usa cameraPosition: qui la camera è quella del rettangolo a tutto schermo, quindi si passa la posizione vera
const BASE = '#define cameraPosition uCam\nuniform vec3 uCam, uX, uY, uZ; uniform vec2 uTan, uNF; uniform sampler2D tProf; varying vec2 vU;\n' + COMUNE + /* glsl */`
float lin(float d){ return uNF.x*uNF.y / (uNF.y - d*(uNF.y-uNF.x)); }          // profondità in metri
float prof(vec2 u){ return lin(texture2D(tProf, u).r); }
vec3 raggio(vec2 u){ vec2 q = (u*2.-1.)*uTan; return uX*q.x + uY*q.y + uZ; }    // lungo 1 sull'asse di vista
vec3 dove(vec2 u){ return uCam + raggio(u)*prof(u); }
vec3 schermo(vec3 p){ vec3 d = p-uCam; float z = dot(d,uZ); return vec3(vec2(dot(d,uX),dot(d,uY))/(z*uTan)*.5+.5, z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
`;

// 1. Ombre di contatto: quanto un punto è chiuso da ciò che ha intorno
const AO = BASE + /* glsl */`
uniform vec2 uPx;
vec3 dov(vec2 u){ vec2 t = vec2(textureSize(tProf,0)); return dove((floor(u*t)+.5)/t); } // al centro del punto di profondità, altrimenti compaiono righe
#define vU0 (vU+uPx*.25)
void main(){
  float z = prof(vU0); if(z > 380.){ gl_FragColor = vec4(1.); return; }
  vec3 P = dov(vU0), a = dov(vU0+vec2(uPx.x,0.))-P, b = P-dov(vU0-vec2(uPx.x,0.)), c = dov(vU0+vec2(0.,uPx.y))-P, d = P-dov(vU0-vec2(0.,uPx.y));
  vec3 N = normalize(cross(dot(a,a)<dot(b,b)?a:b, dot(c,c)<dot(d,d)?c:d));
  float R = clamp(z*.045, .35, 5.), rot = ign(gl_FragCoord.xy)*6.2832, s = 0.;
  vec2 rs = R/(z*uTan)*.5;
  for(int i=0;i<PASSI;i++){ float k = (float(i)+.5)/float(PASSI), an = rot + float(i)*2.39996; vec2 u = vU0 + vec2(cos(an),sin(an))*rs*sqrt(k);
    vec3 v = dov(u)-P; float l2 = dot(v,v); s += max(0., dot(v,N) - .012*z*.12 - .01) / (l2 + .02*R*R) * R * smoothstep(R*R*2.2, 0., l2); }
  gl_FragColor = vec4(clamp(1. - s*1.7/float(PASSI), 0., 1.));
}`;

// 4. Composizione: aria calda, riflesso a specchio, ombre di contatto
const UNISCI = BASE + /* glsl */`
uniform sampler2D tCol, tAO; uniform vec2 uMez; uniform float uSpec, uLago; uniform vec3 uGelo;
void main(){
  vec2 u = vU; float z = prof(u);
  // aria calda sopra la lava e, lontano, sul deserto
  vec3 r = raggio(u); float cal = 0.; for(int i=1;i<=6;i++){ float s = min(z, 170.)*float(i)/6.; vec3 p = uCam + r*s; vec2 m = mUv(p); float g = texture2D(uLuce, m).g, h = max(p.y - texture2D(uTer, m).b, 0.); cal = max(cal, g*exp(-h*.13)*smoothstep(6., 30., s)); cal = max(cal, deserto(p.xz)*(1.-giungla(p.xz))*.30*exp(-h*.35)*smoothstep(50., 130., s)); }
  if(cal > .02){ vec2 q = vec2(u.x*uTan.x/uTan.y, u.y)*vec2(5.,3.4); vec2 o = vec2(texture2D(uMagma, q*.55 - vec2(0., uT*.10)).b, texture2D(uMagma, q*.55 + vec2(.37, -uT*.13)).b) - .5; vec2 v = u + o*cal*.0125; if(prof(v) > min(z*.7, 30.)) u = v; z = prof(u); }
  vec3 c = texture2D(tCol, u).rgb;
  // l'ombra è a mezza risoluzione: si pesano i vicini con profondità simile, così i bordi restano netti
  vec2 b = floor(u/uMez - .5)*uMez + uMez*.5; float ao = 0., sw = 0.;
  for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ vec2 v = b + vec2(i,j)*uMez; float w = 1./(.02 + abs(prof(v)-z)/z*6.); w *= w; ao += texture2D(tAO, v).r*w; sw += w; }
  ao /= sw;
  vec3 P = uCam + raggio(u)*z, D = normalize(P - uCam);
  if(uSpec > 0. && z < 700.){ // riflesso: lago gelato, mare, oasi e pozza della cascata
    vec2 m = mUv(P); vec4 zo = texture2D(uZona, m); vec2 e = (P.xz-uGelo.xy)/vec2(27.,22.); float gelo = smoothstep(1.,.8,dot(e,e))*smoothstep(.16,.05,abs(P.y-uLago))*smoothstep(.15,.5,zo.b);
    float mar = smoothstep(.14,.03,abs(P.y)) * step(texture2D(uTer,m).b, -.15), k = max(gelo, mar*.8);
    if(k > .01){ vec2 w = texture2D(uMagma, P.xz*.09 + uT*.006*mar).gb - .5; vec3 N = normalize(vec3(w.x*mix(.07,.018,gelo), 1., w.y*mix(.07,.018,gelo))), R = reflect(D, N); R.y = abs(R.y)+.002;
      float F = mix(.02,.10,gelo) + .90*pow(1.-max(dot(-D,N),0.), mix(5.,3.2,gelo)), s = .25 + z*.006, ps = 0., hit = 0.; vec3 h = vec3(0.); s *= .7 + .6*ign(gl_FragCoord.xy);
      for(int i=0;i<30;i++){ h = schermo(P + R*s); if(h.z < .3 || h.x<0.||h.x>1.||h.y<0.||h.y>1.) break; float dz = h.z - prof(h.xy); if(dz > 0. && dz < (s-ps)*1.4 + .4){ hit = 1.; break; } ps = s; s *= 1.28; }
      if(hit > 0.){ float x = ps, y = s; for(int i=0;i<5;i++){ float q = (x+y)*.5; h = schermo(P + R*q); if(h.z > prof(h.xy)) y = q; else x = q; } vec2 bo = smoothstep(vec2(0.), vec2(.09), h.xy)*smoothstep(vec2(0.), vec2(.09), 1.-h.xy); vec3 ri = min(texture2D(tCol, h.xy).rgb, vec3(6.)); c = mix(c, ri, clamp(F*k*bo.x*bo.y, 0., .85)); }
      else if(gelo > 0.) c += uAriaOmbra*F*gelo*.28; } }
  float lu = dot(c, vec3(.3,.59,.11)); c *= mix(vec3(1.), mix(vec3(.10,.09,.12), vec3(1.), ao), .88*smoothstep(1.6,.5,lu)); // la lava non prende ombra
  float cap_ = mix(1.62, 2.8, smoothstep(.45, .8, 1. - c.b/max(c.r, 1e-3))); c *= min(1., cap_/max(max(c.r, c.g), max(c.b, 1e-3))); gl_FragColor = vec4(c, 1.); // cielo e mare chiari non devono velare l'immagine; lava e fuoco restano accesi
}`;

// 5. Obiettivo: fuori fuoco da vicino e mosso quando il drone si muove
const LENTE = BASE + /* glsl */`
uniform sampler2D tCol; uniform mat4 uPrima; uniform float uFuoco, uApr, uMosso, uAlt;
void main(){ float z = prof(vU); vec3 P = uCam + raggio(vU)*min(z, 900.); vec4 q = uPrima*vec4(P,1.); vec2 v = (vU - (q.xy/q.w*.5+.5))*uMosso; float l = length(v); v *= min(1., .035/max(l,1e-5));
  float co = uApr*clamp(abs(z-uFuoco)/max(z,.5) - .12, 0., 1.); vec2 as = vec2(uTan.y/uTan.x, 1.);
  if(co*uAlt < .6 && length(v)*uAlt < .8){ gl_FragColor = texture2D(tCol, vU); return; }
  float j = ign(gl_FragCoord.xy); vec3 s = vec3(0.); float w = 0.;
  for(int i=0;i<18;i++){ float k = (float(i)+j)/18., an = float(i)*2.39996 + j*6.2832; vec2 u = vU + vec2(cos(an),sin(an))*sqrt(k)*co*as + v*(fract(k*7.+j)-.5); float zc = prof(u), cc = uApr*clamp(abs(zc-uFuoco)/max(zc,.5)-.12, 0., 1.), p = zc > z ? 1. : clamp((cc + length(v))/max(co + length(v),1e-5), .02, 1.); s += min(texture2D(tCol,u).rgb, vec3(9.))*p; w += p; }
  gl_FragColor = vec4(s/w, 1.); }`;

// 6. Finitura: contorni appena separati ai lati, nitidezza, ombre fredde e luci calde, vignetta e grana
export const FINITURA = /* glsl */`uniform sampler2D tDiffuse; uniform float t, uTutto; uniform vec2 uPx; varying vec2 u;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453); }
void main(){ vec2 q = u-.5; vec3 c = texture2D(tDiffuse,u).rgb;
  if(uTutto > .5){ vec2 o = q*dot(q,q)*.006; c.r = texture2D(tDiffuse,u+o).r; c.b = texture2D(tDiffuse,u-o).b;
    vec3 m = (texture2D(tDiffuse,u+vec2(uPx.x,0.)).rgb + texture2D(tDiffuse,u-vec2(uPx.x,0.)).rgb + texture2D(tDiffuse,u+vec2(0.,uPx.y)).rgb + texture2D(tDiffuse,u-vec2(0.,uPx.y)).rgb)*.25; c = clamp(c + clamp(c-m, -.06, .06)*.45, 0., 1.);
    float l = dot(c,vec3(.3,.59,.11)); c = mix(c, c*vec3(.93,1.0,1.09), smoothstep(.45,.0,l)*.7); c = mix(c, c*vec3(1.05,1.005,.93), smoothstep(.45,.95,l)*.7); }
  c *= 1.-dot(q,q)*.55; c = mix(c, c*c*(3.-2.*c), .42); c += (h(gl_FragCoord.xy)-.5)*.013; gl_FragColor = vec4(c,1.); }`;

// Versione leggera per i telefoni: un solo passaggio che fa insieme esposizione, colori e vignetta
const LIEVE = /* glsl */`uniform sampler2D tCol; varying vec2 vU;
#include <tonemapping_pars_fragment>
void main(){ vec3 c = texture2D(tCol, vU).rgb*.93; float cap_ = mix(1.62, 2.8, smoothstep(.45, .8, 1. - c.b/max(c.r, 1e-3))); c *= min(1., cap_/max(max(c.r, c.g), max(c.b, 1e-3)));
  c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.)).rgb; vec2 q = vU-.5; float l = dot(c,vec3(.3,.59,.11));
  c = mix(c, c*vec3(.93,1.,1.09), smoothstep(.45,.0,l)*.7); c = mix(c, c*vec3(1.05,1.005,.93), smoothstep(.45,.95,l)*.7);
  c *= 1.-dot(q,q)*.55; c = mix(c, c*c*(3.-2.*c), .42); gl_FragColor = vec4(c, 1.); }`;

export class Cinema extends Pass {
  constructor(scena, cam, W, telefono) {
    super(); Object.assign(this, { scena, cam, attivi: true, leggero: !!telefono, qualita: telefono ? 1 : 2, needsSwap: true });
    const hf = { type: THREE.HalfFloatType, depthBuffer: false }, rt = o => new THREE.WebGLRenderTarget(4, 4, o);
    this.rS = rt({ type: THREE.HalfFloatType, samples: 4 }); this.rS.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rL = rt({ type: THREE.HalfFloatType, samples: telefono ? 2 : 4 }); this.rA = rt({ depthBuffer: false }); this.rU = rt(hf);
    const v = x => ({ value: x });
    this.u = { ...W.U, uCam: v(new THREE.Vector3()), uX: v(new THREE.Vector3()), uY: v(new THREE.Vector3()), uZ: v(new THREE.Vector3()), uTan: v(new THREE.Vector2()), uNF: v(new THREE.Vector2(cam.near, cam.far)), uPx: v(new THREE.Vector2()), uMez: v(new THREE.Vector2()),
      tProf: v(this.rS.depthTexture), tCol: v(this.rS.texture), tAO: v(this.rA.texture), uSpec: v(1), uLago: v(W.lago[1]), uGelo: v(new THREE.Vector3(W.lago[0], W.lago[2], 0)),
      uPrima: v(new THREE.Matrix4()), uFuoco: v(60), uApr: v(0), uMosso: v(0), uAlt: v(540) };
    const mat = (f, passi = 1, piu = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, defines: { PASSI: passi }, uniforms: { ...this.u, ...piu }, depthTest: false, depthWrite: false, toneMapped: false });
    this.mA = mat(AO, telefono ? 9 : 14); this.mU = mat(UNISCI); this.mL = mat(LENTE, 1, { tCol: v(this.rU.texture) });
    this.mC = mat('uniform sampler2D tCol; varying vec2 vU; void main(){ gl_FragColor = vec4(min(texture2D(tCol, vU).rgb, vec3(2.8)), 1.); }');
    this.mV = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: LIEVE, uniforms: { tCol: v(this.rL.texture), toneMappingExposure: v(.76) }, depthTest: false, depthWrite: false, toneMapped: false });
    this.q = new FullScreenQuad(this.mA); this.vp = new THREE.Matrix4(); this.prima = null;
  }
  setSize(w, h) { if (this.leggero) { this.rL.setSize(w, h); this.prima = null; return; } const m = Math.max(1, w >> 1), n = Math.max(1, h >> 1); this.rS.setSize(w, h); this.rU.setSize(w, h); this.rA.setSize(m, n); this.u.uPx.value.set(1 / w, 1 / h); this.u.uMez.value.set(1 / m, 1 / n); this.u.uAlt.value = h; this.prima = null; }
  passa(ren, m, dove) { this.q.material = m; ren.setRenderTarget(dove); this.q.render(ren); }
  // disegna la scena e la porta sullo schermo in un colpo solo
  semplice(ren) { ren.setRenderTarget(this.rL); ren.clear(); ren.render(this.scena, this.cam); this.passa(ren, this.mV, null); }
  render(ren, scrivi) {
    const { cam, u } = this, e = cam.matrixWorld.elements;
    ren.setRenderTarget(this.rS); ren.clear(); ren.render(this.scena, cam);
    if (!this.attivi) { this.prima = null; return this.passa(ren, this.mC, this.renderToScreen ? null : scrivi); }
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uX.value.set(e[0], e[1], e[2]); u.uY.value.set(e[4], e[5], e[6]); u.uZ.value.set(-e[8], -e[9], -e[10]);
    const t = Math.tan(cam.fov * Math.PI / 360); u.uTan.value.set(t * cam.aspect, t);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (!this.prima) this.prima = this.vp.clone(); u.uPrima.value.copy(this.prima); this.prima.copy(this.vp);
    u.uSpec.value = this.qualita > 0 ? 1 : 0;
    this.passa(ren, this.mA, this.rA);
    const lente = this.qualita > 1 && (u.uApr.value > .0005 || u.uMosso.value > 0), fine = this.renderToScreen ? null : scrivi;
    this.passa(ren, this.mU, lente ? this.rU : fine); if (lente) this.passa(ren, this.mL, fine);
  }
}
