// Terrain, blended soil and grass, roads, pavements, kerbs and lane markings.
import * as THREE from 'three';
import { U, tex, Geo, pts, groundHeight, quality, hex } from './shared.js';
import { surface, bevel, shiny } from './surface.js';

const AO = `
  uniform sampler2D aoMap2,nzMap; uniform vec4 wBounds; uniform float uWet,uRain,uTm; varying vec3 vW; float gPud;
  float groundAO(){ return texture2D(aoMap2,(vW.xz-wBounds.xy)*wBounds.zw).r; }
  float gh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec2 ripple(vec2 p){ vec2 o=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.6:3.7)+float(k)*7.3, i=floor(q), f=fract(q)-.5; float r=gh(i+float(k)*31.), t=fract(uTm*(1.1+r*.5)+r*9.); vec2 c=f-(vec2(r,gh(i+9.))-.5)*.5; float d=length(c); o+=c/max(d,.02)*sin((d-t*.5)*46.)*smoothstep(.07,.0,abs(d-t*.5))*(1.-t); } return o; }`;
let nz; export const noiseTex = () => (nz ||= tex('plaster', { srgb: false }));
let uid = 0;
export function flatGround(mat, extra, soft = false) { // adds baked contact shade and world position to a flat material
  const key = `flat${++uid}`; mat.customProgramCacheKey = () => key; // each variant needs its own compiled shader
  mat.onBeforeCompile = (s) => {
    s.uniforms.aoMap2 = U.ao; s.uniforms.wBounds = U.bounds; s.uniforms.splat = U.splat; s.uniforms.uNight = U.night; s.uniforms.uWet = U.wet; s.uniforms.uRain = U.rain; s.uniforms.uTm = U.time; s.uniforms.nzMap = { value: noiseTex() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${AO}`).replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=mix(.6,1.,groundAO());');
    if (extra) extra(s);
    // rain: darker, shinier surfaces, standing water in the low patches, rings where drops land
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { float q=texture2D(nzMap,vW.xz*.021).r*.6+texture2D(nzMap,vW.zx*.093+.3).r*.4; gPud=${soft ? '.0' : 'smoothstep(.945,.985,q+uWet*.045)*uWet'}; diffuseColor.rgb*=mix(1.,${soft ? '.72' : '.56'},uWet); roughnessFactor=mix(roughnessFactor,${soft ? '.78' : 'mix(.42,.05,gPud)'},uWet); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=mix(1.,.3,uWet*(1.-gPud*.6));').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(uWet>.01){ vec2 rp=uRain>.01?ripple(vW.xz)*min(uRain*6.,1.)*.22*smoothstep(26.,8.,length(vViewPosition)):vec2(0.); vec3 up=normalize((viewMatrix*vec4(rp.x,1.,rp.y,0.)).xyz); normal=normalize(mix(normal,up,max(gPud,uWet*.35))); }');
  };
  return mat;
}

export function bakeMaps(w) {
  const [x0, z0, x1, z1] = w.bounds, W = x1 - x0, D = z1 - z0, N = quality.level === 'low' ? 1024 : 2048;
  U.bounds.value.set(x0, z0, 1 / W, 1 / D);
  const cv = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(N / W, 0, 0, N / D, (-x0 * N) / W, (-z0 * N) / D); return g; };
  const ring = (g, f, s = 0) => { for (let i = s; i < f.length; i += 2) g[i === s ? 'moveTo' : 'lineTo'](f[i] / 10, f[i + 1] / 10); g.closePath(); };
  const poly = (g, rings) => { g.beginPath(); rings.forEach((r) => ring(g, r)); g.fill('evenodd'); };
  const a = cv(), m = cv(), o = cv();
  a.fillStyle = 'rgb(58,16,10)'; a.fillRect(x0, z0, W, D);
  a.fillStyle = 'rgb(122,38,58)'; poly(a, [w.campus]);
  const col = { forest: 'rgb(70,185,30)', scrub: 'rgb(80,120,10)', grass: 'rgb(205,20,120)', sand: 'rgb(0,0,0)', pitch: 'rgb(222,0,120)', lawn: 'rgb(255,0,235)', court: 'rgb(0,0,0)', paved: 'rgb(0,0,0)', plaza: 'rgb(20,0,0)', apron: 'rgb(0,0,0)', concrete: 'rgb(0,0,0)', slate: 'rgb(0,0,0)', tile: 'rgb(0,0,0)', slab: 'rgb(0,0,0)' }; const HARD = new Set(['court', 'paved', 'plaza', 'apron', 'concrete', 'slate', 'tile', 'slab']);
  w.area.forEach((r) => { a.fillStyle = col[r[0]]; a.beginPath(); ring(a, r, 1); a.fill(); });
  a.strokeStyle = 'rgba(16,10,0,.5)'; a.lineCap = a.lineJoin = 'round'; // worn verges
  w.ways.forEach(([, wd, , , ix]) => { a.lineWidth = wd / 10 + 3.4; a.beginPath(); ix.forEach((k, i) => a[i ? 'lineTo' : 'moveTo'](w.nodes[k * 2] / 10, w.nodes[k * 2 + 1] / 10)); a.stroke(); });
  m.fillStyle = '#fff'; m.fillRect(x0, z0, W, D); m.fillStyle = '#000';
  w.road.forEach((p) => poly(m, p)); w.pav.forEach((p) => poly(m, p)); w.b.forEach((b) => poly(m, b.slice(7)));
  w.area.forEach((r) => { if (HARD.has(r[0])) { m.beginPath(); ring(m, r, 1); m.fill(); } });
  o.fillStyle = '#fff'; o.fillRect(x0, z0, W, D); o.fillStyle = o.strokeStyle = 'rgba(0,0,0,.72)'; o.lineWidth = 2.2; o.lineJoin = 'round';
  w.b.forEach((b) => { o.beginPath(); b.slice(7).forEach((r) => ring(o, r)); o.fill('evenodd'); o.stroke(); });
  o.fillStyle = 'rgba(0,0,0,.33)';
  for (let i = 0; i < w.trees.length; i += 4) { o.beginPath(); o.arc(w.trees[i] / 10, w.trees[i + 1] / 10, [3, 1.1, 2.7, 3.2, 1.2, 3, 1, 1][w.trees[i + 2]] * w.trees[i + 3] / 100, 0, 7); o.fill(); }
  const A = a.getImageData(0, 0, N, N).data, Mk = m.getImageData(0, 0, N, N).data, Od = o.getImageData(0, 0, N, N).data;
  for (let i = 0; i < A.length; i += 4) A[i + 3] = Mk[i];
  let ao = new Uint8Array(N * N); for (let i = 0; i < ao.length; i++) ao[i] = Od[i * 4];
  for (let pass = 0; pass < 2; pass++) { // small box blur in both directions
    const t = new Uint8Array(ao.length);
    for (let y = 0; y < N; y++) for (let x = 2; x < N - 2; x++) { const k = y * N + x; t[k] = (ao[k - 2] + ao[k - 1] + ao[k] + ao[k + 1] + ao[k + 2]) / 5; }
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { const k = y * N + x; ao[k] = (t[k - 2 * N] + t[k - N] + t[k] + t[k + N] + t[k + 2 * N]) / 5; }
  }
  const mk = (d, f) => { const t = new THREE.DataTexture(d, N, N, f); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  U.splat.value = mk(new Uint8Array(A.buffer), THREE.RGBAFormat); U.ao.value = mk(ao, THREE.RedFormat);
  // Lets gameplay ask what is under the wheels: 1 is soft ground, 0 is road or paving.
  return (x, z) => { const i = Math.floor(((x - x0) / W) * N), j = Math.floor(((z - z0) / D) * N); return i < 0 || j < 0 || i >= N || j >= N ? 1 : A[(j * N + i) * 4 + 3] / 255; };
}

function triangulate(g, rings, y, s, col) {
  const V = rings.map((r) => pts(r).map(([x, z]) => new THREE.Vector2(x, z)));
  if (THREE.ShapeUtils.isClockWise(V[0])) V[0].reverse();
  V.slice(1).forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
  const f = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)), k = g.count;
  V.flat().forEach((p) => g.v(p.x, y, p.y, 0, 1, 0, p.x / s, p.y / s, col));
  f.forEach(([a, b, c]) => g.i.push(k + a, k + c, k + b)); // y-up: flip because z points south
}
export { triangulate };

function ribbon(g, line, w, y, s = 1, col, dash) { // flat strip along a polyline, optional [on, off] dashes
  let d = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
    const tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz * w / 2, nz = tx * w / 2;
    const seg = (a, b) => g.quad([ax + tx * a + nx, y, az + tz * a + nz], [ax + tx * b + nx, y, az + tz * b + nz], [ax + tx * b - nx, y, az + tz * b - nz], [ax + tx * a - nx, y, az + tz * a - nz], [0, 1, 0], [(d + a) / s, 0, (d + b) / s, 1], col);
    if (!dash) seg(0, L); else { const P = dash[0] + dash[1]; for (let q = Math.floor(d / P) * P; q < d + L; q += P) { const a = Math.max(q, d) - d, b = Math.min(q + dash[0], d + L) - d; if (b > a + 0.05) seg(a, b); } }
    d += L;
  }
}
export { ribbon };

export const HUMP = 0.075; // metres
export const deckHeight = (z) => { const s = (a, b) => { const t = Math.min(1, Math.max(0, (z - a) / (b - a))); return t * t * (3 - 2 * t); }; return 6.4 * s(112, 300) * (1 - s(600, 775)); };

// Sand blown in from the verges: heaviest where paving meets open soil, broken up by noise.
const DUST = `float ed=texture2D(splat,(vW.xz-wBounds.xy)*wBounds.zw).a, dn=texture2D(nzMap,vW.xz*.09).r*.6+texture2D(nzMap,vW.zx*.63).r*.4; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.37,.26),smoothstep(.02,.55,ed)*smoothstep(.55,.95,dn+ed*.25)*.62);`;
export function buildGround(scene, w) {
  const grp = new THREE.Group(); scene.add(grp);
  const soil = tex('soil'), grass = tex('grass'), litter = tex('litter'), soilN = tex('soil_n', { srgb: false }), grassN = tex('grass_n', { srgb: false });
  // --- terrain ---
  const xs = [-4200, -2600, -1500, -1080, -400, 300, 900, 1195]; for (let x = 1225; x <= 2350; x += 30) xs.push(x); xs.push(2700, 3400, 4600);
  const zs = []; for (let z = -3000; z <= 3000; z += 40) zs.push(z);
  const g = new Geo(false);
  zs.forEach((z) => xs.forEach((x) => { const e = 6, h = groundHeight(x, z), nx = groundHeight(x - e, z) - groundHeight(x + e, z), nz = groundHeight(x, z - e) - groundHeight(x, z + e), l = Math.hypot(nx, 2 * e, nz); g.v(x, h, z, nx / l, (2 * e) / l, nz / l, x / 5, z / 5); }));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const k = j * xs.length + i; g.i.push(k, k + xs.length, k + 1, k + 1, k + xs.length, k + xs.length + 1); }
  const mat = new THREE.MeshStandardMaterial({ map: soil, normalMap: soilN, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
  flatGround(mat, (s) => {
    s.uniforms.tG = { value: grass }; s.uniforms.tL = { value: litter }; s.uniforms.tGN = { value: grassN };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D splat,tG,tL,tGN; float gW;
      vec3 duo(sampler2D t, vec2 p, float r, float far){ mat2 m=mat2(.8,.6,-.6,.8); vec3 a=texture2D(t,p).rgb; vec3 b=texture2D(t,m*p*.41+.31).rgb; vec3 c=textureLod(t,p,9.).rgb; vec3 q=mix(a,b,.25+.5*r); return mix(q,c*(.72+.56*(texture2D(t,m*p*.057).g/max(c.g,.05)*.5+.0)),far); }`)
      .replace('#include <map_fragment>', `
      vec2 P=vW.xz; vec2 sp=(P-wBounds.xy)*wBounds.zw;
      float n1=texture2D(map,P*.0137).g, n2=texture2D(map,P.yx*.0031+.2).g, n3=texture2D(tG,P*.061).g;
      vec2 wob=(vec2(n1,n3)-.5)*.0035; vec4 S=texture2D(splat,sp+wob);
      bool outs=sp.x<0.||sp.y<0.||sp.x>1.||sp.y>1.; if(outs) S=vec4(.3,.42,.05,1.);
      float r=smoothstep(.24,.36,n1); float far=smoothstep(25.,150.,length(vViewPosition)); vec3 cs=duo(map,P/5.,r,far)*mix(.84,1.12,n2*1.4), cg=duo(tG,P/3.1,r,far), cl=duo(tL,P/4.3,r,far);
      float hh=dot(cg,vec3(.5)), v1=(n1-.30)*2.6, v3=(n3-.10)*3.2;
      float gw=smoothstep(.30,.70,S.r+v1*.55+v3*.45+(hh-.14)*.8); float lw=smoothstep(.3,.7,S.g+v1*.4);
      vec3 dry=mix(vec3(1.32,1.16,.82),vec3(1.02,1.18,.78),S.b); cg*=mix(dry,vec3(.90,1.12,.66)*1.02,smoothstep(.55,.95,S.b)); cg=mix(cg,cg*vec3(1.22,1.06,.8),smoothstep(.27,.35,n2)*(1.-S.b));
      vec3 gc=mix(cs,cl,lw); gc=mix(gc,cg,gw); gW=gw; diffuseColor.rgb*=gc*mix(.5,1.,outs?1.:groundAO());`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 mn=mix(texture2D(normalMap,vW.xz/5.).xyz,texture2D(tGN,vW.xz/3.1).xyz,gW)*2.-1.; mn.xy*=1.15*(1.-.8*smoothstep(20.,90.,length(vViewPosition))); normal=normalize(tbn*mn);`);
  }, true);
  const terrain = new THREE.Mesh(g.build(), mat); terrain.receiveShadow = true; terrain.renderOrder = -5; grp.add(terrain);

  // --- roads ---
  const mk = (geo, m, order) => { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.renderOrder = order; grp.add(o); return o; };
  const split = (list, y, s) => { // group cells so off-screen road is culled
    const b = new Map(); list.forEach((p) => { const k = `${Math.floor(p[0][0] / 5400)},${Math.floor(p[0][1] / 5400)}`; if (!b.has(k)) b.set(k, new Geo(false)); triangulate(b.get(k), p, y, s); }); return [...b.values()].map((q) => q.build());
  };
  const asph = flatGround(new THREE.MeshStandardMaterial({ map: tex('asphalt'), normalMap: tex('asphalt_n', { srgb: false }), roughness: 0.92, normalScale: new THREE.Vector2(0.8, 0.8), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D splat;').replace('#include <map_fragment>', `#include <map_fragment>
      { float q=texture2D(map,vW.xz*.011).g, q2=texture2D(map,vW.zx*.043+.4).g; diffuseColor.rgb*=1.55+1.5*q+1.6*(q2-.09); vec2 pc=floor(vW.xz/vec2(23.,17.)); float ph=gh(pc); vec2 pf=fract(vW.xz/vec2(23.,17.)); float patch_=step(.86,ph)*step(.2,pf.x)*step(pf.x,.62)*step(.3,pf.y)*step(pf.y,.7); diffuseColor.rgb*=1.-.10*patch_; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.33,.25),smoothstep(.11,.17,q2)*.10); diffuseColor.rgb*=vec3(1.44,1.36,1.26); ${DUST} }`);
  });
  surface(asph, 'asphalt', { gap: 0.6 });
  split(w.road, 0.03, 6).forEach((q) => mk(q, asph, 1));
  const pav = flatGround(new THREE.MeshStandardMaterial({ map: tex('paver'), normalMap: tex('paver_n', { srgb: false }), roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D splat;').replace('#include <map_fragment>', `#include <map_fragment>\n { diffuseColor.rgb*=vec3(1.16,1.10,1.02); ${DUST} }`); });
  surface(pav, 'paver');
  split(w.pav, 0.07, 1.7).forEach((q) => mk(q, pav, 1));
  const pg = new Geo(false), cg = new Geo(), ag = new Geo(false), tg = new Geo(false), bg = new Geo(false);
  w.area.forEach((r) => { if (r[0] === 'paved' || r[0] === 'plaza') triangulate(pg, [r.slice(1)], 0.028, 1.7); if (r[0] === 'court') triangulate(cg, [r.slice(1)], 0.028, 4, hex(0xa3483a)); if (r[0] === 'concrete') triangulate(cg, [r.slice(1)], 0.026, 4, hex(0xb3afa4)); if (r[0] === 'slate') triangulate(cg, [r.slice(1)], 0.028, 4, hex(0x4b5266)); if (r[0] === 'apron') triangulate(ag, [r.slice(1)], 0.024, 3.4); if (r[0] === 'tile') triangulate(tg, [r.slice(1)], 0.05, 2.4); if (r[0] === 'slab') triangulate(bg, [r.slice(1)], 0.034, 6); });
  mk(pg.build(), pav, 1);
  mk(ag.build(), surface(flatGround(new THREE.MeshStandardMaterial({ map: tex('sandstone'), normalMap: tex('sandstone_n', { srgb: false }), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), (q) => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.41,.33),.55);'); }), 'sandstone'), 1);
  mk(tg.build(), shiny(surface(flatGround(new THREE.MeshStandardMaterial({ map: tex('tile'), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })), 'tile', { bump: 0.7 })), 1);
  mk(bg.build(), surface(flatGround(new THREE.MeshStandardMaterial({ map: tex('slab'), roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })), 'slab', { bump: 0.8 }), 1);
  const soft = flatGround(new THREE.MeshStandardMaterial({ map: tex('plaster'), vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  surface(soft, 'plaster'); mk(cg.build(), soft, 1);

  // --- kerbs: black and white on campus, grey on city roads ---
  const kg = new Geo();
  w.kerb.forEach((k) => {
    const L = pts(k, 1), c = k[0] ? [1, 1, 1] : [0, 0, 0]; let d = 0;
    for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1], [bx, bz] = L[i], len = Math.hypot(bx - ax, bz - az); if (len < 0.02) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len, h = 0.16, r = 0.09, nx = -tz * r, nz = tx * r, x0 = ax - tx * 0.03, z0 = az - tz * 0.03, x1 = bx + tx * 0.03, z1 = bz + tz * 0.03, uv = [d, 0, d + len, 1];
      kg.quad([x0 + nx, h, z0 + nz], [x1 + nx, h, z1 + nz], [x1 - nx, h, z1 - nz], [x0 - nx, h, z0 - nz], [0, 1, 0], uv, c); kg.edge([0, 0, 0, 0], [r, r, -r, -r], 100, r);
      kg.quad([x0 + nx, -0.02, z0 + nz], [x1 + nx, -0.02, z1 + nz], [x1 + nx, h, z1 + nz], [x0 + nx, h, z0 + nz], [-tz, 0, tx], uv, c); kg.edge([0, 0, 0, 0], [0.82, 0.82, 1, 1], 100, 1);
      kg.quad([x1 - nx, -0.02, z1 - nz], [x0 - nx, -0.02, z0 - nz], [x0 - nx, h, z0 - nz], [x1 - nx, h, z1 - nz], [tz, 0, -tx], [d + len, 0, d, 1], c); kg.edge([0, 0, 0, 0], [0.82, 0.82, 1, 1], 100, 1);
      d += len;
    }
  });
  const km = new THREE.MeshStandardMaterial({ map: tex('plaster'), vertexColors: true, roughness: 0.8 });
  const kerbM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  kerbM.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=uv;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vK; float kh(float n){return fract(sin(n*78.233)*43758.5453);}')
      .replace('#include <color_fragment>', `float seg=vK.x/.95, id=floor(seg), jn=smoothstep(.0,.03,fract(seg))*smoothstep(1.,.97,fract(seg));
        vec3 kc=mod(id,2.)<1.?vec3(.028,.029,.031):vec3(.78,.77,.73); kc=mix(vec3(.30,.29,.27),kc,vColor.r); kc*=.78+.32*kh(id); kc*=mix(.6,1.,jn); diffuseColor.rgb*=kc;`);
  };
  kerbM.defines = { ...kerbM.defines, USE_UV: '' }; bevel(kerbM, 0.034);
  kg.split(260).forEach((q) => mk(q, kerbM, 0));

  // --- lane paint, crossings and speed humps ---
  const lg = new Geo(), paint = hex(0xf1efe8), humps = [];
  w.marks.forEach((m) => ribbon(lg, pts(m, 1), m[0] === 2 ? 0.1 : 0.14, 0.034, 1, paint, m[0] === 1 ? [3, 4] : null));
  const lm = flatGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, depthWrite: false }), (q) => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float wr=texture2D(nzMap,vW.xz*.31).r*.55+texture2D(nzMap,vW.zx*1.7).r*.45; diffuseColor.a*=mix(.55,.97,smoothstep(.86,.93,wr)); }'); });
  const hg = new Geo(), hy = hex(0xe0a92c), hk = hex(0x1d1e20);
  w.cross.forEach(([X, Z, a, W, t]) => { const x = X / 10, z = Z / 10, wd = W / 10, tx = Math.cos(a), tz = Math.sin(a), nx = -tz, nz = tx, P = (u, v, y) => [x + tx * u + nx * v, y, z + tz * u + nz * v];
    if (t === 0) { const n = Math.floor((wd - 0.3) / 0.9); for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 0.9; lg.quad(P(-1.3, v + 0.23, 0.036), P(1.3, v + 0.23, 0.036), P(1.3, v - 0.23, 0.036), P(-1.3, v - 0.23, 0.036), [0, 1, 0], [0, 0, 1, 1], paint); } lg.quad(P(-1.75, wd / 2 - 0.1, 0.035), P(-1.6, wd / 2 - 0.1, 0.035), P(-1.6, -wd / 2 + 0.1, 0.035), P(-1.75, -wd / 2 + 0.1, 0.035), [0, 1, 0], [0, 0, 1, 1], paint); return; }
    humps.push([x, z, tx, tz, wd / 2]); const n = Math.round(wd / 0.42), H = (u) => 0.032 + HUMP * Math.cos((u / 0.95) * Math.PI / 2) ** 2, seg = [-0.95, -0.6, -0.25, 0.25, 0.6, 0.95];
    for (let i = 0; i < n; i++) { const v0 = -wd / 2 + (i * wd) / n, v1 = v0 + wd / n; for (let k = 1; k < seg.length; k++) { const a0 = seg[k - 1], a1 = seg[k], sl = (H(a0) - H(a1)) / (a1 - a0), l = Math.hypot(1, sl); hg.quad(P(a0, v1, H(a0)), P(a1, v1, H(a1)), P(a1, v0, H(a1)), P(a0, v0, H(a0)), [(tx * sl) / l, 1 / l, (tz * sl) / l], [0, 0, 1, 1], i % 2 ? hy : hk); } } });
  lg.split(260).forEach((q) => mk(q, lm, 2)); mk(hg.build(), flatGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), 2);
  addCourts(w, mk, lm);

  // --- JLN Marg flyover ---
  const dg = new Geo(false), sg = new Geo(); const conc = hex(0xb9b4aa);
  const decks = w.decks.map((d) => ({ w: d[0] / 10, l: densify(pts(d, 1), 8) }));
  const covered = (x, z, self) => decks.some((d) => { if (d.l === self) return false; for (let i = 1; i < d.l.length; i++) { const [ax, az] = d.l[i - 1], [bx, bz] = d.l[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < d.w / 2 - 0.1) return true; } return false; });
  decks.forEach((d) => { d.skip = [-1, 1].map((s) => d.l.map(([bx, bz], i) => { if (!i) return false; const [ax, az] = d.l[i - 1], L = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / L) * (d.w / 2) * s, nz = ((bx - ax) / L) * (d.w / 2) * s; return covered(ax + nx, az + nz, d.l) || covered(bx + nx, bz + nz, d.l) || covered((ax + bx) / 2 + nx, (az + bz) / 2 + nz, d.l); })); });
  decks.forEach(({ w: wd, l, skip }) => {
    for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], [bx, bz] = l[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L * wd / 2, nz = (bx - ax) / L * wd / 2, ya = deckHeight(az) + 0.06, yb = deckHeight(bz) + 0.06;
      const n = [0, 1, 0];
      dg.quad([ax + nx, ya, az + nz], [bx + nx, yb, bz + nz], [bx - nx, yb, bz - nz], [ax - nx, ya, az - nz], n, [(i * 8) / 6, 0, (i * 8 + 8) / 6, 1.6]);
      if (ya < 0.25 && yb < 0.25) continue;
      for (const s of [-1, 1]) { // parapet and girder face
        if (skip[s < 0 ? 0 : 1][i]) continue;
        const ox = nx * s, oz = nz * s, k = 1.04, nn = [ox / (wd / 2), 0, oz / (wd / 2)];
        const A = [ax + ox * k, 0, az + oz * k], B = [bx + ox * k, 0, bz + oz * k], lo = (y) => (y < 2.6 ? 0 : y - 1.2), P = (p, y) => [p[0], y, p[2]];
        const face = (a, b, y0, y1, y2, y3, nrm, flip) => (flip ? sg.quad(P(b, y1), P(a, y0), P(a, y3), P(b, y2), nrm, [0, 0, 1, 1], conc) : sg.quad(P(a, y0), P(b, y1), P(b, y2), P(a, y3), nrm, [0, 0, 1, 1], conc));
        face(A, B, lo(ya), lo(yb), yb + 0.85, ya + 0.85, nn, s < 0);
        const Ai = [ax + ox, 0, az + oz], Bi = [bx + ox, 0, bz + oz]; face(Ai, Bi, ya, yb, yb + 0.85, ya + 0.85, nn.map((v) => -v), s > 0);
        face(A, B, ya + 0.85, yb + 0.85, yb + 0.85, ya + 0.85, [0, 1, 0], s < 0);
      }
      if (ya > 2.6) sg.quad([ax - nx, ya - 1.2, az - nz], [bx - nx, yb - 1.2, bz - nz], [bx + nx, yb - 1.2, bz + nz], [ax + nx, ya - 1.2, az + nz], [0, -1, 0], [0, 0, 1, 1], conc);
      if (ya > 3.4 && i % 4 === 0) sg.box(ax, 0, az, 1.8, ya - 1.2, 1.8, Math.atan2(nx, nz), conc);
    }
  });
  mk(dg.build(), asph, 1); const st = mk(sg.build(), km, 0); st.castShadow = true;
  return { decks, humps };
}
function densify(l, s) { const o = [l[0]]; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / s)); for (let k = 1; k <= n; k++) o.push([a + (c - a) * k / n, b + (d - b) * k / n]); } return o; }

function addCourts(w, mk, lm) {
  const lg = new Geo(), fg = new Geo(), pl = new Geo(), white = hex(0xf2efe6), pitch = hex(0xc8ad7c), green = hex(0x3f7a4a), steel = hex(0xc9ccd0);
  w.courts.forEach((c) => {
    const a = (c.r * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), P = (x, z) => [c.x + x * C - z * S, c.z + x * S + z * C];
    const line = (p, wd = 0.08) => ribbon(lg, p.map((q) => P(...q)), wd, 0.036, 1, white);
    const rect = (x, z, W, D, wd) => line([[x - W / 2, z - D / 2], [x + W / 2, z - D / 2], [x + W / 2, z + D / 2], [x - W / 2, z + D / 2], [x - W / 2, z - D / 2]], wd);
    const arc = (x, z, r, f, t, wd) => { const p = []; for (let i = 0; i <= 28; i++) { const q = f + ((t - f) * i) / 28; p.push([x + Math.cos(q) * r, z + Math.sin(q) * r]); } line(p, wd); };
    const post = (x, z, h, r = 0.09, col = steel) => { const [px, pz] = P(x, z); fg.box(px, 0, pz, r, h, r, -a, col); };
    const W = c.w, D = c.d; if (c.c) { const q = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map((p) => P(...p)); pl.quad([q[3][0], 0.033, q[3][1]], [q[2][0], 0.033, q[2][1]], [q[1][0], 0.033, q[1][1]], [q[0][0], 0.033, q[0][1]], [0, 1, 0], [0, 0, 1, 1], hex(c.c)); }
    if (c.t === 'football') {
      rect(0, 0, W, D, 0.12); line([[-W / 2, 0], [W / 2, 0]], 0.12); arc(0, 0, 9.15, 0, 6.29, 0.12);
      for (const s of [-1, 1]) { rect(0, s * (D / 2 - 8.2), 40, 16.4, 0.12); rect(0, s * (D / 2 - 2.75), 18, 5.5, 0.12); const z = s * D / 2; post(-3.66, z, 2.44, 0.12, white); post(3.66, z, 2.44, 0.12, white); const [px, pz] = P(0, z); fg.box(px, 2.4, pz, 7.44, 0.12, 0.12, -a, white); }
    } else if (c.t === 'cricket') {
      const pg = new Geo(), q = [[-1.6, -11], [1.6, -11], [1.6, 11], [-1.6, 11]].map((p) => P(...p)); pg.quad([q[3][0], 0.03, q[3][1]], [q[2][0], 0.03, q[2][1]], [q[1][0], 0.03, q[1][1]], [q[0][0], 0.03, q[0][1]], [0, 1, 0], [0, 0, 1, 1], pitch);
      mk(pg.build(), lm, 1); for (const s of [-1, 1]) { line([[-1.3, s * 8.9], [1.3, s * 8.9]], 0.05); [-0.11, 0, 0.11].forEach((x) => post(x, s * 10.06, 0.71, 0.035, hex(0xd8c08a))); }
    } else if (c.t === 'nets') {
      const q = [[-1.5, -D / 2], [1.5, -D / 2], [1.5, D / 2], [-1.5, D / 2]].map((p) => P(...p)); pl.quad([q[3][0], 0.032, q[3][1]], [q[2][0], 0.032, q[2][1]], [q[1][0], 0.032, q[1][1]], [q[0][0], 0.032, q[0][1]], [0, 1, 0], [0, 0, 1, 1], hex(0xcfc9b8));
      for (const s of [-1, 1]) { for (let i = 0; i <= 4; i++) post((s * W) / 2, -D / 2 + (i * D) / 4, 3.4, 0.07, green); const [px, pz] = P((s * W) / 2, 0); for (let y = 0.1; y < 3.4; y += 0.3) fg.box(px, y, pz, 0.012, 0.012, D, -a, hex(0x3a4440)); for (let i = 0; i < D / 0.3; i++) { const [gx, gz] = P((s * W) / 2, -D / 2 + i * 0.3); fg.box(gx, 0, gz, 0.012, 3.4, 0.012, -a, hex(0x3a4440)); } }
    } else if (c.t === 'basket') {
      rect(0, 0, W, D); line([[-W / 2, 0], [W / 2, 0]]); arc(0, 0, 1.8, 0, 6.29);
      for (const s of [-1, 1]) { rect(0, s * (D / 2 - 2.9), 4.9, 5.8); arc(0, s * (D / 2 - 1.6), 6.6, s > 0 ? Math.PI : 0, s > 0 ? 2 * Math.PI : Math.PI); post(0, s * (D / 2 + 1), 3.4, 0.16); const [px, pz] = P(0, s * (D / 2 - 0.1)); fg.box(px, 2.9, pz, 1.8, 1.05, 0.06, -a, white); const [qx, qz] = P(0, s * (D / 2 + 0.45)); fg.box(qx, 3.3, qz, 0.1, 0.1, 1.1, -a, steel); const [rx, rz] = P(0, s * (D / 2 - 0.4)); fg.box(rx, 3.02, rz, 0.45, 0.03, 0.45, -a, hex(0xd2592c)); }
    } else if (c.t === 'kabaddi') {
      rect(0, 0, W, D, 0.06); line([[0, -D / 2], [0, D / 2]], 0.08); for (const s of [-1, 1]) { line([[-W / 2, s * (D / 2 - 1)], [W / 2, s * (D / 2 - 1)]], 0.05); for (const b of [3.75, 4.75]) line([[s * b, -D / 2 + 1], [s * b, D / 2 - 1]], 0.05); }
    } else {
      rect(0, 0, W, D); line([[-W / 2, 0], [W / 2, 0]], 0.05);
      if (c.t === 'tennis') { rect(0, 0, W * 0.75, D); line([[-W * 0.375, 6.4], [W * 0.375, 6.4]]); line([[-W * 0.375, -6.4], [W * 0.375, -6.4]]); line([[0, -6.4], [0, 6.4]]); }
      const h = c.t === 'tennis' ? 1.07 : 2.43, b = c.t === 'tennis' ? 0 : 1.43; post(-W / 2 - 0.5, 0, h + 0.05, 0.1, green); post(W / 2 + 0.5, 0, h + 0.05, 0.1, green);
      const [px, pz] = P(0, 0); for (let y = b; y <= h; y += 0.12) fg.box(px, y, pz, W + 1, 0.012, 0.012, -a, hex(0x2e3230)); fg.box(px, h - 0.05, pz, W + 1, 0.06, 0.03, -a, white);
    }
  });
  if (pl.count) mk(pl.build(), flatGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), 2); mk(lg.build(), lm, 3); const f = mk(fg.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }), 0); f.castShadow = true;
}
