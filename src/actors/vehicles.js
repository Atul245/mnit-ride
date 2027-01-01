// Cars, auto-rickshaw and bus, shaped in code. Original designs in the style of ordinary cars seen in India; no maker's badge or shape is copied.
// Everything faces -z. One material draws every part: `kind` says what a part is made of, `whl` lets the wheels turn.
import * as THREE from 'three';
import { U, M, hex, quality, clamp, lerp } from '../world/shared.js';
import { shiny } from '../world/surface.js';

export const PAINT = 0, GLASS = 1, BLACK = 2, METAL = 3, HEAD = 4, TAIL = 5, BLINK = 6, FIXED = 7, MATT = 8;
const W1 = [1, 1, 1], C = { glass: hex(0x0c1216), black: hex(0x141517), rubber: hex(0x1a1b1c), dark: hex(0x26282b), chrome: hex(0xd3d7da), rim: hex(0xb4b9be), rim2: hex(0x6f7479), lens: hex(0x8f9ba3), tail: hex(0x8a0f0d), amber: hex(0xd8791a), plate: hex(0xf3f1e6), white: hex(0xf1efe8) };

// A growing mesh with a material kind on every vertex.
export class Shell {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.w = []; this.i = []; this.W = [0, 0, 0, 0]; }
  get count() { return this.p.length / 3; }
  v(p, n, c, k) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.k.push(k); this.w.push(...this.W); return this.count - 1; }
  add(g, m, c = W1, k = PAINT) {
    const a = g.attributes, b = this.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0; for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m); const p = [v.x, v.y, v.z]; v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); this.v(p, [v.x, v.y, v.z], c, k); }
    const I = g.index ? Array.from(g.index.array) : Array.from({ length: a.position.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) if (flip) this.i.push(b + I[i], b + I[i + 2], b + I[i + 1]); else this.i.push(b + I[i], b + I[i + 1], b + I[i + 2]);
  }
  box(x, y, z, w, h, d, c, k, rx = 0, ry = 0, rz = 0) { this.add(new THREE.BoxGeometry(w, h, d), M(x, y, z, rx, ry, rz), c, k); }
  ball(x, y, z, a, b, c, col, k, s = 14) { this.add(new THREE.SphereGeometry(1, s, Math.max(5, Math.round(s * 0.6))), M(x, y, z, 0, 0, 0, a, b, c), col, k); }
  // A box with rounded corners in its x-y outline; faces -z or +z.
  plate(x, y, z, w, h, d, r, c, k, rx = 0) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); this.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -d / 2), M(x, y, z, rx), c, k); }
  // A smooth sheet through a grid of points. look(i, j) gives [kind, colour] of a cell, or null to leave a hole. cr: columns with a sharp edge.
  grid(P, look, { flip = false, cr = [] } = {}) {
    const R = P.length, Q = P[0].length, N = []; const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for (let i = 0; i < R - 1; i++) { N.push([]); for (let j = 0; j < Q - 1; j++) { const n = cross(sub(P[i + 1][j + 1], P[i][j]), sub(P[i][j + 1], P[i + 1][j])); N[i].push(flip ? n.map((q) => -q) : n); } }
    const seen = new Map(), at = (i, j, ci, cj, c, k) => { const side = cr.includes(j) ? (cj >= j ? 1 : 0) : 2, key = `${i},${j},${side},${k},${c}`; if (seen.has(key)) return seen.get(key); const n = [0, 0, 0]; for (const a of [i - 1, i]) for (const b of [j - 1, j]) { if (a < 0 || b < 0 || a > R - 2 || b > Q - 2 || (side !== 2 && (b >= j ? 1 : 0) !== side)) continue; for (let q = 0; q < 3; q++) n[q] += N[a][b][q]; } const l = Math.hypot(...n) || 1, id = this.v(P[i][j], n.map((q) => q / l), c, k); seen.set(key, id); return id; };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < Q - 1; j++) { const L = look(i, j); if (!L) continue; const [k, c] = L, a = at(i, j, i, j, c, k), b = at(i, j + 1, i, j, c, k), d = at(i + 1, j, i, j, c, k), e = at(i + 1, j + 1, i, j, c, k); if (flip) this.i.push(a, b, e, a, e, d); else this.i.push(a, e, b, a, d, e); }
  }
  wheel(x, y, z, r, w, front, lo, alloy = C.rim) {
    this.W = [x, y, z, front ? 1 : 2]; const s = Math.sign(x), seg = lo ? 12 : 26, h = w / 2, turn = M(x, y, z, 0, 0, -Math.PI / 2 * s); // axis along x, outer face away from the car
    const L = (p) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg);
    this.add(L([[r * 0.62, h * 0.72], [r * 0.7, h * 0.94], [r * 0.86, h], [r * 0.95, h * 0.86], [r, h * 0.55], [r, -h * 0.55], [r * 0.95, -h * 0.86], [r * 0.7, -h]].reverse()), turn, C.rubber, MATT);
    if (lo) { this.add(new THREE.CircleGeometry(r * 0.64, 12).rotateX(-Math.PI / 2).translate(0, h * 0.7, 0), turn, C.rim2, METAL); this.W = [0, 0, 0, 0]; return; }
    this.add(L([[r * 0.585, h * 0.2], [r * 0.6, h * 0.62], [r * 0.655, h * 0.8]].reverse()), turn, alloy, METAL); this.add(new THREE.CircleGeometry(r * 0.6, seg).rotateX(-Math.PI / 2).translate(0, h * 0.12, 0), turn, C.black, MATT);
    for (let i = 0; i < 5; i++) for (const o of [-0.13, 0.13]) { const a = (i / 5) * 6.2832 + o; this.add(new THREE.BoxGeometry(r * 0.5, h * 0.2, r * 0.085).translate(r * 0.33, h * 0.55, 0), turn.clone().multiply(M(0, 0, 0, 0, a, 0)), alloy, METAL); } this.add(new THREE.CylinderGeometry(r * 0.15, r * 0.17, h * 0.28, 12).translate(0, h * 0.58, 0), turn, alloy, METAL); this.W = [0, 0, 0, 0];
  }
  build() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('kind', this.k, 1); f('whl', this.w, 4); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// ---------- the look ----------
const ROUGH = 'float[9](.34,.05,.55,.28,.12,.18,.2,.36,.9)', METL = 'float[9](.0,.0,.0,.92,.1,.0,.0,.0,.0)';
export function vehicleMaterial(moving = false) {
  const lo = quality.level === 'low', m = lo ? new THREE.MeshStandardMaterial({ vertexColors: true }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.06 }); m.envMapIntensity = 1.15; if (moving) m.defines = { ...m.defines, MOVING: 1 }; m.customProgramCacheKey = () => `veh${moving ? 1 : 0}${lo ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float kind; attribute vec4 whl; varying float vKind; varying vec3 vLamp;
      #ifdef MOVING
      attribute vec3 iW;
      vec3 roll(vec3 p,vec3 c){ p-=c; float a=iW.x,k=cos(a),q=sin(a); p=vec3(p.x,p.y*k-p.z*q,p.y*q+p.z*k); if(whl.w<1.5){ k=cos(iW.y); q=sin(iW.y); p=vec3(p.x*k+p.z*q,p.y,-p.x*q+p.z*k); } return p+c; }
      #endif`)
      .replace('#include <color_vertex>', `vColor=vec4(color,1.); vKind=kind; vLamp=vec3(0.);
      #ifdef USE_INSTANCING_COLOR
      if(kind<.5) vColor.rgb*=instanceColor.rgb;
      #endif
      #ifdef MOVING
      vLamp=vec3(1.,mod(iW.z,2.),floor(iW.z*.5));
      #endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      #ifdef MOVING
      if(whl.w>.5) objectNormal=roll(objectNormal,vec3(0.));
      #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef MOVING
      if(whl.w>.5) transformed=roll(transformed,whl.xyz);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind; varying vec3 vLamp; uniform float uNight; int kd;')
      .replace('#include <roughnessmap_fragment>', `kd=int(vKind+.5); float roughnessFactor=${ROUGH}[kd];`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=${METL}[kd];`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(kd==4) totalEmissiveRadiance+=vec3(1.,.95,.84)*(vLamp.x*uNight*7.+.06); else if(kd==5) totalEmissiveRadiance+=vec3(1.,.05,.03)*(vLamp.x*uNight*.9+vLamp.y*(1.6+uNight)); else if(kd==6) totalEmissiveRadiance+=vec3(1.,.42,.05)*vLamp.z*2.6;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if(kd==1) material.specularColorBlended=vec3(.13,.145,.155); // tinted glass mirrors more than bare plastic
        #ifdef USE_CLEARCOAT
        material.clearcoat*=(kd==0||kd==7||kd==4||kd==5)?1.:0.;
        #endif`);
  };
  return shiny(m);
}
// Moving vehicles carry [wheel angle, steering, brake + 2 x indicator] for each instance.
export function fleet(geo, mat, n) { const o = new THREE.InstancedMesh(geo.clone(), mat, n); o.geometry.setAttribute('iW', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; return o; }

// ---------- body ----------
const TYPES = {
  hatch: { L: 3.82, W: 1.68, H: 1.5, y0: 0.2, belt: 0.93, nose: 0.69, cowl: 0.92, zc: -0.86, r0: -0.14, r1: 1.3, zb: 1.84, deck: 0.93, tail: 0.9, zf: -1.2, zr: 1.21, R: 0.305, B: 0.42, D: 1.16 },
  sedan: { L: 4.38, W: 1.72, H: 1.47, y0: 0.19, belt: 0.92, nose: 0.67, cowl: 0.91, zc: -0.94, r0: -0.16, r1: 0.92, zb: 1.6, deck: 0.98, tail: 0.92, zf: -1.36, zr: 1.27, R: 0.315, B: 0.38, D: 1.04 },
  suv: { L: 4.2, W: 1.79, H: 1.66, y0: 0.29, belt: 1.06, nose: 0.88, cowl: 1.04, zc: -0.92, r0: -0.3, r1: 1.62, zb: 2.04, deck: 1.06, tail: 1.03, zf: -1.3, zr: 1.3, R: 0.36, B: 0.44, D: 1.3, rails: 1 },
};
const ease = (t) => t * t * (3 - 2 * t);
export function car(type = 'hatch', lo = false) {
  const T = TYPES[type], S = new Shell(), hL = T.L / 2, hW = T.W / 2, Ra = T.R + 0.05, suv = type === 'suv';
  const wide = (z) => { const f = clamp((-z - hL + 0.75) / 0.75, 0, 1), b = clamp((z - hL + 0.6) / 0.6, 0, 1); return hW * (1 - 0.17 * f ** 2.4 - 0.12 * b ** 2.4 - 0.012 * Math.max(0, 1 - Math.abs(z) / 0.9)); };
  const top = (z) => { if (z < T.zc) { const t = clamp((z + hL) / (T.zc + hL), 0, 1); return lerp(T.nose, T.cowl, 1 - (1 - t) ** 2.1); } if (z > T.zb) return lerp(T.deck, T.tail, clamp((z - T.zb) / (hL - T.zb), 0, 1) ** 2); return lerp(T.cowl, T.deck, ease(clamp((z - T.zc) / (T.zb - T.zc), 0, 1))); };
  const ring = (z) => { const w = wide(z), h = top(z), e = Math.min(1, Math.min(z + hL, hL - z) / 0.35), y0 = T.y0 + (1 - e) * 0.05; let arch = 0; for (const q of [T.zf, T.zr]) if (Math.abs(z - q) < Ra - 1e-4) arch = T.R + Math.sqrt(Ra * Ra - (z - q) ** 2); const sh = h - (z < T.zc || z > T.zb ? 0.055 : 0.03), Y = (t, o) => Math.max(lerp(y0, sh, t), arch ? arch + o : 0); return [[w * 0.95, Math.max(y0, arch)], [w * 0.99, Y(0.12, 0.012)], [w, Y(0.4, 0.03)], [w * 1.004, Y(0.7, 0.05)], [w * 0.985, Math.max(sh - 0.02, arch + 0.07)], [w * 0.945, Math.max(sh + 0.018, arch + 0.085)], [w * 0.78, h + 0.004], [w * 0.4, h + 0.016], [0, h + 0.02]]; };
  // stations: close together round the wheel arches
  const Z = new Set([-hL, -hL + 0.05, -hL + 0.13, -hL + 0.26, T.zc, T.B, T.zb, hL - 0.3, hL - 0.13, hL - 0.05, hL, 0]); for (const q of [T.zf, T.zr]) { const n = lo ? 4 : 10; for (let i = 0; i <= n; i++) Z.add(q - Math.cos((i / n) * Math.PI) * (Ra - 2e-4)); Z.add(q - Ra - 0.004); Z.add(q + Ra + 0.004); } const zs = [...Z].filter((z) => z >= -hL && z <= hL).sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > 0.0015), R = zs.map(ring);
  const bow = (x, z) => { const e = Math.sign(z) || 1, f = clamp(1 - (hL - Math.abs(z)) / 0.8, 0, 1), u = clamp(Math.abs(x) / wide(z), 0, 1); return z + e * (e < 0 ? 0.13 : 0.075) * f * f * (1 - u ** 2.2); }; // nose and tail are rounded seen from above
  const low = suv ? [BLACK, C.dark] : [PAINT, W1];
  for (const s of [-1, 1]) S.grid(zs.map((z, i) => R[i].map(([x, y]) => [x * s, y, bow(x, z)])), (i, j) => { const m = (zs[i] + zs[i + 1]) / 2; if (j >= 6 && m > T.zc + 0.05 && m < T.zb - 0.05) return null; return j < 1 ? [BLACK, C.dark] : j < 2 ? low : [PAINT, W1]; }, { flip: s > 0, cr: [5] });
  // nose and tail: curved caps that close the ends
  const cap = (e, u, y) => { const K = ring(e * hL); let r = 0; while (r < 5 && K[r + 1][1] < y) r++; const t = clamp((y - K[r][1]) / (K[r + 1][1] - K[r][1]), 0, 1), x = lerp(K[r][0], K[r + 1][0], t), q = clamp((y - K[0][1]) / (K[6][1] - K[0][1]), 0, 1); return [x * u, y, bow(x * u, e * hL) + e * 0.055 * Math.sin(Math.min(1, q * 1.12) ** 0.8 * Math.PI) * (1 - u ** 8)]; };
  for (const e of [-1, 1]) { const K = ring(e * hL), rows = lo ? [0, 2, 4, 6] : [0, 1, 2, 3, 4, 5, 6], n = lo ? 6 : 16; S.grid(rows.map((r) => Array.from({ length: n + 1 }, (_, j) => cap(e, (j / n) * 2 - 1, K[r][1]))), (i) => (i < 1 ? [BLACK, C.dark] : [PAINT, W1]), { flip: e > 0 }); }
  // a patch that lies on the skin and wraps round a corner: q runs from the middle of the car (0) to the corner (1), then back along the side (metres past 1)
  const skin = (e, s, q, y, o) => { if (q <= 1) { const p = cap(e, q, y), k = q ** 4; return [s * (p[0] + o * k), p[1], p[2] + e * o * (1 - k * 0.5)]; } const z = e * (hL - (q - 1)), K = ring(z); let r = 0; while (r < 5 && K[r + 1][1] < y) r++; const t = clamp((y - K[r][1]) / (K[r + 1][1] - K[r][1]), 0, 1); return [s * (lerp(K[r][0], K[r + 1][0], t) + o), y, z]; };
  const patch = (e, q0, q1, lo0, hi0, lo1, hi1, o, c, k) => { const n = lo ? 5 : 14; for (const s of [-1, 1]) S.grid([0, 0.5, 1].map((v) => Array.from({ length: n + 1 }, (_, j) => { const t = j / n; return skin(e, s, lerp(q0, q1, t), lerp(lerp(lo0, lo1, t), lerp(hi0, hi1, t), v), o * (v === 0.5 ? 1 : 0.75)); })), () => [k, c], { flip: e * s > 0 }); };
  S.box(0, (T.y0 + T.belt) / 2 - 0.03, (T.zc + T.zb) / 2, T.W - 0.5, T.belt - T.y0 - 0.06, T.zb - T.zc, C.black, MATT); S.box(0, (T.y0 + T.nose) / 2 - 0.045, 0, T.W - 0.5, T.nose - T.y0 - 0.09, T.L - 0.2, C.black, MATT); // dark floor and wheel wells
  // --- cabin ---
  const roof = T.H - 0.03, y1 = T.belt - 0.012, GZ = new Set([T.zc, lerp(T.zc, T.r0, 0.33), lerp(T.zc, T.r0, 0.7), T.r0, T.r0 + 0.1, T.B - 0.045, T.B + 0.045, T.D, T.D + 0.07, lerp(T.r1, T.zb, 0.5), T.r1, T.zb]), gz = [...GZ].sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > 0.02);
  const yt = (z) => { if (z <= T.r0) { const t = (z - T.zc) / (T.r0 - T.zc); return lerp(T.cowl + 0.004, roof - 0.035, Math.sin(t * Math.PI * 0.5) ** 0.92); } if (z >= T.r1) { const t = (z - T.r1) / (T.zb - T.r1); return lerp(roof - 0.05, T.deck + 0.004, t ** 1.25); } const t = (z - T.r0) / (T.r1 - T.r0); return roof - 0.035 + 0.035 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) - 0.05 * t * t; }, xs = (y, z) => lerp(wide(z) * 0.94, wide(clamp(z, T.r0, T.r1)) * 0.735, clamp((y - y1) / (roof - y1), 0, 1) ** 1.12);
  const gr = (z) => { const y = yt(z), h = Math.max(0.004, y - y1), a = y - Math.min(0.055, h * 0.4), x = xs(a, z); return [[xs(y1, z), y1], [xs(y1 + h * 0.4, z), y1 + h * 0.4], [x, a], [x - 0.035, y - Math.min(0.012, h * 0.15)], [x * 0.62, y + 0.012], [0, y + 0.02]]; }, G = gz.map(gr);
  for (const s of [-1, 1]) S.grid(gz.map((z, i) => G[i].map(([x, y]) => [x * s, y, z])), (i, j) => { const a = gz[i], b = gz[i + 1], m = (a + b) / 2; if (j < 2) { if (Math.abs(m - T.B) < 0.05) return [BLACK, C.black]; if (m > T.D && m < T.D + 0.075) return [PAINT, W1]; if (m > T.r1 && !suv) return [PAINT, W1]; if (m > T.r1) return [PAINT, W1]; return [GLASS, C.glass]; } if (j === 2) return [PAINT, W1]; if (m < T.r0) return [GLASS, C.glass]; if (m > T.r1) return [GLASS, C.glass]; return [PAINT, W1]; }, { flip: s > 0 });
  // --- lights, grille, bumpers, plates ---
  const fw = wide(-hL + 0.12), rw = wide(hL - 0.08), hy = T.nose - 0.088, ty = suv ? T.belt - 0.15 : T.tail - 0.13;
  for (const s of [-1, 1]) {
    S.plate(s * (hW + 0.055), T.belt + 0.07, T.zc + 0.365, 0.165, 0.105, 0.06, 0.04, W1, PAINT); S.ball(s * (hW + 0.055), T.belt + 0.07, T.zc + 0.34, 0.082, 0.052, 0.045, W1, PAINT, lo ? 7 : 12); S.box(s * (hW - 0.02), T.belt + 0.03, T.zc + 0.35, 0.1, 0.028, 0.045, C.black, BLACK); S.plate(s * (hW + 0.055), T.belt + 0.07, T.zc + 0.396, 0.14, 0.082, 0.008, 0.03, C.glass, GLASS);
    for (const z of [T.zf, T.zr]) S.wheel(s * (hW - 0.115), T.R, z, T.R, suv ? 0.225 : 0.195, z < 0, lo);
    if (lo) continue; const side = (z, a, b, o = 0.0025) => { const K = ring(z); for (let j = a; j < b; j++) { const [x0, y0] = K[j], [x1, y1b] = K[j + 1], n = [s, 0, 0], q = [[x0, y0, z - 0.0035], [x0, y0, z + 0.0035], [x1, y1b, z + 0.0035], [x1, y1b, z - 0.0035]].map(([x, y, zz]) => S.v([s * (x + o), y, zz], n, C.black, MATT)); if (s > 0) S.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); else S.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }; side(T.zf + Ra + 0.16, 1, 5); side(T.B, 1, 5); side(Math.min(T.D + 0.02, T.zr - 0.05), 3, 5);
    S.ball(s * (hW + 0.006), T.belt - 0.13, T.B - 0.16, 0.022, 0.015, 0.085, C.chrome, METAL, 8); S.ball(s * (hW + 0.004), T.belt - 0.13, T.D - 0.13, 0.022, 0.015, 0.085, C.chrome, METAL, 8); S.box(s * (hW * 0.985), T.y0 + 0.045, 0, 0.05, 0.075, T.zr - T.zf - 2 * Ra - 0.03, C.black, BLACK);
    for (const z of [T.zf, T.zr]) if (suv) S.add(new THREE.TorusGeometry(Ra + 0.012, 0.028, 6, 18, Math.PI), M(s * (wide(z) - 0.004), T.R, z, 0, Math.PI / 2, 0), C.dark, BLACK);
    { const p = skin(-1, s, 0.74, T.y0 + 0.16, 0.0); S.ball(p[0], p[1], p[2], 0.048, 0.032, 0.022, C.lens, HEAD, 10); } if (suv) S.box(s * (hW * 0.68), T.H - 0.03, lerp(T.r0, T.r1, 0.5), 0.03, 0.045, (T.r1 - T.r0) * 0.72, C.dark, BLACK, 0.015);
  }
  { const h = hy; patch(-1, 0.47, 1.42, h - 0.062, h + 0.044, h - 0.012, h + 0.078, 0.005, C.black, BLACK); patch(-1, 0.53, 1.35, h - 0.04, h + 0.03, h + 0.006, h + 0.062, 0.01, C.lens, HEAD); patch(-1, 0.53, 1.36, h - 0.052, h - 0.041, h - 0.004, h + 0.006, 0.011, C.white, HEAD); patch(-1, 1.12, 1.34, h - 0.012, h + 0.01, h + 0.012, h + 0.03, 0.0125, C.amber, BLINK);
    if (!lo) for (const s of [-1, 1]) for (const q of [0.64, 0.82]) { const p = skin(-1, s, q, h, 0.004); S.ball(p[0], p[1], p[2], 0.036, 0.029, 0.014, C.chrome, METAL, 12); S.ball(p[0], p[1], p[2] - 0.006, 0.024, 0.02, 0.013, C.white, HEAD, 10); }
    const a = suv ? 0.13 : 0.075; patch(1, suv ? 0.8 : 0.6, 1.3, ty - a, ty + a * 0.8, ty + a * 0.1, ty + a * 0.75, 0.007, C.tail, TAIL); patch(1, suv ? 0.82 : 0.72, 1.12, ty - a - 0.03, ty - a - 0.004, ty - a * 0.6 - 0.03, ty - a * 0.6 - 0.004, 0.007, C.amber, BLINK); }
  const fz = -hL - 0.166; S.plate(0, hy - 0.005, fz, fw * 0.98, suv ? 0.17 : 0.11, 0.05, 0.04, C.black, BLACK, 0.1); if (!lo) { for (let i = 0; i < (suv ? 3 : 2); i++) S.box(0, hy - (suv ? 0.05 : 0.025) + i * 0.048, fz - 0.027, fw * 0.9, 0.011, 0.012, C.chrome, METAL); S.ball(0, hy + 0.0, fz - 0.03, 0.045, 0.045, 0.014, C.chrome, METAL, 14); }
  S.plate(0, T.y0 + 0.12, -hL - 0.15, fw * 1.05, 0.12, 0.05, 0.05, C.black, BLACK); S.plate(0, T.y0 + 0.12, hL + 0.09, rw * 1.2, 0.12, 0.05, 0.05, C.black, BLACK);
  const num = (y, z, e) => { S.box(0, y, z, 0.46, 0.105, 0.012, C.plate, FIXED); if (!lo) for (let i = 0; i < 9; i++) if (i !== 2 && i !== 5) S.box(-0.18 + i * 0.045, y, z + e * 0.0075, 0.026, 0.056, 0.002, C.black, MATT); }; num(T.y0 + 0.235, -hL - 0.192, -1); num(suv ? T.belt - 0.3 : T.tail - 0.23, hL + 0.133, 1);
  if (!lo) { S.box(0, suv ? T.belt - 0.22 : T.tail - 0.15, hL + 0.125, 0.58, 0.016, 0.02, C.chrome, METAL); for (const x of [-0.32, 0.22]) S.box(x, T.cowl + 0.035, T.zc + 0.08, 0.52, 0.012, 0.016, C.black, BLACK, 0, 0.14, 0.02); S.ball(0, T.H - 0.045, T.r1 - 0.14, 0.014, 0.05, 0.07, C.black, BLACK, 8); if (type !== 'sedan') S.box(0, T.H - 0.078, T.r1 + 0.075, T.W * 0.63, 0.024, 0.17, W1, PAINT, 0.2); S.ball(hW * 0.55, T.y0 + 0.02, hL + 0.03, 0.03, 0.03, 0.09, C.chrome, METAL, 8); }
  return S.build();
}

// ---------- auto-rickshaw ----------
export function autoRickshaw(lo = false) {
  const S = new Shell(), Y = hex(0xe3b217), Gn = hex(0x1b6a3c), seat = hex(0x2b2422), n = lo ? 5 : 10;
  // nose: a rounded shield over one wheel, widening to the cabin
  const shield = (y0, y1, z0, w0, w1, col) => S.grid([y0, lerp(y0, y1, 0.5), y1].map((y, r) => Array.from({ length: n + 1 }, (_, j) => { const a = ((j / n) * 2 - 1) * 1.25, w = lerp(w0, w1, r / 2); return [Math.sin(a) * w / Math.sin(1.25), y, z0 + r * 0.05 + (1 - Math.cos(a)) * 0.36]; })), () => [FIXED, col]);
  shield(0.36, 0.98, -1.22, 0.36, 0.56, Gn); S.box(0, 0.38, -0.05, 1.16, 0.1, 2.05, C.dark, BLACK); S.grid([0.98, 1.3, 1.62].map((y, r) => Array.from({ length: n + 1 }, (_, j) => { const a = ((j / n) * 2 - 1) * 1.1; return [Math.sin(a) * 0.6 / Math.sin(1.1), y, -1.1 + r * 0.13 + (1 - Math.cos(a)) * 0.24]; })), (i, j) => (j === 0 || j === n - 1 ? [FIXED, Y] : [GLASS, C.glass]));
  // canopy
  const roof = [[-0.92, 1.6], [-0.8, 1.7], [-0.4, 1.76], [0.5, 1.78], [1.05, 1.74], [1.24, 1.6], [1.3, 1.2], [1.3, 0.92]]; S.grid(roof.map(([z, y]) => [-0.64, -0.6, -0.42, 0, 0.42, 0.6, 0.64].map((x, j) => [x, y - [0.09, 0.03, 0, -0.015, 0, 0.03, 0.09][j] * (y > 1.5 ? 1 : 0.2), z])), () => [FIXED, Y]); S.grid(roof.map(([z, y]) => [-0.62, 0, 0.62].map((x) => [x, y - 0.05 - (Math.abs(x) > 0.1 ? 0.06 : 0) * (y > 1.5 ? 1 : 0), z - 0.03])), () => [MATT, C.dark], { flip: true });
  for (const s of [-1, 1]) { S.box(s * 0.6, 0.62, 0.72, 0.05, 0.5, 1.12, Gn, FIXED); S.box(s * 0.6, 0.62, -0.62, 0.05, 0.46, 0.42, Gn, FIXED); for (const [z, h, r] of [[-0.78, 1.0, 0.1], [0.16, 0.98, 0], [1.22, 0.8, 0]]) S.box(s * 0.6, 0.86 + h / 2 - 0.14, z, 0.045, h - 0.12, 0.045, Y, FIXED, r); S.wheel(s * 0.52, 0.24, 0.82, 0.24, 0.13, false, true, C.rim); S.ball(s * 0.5, 0.86, 1.27, 0.06, 0.05, 0.04, C.tail, TAIL, 8); S.ball(s * 0.44, 0.88, -1.06, 0.045, 0.045, 0.05, C.amber, BLINK, 8); S.box(s * 0.72, 1.24, -0.92, 0.1, 0.13, 0.03, C.black, BLACK); }
  S.box(0, 0.62, 1.24, 1.2, 0.5, 0.06, Gn, FIXED); S.box(0, 0.68, 0.72, 1.1, 0.16, 0.5, seat, MATT); S.box(0, 0.98, 1.02, 1.1, 0.5, 0.12, seat, MATT, -0.12); S.box(0, 0.66, -0.2, 0.62, 0.16, 0.36, seat, MATT); S.wheel(0.0001, 0.24, -1.0, 0.24, 0.12, true, true, C.rim); S.ball(0, 0.8, -1.25, 0.095, 0.095, 0.06, C.lens, HEAD, 12); S.box(0, 0.6, -1.27, 0.3, 0.09, 0.012, hex(0xe8c21c), FIXED); S.box(0, 0.7, 1.28, 0.36, 0.1, 0.012, hex(0xe8c21c), FIXED); S.add(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), M(0, 1.05, -0.72, 0, 0, Math.PI / 2), C.black, BLACK);
  return S.build();
}

// ---------- city bus ----------
export function cityBus(lo = false) {
  const S = new Shell(), hL = 5, w = 1.2, band = hex(0xece7da), P = [[0.97, 0.36], [1, 0.5], [1, 1.05], [0.985, 1.12], [0.965, 2.18], [0.95, 2.32], [0.9, 2.86], [0.72, 2.99], [0.35, 3.02], [0, 3.02]], zs = [-hL, -4.9, -4.55, -3.72, -3.66, -3.2, -2.74, -2.68, -1.4, 0, 1.4, 2.36, 2.42, 2.9, 3.38, 3.44, 4.6, 4.92, hL], sq = (z) => 1 - 0.09 * clamp((Math.abs(z) - 4.5) / 0.5, 0, 1) ** 2, arch = (z) => { for (const q of [-3.2, 2.9]) if (Math.abs(z - q) < 0.52) return 0.5 + Math.sqrt(0.52 ** 2 - (z - q) ** 2); return 0; };
  const R = zs.map((z) => P.map(([x, y], j) => [x * w * sq(z), j < 3 ? Math.max(y, arch(z) + j * 0.02) : y]));
  for (const s of [-1, 1]) S.grid(zs.map((z, i) => R[i].map(([x, y]) => [x * s, y, z])), (i, j) => { const m = (zs[i] + zs[i + 1]) / 2; if (j === 3 || j === 4) return j === 4 || Math.abs(m) > 4.7 ? [PAINT, W1] : [GLASS, C.glass]; if (j === 2) return [FIXED, band]; return j < 1 ? [BLACK, C.dark] : [PAINT, W1]; }, { flip: s > 0 });
  for (const e of [-1, 1]) { const K = R[e < 0 ? 0 : zs.length - 1], n = lo ? 4 : 10; S.grid(K.map(([x, y], r) => Array.from({ length: n + 1 }, (_, j) => { const u = (j / n) * 2 - 1; return [x * u, y, e * (hL + 0.16 * (1 - u * u) - 0.03 * Math.max(0, r - 5))]; })), (r) => (r === 3 || (r === 2 && e < 0) ? [GLASS, C.glass] : r < 1 ? [BLACK, C.dark] : r === 4 ? [BLACK, C.black] : [PAINT, W1]), { flip: e > 0 }); }
  S.box(0, 0.75, 0, 1.8, 0.7, 9.6, C.black, MATT); S.plate(0, 2.52, -5.15, 1.5, 0.24, 0.03, 0.05, hex(0xe08a1a), FIXED); for (const s of [-1, 1]) { for (const z of [-3.2, 2.9]) S.wheel(s * 0.99, 0.48, z, 0.48, 0.28, z < 0, lo, C.rim); if (!lo) for (let i = -4; i <= 4; i++) S.box(s * (w * 0.978), 1.65, i * 1.02, 0.03, 1.06, 0.06, C.black, BLACK, 0, 0, s * 0.02); S.plate(s * 0.82, 0.72, -5.06, 0.34, 0.2, 0.06, 0.06, C.lens, HEAD); S.plate(s * 0.96, 0.9, 5.02, 0.16, 0.36, 0.06, 0.04, C.tail, TAIL); S.ball(s * 1.02, 0.95, -4.96, 0.07, 0.05, 0.08, C.amber, BLINK, 8); S.box(s * 1.32, 2.0, -4.95, 0.08, 0.32, 0.16, C.black, BLACK); S.box(s * 1.22, 2.18, -4.9, 0.18, 0.03, 0.03, C.black, BLACK); }
  S.box(0, 0.6, -5.14, 0.5, 0.11, 0.02, C.plate, FIXED); S.box(0, 0.6, 5.16, 0.5, 0.11, 0.02, C.plate, FIXED); return S.build();
}


// ---------- drawing many at once ----------
// One garage draws every moving vehicle: close ones with the full model, the rest with a light one, plus lamps and a pool of light at night.
const HUGE = 1e4;
export class Garage {
  constructor(scene, cap) {
    const mat = vehicleMaterial(true), low = quality.level === 'low', mk = { hatch: (l) => car('hatch', l), sedan: (l) => car('sedan', l), suv: (l) => car('suv', l), auto: autoRickshaw, bus: cityBus }; this.near = low ? 22 : quality.level === 'medium' ? 34 : 48; this.t = {};
    for (const k in mk) { const n = Math.min(cap, k === 'bus' ? 5 : cap), hi = fleet(mk[k](false), mat, Math.min(n, 10)), lo = fleet(mk[k](true), mat, n); for (const o of [hi, lo]) { o.setColorAt(0, new THREE.Color('#fff')); o.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(o); } this.t[k] = [hi, lo]; }
    const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const c = dot.getContext('2d'), g = c.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } const map = new THREE.CanvasTexture(dot);
    const n = (this.pn = cap * 4), g = new THREE.BufferGeometry(); this.pp = new Float32Array(n * 3).fill(-HUGE); const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set(i % 4 < 2 ? [1, 0.93, 0.78] : [1, 0.07, 0.04], i * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.pm = new THREE.PointsMaterial({ map, vertexColors: true, size: 0.8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); this.pts = new THREE.Points(g, this.pm); this.pts.frustumCulled = false; scene.add(this.pts);
    const beam = document.createElement('canvas'); beam.width = 64; beam.height = 128; { const c = beam.getContext('2d'), I = c.createImageData(64, 128), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }; for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const v = (127 - y) / 127, u = (x - 31.5) / 31.5; let a = 0; for (const o of [-0.3, 0.3]) { const w = 0.16 + v * 0.62, q = (u - o * (0.75 + v * 0.25)) / w; a += Math.exp(-q * q * 2.4) * sm(v / 0.1) * (1 - sm((v - 0.18) / 0.82)); } a *= sm((1 - Math.abs(u)) / 0.3) * 0.62; I.data.set([255, 236, 204, Math.min(255, a * 255)], (y * 64 + x) * 4); } c.putImageData(I, 0, 0); } this.bm = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4, 14).rotateX(-Math.PI / 2).translate(0, 0, -8.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(beam), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }), 16); this.bm.frustumCulled = false; this.bm.renderOrder = 4; scene.add(this.bm);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1);
  }
  begin() { for (const k in this.t) for (const o of this.t[k]) o.count = 0; this.pi = 0; this.bi = 0; }
  // spin: wheel angle; steer: front wheels; brake 0/1; ind 0..1 indicator; d: distance from the player
  put(k, x, y, z, h, pitch, color, spin, steer, brake, ind, d, night) {
    let [o, l] = this.t[k]; if (d > this.near || o.count >= o.instanceMatrix.count) o = l; const i = o.count; if (i >= o.instanceMatrix.count) return this.m; o.count++; this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, h, 0)), this.s); o.setMatrixAt(i, this.m); if (color) o.setColorAt(i, color); const a = o.geometry.attributes.iW.array; a[i * 3] = spin; a[i * 3 + 1] = steer; a[i * 3 + 2] = (brake ? 1 : 0) + 2 * (ind > 0.5 ? 1 : 0);
    if (night > 0.1 && d < 520 && this.pi + 4 <= this.pn) { const S = Math.sin(h), C = Math.cos(h), L = { bus: 5.2, auto: 1.3, hatch: 1.98, sedan: 2.26, suv: 2.2 }[k], w = k === 'auto' ? 0.05 : k === 'bus' ? 0.85 : 0.56, yl = k === 'bus' ? 0.75 : k === 'suv' ? 0.82 : 0.63; for (const [f, s] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) this.pp.set([x + s * w * C + f * L * S, y + yl, z - s * w * S + f * L * C], this.pi++ * 3); if (d < 110 && this.bi < 16) this.bm.setMatrixAt(this.bi++, this.m); }
    return this.m;
  }
  flush(night) { for (const k in this.t) for (const o of this.t[k]) { o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = o.geometry.attributes.iW.needsUpdate = true; } this.pts.visible = this.bm.visible = night > 0.1; this.bm.count = this.bi; this.bm.instanceMatrix.needsUpdate = true; this.pm.opacity = night * 0.85; this.bm.material.opacity = night * 0.42; if (this.pts.visible || this.lastP) { this.pp.fill(-HUGE, this.pi * 3); this.pts.geometry.attributes.position.needsUpdate = true; } this.lastP = this.pts.visible; }
}
