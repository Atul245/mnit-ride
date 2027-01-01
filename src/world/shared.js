// Uniforms and helpers used by several world modules.
import * as THREE from 'three';

export const U = {
  ring: { value: new THREE.Vector3(0, 0, -1) }, // the yellow circle nearest to you: no grass grows through it
  time: { value: 0 },
  night: { value: 0 },
  sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.2) },
  player: { value: new THREE.Vector3() },
  wind: { value: new THREE.Vector2(1.5, 1) }, // metres per second, the way the air moves
  wet: { value: 0 },                 // 0 dry road, 1 soaked
  rain: { value: 0 },
  fade: { value: 0 },                // leaves nearer than this, in the line of sight, are thinned out
  splat: { value: null },            // R grass, G leaf litter, B lushness, A soft-ground mask
  ao: { value: null },               // baked contact shade under buildings and trees
  probe: { value: null },            // 360 degree picture of the campus around the rider
  probeK: { value: 0 },              // 0 until that picture is ready
  bounds: { value: new THREE.Vector4() }, // minX, minZ, 1/width, 1/depth
};

export const quality = { level: 'high', shadow: 4096, treeNear: 48, treeMid: 125, grass: 1, texSize: 1024, dprMax: 2 };
export function setQuality(level) {
  quality.level = level;
  Object.assign(quality, {
    high: { far: 1, shadow: 4096, treeNear: 48, treeMid: 125, grass: 1, texSize: 1024, dprMax: 1.75, people: 70, traffic: 46 },
    medium: { far: 0.8, shadow: 2048, treeNear: 28, treeMid: 80, grass: 0.55, texSize: 1024, dprMax: 1.35, people: 44, traffic: 32 },
    low: { far: 0.55, shadow: 1024, treeNear: 14, treeMid: 46, grass: 0, texSize: 512, dprMax: 1, people: 22, traffic: 18 },
  }[level]);
}

export const mulberry = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const pts = (f, s = 0) => { const o = []; for (let i = s; i < f.length; i += 2) o.push([f[i] / 10, f[i + 1] / 10]); return o; };

// Rolling ground: level inside the mapped city, rising into the Jhalana ridge in the east.
const n2 = (x, z) => Math.sin(x * 0.0131 + 1.7) * Math.cos(z * 0.0117 - 0.4) + 0.5 * Math.sin(x * 0.029 + z * 0.021) + 0.25 * Math.sin(z * 0.061 - x * 0.043);
export function groundHeight(x, z) {
  const e = smooth(1195, 1900, x);
  if (e <= 0) return 0;
  return e * (78 + 30 * n2(x, z)) * (0.75 + 0.25 * Math.sin(z * 0.0024 + 0.8));
}

const loader = new THREE.TextureLoader();
export const texBase = { url: (n) => `tex/${n}.webp` };
export const pending = [];
let maxAniso = 4;
export const setAniso = (v) => { maxAniso = v; };
export function tex(name, { srgb = true, repeat = true, size = 0 } = {}) {
  const t = new THREE.Texture();
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  pending.push(new Promise((ok, bad) => {
    loader.load(texBase.url(name), (src) => {
      let im = src.image;
      const cap = size || quality.texSize;
      if (im.width > cap) {
        const c = document.createElement('canvas');
        c.width = cap; c.height = Math.round((im.height * cap) / im.width);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im = c;
      }
      t.image = im; t.needsUpdate = true; ok(t);
    }, undefined, () => bad(new Error(`texture ${name}`)));
  }));
  return t;
}

// Growable vertex store for merged meshes.
export class Geo {
  constructor(color = true) { this.p = []; this.n = []; this.u = []; this.c = color ? [] : null; this.i = []; this.e = null; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, v, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); if (this.c) this.c.push(c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1); return this.p.length / 3 - 1; }
  quad(a, b, c, d, n, uv, col) { // counter-clockwise seen from outside
    const k = this.count;
    this.v(...a, ...n, uv[0], uv[1], col); this.v(...b, ...n, uv[2], uv[1], col); this.v(...c, ...n, uv[2], uv[3], col); this.v(...d, ...n, uv[0], uv[3], col);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // Notes, for the last four points added, how far each is from the middle of its face and half the face's size, in metres: used to round the edges.
  edge(xs, ys, hw, hh) {
    if (quality.level === 'low') return; const k = this.count - 4, E = (this.e ||= []); while (E.length < k * 4) E.push(0); const q = (v) => Math.round(clamp(v, -127, 127) * 256);
    for (let i = 0; i < 4; i++) E.push(q(xs[i]), q(ys[i]), q(hw), q(hh));
  }
  // axis box rotated about Y; uv in metres / s
  box(cx, y0, cz, w, h, d, ry = 0, col, s = 1) {
    const C = Math.cos(ry), S = Math.sin(ry), x = w / 2, z = d / 2, y1 = y0 + h;
    const P = (a, y, b) => [cx + a * C + b * S, y, cz - a * S + b * C], N = (a, b) => [a * C + b * S, 0, -a * S + b * C];
    const R4 = (a, b) => this.edge([-a, a, a, -a], [-b, -b, b, b], a, b);
    this.quad(P(-x, y0, z), P(x, y0, z), P(x, y1, z), P(-x, y1, z), N(0, 1), [0, 0, w / s, h / s], col);
    R4(x, h / 2);
    this.quad(P(x, y0, -z), P(-x, y0, -z), P(-x, y1, -z), P(x, y1, -z), N(0, -1), [0, 0, w / s, h / s], col);
    R4(x, h / 2);
    this.quad(P(x, y0, z), P(x, y0, -z), P(x, y1, -z), P(x, y1, z), N(1, 0), [0, 0, d / s, h / s], col);
    R4(z, h / 2);
    this.quad(P(-x, y0, -z), P(-x, y0, z), P(-x, y1, z), P(-x, y1, -z), N(-1, 0), [0, 0, d / s, h / s], col);
    R4(z, h / 2);
    this.quad(P(-x, y1, z), P(x, y1, z), P(x, y1, -z), P(-x, y1, -z), [0, 1, 0], [0, 0, w / s, d / s], col);
    R4(x, z);
    this.quad(P(-x, y0, -z), P(x, y0, -z), P(x, y0, z), P(-x, y0, z), [0, -1, 0], [0, 0, w / s, d / s], col);
    R4(x, z);
  }
  add(g, m, col) { // bake a three.js geometry
    const a = g.attributes, k = this.count, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(m); const x = v.x, y = v.y, z = v.z;
      v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
      this.v(x, y, z, v.x, v.y, v.z, a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0, col);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(k + g.index.getX(i)); else for (let i = 0; i < a.position.count; i++) this.i.push(k + i);
  }
  // Cuts one big merged mesh into square tiles, so only the tiles in view are drawn.
  split(size) {
    const T = new Map(); for (let i = 0; i < this.i.length; i += 3) { const [a, b, c] = [this.i[i], this.i[i + 1], this.i[i + 2]], k = `${Math.floor((this.p[a * 3] + this.p[b * 3] + this.p[c * 3]) / 3 / size)},${Math.floor((this.p[a * 3 + 2] + this.p[b * 3 + 2] + this.p[c * 3 + 2]) / 3 / size)}`; let q = T.get(k); if (!q) T.set(k, (q = { g: new Geo(!!this.c), m: new Map() })); for (const v of [a, b, c]) { let n = q.m.get(v); if (n === undefined) { n = q.g.v(this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2], this.n[v * 3], this.n[v * 3 + 1], this.n[v * 3 + 2], this.u[v * 2], this.u[v * 2 + 1], this.c ? [this.c[v * 3], this.c[v * 3 + 1], this.c[v * 3 + 2]] : null); if (this.e && v * 4 < this.e.length) { const E = (q.g.e ||= []); while (E.length < n * 4) E.push(0); E.push(...this.e.slice(v * 4, v * 4 + 4)); } q.m.set(v, n); } q.g.i.push(n); } }
    return [...T.values()].map((q) => q.g.build());
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.e) { const E = new Int16Array(this.count * 4); E.set(this.e.length > E.length ? this.e.slice(0, E.length) : this.e); g.setAttribute('bev', new THREE.BufferAttribute(E, 4)); }
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
export const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
export const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
