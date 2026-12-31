// Public cycle stands: walk up to any cycle in a rack and ride it away, or put one back.
import * as THREE from 'three';
import { Geo, M, hex, quality } from '../world/shared.js';
import { textTexture } from '../world/landmarks.js';
import { parkedBike } from '../actors/models.js';

const PAINT = [[0.012, 0.32, 0.30], [0.72, 0.42, 0.012], [0.42, 0.03, 0.03], [0.012, 0.085, 0.30], [0.03, 0.22, 0.06]], N = 5, GAP = 0.8;
export class Stands {
  constructor(scene, w, col, vm) {
    this.list = (w.stands || []).map(([name, x, z, h], k) => { x /= 10; z /= 10; const C = Math.cos(h), S = Math.sin(h), at = (a, b) => [x + a * C + b * S, z - a * S + b * C]; return { name, x, z, h, at, k, slots: Array.from({ length: N }, (_, i) => { const [sx, sz] = at((i - 2) * GAP - 0.15, -0.1); return { x: sx, z: sz, h, i: k * N + i, full: (k * 7 + i * 3) % 11 !== 0, rgb: PAINT[(i + k) % 5], body: col.post(sx, sz, 0.3, 1.1) }; }) }; });
    const g = new Geo(), st = hex(0x9aa3a8), bl = hex(0x1d4da8), wh = hex(0xf4f3ec), all = this.list, signs = new Geo(false);
    for (const s of all) { const r = s.h, bx = (a, y, b, W, H, D, c) => { const [x, z] = s.at(a, b); g.box(x, y, z, W, H, D, r, c); }; bx(-0.15, 0, 0.42, N * GAP, 0.04, 0.05, st); bx(-0.15, 0, 0.2, N * GAP, 0.04, 0.05, st); for (let i = 0; i < N; i++) for (const o of [-0.07, 0.07]) { bx((i - 2) * GAP - 0.15 + o, 0, 0.42, 0.025, 0.42, 0.025, st); bx((i - 2) * GAP - 0.15 + o, 0, 0.2, 0.025, 0.42, 0.025, st); bx((i - 2) * GAP - 0.15 + o, 0.4, 0.31, 0.025, 0.025, 0.24, st); }
      for (const o of [1.62, 2.18]) bx(o, 0, 0.86, 0.05, 2.1, 0.05, st); bx(1.9, 1.42, 0.86, 0.86, 0.66, 0.05, bl); for (const q of [1, -1]) { const [x, z] = s.at(1.9, 0.86), C = Math.cos(r), S = Math.sin(r), P = (a, y) => [x + a * q * C + 0.03 * -q * S, y, z - a * q * S + 0.03 * -q * C]; signs.quad(P(0.4, 1.45), P(-0.4, 1.45), P(-0.4, 2.05), P(0.4, 2.05), [-S * q, 0, -C * q], [0, 0, 1, 1]); } { const [x, z] = s.at(1.9, 0.86); col.post(x, z, 0.3, 2); } }
    const mk = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; scene.add(o); return o; }; mk(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.4 })); void wh;
    const t = textTexture(512, 384, (c, W, H) => { c.fillStyle = '#1d4da8'; c.fillRect(0, 0, W, H); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(12, 12, W - 24, H - 24); c.lineWidth = 11; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.arc(180, 148, 44, 0, 7); c.moveTo(376, 148); c.arc(332, 148, 44, 0, 7); c.moveTo(180, 148); c.lineTo(222, 78); c.lineTo(300, 78); c.lineTo(332, 148); c.moveTo(222, 78); c.lineTo(256, 148); c.lineTo(180, 148); c.moveTo(300, 78); c.lineTo(256, 148); c.moveTo(208, 62); c.lineTo(236, 62); c.moveTo(300, 78); c.lineTo(294, 54); c.lineTo(318, 54); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 62px Hind, Arial, sans-serif'; c.fillText('साइकिल स्टैंड', W / 2, 262); c.font = '700 48px Hind, Arial, sans-serif'; c.fillText('CYCLE STAND', W / 2, 330); });
    if (signs.count) mk(signs.build(), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    const geo = parkedBike(); this.im = []; for (const s of all) { const o = new THREE.InstancedMesh(geo, vm, N); s.slots.forEach((q, i) => o.setColorAt(i, new THREE.Color(...q.rgb))); o.castShadow = o.receiveShadow = true; o.frustumCulled = true; scene.add(o); s.o = o; s.slots.forEach((q) => this.show(s, q)); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(s.x, 0.5, s.z), 3.4); }
  }
  show(s, q) { s.o.setMatrixAt(q.i % N, q.full ? M(q.x, 0.02, q.z, 0, q.h, 0.1) : M(0, -9, 0, 0, 0, 0, 0)); s.o.instanceMatrix.needsUpdate = true; q.body[3] = q.full ? 1.1 : -9; q.s = s; }
  nearest(p, full = true) { let b = null, m = 1e9; for (const s of this.list) { if (Math.hypot(s.x - p.x, s.z - p.z) - 3 > m) continue; for (const q of s.slots) { if (q.full !== full) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < m) { m = d; b = q; } } } return b && { q: b, d: m, x: b.x, z: b.z, name: b.s.name }; }
  take(q) { q.full = false; this.show(q.s, q); }
  put(q, rgb) { q.full = true; if (rgb) { q.rgb = rgb; q.s.o.setColorAt(q.i % N, new THREE.Color(...rgb)); q.s.o.instanceColor.needsUpdate = true; } this.show(q.s, q); }
  update(p) { for (const s of this.list) { const d = Math.hypot(s.x - p.x, s.z - p.z); s.o.visible = d < 170 * quality.far + 40; s.o.castShadow = d < 60; } }
}
