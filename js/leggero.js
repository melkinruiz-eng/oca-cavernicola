// Versioni leggere dei modelli: stessi vertici, molti meno triangoli. I numeri sono calcolati prima e stanno in mod/leggeri.json.
import * as THREE from 'three';
export const TEL = window.__tel ?? matchMedia('(hover:none)').matches; // telefono o tablet: tutto il gioco si alleggerisce
let D = null; const fatti = new WeakMap(), chiave = g => g.index && g.attributes.position ? g.attributes.position.count + '_' + g.index.count : '';
export const carica = async () => { try { D = await fetch('mod/leggeri.json').then(r => r.json()); } catch (e) { D = {}; } };
const indice = (g, k) => { const d = D && D[chiave(g)]; if (!d) return null; const b = Uint8Array.from(atob(d[k]), c => c.charCodeAt(0)).buffer; return new THREE.BufferAttribute(d[0] === 2 ? new Uint16Array(b) : new Uint32Array(b), 1); };
// la stessa forma vista da lontano: una seconda geometria che usa gli stessi vertici
export const lontana = g => { if (fatti.has(g)) return fatti.get(g).l; const v = indice(g, 1), l = indice(g, 2); let q = null; if (l) { q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(l); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; } fatti.set(g, { v, l: q }); return q; };
// alleggerisce la geometria sul posto: va fatto prima che venga disegnata
export const snellisci = g => { lontana(g); const f = fatti.get(g); if (f && f.v && !f.fatto) { f.fatto = 1; g.setIndex(f.v); } return g; };

// Luce semplice per i telefoni: sole con la sua ombra, cielo e un filo di lucido. Si vede quasi uguale e costa molto meno al telefono.
if (TEL) { const C = THREE.ShaderChunk, SE = '#if NUM_DIR_LIGHTS == 1 && NUM_HEMI_LIGHTS == 0 && defined( STANDARD )\n#define LUCE_SEMPLICE\n#endif\n';
  C.lights_fragment_begin = SE + `#ifdef LUCE_SEMPLICE
  vec3 luL = directionalLights[ 0 ].direction, luC = directionalLights[ 0 ].color * max( dot( normal, luL ), 0. );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
  if ( receiveShadow ) { vec3 luQ = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w; luQ.z += directionalLightShadows[ 0 ].shadowBias; if ( luQ.x > 0. && luQ.x < 1. && luQ.y > 0. && luQ.y < 1. && luQ.z <= 1. ) luC *= texture( directionalShadowMap[ 0 ], luQ ); }
  #endif
  reflectedLight.directDiffuse += luC * material.diffuseContribution * RECIPROCAL_PI;
  vec3 luV = normalize( vViewPosition );
  if ( material.roughness < .75 ) { float luA = material.roughness * material.roughness, luN = 2. / max( luA * luA, 1e-3 ) - 1.; reflectedLight.directSpecular += luC * material.specularColorBlended * min( 24., ( luN + 2. ) * .04 ) * pow( max( dot( normal, normalize( luL + luV ) ), 0. ), luN ); }
  #ifdef USE_ENVMAP
  { vec3 luI = getIBLIrradiance( normal ); reflectedLight.indirectDiffuse += luI * material.diffuseContribution * RECIPROCAL_PI;
    float luF = pow( 1. - max( dot( normal, luV ), 0. ), 5. ) * max( 0., .5 - material.roughness ); vec3 luS = material.specularColorBlended + luF;
    reflectedLight.indirectSpecular += luS * ( material.roughness < .4 ? getIBLRadiance( luV, normal, material.roughness ) : luI * RECIPROCAL_PI ); }
  #endif
#else
` + C.lights_fragment_begin + '\n#endif'; for (const k of ['lights_fragment_maps', 'lights_fragment_end']) C[k] = '#ifndef LUCE_SEMPLICE\n' + C[k] + '\n#endif'; }
