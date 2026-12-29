// Vita degli animali: ognuno sceglie da solo cosa fare (passeggiare, correre, mangiare, guardarsi intorno) e dove andare,
// evitando alberi, rocce, acqua, pendii e gli altri animali. Le zampe seguono la strada fatta davvero, così non scivolano.
const giro = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
const verso = (a, b, k) => a + (b - a) * k;

// passo e corsa in metri al secondo, A = mezza falcata sul modello, gira = radianti al secondo, r = ingombro, cibo = quanto abbassa la testa
export const SPECIE = {
  rex:    { passo: 1.5, corsa: 4.6, A: .85, gira: .50, r: 1.9, dur: .60, len: 3.2, fa: { cammina: 5, corre: 1.2, mangia: 1.5, guarda: 1.6 }, cibo: [.75, 1] },
  sauro:  { passo: 1.0, corsa: 1.9, A: .62, gira: .27, r: 2.6, dur: .66, len: 2.4, fa: { cammina: 4, corre: 0, mangia: 4, guarda: 1.2 }, cibo: [.30, 1] },
  tric:   { passo: .95, corsa: 4.2, A: .40, gira: .55, r: 1.7, dur: .62, len: 1.6, fa: { cammina: 4, corre: .9, mangia: 4, guarda: 1.2 }, cibo: [.8, 1] },
  mammut: { passo: 1.0, corsa: 2.6, A: .46, gira: .42, r: 1.7, dur: .64, len: 1.8, fa: { cammina: 4.5, corre: .3, mangia: 4, guarda: 1.2 }, cibo: [.8, 1] },
  raptor: { passo: .62, corsa: 3.6, A: .19, gira: 2.4, r: .5, dur: .58, len: .5, fa: { cammina: 3, corre: 4, mangia: 2.4, guarda: 1.6 }, cibo: [.8, 1] },
  ping:   { passo: .30, corsa: .5, A: .07, gira: 1.3, r: .34, dur: .6, len: .1, fa: { cammina: 3, corre: .4, mangia: .8, guarda: 5 }, cibo: [.6, 1] }
};

export function creaVita({ quota, R, ostacoli, bagnato }) {
  const G = new Map(), C = 12, ch = (x, z) => Math.floor(x / C) * 4096 + Math.floor(z / C);
  for (const o of ostacoli) { const k = ch(o[0], o[1]); if (!G.has(k)) G.set(k, []); G.get(k).push(o); }
  const urta = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of G.get(ch(x + i * C, z + j * C)) || []) { const d = o[2] + r; if (Math.pow((o[0] - x), 2) + Math.pow((o[1] - z), 2) < d * d) return true; } return false; };
  const B = [];
  const buono = (b, x, z) => { const [cx, cz, cr] = b.zona; if (Math.pow((x - cx), 2) + Math.pow((z - cz), 2) > cr * cr) return false; const y = quota(x, z), e = Math.max(1, b.S.len * b.s * .6); if (y < b.min || Math.hypot(quota(x + e, z) - quota(x - e, z), quota(x, z + e) - quota(x, z - e)) / (2 * e) > b.pend) return false; const r = b.S.r * b.s; return !bagnato(x, z, r) && !urta(x, z, r); };
  const strada = (b, x, z) => { const d = Math.hypot(x - b.x, z - b.z), n = Math.ceil(d / 1.2); for (let i = 1; i <= n; i++) if (i * 1.2 > 2.5 * b.s && !buono(b, verso(b.x, x, i / n), verso(b.z, z, i / n))) return false; return true; };
  const meta = (b, dMin, dMax) => { const [cx, cz, cr] = b.zona; let m = null, best = 0; for (let i = 0; i < 36; i++) { let x, z; if (b.capo && R() < .8) { const a = R() * 6.283, q = (b.S.len * 1.7 + 1.5) * (1 + R()); x = b.capo.mx + Math.cos(a) * q; z = b.capo.mz + Math.sin(a) * q; } else { const a = b.a + (R() - .5) * (i < 14 ? 2.6 : 6.3), q = dMin + R() * (dMax - dMin); x = b.x + Math.cos(a) * q; z = b.z - Math.sin(a) * q; }
    const d = Math.hypot(x - b.x, z - b.z); if (d < 1.2 * b.s || !buono(b, x, z) || !strada(b, x, z)) continue; const v = d * (.5 + R()); if (v > best) { best = v; m = [x, z]; if (d > dMin && i > 5) break; } } return m; };
  const scegli = (b, f) => {
    const w = b.S.fa; if (!f) { const L = Object.keys(w).filter(k => k !== b.f || k === 'cammina'); let s = 0; for (const k of L) s += w[k] * (k === 'corre' ? b.brio : 1); let q = R() * s; for (const k of L) { q -= w[k] * (k === 'corre' ? b.brio : 1); if (q <= 0) { f = k; break; } } f ||= 'guarda'; }
    if (f === 'cammina' || f === 'corre') { const D = f === 'corre' ? [9 * b.s, 32] : [3 * b.s + 2, 9 * b.s + 9], m = meta(b, ...D); if (!m) f = R() < .6 ? 'mangia' : 'guarda'; else { [b.mx, b.mz] = m; b.t = 40; if (f === 'corre') for (const o of B) if (o.capo === b) { o.t = .2 + R() * .8; o.poi = 'corre'; } } }
    if (f === 'mangia') { b.t = 9 + R() * 13; b.giuV = verso(...b.S.cibo, R()); } if (f === 'guarda') { b.t = 2.5 + R() * 5; b.sg = (R() - .5) * 2; }
    b.f = f; b.fermo = 0; };
  const nasce = (tipo, x, z, a, s, zona, o = {}) => { const b = { tipo, S: SPECIE[tipo], x, z, a, s, zona, min: 1, pend: .42, brio: 1, v: 0, va: 0, fase: R(), amp: 0, corsa: 0, giu: 0, giuV: 1, sg: 0, sgv: 0, mx: x, mz: z, t: 0, f: '', fermo: 0, fatto: 0, ...o }; B.push(b); scegli(b, o.inizio); return b; };
  const passo = dt => { for (const b of B) { const S = b.S; b.t -= dt;
    let vv = 0, wa = 0; const va = b.f === 'cammina' || b.f === 'corre';
    if (va) { const dx = b.mx - b.x, dz = b.mz - b.z, d = Math.hypot(dx, dz), e = giro(Math.atan2(-dz, dx) - b.a), top = b.f === 'corre' ? S.corsa : S.passo;
      wa = Math.max(-1, Math.min(1, e * 1.6)) * S.gira; vv = top * Math.pow(b.s, .5) * Math.pow(Math.max(0, Math.cos(e)), 3) * Math.min(1, .25 + d / (top * 1.6)); if (Math.abs(e) > 1.2) vv = 0;
      const px = Math.cos(b.a), pz = -Math.sin(b.a); let stop = false; for (const o of B) if (o !== b && o.S.r * o.s > b.S.r * b.s * .55) { const ox = o.x - b.x, oz = o.z - b.z, q = (S.r + S.len * .55) * b.s + (o.S.r + o.S.len * .35) * o.s; if (ox * ox + oz * oz < Math.pow((q * 1.25), 2) && ox * px + oz * pz > .35 * Math.hypot(ox, oz)) stop = true; } if (stop) { vv = 0; b.fermo += dt; } if (vv < .05 * top && Math.abs(e) < .2) b.fermo += dt;
      if (d < Math.max(.5 * b.s, vv * .35) || b.t < 0 || b.fermo > 1.6) scegli(b, b.fermo > 1.6 ? (R() < .5 ? 'guarda' : 'cammina') : d < 2 * b.s && R() < .45 ? 'mangia' : 0); }
    else if (b.t < 0) { const p = b.poi; b.poi = null; scegli(b, p); }
    else if (b.capo && b.f !== 'mangia' && Math.hypot(b.capo.x - b.x, b.capo.z - b.z) > 14 * b.s + 6) scegli(b, 'corre');
    b.v += Math.max(-S.corsa * 1.1 * dt, Math.min(S.corsa * .7 * dt, vv - b.v)); if (b.v < .004) b.v = 0; b.va = verso(b.va, wa, 1 - Math.exp(-dt * 3.5)); b.a += b.va * dt;
    const nx = b.x + Math.cos(b.a) * b.v * dt, nz = b.z - Math.sin(b.a) * b.v * dt; if (b.v && buono(b, b.x, b.z) && !buono(b, nx, nz)) { b.v *= .5; b.fermo += dt * 4; } else { b.fatto += Math.hypot(nx - b.x, nz - b.z); b.x = nx; b.z = nz; }
    // falcata: la zampa a terra torna indietro alla stessa velocità con cui il corpo avanza
    const eq = b.v + Math.abs(b.va) * S.r * b.s * .8, co = Math.max(0, Math.min(1, (b.v - S.passo * 1.25 * Math.pow(b.s, .5)) / (S.corsa * .55 * Math.pow(b.s, .5)))); b.corsa = verso(b.corsa, co, 1 - Math.exp(-dt * 4)); b.amp = verso(b.amp, Math.min(1, eq / (S.passo * .55 * Math.pow(b.s, .5))), 1 - Math.exp(-dt * 7)); b.duty = S.dur - .22 * b.corsa; b.fase = (b.fase + eq * b.duty * dt / (2 * S.A * (1 + .75 * b.corsa) * Math.max(.25, b.amp) * b.s)) % 1;
    b.giu = verso(b.giu, b.f === 'mangia' && b.v < .1 ? b.giuV * (b.t < 1 ? .3 : 1) : 0, 1 - Math.exp(-dt * 1.1)); b.sgv = verso(b.sgv, b.f === 'guarda' ? b.sg : 0, 1 - Math.exp(-dt * 1.3)); } };
  let ora = null; const avanza = t => { if (ora === null) ora = t; let d = Math.min(t - ora, 60); ora = t; if (d <= 0) return; while (d > 0) { const k = Math.min(d, .05); passo(k); d -= k; } };
  return { nasce, avanza, urta, buono, B };
}

// Movimento sul modello, uguale per l'immagine e per l'ombra. uMo = fase, ampiezza, corsa, testa giù; uMp = curva, sguardo, appoggio, -
export const MOTO = /* glsl */`uniform vec4 uMo, uMp; float aRot;
vec2 zampa(float f, float d){ f = fract(f); if(f < d) return vec2(1.-2.*f/d, 0.); float k = (f-d)/(1.-d); return vec2(-1.+2.*k*k*(3.-2.*k), sin(3.14159*k)); }
void piega(inout vec3 q, vec3 p, vec2 c, vec2 d, float l, float a){ float w = smoothstep(-l, l, dot(p.xy-c, normalize(d)))*a, s = sin(w), k = cos(w); vec2 v = q.xy-c; q.xy = c + vec2(v.x*k - v.y*s, v.x*s + v.y*k); aRot += w; }
void gamba(inout vec3 q, vec3 p, float g, float H, float A, float al, float gi, float f, float st){ vec2 z = zampa(f, uMp.z); float w = clamp((H-p.y)/H, 0., 1.), B = A*(1.+.75*uMo.z), m = g*uMo.y; w = w*(.55+.45*w); q.x += (z.x*B - st)*w*m + z.y*gi*(1.+uMo.z)*w*(1.-w)*4.*m; q.y += z.y*al*(1.+.9*uMo.z)*smoothstep(0.,.75,w)*m; }
`;
const corpo = (bob, roll) => `{ float o = 1.-g; transformed.y += (cos(uMo.x*12.566)*${bob} + abs(sin(uMo.x*6.283))*${bob}*2.*uMo.z)*uMo.y*o; transformed.z += sin(uMo.x*6.283)*${roll}*uMo.y*o; }`;
const quadr = (g, H, A, al, gi, sd, sa, mez) => `float g = ${g}; { float la = step(0.,p.z), an = step(${mez},p.x), f = uMo.x + (la > .5 ? an*mix(.25,.5,uMo.z) : .5 + an*mix(.25,.5,uMo.z)); gamba(transformed, p, g, ${H}, ${A}, ${al}, ${gi}, f, (la*2.-1.)*mix(${sd}, ${sa}, an)); }`;
const bip = (g, H, A, al, gi, st) => `float g = ${g}; { float la = step(0.,p.z); gamba(transformed, p, g, ${H}, ${A}, ${al}, ${gi}, uMo.x + la*.5, (la*2.-1.)*${st}); }`;
const curva = k => `transformed.z -= uMp.x*p.x*abs(p.x)*.5*(1.-g)*step(0.,p.x) + uMp.x*p.x*p.x*${k}*(1.-g)*step(p.x,0.);`;
export const ANDATURA = {
  rex: bip('smoothstep(2.55,2.0,p.y)*(1.-smoothstep(1.0,1.35,p.x))*smoothstep(-1.6,-1.2,p.x)', '2.5', '.85', '.42', '.30', '.33') + corpo('.05', '.09') + `transformed.z += uMp.y*1.0*pow(smoothstep(1.4,4.6,p.x),2.);` + curva('.5') + `piega(transformed, p, vec2(3.2,4.3), vec2(1.,.3), .5, -.15*uMo.w); piega(transformed, p, vec2(2.1,3.3), vec2(.8,.6), .7, -.62*uMo.w - .22*uMo.z); { vec3 q = transformed; float a0 = aRot; float a = -.42*uMo.w*(1.-g) - .05*uMo.z*(1.-g), s = sin(a), k = cos(a); vec2 v = q.xy-vec2(0.,2.5); transformed.xy = vec2(0.,2.5)+vec2(v.x*k-v.y*s, v.x*s+v.y*k); aRot = a0 + a; }`,
  sauro: quadr('smoothstep(2.35,1.75,p.y)*smoothstep(.15,.45,abs(p.z))*smoothstep(-4.,-3.3,p.x)*(1.-smoothstep(2.8,3.3,p.x))', '2.35', '.62', '.34', '.14', '-.30', '.27', '0.') + corpo('.035', '.08') + `transformed.z += uMp.y*1.5*pow(smoothstep(2.6,6.6,p.x),2.);` + curva('.35') + `{ float m = uMo.w*(1.-.10*max(0.,sin(t*.5))); piega(transformed, p, vec2(5.2,9.0), vec2(.6,.8), .7, .30*m); piega(transformed, p, vec2(4.4,7.8), vec2(.5,.86), 1.1, -.42*m); piega(transformed, p, vec2(3.5,6.3), vec2(.5,.86), 1.1, -.74*m); piega(transformed, p, vec2(2.4,4.7), vec2(.6,.8), 1.0, -.84*m); }`,
  tric: quadr('smoothstep(1.25,.75,p.y)*smoothstep(.18,.38,abs(p.z))*smoothstep(-2.3,-1.9,p.x)*(1.-smoothstep(1.75,2.0,p.x))', '1.2', '.40', '.20', '.10', '-.16', '.17', '0.') + corpo('.03', '.05') + `transformed.z += uMp.y*.42*pow(smoothstep(1.2,3.6,p.x),2.);` + curva('.6') + `piega(transformed, p, vec2(1.55,1.55), vec2(.85,.55), .5, -(.30 + .06*sin(t*2.6))*uMo.w + .06*sin(uMo.x*12.566)*uMo.z*uMo.y);`,
  mammut: quadr('smoothstep(1.55,1.0,p.y)*smoothstep(.10,.30,abs(p.z))*smoothstep(-2.3,-2.05,p.x)*(1.-smoothstep(1.9,2.2,p.x))', '1.5', '.46', '.24', '.10', '-.15', '.15', '0.') + corpo('.03', '.06') + `transformed.z += uMp.y*.5*pow(smoothstep(1.3,3.9,p.x),2.);` + curva('.6') + `{ float tr = smoothstep(2.62,2.85,p.x)*smoothstep(2.6,2.2,p.y)*(1.-smoothstep(.22,.27,abs(p.z))), c = uMo.w*smoothstep(-.1,.75,sin(t*.75)), gi = uMo.w - c; vec3 q = transformed; float a0 = aRot; piega(q, p, vec2(3.12,1.0), vec2(.2,-1.), .35, 1.35*c - .5*gi); piega(q, p, vec2(3.05,1.65), vec2(.1,-1.), .5, 1.05*c + .35*gi); transformed = mix(transformed, q, tr); aRot = a0; } piega(transformed, p, vec2(1.75,2.7), vec2(1.,.15), .6, -.16*uMo.w);`,
  raptor: bip('smoothstep(.58,.44,p.y)*(1.-smoothstep(.18,.24,p.x)*smoothstep(.28,.36,p.y))*step(-.35,p.x)', '.56', '.19', '.12', '.07', '.11') + corpo('.012', '.018') + `transformed.z += uMp.y*.16*pow(smoothstep(.2,.8,p.x),2.); { float c = smoothstep(.2,1.3,-p.x); transformed.z += (sin(uMo.x*6.283 - p.x*2.2)*.09*uMo.y + sin(t*1.1)*.05)*c*c; }` + curva('.8') + `piega(transformed, p, vec2(.50,.86), vec2(.7,.7), .10, .45*uMo.w); piega(transformed, p, vec2(.30,.66), vec2(.8,.6), .12, -(.85 + .10*sin(t*5.))*uMo.w - .30*uMo.z); { float a = -.62*uMo.w*(1.-g), s = sin(a), k = cos(a); vec2 v = transformed.xy-vec2(0.,.56); transformed.xy = vec2(0.,.56)+vec2(v.x*k-v.y*s, v.x*s+v.y*k); aRot += a; }`
};
