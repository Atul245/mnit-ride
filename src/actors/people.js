// Skinned people. Meshes and motion capture come from Microsoft Rocketbox (MIT); every pose is a small table of bone
// matrices in a texture, so a whole crowd can be drawn as instances and the rider can be posed by hand.
import * as THREE from 'three';
import { tex, quality } from '../world/shared.js';
import { Rig, MOVES } from './rig.js';

export const un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const Q = THREE.Quaternion, V = THREE.Vector3;

const HEAD = `uniform highp sampler2D bones; attribute vec4 skI,skW; attribute vec4 iA,iB; attribute vec3 iT; varying vec3 vTint; vec4 R0,R1,R2;
  void rows(float row,float n,float f,float w){ f=mod(f,n); float a=floor(f), b=mod(a+1.,n), t=f-a; int y0=int(row+a+.5), y1=int(row+b+.5);
    for(int i=0;i<4;i++){ float s=skW[i]*w; if(s<.004) continue; int x=int(skI[i]+.5)*3; R0+=s*mix(texelFetch(bones,ivec2(x,y0),0),texelFetch(bones,ivec2(x,y1),0),t); R1+=s*mix(texelFetch(bones,ivec2(x+1,y0),0),texelFetch(bones,ivec2(x+1,y1),0),t); R2+=s*mix(texelFetch(bones,ivec2(x+2,y0),0),texelFetch(bones,ivec2(x+2,y1),0),t); } }
  void skinRows(){ R0=R1=R2=vec4(0.); rows(iA.x,iA.y,iA.z,1.-iB.w); if(iB.w>.003) rows(iB.x,iB.y,iB.z,iB.w); vTint=iT; }`;
const POS = 'vec3 transformed=vec3(dot(R0,vec4(position,1.)),dot(R1,vec4(position,1.)),dot(R2,vec4(position,1.)));';

export function skinMaterial(map, bones, normalMap) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: normalMap || null, alphaTest: 0.4, roughness: 0.82, metalness: 0, envMapIntensity: 0.9 }), key = `skin3${normalMap ? 1 : 0}`; m.customProgramCacheKey = () => key; if (normalMap) m.normalScale.set(1.15, 1.15);
  m.onBeforeCompile = (s) => {
    s.uniforms.bones = { value: bones }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <beginnormal_vertex>', 'skinRows(); vec3 objectNormal=normalize(vec3(dot(R0.xyz,normal),dot(R1.xyz,normal),dot(R2.xyz,normal)));').replace('#include <begin_vertex>', POS);
    // the sheet's alpha says what a texel is: 255 dyed cloth, 214 fixed colour, 184 skin
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; float skinK;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=mix(vec3(1.),vTint,smoothstep(.9,.96,diffuseColor.a)); skinK=smoothstep(.055,.03,abs(diffuseColor.a-.7216));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.52,skinK);')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Skin(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial mt,inout ReflectedLight rl){
          RE_Direct_Physical(dl,gp,gn,gv,gc,mt,rl); float nl=dot(gn,dl.direction); rl.directDiffuse+=skinK*dl.color*mt.diffuseColor*vec3(.95,.30,.16)*smoothstep(-.5,.1,nl)*smoothstep(.7,.0,nl)*.10; }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.); reflectedLight.indirectDiffuse*=1.+fr*(1.-skinK)*.7; }`);
  };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.customProgramCacheKey = () => 'skinD'; d.onBeforeCompile = (s) => { s.uniforms.bones = { value: bones }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', `skinRows(); ${POS}`); };
  return { m, d };
}

// One picture per kind of person, shared by the crowd and by the named friends.
const sheets = new Map();
export function skinTex(id, normal, size) { const lo = quality.level === 'low', n = normal ? `p_${id}_n` : `p_${id}${lo ? '_s' : ''}`; if (normal && lo) return null; if (!sheets.has(n)) sheets.set(n, tex(n, { srgb: !normal, repeat: false, size })); return sheets.get(n); }
export { HEAD as SKIN_HEAD, POS as SKIN_POS };
export class People {
  constructor(data) {
    this.d = data; this.nb = data.bones.length; this.B = Object.fromEntries(data.bones.map((b, i) => [b, i])); this.par = data.parent; this.clip = {};
    for (const [k, c] of Object.entries(data.clips)) { const q = un(c.q, Int16Array), h = un(c.h, Int16Array); this.clip[k] = { ...c, q, h }; }
    this.av = {};
  }
  rest(id) { const p = this.d.people[id]; return { pos: p.pos.map((v) => new V(...v)), quat: p.quat.map((v) => new Q(...v)) }; }
  geometry(l, count) { // count 0 means one plain mesh whose per-instance values are constants
    const g = count ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(), at = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm)), p = un(l.p, Int16Array), f = new Float32Array(p.length); for (let i = 0; i < f.length; i++) f[i] = p[i] / 10000;
    at('position', f, 3); at('normal', un(l.nr, Int8Array), 3, true); at('uv', un(l.uv, Uint16Array), 2, true); at('skI', Float32Array.from(un(l.j, Uint8Array)), 4); at('skW', un(l.w, Uint8Array), 4, true); g.setIndex(new THREE.BufferAttribute(un(l.i, Uint16Array), 1)); return g;
  }
  // Rotation of every bone relative to its rest pose, for one stored frame.
  delta(rest, c, f, out) { const n = this.nb, k = f * n * 4; for (let b = 0; b < n; b++) { const i = k + b * 4; (out[b] ||= new Q()).set(c.q[i], c.q[i + 1], c.q[i + 2], c.q[i + 3]).normalize().multiply(inv.copy(rest.quat[b]).invert()); } return out; }
  // Bone matrices as three rows of four, written at offset o. Bones hang from their parents, so any rotation keeps limbs attached.
  write(rest, D, hip, a, o, hide) {
    const n = this.nb, P = (this.tmp ||= rest.pos.map(() => new V())); for (let b = 0; b < n; b++) { const q = this.par[b]; if (q < 0) P[b].copy(hip); else P[b].copy(rest.pos[b]).sub(rest.pos[q]).applyQuaternion(D[q]).add(P[q]); const { x, y, z, w } = D[b], r = rest.pos[b], s = hide && hide[b] ? 0 : 1, e = [s * (1 - 2 * (y * y + z * z)), s * 2 * (x * y - z * w), s * 2 * (x * z + y * w), s * 2 * (x * y + z * w), s * (1 - 2 * (x * x + z * z)), s * 2 * (y * z - x * w), s * 2 * (x * z - y * w), s * 2 * (y * z + x * w), s * (1 - 2 * (x * x + y * y))];
      for (let i = 0; i < 3; i++) { const k = o + (b * 3 + i) * 4; a[k] = e[i * 3]; a[k + 1] = e[i * 3 + 1]; a[k + 2] = e[i * 3 + 2]; a[k + 3] = P[b].getComponent(i) - (e[i * 3] * r.x + e[i * 3 + 1] * r.y + e[i * 3 + 2] * r.z); } } return P;
  }
  // One kind of person for the crowd: shared texture of all their moves, a near and a far mesh.
  crowd(id, clips, cap, moves = []) {
    const rest = this.rest(id), W = this.nb * 3, rows = clips.reduce((s, c) => s + this.clip[c].n, 0) + moves.reduce((s, c) => s + MOVES[c].n, 0), a = new Float32Array(W * rows * 4), at = {}, D = [], hip = new V(), ratio = rest.pos[0].y, hand = clips.includes('phone') || moves.includes('text') ? new Rig(this, id) : null; let y = 0;
    for (const c of clips) { const K = this.clip[c], h0 = c.endsWith('f') ? 0.92 : 0.897; at[c] = { row: y, n: K.n, fps: K.fps, travel: K.travel * (ratio / h0) }; for (let f = 0; f < K.n; f++) { this.delta(rest, K, f, D); hip.set((K.h[f * 3] / 1e4) * 1, (K.h[f * 3 + 1] / 1e4) * (ratio / h0), K.h[f * 3 + 2] / 1e4); this.write(rest, D, hip, a, (y + f) * W * 4); if (c === 'phone') { D.forEach((q, i) => hand.D[i].copy(q)); hand.hip.copy(hip); (at[c].tel ||= []).push(hand.phoneAt(true)); } } y += K.n; }
    if (moves.length) { const R = new Rig(this, id); for (const c of moves) { const K = MOVES[c]; at[c] = { row: y, n: K.n, fps: K.fps, travel: 0, prop: [] }; for (let f = 0; f < K.n; f++) { R.move(c, K.loop ? f / K.n : f / (K.n - 1)); this.write(rest, R.D, R.hip, a, (y + f) * W * 4); at[c].prop.push(R.prop.clone()); if (c === 'text') (at[c].tel ||= []).push(R.phoneAt(false)); } y += K.n; } }
    const t = new THREE.DataTexture(a, W, rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const mat = skinMaterial(skinTex(id, false, 4096), t, skinTex(id, true, quality.level === 'high' ? 4096 : 1536)), p = this.d.people[id];
    const lods = p.lod.map((l) => { const g = this.geometry(l, cap), o = new THREE.InstancedMesh(g, mat.m, cap), A = new Float32Array(cap * 4), B = new Float32Array(cap * 4), T = new Float32Array(cap * 3).fill(1); for (const [k, v, s] of [['iA', A, 4], ['iB', B, 4], ['iT', T, 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(v, s).setUsage(THREE.DynamicDrawUsage)); o.customDepthMaterial = mat.d; o.frustumCulled = false; o.receiveShadow = true; o.count = 0; return { o, A, B, T }; });
    if (lods[0]) lods[0].o.castShadow = true; return (this.av[id] = { id, at, lods, cap });
  }
}
const inv = new Q();
export const begin = (av) => av.lods.forEach((l) => { l.o.count = 0; });
export function put(av, lod, m, a, b, tint) { // a, b: [clip, frame], [clip, frame, weight]
  const l = av.lods[Math.min(lod, av.lods.length - 1)], i = l.o.count; if (i >= av.cap) return; l.o.count++; l.o.setMatrixAt(i, m); const c = av.at[a[0]]; l.A.set([c.row, c.n, a[1], 1], i * 4); if (b) { const d = av.at[b[0]]; l.B.set([d.row, d.n, b[1], b[2]], i * 4); } else l.B[i * 4 + 3] = 0; if (tint) l.T.set(tint, i * 3);
}
export const flush = (av) => av.lods.forEach((l) => { l.o.visible = l.o.count > 0; if (!l.o.count) return; l.o.instanceMatrix.needsUpdate = true; for (const k of ['iA', 'iB', 'iT']) l.o.geometry.attributes[k].needsUpdate = true; });
