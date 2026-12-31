// Procedural two-wheelers, bicycle and people. Cars are in vehicles.js. Front of everything faces -z.
import * as THREE from 'three';
import { Geo, M, hex } from '../world/shared.js';

let DET = 1; // lowered while building the parked bicycles, which are drawn by the dozen
const cyl = (r0, r1, h, s = 12) => new THREE.CylinderGeometry(r0, r1, h, Math.max(3, Math.round(s * DET)), 1, DET < 1);
const K = { tyre: hex(0x17181a), rim: hex(0xaeb2b6), dark: hex(0x24272b), glass: hex(0x18242e), chrome: hex(0xc7cbd0), red: hex(0xa01616), lamp: hex(0xf3ecd6), W: [1, 1, 1] };
const wheel = (g, x, y, z, r, w) => { g.add(cyl(r, r, w, 18), M(x, y, z, 0, 0, Math.PI / 2), K.tyre); g.add(cyl(r * 0.62, r * 0.62, w * 1.04, 12), M(x, y, z, 0, 0, Math.PI / 2), K.rim); };
// side profile given as [z, y] points, extruded across x
const prof = (g, p, w, c, bev = 0.06) => { const s = new THREE.Shape(p.map(([z, y]) => new THREE.Vector2(-z, y))), e = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, curveSegments: 4 }); e.translate(0, 0, -(w - bev * 2) / 2); g.add(e, M(0, 0, 0, 0, Math.PI / 2, 0), c); };

export function moto(scooter = false) {
  const g = new Geo(); wheel(g, 0, 0.29, -0.63, 0.29, 0.1); wheel(g, 0, 0.29, 0.62, 0.29, 0.12);
  if (scooter) { prof(g, [[-0.62, 0.45], [-0.45, 1.0], [-0.36, 0.98], [-0.32, 0.36], [0.05, 0.32], [0.12, 0.66], [0.82, 0.74], [0.86, 0.5], [0.4, 0.3], [-0.3, 0.24]], 0.34, K.W, 0.05); g.box(0, 0.74, 0.42, 0.26, 0.09, 0.72, 0, K.dark); }
  else { prof(g, [[-0.32, 0.72], [-0.2, 0.92], [0.12, 0.9], [0.22, 0.74], [0.0, 0.62]], 0.28, K.W, 0.05); g.box(0, 0.74, 0.46, 0.22, 0.09, 0.66, 0, K.dark); g.box(0, 0.32, 0, 0.26, 0.36, 0.42, 0, K.rim); prof(g, [[0.32, 0.6], [0.4, 0.74], [0.9, 0.86], [0.86, 0.74]], 0.16, K.W, 0.02); }
  g.add(cyl(0.028, 0.028, 0.8, 8), M(0, 0.64, -0.52, -0.36), K.chrome); g.add(cyl(0.02, 0.02, 0.66, 8), M(0, 1.02, -0.38, 0, 0, Math.PI / 2), K.dark); g.add(new THREE.SphereGeometry(0.1, 10, 8), M(0, 0.9, -0.55), K.lamp); g.box(0, 0.56, 0.95, 0.1, 0.08, 0.05, 0, K.red); g.add(cyl(0.035, 0.045, 0.6, 8), M(0.17, 0.3, 0.42, Math.PI / 2 - 0.1), K.chrome); return g.build();
}

const tube = (g, a, b, r, c, s = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); g.add(cyl(r, r, d.length(), s), new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), c); };
export function bikeWheel(hi = true) {
  const g = new Geo(), R = 0.335; g.add(new THREE.TorusGeometry(R, 0.021, hi ? 8 : 4, hi ? 40 : 16), M(0, 0, 0, 0, Math.PI / 2), K.tyre); if (hi) g.add(new THREE.TorusGeometry(R - 0.026, 0.012, 6, 40), M(0, 0, 0, 0, Math.PI / 2), K.chrome); g.add(cyl(0.022, 0.022, 0.08, 10), M(0, 0, 0, 0, 0, Math.PI / 2), K.chrome);
  const n = hi ? 28 : 8; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = a + (i % 2 ? 0.42 : -0.42), s = i % 4 < 2 ? 0.026 : -0.026; tube(g, [s, Math.sin(b) * 0.02, Math.cos(b) * 0.02], [0, Math.sin(a) * (R - 0.03), Math.cos(a) * (R - 0.03)], 0.0014, K.chrome, 4); } return g.build();
}
// Hybrid city bicycle: axles at z -0.53 and 0.52, bottom bracket near the origin
export const BIKE = { fw: [0, 0.355, -0.55], rw: [0, 0.355, 0.5], bb: [0, 0.3, 0.06], seat: [0, 0.95, 0.27], head0: [0, 0.68, -0.385], head1: [0, 0.86, -0.325], bar: [0, 1.0, -0.36], crank: 0.17, wr: 0.355 };
export function bikeFrame() {
  const g = new Geo(), F = K.W, h0 = BIKE.head0, h1 = BIKE.head1, bb = BIKE.bb, st = [0, 0.76, 0.2];
  tube(g, h0, bb, 0.021, F, 12); tube(g, [0, 0.82, -0.335], [0, 0.72, 0.19], 0.018, F, 12); tube(g, bb, st, 0.018, F, 12); tube(g, st, BIKE.seat, 0.014, K.chrome, 10); tube(g, h0, h1, 0.024, F, 12);
  for (const s of [-1, 1]) { tube(g, [s * 0.02, bb[1], bb[2]], [s * 0.062, 0.355, 0.5], 0.0095, F); tube(g, [s * 0.016, 0.72, 0.19], [s * 0.062, 0.355, 0.5], 0.0085, F); tube(g, [s * 0.06, 0.37, 0.5], [s * 0.07, 0.75, 0.6], 0.005, K.dark, 6); }
  g.add(cyl(0.034, 0.034, 0.08, 14), M(...bb, 0, 0, Math.PI / 2), K.dark); const sd = new THREE.SphereGeometry(1, DET < 1 ? 6 : 18, DET < 1 ? 4 : 10); g.add(sd, M(0, 0.965, 0.33, 0, 0, 0, 0.085, 0.032, 0.1), K.dark); g.add(sd, M(0, 0.968, 0.2, 0, 0, 0, 0.034, 0.024, 0.13), K.dark);
  g.box(0, 0.755, 0.62, 0.15, 0.012, 0.38, 0, K.dark); for (const s of [-0.06, 0, 0.06]) g.box(s, 0.765, 0.62, 0.012, 0.012, 0.4, 0, K.chrome); g.box(0, 0.7, 0.83, 0.07, 0.05, 0.02, 0, K.red); // carrier
  const f = new THREE.TorusGeometry(0.375, 0.022, DET < 1 ? 3 : 5, DET < 1 ? 7 : 22, 1.9); f.scale(1, 1, 1.4); g.add(f, M(0, 0.355, 0.5, 0, -Math.PI / 2, 0), K.dark); tube(g, [-0.05, 0.36, 0.44], [-0.05, 0.31, 0.06], 0.006, K.dark, 5); tube(g, [-0.05, 0.36, 0.5], [-0.05, 0.28, 0.05], 0.006, K.dark, 5); return g.build();
}
export function bikeFork(basket = true) { // built around the steering axis foot, turned by the handlebar
  const g = new Geo(), h0 = BIKE.head0, h1 = BIKE.head1, fw = BIKE.fw; for (const s of [-1, 1]) tube(g, [s * 0.045, h0[1] - 0.01, h0[2]], [s * 0.052, fw[1], fw[2]], 0.012, K.W, 8); g.box(0, 0.66, -0.392, 0.12, 0.035, 0.045, 0, K.W);
  const f = new THREE.TorusGeometry(0.375, 0.022, DET < 1 ? 3 : 5, DET < 1 ? 6 : 18, 1.5); f.scale(1, 1, 1.4); g.add(f, M(0, 0.355, -0.55, 0, -Math.PI / 2, 0).multiply(M(0, 0, 0, 0, 0, 0.9)), K.dark);
  tube(g, h1, [0, 0.99, -0.29], 0.015, K.dark, 10); tube(g, [0, 0.985, -0.29], [0, 1.0, -0.36], 0.015, K.dark, 10);
  const c = new THREE.CatmullRomCurve3([[-0.3, 1.045, -0.2], [-0.24, 1.05, -0.27], [-0.13, 1.02, -0.35], [0, 1.0, -0.365], [0.13, 1.02, -0.35], [0.24, 1.05, -0.27], [0.3, 1.045, -0.2]].map((p) => new THREE.Vector3(...p))); g.add(new THREE.TubeGeometry(c, DET < 1 ? 8 : 30, 0.0115, DET < 1 ? 4 : 10), M(0, 0, 0), K.chrome);
  for (const s of [-1, 1]) { tube(g, [s * 0.262, 1.05, -0.245], [s * 0.318, 1.043, -0.165], 0.0165, K.dark, 12); tube(g, [s * 0.23, 1.035, -0.29], [s * 0.3, 1.02, -0.235], 0.0055, K.chrome, 6); } // grips, brake levers
  g.add(new THREE.SphereGeometry(0.03, DET < 1 ? 6 : 16, DET < 1 ? 3 : 10, 0, 6.3, 0, 1.6), M(0.17, 1.045, -0.33), hex(0xd8a53a)); // bell
  g.add(cyl(0.034, 0.026, 0.05, 14), M(0, 0.93, -0.43, Math.PI / 2), K.dark); g.add(cyl(0.03, 0.03, 0.006, 14), M(0, 0.93, -0.457, Math.PI / 2), K.lamp);
  if (basket) { const w = hex(0x2a2c2e), y0 = 0.7, y1 = 0.92, z0 = -0.46, z1 = -0.72, X = 0.17; for (let i = 0; i <= 8; i++) { const y = y0 + ((y1 - y0) * i) / 8, k = 0.86 + 0.14 * (i / 8), q = [[-X * k, y, z0], [X * k, y, z0], [X * k, y, z1 * (0.97 + 0.03 * (i / 8))], [-X * k, y, z1 * (0.97 + 0.03 * (i / 8))]]; q.forEach((p, j) => tube(g, p, q[(j + 1) % 4], i === 8 ? 0.006 : 0.0018, w, 5)); } for (let i = -5; i <= 5; i++) { const x = (i / 5) * X; tube(g, [x * 0.86, y0, z0], [x, y1, z0], 0.0018, w, 4); tube(g, [x * 0.86, y0, z1 * 0.97], [x, y1, z1], 0.0018, w, 4); tube(g, [x * 0.86, y0, z0], [x * 0.86, y0, z1 * 0.97], 0.0018, w, 4); } for (let i = 0; i <= 6; i++) { const z = z0 + ((z1 - z0) * i) / 6; for (const s of [-1, 1]) tube(g, [s * X * 0.86, y0, z], [s * X, y1, z], 0.0018, w, 4); } }
  return g.build();
}
export function crank() { const g = new Geo(); g.add(new THREE.TorusGeometry(0.085, 0.008, DET < 1 ? 3 : 6, DET < 1 ? 10 : 28), M(-0.05, 0, 0, 0, Math.PI / 2), K.chrome); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; tube(g, [-0.05, 0, 0], [-0.05, Math.sin(a) * 0.085, Math.cos(a) * 0.085], 0.006, K.chrome, 5); } tube(g, [0.07, 0, 0], [0.085, -0.17, 0], 0.011, K.chrome); tube(g, [-0.07, 0, 0], [-0.085, 0.17, 0], 0.011, K.chrome); g.box(0.13, -0.18, 0, 0.09, 0.02, 0.07, 0, K.dark); g.box(-0.13, 0.16, 0, 0.09, 0.02, 0.07, 0, K.dark); return g.build(); }
export function parkedBike() { DET = 0.4; const g = new Geo(), I = M(0, 0, 0), a = (q, m) => { const s = q.attributes, k = g.count; for (let i = 0; i < s.position.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(s.position, i).applyMatrix4(m), n = new THREE.Vector3().fromBufferAttribute(s.normal, i).transformDirection(m); g.v(v.x, v.y, v.z, n.x, n.y, n.z, 0, 0, [s.color.getX(i), s.color.getY(i), s.color.getZ(i)]); } for (let i = 0; i < q.index.count; i++) g.i.push(k + q.index.getX(i)); }; a(bikeFrame(), I); a(bikeFork(false), I); a(crank(), M(...BIKE.bb)); a(bikeWheel(false), M(...BIKE.fw)); a(bikeWheel(false), M(...BIKE.rw)); DET = 1; return g.build(); }

// Walking figure for crowds. part: 0 body, 1/2 legs, 3/4 arms (swung in the shader); slot picks shirt, trousers, skin or fixed.
export function walker(woman = false) {
  const g = new Geo(), part = [], slot = [], put = (geo, m, p, s, c = K.W) => { const k = g.count; g.add(geo, m, c); for (let i = k; i < g.count; i++) { part.push(p); slot.push(s); } };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 2, 7), sph = (r) => new THREE.SphereGeometry(r, 10, 7), lat = (p) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 12);
  if (woman) put(lat([[0.0, 0.62], [0.215, 0.62], [0.19, 0.85], [0.135, 1.08], [0.165, 1.28], [0.13, 1.41], [0.05, 1.46], [0, 1.47]]), M(0, 0, 0, 0, 0, 0, 1.05, 1, 0.78), 0, 0); else put(lat([[0, 0.88], [0.165, 0.88], [0.165, 1.05], [0.19, 1.28], [0.165, 1.41], [0.06, 1.47], [0, 1.48]]), M(0, 0, 0, 0, 0, 0, 1.12, 1, 0.72), 0, 0);
  put(cyl(0.05, 0.055, 0.1, 9), M(0, 1.49, 0), 0, 2); put(sph(0.105), M(0, 1.62, 0, 0, 0, 0, 0.9, 1.12, 1), 0, 2); put(sph(0.113), M(0, 1.655, 0.018, 0, 0, 0, 0.95, 1.0, 1.02), 0, 3, hex(0x14100e)); if (woman) put(cap(0.07, 0.26), M(0, 1.45, 0.1, 0.12), 0, 3, hex(0x17110e));
  put(new THREE.BoxGeometry(0.27, 0.36, 0.14, 1, 1, 1), M(0, 1.22, 0.19), 0, 4);
  [[1, -1], [2, 1]].forEach(([p, s]) => { put(cap(0.078, 0.34), M(s * 0.09, 0.68, 0), p, 1); put(cap(0.058, 0.32), M(s * 0.09, 0.29, 0.005), p, 1); put(new THREE.BoxGeometry(0.095, 0.075, 0.25), M(s * 0.09, 0.04, -0.045), p, 3, hex(0x2c2a2a)); });
  [[3, -1], [4, 1]].forEach(([p, s]) => { put(cap(0.05, 0.2), M(s * 0.225, 1.25, 0, 0, 0, s * 0.08), p, 0); put(cap(0.038, 0.22), M(s * 0.248, 0.99, -0.02, 0.12), p, 2); put(sph(0.042), M(s * 0.255, 0.82, -0.05), p, 2); });
  const b = g.build(); b.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); b.setAttribute('slot', new THREE.Float32BufferAttribute(slot, 1)); return b;
}
export { tube, cyl, K, prof };
