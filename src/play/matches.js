// Students playing on the courts in the evening (and a few early in the morning). Ball flights are simple arcs between
// players; every hit is timed so that the arm, racket or foot meets the ball.
import * as THREE from 'three';
import { quality, mulberry, clamp, lerp } from '../world/shared.js';
import { put } from '../actors/people.js';
import { MOVES, moveTime } from '../actors/rig.js';
import { ball, racketGeo, batGeo, gearMat } from './gear.js';

// Hours of play, Jaipur time: [from, to]
export const HOURS = { tennis: [[16, 20.5]], volley: [[16.5, 20.5]], basket: [[6.5, 8], [16.8, 21]], football: [[6, 7.5], [16.2, 20.8]], cricket: [[15.5, 20.6]], nets: [[15, 18.3]], kabaddi: [[17, 20]] };
export const playing = (t, hr) => (HOURS[t] || []).some(([a, b]) => hr >= a && hr < b);
const SHIRT = [[1.35, 0.35, 0.25], [0.2, 0.5, 1.25], [1.35, 1.3, 1.2], [1.3, 0.85, 0.12], [0.15, 0.75, 0.4], [0.28, 0.3, 0.36], [0.9, 0.3, 0.75], [0.35, 1.0, 1.1]], M = ['m1', 'm2', 'm3', 'm4'], F = ['f1', 'f2', 'f3'];
const wrapPi = (a) => ((a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI;

export class Court { // local frame of a court: x across, z along, the way it is drawn on the ground
  constructor(c) { const a = (c.r * Math.PI) / 180; Object.assign(this, { c, a, C: Math.cos(a), S: Math.sin(a) }); }
  w(x, z) { return [this.c.x + x * this.C - z * this.S, this.c.z + x * this.S + z * this.C]; }
  l(X, Z) { const dx = X - this.c.x, dz = Z - this.c.z; return [dx * this.C + dz * this.S, -dx * this.S + dz * this.C]; }
  yaw(h) { return h - this.a; }
}

class Match {
  constructor(scene, c, i, r) {
    this.k = c.t; this.ct = new Court(c); this.r = r; this.i = i; this.t = 0; this.seg = null; this.q = []; this.wait = 0; this.b = [0, 0.5, 0]; this.n = 0; this.pl = []; const T = (n, o = {}) => { for (let j = 0; j < n; j++) { const fem = o.f ? r() < o.f : false, k = fem ? F[Math.floor(r() * 3)] : M[(j + i) % 4]; this.pl.push({ k, tint: SHIRT[(o.team ?? Math.floor(r() * 8)) % 8], s: 0.96 + r() * 0.06, x: 0, z: 0, tx: 0, tz: 0, h: 0, v: 0, vm: o.v || 4.6, ph: r() * 20, w: 1, clip: null, idle: o.idle || 'ready', team: o.team || 0, gear: o.gear }); } };
    if (this.k === 'tennis') { T(2, { f: 0.5, gear: 'racket', idle: 'tready', v: 5.2 }); this.pl[0].z = 11; this.pl[1].z = -11; }
    if (this.k === 'volley') { T(3, { team: 0, f: 0.35 }); T(3, { team: 1, f: 0.35 }); this.home = [[-2.4, 6.4], [2.4, 6.4], [0, 2.6]]; }
    if (this.k === 'basket') T(4, { f: 0.2 });
    if (this.k === 'football') { T(5, { team: 0, v: 5.6, idle: 'idle' }); T(5, { team: 1, v: 5.6, idle: 'idle' }); this.home = [[0, 40], [-13, 22], [13, 20], [-9, 4], [10, -4]]; }
    if (this.k === 'cricket') { T(1, { v: 6, idle: 'idle' }); T(1, { gear: 'bat', idle: 'bready' }); T(5, { idle: 'ready' }); this.home = [[0, -16], [-0.25, 9.1], [0.2, 13.5], [16, 6], [-18, -4], [12, -20], [-10, 18]]; }
    if (this.k === 'nets') { T(1, { v: 6, idle: 'idle' }); T(1, { gear: 'bat', idle: 'bready' }); this.home = [[0, -13.5], [-0.25, 8.2]]; }
    if (this.k === 'kabaddi') { T(5, { team: 0 }); T(1, { team: 1, idle: 'raid', v: 2.4 }); this.home = [[3.2, -3.6], [4.4, -1.9], [4.9, 0], [4.4, 1.9], [3.2, 3.6]]; }
    this.pl.forEach((p, j) => { const g = this.spot(j); p.x = p.tx = g[0]; p.z = p.tz = g[1]; });
    const bk = { tennis: 'tennis', volley: 'volley', basket: 'basket', football: 'foot', cricket: 'cricket', nets: 'cricket' }[this.k]; if (bk) { this.ball = ball(bk, bk === 'tennis' || bk === 'cricket' ? 1.35 : 1); scene.add(this.ball); this.ball.visible = false; }
  }
  spot(j) { const r = this.r; if (this.k === 'tennis') return [0, j ? -11 : 11]; if (this.k === 'volley') { const s = j < 3 ? 1 : -1, h = this.home[j % 3]; return [h[0] * s, h[1] * s]; } if (this.k === 'basket') return [(r() - 0.5) * 10, -12 + r() * 9]; if (this.k === 'football') { const s = j < 5 ? 1 : -1, h = this.home[j % 5]; return [h[0] * s, h[1] * s]; } if (this.k === 'kabaddi') return j < 5 ? this.home[j] : [-1.5, 0]; return this.home[j]; }
  play(p, mv, delay = 0) { p.mv = mv; p.mt = -delay; }
  // throw the ball along arcs: [[to, seconds, extra height], ...]; then() when the last arc ends
  fly(from, arcs, then) { let p = from; this.q = arcs.map(([to, T, up]) => { const s = { a: p, b: to, T: Math.max(0.05, T), up }; p = to; return s; }); this.seg = null; this.then = then; }
  // p meets the ball at `to` after `T` seconds: he runs there and starts the move early enough
  meet(p, to, T, mv, ox, oz, face) { p.face = face; const c = Math.cos(face), s = Math.sin(face); p.tx = to[0] - (ox * c + oz * s); p.tz = to[2] - (-ox * s + oz * c); this.play(p, mv, T - MOVES[mv].at * moveTime(mv)); }
  next() {
    const r = this.r, P = this.pl, B = [...this.b], pick = (a) => a[Math.floor(r() * a.length)];
    if (this.k === 'tennis') {
      const j = this.hit = this.hit === undefined ? 0 : 1 - this.hit, p = P[j], s = j ? -1 : 1, face = j ? Math.PI : 0; // p receives
      if (this.n > 3 && r() < 0.14) { this.n = 0; this.fly(B, [[[B[0] * 0.5, 0.7, 0], 0.5, 0.2], [[B[0] * 0.5 - 0.3, 0.04, -s * 0.9], 0.35, 0]], () => { this.wait = 2.6; this.serve = 1; }); return; }
      const x = (r() - 0.5) * 6, z = s * (10 + r() * 1.3), fore = (x - p.x) * s > -0.4, T = 1.28 + r() * 0.2, to = [x, 0.98, z]; this.n++; this.meet(p, to, T, fore ? 'fore' : 'back', fore ? 0.93 : -0.72, -0.55, face); this.fly(B, [[[lerp(B[0], x, 0.72), 0.04, lerp(B[2], z, 0.7)], T * 0.7, 1.15], [to, T * 0.3, 0.3]], () => this.next()); const o = P[1 - j]; o.tx = o.x * 0.35; o.tz = -s * 11; return;
    }
    if (this.k === 'volley') {
      this.th = (this.th ?? 2) + 1; if (this.th > 2) { this.th = 0; this.side = 1 - (this.side ?? 1); } const t = this.side, s = t ? -1 : 1, face = t ? Math.PI : 0; let j; do j = t * 3 + Math.floor(r() * 3); while (j === this.last); this.last = j; const p = P[j], mv = ['dig', 'vset', 'spike'][this.th], y = [1.0, 2.05, 2.5][this.th], T = this.th ? 1.15 : 0.85, h = this.home[j % 3], to = [h[0] * s + (r() - 0.5) * 2, y, this.th === 2 ? s * 1.7 : h[1] * s + (r() - 0.5) * 1.4];
      this.meet(p, to, T, mv, mv === 'spike' ? 0.16 : 0, this.th ? -0.3 : -0.55, face); P.forEach((q, i) => { if (q !== p) { const g = this.spot(i); q.tx = g[0]; q.tz = g[1]; q.face = i < 3 ? 0 : Math.PI; } }); this.fly(B, [[to, T, this.th ? 1.7 : 0.45]], () => this.next()); return;
    }
    if (this.k === 'basket') {
      const j = this.s = this.s === undefined ? 0 : (this.s + 1 + Math.floor(r() * 3)) % 4, p = P[j], x = (r() - 0.5) * 10, z = -11.5 + r() * 7.5, face = Math.atan2(x, z + 13.6), d = Math.hypot(p.tx - x, p.tz - z), walk = clamp(d / 3.4, 0.5, 2.2); p.face = face; p.tx = x; p.tz = z; this.drib = p; this.dt = 0; this.q = []; this.seg = null; P.forEach((q) => { if (q !== p && r() < 0.6) { q.tx = (r() - 0.5) * 9; q.tz = -12 + r() * 7; } });
      this.after(walk + 0.9 + r() * 1.4, () => { this.drib = null; this.held = p; this.play(p, 'shoot'); this.after(MOVES.shoot.at * moveTime('shoot'), () => { this.held = null; const c = Math.cos(p.h), n = Math.sin(p.h), from = [p.x - 0.36 * n, 2.4, p.z - 0.36 * c], hoop = [0, 3.08, -13.6], in_ = r() < 0.55, T = 0.85 + Math.hypot(p.x, p.z + 13.6) * 0.03; const fl = [(r() - 0.5) * 6, 0.12, -11 + r() * 4]; this.fly(from, in_ ? [[hoop, T, 1.1], [[0.1, 0.12, -13.3], 0.62, 0], [[fl[0] * 0.4, 0.12, -11.8], 0.6, 0.8]] : [[[0.2 * Math.sign(fl[0]), 3.16, -13.45], T, 1.1], [fl, 0.85, 0.5], [[fl[0] * 1.25, 0.12, fl[2] + 0.8], 0.5, 0.5]], () => { this.wait = 0.2; if (in_ && r() < 0.5) this.play(pick(P.filter((q) => q !== p)), 'cheer'); }); }); }); return;
    }
    if (this.k === 'football') {
      const j = this.c, me = P[j ?? 0], t = me.team, s = t ? 1 : -1; let to, k = null; if (j !== undefined && me.z * s > 24 && r() < 0.6) { // a shot at goal
        const g = [(r() - 0.5) * 6, 0.5 + r() * 1.3, s * 44.4]; this.fly(B, [[g, Math.hypot(g[0] - B[0], g[2] - B[2]) / 19, 0.5], [[g[0], 0.11, s * 45.5], 0.4, 0]], () => { P.filter((q) => q.team === t).slice(1, 4).forEach((q) => this.play(q, 'cheer')); this.wait = 3; this.b = [0, 0.11, 0]; this.c = undefined; }); return; }
      const mates = P.map((q, i) => i).filter((i) => i !== j && (r() < 0.8 ? P[i].team === t : true) && i % 5); k = pick(mates.length ? mates : [1]); const q = P[k]; to = [clamp(q.x + (r() - 0.5) * 4, -26, 26), 0.11, clamp(q.z + s * 5 * r() * (q.team === t ? 1 : 0), -42, 42)]; const D = Math.hypot(to[0] - B[0], to[2] - B[2]), T = 0.35 + D / 12; q.tx = to[0]; q.tz = to[2]; q.face = Math.atan2(to[0] - 0, to[2] + (q.team ? -44 : 44)); this.c = k;
      P.forEach((o, i) => { if (o === q) return; const h = this.spot(i); o.tx = clamp(h[0] + (to[0] - h[0]) * (i % 5 ? 0.3 : 0.05), -27, 27); o.tz = clamp(h[1] + (to[2] - h[1]) * (i % 5 ? 0.42 : 0.03), -43, 43); }); this.fly(B, [[to, T, D > 18 ? 1.6 : 0.03]], () => { this.after(0.25 + r() * 0.7, () => { this.play(q, 'kick'); this.after(MOVES.kick.at * moveTime('kick'), () => { this.b = [q.x - Math.sin(q.h) * 0.4, 0.11, q.z - Math.cos(q.h) * 0.4]; this.next(); }); }); }); return;
    }
    if (this.k === 'cricket' || this.k === 'nets') {
      const n = this.k === 'nets', [bo, ba] = P, z0 = n ? -7.2 : -9.4, zb = n ? 8.2 : 9.1; bo.vm = 6.4; bo.tx = 0.3; bo.tz = z0 - 0.2; bo.face = Math.PI; ba.face = 0; this.held = bo; const run = n ? 1.35 : 1.7; this.play(bo, 'bowl', run - MOVES.bowl.at * moveTime('bowl') + 0.25);
      this.after(run + 0.25, () => { this.held = null; const x = (r() - 0.5) * 0.4, hit = [ba.x + 0.16, 0.5, zb - 0.62], T = 0.72; this.play(ba, 'bat', T - MOVES.bat.at * moveTime('bat')); this.fly([-0.2, 2.1, z0], [[[x, 0.04, zb - 4.6], T * 0.7, 0.12], [hit, T * 0.3, 0.05]], () => {
        if (n) { this.fly(hit, [[[(r() - 0.5) * 1.8, 0.05, -2 - r() * 5], 0.7, 0.4]], () => { bo.tx = 0; bo.tz = -13.5; bo.vm = 1.6; this.wait = 4.2; }); return; }
        const f = P[3 + Math.floor(r() * 4)], h = this.home[P.indexOf(f)], to = [h[0] + (r() - 0.5) * 8, 0.05, h[1] + (r() - 0.5) * 8], T2 = Math.hypot(to[0] - hit[0], to[2] - hit[2]) / 15 + 0.4; f.tx = to[0]; f.tz = to[2]; f.face = Math.atan2(to[0], to[2] + 14); this.fly(hit, [[to, T2, r() < 0.4 ? 3 : 0.25]], () => { this.after(0.5, () => { this.play(f, 'bowl'); this.after(MOVES.bowl.at * moveTime('bowl'), () => { bo.tx = 0; bo.tz = -16; bo.vm = 2; this.fly([f.x, 2, f.z], [[[0.2, 1.3, -15.6], 1.2, 2.4]], () => { f.tx = h[0]; f.tz = h[1]; this.held = bo; this.wait = 2.6; }); }); }); }); }); }); return;
    }
    if (this.k === 'kabaddi') { const q = P[5]; q.vm = 2.6; q.face = -Math.PI / 2; const deep = r() < 0.5; q.tx = deep ? 1.6 + r() * 1.6 : -0.6 - r(); q.tz = (r() - 0.5) * 6; P.slice(0, 5).forEach((o, i) => { const h = this.home[i], near = q.tx > 0; o.tx = h[0] + (near ? (r() - 0.3) * 0.7 : 0); o.tz = h[1] + (q.tz - h[1]) * 0.12; o.face = Math.atan2(o.tx - q.tx, o.tz - q.tz); }); this.wait = 1.1 + r() * 0.9; }
  }
  after(t, f) { (this.tm ||= []).push([this.t + t, f]); }
  step(dt) {
    this.t += dt; if (this.tm) { const d = this.tm.filter((q) => q[0] <= this.t); if (d.length) { this.tm = this.tm.filter((q) => q[0] > this.t); d.forEach((q) => q[1]()); } }
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0 && this.serve) { this.serve = 0; const j = this.hit ?? 0, p = this.pl[j]; p.tx = 0.6; p.tz = j ? -11.6 : 11.6; p.face = j ? Math.PI : 0; this.held = p; this.after(1.2, () => { this.play(p, 'serve'); this.after(MOVES.serve.at * moveTime('serve'), () => { this.held = null; this.b = [p.x, 2.5, p.z * 0.97]; this.hit = j; this.next(); }); }); } }
    else if (!this.seg && !this.q.length && !this.tm?.length) this.next();
    if (!this.seg && this.q.length) { this.seg = this.q.shift(); this.seg.t = 0; } const s = this.seg; if (s) { s.t += dt; const u = Math.min(1, s.t / s.T); for (let i = 0; i < 3; i++) this.b[i] = lerp(s.a[i], s.b[i], u); this.b[1] += 4 * s.up * u * (1 - u); if (u >= 1) { this.seg = null; if (!this.q.length) { const f = this.then; this.then = null; f?.(); } } }
    for (const p of this.pl) {
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz), stay = p.mv && p.mt > 0 && p.mv !== 'bowl', want = d > 0.12 && !stay ? Math.min(p.vm, d * 4.5) : 0; p.v += clamp(want - p.v, -12 * dt, 9 * dt); if (d > 0.02) { const k = Math.min(d, p.v * dt) / d; p.x += dx * k; p.z += dz * k; } if (stay && d > 0.02) { const k = Math.min(1, dt * 7); p.x += dx * k; p.z += dz * k; }
      const run = p.v > 1.3 && !p.mv, h = run ? Math.atan2(-dx, -dz) : p.face ?? Math.atan2(p.x - this.b[0], p.z - this.b[2]); p.h += wrapPi(h - p.h) * Math.min(1, dt * (run ? 9 : 11));
      let c; if (p.mv) { p.mt += dt; if (p.mt >= moveTime(p.mv) * (p.mv === 'cheer' ? 2 : 1)) p.mv = null; } if (p.mv && p.mt > 0) c = p.mv; else c = p.v > 2.4 ? 'run' : p.v > 0.35 && p.idle !== 'raid' ? 'walk' : p === this.drib ? 'dribble' : p === this.held && this.k === 'basket' ? 'hold' : p.idle; if (c !== p.clip) { p.pc = p.clip; p.pp = p.ph; p.w = 0; p.clip = c; p.ph = MOVES[c] && !MOVES[c].loop ? 0 : p.ph; } p.w = Math.min(1, p.w + dt * 6.5);
    }
  }
}

export class Matches {
  constructor(scene, w, props) {
    const r = mulberry(909), lo = quality.level === 'low', skip = lo ? new Set([6, 9, 10, 3, 14]) : new Set([7]); this.list = w.courts.map((c, i) => (c.t === 'kabaddi' && i !== 11) || skip.has(i) ? null : new Match(scene, c, i, mulberry(300 + i * 7))).filter(Boolean); void r; this.off = null;
    const n = 24; this.rk = new THREE.InstancedMesh(racketGeo(0xd0402c), gearMat(), n); this.bt = new THREE.InstancedMesh(batGeo(), gearMat(), 6); for (const o of [this.rk, this.bt]) { o.count = 0; o.castShadow = true; o.frustumCulled = false; scene.add(o); } this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); void props;
  }
  active(m, hr, rain) { return rain < 0.12 && playing(m.k, hr) && this.off !== m.i; }
  // Called between the crowd's begin and flush, so the players share its meshes.
  crowd(dt, L, p, hr, rain, near) {
    let nr = 0, nb = 0; const M4 = this.m; for (const m of this.list) {
      const c = m.ct.c, D = Math.hypot(c.x - p.x, c.z - p.z), on = this.active(m, hr, rain) && D < 190; if (m.ball) m.ball.visible = on; if (!on) continue; m.step(dt); if (m.ball) { let [x, y, z] = m.b; const h = m.held || m.drib; if (h) { const S = Math.sin(h.h), C = Math.cos(h.h), run = m.drib && h.v > 0.6; if (m.drib) { m.dt += dt; y = 0.13 + 0.72 * Math.abs(Math.cos(run ? m.dt * 7.5 : (h.ph / MOVES.dribble.n) * Math.PI)); x = h.x + 0.36 * C - 0.45 * S; z = h.z - 0.36 * S - 0.45 * C; } else if (m.k === 'basket') { x = h.x - 0.4 * S; z = h.z - 0.4 * C; y = 1.2; } else { x = h.x + 0.26 * C; z = h.z - 0.26 * S; y = 0.9; } if (m.held && m.held.mv === 'shoot') { const at = L.av[h.k].at.shoot, q = at.prop[Math.min(at.n - 1, Math.floor(h.mt * at.fps))]; y = q.elements[13] + 0.12; } m.b = [x, y, z]; } const [X, Z] = m.ct.w(x, z); m.ball.position.set(X, y + 0.03, Z); m.ball.rotation.x += dt * 7; }
      if (D > 165) continue; for (const o of m.pl) { const [X, Z] = m.ct.w(o.x, o.z), av = L.av[o.k], fem = o.k[0] === 'f', nm = (n) => (n === 'walk' && fem ? 'walkf' : n === 'idle' && fem ? 'idlef' : n), A = av.at[nm(o.clip)]; if (!A) continue; o.ph += A.travel ? ((o.v * dt) / (A.travel * o.s)) * A.n : o.mv === o.clip ? 0 : A.fps * dt; const mv = o.mv === o.clip && o.mt > 0, fr = mv ? (MOVES[o.clip].loop ? o.mt * A.fps : Math.min(A.n - 1.01, o.mt * A.fps)) : o.ph, d = Math.hypot(X - p.x, Z - p.z); put(av, d < near ? 0 : 1, L.mat(X, 0.035, Z, m.ct.yaw(o.h), o.s), [nm(o.clip), fr], o.w < 1 && o.pc ? [nm(o.pc), o.pp, 1 - o.w] : null, o.tint);
        if (o.gear && d < 90) { const im = o.gear === 'bat' ? this.bt : this.rk, i = o.gear === 'bat' ? nb++ : nr++; if (i < im.instanceMatrix.count) { const pr = A.prop ? A.prop[Math.floor(fr) % A.n] : av.at.tready.prop[0]; im.setMatrixAt(i, M4.multiplyMatrices(L.mat(X, 0.035, Z, m.ct.yaw(o.h), o.s), pr)); } } }
    }
    this.rk.count = Math.min(nr, 24); this.bt.count = Math.min(nb, 6); this.rk.instanceMatrix.needsUpdate = this.bt.instanceMatrix.needsUpdate = true;
  }
}
