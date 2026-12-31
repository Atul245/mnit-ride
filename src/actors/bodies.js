// Loose things with real weight: footballs, basketballs, cricket balls and traffic cones you can run into.
import * as THREE from 'three';
import { Geo, M, hex } from '../world/shared.js';
import { textTexture } from '../world/landmarks.js';
import { stepBall, SPEC, G } from './physics.js';

const KIND = { foot: { r: 0.11, m: 0.43, e: 0.76 }, basket: { r: 0.121, m: 0.62, e: 0.8 }, volley: { r: 0.105, m: 0.27, e: 0.75 }, cricket: { r: 0.036, m: 0.16, e: 0.5 }, cone: { r: 0.17, m: 3.2, e: 0.22 } };
export class Bodies {
  constructor(scene, env, col, cones = []) {
    this.col = col; this.env = { ...env, collideBall: (o) => { const q = { x: o.x, z: o.z }, n = col.resolve(q, o.r, o.y); if (n) { o.x = q.x; o.z = q.z; } return n; } }; Object.defineProperty(this.env, 'wet', { get: () => env.wet }); Object.defineProperty(this.env, 'rho', { get: () => env.rho }); this.env.height = env.floor; this.list = [];
    const ball = (bg, lines) => textTexture(256, 128, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); lines(c, w, h); });
    const tex = { foot: ball('#f2f2ee', (c, w, h) => { c.fillStyle = '#16181c'; for (let i = 0; i < 5; i++) for (const [j, o] of [[0.28, 0], [0.72, 0.5]]) { c.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 - 1.57; c.lineTo(((i + o + 0.25) / 5) * w + Math.cos(a) * 13, j * h + Math.sin(a) * 13); } c.fill(); } }), basket: ball('#c4622b', (c, w, h) => { c.strokeStyle = '#1c1410'; c.lineWidth = 3; for (const x of [0, 0.25, 0.5, 0.75, 1]) { c.beginPath(); c.moveTo(x * w, 0); c.lineTo(x * w, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); }), volley: ball('#f4f1e6', (c, w, h) => { c.fillStyle = '#2b5fb0'; for (let i = 0; i < 6; i += 2) c.fillRect((i / 6) * w, 0, w / 6, h); c.strokeStyle = '#d9b63a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); }), cricket: ball('#8c1f1c', (c, w, h) => { c.strokeStyle = '#efe6d2'; c.lineWidth = 2; for (const y of [-5, 0, 5]) { c.beginPath(); c.moveTo(0, h / 2 + y); c.lineTo(w, h / 2 + y); c.stroke(); } }) };
    const cg = new Geo(); cg.add(new THREE.CylinderGeometry(0.03, 0.15, 0.62, 14), M(0, 0.34 - 0.17, 0), hex(0xe4571b)); cg.add(new THREE.CylinderGeometry(0.075, 0.105, 0.15, 14), M(0, 0.4 - 0.17, 0), hex(0xf4f2ec)); cg.box(0, -0.17, 0, 0.36, 0.04, 0.36, 0, hex(0x2a2a2a)); const coneG = cg.build(), coneM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const put = (k, x, z) => { const s = KIND[k], o = { k, ...s, x, z, y: s.r + env.floor(x, z, 0.5), vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, air: false, x0: x, z0: z }; o.mesh = k === 'cone' ? new THREE.Mesh(coneG, coneM) : new THREE.Mesh(new THREE.SphereGeometry(s.r, 20, 14), new THREE.MeshStandardMaterial({ map: tex[k], roughness: 0.6 })); o.mesh.castShadow = true; o.mesh.receiveShadow = true; scene.add(o.mesh); o.sleep = true; this.list.push(o); this.draw(o); };
    [['foot', 98, 314], ['foot', 92, 300], ['foot', 106, 326], ['foot', -20, 150], ['foot', 4, 172], ['foot', -112, 118], ['foot', -458, 62], ['foot', 662, 252], ['foot', 618, 34], ['basket', 61, 80], ['basket', 63, 74], ['basket', 88, 88], ['basket', 638, 66], ['volley', 9, 58], ['volley', 34, 70], ['cricket', -30, 276], ['cricket', -26, 292], ['cricket', 77, 160], ...cones.map(([x, z]) => ['cone', x / 10, z / 10])].forEach((q) => put(...q)); this.q = new THREE.Quaternion(); this.on = {};
  }
  draw(o) { o.mesh.position.set(o.x, o.y, o.z); }
  update(dt, p) {
    const b = p.b, R = p.bike ? 0.4 : 0.26, pm = p.bike ? SPEC.m : 66;
    for (const o of this.list) {
      const dx = o.x - b.x, dz = o.z - b.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) { o.mesh.visible = false; continue; } o.mesh.visible = true;
      let d = Math.hypot(dx, dz), lim = R + o.r; if (p.bike) { const f = [-Math.sin(b.yaw), -Math.cos(b.yaw)], a = Math.max(-0.6, Math.min(0.6, dx * f[0] + dz * f[1])), ex = dx - f[0] * a, ez = dz - f[1] * a; d = Math.hypot(ex, ez); lim = 0.1 + o.r; if (d < lim && o.y < b.y + 1) this.push(o, b, pm, [ex / (d || 1), ez / (d || 1)], lim - d); } else if (d < lim && o.y < b.y + 1) this.push(o, b, pm, [dx / (d || 1), dz / (d || 1)], lim - d);
      if (o.sleep) continue; for (let t = dt; t > 1e-6; t -= SPEC.step) { const h = Math.min(t, SPEC.step); if (o.k === 'cone') this.cone(o, h); else stepBall(o, h, this.env); } if (o.bounce > 0.8) this.on.bounce?.(o.bounce, o); o.bounce = 0;
      for (const q of this.list) if (q !== o) { const X = q.x - o.x, Y = q.y - o.y, Z = q.z - o.z, D = Math.hypot(X, Y, Z), L = q.r + o.r; if (D < L && D > 1e-5) { const n = [X / D, Y / D, Z / D], rv = (o.vx - q.vx) * n[0] + (o.vy - q.vy) * n[1] + (o.vz - q.vz) * n[2]; const s = (L - D) / 2; q.x += n[0] * s; q.z += n[2] * s; o.x -= n[0] * s; o.z -= n[2] * s; if (rv > 0) { const j = ((1 + Math.min(o.e, q.e)) * rv) / (1 / o.m + 1 / q.m); ['vx', 'vy', 'vz'].forEach((c, i) => { o[c] -= (j * n[i]) / o.m; q[c] += (j * n[i]) / q.m; }); q.sleep = false; } } }
      if (o.k !== 'cone') { const w = Math.hypot(o.wx, o.wy, o.wz); if (w > 0.01) o.mesh.quaternion.premultiply(this.q.setFromAxisAngle(AX.set(o.wx / w, o.wy / w, o.wz / w), w * dt)); } this.draw(o);
      if (!o.air && Math.hypot(o.vx, o.vz) < 0.02 && Math.abs(o.vy) < 0.02 && (o.k !== 'cone' || o.rest)) { o.sleep = true; o.vx = o.vz = 0; } if (Math.hypot(o.x - o.x0, o.z - o.z0) > 160) { Object.assign(o, { x: o.x0, z: o.z0, y: o.r, vx: 0, vy: 0, vz: 0, tip: 0, tv: 0 }); o.mesh.quaternion.identity(); }
    }
  }
  // An impulse along the line between the two, shared by mass, plus a little lift from the foot or wheel.
  push(o, b, pm, n, gap) { o.x += n[0] * gap; o.z += n[1] * gap; const rv = (b.vx - o.vx) * n[0] + (b.vz - o.vz) * n[1]; o.sleep = false; if (rv <= 0.02) return; const j = ((1 + o.e) * rv) / (1 / pm + 1 / o.m); o.vx += (n[0] * j) / o.m; o.vz += (n[1] * j) / o.m; b.vx -= (n[0] * j) / pm; b.vz -= (n[1] * j) / pm; if (rv > 1.5) o.vy += Math.min(4.5, rv * (o.k === 'cone' ? 0.16 : 0.3)); if (o.k === 'cone') { o.tv = (o.tv || 0) + rv * 2.4; o.dir = Math.atan2(n[0], n[1]); o.rest = false; } this.on.bounce?.(rv, o); }
  cone(o, dt) { // slides, topples over its base edge when hit hard enough, and lies down
    const g = this.env.height(o.x, o.z, o.y) + o.r; if (o.y > g + 1e-3 || o.vy > 0) { o.vy -= G * dt; o.y += o.vy * dt; if (o.y <= g) { o.y = g; o.vy = o.vy < -1 ? -o.vy * o.e : 0; } } else { const v = Math.hypot(o.vx, o.vz), d = 0.5 * G * dt; if (v > d) { o.vx -= (o.vx / v) * d; o.vz -= (o.vz / v) * d; } else o.vx = o.vz = 0; }
    o.x += o.vx * dt; o.z += o.vz * dt; const n = this.env.collideBall(o); if (n) { const vn = o.vx * n[0] + o.vz * n[1]; if (vn < 0) { o.vx -= 1.2 * vn * n[0]; o.vz -= 1.2 * vn * n[1]; } }
    o.tip = o.tip || 0; o.tv = o.tv || 0; const lie = 1.36; if (o.tip < lie) { const a = o.tip - 0.42; o.tv += (o.tip < 1e-4 && o.tv <= 0 ? 0 : a * 26) * dt; o.tip += o.tv * dt; if (o.tip <= 0) { o.tip = 0; o.tv = 0; } } if (o.tip >= lie) { o.tip = lie; o.tv *= -0.25; if (Math.abs(o.tv) < 0.4) o.tv = 0; } o.rest = o.tv === 0 && (o.tip === 0 || o.tip === lie); o.mesh.quaternion.setFromAxisAngle(AX.set(Math.cos(o.dir || 0), 0, -Math.sin(o.dir || 0)), o.tip);
  }
  reset() { this.list.forEach((o) => { Object.assign(o, { x: o.x0, z: o.z0, y: o.r + this.env.height(o.x0, o.z0, 0.5), vx: 0, vy: 0, vz: 0, wx: 0, wz: 0, tip: 0, tv: 0, sleep: true }); o.mesh.quaternion.identity(); this.draw(o); }); }
}
const AX = new THREE.Vector3();
