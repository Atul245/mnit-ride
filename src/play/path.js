// A road line you can walk along by distance.
import { clamp } from '../world/shared.js';
export const wrapPi = (a) => ((a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;
export class Path {
  constructor(pts) { const o = [pts[0]]; for (const p of pts.slice(1)) if (Math.hypot(p[0] - o[o.length - 1][0], p[1] - o[o.length - 1][1]) > 0.5) o.push(p); this.p = o; this.d = [0]; for (let i = 1; i < o.length; i++) this.d.push(this.d[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); this.L = this.d[this.d.length - 1]; }
  // Point s metres along, moved `left` metres to the left, and the direction there.
  at(s, left = 0) { s = clamp(s, 0, this.L); let i = 1; while (i < this.d.length - 1 && this.d[i] < s) i++; const a = this.p[i - 1], b = this.p[i], l = this.d[i] - this.d[i - 1] || 1, t = (s - this.d[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * t + dz * left, a[1] + (b[1] - a[1]) * t - dx * left, dx, dz]; }
  // How far along the closest point to (x, z) is; `near` keeps it from jumping to another part of a loop.
  along(x, z, near = null) { let bs = 0, bd = 1e9; for (let i = 1; i < this.p.length; i++) { if (near !== null && (this.d[i] < near - 40 || this.d[i - 1] > near + 60)) continue; const a = this.p[i - 1], b = this.p[i], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < bd) { bd = d; bs = this.d[i - 1] + Math.sqrt(L) * t; } } return [bs, bd]; }
}
