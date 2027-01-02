// The six friends. Each is a full posable figure who can stand, talk, sit, walk, ride and play.
import * as THREE from 'three';
import { clamp } from '../world/shared.js';
import { Rider } from '../actors/rider.js';
import { wrapPi } from './path.js';

export const WHO = {
  atul: { n: 'Atul', id: 'rider', g: 'm', tint: [1, 1, 1], paint: [0.012, 0.085, 0.30], bag: true },
  nupur: { n: 'Nupur', id: 'f3', g: 'f', tint: [1.1, 0.95, 0.9], paint: [0.42, 0.03, 0.08], bag: true },
  ritu: { n: 'Ritu', id: 'f2', g: 'f', tint: [0.42, 0.85, 1.25], paint: [0.012, 0.32, 0.30] },
  mini: { n: 'Mini', id: 'f1', g: 'f', tint: [1.35, 0.92, 0.3], paint: [0.72, 0.42, 0.012] },
  ujjwal: { n: 'Ujjwal', id: 'm3', g: 'm', tint: [1.3, 0.5, 0.32], paint: [0.35, 0.02, 0.02] },
  sudip: { n: 'Sudip', id: 'm2', g: 'm', tint: [0.42, 0.85, 0.62], paint: [0.03, 0.22, 0.06] },
};
const tag = (t) => { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d'); g.font = '700 46px Hind, Arial, sans-serif'; const w = Math.min(236, g.measureText(t).width + 44); g.fillStyle = 'rgba(13,42,102,.9)'; g.beginPath(); g.roundRect(128 - w / 2, 8, w, 62, 14); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 43); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: 0xc4c4c4 })); s.material.map.colorSpace = THREE.SRGBColorSpace; s.scale.set(0.86, 0.27, 1); s.renderOrder = 9; return s; };

export class Actor {
  constructor(cast, key, rider) { Object.assign(this, { cast, key, r: rider, ...WHO[key], x: 0, y: 0, z: 0, h: 0, v: 0, mode: 'off', talking: false, look: null, tag: tag(WHO[key].n) }); this.fem = this.g === 'f'; this.tag.position.y = 2.06; rider.root.add(this.tag); rider.root.visible = false; }
  put(x, z, h, mode = 'stand') { Object.assign(this, { x, z, h, h0: h, v: 0, lean: 0, mode, want: null, y: 0, fresh: true }); return this; }
  // The height to stand at: a friend steps up where you did, instead of sinking into a stage you are standing on.
  height(dt, P) { const near = Math.hypot(this.x - P.pos.x, this.z - P.pos.z) < 8, y = this.cast.floor(this.x, this.z, Math.max(0.5, this.y + 0.36, near ? P.pos.y + 0.36 : 0)); this.y = this.fresh || Math.abs(y - this.y) > 1.5 ? y : this.y + (y - this.y) * Math.min(1, dt * 12); this.fresh = false; return this.y; }
  off() { this.mode = 'off'; this.r.root.visible = false; this.r.gear(null); }
  // Go to a point on foot, then stand.
  walk(x, z, then) { this.mode = 'walk'; this.to = [x, z]; this.then = then; }
  follow() { this.mode = 'follow'; }
  // Sit behind the player on the same cycle; on foot she walks along and gets back on when you do.
  ride(P) { this.mode = 'pill'; this.want = null; this.busy = true; this.on ||= 0; this.r.bag.visible = true; P.rider.carryBag = false; P.rider.setView(P.rider.fp); }
  unseat(P) { if (this.mode !== 'pill') return; const s = this.on > 0.3; this.on = 0; this.r.grip = null; P.b.load = 0; P.rider.carryBag = true; P.rider.setView(P.rider.fp); this.r.bag.visible = false; this.busy = false; if (s) { const [x, z] = this.off_(P.b); this.put(x, z, P.b.yaw + 1.2); } else this.put(this.x, this.z, this.h); }
  get seated() { return this.mode === 'pill' && this.on >= 1; }
  update(dt, P, showTag) {
    const root = this.r.root; if (this.mode === 'off') { root.visible = false; return; } if (this.mode === 'ext') { root.visible = true; this.tag.visible = false; return; }
    const d = Math.hypot(this.x - P.pos.x, this.z - P.pos.z); let bike = false; if (this.mode === 'walk') { const dx = this.to[0] - this.x, dz = this.to[1] - this.z, q = Math.hypot(dx, dz), w = q > 0.15 ? Math.min(1.5, q * 2) : 0; this.v += (w - this.v) * Math.min(1, dt * 6); if (q > 0.05) { this.h += wrapPi(Math.atan2(-dx, -dz) - this.h) * Math.min(1, dt * 6); this.x += (dx / q) * Math.min(q, this.v * dt); this.z += (dz / q) * Math.min(q, this.v * dt); } if (q < 0.18) { this.mode = 'stand'; this.v = 0; this.h0 = this.h; const f = this.then; this.then = null; f?.(); } }
    else if (this.mode === 'pill') { this.behind(dt, P, root); return; } else if (this.mode === 'follow') { bike = P.bike; this.trail(dt, P); } else if (this.mode === 'ride') bike = true; else { this.v = 0; const t = this.look || (d < 7 ? [P.pos.x, P.pos.z] : null), h = t ? Math.atan2(this.x - t[0], this.z - t[1]) : this.h0; if (this.mode !== 'sit') this.h += wrapPi(h - this.h) * Math.min(1, dt * 4); }
    root.visible = d < 110; if (!root.visible) return; if (this.sh !== (this.sh = d < 45)) this.r.skin.castShadow = this.sh; const y = this.height(dt, P); root.position.set(this.x, y, this.z); root.rotation.set(0, this.h, this.lean || 0, 'YXZ'); this.tag.visible = showTag && d < 16 && d > 0.8;
    const clip = this.mode === 'sit' ? 'sit' : this.mode === 'stand' ? (this.cheer ? null : this.talking ? (this.fem ? 'talkf' : 'talk') : this.fem ? 'idlef' : 'idle') : null; this.ct = (this.ct || 0) + dt;
    this.r.pose(dt, { bike, clip, move: this.mode === 'stand' && this.cheer ? ['cheer', this.ct * 0.8 + this.key.length * 0.13] : null, speed: this.v, steer: this.steer || 0, pedal: bike && this.v > 0.5 ? 1 : 0, sprint: false, air: 0, fall: 0, skid: false, tilt: this.lean || 0, lookX: 0, lookY: 0, ease: 0.3, head: this.mode === 'sit' ? this.turn : 0 });
  }
  off_(b) { const C = Math.cos(b.yaw), S = Math.sin(b.yaw), at = (a, d) => [b.x + a * C + d * S, b.z - a * S + d * C]; return this.cast.col.spot(b.x, b.z, [at(0.95, 0.5), at(-0.95, 0.5), at(0, 1.5), at(1.1, -0.4), at(-1.1, -0.4)], 0.3, b.y + 0.35); } // where to stand after getting off
  behind(dt, P, root) {
    const b = P.b, R = P.rider.root, can = P.bike && !b.fall, C = Math.cos(b.yaw), S = Math.sin(b.yaw), sx = b.x + C * 0.85 + S * 0.55, sz = b.z - S * 0.85 + C * 0.55, d = Math.hypot(this.x - sx, this.z - sz); let v = 0; this.ct = (this.ct || 0) + dt; this.tag.visible = false; root.visible = true;
    if (can) { if (this.on > 0 || d < 0.7) { this.on = Math.min(1, this.on + dt / 0.6); if (this.on >= 1) { this.x = sx; this.z = sz; this.h = b.yaw; } } else if (d > 45) { this.x = sx; this.z = sz; } else { v = Math.min(5.4, 0.8 + d * 1.6); const h = Math.atan2(this.x - sx, this.z - sz), m = Math.min(d, v * dt); this.h += wrapPi(h - this.h) * Math.min(1, dt * 9); this.x += ((sx - this.x) / d) * m; this.z += ((sz - this.z) / d) * m; } }
    else { if (this.on >= 1) [this.x, this.z] = this.off_(b); this.on = b.fall ? 0 : Math.max(0, this.on - dt / 0.5); if (!this.on) { this.trail(dt, P, false); v = this.v; } }
    const k = this.on * this.on * (3 - 2 * this.on), y = this.height(dt, P); b.load = this.on > 0.5 ? 50 : 0; root.position.set(this.x, y, this.z).lerp(R.position, k); root.rotation.set(R.rotation.x * k, this.h + wrapPi(b.yaw - this.h) * k, R.rotation.z * k, 'YXZ');
    if (this.on > 0.35) { const g = (this.r.grip ||= { L: null, R: null }); g.R = P.rider.bp('R UpperArm', P.rider.D).add(new THREE.Vector3(-0.012, 0.062, 0.105)); this.r.pose(dt, { bike: false, move: ['pillion', (this.ct * 10) / 150], speed: 0, steer: 0, pedal: 0, sprint: false, air: 0, fall: 0, skid: false, tilt: 0, lookX: 0, lookY: 0, ease: 0.35 }); } else { this.r.grip = null; this.r.pose(dt, { bike: false, speed: v, steer: 0, pedal: 0, sprint: false, air: 0, fall: 0, skid: false, tilt: 0, lookX: 0, lookY: 0, ease: 0.35 }); }
  }
  trail(dt, P, bike = P.bike) { // rides or walks where the player has just been
    const T = this.cast.trail, gap = bike ? 3.4 : 1.9; let i = T.length - 1, s = Math.hypot(P.pos.x - (T[i]?.[0] ?? P.pos.x), P.pos.z - (T[i]?.[1] ?? P.pos.z)); while (i > 0 && s < gap) { s += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); i--; } const t = T[i]; if (!t) return; const side = bike ? 0.75 : 0.5, tx = t[0] + Math.cos(t[2]) * side, tz = t[1] - Math.sin(t[2]) * side, dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d > 45) { this.x = tx; this.z = tz; return; }
    const want = d < 0.25 ? 0 : Math.min(bike ? 12 : 6, Math.abs(P.v) * 0.8 + d * 1.1), o = this.h; this.v += clamp(want - this.v, -9 * dt, 6 * dt); if (d > 0.05 && this.v > 0.05) { const h = Math.atan2(-dx, -dz); this.h += wrapPi(h - this.h) * Math.min(1, dt * (bike ? 5 : 8)); const m = Math.min(d, this.v * dt); this.x += (dx / d) * m; this.z += (dz / d) * m; } else if (this.v < 0.3 && !bike) this.h += wrapPi(Math.atan2(this.x - P.pos.x, this.z - P.pos.z) - this.h) * Math.min(1, dt * 3); this.lean = bike ? (this.lean || 0) * 0.9 + clamp((wrapPi(this.h - o) / Math.max(dt, 1e-3)) * this.v * 0.05, -0.4, 0.4) * 0.1 : 0; this.steer = 0;
  }
}

export class Cast {
  constructor(scene, people, floor, col) { this.scene = scene; this.col = col; this.people = people; this.floor = floor; this.trail = []; this.a = {}; for (const [k, w] of Object.entries(WHO)) { const r = new Rider(people, { id: w.id, tint: w.tint, bag: !!w.bag, lamp: k === 'atul' || k === 'nupur', paint: w.paint }); r.root.rotation.order = 'YXZ'; scene.add(r.root); this.a[k] = new Actor(this, k, r); } }
  // One of the two best friends is the player; the other becomes the friend.
  choose(me) { this.me = me; this.fr = me === 'atul' ? 'nupur' : 'atul'; for (const k of ['atul', 'nupur']) { const a = this.a[k], own = k === me; a.r.root.visible = own; a.r.bag.visible = a.r.carryBag = own; if (a.r.lamp) a.r.lamp.visible = own; a.tag.visible = false; a.busy = false; if (own) { a.mode = 'off'; a.want = null; } else a.r.setView(false); } return this.a[me].r; }
  get(k) { return this.a[k === 'fr' ? this.fr : k === 'me' ? this.me : k]; }
  name(k) { return k === 'dl' ? 'Delivery rider' : (WHO[k === 'fr' ? this.fr : k === 'me' ? this.me : k] || { n: k }).n; } // others, such as Guard, go by what they are
  update(dt, P, tags) { const T = this.trail, l = T[T.length - 1]; if (!l || Math.hypot(P.pos.x - l[0], P.pos.z - l[1]) > 0.5) { if (l && Math.hypot(P.pos.x - l[0], P.pos.z - l[1]) > 12) T.length = 0; T.push([P.pos.x, P.pos.z, P.yaw]); if (T.length > 420) T.shift(); } for (const [k, a] of Object.entries(this.a)) if (k !== this.me) a.update(dt, P, tags); }
}
