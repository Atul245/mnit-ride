// The rider: a scanned-style character posed bone by bone. On the bicycle hands and feet are placed with two-bone IK,
// on foot the pose blends between captured standing, walking and running.
import * as THREE from 'three';
import { Geo, M, hex, clamp, lerp, quality } from '../world/shared.js';
import { shiny } from '../world/surface.js';
import { BIKE, bikeFrame, bikeFork, bikeWheel, crank } from './models.js';
import { skinMaterial, skinTex } from './people.js';
import { Rig, aim, ax, X, Y, Z } from './rig.js';
import { phone } from '../play/gear.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = THREE.Quaternion;
let parts = null; // one cycle's shapes, shared; only the paint differs
const shapes = () => (parts ||= { frame: bikeFrame(), fork: bikeFork().translate(-BIKE.head0[0], -BIKE.head0[1], -BIKE.head0[2]), wheel: bikeWheel(), crank: crank() });
const painted = (g, rgb) => { const o = g.clone(), c = o.attributes.color; for (let i = 0; i < c.count; i++) if (g.attributes.color.getX(i) === 1 && g.attributes.color.getY(i) === 1 && g.attributes.color.getZ(i) === 1) c.setXYZ(i, ...rgb); return o; };
export const BLUE = [0.012, 0.085, 0.30];

// id: which body to use. tint: colour of the dyeable cloth. lamp: only the player's cycle carries a real light.
export class Rider extends Rig {
  constructor(people, { id = 'rider', tint = [1, 1, 1], bag: carry = true, lamp = true, paint: rgb = BLUE } = {}) {
    super(people, id); this.id = id; this.root = new THREE.Group(); this.bike = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.bike, this.body); const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), paint = shiny(new THREE.MeshPhysicalMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.3, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    const add = (p, g, m = cloth) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    // --- bicycle ---
    const G = shapes(); this.mats = paint; this.frame = add(this.bike, painted(G.frame, rgb), paint); this.steerG = new THREE.Group(); const a = V(...BIKE.head1).sub(V(...BIKE.head0)).normalize(); this.steerAxis = a; this.steerG.position.set(...BIKE.head0); this.bike.add(this.steerG); this.rgb = rgb;
    this.fork = add(this.steerG, painted(G.fork, rgb), paint); this.fw = add(this.steerG, G.wheel, paint); this.fw.position.set(BIKE.fw[0], BIKE.fw[1] - BIKE.head0[1], BIKE.fw[2] - BIKE.head0[2]); this.rw = add(this.bike, G.wheel, paint); this.rw.position.set(...BIKE.rw); this.crank = add(this.bike, G.crank, paint); this.crank.position.set(...BIKE.bb);
    if (lamp) { this.lamp = new THREE.SpotLight(0xfff0cf, 0, 46, 0.5, 0.65, 1.3); this.lamp.position.set(0, 0.25, -0.12); this.lamp.target.position.set(0, -0.75, -9); this.steerG.add(this.lamp, this.lamp.target); }
    // --- person ---
    const P = people, r = this.rest; this.buf = new Float32Array(P.nb * 12); const t = (this.bt = new THREE.DataTexture(this.buf, P.nb * 3, 1, THREE.RGBAFormat, THREE.FloatType)), g = P.geometry(P.d.people[id].lod[0], 0), n = g.attributes.position.count, fill = (k, v) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * v.length).map((_, i) => v[i % v.length]), v.length)); fill('iA', [0, 1, 0, 1]); fill('iB', [0, 1, 0, 0]); fill('iT', tint);
    const big = quality.level === 'high' ? 4096 : 2048, mat = skinMaterial(skinTex(id, false, id === 'rider' ? big : 4096), t, skinTex(id, true, id === 'rider' ? big : quality.level === 'high' ? 4096 : 1536)); this.skin = new THREE.Mesh(g, mat.m); this.skin.customDepthMaterial = mat.d; this.skin.castShadow = this.skin.receiveShadow = true; this.skin.frustumCulled = false; this.body.add(this.skin);
    this.hide = r.pos.map((_, i) => ['Head', 'Neck', 'Spine1', 'Spine2', 'L Clavicle', 'R Clavicle'].includes(P.d.bones[i])); this.clips = {}; const fem = id[0] === 'f'; this.set = { idle: fem ? 'idlef' : 'idle', walk: fem ? 'walkf' : 'walk', run: 'run' };
    // backpack, carried by the upper spine
    const T = new Geo(), bag = new THREE.Shape(), s0 = hex(0x20262c); bag.moveTo(-0.13, 0); bag.lineTo(0.13, 0); bag.quadraticCurveTo(0.16, 0, 0.16, 0.05); bag.lineTo(0.145, 0.32); bag.quadraticCurveTo(0.12, 0.43, 0, 0.44); bag.quadraticCurveTo(-0.12, 0.43, -0.145, 0.32); bag.lineTo(-0.16, 0.05); bag.quadraticCurveTo(-0.16, 0, -0.13, 0); T.add(new THREE.ExtrudeGeometry(bag, { depth: 0.12, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 3 }), M(0, -0.21, 0.135), hex(0x7a2420)); T.add(new THREE.BoxGeometry(0.2, 0.15, 0.04), M(0, -0.09, 0.29), hex(0x93302a)); T.box(0, 0.05, 0.29, 0.18, 0.012, 0.012, 0, hex(0xc9ccd0));
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[s * 0.09, 0.16, 0.15], [s * 0.115, 0.215, 0.05], [s * 0.12, 0.17, -0.075], [s * 0.125, 0.03, -0.125], [s * 0.15, -0.1, -0.05], [s * 0.13, -0.15, 0.13]].map((p) => V(...p))); T.add(new THREE.TubeGeometry(c, 20, 0.017, 6), M(0, 0, 0), s0); } this.bag = add(this.body, T.build()); this.carryBag = this.bag.visible = carry; if (id[0] === 'f') this.bag.scale.set(0.86, 0.92, 0.82);
    this.cr = 0; this.ph = 0; this.wh = 0; this.fp = false; this.foot = 0; this.eye = V(0, 1.6, 0); this.w = { idle: 1, walk: 0, run: 0 };
  }
  setView(fp) { this.fp = fp; this.bag.visible = !fp && this.carryBag; }
  setPaint(rgb) { if (rgb === this.rgb) return; this.rgb = rgb; const G = shapes(); this.frame.geometry.dispose(); this.fork.geometry.dispose(); this.frame.geometry = painted(G.frame, rgb); this.fork.geometry = painted(G.fork, rgb); }
  gear(o) { if (this.held) this.body.remove(this.held); this.held = o; if (o) { o.matrixAutoUpdate = false; this.body.add(o); } } // a racket or bat for the right hand
  clip(k) { return (this.clips[k] ||= (() => { const c = this.P.clip[k]; return { ...c, f: Array.from({ length: c.n }, (_, f) => this.P.delta(this.rest, c, f, [])) }; })()); }
  pose(dt, s) {
    this.wh -= (s.speed * dt) / BIKE.wr; if (!s.skid) this.rw.rotation.x = this.wh % 6.2832; this.fw.rotation.x = this.wh % 6.2832; this.steerG.quaternion.setFromAxisAngle(this.steerAxis, s.steer * 0.9); this.bike.visible = s.bike;
    const mode = s.move ? `m${s.move[0]}` : s.clip ? `c${s.clip}` : s.bike ? 'b' : 'w', D = this.D; if (mode !== this.mode) { if (this.mode && mode !== 'b' && this.mode !== 'b') { (this.D0 ||= D.map(() => new Q())).forEach((q, i) => q.copy(D[i])); (this.hip0 ||= V(0, 0, 0)).copy(this.hip); this.bl = this.blT = s.ease ?? 0.2; } this.mode = mode; }
    if (s.move) this.move(s.move[0], s.move[1]); else if (s.clip) this.poseClip(s.clip, dt); else if (s.bike) this.poseRide(dt, s); else this.poseWalk(dt, s);
    if (s.head) { const q = ax(s.head, Y); D[this.B.Head].premultiply(q); D[this.B.Neck].premultiply(ax(s.head * 0.5, Y)); }
    if (this.bl > 0) { this.bl -= dt; const u = 1 - Math.max(0, this.bl) / this.blT, k = u * u * (3 - 2 * u); for (let i = 0; i < D.length; i++) D[i].slerpQuaternions(this.D0[i], qt.copy(D[i]), k); this.hip.lerpVectors(this.hip0, ht.copy(this.hip), k); }
    if (this.held) { if (!s.move) this.carry(this.held.userData.rest); this.held.matrix.copy(this.prop); }
    { const c = s.clip === 'phone' || s.clip === 'call', t = c || s.move?.[0] === 'text' || s.move?.[0] === 'photo'; if (t && !this.tel) this.body.add((this.tel = phone())); if (this.tel) { this.tel.visible = t && !this.fp; if (t) this.phoneAt(c, this.tel.matrix); } }
    const P = this.P.write(this.rest, this.D, this.hip, this.buf, 0, this.fp ? this.hide : null); this.bt.needsUpdate = true; const sp = this.B.Spine2; this.bag.position.copy(P[sp]); this.bag.quaternion.copy(this.D[sp]); this.eye.copy(V(0, 0.115, -0.09).applyQuaternion(this.D[this.B.Head]).add(P[this.B.Head]));
  }
  poseRide(dt, s) {
    const D = this.D, B = this.B, all = (names, q) => names.forEach((n) => D[B[n]].copy(q)), P = this.rest.pos; if (s.pedal > 0.02) this.cr -= dt * (s.cad || 2 + Math.abs(s.speed) * 0.92) * Math.sign(s.speed || 1); this.crank.rotation.x = this.cr;
    const effort = s.pedal * (s.sprint ? 1 : 0.4), tuck = clamp((Math.abs(s.speed) - 6) / 6, 0, 1), stand = (this.stand = lerp(this.stand || 0, s.sprint && s.pedal && !s.air ? 1 : 0, 1 - Math.exp(-dt * 6))), bob = Math.sin(this.cr * 2) * 0.007 * effort, sway = Math.sin(this.cr) * (0.012 * effort + 0.035 * stand);
    this.hip = V(sway, 0.985 + bob + stand * 0.1 + s.air * 0.04, 0.265 - stand * 0.16); const lean = -(0.30 + tuck * 0.2 + stand * 0.14), yaw = s.steer * 0.12;
    const tq = (k) => ax(yaw, Y).multiply(ax(lean * k, X)); D[B.Pelvis].copy(tq(0.62)); D[B.Spine].copy(tq(0.8)); D[B.Spine1].copy(tq(1.0)); D[B.Spine2].copy(tq(1.18)); D[B.Neck].copy(tq(0.85)); all(['L Clavicle', 'R Clavicle'], tq(1.12)); D[B.Head].copy(ax(s.steer * 0.5 + s.lookX * 0.7, Y).multiply(ax(-0.05 + tuck * 0.12 + s.lookY * 0.5, X)));
    this.foot = lerp(this.foot, Math.abs(s.speed) < 0.7 && s.pedal < 0.05 && !s.air && !s.fall ? 1 : 0, 1 - Math.exp(-dt * 7));
    for (const d of [-1, 1]) { const S = d < 0 ? 'L ' : 'R ', g = V(d * 0.288, 1.062, -0.2).sub(this.steerG.position).applyQuaternion(this.steerG.quaternion).add(this.steerG.position);
      const hd = V(-d * 0.22, -0.34, -0.92).normalize(), pn = V(-d * 0.1, -0.95, 0.3), wrist = g.clone().addScaledVector(hd, -0.082).add(V(0, 0.034, 0)); this.limb(D, `${S}UpperArm`, `${S}Forearm`, `${S}Hand`, wrist, V(d * 0.8, -0.55, 0.45), V(0, 0, 1));
      const h0 = P[B[`${S}Finger1`]].clone().sub(P[B[`${S}Hand`]]), th = P[B[`${S}Finger0`]].clone().sub(P[B[`${S}Hand`]]), n0 = h0.clone().cross(th); if (n0.x * d > 0) n0.negate(); const H = aim(h0, n0, hd, pn); D[B[`${S}Hand`]].copy(H); const kn = hd.clone().cross(pn).normalize(); D[B[`${S}Finger1`]].copy(ax(1.05, kn).multiply(H)); D[B[`${S}Finger11`]].copy(ax(2.35, kn).multiply(H)); D[B[`${S}Finger0`]].copy(ax(0.5, kn).multiply(H));
      const a = this.cr + (d < 0 ? Math.PI : 0), ped = V(d * 0.125, BIKE.bb[1] - Math.cos(a) * 0.172, BIKE.bb[2] - Math.sin(a) * 0.172), tilt = -0.16 - 0.24 * Math.sin(a), ank = ped.clone().add(V(0, 0.115, 0.06)); let ft = tilt; if (d < 0 && this.foot > 0.01) { const gd = V(-0.36, 0.115 + s.tilt * 0.36, 0.02); ank.lerp(gd, this.foot); ft = lerp(tilt, 0, this.foot); }
      this.limb(D, `${S}Thigh`, `${S}Calf`, `${S}Foot`, ank, V(d * (0.12 + (d < 0 ? this.foot * 0.4 : 0)), 0.35, -1), V(0, 0, -1)); D[B[`${S}Foot`]].copy(ax(-d * 0.08, Y).multiply(ax(ft, X))); D[B[`${S}Toe0`]].copy(D[B[`${S}Foot`]]); }
  }
  // The part of the phone clip in which the hand is at the ear.
  ear() { return (this.earR ||= (() => { const c = this.clip('phone'), up = c.f.map((D) => this.bp('R Hand', D).y - this.rest.pos[this.B.Head].y > -0.13); let a = 0, b = 0, n = 0; for (let i = 0; i < c.n; i++) { let j = i; while (j < c.n && up[j]) j++; if (j - i > n) { n = j - i; a = i; b = j - 1; } i = Math.max(i, j); } return n > 3 ? [a, b] : [0, c.n - 1]; })()); }
  poseClip(name, dt) { if (name === 'call') { const [a, b] = this.ear(), L = b - a, c0 = this.clip('phone'); this.ct = this.cn === name ? this.ct + dt * c0.fps * 0.55 : 0; const u = this.ct % (2 * L); this.cn = name; this.frameOf(c0, a + (u > L ? 2 * L - u : u), 'phone'); return; } const c = this.clip(name); this.ct = this.cn === name ? this.ct + dt * c.fps : Math.random() * c.n; this.cn = name; this.frameOf(c, this.ct % c.n, name); }
  frameOf(c, f, name) { const a = Math.floor(f), b = (a + 1) % c.n, u = f - a, r = this.rest.pos[0].y / (name.endsWith('f') ? 0.92 : 0.897), h = (i) => lerp(c.h[a * 3 + i], c.h[b * 3 + i], u) / 1e4; for (let i = 0; i < this.D.length; i++) this.D[i].slerpQuaternions(c.f[a][i], c.f[b][i], u); this.hip.set(h(0), h(1) * r, h(2)); }
  poseWalk(dt, s) {
    const v = Math.abs(s.speed), w = this.w, S0 = this.set, C = { idle: this.clip(S0.idle), walk: this.clip(S0.walk), run: this.clip(S0.run) }, k = 1 - Math.exp(-dt * 9), tr = clamp((v - 2.1) / 1.6, 0, 1), tw = clamp(v / 0.7, 0, 1); w.run = lerp(w.run, tr, k); w.walk = lerp(w.walk, tw * (1 - tr), k); w.idle = Math.max(0, 1 - w.run - w.walk); const L = lerp(C.walk.travel, C.run.travel * 0.95, w.run / Math.max(0.01, w.run + w.walk)); this.ph = (this.ph + (v * dt) / L) % 1; this.it = (this.it || 0) + dt;
    const at = (c, f) => { f = ((f % c.n) + c.n) % c.n; const a = Math.floor(f), b = (a + 1) % c.n; return [c, a, b, f - a]; }, S = [[at(C.idle, this.it * C.idle.fps), w.idle], [at(C.walk, this.ph * C.walk.n), w.walk], [at(C.run, this.ph * C.run.n), w.run]].filter((q) => q[1] > 0.004), q = new Q(); this.hip = V(0, 0, 0);
    for (let b = 0; b < this.D.length; b++) { const o = this.D[b]; let sx = 0, sy = 0, sz = 0, sw = 0, ref = null; for (const [[c, a, n, f], wt] of S) { q.slerpQuaternions(c.f[a][b], c.f[n][b], f); if (!ref) ref = q.clone(); const g = ref.dot(q) < 0 ? -wt : wt; sx += q.x * g; sy += q.y * g; sz += q.z * g; sw += q.w * g; } o.set(sx, sy, sz, sw).normalize(); }
    for (const [[c, a, n, f], wt] of S) this.hip.add(V(0, lerp(c.h[a * 3 + 1], c.h[n * 3 + 1], f) / 1e4, 0).multiplyScalar(wt)); this.hip.multiplyScalar(this.rest.pos[0].y / (S0.idle === 'idlef' ? 0.915 : 0.897)); if (s.air > 0) { this.hip.y += 0.02; for (const d of ['L ', 'R ']) this.D[this.B[`${d}Calf`]].premultiply(ax(0.5, X)); }
    const hd = this.D[this.B.Head]; hd.premultiply(ax(s.lookX * 0.55, Y)); hd.multiply(ax(s.lookY * 0.35, X)); void Z;
  }
}
const qt = new Q(), ht = V(0, 0, 0);
