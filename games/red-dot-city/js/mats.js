// Real surface materials: colour map + one packed map (normal XY in red/green, roughness in blue).
import * as THREE from 'three';
import { G } from './util.js';
const base = new URL('../assets/tex/', import.meta.url).href, L = new THREE.TextureLoader(), C = {}, all = new Set(); let jobs = [];
export function tx(n, srgb = true, clamp) {
  const k = n + srgb; if (C[k]) return C[k]; let ok; jobs.push(new Promise(r => ok = r)); const t = C[k] = L.load(base + n, ok, undefined, ok); t.keep = true; t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const texReady = async () => { while (jobs.length) { const j = jobs; jobs = []; await Promise.all(j); } };
const NM = THREE.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\( normalMap, vNormalMapUv \)\.xyz \* 2\.0 - 1\.0;/, 'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0; mapN.z = sqrt( max( .04, 1. - dot( mapN.xy, mapN.xy ) ) );');
if (!NM.includes('max( .04')) console.warn('normal chunk changed');
const NOISE = 'float vh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y);}\n';
// o.macro: large soft colour changes so tiles never repeat. o.wall: dirt near the street and streaks. o.glass: shiny areas reflect like glass
export function patch(m, o = {}) {
  m.userData.o = o; m.onBeforeCompile = s => {
    const w = o.macro || o.wall; if (w) { s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;'); }
    let f = s.fragmentShader; if (w) f = 'varying vec3 vWp;\n' + NOISE + f;
    if (o.mix) f = f.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 mA=texture2D(map,vMapUv),mB=texture2D(map,mat2(.8,-.6,.6,.8)*vMapUv*.77+.31);diffuseColor*=mix(mA,mB,smoothstep(.42,.58,vn(vWp.xz*.13)));\n#endif\n//MACRO');
    if (o.macro) f = f.replace(o.mix ? '//MACRO' : '#include <map_fragment>', `${o.mix ? '' : '#include <map_fragment>'}\nfloat mc=vn(vWp.xz*.045)*.55+vn(vWp.xz*.19+7.)*.3+vn(vWp.xz*.9)*.15;diffuseColor.rgb*=mix(1.-${(+o.macro).toFixed(3)},1.+${(+o.macro).toFixed(3)},mc);`);
    if (o.wall) f = f.replace('#include <map_fragment>', '#include <map_fragment>\nfloat wd=vn(vec2(vWp.x+vWp.z,vWp.y*.12)*.8)*.5+vn((vWp.xz+vWp.yy)*.11)*.5;diffuseColor.rgb*=mix(.86,1.07,wd)*mix(.72,1.,smoothstep(0.,3.4,vWp.y+wd*1.4));');
    f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;\n#ifdef USE_NORMALMAP\nroughnessFactor *= ${o.spec ? 'mix( 1.12, .52, texture2D( normalMap, vNormalMapUv ).b )' : 'texture2D( normalMap, vNormalMapUv ).b'};\n#endif\nroughnessFactor=clamp(roughnessFactor,.04,1.);`);
    if (o.glass) f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = smoothstep( .24, .09, roughnessFactor ) * .62;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+vec3(.13,.17,.2),metalnessFactor);');
    f = f.replace('#include <normal_fragment_maps>', o.glass ? NM.replace('mapN.z =', 'mapN.xy *= smoothstep( .10, .30, roughnessFactor ); mapN.z =') : NM);
    if (o.skin) f = f.replace('#include <opaque_fragment>', 'float sk=smoothstep(.06,.2,diffuseColor.r-diffuseColor.b)*step(diffuseColor.g,diffuseColor.r)*step(diffuseColor.b,diffuseColor.g+.02);float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*vec3(.12,.06,.045)*sk*(.15+fr);\n#include <opaque_fragment>');
    s.fragmentShader = f;
  }; m.customProgramCacheKey = () => JSON.stringify(o); all.add(m); m.addEventListener('dispose', () => all.delete(m)); m.userData.nm = m.normalMap; if (!G.nm) { m.normalMap = null; } return m;
}
export function surf(map, nm, p = {}, o = {}) { return patch(new THREE.MeshStandardMaterial({ map: map && tx(map + '.webp'), normalMap: nm && tx(nm + '.webp', false), vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(1, 1), ...p }), o); }
G.nm = true; export function useNormals(on) { G.nm = on; for (const m of all) { m.normalMap = on ? m.userData.nm : null; m.needsUpdate = true; } }
