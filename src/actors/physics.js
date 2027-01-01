// The physics, free of any graphics so it can be tested on its own. SI units: metres, kilograms, seconds, newtons, watts.
// Forces on the bicycle: pedalling power, brakes, rolling resistance, air drag against the real wind, gravity on slopes,
// and tyre grip shared between braking and cornering (the friction circle). Off the ground only gravity and drag act.
export const G = 9.81, ALTITUDE = 430; // Jaipur is roughly 430 m above sea level
export const airDensity = (tempC, h = ALTITUDE) => (101325 * Math.pow(1 - 2.25577e-5 * h, 5.25588)) / (287.05 * (tempC + 273.15));
export const SPEC = { m: 84, wb: 1.05, com: 1.02, front: 0.84, CdA: 0.46, tuck: 0.38, eCruise: 290, eSprint: 760, fCruise: 380, fSprint: 460, kick: 5, kickV: 8.4, reserve: 26000, brake: 0.86, latMax: 0.62, delta: 0.62, step: 1 / 120 };
// Grip and rolling resistance by surface; rain takes grip away.
export const SURFACE = { road: { mu: 0.82, wet: 0.5, crr: 0.0065 }, soil: { mu: 0.55, wet: 0.34, crr: 0.032 } };
export const grip = (soft, wet) => { const s = soft ? SURFACE.soil : SURFACE.road; return s.mu + (s.wet - s.mu) * wet; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), exp = (k, dt) => 1 - Math.exp(-k * dt);

export const body = (x = 0, y = 0, z = 0, yaw = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw, steer: 0, lean: 0, leanV: 0, air: 0, slip: 0, slipT: 0, skid: false, fall: 0, fallS: 1, sus: 0, susV: 0, odo: 0, legs: 1, F: { drive: 0, brake: 0, roll: 0, drag: 0, grav: 0, lat: 0, max: 1, wind: 0 }, hit: 0 });
export const speed = (b) => b.vx * -Math.sin(b.yaw) + b.vz * -Math.cos(b.yaw);

// env: height(x,z,y) ground under a point; grad(x,z,y) slope of the ground; soft(x,z) 0..1; wet 0..1; rho; wind {x,z}; collide(b, r) -> normal or null
export function stepBike(b, dt, u, env) {
  const S = SPEC, m = S.m + (b.load || 0), latMax = S.latMax * (b.load ? 0.8 : 1), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), fx = -sy, fz = -cy, rx = cy, rz = -sy, F = b.F; let vf = b.vx * fx + b.vz * fz, vl = b.vx * rx + b.vz * rz;
  const soft = env.soft(b.x, b.z) > 0.6, mu = grip(soft, env.wet), Crr = (soft ? SURFACE.soil : SURFACE.road).crr, onG = b.air === 0; b.soft = soft; b.mu = mu; const down = b.fall > 0;
  // --- air drag relative to the moving air ---
  const ax = b.vx - env.wind.x, az = b.vz - env.wind.z, av = Math.hypot(ax, az), CdA = S.CdA + (S.tuck - S.CdA) * clamp((vf - 7) / 5, 0, 1), k = 0.5 * env.rho * CdA * av, Dx = -k * ax, Dz = -k * az; let Ax = Dx / m, Az = Dz / m; F.drag = Dx * fx + Dz * fz; F.wind = Dx * rx + Dz * rz;
  F.drive = F.brake = F.roll = F.lat = F.grav = 0; b.skid = false; let yawRate = 0;
  if (onG) {
    const g = env.grad(b.x, b.z, b.y), n2 = 1 + g[0] * g[0] + g[1] * g[1], N = (m * G) / Math.sqrt(n2), Fmax = mu * N; Ax -= (G * g[0]) / n2; Az -= (G * g[1]) / n2; F.grav = -((G * m) / n2) * (g[0] * fx + g[1] * fz); F.max = Fmax;
    if (down) { const v = Math.hypot(b.vx, b.vz), d = Math.min(v, 0.55 * G * dt); if (v > 1e-4) { b.vx -= (b.vx / v) * d; b.vz -= (b.vz / v) * d; } }
    else {
      // --- along the bicycle ---
      if (u.pedal > 0 && vf < 15) { const extra = u.sprint ? (S.eSprint - S.eCruise) * Math.min(1, b.legs * 5) : 0, P = (S.eCruise + extra) * u.pedal * (1 + S.kick * clamp(1 - vf / S.kickV, 0, 1)); F.drive = Math.min(P / Math.max(vf, 0.8), u.sprint ? S.fSprint : S.fCruise, 0.72 * Fmax); } // kick: extra push while picking up speed, stronger than a real rider's
      { const used = F.drive * Math.max(vf, 0) / (1 + S.kick * clamp(1 - vf / S.kickV, 0, 1)) - S.eCruise; b.legs = clamp(b.legs - (used > 0 ? used : used * 0.55) * dt / S.reserve, 0, 1); } // a sprint draws on a limited reserve that refills when you ease off
      const br = u.brake > 0 && vf > 0.05 ? Math.min(u.brake * S.brake * (b.load ? 0.7 : 1) * m * G, m * G * (S.front / S.com)) : 0; F.brake = -Math.min(br, Fmax); if (br > Fmax * 0.98) b.skid = true; if (u.brake > 0 && vf <= 0.3) F.drive -= vf > -1.2 ? 55 * u.brake : 0; // pushing backwards with a foot
      F.roll = -Crr * N * Math.sign(vf); let along = F.drive * dt / m; vf += along; const stop = (Math.abs(F.brake) + Math.abs(F.roll)) * dt / m; b.vx += fx * along; b.vz += fz * along; { const d = Math.min(Math.abs(vf), stop) * Math.sign(vf); b.vx -= fx * d; b.vz -= fz * d; vf -= d; }
      // --- steering: the rider asks for a turn, never tighter than the bars allow or a rider would dare lean ---
      const v = Math.max(Math.abs(vf), 0.01), kMax = Math.tan(S.delta) / S.wb, want = Math.atan(S.wb * Math.min(kMax, (latMax * G) / (v * v))) * u.steer; b.steer += (want - b.steer) * exp(u.steer ? 6.2 : 8.5, dt); yawRate = (vf * Math.tan(b.steer)) / S.wb;
    }
    b.vx += Ax * dt; b.vz += Az * dt;
    if (!down) {
      b.yaw += yawRate * dt; const s2 = Math.sin(b.yaw), c2 = Math.cos(b.yaw), Rx = c2, Rz = -s2; vl = b.vx * Rx + b.vz * Rz; // turning the frame leaves sideways speed that the tyres must cancel
      const Fx = Math.min(Math.abs(F.drive + F.brake), Fmax), room = Math.sqrt(Math.max(0, Fmax * Fmax - Fx * Fx)), need = (-vl * m) / dt, Fy = clamp(need, -room, room); b.vx += (Rx * Fy * dt) / m; b.vz += (Rz * Fy * dt) / m; F.lat = Fy; const left = Math.abs(vl) - (Math.abs(Fy) * dt) / m; b.slip = left > 1e-3 ? left : 0; b.use = Math.hypot(Fx, Math.min(room, Math.abs(need))) / Fmax;
      b.slipT = b.slip > 0.9 ? b.slipT + dt : Math.max(0, b.slipT - dt * 3); if (b.slip > 0.25) b.skid = true; if (b.slipT > 0.32 && b.slip > 1.6) topple(b, vl > 0 ? 1 : -1);
      // --- lean: balances cornering and side wind, like an inverted pendulum with a rider on top ---
      b.leanV += ((leanFor(vf * yawRate, F.wind, m) - b.lean) * 62 - b.leanV * 13) * dt; b.lean += b.leanV * dt;
      if (Math.abs(vf) < 0.06 && !u.pedal && !u.brake && Math.hypot(g[0], g[1]) < 0.02) { b.vx = b.vz = 0; }
    }
  } else { b.vx += Ax * dt; b.vz += Az * dt; b.steer += (u.steer * 0.12 - b.steer) * exp(3, dt); b.lean += (0 - b.lean) * exp(1.2, dt); }
  // --- move, then deal with walls ---
  const h0 = env.height(b.x, b.z, b.y); b.x += b.vx * dt; b.z += b.vz * dt; const n = env.collide(b); if (n) wall(b, n, dt);
  vertical(b, dt, h0, env.height(b.x, b.z, b.y), env);
  if (down) { b.fall += dt; b.lean += (1.36 * b.fallS - b.lean) * exp(7, dt); if (b.fall > 1.5 && Math.hypot(b.vx, b.vz) < 0.3 && onG) { b.fall = 0; b.slip = b.slipT = 0; b.vx = b.vz = 0; b.lean = 0.25 * b.fallS; b.leanV = 0; b.steer = 0; env.up?.(); } }
  b.odo += Math.abs(vf) * dt;
}
const leanFor = (aLat, wind, m) => Math.atan(aLat / G) + Math.atan(wind / (m * G)) * 0.8;
export function topple(b, s) { if (!b.fall) { b.fall = 1e-3; b.fallS = s || 1; b.crash = Math.hypot(b.vx, b.vz); } }
// Contact with something fixed: lose the speed going in, keep a little bounce, rub along the surface.
export function wall(b, n, dt) {
  const vn = b.vx * n[0] + b.vz * n[1]; if (vn >= 0) return; const e = 0.12, tx = -n[1], tz = n[0], vt = b.vx * tx + b.vz * tz, j = -(1 + e) * vn, rub = Math.min(Math.abs(vt), 0.32 * j) * Math.sign(vt); b.vx += n[0] * j - tx * rub; b.vz += n[1] * j - tz * rub; b.hit = Math.max(b.hit, -vn);
  if (-vn > 5 && !b.fall) topple(b, Math.random() < 0.5 ? 1 : -1); else if (!b.fall && b.bike !== false) { const a = Math.atan2(-tx * Math.sign(vt || 1), -tz * Math.sign(vt || 1)); let d = ((a - b.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; b.yaw += d * Math.min(1, dt * 3.2 * Math.min(1, Math.hypot(vt, vn))); }
}
// Two bodies: momentum is exchanged through one impulse along the contact normal (pointing from the other body to this one).
export function exchange(b, m, o, e = 0.18) { const rv = (b.vx - o.v[0]) * o.n[0] + (b.vz - o.v[1]) * o.n[1]; if (rv >= 0) return 0; const j = (-(1 + e) * rv) / (1 / m + 1 / o.m); b.vx += (o.n[0] * j) / m; b.vz += (o.n[1] * j) / m; o.dv = [(-o.n[0] * j) / o.m, (-o.n[1] * j) / o.m]; b.hit = Math.max(b.hit, -rv); return -rv; }
// Up and down: free fall under g unless the ground is in the way; humps can throw the wheels off the road.
// On foot a stair is climbed without a hop; wheels are thrown up a little by a kerb.
export function vertical(b, dt, h0, h1, env, foot = false) {
  if (b.air === 0) { const vg = foot && h1 - h0 > 0.02 ? 0 : clamp((h1 - h0) / dt, -3.2, 3.2), free = b.y + b.vy * dt - 0.5 * G * dt * dt; if (free <= h1 + 1e-6 || Math.abs(h1 - h0) > 0.3) { b.susV -= (vg - b.vy) * 0.6; b.y = h1; b.vy = vg; } else { b.y = free; b.vy -= G * dt; if (b.y - h1 > 0.012) b.air = dt; } }
  else { b.y += b.vy * dt - 0.5 * G * dt * dt; b.vy -= G * dt; b.air += dt; if (b.y <= h1) { const imp = -b.vy; b.y = h1; b.vy = 0; b.airT = b.air; b.air = 0; b.susV -= Math.min(imp, 5) * 0.75; b.land = imp; if (imp > 7.5) topple(b, 1); } }
  b.susV += (-b.sus * 620 - b.susV * 24) * dt; b.sus = clamp(b.sus + b.susV * dt, -0.09, 0.06);
}
export const JUMP = { bike: 0.3, foot: 0.42 }; // heights reached, metres
export const jumpSpeed = (h) => Math.sqrt(2 * G * h);

// Walking and running: the feet can push only as hard as they grip.
export function stepWalk(b, dt, u, env) {
  const mu = grip(env.soft(b.x, b.z) > 0.6, env.wet), onG = b.air === 0, want = [u.dx * u.v, u.dz * u.v], ax = want[0] - b.vx, az = want[1] - b.vz, a = Math.hypot(ax, az), lim = onG ? Math.min(0.55, mu) * G * dt : 0.6 * dt; b.mu = mu; if (a > 1e-5) { const k = Math.min(1, lim / a); b.vx += ax * k; b.vz += az * k; }
  const h0 = env.height(b.x, b.z, b.y); b.x += b.vx * dt; b.z += b.vz * dt; const n = env.collide(b); if (n) { const vn = b.vx * n[0] + b.vz * n[1]; if (vn < 0) { b.vx -= vn * n[0]; b.vz -= vn * n[1]; } } vertical(b, dt, h0, env.height(b.x, b.z, b.y), env, true); b.odo += Math.hypot(b.vx, b.vz) * dt;
}

// A loose ball or light object: gravity, drag, bounce, rolling with spin, and pushes from anyone who runs into it.
export function stepBall(o, dt, env) {
  const ax = o.vx - env.wind.x * (o.air ? 1 : 0.4), ay = o.vy, az = o.vz - env.wind.z * (o.air ? 1 : 0.4), v = Math.hypot(ax, ay, az), k = (0.5 * env.rho * 0.47 * Math.PI * o.r * o.r * v) / o.m; o.vx -= k * ax * dt; o.vy -= k * ay * dt; o.vz -= k * az * dt;
  const g = env.height(o.x, o.z, o.y) + o.r; if (o.y > g + 0.004 || o.vy > 0.05) { o.air = true; o.y += o.vy * dt - 0.5 * G * dt * dt; o.vy -= G * dt; } o.x += o.vx * dt; o.z += o.vz * dt;
  const h = env.height(o.x, o.z, o.y) + o.r;
  if (o.y <= h) { const imp = -o.vy; o.y = h; const mu = 0.6 - 0.25 * env.wet; if (imp > 0.35) { o.vy = imp * o.e; o.bounce = imp; } else { o.vy = 0; o.air = false; }
    // spin and slide settle into rolling: friction acts at the contact point until it stops slipping
    const sx = o.vx - o.wz * o.r, sz = o.vz + o.wx * o.r, s = Math.hypot(sx, sz), lim = mu * (o.vy ? (1 + o.e) * imp : G * dt); if (s > 1e-4) { const d = Math.min(lim, s / 3.5); o.vx -= (sx / s) * d; o.vz -= (sz / s) * d; const q = (d * 2.5) / o.r; o.wz += (sx / s) * q; o.wx -= (sz / s) * q; }
    if (!o.vy) { const V = Math.hypot(o.vx, o.vz), c = (env.soft(o.x, o.z) > 0.6 ? 0.055 : 0.014) * G * dt, gr = env.grad(o.x, o.z, o.y); o.vx -= gr[0] * G * dt * (5 / 7); o.vz -= gr[1] * G * dt * (5 / 7); if (V > 1e-4) { const f = Math.max(0, 1 - c / V); o.vx *= f; o.vz *= f; o.wx *= f; o.wz *= f; } } }
  const n = env.collideBall?.(o); if (n) { const vn = o.vx * n[0] + o.vz * n[1]; if (vn < 0) { o.vx -= (1 + o.e) * vn * n[0]; o.vz -= (1 + o.e) * vn * n[1]; o.bounce = -vn; } }
}
