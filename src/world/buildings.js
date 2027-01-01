// Extrudes real footprints and dresses them with storey-accurate facades, roof slabs, parapets and roof clutter.
import * as THREE from 'three';
import { U, tex, Geo, pts, mulberry, hex, quality } from './shared.js';
import { triangulate } from './ground.js';
import { surface, bevel, shiny } from './surface.js';

// bay width and storey height match the facade paintings; tint multiplies only plain wall
const STYLE = {
  dept: { t: 'dept', bay: 4, fh: 3.7, tint: ['#ffffff'], roof: 'slab', trim: '#d2ccbe' },
  block: { t: 'block', bay: 4, fh: 3.7, tint: ['#ffffff'], roof: 'parapet', trim: '#ece7da', wall: '#ebe5d6', pil: 'ashlar', hood: [2.4, 0.62, 0.2, '#f1ece0'] },
  ece: { t: 'ece', bay: 4, fh: 3.7, tint: ['#ffffff'], roof: 'parapet', trim: '#f4f2ec', wall: '#eeece6', pil: 'white', hood: [2.62, 0.4, 0.12, '#f4f2ec'] },
  dms: { t: 'dms', bay: 4, fh: 3.7, tint: ['#ffffff'], roof: 'slab', trim: '#b7b5ae', hood: [2.68, 0.35, 0.1, '#efede7'] },
  wing: { t: 'wing', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'slab', trim: '#cfc6b2', box: '#ccc3b0' },
  lib: { t: 'lib', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'slab', trim: '#d3cab6' },
  hall2: { t: 'lib', bay: 4, fh: 6.4, tint: ['#ffffff'], roof: 'slab', trim: '#d3cab6', r0: 1 },
  coe: { t: 'coe', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'parapet', trim: '#cdccc5', wall: '#b9bab6' },
  works: { t: 'works', bay: 4, fh: 6, tint: ['#ffffff'], roof: 'slab', trim: '#b9b09e' },
  library: { t: 'dept', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'slab', trim: '#dcd7cb' },
  prabha: { t: 'prabha', bay: 4, fh: 3.2, tint: ['#ffffff'], roof: 'parapet', trim: '#eceae4' },
  vltc: { t: 'vltc', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'parapet', trim: '#dcc9a8' },
  aurobindo: { t: 'aurobindo', bay: 4, fh: 3.3, tint: ['#ffffff'], roof: 'parapet', trim: '#b89f86' },
  peach: { t: 'peach', bay: 4, fh: 3.3, tint: ['#ffffff'], roof: 'parapet', trim: '#d9a88c' },
  brown: { t: 'brown', bay: 4, fh: 3.3, tint: ['#ffffff'], roof: 'parapet', trim: '#c9c4bc' },
  oldhostel: { t: 'oldhostel', bay: 4, fh: 3.3, tint: ['#fff6e2', '#ffeccc', '#fbf3e6'], roof: 'parapet', trim: '#b9765a' },
  quarters: { t: 'quarters', bay: 4, fh: 3.2, tint: ['#ffffff', '#fdf0d8', '#f6e6da'], roof: 'parapet', trim: '#e2dccf' },
  bungalow: { t: 'quarters', bay: 4, fh: 3.2, tint: ['#fff4de', '#ffe9cf', '#f7f3ea'], roof: 'slab', trim: '#e2dccf' },
  guest: { t: 'quarters', bay: 4, fh: 3.6, tint: ['#ffffff'], roof: 'slab', trim: '#f2f0ea' },
  canteen: { t: 'dept', bay: 4, fh: 5.2, tint: ['#ffffff'], roof: 'slab', trim: '#dedad0' },
  sports: { t: 'workshop', bay: 4, fh: 5, tint: ['#ffffff'], roof: 'slab', trim: '#cfc9bc' },
  workshop: { t: 'workshop', bay: 4, fh: 6, tint: ['#ffffff'], roof: 'slab', trim: '#cfc9bc' },
  stone: { t: 'stone', bay: 4, fh: 3.3, tint: ['#ffffff', '#fbf4e8'], roof: 'parapet', trim: '#a89c86' },
  varun: { t: 'varun', bay: 4, fh: 3.4, tint: ['#ffffff'], roof: 'parapet', trim: '#8c3f30', wall: '#e6cb90' },
  aravali: { t: 'aravali', bay: 4, fh: 3.4, tint: ['#ffffff'], roof: 'parapet', trim: '#efe7d6' },
  miic: { t: 'aravali', bay: 4, fh: 3.8, tint: ['#f6f8fb'], roof: 'parapet', trim: '#f1f1ee' },
  chandra: { t: 'chandra', bay: 4, fh: 3.4, tint: ['#ffffff'], roof: 'parapet', trim: '#a47a58' },
  chandraw: { t: 'chandra', bay: 4, fh: 4.2, tint: ['#ffffff'], roof: 'slab', trim: '#e4d4b4' },
  tower: { t: 'tower', bay: 4, fh: 3.2, tint: ['#ffffff'], roof: 'parapet', trim: '#d6c8ae' },
  hall: { t: 'workshop', bay: 4, fh: 9, tint: ['#fff6ea'], roof: 'slab', trim: '#a8483a' },
  shed: { t: 'quarters', bay: 4, fh: 2.9, tint: ['#ffffff', '#f3ecdd', '#e8eef2'], roof: 'slab', trim: '#cfd2d2' },
  canopy: { t: 'workshop', bay: 4, fh: 2.9, tint: ['#ffffff'], roof: 'slab', trim: '#b9bec2' },
  temple: { t: 'quarters', bay: 4, fh: 4, tint: ['#ffd9b8'], roof: 'parapet', trim: '#f1d9bd' },
  hand: { t: 'peach', bay: 4, fh: 4.15, tint: ['#ffffff'], roof: 'slab', trim: '#e2dccf' },
  spice: { t: 'peach', bay: 4, fh: 3.6, tint: ['#ffcfc0'], roof: 'slab', trim: '#6a6460' },
  town: { t: 'town', bay: 4, fh: 3.2, tint: ['#ffffff', '#fbe9cf', '#f7d9bf', '#f3cdb8', '#e9e3d6', '#dfe6e2', '#f6e3a8', '#d9c7b4', '#f4b9a0', '#e8d9c9'], roof: 'parapet', trim: '#d8d1c4' },
};

export function facadeMaterial(name) {
  const m = new THREE.MeshStandardMaterial({ map: tex(`f_${name}`), normalMap: tex(`f_${name}_n`, { srgb: false }), roughnessMap: tex(`f_${name}_m`, { srgb: false }), roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vWp; float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}')
      .replace('#include <color_fragment>', `vec3 mk=texture2D(roughnessMap,vRoughnessMapUv).rgb; diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,mk.b);
        diffuseColor.rgb*=mix(.62,1.,smoothstep(-.1,1.5,vWp.y)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.78,.68),smoothstep(1.1,.0,vWp.y)*.5*mk.b);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat glassy=smoothstep(.35,.08,mk.g)*mk.r;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec2 id=floor(vMapUv*vec2(8.,4.)); float r=hh(id+floor(vWp.xz*.045)); float on=step(.52,r)*mk.r; vec3 wc=mix(vec3(1.,.62,.28),vec3(.86,.93,1.),step(.82,fract(r*7.3)));
          totalEmissiveRadiance+=wc*on*(.35+.65*fract(r*13.7))*uNight*uNight*1.5; }`)
      .replace('#include <lights_fragment_begin>', 'normal=normalize(mix(normal,nonPerturbedNormal,glassy*.8));\n#include <lights_fragment_begin>').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColorBlended=mix(material.specularColorBlended,vec3(.11,.125,.14),glassy);');
  };
  m.customProgramCacheKey = () => 'facade'; return bevel(shiny(m), 0.05);
}

export function buildBuildings(scene, w) {
  const grp = new THREE.Group(); scene.add(grp);
  const mats = {}, cells = new Map(), rnd = mulberry(5), solids = [], posts = [], info = new Map();
  const roofM = new THREE.MeshStandardMaterial({ map: tex('roof'), roughness: 0.95, vertexColors: true });
  const trimM = new THREE.MeshStandardMaterial({ map: tex('plaster'), roughness: 0.85, vertexColors: true });
  const sheetM = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35, vertexColors: true }); // corrugated metal
  sheetM.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <color_fragment>', '#include <color_fragment>\n float cw=.5+.5*sin(vC.x*18.); diffuseColor.rgb*=mix(.92,.70+.42*cw,smoothstep(90.,18.,length(vViewPosition)))*(.94+.06*step(.02,fract(vC.y/3.)));'); }; sheetM.defines = { USE_UV: '' }; sheetM.customProgramCacheKey = () => 'sheet';
  const solarM = new THREE.MeshStandardMaterial({ color: 0x0e1c3a, roughness: 0.16, metalness: 0.45 });
  solarM.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 g=fract(vC); float fr=max(step(.975,g.x)+step(g.x,.025),step(.97,g.y)+step(g.y,.03)); vec2 c=fract(vC*vec2(6.,6.)); float ln=max(step(.95,c.x),step(.95,c.y))*smoothstep(60.,15.,length(vViewPosition)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.2,.3),ln*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.57,.6),clamp(fr,0.,1.)); }'); }; solarM.defines = { USE_UV: '' }; solarM.customProgramCacheKey = () => 'solar';
  const ashM = new THREE.MeshStandardMaterial({ map: tex('sandstone'), normalMap: tex('sandstone_n', { srgb: false }), roughness: 0.92, vertexColors: true });
  surface(roofM, 'roof', { bump: 0.8 }); bevel(surface(trimM, 'plaster', { bump: 0.7 }), 0.04); bevel(surface(ashM, 'sandstone'), 0.045); shiny(solarM);
  const SHEET = { 1: hex(0x6f9fd8), 3: hex(0xb9483a), 4: hex(0xc3c7c9), 5: hex(0xeef0f0) };
  // rows of tilted panels, lined up with the building and kept inside its outline
  const solar = (geo, ring, holes, y, cx, cz, dense) => {
    let bi = 0, bl = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > bl) { bl = l; bi = i; } }); const a = ring[bi], b = ring[(bi + 1) % ring.length]; let ux = (b[0] - a[0]) / bl, uz = (b[1] - a[1]) / bl; if (Math.abs(ux) < Math.abs(uz)) [ux, uz] = [-uz, ux]; if (ux < 0) { ux = -ux; uz = -uz; } const vx = -uz, vz = ux; // v points roughly south
    let e = 0; ring.forEach((p) => { e = Math.max(e, Math.hypot(p[0] - cx, p[1] - cz)); }); const pw = 2.1, pd = 1.9, gap = dense ? 1.95 : 3.1, ok = (x, z) => inside(ring, x, z) && !holes.some((h) => inside(h, x, z)), m = 0.9;
    for (let j = -Math.ceil(e / gap); j <= e / gap; j++) for (let i = -Math.ceil(e / pw); i <= e / pw; i++) { const x = cx + ux * i * pw + vx * j * gap, z = cz + uz * i * pw + vz * j * gap, hx = pw / 2 + m, hz = pd / 2 + m; if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([s, t]) => ok(x + ux * s * hx + vx * t * hz, z + uz * s * hx + vz * t * hz))) continue; if (!dense && Math.sin(i * 0.9 + j * 5.3) > 0.86) continue;
      const P = (s, t) => [x + (ux * s * pw) / 2 + (vx * t * pd) / 2, y + (dense ? 0.12 : 0.42) - t * (dense ? 0.06 : 0.3), z + (uz * s * pw) / 2 + (vz * t * pd) / 2], n = [vx * 0.3, 0.95, vz * 0.3]; geo.quad(P(-1, 1), P(1, 1), P(1, -1), P(-1, -1), n, [i, j, i + 1, j + 1]); }
  };
  const S = 170, bin = (x, z, k) => { const id = `${Math.floor(x / S)},${Math.floor(z / S)}|${k}`; if (!cells.has(id)) cells.set(id, new Geo()); return cells.get(id); };
  w.b.forEach((b) => {
    const [id, style, floors, camp, , fh0, roof] = b, st = STYLE[style] || STYLE.town, rings = b.slice(7), fh = fh0 || st.fh, H = floors * fh;
    const R = rings.map((r) => { const p = pts(r); let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return { p, a }; });
    if (R[0].a < 0) { R[0].p.reverse(); rings[0] = R[0].p.flat().map((v) => v * 10); } // outer ring: positive area with z down
    R.slice(1).forEach((h, i) => { if (h.a > 0) { h.p.reverse(); rings[i + 1] = h.p.flat().map((v) => v * 10); } });
    const cx = R[0].p.reduce((s, p) => s + p[0], 0) / R[0].p.length, cz = R[0].p.reduce((s, p) => s + p[1], 0) / R[0].p.length;
    const g = bin(cx, cz, st.t), rf = bin(cx, cz, 'roof'), tr = bin(cx, cz, 'trim'), tint = hex(st.tint[Math.floor(rnd() * st.tint.length)]), trim = hex(st.trim);
    const area = Math.abs(R[0].a) / 2; info.set(id, { H, cx, cz, ring: R[0].p, area, st });
    if (style === 'hand') { R[0].p.forEach((p, i) => { const q = R[0].p[(i + 1) % R[0].p.length]; solids.push([...p, ...q, H]); }); return; } // drawn in its own module
    if (style === 'canopy') { // open parking shed: posts and a roof you can ride under
      const y = 2.85, rgb = SHEET[roof] || trim, sh = bin(cx, cz, 'sheet'); triangulate(sh, rings, y + 0.12, 1, rgb); const under = new Geo(); triangulate(under, rings, y, 1, [0.4, 0.42, 0.44]); for (let i = 0; i < under.i.length; i += 3) [under.i[i], under.i[i + 1]] = [under.i[i + 1], under.i[i]]; for (let i = 1; i < under.n.length; i += 3) under.n[i] = -1; { const k = sh.count; sh.p.push(...under.p); sh.n.push(...under.n); sh.u.push(...under.u); sh.c.push(...under.c); under.i.forEach((v) => sh.i.push(k + v)); }
      R.forEach(({ p }) => p.forEach(([ax, az], i) => { const [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az); if (L < 0.1) return; const ry = Math.atan2(-(bz - az), bx - ax); tr.box((ax + bx) / 2, y - 0.08, (az + bz) / 2, L, 0.26, 0.08, ry, trim, 2); const n = Math.max(1, Math.round(L / 5.2)); for (let k = 0; k < n; k++) { const t = (k + 0.04) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; tr.box(x, 0, z, 0.12, y, 0.12, ry, hex(0x6d747a), 2); posts.push([x, z, 0.12, 2.9]); } })); if (roof === 2) solar(bin(cx, cz, 'solar'), R[0].p, [], y + 0.14, cx, cz, true); return;
    }
    R.forEach(({ p }, ri) => {
      for (let i = 0; i < p.length; i++) {
        const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
        solids.push([ax, az, bx, bz, H]);
        const tx = (bx - ax) / L, tz = (bz - az) / L, nx = tz, nz = -tx; // outward for positive area, z down
        const pil = st.pil && isPier(p, i);
        if (pil) { // the outline shows every stone pier as a small bump: build it up past the roof
          const D = pil + 0.5, g2 = st.pil === 'ashlar' ? bin(cx, cz, 'ashlar') : tr, X = (ax + bx) / 2 - nx * (D / 2 - 0.06), Z = (az + bz) / 2 - nz * (D / 2 - 0.06), ry = Math.atan2(-tz, tx), c = st.pil === 'ashlar' ? [0.96, 0.93, 0.88] : tint;
          g2.box(X, 0, Z, L + 0.1, H + 1.75, D, ry, c, 2.6); tr.box(X, H + 1.75, Z, L + 0.28, 0.14, D + 0.2, ry, trim, 2);
        }
        const turn = (u, v, q) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, m = Math.hypot(q[0] - v[0], q[1] - v[1]) || 1; return ((v[0] - u[0]) * (q[1] - v[1]) - (v[1] - u[1]) * (q[0] - v[0])) / l / m > 0.4; }, n = p.length, ca = turn(p[(i + n - 1) % n], p[i], p[(i + 1) % n]), cb = turn(p[i], p[(i + 1) % n], p[(i + 2) % n]);
        const bays = Math.max(1, Math.round(L / st.bay)), plain = L < 2.1, off = Math.floor(rnd() * 4);
        for (let f = 0; f < floors; f++) {
          const row = st.r0 && !f ? st.r0 : f === 0 ? 0 : 1 + ((f - 1) % 3), y0 = f * fh, y1 = y0 + fh, v0 = row / 4, v1 = v0 + 0.25;
          const rub = plain && st.t === 'stone', u0 = rub ? 0.208 : plain ? 0.004 : off / 4, u1 = rub ? 0.208 + Math.min(0.12, L / 16) : plain ? 0.018 : (off + bays) / 4; // a narrow return wall: bare rubble at its true size
          // seen from outside, the wall runs from b to a
          g.quad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], [nx, 0, nz], [u0, v0, u1, v1], tint); if (camp && (ca || cb)) { const xa = ca && !cb ? 100 : ca ? L / 2 : L - 100, xb = xa - L, hw = ca && cb ? L / 2 : 100; g.edge([xb, xa, xa, xb], [0, 0, 0, 0], hw, 100); } // round the outer corners
        }
        const ry = Math.atan2(-tz, tx), mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (camp && st.hood && L > 2.6 && !pil) { const [hy, hd, hh, hc] = st.hood, c = hex(hc); for (let f = 0; f < floors; f++) tr.box(mx + nx * (hd / 2 - 0.05), f * fh + hy, mz + nz * (hd / 2 - 0.05), L, hh, hd, ry, c, 2); } // sun hoods over each strip of windows
        if (camp && st.box && !plain) for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) if ((off + k) % 2 === 0) { const s = L / bays, t = L - (k + 0.5) * s; tr.box(ax + tx * t + nx * 0.28, f * fh + 1.92, az + tz * t + nz * 0.28, 2.4 * (s / 4), 1.92, 0.68, ry, hex(st.box), 2); }
        if (camp && ri === 0) {
          if (st.roof === 'slab') { tr.box(mx + nx * 0.2, H - 0.12, mz + nz * 0.2, L + 0.86, 0.42, 0.86, ry, trim, 2); }
          else { tr.box(mx - nx * 0.1, H, mz - nz * 0.1, L + 0.2, 0.95, 0.24, ry, st.wall ? hex(st.wall) : tint, 2); tr.box(mx, H + 0.9, mz, L + 0.3, 0.12, 0.42, ry, trim, 2); }
        } else { // town parapet: just the two visible faces
          const c = tint.map((v) => v * 0.94), h = H + 0.85; tr.quad([bx, H, bz], [ax, H, az], [ax, h, az], [bx, h, bz], [nx, 0, nz], [0, 0, L / 2, 0.42], c); tr.quad([ax, H, az], [bx, H, bz], [bx, h, bz], [ax, h, az], [-nx, 0, -nz], [0, 0, L / 2, 0.42], c);
        }
      }
    });
    if (SHEET[roof]) triangulate(bin(cx, cz, 'sheet'), rings, H + 0.34, 1, SHEET[roof]); else triangulate(rf, rings, H + 0.02, 6, [1, 1, 1]);
    if (roof === 2 || roof === 5) solar(bin(cx, cz, 'solar'), R[0].p, R.slice(1).map((h) => h.p), H + (roof === 5 ? 0.34 : 0.02), cx, cz, false);
    // roof clutter: water tanks and a stair head
    if (area > 70 && !SHEET[roof] && !['prabha', 'canteen', 'temple', 'vltc', 'works', 'wing', 'hall2', 'coe'].includes(style)) {
      const n = Math.min(6, 1 + Math.floor(area / 420));
      for (let k = 0; k < n; k++) {
        const a = Math.floor(rnd() * R[0].p.length), q = R[0].p[a], t = 0.22 + rnd() * 0.5, x = q[0] + (cx - q[0]) * t, z = q[1] + (cz - q[1]) * t; if (!inside(R[0].p, x, z) || R.slice(1).some((h) => inside(h.p, x, z))) continue;
        if (k === 0 && area > 130 && floors > 1) tr.box(x, H, z, 3.4, 2.5, 4.2, 0.24, tint, 2);
        else { tr.box(x, H, z, 1.5, 0.5, 1.5, 0.24, trim, 2); tr.add(TANK, new THREE.Matrix4().makeTranslation(x, H + 0.5, z), rnd() < 0.72 ? [0.018, 0.018, 0.02] : [0.7, 0.7, 0.68]); }
      }
    }
  });
  const parts = [];
  cells.forEach((g, k) => {
    if (!g.count) return; const t = k.split('|')[1];
    const m = t === 'roof' ? roofM : t === 'trim' ? trimM : t === 'sheet' ? sheetM : t === 'solar' ? solarM : t === 'ashlar' ? ashM : (mats[t] ||= facadeMaterial(t));
    const o = new THREE.Mesh(g.build(), m); o.castShadow = t !== 'roof' || true; o.receiveShadow = true; grp.add(o); parts.push([o, t === 'trim' ? 520 : t === 'solar' ? 700 : 1700]);
  });
  // far blocks fade into haze: drop their roof detail first, then the block
  const update = (p) => parts.forEach(([o, d]) => { const s = o.geometry.boundingSphere; const q = Math.hypot(s.center.x - p.x, s.center.z - p.z) - s.radius; o.visible = q < d * quality.far; o.castShadow = q < 130; });
  return { solids, posts, info, trimM, update };
}
// Is edge i the outer face of a small bump in an outline (a pier)? Returns how far it sticks out, or 0.
function isPier(p, i) {
  const n = p.length, e = (k) => { const a = p[(k + n) % n], b = p[(k + 1 + n) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; }, q = e(i), a = e(i - 1), b = e(i + 1), nx = q[1], nz = -q[0];
  return q[2] > 1.4 && q[2] < 4 && a[2] > 0.9 && a[2] < 3.6 && b[2] > 0.9 && b[2] < 3.6 && a[0] * nx + a[1] * nz > 0.75 && b[0] * nx + b[1] * nz < -0.75 ? Math.min(a[2], b[2]) : 0;
}
const TANK = new THREE.CylinderGeometry(0.56, 0.6, 1.25, 8);
export function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
