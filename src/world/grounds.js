// The cricket ground's stone steps and pavilion. Layout from the 2026 satellite picture; stone, cabin and tin roof from
// MNIT's photos of the athletic meet of October 2026.
import * as THREE from 'three';
import { Geo, M, hex } from './shared.js';
import { textTexture } from './landmarks.js';

const W1 = [1, 1, 1], CONC = hex(0xc9c0ae), WHITE = hex(0xe9e8e3), STEP = 0.34, TREAD = 1.55;

export function buildGrounds(scene, LM, col) {
  const grp = new THREE.Group(); scene.add(grp); const mt = LM.mat, S = new Geo(), P = new Geo(), T = new Geo(), I = new Geo(), GL = new Geo(false);
  const std = (o) => new THREE.MeshStandardMaterial(o), mesh = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; grp.add(o); return o; };
  // a runs along the back wall from the west end, b comes forward to the grass
  const frame = (A, B) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], v = [-u[1], u[0]]; return { L, ry: Math.atan2(-u[1], u[0]), p: (a, b) => [A[0] + u[0] * a + v[0] * b, A[1] + u[1] * a + v[1] * b] }; };
  const bx = (G, f, a, y, b, w, h, d, c, s = 2.6) => { const [x, z] = f.p(a, b); G.box(x, y, z, w, h, d, f.ry, c, s); };
  const steps = (f, a0, a1, n = 4) => { const L = a1 - a0, m = (a0 + a1) / 2, front = 0.35 + TREAD * n; for (let k = 0; k < n; k++) { const d = 0.35 + TREAD * (n - k), N = Math.max(1, Math.round(L / 9)); for (let i = 0; i < N; i++) { const a = a0 + ((i + 0.5) * L) / N, v = 0.93 + ((i * 7 + k * 3) % 5) * 0.03; bx(S, f, a, k * STEP, d / 2, L / N, STEP - 0.07, d, [v, v * 0.98, v * 0.95]); bx(P, f, a, (k + 1) * STEP - 0.07, d / 2 + 0.03, L / N - 0.015, 0.07, d + 0.06, CONC, 2); }
      LM.platforms.push({ poly: [f.p(a0, 0), f.p(a1, 0), f.p(a1, d), f.p(a0, d)], y: (k + 1) * STEP }); }
    const q = [f.p(a0, 0), f.p(a0, front), f.p(a1, front), f.p(a1, 0)]; for (let i = 0; i < 3; i++) col.seg(...q[i], ...q[i + 1], STEP - 0.01, 0.28); }; // stops wheels, not feet
  const back = (f, a0, a1, h) => { const L = a1 - a0, N = Math.max(1, Math.round(L / 9)); for (let i = 0; i < N; i++) { const a = a0 + ((i + 0.5) * L) / N, v = 0.94 + ((i * 5) % 4) * 0.035; bx(S, f, a, 0, 0, L / N, h, 0.42, [v, v, v * 0.98]); bx(P, f, a, h, 0, L / N, 0.09, 0.54, CONC, 2); } col.seg(...f.p(a0, 0), ...f.p(a1, 0), h); };

  const west = frame([-106, 196.4], [-37.2, 210.4]), mid = frame([-37.2, 210.4], [-5, 218.4]), east = frame([-5, 218.4], [71.5, 238.1]), end = frame([71.5, 238.1], [77.6, 240.6]);
  back(west, 0, west.L, 2.75); steps(west, 0.4, west.L); back(mid, 0, mid.L, 2.75); steps(mid, 13.2, mid.L); back(east, 0, east.L, 2.75); steps(east, 0, east.L - 0.4); back(end, 0, end.L, 1.75);

  // ---------- pavilion ----------
  { const f = mid, solid = (a0, a1, b0, b1, h) => { const q = [f.p(a0, b0), f.p(a1, b0), f.p(a1, b1), f.p(a0, b1)]; q.forEach((p, i) => col.seg(...p, ...q[(i + 1) % 4], h)); };
    bx(S, f, 7.2, 0, 3.3, 12.6, 3.2, 6.2, W1); bx(P, f, 7.2, 3.2, 3.4, 13.4, 0.22, 7.2, hex(0xb4afa4), 2); bx(P, f, 11.4, 0, 6.5, 4.2, 3.1, 0.24, WHITE, 2); bx(P, f, 11.6, 0, 6.64, 1.0, 2.1, 0.06, hex(0x7a8791), 2); solid(0.9, 13.5, 0.2, 6.6, 3.3);
    bx(S, f, 0.35, 0, 3.3, 1.3, 2.75, 6.2, [0.95, 0.94, 0.92]); bx(P, f, 0.35, 2.75, 3.3, 1.36, 0.09, 6.3, CONC, 2); solid(-0.3, 1, 0.2, 6.4, 2.75); // closes the narrow slot between the steps and the pavilion
    // the white cabin that carries the name of the ground
    bx(P, f, 5.1, 0, 9.3, 9.2, 3.25, 5.2, WHITE, 2.2); bx(P, f, 5.1, 3.25, 9.3, 9.5, 0.12, 5.5, hex(0xcfd0cc), 2); bx(P, f, 5.1, 0, 9.3, 9.24, 0.22, 5.24, hex(0xa7a59d), 2); solid(0.5, 9.7, 6.7, 11.9, 3.4);
    for (let i = 0; i < 9; i++) { bx(P, f, 0.9 + i * 1.05, 0.22, 11.93, 0.035, 3, 0.03, hex(0xd2d3cf), 2); }
    { const t = textTexture(1024, 100, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#17181a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 82px Hind, Arial, sans-serif'; c.fillText('MNIT CRICKET GROUND', W / 2, H / 2 + 5); }), o = mesh(new THREE.PlaneGeometry(7.4, 0.72), std({ map: t, transparent: true, roughness: 0.7, side: THREE.DoubleSide }), false), [x, z] = f.p(5.1, 11.96); o.position.set(x, 3.68, z); o.rotation.y = f.ry; bx(I, f, 5.1, 3.36, 11.9, 7.5, 0.05, 0.05, hex(0x55595e)); }
    // a rust-red tin roof on white posts over the middle steps
    { const a0 = 10.4, a1 = mid.L - 0.4, w = a1 - a0, m = (a0 + a1) / 2, y0 = 3.95, y1 = 3.25, b0 = 3.6, b1 = 10.8, [x, z] = f.p(m, (b0 + b1) / 2), t = Math.atan2(y0 - y1, b1 - b0), D = (b1 - b0) / Math.cos(t), q = new THREE.Matrix4().makeTranslation(x, (y0 + y1) / 2, z).multiply(new THREE.Matrix4().makeRotationY(f.ry)).multiply(new THREE.Matrix4().makeRotationX(t)); T.add(new THREE.BoxGeometry(w, 0.05, D), q, hex(0x8c4a3c)); for (let i = 0; i <= w / 0.3; i++) T.add(new THREE.BoxGeometry(0.06, 0.05, D), q.clone().multiply(M(-w / 2 + 0.04 + i * 0.3, 0.04, 0)), i % 9 === 0 ? hex(0xa8604c) : hex(0x7d4034));
      for (let i = 0; i <= 5; i++) for (const [b, h] of [[b1 - 0.35, y1], [b0 + 0.4, y0 - 0.05]]) { const [px, pz] = f.p(a0 + 0.3 + (i * (w - 0.6)) / 5, b); I.add(new THREE.CylinderGeometry(0.05, 0.05, h, 10), M(px, h / 2, pz), hex(0xe4e6e6)); col.post(px, pz, 0.08, 4); } bx(I, f, m, y1 - 0.12, b1 - 0.35, w, 0.1, 0.07, hex(0xd9dbdb)); bx(I, f, m, y0 - 0.16, b0 + 0.4, w, 0.1, 0.07, hex(0xd9dbdb)); }
  }
  mesh(S.build(), mt.stone); mesh(P.build(), mt.plain); mesh(T.build(), std({ vertexColors: true, roughness: 0.62, metalness: 0.25 })); mesh(I.build(), std({ vertexColors: true, roughness: 0.45, metalness: 0.4 })); if (GL.count) mesh(GL.build(), mt.glass, false);
  return { update(p) { grp.visible = Math.hypot(p.x + 15, p.z - 220) < 620; } };
}
