// I mostri: colori piu' vivi, occhi dipinti che si accendono al buio, luce di contorno, lucido da melma, e il corpo che si intravede in fondo al varco.
import * as THREE from 'three';
import { U, TORCIA, crudo } from './scena.js';
import { ORLO } from './varchi.js';
import { LUCI } from './strega.js';
// dove stanno gli occhi nelle immagini 256x256 dei modelli: x, y, raggio dell'iride, colore
const OCCHI = {
  strega: LUCI,
  greendemon: [[208, 222, 13, '#ffb400']], ghost: [[84, 56, 15, '#5fe0ff']], bat: [[187, 231, 13, '#ff5a1f']], crab: [[137, 62, 12, '#ffe14a']], skull: [[165, 42, 15, '#39e6ff', 1], [128, 138, 15, '#39e6ff', 1]],
  alien: [[158, 65, 13, '#a8ff2a']], cthulhu: [[183, 75, 12, '#ff7a1a']], demon: [[200, 222, 14, '#ffd21f']], cyclops: [[205, 165, 19, '#2fd0ff']], yellowdragon: [[69, 36, 11, '#ff3b2a']],
  zombi: [[192, 192, 38, '#ffd21f']], zombina: [[192, 192, 38, '#b6ff3a']],
};
const fatte = {};
// ridipinge l'immagine del modello: tinte piu' accese e iridi. Il canale alfa non e' trasparenza: dice quanto quel punto brilla di luce propria
function ridipingi(tipo, map) {
  if (fatte[tipo]) return fatte[tipo]; const im = map.image, n = im.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n);
  const I = g.getImageData(0, 0, n, n), d = I.data; for (let i = 0; i < d.length; i += 4) { const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; for (let k = 0; k < 3; k++) { const v = l + (d[i + k] / 255 - l) * 1.42; d[i + k] = 255 * Math.min(1, Math.pow(Math.max(0, v), .66) * 1.13); } }
  g.putImageData(I, 0, 0); const luci = new Float32Array(n * n);
  for (const [x, y, r, col, fuoco] of OCCHI[tipo] || []) {
    const q = g.createRadialGradient(x, y, r * .1, x, y, r); if (fuoco) { q.addColorStop(0, '#fff'); q.addColorStop(.4, col); q.addColorStop(1, 'rgba(10,40,50,0)'); } else { q.addColorStop(0, col); q.addColorStop(.62, col); q.addColorStop(.86, '#7a3a08'); q.addColorStop(1, '#120a06'); }
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (!fuoco) { g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(x, y + r * .42, r * .42, 0, 7); g.fill(); g.fillStyle = '#0a0708'; g.beginPath(); g.ellipse(x, y, r * .4, r * .52, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * .42, y - r * .4, r * .27, 0, 7); g.fill(); g.beginPath(); g.arc(x + r * .3, y + r * .34, r * .13, 0, 7); g.fill(); }
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const e = Math.hypot(i, j) / r, X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < n && Y < n) luci[Y * n + X] = Math.max(0, 1 - e ** 5); }
  }
  const J = g.getImageData(0, 0, n, n).data; for (let i = 0; i < luci.length; i++) J[i * 4 + 3] = 255 * luci[i];
  const t = new THREE.DataTexture(new Uint8Array(J.buffer), n, n); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return fatte[tipo] = t;
}
// b = la buca da cui sta uscendo (vedi varchi.js): dietro il muro il mostro si vede solo attraverso l'apertura, scuro e con gli occhi accesi
export const nuovaBuca = () => ({ bN: { value: new THREE.Vector3(0, 1, 0) }, bC: { value: -1e4 }, bP: { value: new THREE.Vector3() }, bU: { value: new THREE.Vector3(1, 0, 0) }, bV: { value: new THREE.Vector3(0, 0, 1) }, bF: { value: new THREE.Vector4(2, 0, 1, -9) } });
export function materialeMostro(tipo, map, T) {
  const m = new THREE.MeshLambertMaterial({ map: ridipingi(tipo, map), transparent: !!T.svanisce, side: THREE.DoubleSide }), b = nuovaBuca(); const raro = { value: new THREE.Vector4() }; m.userData = { buca: b, raro }; // raro = colore della versione rara, w = quanto
  const tinta = { value: crudo(T.tinta).lerp(new THREE.Color(1, 1, 1), .25) };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, b, { raro, tinta, t: U.t, ris: U.ris, buio: U.buio, tor: U.tor, contorno: U.orlo, luceStanza: U.luce });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMondo;').replace('#include <project_vertex>', '#include <project_vertex>\nvMondo=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMondo; uniform vec3 bN,bP,bU,bV,tinta,contorno,luceStanza; uniform float bC,t; uniform vec4 bF,raro; ${TORCIA} ${ORLO}`)
      .replace('#include <clipping_planes_fragment>', `float fondo=0.; { float q=dot(bN,vMondo), e=dot(bN,cameraPosition); if(q<bC){ vec3 h=cameraPosition+(vMondo-cameraPosition)*((bC-e)/(q-e))-bP; vec2 p=vec2(dot(h,bU),dot(h,bV)); if(length(p)>orlo(atan(p.y,p.x),bF.x,bF.y,t)*bF.z||p.y<bF.w) discard; fondo=bC-q; } }`)
      .replace('#include <map_fragment>', 'vec4 tex=texture2D(map,vMapUv); diffuseColor.rgb*=tex.rgb; float acceso=tex.a; diffuseColor.rgb=mix(diffuseColor.rgb,raro.rgb*(.22+1.9*dot(tex.rgb,vec3(.3,.59,.11))),raro.w*(1.-acceso));')
      .replace('#include <opaque_fragment>', `
      vec3 vista=normalize(vViewPosition); float dv=max(0.,dot(normal,vista)); vec3 su=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); float alto=dot(normal,su)*.5+.5;
      vec3 base=diffuseColor.rgb;
      outgoingLight=mix(outgoingLight,outgoingLight*(.72+.5*smoothstep(.2,.85,alto)),.8);
      outgoingLight+=base*tinta*.22*(1.-alto)*luceStanza;
      float o1=smoothstep(.45,1.,1.-dv); outgoingLight+=contorno*luceStanza*o1*o1*(.25+.75*alto)*.62*(1.-acceso);
      vec3 mezzo=normalize(vista+normalize(su+vista.zxy*.35+vec3(-.35,0.,0.))); float lu=pow(max(0.,dot(normal,mezzo)),38.); outgoingLight+=vec3(.42)*luceStanza*lu*(1.-acceso);
      outgoingLight+=raro.rgb*raro.w*(o1*o1*.9+lu*.8)*luceStanza*(1.-acceso);
      float nero=max(torcia()*.94,smoothstep(.02,.55,fondo)*.9); outgoingLight*=1.-nero;
      outgoingLight+=contorno*o1*o1*nero*.22*(1.-step(.001,fondo)); 
      outgoingLight=mix(outgoingLight,base*1.05,acceso*max(.35,nero));
      #include <opaque_fragment>`); };
  return m;
}
