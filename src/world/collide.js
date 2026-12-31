// Spatial grid of walls and round posts. Bodies are circles that slide along what they touch.
export class Collider {
  constructor(cell = 12) { this.c = cell; this.g = new Map(); this.p = new Map(); }
  key(x, z) { return Math.floor(x / this.c) * 73856 + Math.floor(z / this.c); }
  seg(ax, az, bx, bz, h = 99, y0 = -9, clear = false) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (this.c * 0.5)), s = [ax, az, bx, bz, h, y0, clear], seen = new Set(); for (let i = 0; i <= n; i++) { const k = this.key(ax + ((bx - ax) * i) / (n || 1), az + ((bz - az) * i) / (n || 1)); if (!seen.has(k)) { seen.add(k); (this.g.get(k) || this.g.set(k, []).get(k)).push(s); } } }
  post(x, z, r, h = 99) { const k = this.key(x, z), e = [x, z, r, h]; (this.p.get(k) || this.p.set(k, []).get(k)).push(e); return e; }
  // Pushes the circle out of anything it overlaps; returns the strongest contact normal, or null.
  resolve(o, r, y) {
    let hit = null, best = 0;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const k = this.key(o.x + i * this.c, o.z + j * this.c);
        const A = this.g.get(k); if (A) for (const s of A) {
          if (y > s[4] || y < s[5]) continue;
          const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz; let t = L ? ((o.x - s[0]) * dx + (o.z - s[1]) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = o.x - (s[0] + dx * t), ez = o.z - (s[1] + dz * t), d = Math.hypot(ex, ez);
          if (d < r && d > 1e-5) { const q = r - d; o.x += (ex / d) * q; o.z += (ez / d) * q; moved = true; if (q > best) { best = q; hit = [ex / d, ez / d]; } }
        }
        const B = this.p.get(k); if (B) for (const s of B) { if (y > s[3]) continue; const ex = o.x - s[0], ez = o.z - s[1], d = Math.hypot(ex, ez), R = r + s[2]; if (d < R && d > 1e-5) { const q = R - d; o.x += (ex / d) * q; o.z += (ez / d) * q; moved = true; if (q > best) { best = q; hit = [ex / d, ez / d]; } } }
      }
      if (!moved) break;
    }
    return hit;
  }
  // True if a short step from a to b would pass through a wall, net or fence.
  crosses(ax, az, bx, bz, y) {
    const dx = bx - ax, dz = bz - az, seen = new Set(); for (const [x, z] of [[ax, az], [bx, bz], [(ax + bx) / 2, (az + bz) / 2]]) { const k = this.key(x, z); if (seen.has(k)) continue; seen.add(k); for (const s of this.g.get(k) || []) { if (y > s[4] || y < s[5]) continue; const ex = s[2] - s[0], ez = s[3] - s[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = ((s[0] - ax) * ez - (s[1] - az) * ex) / D, u = ((s[0] - ax) * dz - (s[1] - az) * dx) / D; if (t >= 0 && t <= 1 && u >= -0.01 && u <= 1.01) return true; } } return false;
  }
  // The first of some spots around (x, z) that can be stood on without going through anything; else (x, z) itself.
  spot(x, z, list, r, y) { for (const [a, b] of list) { const q = { x: a, z: b }; this.resolve(q, r, y); if (Math.hypot(q.x - a, q.z - b) < 0.06 && !this.crosses(x, z, a, b, y)) return [a, b]; } for (const [a, b] of list) { const q = { x: a, z: b }; this.resolve(q, r, y); if (!this.crosses(x, z, q.x, q.z, y)) return [q.x, q.z]; } return [x, z]; }
  // Nearest blocking distance along a ray, used to keep the camera out of buildings.
  ray(x, z, dx, dz, max, y) {
    let m = max; const n = Math.ceil(max / (this.c * 0.5)), seen = new Set();
    for (let i = 0; i <= n; i++) { const k = this.key(x + (dx * max * i) / n, z + (dz * max * i) / n); if (seen.has(k)) continue; seen.add(k); const A = this.g.get(k); if (!A) continue;
      for (const s of A) { if (y > s[4] || y < s[5] || s[6]) continue; const ex = s[2] - s[0], ez = s[3] - s[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = ((s[0] - x) * ez - (s[1] - z) * ex) / D, u = ((s[0] - x) * dz - (s[1] - z) * dx) / D; if (t > 0 && t < m && u >= 0 && u <= 1) m = t; } }
    return m;
  }
}
