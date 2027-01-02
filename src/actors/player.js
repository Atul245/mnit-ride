// The player: input, the physics body, contact with the world, and three cameras.
import * as THREE from 'three';
import { clamp, lerp, groundHeight, U } from '../world/shared.js';
import { deckHeight, HUMP } from '../world/ground.js';
import { SPEC, G, JUMP, jumpSpeed, airDensity, body, speed, stepBike, stepWalk, exchange, topple } from './physics.js';

const PAD = { Numpad8: 'ArrowUp', Numpad2: 'ArrowDown', Numpad5: 'ArrowDown', Numpad4: 'ArrowLeft', Numpad6: 'ArrowRight' };
export const CAMS = ['Follow', 'First person', 'Free'];
const LIM = [-1075, -1055, 1760, 1025], wrap = (a) => ((a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI, WALK = 1.75, RUN = 5.2, RISE = 0.35;
// Energy, 0 to 1. A full bar is 13 seconds of running or 20 seconds of sprinting on the cycle; it comes back with time,
// faster when you stand or roll. Once it is empty you must get a quarter of it back before you can sprint again.
const STAMINA = { foot: 1 / 13, bike: 1 / 20, rest: 1 / 15, move: 1 / 24, again: 0.25 };

export class Player {
  constructor(scene, camera, col, soft, ground, platforms, rider) {
    Object.assign(this, { camera, col, decks: ground.decks, humps: ground.humps, platforms, scene }); this.rider = rider; this.b = body(); this.pos = new THREE.Vector3(); this.v = 0; this.pitch = 0; this.bike = true; this.cam = 0; this.lx = 0; this.ly = 0; this.dist = 1; this.parked = null; this.held = new Set(); this.touch = { x: 0, y: 0, pedal: 0, brake: 0, run: 0, walk: 0 }; this.enabled = false; this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.snap = true; this.idle = 0; this.on = {}; this.acc = 0; this.pedal = 0; this.shake = 0; this.energy = 1; this.tired = false;
    this.hg = new Map(); this.humps.forEach((h) => { const k = `${Math.floor(h[0] / 12)},${Math.floor(h[1] / 12)}`; (this.hg.get(k) || this.hg.set(k, []).get(k)).push(h); });
    this.env = { height: (x, z, y) => this.wheels(x, z, y), grad: (x, z, y) => this.grad(x, z, y), soft, wet: 0, rho: airDensity(25), wind: { x: 0, z: 0 }, collide: (b) => this.collide(b), up: () => this.on.up?.() };
    this.decks.forEach((d) => { for (let i = 1; i < d.l.length; i++) { const [ax, az] = d.l[i - 1], [bx, bz] = d.l[i], L = Math.hypot(bx - ax, bz - az), h = (deckHeight(az) + deckHeight(bz)) / 2; if (h < 0.3) continue; for (const s of [-1, 1]) { if (d.skip[s < 0 ? 0 : 1][i]) continue; const nx = (-(bz - az) / L) * (d.w / 2) * s, nz = ((bx - ax) / L) * (d.w / 2) * s; col.seg(ax + nx, az + nz, bx + nx, bz + nz, h + 0.8, h < 2.6 ? -9 : h - 1.1); } if (h > 3.4 && i % 4 === 0) col.post(ax, az, 1.2, h - 1.3); } });
  }
  get yaw() { return this.b.yaw; } get isSoft() { return !!this.b.soft; } get lean() { return this.b.lean; } get air() { return this.b.air; }
  // Put down on top of a stage or steps, never under them.
  place(x, z, yaw) { const b = this.b; Object.assign(b, body(x, 0, z, yaw)); b.y = this.floor(x, z, x < -735 ? 0.5 : 2.6); this.col.resolve(b, 0.5, b.y + 0.3); this.lx = this.ly = 0; this.snap = true; this.v = 0; this.sync(); }
  // Ground, flyover decks and low platforms. y is the current height, so you can pass under a deck or ride on it.
  base(x, z, y) {
    let h = groundHeight(x, z);
    if (x < -735) for (const d of this.decks) for (let i = 1; i < d.l.length; i++) { const [ax, az] = d.l[i - 1], [bx, bz] = d.l[i], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1), q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < d.w / 2 + 0.2) { const k = deckHeight(az + dz * t) + 0.06; if (y > k - 1.3 && k > h) h = k; } } return h;
  }
  floor(x, z, y) {
    let h = this.base(x, z, y); for (const p of this.platforms) { const q = (p.bb ||= bounds(p)); if (p.y <= h || x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue; const Y = p.at ? p.at(x, z) : p.y; if (Y <= h || y < Y - 0.35) continue; if (p.c ? Math.hypot(x - p.c[0], z - p.c[1]) < p.r : inPoly(p.poly, x, z)) h = Y; } return h; // at: a ramp, whose height changes along it
  }
  // A raised floor is solid. Whoever is too low to step onto it (more than 0.35 m) is kept out of its side, so nobody
  // can end up inside a stage. Somebody set down in the middle of one is put on top. Returns the contact normal or null.
  sides(b, r) {
    if (b.x < -735) return null; let hit = null; // the flyovers are open below
    for (const p of this.platforms) {
      const q = (p.bb ||= bounds(p)); if (p.y <= b.y + RISE || b.x < q[0] - r || b.x > q[1] + r || b.z < q[2] - r || b.z > q[3] + r) continue; const Y = p.at ? p.at(b.x, b.z) : p.y; if (Y <= b.y + RISE) continue;
      let nx, nz, d, inn; if (p.c) { nx = b.x - p.c[0]; nz = b.z - p.c[1]; const l = Math.hypot(nx, nz) || 1e-6; nx /= l; nz /= l; inn = l < p.r; d = Math.abs(l - p.r); }
      else { inn = inPoly(p.poly, b.x, b.z); d = 1e9; const P = p.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const dx = P[i][0] - P[j][0], dz = P[i][1] - P[j][1], L = dx * dx + dz * dz; if (L < 1e-9) continue; const t = clamp(((b.x - P[j][0]) * dx + (b.z - P[j][1]) * dz) / L, 0, 1), ex = b.x - P[j][0] - dx * t, ez = b.z - P[j][1] - dz * t, e = Math.hypot(ex, ez); if (e < d) { d = e; if (e > 1e-5) { const s = inn ? -1 : 1; nx = (ex / e) * s; nz = (ez / e) * s; } else { const l = Math.sqrt(L); nx = dz / l; nz = -dx / l; if (inPoly(P, b.x + nx * 0.05, b.z + nz * 0.05)) { nx = -nx; nz = -nz; } } } } }
      if (inn && d > 0.5) { b.y = Y; b.vy = 0; b.air = 0; return null; } const k = inn ? d + r : r - d; if (k <= 0) continue; b.x += nx * k; b.z += nz * k; hit = [nx, nz];
    } return hit;
  }
  // What a foot or a wheel stands on: it spans a slit of up to 26 cm between two raised floors instead of dropping into it.
  tread(x, z, y) { const h = this.floor(x, z, y); if (h > y - RISE) return h; for (const [c, s] of SPAN) { const m = Math.min(this.floor(x + c, z + s, y), this.floor(x - c, z - s, y)); if (m > h + RISE) return m; } return h; }
  hump(x, z) { const cx = Math.floor(x / 12), cz = Math.floor(z / 12); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const h of this.hg.get(`${cx + i},${cz + j}`) || []) { const dx = x - h[0], dz = z - h[1], u = dx * h[2] + dz * h[3], v = dx * -h[3] + dz * h[2]; if (Math.abs(u) < 0.95 && Math.abs(v) < h[4]) return HUMP * Math.cos(((u / 0.95) * Math.PI) / 2) ** 2; } return 0; }
  wheels(x, z, y) { if (!this.bike) return this.tread(x, z, y) + this.hump(x, z); const s = Math.sin(this.b.yaw) * 0.52, c = Math.cos(this.b.yaw) * 0.52, f = this.tread(x - s, z - c, y) + this.hump(x - s, z - c), r = this.tread(x + s, z + c, y) + this.hump(x + s, z + c); this.hf = f; this.hr = r; return (f + r) / 2; }
  grad(x, z, y) { const e = 0.8, q = y + 0.4; return [(this.base(x + e, z, q) - this.base(x - e, z, q)) / (2 * e), (this.base(x, z + e, q) - this.base(x, z - e, q)) / (2 * e)].map((g) => (Math.abs(g) > 0.7 ? 0 : g)); }
  collide(b) {
    const r = this.bike ? 0.42 : 0.3, up = this.bike ? 0.3 : 0.35; let hit = this.col.resolve(b, r, b.y + up); { const s = this.sides(b, r); if (s) { hit ||= s; this.col.resolve(b, r, b.y + up); } }
    if (!this.bike && this.parked) { const p = this.parked, ux = Math.sin(p.yaw), uz = Math.cos(p.yaw), t = clamp((b.x - p.x) * ux + (b.z - p.z) * uz, -0.72, 0.72), ex = b.x - p.x - ux * t, ez = b.z - p.z - uz * t, d = Math.hypot(ex, ez), R = 0.46; if (d < R && d > 1e-5 && Math.abs(b.y - p.y) < 1) { b.x += (ex / d) * (R - d); b.z += (ez / d) * (R - d); hit ||= [ex / d, ez / d]; } }
    if (b.x < LIM[0] || b.x > LIM[2] || b.z < LIM[1] || b.z > LIM[3]) { hit = [b.x < LIM[0] ? 1 : b.x > LIM[2] ? -1 : 0, b.z < LIM[1] ? 1 : b.z > LIM[3] ? -1 : 0]; const l = Math.hypot(...hit); hit = hit.map((v) => v / l); b.x = clamp(b.x, LIM[0], LIM[2]); b.z = clamp(b.z, LIM[1], LIM[3]); this.on.edge?.(); } return hit; }
  // Keys held now. Shift is read from every key event, so a run is never lost when the page misses a key press.
  key(e, down) { const H = this.held, c = PAD[e.code] || e.code, pad = c !== e.code && e.getModifierState?.('NumLock') && /^Arrow/.test(e.key); if (down) H.add(c); else H.delete(c); if (e.shiftKey || pad) { if (!H.has('ShiftLeft') && !H.has('ShiftRight')) H.add('ShiftLeft'); } else { H.delete('ShiftLeft'); H.delete('ShiftRight'); } }
  look(dx, dy) { this.lx = this.cam === 2 || !this.bike ? this.lx - dx * 0.0052 : clamp(this.lx - dx * 0.0046, -2.9, 2.9); this.ly = clamp(this.ly - dy * 0.004, this.cam === 2 ? -1.35 : -0.75, this.cam === 2 ? 0.35 : 0.85); this.idle = 0; }
  // Park the cycle where you stand and walk off, or get back on. It stays where it was left until you come back for it,
  // unless bring is set, which fetches it to you.
  toggleBike(bring = false) {
    const b = this.b; if (b.fall || (b.air && !bring)) return;
    if (this.bike) {
      if (speed(b) > 2.6 && !bring) { this.on.fast?.(); return; }
      const free = !bring && this.stands?.nearest(b, false), rack = free && free.d < 2.4 ? free.q : null; this.bike = false; this.parked = { x: b.x, y: b.y, z: b.z, yaw: b.yaw }; if (this.ghost) this.scene.remove(this.ghost); this.ghost = new THREE.Group(); { const c = this.rider.bike.clone(true); c.traverse((o) => { if (o.isLight) o.visible = false; }); this.ghost.add(c); c.visible = true; } this.scene.add(this.ghost); this.ghost.visible = !rack; this.ghost.position.set(b.x, b.y, b.z); this.ghost.rotation.set(0, b.yaw, 0.13, 'YXZ');
const C = Math.cos(b.yaw), S = Math.sin(b.yaw), at = (a, d) => [b.x + a * C + d * S, b.z - a * S + d * C]; [b.x, b.z] = this.col.spot(b.x, b.z, [at(-0.72, 0), at(0.72, 0), at(0, 1.15), at(0, -1.15)], 0.3, b.y + 0.35); b.vx = b.vz = 0; b.steer = b.lean = b.leanV = 0;
      if (rack) { this.stands.put(rack, this.rider.rgb); this.parked = null; this.slot = null; this.on.rack?.(rack.s); }
    } else {
      const c = this.nearCycle(); if (!bring) { if (!c || c.d > 2.3) { this.on.far?.(c ? c.d : 1e4, c); return; } if (c.q) this.takeCycle(c.q); b.x = c.x; b.y = c.q ? this.floor(c.x, c.z, 0.5) : c.y; b.z = c.z; b.yaw = c.q ? c.q.h : c.yaw; this.snap = true; } this.bike = true; b.vx = b.vz = 0; if (this.ghost) this.ghost.visible = false; this.parked = null;
    }
    b.bike = this.bike; this.on.mode?.(this.bike);
  }
  // Walk away without a cycle: the next one comes from a stand.
  leaveBike() { if (!this.bike) return; this.bike = this.b.bike = false; this.parked = null; this.slot = null; if (this.ghost) this.ghost.visible = false; const b = this.b; b.vx = b.vz = b.steer = b.lean = b.leanV = 0; this.on.mode?.(false, true); }
  setRider(r) { this.rider = r; r.setView(this.cam === 1); if (this.ghost && !this.bike) { this.scene.remove(this.ghost); this.ghost = null; if (this.parked) { this.bike = true; this.toggleBike(true); } } }
  // The closest cycle to ride: the one you left, or any in a public stand.
  nearCycle() { const b = this.b, own = this.parked && { ...this.parked, d: Math.hypot(this.parked.x - b.x, this.parked.z - b.z) }, st = this.stands?.nearest(b); return own && (!st || own.d < st.d + (own.d < 2.3 ? 0.4 : 60)) ? own : st; }
  takeCycle(q) { if (this.slot && this.parked) this.stands.put(this.slot, this.rider.rgb); this.slot = q; this.stands.take(q); this.rider.setPaint(q.rgb); this.on.took?.(q.s); }
  // Get on a cycle that was not parked by you, standing at (x, z).
  mount(x, z, yaw, rgb) { const b = this.b; b.x = x; b.z = z; b.y = this.floor(x, z, 0.5); b.yaw = yaw; b.vx = b.vz = b.steer = b.lean = b.leanV = 0; this.parked = this.slot = null; if (this.ghost) this.ghost.visible = false; this.rider.setPaint(rgb); this.bike = b.bike = true; this.lx = 0; this.on.mode?.(true); }
  get away() { return this.nearCycle()?.d ?? 1e4; }
  jump() { const b = this.b; if (b.air || b.fall) return; b.vy = jumpSpeed(this.bike ? JUMP.bike : JUMP.foot); b.y += 0.013; b.air = 1e-3; this.on.jump?.(); }
  sync() { const b = this.b; this.pos.set(b.x, b.y, b.z); this.v = this.bike ? speed(b) : Math.hypot(b.vx, b.vz); U.player.value.copy(this.pos); }
  update(dt, w, life) {
    const h = this.held, T = this.touch, k = (...a) => a.some((q) => h.has(q)), b = this.b, E = this.env; let f = 0, s = 0, br = 0; if (this.enabled) { f = (k('KeyW', 'ArrowUp') ? 1 : 0) + T.pedal + Math.max(0, T.walk); br = (k('KeyS', 'ArrowDown') ? 1 : 0) + T.brake + Math.max(0, -T.walk); s = (k('KeyA', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0) - T.x; } f = clamp(f, 0, 1); br = clamp(br, 0, 1); s = clamp(s, -1, 1); const run = this.effort(dt, this.enabled && (k('ShiftLeft', 'ShiftRight') || T.run > 0), this.bike ? f > 0.05 && !b.fall : Math.hypot(s, f - br) > 0.05);
    E.wet = U.wet.value; E.rho = airDensity(w?.temp ?? 25); { const q = this.gust(w); E.wind.x = U.wind.value.x * q; E.wind.z = U.wind.value.y * q; } b.hit = 0; b.land = 0; const fell0 = b.fall; let ui;
    if (this.bike) ui = { pedal: b.fall ? 0 : f, sprint: run, brake: br, steer: s }; else { const jx = -s, jz = f - br, m = Math.min(1, Math.hypot(jx, jz)); ui = { dx: 0, dz: 0, v: m * (run ? RUN : WALK) }; if (m > 0.05) { const a = (this.camYaw ?? b.yaw) - Math.atan2(jx, jz), d = wrap(a - b.yaw), t = d * (1 - Math.exp(-dt * 10)); b.yaw += t; this.lx -= t; ui.dx = -Math.sin(b.yaw); ui.dz = -Math.cos(b.yaw); } }
    b.legs = 1; /* the bar on the screen is the only limit */ this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= SPEC.step) { this.acc -= SPEC.step; if (this.bike) stepBike(b, SPEC.step, ui, E); else stepWalk(b, SPEC.step, ui, E); }
    // people and vehicles
    const c = life?.touch(b, b.y, this.bike ? 0.42 : 0.28); if (c) { const hit = exchange(b, this.bike ? SPEC.m : 66, c, c.kind === 'ped' ? 0.05 : 0.2); if (hit > 0.4) { this.on.crash?.(hit, c.kind); if (c.kick) c.kick(c.dv[0], c.dv[1]); if (this.bike && hit > (c.kind === 'ped' ? 4.5 : c.kind === 'dog' ? 7.5 : 4)) topple(b, 1); } }
    if (b.hit > 1.2 && !c) this.on.crash?.(b.hit, 'wall'); if (b.land > 1.6) { this.on.land?.(b.land); this.shake = Math.min(0.06, b.land * 0.008); } if (!fell0 && b.fall) this.on.fall?.(b.crash);
    this.pedal = this.bike && !b.air && !b.fall ? f : 0; this.sprint = run; this.sync();
    const g = this.grad(b.x, b.z, b.y), sl = -(g[0] * Math.sin(b.yaw) + g[1] * Math.cos(b.yaw)), tp = this.bike ? Math.atan2((this.hf || 0) - (this.hr || 0), 1.04) : 0; this.slope = sl; this.pitch = lerp(this.pitch, b.air ? 0.06 : clamp(tp, -0.6, 0.6), 1 - Math.exp(-dt * 18));
    const r = this.rider, rough = b.soft && this.bike && !b.air ? Math.sin(b.odo * 7.3) * Math.min(1, Math.abs(this.v) / 5) * 0.012 : 0, tilt = this.bike ? b.lean + r.foot * 0.09 : 0; r.root.position.set(b.x, b.y + (this.bike ? b.sus * 0.6 : 0) + rough + (b.fall ? 0.12 * Math.min(1, b.fall * 5) : 0), b.z); r.root.rotation.set(this.bike ? this.pitch : 0, b.yaw, tilt, 'YXZ');
    r.pose(dt, { bike: this.bike, speed: this.v, steer: b.steer, pedal: this.pedal, sprint: run, air: b.air ? 1 : 0, fall: b.fall, skid: b.skid && ui.brake > 0.5, tilt, clip: this.bike || this.v > 0.3 || this.handy ? null : this.clip, move: !this.bike && this.handy ? [this.handy, (U.time.value * 6) / 48] : null, lookX: clamp(this.lx, -1, 1) * (this.cam === 2 ? 0 : 1), lookY: clamp(this.ly, -0.5, 0.5) * (this.cam === 2 ? 0 : 1) }); this.camera_(dt);
  }
  // Spends energy on a sprint and gives it back at rest. Returns whether you are sprinting now.
  effort(dt, want, moving) {
    const S = STAMINA, go = want && moving && !this.tired && this.energy > 0; this.energy = clamp(this.energy + (go ? -(this.bike ? S.bike : S.foot) : moving ? S.move : S.rest) * dt, 0, 1); if (go && this.energy <= 0) { this.tired = true; this.on.tired?.(); } else if (this.tired && this.energy >= S.again) { this.tired = false; this.on.rested?.(); } return go;
  }
  gust(w) { const t = U.time.value, k = w && w.wind > 0.3 ? clamp(w.gust / w.wind, 1, 3) : 1; return 0.75 + (k - 0.75) * Math.max(0, 0.5 + 0.3 * Math.sin(t * 0.31) + 0.25 * Math.sin(t * 0.83 + 2) + 0.15 * Math.sin(t * 1.9)) ** 2; }
  camera_(dt) {
    const c = this.camera, P = this.pos, b = this.b; this.idle += dt; const moving = Math.abs(this.v) > 1.2; if (this.cam !== 2 && this.bike && moving && this.idle > 1.1) { this.lx *= Math.exp(-dt * 2.2); this.ly *= Math.exp(-dt * 1.6); }
    this.rider.setView(this.cam === 1 && !this.film); const yaw = b.yaw + this.lx; this.camYaw = yaw; this.shake *= Math.exp(-dt * 7); let want = 62 + clamp(this.v - 6, 0, 8) * 1.5; if (!this.bike) want += clamp(this.v - 2.2, 0, 3) * 2.6; if (this.cam === 1) want += 8; if (c.aspect < 0.8) want += 14; if (Math.abs(c.fov - want) > 0.05) { c.fov = lerp(c.fov, want, 1 - Math.exp(-dt * 3)); c.updateProjectionMatrix(); }
    if (this.cam === 1 && !this.film) { U.fade.value = 0.9; const m = this.rider.root.matrixWorld; this.rider.root.updateMatrixWorld(true); c.position.copy(this.rider.eye).add(this.bike ? EYE : EYF).applyMatrix4(m); c.rotation.set(this.ly - (this.bike ? 0.27 : 0.03) + this.pitch * 0.6, yaw, b.lean * 0.5, 'YXZ'); if (c.near !== 0.06) { c.near = 0.06; c.updateProjectionMatrix(); } this.snap = true; return; }
    if (c.near !== 0.2) { c.near = 0.2; c.updateProjectionMatrix(); }
    const orbit = this.cam === 2, D = (orbit ? 5.4 : 4.0 + clamp(this.v, 0, 13) * 0.09) * this.dist, el = orbit ? 0.3 - this.ly : 0.23 - this.ly * 0.8, H = (this.bike ? 1.3 : 1.4) + (this.bike || b.air ? 0 : Math.sin(b.odo * 5.95) * 0.022 * clamp((this.v - 2.2) / 3, 0, 1)), cy = Math.cos(el), dir = new THREE.Vector3(Math.sin(yaw) * cy, Math.sin(el), Math.cos(yaw) * cy), t = new THREE.Vector3(P.x, P.y + H, P.z), free = this.col.ray(P.x, P.z, dir.x / (cy || 1), dir.z / (cy || 1), D * cy + 0.5, P.y + 1.4), d = Math.max(0.9, Math.min(D, (free - 0.4) / (cy || 1))), want3 = t.clone().addScaledVector(dir, d), fl = this.floor(want3.x, want3.z, want3.y); if (want3.y < fl + 0.35) want3.y = fl + 0.35;
    const q = this.snap ? 1 : 1 - Math.exp(-dt * (this.idle < 0.3 ? 22 : 11)); this.camPos.lerp(want3, q); this.camLook.lerp(t.addScaledVector(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), 0.9), this.snap ? 1 : 1 - Math.exp(-dt * 16)); this.snap = false; c.position.copy(this.camPos); c.position.y += Math.sin(U.time.value * 60) * this.shake; c.up.set(Math.cos(b.yaw) * -b.lean * 0.12, 1, Math.sin(b.yaw) * b.lean * 0.12); c.lookAt(this.camLook); c.up.set(0, 1, 0); U.fade.value = c.position.distanceTo(this.pos) - 0.4;
  }
}
const SPAN = [[0.13, 0], [0, 0.13], [0.092, 0.092], [0.092, -0.092]];
const EYE = new THREE.Vector3(0, 0.04, 0.33), EYF = new THREE.Vector3(0, 0, 0);
const bounds = (p) => (p.c ? [p.c[0] - p.r, p.c[0] + p.r, p.c[1] - p.r, p.c[1] + p.r] : p.poly.reduce((b, [x, z]) => [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], z), Math.max(b[3], z)], [1e9, -1e9, 1e9, -1e9]));
export function inPoly(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
