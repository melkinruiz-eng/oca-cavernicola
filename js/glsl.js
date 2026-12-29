// Pezzi di shader condivisi da terreno, rocce, ponte, caselle, mare e fumo.
import { TEL } from './leggero.js';
export const COMUNE = (TEL ? '#define LEGGERO\n' : '') + /* glsl */`
uniform float uT, uBordo; uniform vec3 uSole, uAriaSole, uAriaOmbra; uniform sampler2D uLuce, uColata, uMagma, uTer, uZona;
varying vec3 vWp;
vec2 mUv(vec3 p){ return (p.xz + vec2(440., 200.)) / 640.; }
// Quanto un punto appartiene al deserto (stessa formula usata per scolpire il terreno)
float deserto(vec2 p){ return smoothstep(-17., 17., p.y - mix(150., 64., smoothstep(62., 92., p.x))) * smoothstep(-62., -36., p.x); }
float giungla(vec2 p){ return (1.-smoothstep(-62., -36., p.x)) * smoothstep(80., 112., p.y) * smoothstep(-238., -222., p.x); }
vec3 aria(vec3 c, vec3 wp){           // foschia: più calda verso il sole, più densa in basso
  vec3 d = wp - cameraPosition; float l = length(d); d /= l;
  float f = 1. - exp(-l * .00020 * mix(1.25, .55, smoothstep(0., 90., max(wp.y, cameraPosition.y))));
  return mix(c, mix(uAriaOmbra, uAriaSole, pow(max(dot(d, uSole)*.5+.5, 0.), 8.)), f);
}
uniform highp sampler2D uOmV; uniform highp mat4 uOmM; // ombra dei soli animali, ridisegnata a ogni fotogramma
float ombraVivi(vec3 wp){ vec3 q = (uOmM*vec4(wp,1.)).xyz*.5+.5; if(any(lessThan(q,vec3(.002))) || any(greaterThan(q,vec3(.998)))) return 1.; vec2 e = 1./vec2(textureSize(uOmV,0)); float s = 0.;
#ifdef LEGGERO
  { vec2 u = q.xy; const float P_ = 4.;
#else
  const float P_ = 1.; for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 u = q.xy + (vec2(i,j)-.5)*e;
#endif
    vec2 f = fract(u/e-.5), b = (floor(u/e-.5)+.5)*e; vec4 d = step(q.z-.0016, vec4(texture2D(uOmV,b).r, texture2D(uOmV,b+vec2(e.x,0.)).r, texture2D(uOmV,b+vec2(0.,e.y)).r, texture2D(uOmV,b+e).r)); s += mix(mix(d.x,d.y,f.x), mix(d.z,d.w,f.x), f.y)*P_; }
  vec2 o = abs(q.xy-.5)*2.; return mix(s*.25, 1., smoothstep(.85,1.,max(o.x,o.y))); }
float tremolio(vec2 p){ return .86 + .14 * sin(uT*1.7 + p.x*.11) * sin(uT*2.3 + p.y*.13); }
vec3 bagliore(vec3 wp){ float g = texture2D(uLuce, mUv(wp)).g; return vec3(1., .27, .03) * g*g * 6. * 1.5 * tremolio(wp.xz); }
`;
export const VERT = ['#include <project_vertex>', /* glsl */`#include <project_vertex>
  { vec4 q = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    q = instanceMatrix * q;
  #endif
  vWp = (modelMatrix * q).xyz; }`];

export const TERRENO = /* glsl */`
uniform sampler2D tRoc, tRocN, tGhia, uPista; uniform float uCorsa; uniform sampler2DArray tDif, tNor; // strati: 0 ghiaia, 1 sabbia, 2 terra e foglioline (colore) o neve (rilievo), 3 fogliame, 4 terra (rilievo)
vec3 dif(float k, vec2 u){ return texture(tDif, vec3(u, k)).rgb; }
vec3 nor(float k, vec2 u){ return texture(tNor, vec3(u, k)).xyz*2.-1.; }
#ifdef OGGETTO
varying vec3 vNw;
#endif
vec3 gN, gLava; float gR, gAO;
vec3 nm(sampler2D t, vec2 u){ return texture2D(t, u).xyz * 2. - 1.; }
vec3 tri(sampler2D d, sampler2D n, vec3 p, vec3 N, float s, float k, out vec3 o){
#ifdef LEGGERO
  { vec3 l = abs(N); vec2 v; vec3 q; if(l.y > .62){ v = p.xz*s; q = nm(n,v); q.xy *= k; o = normalize(vec3(q.x, 0., -q.y) + N); } else if(l.x > l.z){ v = p.zy*s; q = nm(n,v); q.xy *= k; o = normalize(vec3(0., q.y, q.x) + N); } else { v = p.xy*s; q = nm(n,v); q.xy *= k; o = normalize(vec3(q.x, q.y, 0.) + N); } return texture2D(d,v).rgb; } // una sola proiezione: quella da cui la roccia si vede meglio
#endif
  vec3 w = pow(abs(N), vec3(6.)); w /= w.x + w.y + w.z;
  if(w.y > .93){ vec2 v = p.xz*s; vec3 q = nm(n,v); q.xy *= k; o = normalize(vec3(q.x, 0., -q.y) + N); return texture2D(d,v).rgb; } // terreno quasi piano: basta guardarlo dall'alto
  if(w.x > .93){ vec2 v = p.zy*s; vec3 q = nm(n,v); q.xy *= k; o = normalize(vec3(0., q.y, q.x) + N); return texture2D(d,v).rgb; }
  vec2 a = p.zy*s, b = p.xz*s, c = p.xy*s;
  vec3 na = nm(n,a), nb = nm(n,b), nc = nm(n,c); na.xy*=k; nb.xy*=k; nc.xy*=k;
  o = normalize(vec3(0., na.y, na.x)*w.x + vec3(nb.x, 0., -nb.y)*w.y + vec3(nc.x, nc.y, 0.)*w.z + N);
  return texture2D(d,a).rgb*w.x + texture2D(d,b).rgb*w.y + texture2D(d,c).rgb*w.z;
}
float lum(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
vec3 corpoNero(float t){ // colore della roccia fusa in base alla temperatura 0..1
  return vec3(1., .16, .012)*smoothstep(.06, .5, t)*1.15 + vec3(1., .30, .022)*smoothstep(.38, .85, t)*1.9 + vec3(1., .56, .14)*smoothstep(.8, 1.25, t)*3.2;
}
vec3 trig(vec3 p, vec3 N, float s){ vec3 w = pow(abs(N), vec3(5.)); w /= w.x+w.y+w.z; return texture2D(tGhia,p.zy*s).rgb*w.x + texture2D(tGhia,p.xz*s).rgb*w.y + texture2D(tGhia,p.xy*s).rgb*w.z; }
float caso2(vec2 p){ return fract(sin(dot(p, vec2(41.7,289.1)))*43758.5453); }
// Zona invernale: neve, roccia fredda, ghiaccio vivo con crepe in profondità, torrente di fusione
vec3 inverno(vec3 N, float lr, vec3 nR, float m1, float m2, float bare, float sd, float sent, float sole, float dist, vec2 u, vec3 vulc, vec3 nV, float zz){
  vec3 V = normalize(cameraPosition - vWp); vec2 p = vWp.xz;
  vec3 a = nor(2., p*.21), b = nor(2., mat2(.8,.6,-.6,.8)*p*.052);
  vec3 nS = normalize(N + vec3(a.x+b.x*.9, 0., -(a.y+b.y*.9))*.42);
  vec3 neve = vec3(.80,.835,.885)*(.90+.14*m1); neve *= 1. - .10*smoothstep(.5,.85,m2);
  vec3 roc = mix(vec3(lr)*vec3(.95,1.,1.07), vec3(.30,.32,.35), .12)*.95;
  float cop = smoothstep(.60,.74, N.y + (m2-.5)*.20 - (lr-.15)*.55 + (nR.y-N.y)*.35);
#ifdef OGGETTO
  cop = smoothstep(.55,.8,N.y + (m2-.5)*.3); bare = 1.;
#endif
  vec3 c = mix(roc, neve, cop); gN = normalize(mix(nR, nS, cop)); gR = mix(.88,.70,cop);
  float bagn = smoothstep(1.3,.2,vWp.y+(m2-.5)*.6); c = mix(c, c*vec3(.50,.58,.66), bagn);
  // ghiaccio vivo
#ifdef OGGETTO
  float gh = 1.-cop;
#else
  float gh = max(smoothstep(.22,.62,bare + (m2-.5)*.35)*smoothstep(.10,.2,bare), (1.-cop)*smoothstep(.05,.12,bare));
#endif
  if(gh > .004){
    vec3 g0 = trig(vWp, N, .085); vec2 par = V.xz/max(V.y,.22)*max(N.y,0.);
    vec3 g1 = texture2D(tGhia, (p - par*.45)*.085).rgb, g2 = texture2D(tGhia, (p - par*1.3)*.061 + .37).rgb;
    float lat = 1. - smoothstep(.5,.85,N.y); // pareti dei crepacci
    float prof = mix(.55 - .35*g2.g + .15*g0.b, .25 + .5*g0.g, lat);
    vec3 ice = mix(vec3(.30,.56,.66), vec3(.012,.115,.185), clamp(prof*1.35,0.,1.));
    ice += vec3(.62,.78,.84)*(g0.r*.62 + (g1.r*.34 + g2.r*.20)*(1.-lat)) ; ice = mix(ice, vec3(.52,.70,.78), smoothstep(.45,.75,g0.g)*.35);
    ice *= mix(1., .55+.9*g0.b, lat);
    float br = smoothstep(.40,.62, m1*.6+m2*.5)*smoothstep(.8,.95,N.y)*.75; ice = mix(ice, neve*.93, br); // velo di neve
    c = mix(c, ice, gh); vec3 nI = normalize(N + vec3(g0.b-.5,(g0.g-.5)*.4,g0.g-.5)*mix(.10,.55,lat) + nS*br*.3);
    gN = normalize(mix(gN, nI, gh)); gR = mix(gR, mix(mix(.09,.34,lat),.7,br), gh);
    gLava += ice*vec3(.10,.42,.62)*gh*(1.-br)*(.16+.50*lat*sole)*gAO; // la luce che filtra nel ghiaccio
  }
  c = mix(c, neve*vec3(.70,.72,.76), sent*.62); gR = mix(gR,.8,sent*.7); gN = normalize(mix(gN, nS, sent*.7));
#ifndef OGGETTO
  if(sd > -.8){ // torrente
    vec2 dir = texture2D(uColata,u).gb*2.-1., q = p*.16; float f0 = fract(uT*.33), f1 = fract(uT*.33+.5), k = abs(f0-.5)*2.;
    vec3 A = texture2D(uMagma, q - dir*(f0-.5)*.55).rgb, B = texture2D(uMagma, q+.31 - dir*(f1-.5)*.55).rgb, L = mix(A,B,k);
    vec3 D = texture2D(uMagma, q*2.9 - dir*(f0-.5)*1.5).rgb, E = texture2D(uMagma, q*2.9+.2 - dir*(f1-.5)*1.5).rgb, F = mix(D,E,k);
    float ac = smoothstep(-.35,.1,sd), ripida = smoothstep(.10,.35,1.-N.y);
    vec3 acqua = mix(vec3(.10,.46,.52), vec3(.012,.20,.29), smoothstep(0.,1.3,sd)); float sch = smoothstep(.50,.85, F.r*.75 + L.b*.45 + ripida*.55 + smoothstep(.45,.0,sd)*.25);
    acqua = mix(acqua, vec3(.80,.88,.92), sch*.75); c = mix(c, acqua, ac); gN = normalize(mix(gN, normalize(N + vec3(L.g-.5+F.g*.5-.25, 0., F.b-.5)*.32), ac)); gR = mix(gR, mix(.06,.6,sch), ac); gLava = mix(gLava, vec3(.004,.05,.065)*(1.-sch), ac);
  }
#endif
  // cristalli che brillano al sole
  if(dist < 42.){ vec2 ce = floor(p*38.); float r = caso2(ce), r2 = caso2(ce+7.3); float lu = pow(max(0., sin(r*50. + dot(V, vec3(31.,17.,23.))*(1.+r2*2.))), 40.)*step(.93,r2); gLava += vec3(1.,.86,.70)*lu*1.6*cop*(1.-gh)*sole*smoothstep(42.,12.,dist); }
  gN = normalize(mix(nV, gN, zz)); return mix(vulc, c, zz);
}
// Zona desertica: sabbia con increspature del vento, roccia rossa a strati, oasi e sabbie mobili
vec3 sabbiaRossa(vec3 N, float lr, vec3 nR, vec3 ghi, vec3 ng, float m1, float m2, float sent, float dist, vec3 vulc, vec3 nV, float zz, float fl){ // fl qui dice dove c'è roccia sotto la sabbia
  vec2 p = vWp.xz;
  // strati: colore che cambia con la quota, un po' inclinato e ondulato
  float s = vWp.y + p.x*.035 + (m1-.5)*3.2 + (m2-.5)*.7;
  float b1 = texture2D(uMagma, vec2(s*.031+.13, .37)).b, b2 = texture2D(uMagma, vec2(s*.11+.4, .71)).g, b3 = texture2D(uMagma, vec2(s*.37, .19)).b;
  vec3 roc = mix(vec3(.36,.105,.045), vec3(.62,.255,.105), smoothstep(.35,.65,b1)); roc = mix(roc, vec3(.74,.50,.31), smoothstep(.55,.80,b2)*.75); roc *= .72 + .55*b3;
  roc *= .42 + lr*4.1;
  // sabbia
  vec3 sab = mix(vec3(.66,.375,.175), vec3(.77,.50,.27), smoothstep(.3,.7,m1)); sab *= .90 + .2*m2;
  vec2 w = vec2(.927,.375); float on = (m2-.5)*5. + (m1-.5)*9., f1 = dot(p,w)*13. + on + sin(dot(p,vec2(-w.y,w.x))*1.7)*.7, f2 = dot(p,w)*2.3 + on*.6;
  float liscio = smoothstep(.80,.90,N.y), v1 = smoothstep(55.,8.,dist)*liscio, v2 = smoothstep(260.,60.,dist)*liscio;
  float o1 = cos(f1) + .35*cos(2.*f1+.6), o2 = cos(f2); vec3 nS = normalize(N + vec3(w.x,0.,w.y)*(o1*.155*v1 + o2*.075*v2) + (ng-N)*.10);
  sab *= 1. + .07*sin(f1)*v1;
  float grana = caso2(floor(p*90.)); sab *= 1. + (grana-.5)*.16*smoothstep(14.,3.,dist);
#ifdef OGGETTO
  float r = 1. - smoothstep(.70,.90,N.y + (m2-.5)*.3);
#else
  float r = smoothstep(.17,.30, 1.-N.y + (lr-.16)*.5 + (m2-.5)*.07) * smoothstep(.12,.45,fl);
#endif
  vec3 c = mix(sab, roc, r); gN = normalize(mix(nS, nR, r)); gR = mix(.92,.88,r);
#ifndef OGGETTO
  // ghiaia rossa sparsa ai piedi delle rocce
  float gg = smoothstep(.09,.17,1.-N.y)*(1.-r)*smoothstep(.45,.6,m2)*.55*smoothstep(.02,.3,fl); c = mix(c, ghi*vec3(2.2,1.15,.72), gg); gN = normalize(mix(gN, ng, gg));
  // oasi: terra umida ed erba bassa attorno all'acqua
  float od = length((p - vec2(62.,222.))/vec2(17.,12.)) + (m2-.5)*.22; float umido = smoothstep(1.45,1.02,od), erba = smoothstep(2.0,1.35,od)*smoothstep(.96,1.06,od)*smoothstep(.36,.60,m2*.6+m1*.5);
  c = mix(c, vec3(.10,.125,.035)*(.6+m2*.9), erba*.8); c *= mix(1.,.38,umido*(1.-erba*.5)); gR = mix(gR,.35,umido*(1.-erba));
  // sabbie mobili: spirale lenta, più scura e umida
  vec2 q = p - vec2(28.,199.); float qr = length(q), sm = smoothstep(6.6,5.2,qr + (m2-.5)*1.2);
  if(sm > .003){ float an = atan(q.y,q.x), sp = sin(an*3. + log(qr+.35)*7.5 + uT*.55); c = mix(c, sab*vec3(.50,.47,.45)*(.82+.16*sp)*mix(.55,1.,smoothstep(.0,2.6,qr)), sm); gN = normalize(mix(gN, normalize(N + vec3(q.x,0.,q.y)/max(qr,.3)*sp*.16), sm)); gR = mix(gR, .42, sm); }
#endif
  float bagn = smoothstep(1.4,.2, vWp.y + (m2-.5)*.6); c *= mix(vec3(1.), vec3(.46,.42,.42), bagn); gR = mix(gR,.35,bagn);
  if(vWp.y < 0.) c *= exp(vWp.y*vec3(.45,.16,.13));
  c = mix(c, sab*.80, sent*.55*(1.-r));
  gN = normalize(mix(nV, gN, zz)); return mix(vulc, c, zz);
}
// Zona della giungla: terra e foglie, muschio, roccia grigia con colature verdi, fiume
vec3 foresta(vec3 N, float lr, vec3 nR, float m1, float m2, float sd, float sent, float dist, vec2 u, vec3 vulc, vec3 nV, float zz, float fl){
  vec2 p = vWp.xz, a = p*.24, b = mat2(.8,.6,-.6,.8)*p*.071;
  vec3 t1 = dif(2., a)*.6 + dif(2., b)*.4, f1 = dif(3., a*1.25)*.65 + dif(3., b*1.4)*.35;
  float k = smoothstep(.40,.60, m1*.55 + m2*.5 + (lum(t1)-.12)*.8), er = smoothstep(.44,.66, m2*.65 + (1.-m1)*.42);
  vec3 terra = mix(t1*vec3(.72,.78,.58), f1*vec3(1.25,1.2,.85), k); vec3 prato = vec3(.075,.135,.022)*(.55 + lum(t1)*4.2) + vec3(.02,.022,0.)*m1; terra = mix(terra, prato, er*.82);
  vec3 nT = nor(4., a)*(1.-k) + nor(3., a*1.25)*k + nor(4., b)*.6; vec3 nS = normalize(N + vec3(nT.x,0.,-nT.y)*.75);
#ifdef OGGETTO
  float r = 1.-smoothstep(.55,.85,N.y); fl = 1.;
#else
  float r = smoothstep(.17,.34, 1.-N.y + (lr-.16)*.6 + (m2-.5)*.12)*smoothstep(.08,.4,fl);
#endif
  vec3 roc = mix(vec3(lr), vec3(.20,.19,.165), .15)*vec3(1.12,1.08,.96)*1.15; float col = texture2D(uMagma, vec2((p.x+p.y)*.09, vWp.y*.012)).g; roc *= mix(.55, 1.1, smoothstep(.25,.6,col));
  float mu = smoothstep(.42,.72, nR.y*.55 + m2*.5 + (col-.4)*.35); roc = mix(roc, vec3(.075,.12,.022)*(.5+lr*4.5), mu*.85);
  vec3 c = mix(terra, roc, r); gN = normalize(mix(nS, nR, r)); gR = mix(.90,.80,r);
  c = mix(c, vec3(.23,.155,.095)*(.45+lum(t1)*3.6), sent*.80*(1.-r)); // sentiero di terra
  float riva = smoothstep(-2.6,-.3, sd + (m2-.5)*1.3), bagn = max(riva, smoothstep(1.2,.2, vWp.y + (m2-.5)*.6)); c *= mix(1.,.45,bagn); gR = mix(gR,.32,bagn);
  if(vWp.y < 2.4) c = mix(c, vec3(.42,.35,.24)*(.6+lum(f1)*2.), smoothstep(2.2,1.0,vWp.y+(m2-.5)*1.2)*(1.-riva)*(1.-r)*.75); // spiaggetta
  if(vWp.y < 0.) c *= exp(vWp.y*vec3(.55,.20,.2));
#ifndef OGGETTO
  if(sd > -.8){
    vec2 dir = texture2D(uColata,u).gb*2.-1., q = p*.12; float f0 = fract(uT*.26), f2 = fract(uT*.26+.5), w = abs(f0-.5)*2.;
    vec3 A = texture2D(uMagma, q - dir*(f0-.5)*.42).rgb, B = texture2D(uMagma, q+.31 - dir*(f2-.5)*.42).rgb, L = mix(A,B,w), D = texture2D(uMagma, q*2.7 - dir*(f0-.5)*1.1).rgb, E = texture2D(uMagma, q*2.7+.2 - dir*(f2-.5)*1.1).rgb, F = mix(D,E,w);
    float ac = smoothstep(-.35,.1,sd), ripida = smoothstep(.10,.35,1.-N.y); vec3 acqua = mix(vec3(.12,.15,.06), vec3(.018,.075,.062), smoothstep(0.,1.6,sd));
    float sch = smoothstep(.62,.95, F.r*.55 + L.b*.45 + ripida*.65 + smoothstep(.35,.0,sd)*.22); acqua = mix(acqua, vec3(.72,.76,.74), sch*.7);
    c = mix(c, acqua, ac); gN = normalize(mix(gN, normalize(N + vec3(L.g-.45+F.g*.5-.22, 0., F.b-.5)*.20), ac)); gR = mix(gR, mix(.05,.6,sch), ac);
  }
#endif
  gN = normalize(mix(nV, gN, zz)); return mix(vulc, c, zz);
}
vec3 superficie(){
  vec2 u = mUv(vWp); vec4 tr = texture2D(uTer, u); vec3 li = texture2D(uLuce, u).rgb, zo = texture2D(uZona, u).rgb; float dist = length(vWp - cameraPosition);
#ifdef OGGETTO
  vec3 N = normalize(vNw); float sd = -20., sent = smoothstep(.75,.95,N.y)*.85, fl = 0.; gAO = mix(.35, 1., smoothstep(-.7,.6,N.y));
#else
  vec3 N = normalize(vec3(tr.r, sqrt(max(0., 1. - tr.r*tr.r - tr.g*tr.g)), tr.g));
  float sd = (texture2D(uColata, u).r - .5) * 12., sent = li.b, fl = tr.a; gAO = li.r;
#endif
  vec3 W = texture2D(uMagma, vWp.xz*.0063).rgb, W2 = texture2D(uMagma, vWp.xz*.031 + .3).rgb;
  float m1 = W.b, m2 = W2.b;
  // si capisce subito in che zona siamo: quello che non si vedra' non si calcola
  float ripido = 1. - N.y, zz = smoothstep(.32,.68, zo.r + (m2-.5)*.55 + ripido*-.25);
  float zd = deserto(vWp.xz); if(zd > .001) zd = smoothstep(.30,.70, zd + (m2-.5)*.42 + (m1-.5)*.25);
  float zg = giungla(vWp.xz); if(zg > .001) zg = smoothstep(.30,.70, zg + (m2-.5)*.42 + (m1-.5)*.3);
  bool vulcano = max(zz, max(zd, zg)) < .995;
  // roccia: due scale mescolate per non vedere la ripetizione
  vec3 n1, n2; vec3 r1 = tri(tRoc, tRocN, vWp, N, .115, 1.25, n1);
#ifdef LEGGERO
  vec3 r2 = texture2D(tRoc, vec2(vWp.x + vWp.z*.6, N.y > .7 ? vWp.z : vWp.y)*.021 + .15).rgb; n2 = N;
#else
  vec3 r2 = tri(tRoc, tRocN, vWp.zyx + 7.3, N.zyx, .021, 1.1, n2); n2 = n2.zyx;
#endif
  vec3 roc = mix(r1, r1 * (lum(r2)*5.2 + .25), .75); float lr = lum(roc);
  roc = mix(vec3(lr)*vec3(1.03,.98,.95), roc, .38) * .62; vec3 nR = normalize(n1 + n2*.8);
  float ossido = smoothstep(.52,.78, m1*.7 + m2*.3 + smoothstep(34.,72.,vWp.y)*.17);
  roc = mix(roc, lr*vec3(.92,.47,.31), ossido*.6);
  // ghiaia e cenere
  vec2 ug = vWp.xz*.19, ug2 = mat2(.8,.6,-.6,.8)*vWp.xz*.047;
  vec3 g1 = vec3(.15), g2 = g1, ng = vec3(0.); if(vulcano || zd > .002){ g1 = dif(0., ug); g2 = dif(0., ug2); ng = nor(0., ug) + nor(0., ug2)*.7; }
  float lg = lum(g1)*.65 + lum(g2)*.35;
  vec3 ghi = mix(vec3(lg)*vec3(1.,.95,.91), g1, .16) * mix(.36, .62, m1);
  ng = normalize(N + vec3(ng.x, 0., -ng.y)*.75);
  // sabbia nera
  float aR = smoothstep(.10, .30, ripido + (lr-.16)*.75 + (m2-.5)*.16);
  float aS = smoothstep(5.2, 1.8, vWp.y + (m2-.5)*3.) * (1.-aR);
  vec3 c = mix(ghi, roc, aR); gN = normalize(mix(ng, nR, aR));
  if(aS > .004 && vulcano){ vec2 us = vWp.xz*.3; vec3 s1 = dif(1., us), s2 = dif(1., vWp.zx*.06); vec3 sab = (s1*.6 + s2*.4) * mix(.75,1.25,m2);
    vec3 ns = nor(1., us) + nor(1., vWp.zx*.06); ns = normalize(N + vec3(ns.x, 0., -ns.y)*.4); c = mix(c, sab, aS); gN = normalize(mix(gN, ns, aS)); }
  c *= mix(1., .62, smoothstep(.35,.8,fl)*(1.-aS));              // solchi dell'acqua
  float ce = smoothstep(.55,.8, N.y) * smoothstep(.45,.75,m2) * smoothstep(12.,45.,vWp.y); c = mix(c, vec3(.17,.16,.155)*(.6+lg), ce*.55); // cenere fresca
  float zf = smoothstep(27.,17., length(vWp.xz - vec2(-10.,-48.))) * smoothstep(.55,.72,W2.r*.4+m1*.75) * smoothstep(72.,77.,vWp.y); c = mix(c, vec3(.5,.42,.13)*(.5+lr*2.), zf*.5); // zolfo
  c = mix(c, vec3(.30,.265,.225)*(.35+lg*1.9), sent*.72);         // sentiero battuto
  gR = mix(.96, .84, aR);
  float bagn = smoothstep(1.5,.15, vWp.y + (m2-.5)*.7); c *= mix(1.,.42,bagn); gR = mix(gR,.32,bagn);
  if(vWp.y < 0.) c *= exp(vWp.y*vec3(.55,.24,.2));
  gLava = vec3(0.);
#ifndef OGGETTO
  if(sd > -3.2 && zo.r < .5 && giungla(vWp.xz) < .3){
    vec2 dir = (texture2D(uColata, u).gb*2.-1.); vec2 q = vWp.xz*.082;
    float f0 = fract(uT*.045), f1 = fract(uT*.045+.5), k = abs(f0-.5)*2.;
    vec3 A = texture2D(uMagma, q - dir*(f0-.5)*.62).rgb, B = texture2D(uMagma, q + .37 - dir*(f1-.5)*.62).rgb, L = mix(A,B,k);
    vec3 D = texture2D(uMagma, q*3.7 - dir*(f0-.5)*2.2).rgb, E = texture2D(uMagma, q*3.7+.21 - dir*(f1-.5)*2.2).rgb; vec3 F = mix(D,E,k);
    float centro = smoothstep(.2, 3.4, sd), alto = smoothstep(4., 60., vWp.y), sc = smoothstep(.12,.4,ripido);
    float cald = centro*.20 + alto*.10 + sc*.30 + (L.b-.5)*1.1;
    float t = pow(L.r,1.35)*(.42+centro*.42) + F.r*.20*(.15+centro) + cald*.80 - L.g*.36 - F.g*.12 + .08;
    t *= .93 + .07*sin(uT*1.3 + L.b*9.);
    float in_ = smoothstep(-.45,.1,sd);
    // crosta fredda sulle sponde, con qualche crepa viva
    vec3 cr = vec3(.028,.024,.023)*(.5+L.g+F.g*.7);
    float sponda = smoothstep(-3.0,-.6, sd + (m2-.5)*2.);
    c = mix(c, vec3(.05,.043,.04)*(.35+lr*4.), sponda*(1.-in_)*.92); c = mix(c, cr, in_); gR = mix(gR, .62, in_);
    vec2 e = vec2(dFdx(L.g+F.g*.5), dFdy(L.g+F.g*.5));
    vec3 px = dFdx(vWp), py = dFdy(vWp); vec3 g3 = (px*e.x/max(dot(px,px),1e-6) + py*e.y/max(dot(py,py),1e-6)); g3 = clamp(g3,-1.5,1.5);
    gN = normalize(mix(gN, normalize(N - g3*1.1), in_));
    gLava = corpoNero(t) * in_ + corpoNero(L.r*1.1-.35)*sponda*(1.-in_)*smoothstep(-.9,-.3,sd)*.5;
    gAO = mix(gAO, 1., in_);
  }
#endif
  if(zz > .002){ float gr = gR; c = inverno(N, lr, nR, m1, m2, zo.b, zo.r > .5 ? sd : -20., sent, zo.g, dist, u, c, gN, zz); gR = mix(gr, gR, zz); }
  if(zd > .002){ float gr = gR; c = sabbiaRossa(N, lr, nR, ghi, ng, m1, m2, sent, dist, c, gN, zd, fl); gR = mix(gr, gR, zd); }
  if(zg > .002){ float gr = gR; c = foresta(N, lr, nR, m1, m2, sd, sent, dist, u, c, gN, zg, fl); gR = mix(gr, gR, zg); }
#ifndef OGGETTO
  if(uCorsa > .5){ // sentiero battuto della corsa: chiaro, con i solchi e il bordo scuro
    vec3 pi = texture2D(uPista, u).rgb; float p = smoothstep(.30,.62, pi.r + (m2-.5)*.35)*(sd > -.6 ? smoothstep(.0,-.6,sd) : 1.);
    if(p > .004){ float gr = .80 + .30*m1 + (lum(texture(tDif, vec3(vWp.xz*.31, 2.)).rgb)-.12)*2.2;
      vec3 t = mix(mix(vec3(.44,.355,.285), vec3(.50,.64,.80), smoothstep(.4,.7,zo.r)), vec3(.47,.215,.095), zd); t = mix(t, vec3(.60,.37,.175), zg);
      t *= gr*(1. - pi.b*.30); t = mix(t, t*vec3(.40,.36,.34), smoothstep(.25,.7,pi.g)*(1.-zg*.25)); float g_ = mix(1., .45, step(.5,zo.r)*smoothstep(.35,.6,zo.b)); // sul ghiaccio si vede appena
      p *= g_; c = mix(c, t, p*.90); gN = normalize(mix(gN, normalize(N + (gN-N)*.35), p)); gR = mix(gR, .92, p); gAO = mix(gAO, max(gAO,.8), p*zg); gLava += t*p*zg*.16; } }
#endif
  return c;
}
`;
export const SFUMO_V = /* glsl */`
attribute vec4 aPos, aDat; varying vec2 vU; varying vec4 vD; varying vec3 vL; varying vec3 vWp; varying float vCam;
uniform vec3 uSole;
void main(){
  vec3 r = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), fw = vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
  float a = aDat.x, s = sin(a), c = cos(a); vec2 p = position.xy, q = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
  vWp = aPos.xyz + (r*q.x + up*q.y)*aPos.w;
  float k = floor(aDat.y*16.); vU = (vec2(mod(k,4.), floor(k/4.)) + p*.5 + .5) / 4.;
  vec3 l = vec3(dot(uSole,r), dot(uSole,up), dot(uSole,fw)); vL = vec3(c*l.x + s*l.y, -s*l.x + c*l.y, l.z);
  vD = vec4(aDat.z, aDat.w, s, c);
  vec4 mv = viewMatrix*vec4(vWp,1.); vCam = -mv.z; gl_Position = projectionMatrix*mv;
}`;
