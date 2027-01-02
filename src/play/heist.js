// The hard mission: take a locked cycle out of Hostels 6 and 9. Guards and students look around, get suspicious,
// shout, run after you and catch you. What the coloured fan on the ground covers is exactly what that person can see.
import * as THREE from 'three';
import { U, clamp } from '../world/shared.js';
import { parkedBike, moto } from '../actors/models.js';
import { put } from '../actors/people.js';
import { Path, wrapPi } from './path.js';

const $ = (id) => document.getElementById(id), gap = (a, b, c, d) => Math.hypot(a - c, b - d), lerp = (a, b, t) => a + (b - a) * t;
const START = [594.5, 72, 0.6], DROP = [131, 150, 0.86], MOTO = [545.6, 210.6, 1.5];
export const RED = [0.5, 0.012, 0.016];
const PAINT = [[0.012, 0.32, 0.30], [0.012, 0.085, 0.30], [0.03, 0.22, 0.06], [0.05, 0.05, 0.055], [0.72, 0.42, 0.012]];
// Places in the yard where cycles are parked: middle of the row, which way the front wheels point, how many.
const RACKS = [
  { x: 552.5, z: 162.6, h: Math.PI, n: 7, l: 'inside the Hostel 9 yard' },
  { x: 519.6, z: 163.9, h: 0, n: 6, l: 'inside the Hostel 6 yard' },
  { x: 561.5, z: 184.4, h: 0, n: 6, l: 'behind Hostel 9, near the south wall' },
];
// Everybody who can see you. loop: a beat walked again and again. swing: how far somebody standing looks left and right.
// see: how far this one notices things, next to an attentive person; people who talk or read a phone notice less.
const CREW = [
  { g: 1, x: 540.4, z: 209, h: 2.77, sit: 1, swing: 0.5, moto: 1 }, { g: 1, x: 541, z: 220.9, h: -0.35, sit: 1, swing: 0.4 },
  { g: 1, x: 538.5, z: 220.9, h: 0, swing: 0.9 }, { g: 1, x: 536.7, z: 57, h: 0, swing: 1 },
  { g: 1, loop: [[536, 200], [536, 171], [545, 158], [557, 156], [557, 146], [545, 143], [536, 150]] },
  { g: 1, loop: [[536.5, 122], [536.5, 160], [526, 165.5], [515, 166], [526, 165.5], [536.5, 158], [537, 134]] },
  { g: 1, loop: [[546, 192], [572, 191], [584.5, 174], [584.6, 150], [575, 137], [584.6, 150], [584.5, 174], [572, 191]] },
  { k: 'm1', x: 548.9, z: 150.4, h: 1.2, swing: 0.25, c: 'talk', tint: 0, see: 0.7 }, { k: 'm4', x: 547.5, z: 149.9, h: -1.95, swing: 0.25, c: 'talk', tint: 1, see: 0.7 },
  { k: 'm2', x: 531.6, z: 180.2, h: -1.5, swing: 0.5, c: 'phone', tint: 2, see: 0.5 },
  { k: 'm3', loop: [[534.6, 196], [534.6, 126], [534.6, 196]], tint: 3 },
  { k: 'm2', x: 527.5, z: 171.4, h: -2.2, swing: 1, c: 'idle', tint: 4 },
];
const TINT = [[1.3, 0.5, 0.35], [0.5, 0.8, 1.3], [1.2, 1.15, 1.05], [0.5, 1.05, 0.7], [1.25, 0.85, 0.3]];
const SAY = {
  guard: ['Hey! Stop right there!', 'You! What are you doing here?', 'Stop! I can see you!'], student: ['Guard! Somebody is at the cycles!', 'Hey, who are you? Guard!'],
  thief: ['Stop that cycle!', 'Thief! Close the gate!'], lost: ['Where did that one go?', 'Gone. I will keep my eyes open.'], what: ['Who is there?', 'Hm? What was that?'],
};
const any = (l) => l[Math.floor(Math.random() * l.length)];

// Free ground in and around the yard, one metre to a cell, for everybody who walks or runs there.
class Yard {
  constructor(col) {
    Object.assign(this, { X: 470, Z: 40, W: 172, H: 196 }); const n = this.W * this.H; this.free = new Uint8Array(n); this.from = new Int32Array(n); this.q = new Int32Array(n); this.seen = new Int32Array(n); this.tick = 0;
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { const x = this.X + i + 0.513, z = this.Z + j + 0.487, o = { x, z }; col.resolve(o, 0.54, 0.35); /* wider than half a cell, so no thin wall slips between two cells */ this.free[j * this.W + i] = gap(o.x, o.z, x, z) < 0.01 ? 1 : 0; }
  }
  cell(x, z) { const i = Math.floor(x - this.X), j = Math.floor(z - this.Z); return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i; }
  has(x, z) { return this.cell(x, z) >= 0; }
  near(x, z) { const i0 = clamp(Math.floor(x - this.X), 0, this.W - 1), j0 = clamp(Math.floor(z - this.Z), 0, this.H - 1); for (let r = 0; r < 7; r++) { let b = -1, m = 1e9; for (let j = Math.max(0, j0 - r); j <= Math.min(this.H - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(this.W - 1, i0 + r); i++) { const k = j * this.W + i; if (!this.free[k]) continue; const d = (this.X + i + 0.5 - x) ** 2 + (this.Z + j + 0.5 - z) ** 2; if (d < m) { m = d; b = k; } } if (b >= 0) return b; } return -1; }
  clear(ax, az, bx, bz) { const n = Math.ceil(gap(ax, az, bx, bz) / 0.4); for (let i = 1; i <= n; i++) { const c = this.cell(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n); if (c < 0 || !this.free[c]) return false; } return true; }
  // Shortest way on foot from a to b, as a few straight pieces.
  route(ax, az, bx, bz) {
    const s = this.near(bx, bz), e = this.near(ax, az), W = this.W; if (s < 0 || e < 0) return null; const T = ++this.tick, { q, from, seen, free } = this; let a = 0, b = 0; q[b++] = s; seen[s] = T; from[s] = -1;
    while (a < b && seen[e] !== T) { const c = q[a++], i = c % W; for (const [d, di] of [[-1, -1], [1, 1], [-W, 0], [W, 0], [-W - 1, -1], [-W + 1, 1], [W - 1, -1], [W + 1, 1]]) { const n = c + d, ni = i + di; if (ni < 0 || ni >= W || n < 0 || n >= free.length || !free[n] || seen[n] === T) continue; if (di && Math.abs(d) > 1 && (!free[c + di] || !free[c + d - di])) continue; seen[n] = T; from[n] = c; q[b++] = n; } }
    if (seen[e] !== T) return null; const P = [], at = (c) => [this.X + (c % W) + 0.5, this.Z + Math.floor(c / W) + 0.5]; for (let c = e; c >= 0; c = from[c]) P.push(at(c)); const o = [[ax, az]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 24); while (j > i + 1 && !this.clear(P[i][0], P[i][1], P[j][0], P[j][1])) j--; o.push(P[j]); i = j; } return o;
  }
}

const mark = (t, fill) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.font = '700 84px Khand, Hind, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = 'rgba(9,22,56,.92)'; g.strokeText(t, 48, 54); g.fillStyle = fill; g.fillText(t, 48, 54); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }); };
const RAYS = 14;

export class Heist {
  constructor(play) { this.p = play; this.on = false; this.list = []; play.life.extras.push(this); }
  build() {
    if (this.yard) return; const P = this.p, S = P.scene; this.yard = new Yard(P.col); this.o = new THREE.Group(); S.add(this.o);
    this.racks = RACKS.map((r) => { const o = new THREE.InstancedMesh(parkedBike(), P.vm, r.n), q = []; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (let i = 0; i < r.n; i++) { const a = (i - (r.n - 1) / 2) * 0.82; q.push({ x: r.x + Math.cos(r.h) * a, z: r.z - Math.sin(r.h) * a, body: P.col.post(r.x + Math.cos(r.h) * a, r.z - Math.sin(r.h) * a, 0.3, -9) }); o.setColorAt(i, new THREE.Color(1, 1, 1)); } this.o.add(o); return { ...r, o, q }; });
    for (const a of this.racks) for (const q of a.q) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const c = this.yard.cell(q.x + i * 0.5, q.z + j * 0.7); if (c >= 0) this.yard.free[c] = 0; }
    this.bike = new THREE.Mesh(moto(false), P.vm); this.bike.castShadow = true; this.o.add(this.bike); this.bike.rotation.order = 'YXZ'; this.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, map: glow() })); this.lamp.position.set(0, 0.95, -0.75); this.lamp.scale.setScalar(0.9); this.bike.add(this.lamp);
    const n = CREW.length * RAYS * 3, g = new THREE.BufferGeometry(); this.fp = new Float32Array(n * 3); this.fc = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.fp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.fc, 4).setUsage(THREE.DynamicDrawUsage)); this.fan = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); this.fan.frustumCulled = false; this.fan.renderOrder = 4; this.o.add(this.fan);
    this.mk = [mark('?', '#ffd21f'), mark('!', '#ff5a36')]; this.sp = CREW.map(() => { const s = new THREE.Sprite(this.mk[0]); s.scale.setScalar(0.62); s.renderOrder = 9; s.visible = false; this.o.add(s); return s; });
    this.beats = CREW.map((c) => c.loop && new Path(c.loop.flatMap((a, i) => { const b = c.loop[(i + 1) % c.loop.length], r = this.yard.route(a[0], a[1], b[0], b[1]) || [a, b]; return i ? r.slice(1) : r; }))); // each beat follows free ground
  }
  // ---------- begin and end ----------
  start(R, seed = Math.random()) {
    this.build(); const P = this.p, me = P.player; this.clear(); this.R = R; this.on = true; this.o.visible = true; this.rgb0 = me.rider.rgb; P.goTo(START[0], START[1], START[2], true); me.leaveBike(); me.energy = 1; me.tired = false; R.ck = [...START, false];
    this.hid = []; const L = P.life; for (const c of CREW) { if (!c.g || c.loop) continue; for (const o of [...L.sitters, ...L.guards]) if (gap(o.x, o.z, c.x, c.z) < 0.9) { o.off = true; if (o.post) o.post[3] = -9; this.hid.push(o); } }
    this.list = CREW.map((c, i) => { const B = this.beats[i], s = B ? ((seed * 7.3 + i * 0.37) % 1) * B.L : 0, q = B ? B.at(s) : null, old = this.hid.find((o) => c.x && gap(o.x, o.z, c.x, c.z) < 0.9); return { ...c, i, B, s, x: q ? q[0] : c.x, z: q ? q[1] : c.z, h0: old ? old.h0 ?? old.h : c.h, h: q ? Math.atan2(-q[2], -q[3]) : c.h, home: [c.x, c.z], k: c.k || 'guard', sp: c.g ? 1.35 : 1.15, run: c.g ? 4.3 : 4.5, wind: c.g ? 12 : 7, mode: 'post', n: 0, t: 0, rest: 0, v: 0, ph: i * 7, sw: i * 1.7 + seed * 9, c: 'idle', c0: 'idle', bl: 1, s0: 0.97 + (i % 4) * 0.02, tone: c.tint === undefined ? null : TINT[c.tint] }; });
    const r = (this.rack = this.racks[Math.floor(seed * 2.9999)]), k = (this.slot = 1 + Math.floor(seed * 977) % (r.n - 2)); for (const a of this.racks) { a.q.forEach((q, i) => { const hot = a === r && i === k; a.o.setColorAt(i, new THREE.Color(...(hot ? RED : PAINT[(i * 2 + a.n) % 5]))); this.stand(a, i, true); }); a.o.instanceColor.needsUpdate = true; }
    const q = r.q[k]; this.goal = [q.x, q.z]; this.out = [q.x + Math.sin(r.h) * 1.55, q.z + Math.cos(r.h) * 1.55]; Object.assign(this, { stage: 'in', T: 0, seen: 0, hunt: 0, wanted: false, lock: null, m: { x: MOTO[0], z: MOTO[1], h: MOTO[2], v: 0, on: false, lean: 0 }, free: 0, text: '', beat: 0 }); this.park();
    $('card').hidden = true; this.beam = P.mark(q.x, q.z, 1.1, 9); P.setGuide(null); this.say_(`The red cycle is ${r.l}. The wall is open on this side. Stay out of sight`); $('tkt').hidden = false; $('tkb').hidden = false; R.tick = (dt) => this.tick(dt);
  }
  stand(a, i, full) { const q = a.q[i], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, a.h, 0.1, 'YXZ')).setPosition(q.x, full ? 0.03 : -9, q.z); a.o.setMatrixAt(i, m); a.o.instanceMatrix.needsUpdate = true; q.body[3] = full ? 1.1 : -9; }
  park() { const m = this.m; this.bike.position.set(m.x, 0.03, m.z); this.bike.rotation.set(0, m.h, m.on ? m.lean : 0.12); this.lamp.visible = m.on && U.night.value > 0.4; }
  // Everything back as it was. keep: the red cycle stays under you for the last talk.
  clear(keep) {
    if (!this.on && !this.rgb0) return; const me = this.p.player; if (this.on) { this.on = false; this.o.visible = false; this.list = []; this.hid.forEach((o) => { o.off = false; if (o.post) o.post[3] = 1.7; }); this.racks.forEach((a) => a.q.forEach((q) => { q.body[3] = -9; })); this.openLock(false); $('tkb').hidden = $('tkt').hidden = true; $('hunt').className = ''; me.handy = null; }
    if (!keep) this.own();
  }
  own() { const me = this.p.player; if (!this.rgb0) return; me.rider.setPaint(this.rgb0); this.rgb0 = null; if (!me.bike && !me.parked) me.toggleBike(true); }
  say_(t) { if (this.text !== t) { this.text = t; $('tk2').textContent = t; } }
  // ---------- seeing ----------
  reach(w) { const n = U.night.value, r = (w.g ? lerp(24, 17, n) : lerp(16, 11.5, n)) * (w.mode === 'post' ? w.see || 1 : 1); return [w.mode === 'chase' ? r * 1.1 : r, w.mode === 'chase' ? 1.75 : w.g ? 0.92 : 1.02]; } // how far, and half the angle
  sees(w, x, z) {
    const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), [far, half] = this.reach(w); if (d > far) return 0; if (d > 1.7 && Math.abs(wrapPi(Math.atan2(-dx, -dz) - w.h - (w.look || 0))) > half) return 0;
    return d < 0.6 || this.p.col.ray(w.x, w.z, dx / d, dz / d, d, 1.4) >= d - 0.05 ? d : 0;
  }
  noise(x, z, r, k = 0.5) { for (const w of this.list) if (w.mode !== 'chase' && !w.gone && gap(w.x, w.z, x, z) < r) { w.n = Math.max(w.n, k); w.last = [x, z]; if (w.mode === 'post' || w.mode === 'back') this.turn(w); } }
  turn(w) { w.mode = 'look'; w.t = 0; w.path = null; if (!w.told) { w.told = 1; this.p.sound.hit('huh', 1 / (1 + gap(w.x, w.z, this.p.player.pos.x, this.p.player.pos.z) * 0.06)); } }
  alarm(w, by) {
    const P = this.p, me = P.player.pos, got = this.stage === 'ride', go = (o) => { o.mode = 'chase'; o.t = -0.8; o.lost = 0; o.n = 1; o.last = [me.x, me.z]; o.path = null; }; go(w); // a moment to shout, then he runs
    if (!this.hunt) { this.seen++; P.sound.hit(w.g ? 'whistle' : 'shout'); P.hush(); P.speak([w.g ? 'Guard' : 'Student', any(got ? SAY.thief : w.g ? SAY.guard : SAY.student)]); } this.hunt = 1; void by;
    /* the others run to where you were seen */
    for (const o of this.list) if (o !== w && !o.gone && o.mode !== 'chase' && gap(o.x, o.z, w.x, w.z) < (o.g ? 32 : 9)) { if (this.sees(o, me.x, me.z)) { go(o); o.t = -0.9; } else { o.mode = 'check'; o.t = 0; o.quick = 1; o.n = Math.max(o.n, 0.5); o.last = [me.x, me.z]; o.path = null; } } if (got && !this.m.done) this.wanted = true;
  }
  // ---------- moving ----------
  go(w, x, z, v, dt) {
    const Y = this.yard, d = gap(w.x, w.z, x, z); w.re = (w.re || 0) - dt; if (!w.path || w.re < 0) { w.re = 0.45 + w.i * 0.013; w.path = d < 30 && Y.clear(w.x, w.z, x, z) ? [[w.x, w.z], [x, z]] : Y.route(w.x, w.z, x, z); w.at = 1; } const R = w.path; if (!R || w.at >= R.length) { this.ease(w, 0, dt); return d < 1.2 || !R; }
    const q = R[w.at], dx = q[0] - w.x, dz = q[1] - w.z, L = Math.hypot(dx, dz); if (L < 0.35) { w.at++; return w.at >= R.length; } this.ease(w, v, dt); const s = Math.min(L, w.v * dt), h = Math.atan2(-dx, -dz); w.x += (dx / L) * s; w.z += (dz / L) * s; w.h += wrapPi(h - w.h) * Math.min(1, dt * 7); w.look = (w.look || 0) * (1 - Math.min(1, dt * 4)); return false;
  }
  ease(w, v, dt) { w.v += clamp(v - w.v, -9 * dt, 4.2 * dt); if (!v && w.v < 0.05) w.v = 0; }
  face(w, x, z, dt, k = 5) { w.h += wrapPi(Math.atan2(w.x - x, w.z - z) - w.h) * Math.min(1, dt * k); }
  routine(w, dt) {
    w.sw += dt; if (w.B) { if (w.rest > 0) { w.rest -= dt; w.look = Math.sin(w.sw * 1.5) * 0.95; this.ease(w, 0, dt); return; } this.ease(w, w.sp, dt); const a = w.s; w.s = (w.s + w.v * dt) % w.B.L; if (Math.floor(a / 31) !== Math.floor(w.s / 31)) w.rest = w.g ? 2.6 : 1.2; const q = w.B.at(w.s); w.x = q[0]; w.z = q[1]; w.h += wrapPi(Math.atan2(-q[2], -q[3]) - w.h) * Math.min(1, dt * 4); w.look = Math.sin(w.sw * 0.8) * 0.4; return; }
    this.ease(w, 0, dt); w.h += wrapPi(w.h0 - w.h) * Math.min(1, dt * 3); w.look = Math.sin(w.sw * 0.42) * w.swing;
  }
  watch(w, dt) {
    if (w.gone) return; const P = this.p, me = P.player, p = me.pos, d = gap(w.x, w.z, p.x, p.z), on = this.stage !== 'end', vis = on && this.sees(w, p.x, p.z), fast = Math.abs(me.v) > 3, got = this.stage === 'ride', [far] = this.reach(w);
    if (vis) { const r = (w.g ? lerp(3, 0.62, vis / far) : lerp(2.1, 0.42, vis / far)) * (fast ? 1.35 : 1) * (got ? 1.5 : 1) * (this.stage === 'lock' ? 1.4 : 1) * (this.hunt ? 1.6 : 1); w.n = Math.min(1.1, w.n + r * dt); w.last = [p.x, p.z]; } else w.n = Math.max(0, w.n - (w.mode === 'post' || w.mode === 'back' ? 0.3 : 0.12) * dt);
    if (on && !vis && fast && !got && d < 8.5 && w.mode !== 'chase') { w.n = Math.min(0.75, w.n + 0.9 * dt); w.last = [p.x, p.z]; } // running feet are heard
    if (w.mode !== 'chase' && w.n >= 1 && vis) this.alarm(w);
    if (w.mode === 'post') { this.routine(w, dt); if (w.n > 0.32) this.turn(w); }
    else if (w.mode === 'look') { w.t += dt; w.look = (w.look || 0) * (1 - Math.min(1, dt * 4)); if (w.last) this.face(w, ...w.last, dt); this.ease(w, 0, dt); if (w.t > 1.5 && w.g && w.n > 0.42) { w.mode = 'check'; w.t = 0; w.path = null; if (d < 26) P.speak(['Guard', any(SAY.what)]); } else if (w.t > 3.2) { w.mode = 'back'; w.path = null; } }
    else if (w.mode === 'check') { w.t += dt; if (this.go(w, ...w.last, w.quick ? 3.4 : 1.9, dt) || w.t > 14) { w.mode = 'search'; w.t = 0; w.quick = 0; } }
    else if (w.mode === 'chase') {
      w.t += dt; w.lost = vis ? 0 : w.lost + dt; if (w.t < 0) { this.face(w, p.x, p.z, dt, 8); this.ease(w, 0, dt); return; } const knows = w.lost < 0.9, tx = knows ? p.x : w.last[0], tz = knows ? p.z : w.last[1], v = w.run * (w.t < w.wind ? 1 : 0.74), there = this.go(w, tx, tz, v, dt); if (d < (me.bike ? 1.12 : 0.88) && !P.col.crosses(w.x, w.z, p.x, p.z, 0.5)) { this.caught(w); return; }
      if (!knows && (there || w.lost > 6)) { w.mode = 'search'; w.t = 0; w.n = 0.35; } if (w.t > (w.g ? 20 : 11) || !this.yard.has(p.x, p.z)) { w.far = (w.far || 0) + dt; if (w.far > 1.5) { w.far = 0; w.mode = 'search'; w.t = 2; w.n = 0; } }
    } else if (w.mode === 'search') { w.t += dt; this.ease(w, 0, dt); w.look = Math.sin(w.t * 1.9) * 1.25; if (w.t > 4.5) { w.mode = 'back'; w.path = null; w.told = 0; if (d < 30 && w.g && !this.said) { this.said = 1; P.speak(['Guard', any(SAY.lost)]); } } }
    else if (w.mode === 'back') { const q = w.B ? w.B.at(w.s) : w.home; if (this.go(w, q[0], q[1], w.sp * 1.15, dt) || gap(w.x, w.z, q[0], q[1]) < 0.5) { w.mode = 'post'; w.told = 0; w.x = q[0]; w.z = q[1]; } else if (w.n > 0.5) this.turn(w); }
    for (const o of this.list) if (o !== w && !o.gone) { const e = gap(o.x, o.z, w.x, w.z); if (e < 0.6 && e > 0.01 && (w.mode === 'chase' || w.mode === 'check')) { w.x += ((w.x - o.x) / e) * (0.6 - e) * 0.5; w.z += ((w.z - o.z) / e) * (0.6 - e) * 0.5; } }
  }
  // ---------- the lock: three pins, press while the light is on green ----------
  openLock(on) { $('lock').hidden = !on; if (!on) { this.lock = null; this.p.player.handy = null; } }
  pin() { const L = this.lock, w = [0.2, 0.165, 0.135][L.k]; L.w = w; L.a = 0.12 + Math.random() * (0.76 - w); L.sp = [0.8, 1, 1.25][L.k]; const z = $('lkz').style; z.left = `${L.a * 100}%`; z.width = `${w * 100}%`; $('lkn').textContent = `${L.k} of 3`; }
  lockStart() { const me = this.p.player, b = me.b; this.lock = { k: 0, x: 0, dir: 1, px: b.x, pz: b.z, wait: 0.35 }; b.yaw += wrapPi(Math.atan2(b.x - this.goal[0], b.z - this.goal[1]) - b.yaw); b.vx = b.vz = 0; me.handy = 'start'; $('lock').hidden = false; $('lock').className = ''; this.stage = 'lock'; this.pin(); this.say_('Press when the light is on green. A miss makes noise'); }
  press() {
    const L = this.lock, P = this.p; if (!L || L.wait > 0) return; const ok = L.x >= L.a - 0.012 && L.x <= L.a + L.w + 0.012; $('lock').className = ok ? 'ok' : 'no'; if (!ok) { L.wait = 0.75; P.sound.hit('clank'); this.noise(this.goal[0], this.goal[1], 12, 0.55); this.pin(); return; }
    P.sound.hit('clink'); L.wait = 0.28; if (++L.k < 3) { this.pin(); this.noise(this.goal[0], this.goal[1], 4.5, 0.35); return; } this.openLock(false); this.take();
  }
  take() {
    const P = this.p, me = P.player, r = this.rack; this.stand(r, this.slot, false); me.mount(this.out[0], this.out[1], r.h + Math.PI, RED); P.sound.hit('points'); this.stage = 'ride'; this.R.act = null; P.unmark(); this.beam = P.mark(DROP[0], DROP[1], 3, 22); P.guideTo('Ujjwal at Spice Square', DROP[0], DROP[1]); const u = P.cast.get('ujjwal'); u.busy = true; u.put(DROP[0], DROP[1], DROP[2]); P.banner('You have the cycle', 'Ride!');
  }
  caught(w, moto) {
    const P = this.p, me = P.player, R = this.R; if (this.stage === 'end') return; this.stage = 'end'; this.openLock(false); R.act = null; me.enabled = false; me.held.clear(); Object.assign(me.touch, { pedal: 0, run: 0, walk: 0, x: 0 }); me.b.vx *= 0.1; me.b.vz *= 0.1; P.hush(); P.sound.hit('fail'); if (w) { w.v = 0; w.mode = 'got'; } const g = !w || w.g; P.speak([g ? 'Guard' : 'Student', g ? 'Got you! Come with me.' : 'Got you! Guard, over here!']); let t = 1.7; $('hunt').className = 'on';
    R.tick = (dt) => { t -= dt; me.b.vx *= 0.8; me.b.vz *= 0.8; if (w) { this.face(w, me.pos.x, me.pos.z, dt, 9); w.look = 0; w.v = 0; } if (t < 0) { P.hush(); P.fail(moto ? 'The guard on the motorbike caught you.' : w ? (w.g ? 'A guard caught you.' : 'A student caught you and called the guard.') : 'The guard at the crossing stopped you.'); } };
  }
  // ---------- the guard with the motorbike ----------
  motor(dt) {
    const m = this.m, P = this.p, me = P.player, p = me.pos; if (!m.on) { if (!this.wanted || m.done) return; const g = this.list[0]; if (g.mode === 'got') return; g.mode = 'run'; g.t += dt; if (this.go(g, m.x, m.z, 4.9, dt) || gap(g.x, g.z, m.x, m.z) < 1.3) { m.on = true; g.gone = true; m.re = 0; m.hid = 0; P.speak(['Guard', 'I am coming on the motorbike!']); P.sound.hit('whistle', 0.6); } return; }
    const d = gap(m.x, m.z, p.x, p.z), dx = (p.x - m.x) / (d || 1), dz = (p.z - m.z) / (d || 1), clr = d < 0.5 || P.col.ray(m.x, m.z, dx, dz, d, 0.5) >= d - 0.1, saw = d < 75 && (d < 0.5 || P.col.ray(m.x, m.z, dx, dz, d, 1.4) >= d - 0.1); m.hid = saw ? 0 : m.hid + dt; let tx, tz;
    if (clr && d < 24) { tx = p.x; tz = p.z; m.path = null; } else { if ((m.re -= dt) < 0 || !m.path) { m.re = 1.1; const r = P.map.route(m.x, m.z, p.x, p.z); m.path = r && r.length > 1 ? new Path(r.length > 2 ? r.slice(1) : r) : null; m.s = m.path ? m.path.along(m.x, m.z)[0] : 0; } if (m.path) { m.s = Math.max(m.s, m.path.along(m.x, m.z, m.s)[0]); [tx, tz] = m.path.at(m.s + 5 + m.v * 0.45, 0.9); } else { tx = p.x; tz = p.z; } }
    const t = wrapPi(Math.atan2(m.x - tx, m.z - tz) - m.h), soft = me.env.soft(m.x, m.z) > 0.6, want = clamp(12 - Math.abs(t) * 5.5, 2.6, 12) * (soft ? 0.72 : 1); m.v += clamp(want - m.v, -9 * dt, 4.2 * dt); m.h += clamp(t, -1, 1) * Math.min(1, dt * 3.6); m.lean += (clamp(t * m.v * 0.09, -0.45, 0.45) - m.lean) * Math.min(1, dt * 5); m.x -= Math.sin(m.h) * m.v * dt; m.z -= Math.cos(m.h) * m.v * dt; P.col.resolve(m, 0.45, 0.35); m.d = d; if ((m.put = (m.put || 0) - dt) < 0) { m.put = 0.1; P.sound.hit('putt', clamp(1.4 / (1 + d * 0.09), 0, 1)); }
    if (d < 1.75) { this.caught(null, true); return; } if (d > 150 || (m.hid > 7 && d > 62)) { m.on = false; m.done = true; this.wanted = false; P.sound.hit('points', 0.6); P.toast('You lost the guard'); m.x = MOTO[0]; m.z = MOTO[1]; m.h = MOTO[2]; m.v = 0; this.list[0].gone = false; this.list[0].mode = 'post'; this.list[0].x = this.list[0].home[0]; this.list[0].z = this.list[0].home[1]; }
  }
  // ---------- every frame ----------
  tick(dt) {
    const P = this.p, me = P.player, p = me.pos, R = this.R; this.T += dt; P.clock_(this.T); $('tkt').className = ''; for (const w of this.list) { if (w === this.list[0] && this.wanted && !this.m.done) continue; this.watch(w, dt); if (this.stage === 'end') { this.show(); return; } } this.motor(dt); this.park(); if (this.stage === 'end') { this.show(); return; }
    const run = this.list.some((w) => w.mode === 'chase') || this.m.on; if (run) this.free = 0; else if ((this.free += dt) > 3.5 && this.hunt) { this.hunt = 0; this.said = 0; if (this.stage !== 'ride') P.toast('They lost you. Be careful now'); }
    if (run && (this.beat -= dt) < 0) { this.beat = 0.62; P.sound.hit('heart'); }
    if (this.stage === 'ride') {
      if (me.bike ? me.rider.rgb !== RED : !me.parked) { P.fail('You left the red cycle behind.'); return; } const d = gap(p.x, p.z, DROP[0], DROP[1]); this.beam.o.visible = d > 11; const hot = this.m.on && this.m.d < 45, post = this.wanted && P.life.guards.some((g) => !g.off && gap(g.x, g.z, p.x, p.z) < 1.5); if (post) { this.caught(null); return; }
      this.say_(hot && d < 40 ? 'Not with the guard behind you. Lose him first' : this.m.on ? `The guard is ${Math.round(this.m.d)} m behind you. Sprint, then hide behind buildings` : this.wanted || run ? 'They saw you! Get out of the yard' : 'Take the red cycle to Ujjwal at Spice Square'); if (d < 4.2 && me.bike && !hot) this.win();
    } else {
      const d = gap(p.x, p.z, this.goal[0], this.goal[1]), near = d < 1.75 && !me.bike; if (this.lock) { const L = this.lock; if (gap(p.x, p.z, L.px, L.pz) > 0.45 || this.hunt) { this.openLock(false); this.stage = 'in'; } else { if (L.wait > 0) { if ((L.wait -= dt) <= 0) $('lock').className = ''; } else { L.x += L.dir * L.sp * dt; if (L.x > 1) { L.x = 1; L.dir = -1; } if (L.x < 0) { L.x = 0; L.dir = 1; } } $('lkv').style.left = `${L.x * 100}%`; } }
      this.beam.o.visible = d > 6; R.act = this.lock ? { t: 'Turn the key', f: () => this.press() } : near && !run ? { t: 'Open the lock', f: () => this.lockStart() } : null; if (!this.lock) this.say_(run ? 'They saw you! Run, get behind a building and hide' : near ? 'Open the lock' : this.T < 9 ? this.text : 'Get to the red cycle. Stay out of the coloured areas');
    }
    this.show();
  }
  show() { const n = this.list.reduce((m, w) => Math.max(m, w.gone ? 0 : w.mode === 'chase' ? 1 : w.n), this.m.on ? 1 : 0), e = $('tkb'); e.firstElementChild.style.width = `${clamp(n, 0, 1) * 100}%`; e.className = n >= 1 ? 'hot' : n > 0.32 ? 'mid' : ''; $('hunt').className = this.stage === 'end' || n >= 1 ? 'on' : ''; }
  win() { const P = this.p, R = this.R; R.res = { win: true, t: Math.round(this.T), ghost: this.seen === 0 }; R.tick = null; this.stage = 'end'; P.setGuide(null); this.clear(true); P.sound.hit('points'); P.step(); }
  // ---------- drawing, called with the rest of the crowd ----------
  crowd(dt, L, pos, hour, rain, near) {
    if (!this.on) return; const S = this; let v = 0; const P = this.fp, C = this.fc, fans = this.stage !== 'end'; this.list.forEach((w, i) => {
      const s = this.sp[i]; if (w.gone) { s.visible = false; return; } const D = gap(w.x, w.z, pos.x, pos.z), av = w.g ? L.gav : L.av[w.k], sit = w.sit && w.mode === 'post' && w.v < 0.1, c = sit ? 'sit' : w.v > 2.6 ? 'run' : w.v > 0.15 ? 'walk' : w.mode === 'post' && !w.B && w.c !== undefined ? CREW[i].c || 'idle' : w.g ? 'look' : 'idle', A = av.at[c]; if (c !== w.c) { w.c0 = w.c; w.p0 = w.ph; w.c = c; w.bl = 0; if (c === 'run' || c === 'walk') w.ph = 0; }
      w.bl = Math.min(1, w.bl + dt / 0.22); w.ph += c === 'run' || c === 'walk' ? ((w.v * dt) / (A.travel * w.s0)) * A.n : dt * A.fps; if (D < 190) { const y = sit ? 0.015 : 0.05, m = L.mat(w.x, y, w.z, w.h + (w.v > 0.15 || sit ? 0 : (w.look || 0) * 0.75), w.s0); put(av, D < near * 1.2 ? 0 : 1, m, [c, w.ph], w.bl < 1 && av.at[w.c0] ? [w.c0, w.p0, 1 - w.bl] : null, w.tone); if (c === 'phone' && D < 60) L.hold(av, m, c, w.ph); }
      const hot = w.mode === 'chase' || w.mode === 'got', q = hot ? 1 : w.n; s.visible = D < 70 && (hot || w.n > 0.12); if (s.visible) { s.material = S.mk[hot ? 1 : 0]; s.position.set(w.x, (sit ? 1.5 : 2.08) + Math.sin(S.T * 6) * 0.03, w.z); s.scale.setScalar((hot ? 0.8 : 0.34 + w.n * 0.4) * clamp(D / 14, 1, 2.4)); }
      if (!fans || D > 62 || (v + RAYS) * 3 > P.length / 3) return; const [far, half] = S.reach(w), a0 = w.h + (w.look || 0), red = hot ? 1 : clamp((w.n - 0.3) / 0.7, 0, 1), cr = 1, cg = lerp(0.86, 0.16, red), cb = lerp(0.32, 0.05, red), al = hot ? 0.07 : lerp(0.2, 0.28, red), rim = hot ? 0.19 : lerp(0.34, 0.4, red); let px = 0, pz = 0; for (let k = 0; k <= RAYS; k++) { const a = a0 - half + (2 * half * k) / RAYS, dx = -Math.sin(a), dz = -Math.cos(a), r = S.p.col.ray(w.x, w.z, dx, dz, far, 1.4), x = w.x + dx * r, z = w.z + dz * r; if (k) { const o = v * 9, u = v * 12; P[o] = w.x; P[o + 1] = 0.16; P[o + 2] = w.z; P[o + 3] = px; P[o + 4] = 0.16; P[o + 5] = pz; P[o + 6] = x; P[o + 7] = 0.16; P[o + 8] = z; for (let e = 0; e < 3; e++) { C[u + e * 4] = cr; C[u + e * 4 + 1] = cg; C[u + e * 4 + 2] = cb; C[u + e * 4 + 3] = e ? rim : al; } v++; } px = x; pz = z; }
    });
    const g = this.fan.geometry; g.setDrawRange(0, v * 3); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; if (this.m.on) { const m = this.m; put(L.gav, gap(m.x, m.z, pos.x, pos.z) < near * 1.2 ? 0 : 1, L.mat(m.x, 0.03, m.z, m.h, 1), ['scoot', this.T * 6], null); }
  }
  // Nobody can be walked through; bumping into somebody is a sure way to be noticed.
  touch(pos, r) { if (!this.on || this.stage === 'end') return null; for (const w of this.list) { if (w.gone) continue; const dx = pos.x - w.x, dz = pos.z - w.z, d = Math.hypot(dx, dz), R = r + 0.25; if (d < R && d > 1e-4) { const n = [dx / d, dz / d]; pos.x += n[0] * (R - d); pos.z += n[1] * (R - d); w.n = 1.1; w.last = [pos.x, pos.z]; return { n, v: [0, 0], m: 62, o: w, kind: 'ped', kick() {} }; } } return null; }
  // For the small map: where each one is and where he looks.
  get foes() { if (!this.on) return null; const o = this.list.filter((w) => !w.gone).map((w) => { const [r, a] = this.reach(w); return { x: w.x, z: w.z, h: w.h + (w.look || 0), r, a, n: w.mode === 'chase' ? 1 : w.n, g: w.g }; }); if (this.m.on) o.push({ x: this.m.x, z: this.m.z, h: this.m.h, r: 0, a: 0, n: 1, g: 1, moto: 1 }); return o; }
}
const glow = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 1, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,240,200,.6)'); q.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
