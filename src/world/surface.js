// How surfaces catch light: bump and shine maps, rounded edges, soft shadows, and a 360 degree picture of the campus for reflections.
import * as THREE from 'three';
import { U, tex, quality } from './shared.js';

// Adds a step to a material's shader without losing the steps it already has.
export function also(m, key, fn) {
  const prev = m.onBeforeCompile, k = `${m.customProgramCacheKey()}|${key}`;
  m.onBeforeCompile = function (s, r) { prev.call(this, s, r); fn(s); }; m.customProgramCacheKey = () => k; return m;
}
const swap = (s, a, b) => { s.fragmentShader = s.fragmentShader.replace(`#include <${a}>`, `#include <${a}>\n${b}`); };

// Bumps, shine and joint shade for one of the painted surfaces. rep: how often the picture repeats, when the material's own map repeats.
export function surface(m, name, { rep = 0, bump = 1, gap = 1 } = {}) {
  if (quality.level === 'low') return m;
  const t = (n) => { const q = tex(n, { srgb: false }); if (rep) q.repeat.set(rep, rep); return q; };
  if (!m.normalMap) { m.normalMap = t(`${name}_n`); m.normalScale.set(bump, bump); } m.roughnessMap = t(`${name}_r`); m.roughness = 1;
  return also(m, `surf${gap}`, (s) => { swap(s, 'roughnessmap_fragment', `float cav=mix(1.,texelRoughness.r,${gap.toFixed(2)}*smoothstep(34.,9.,length(vViewPosition)));`); swap(s, 'aomap_fragment', 'reflectedLight.indirectDiffuse*=cav; reflectedLight.indirectSpecular*=cav*cav; reflectedLight.directDiffuse*=mix(1.,cav,.5);'); });
}

// Rounded edges. Every box face knows how far each point is from its edges; near an edge the surface turns towards its neighbour,
// so corners catch a thin line of light. The shape itself does not change, so it costs no extra triangles.
export function bevel(m, w = 0.026) {
  if (quality.level === 'low') return m;
  return also(m, `bev${w}`, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 bev; varying vec4 vBev;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBev=bev/256.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vBev;');
    swap(s, 'normal_fragment_maps', `{ vec3 p1=-dFdx(vViewPosition), p2=-dFdy(vViewPosition); vec2 d1=dFdx(vBev.xy), d2=dFdy(vBev.xy), fw=max(abs(d1)+abs(d2),vec2(1e-5)); float dt=d1.x*d2.y-d2.x*d1.y;
      if(vBev.z>.004&&abs(dt)>1e-14){ vec3 T=(p1*d2.y-p2*d1.y)*sign(dt), B=(p2*d1.x-p1*d2.x)*sign(dt); float bw=min(${w.toFixed(3)},min(vBev.z,vBev.w)*.4); vec2 q=max(vBev.zw-abs(vBev.xy),0.), k=(1.-smoothstep(vec2(0.),max(vec2(bw),fw*1.2),q))*sign(vBev.xy)*clamp(bw*1.6/fw,0.,1.);
        normal=normalize(normal+normalize(T+1e-12)*k.x*.95+normalize(B+1e-12)*k.y*.95); } }`);
  });
}

// Shiny things: mirror the campus around the rider, not only the sky.
export function shiny(m) { if (quality.level === 'low') return m; m.defines = { ...m.defines, PROBE: 1 }; return also(m, 'probe', (s) => { s.uniforms.probeMap = U.probe; s.uniforms.uProbe = U.probeK; }); }

// Edits to three.js's own shaders, made once before anything is compiled. If a new version of the library words them differently, each edit is skipped and the plain version stays.
export function patchShaders() {
  const C = THREE.ShaderChunk, lvl = quality.level; if (lvl === 'low') return;
  { const k = 'envmap_physical_pars_fragment', a = 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', h = 'vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {';
    if (C[k].includes(a) && C[k].includes(h)) C[k] = C[k].replace(h, `#ifdef PROBE\n uniform samplerCube probeMap; uniform float uProbe;\n #endif\n ${h}`).replace(a, `${a}\n #ifdef PROBE\n envMapColor.rgb = mix( envMapColor.rgb, textureLod( probeMap, reflectVec, roughnessToMip( roughness ) ).rgb, uProbe * smoothstep( .66, .3, roughness ) );\n #endif`); }
  // Shadows: sharp where the thing that casts them touches the ground, softer the further away it is, as with the real sun.
  { const k = 'shadowmap_pars_fragment', c = C[k], a = c.indexOf('vec2 radius = shadowRadius * texelSize;'), b = c.indexOf(') * 0.2;', a); if (a < 0 || b < 0) return;
    const hi = lvl === 'high', near = hi ? 4 : 3, n = hi ? 18 : 9; // metres are turned into depth with the light's 610 m range
    C[k] = `${c.slice(0, a)}
      float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        const float away = 1.0 / 610.0;
      #else
        const float away = -1.0 / 610.0;
      #endif
      float o1 = 0.0, o2 = 0.0; for ( int i = 0; i < ${near}; i ++ ) { vec2 q = shadowCoord.xy + vogelDiskSample( i, ${near}, phi ) * texelSize * shadowRadius * 2.2; o1 += 1.0 - texture( shadowMap, vec3( q, shadowCoord.z + away * 1.3 ) ); o2 += 1.0 - texture( shadowMap, vec3( q, shadowCoord.z + away * 7.0 ) ); }
      vec2 radius = texelSize * shadowRadius * ( 0.42 + 0.7 * o1 / ${near}.0 + 0.9 * o2 / ${near}.0 );
      shadow = 0.0; for ( int i = 0; i < ${n}; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, ${n}, phi ) * radius, shadowCoord.z ) ); shadow /= ${n}.0;${c.slice(b + 8)}`; }
}

// The 360 degree picture itself: six small views from where the rider is, one drawn every few frames, then blurred for duller surfaces.
export class Probe {
  constructor(r, scene, sky) {
    this.r = r; this.scene = scene; this.sky = sky; const n = quality.level === 'high' ? 256 : 128; this.rt = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cube = new THREE.CubeCamera(0.9, 420, this.rt); this.cube.coordinateSystem = r.coordinateSystem; this.cube.updateCoordinateSystem(); scene.add(this.cube);
    this.face = -1; this.at = new THREE.Vector3(1e9, 0, 0); this.age = 0; this.out = null; this.skip = []; this.hide = []; this.E = 0;
  }
  // p: where the rider is. Redrawn after a few metres, or when the light has changed.
  step(p, dt) {
    this.age += dt; if (this.face < 0) { const far = p.distanceTo(this.at), E = this.sky.E; if (far < 7 && Math.abs(E - this.E) < 0.05 * this.E && this.age < 45) return; this.E = E; this.at.copy(p); this.age = 0; this.face = 0; this.cube.position.set(p.x, p.y + 1.35, p.z); this.cube.updateMatrixWorld(true); this.n = 0; }
    if (this.n++ % 2 && this.out) return; this.draw(this.face); if (++this.face > 5) { this.face = -1; this.bake(); }
  }
  now(p) { this.at.copy(p); this.cube.position.set(p.x, p.y + 1.35, p.z); this.cube.updateMatrixWorld(true); this.E = this.sky.E; for (let i = 0; i < 6; i++) this.draw(i); this.face = -1; this.age = 0; this.bake(); }
  draw(i) {
    const r = this.r, au = r.shadowMap.autoUpdate, pr = this.sky.mat.uniforms.probe, k = U.probeK.value, hid = this.hide.filter((o) => o && o.visible); hid.forEach((o) => { o.visible = false; }); r.shadowMap.autoUpdate = false; pr.value = 1; U.probeK.value = 0; const dp = this.sky.dome.position, x = dp.x, y = dp.y, z = dp.z; dp.copy(this.cube.position); this.sky.dome.updateMatrixWorld();
    r.setRenderTarget(this.rt, i); r.render(this.scene, this.cube.children[i]); r.setRenderTarget(null); dp.set(x, y, z); this.sky.dome.updateMatrixWorld(); pr.value = 0; U.probeK.value = k; r.shadowMap.autoUpdate = au; hid.forEach((o) => { o.visible = true; });
  }
  bake() { const o = this.out; this.out = this.sky.pmrem.fromCubemap(this.rt.texture, o || null); U.probe.value = this.out.texture; U.probeK.value = 1; }
}
