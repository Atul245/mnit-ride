// Trees with three levels of detail, wind and soft leaf light; grass tufts that follow the rider; hedges.
import * as THREE from 'three';
import { U, tex, Geo, pts, mulberry, quality, groundHeight, hex } from './shared.js';

const V3 = THREE.Vector3;
// cell: leaf card in the atlas. Heights in metres at scale 1.
const KIND = [
  { n: 'neem', h: 9.5, trunk: 2.6, r: 0.24, crown: [3.7, 3.5], cell: 0, card: 1.22, count: 470, limbs: 6, tint: 0xffffff },
  { n: 'ashoka', h: 10, trunk: 0.7, r: 0.15, crown: [1.15, 4.8], cell: 1, card: 1.35, count: 260, limbs: 0, tint: 0xeaf3df },
  { n: 'acacia', h: 6.8, trunk: 1.8, r: 0.17, crown: [3.5, 1.9], cell: 2, card: 1.45, count: 230, limbs: 6, tint: 0xf3f0d8 },
  { n: 'broad', h: 10.5, trunk: 2.7, r: 0.32, crown: [4.2, 3.9], cell: 3, card: 1.5, count: 400, limbs: 7, tint: 0xf0f6e6 },
  { n: 'palm', h: 10, trunk: 8.6, r: 0.2, cell: 4, card: 3.4, count: 16, tint: 0xffffff },
  { n: 'gulmohar', h: 8, trunk: 2.5, r: 0.24, crown: [4.1, 2.3], cell: 5, card: 1.6, count: 260, limbs: 6, tint: 0xfff2ea },
  { n: 'shrub', h: 1.7, trunk: 0.1, r: 0.04, crown: [1.1, 0.8], cell: 6, card: 1.05, count: 60, limbs: 0, tint: 0xffffff },
  { n: 'bush', h: 1.6, trunk: 0.1, r: 0.04, crown: [1.15, 0.72], cell: 3, card: .8, count: 90, limbs: 0, tint: 0xffffff },
];

function makeTree(K, lod, seed) {
  const rnd = mulberry(seed), wood = new Geo(false), leaf = new Geo(true), R = () => rnd() * 2 - 1;
  const tube = (a, b, ra, rb, seg) => {
    const d = b.clone().sub(a), L = d.length(); d.normalize(); a = a.clone().addScaledVector(d, -Math.min(0.12, ra * 0.5)); const u = new V3(d.y, d.z, d.x).cross(d).normalize(), v = d.clone().cross(u), k = wood.count;
    for (let j = 0; j < 2; j++) for (let i = 0; i <= seg; i++) { const t = (i / seg) * 6.2832, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)), p = (j ? b : a).clone().addScaledVector(n, j ? rb : ra); wood.v(p.x, p.y, p.z, n.x, n.y, n.z, (i / seg) * 1.2, j * L * 0.6); }
    for (let i = 0; i < seg; i++) wood.i.push(k + i, k + i + 1, k + seg + 1 + i, k + i + 1, k + seg + 2 + i, k + seg + 1 + i);
  };
  const seg = lod ? 5 : 8, cu = (K.cell % 4) / 4, cv = 1 - (Math.floor(K.cell / 4) + 1) / 2;
  const card = (p, dir, size, c, up = 0.45) => { // a sprig: starts at p, points along dir, folded down its middle like a real spray
    const s = new V3(R(), R() * 0.5, R()).cross(dir).normalize().multiplyScalar(size * 0.52), f = dir.clone().cross(s).normalize().multiplyScalar(size * 0.2 * (rnd() < 0.5 ? 1 : -1)), t = p.clone().addScaledVector(dir, size), k = leaf.count;
    const n = (q) => { const m = q.clone().sub(c); m.y += 0.6; m.normalize(); m.y += up; return m.normalize(); }, rel = (q) => { const m = q.clone().sub(c); return Math.min(1, Math.hypot(m.x / K.crown[0], m.y / K.crown[1], m.z / K.crown[0])); };
    const put = (q, u, v) => { const m = n(q), d = rel(q), o = Math.min(1, 0.36 + 0.7 * d * d) * (0.86 + 0.14 * Math.max(0, m.y)); leaf.v(q.x, q.y, q.z, m.x, m.y, m.z, cu + u / 4, cv + v / 2, [o, o, o]); };
    const row = (o, v) => { put(o.clone().sub(s).add(f), 0.02, v); put(o.clone(), 0.5, v); put(o.clone().add(s).add(f), 0.98, v); }; row(p, 0.01); row(t.addScaledVector(new V3(0, -1, 0), size * 0.1), 0.99);
    leaf.i.push(k, k + 1, k + 4, k, k + 4, k + 3, k + 1, k + 2, k + 5, k + 1, k + 5, k + 4);
  };
  const base = new V3(0, -0.15, 0);
  if (K.n === 'palm') {
    let p = base.clone(), r = K.r; for (let i = 0; i < 4; i++) { const q = new V3(Math.sin(i * 0.5) * 0.16, ((i + 1) / 4) * K.trunk, 0.05 * i); tube(p, q, r, r * 0.88, seg); p = q; r *= 0.88; }
    const n = lod ? 11 : K.count;
    for (let i = 0; i < n; i++) { // drooping fronds made of three bent sections
      const a = (i / n) * 6.283 * 2.4, e = 0.95 - (i / n) * 1.25; let q = p.clone(), el = e; const w = 0.62;
      const side = new V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w);
      const parts = lod ? 2 : 4; let k0 = leaf.count;
      for (let j = 0; j <= parts; j++) { const t = j / parts, m = new V3(0, 1, 0).addScaledVector(new V3(Math.cos(a), 0, Math.sin(a)), 0.35).normalize(); [-1, 1].forEach((s) => leaf.v(q.x + side.x * s, q.y - 0.12 * Math.abs(s), q.z + side.z * s, m.x, m.y, m.z, cu + (0.5 + s * 0.48) / 4, cv + (0.01 + t * 0.97) / 2, [0.75 + t * 0.25, 0.75 + t * 0.25, 0.75 + t * 0.25])); q = q.clone().add(new V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).multiplyScalar(K.card / parts)); el -= 1.5 / parts; }
      for (let j = 0; j < parts; j++) { const k = k0 + j * 2; leaf.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  } else {
    const c = new V3(0, K.trunk + (K.crown ? K.crown[1] : 0), 0), tips = []; let top = new V3(R() * 0.25, K.trunk, R() * 0.25);
    if (K.h > 2) { const mid = new V3(R() * 0.18, K.trunk * 0.5, R() * 0.18); tube(base, mid, K.r * 1.25, K.r, seg); tube(mid, top, K.r, K.r * 0.82, seg); if (K.n === 'ashoka') { const t2 = new V3(0, K.h * 0.9, 0); tube(top, t2, K.r * 0.8, 0.03, seg); } }
    if (K.limbs) tube(top, top.clone().add(new V3(0, 0.55, 0)), K.r * 0.82, 0.03, seg);
    for (let i = 0; i < K.limbs; i++) {
      const a = (i / K.limbs) * 6.283 + R() * 0.4, rr = K.crown[0] * (0.45 + rnd() * 0.3), y = K.trunk + K.crown[1] * (0.35 + rnd() * 1.0), m = new V3(Math.cos(a) * rr * 0.45, K.trunk + (y - K.trunk) * 0.55, Math.sin(a) * rr * 0.45), e = new V3(Math.cos(a) * rr, y, Math.sin(a) * rr);
      tube(top, m, K.r * 0.55, K.r * 0.34, lod ? 4 : 6); tube(m, e, K.r * 0.34, 0.03, lod ? 3 : 5); tips.push(m, e);
      if (!lod) for (let j = 0; j < 2; j++) { const q = e.clone().add(new V3(R(), 0.3 + rnd() * 0.6, R()).multiplyScalar(K.crown[0] * 0.38)); tube(m.clone().lerp(e, 0.6), q, K.r * 0.16, 0.015, 4); tips.push(q); }
    }
    const lo = quality.level === 'low' ? 0.55 : 1, n = Math.round(K.count * (lod ? 0.3 : lo)), size = K.card * (lod ? 1.5 : lo < 1 ? 1.25 : 1);
    // lumpy crown: cards sit on several overlapping blobs, mostly near the surface
    const blobs = []; const nb = K.n === 'ashoka' ? 1 : K.h < 2 ? 3 : 7;
    for (let i = 0; i < nb; i++) { const a = i * 2.4, q = i === 0 ? 0 : 0.55; blobs.push([new V3(Math.cos(a) * K.crown[0] * q, c.y + (i === 0 ? 0.15 : R() * 0.42) * K.crown[1], Math.sin(a) * K.crown[0] * q), i === 0 ? 0.78 : 0.52]); }
    for (let i = 0; i < n; i++) {
      const [bc, bs] = blobs[i % blobs.length], th = rnd() * 6.283, u = R() * 0.94 + 0.06, s = Math.sqrt(1 - Math.min(1, u * u)), q = 0.42 + 0.58 * Math.sqrt(rnd());
      const d = new V3(Math.cos(th) * s, u, Math.sin(th) * s), p = bc.clone().add(new V3(d.x * K.crown[0] * bs * q, d.y * K.crown[1] * bs * q, d.z * K.crown[0] * bs * q));
      let dir = d.clone().add(new V3(R() * 0.55, K.n === 'ashoka' ? -0.9 : R() * 0.5 + (K.n === 'acacia' ? 0 : -0.08), R() * 0.55)).normalize();
      card(p.addScaledVector(dir, -size * 0.45), dir, size * (0.8 + rnd() * 0.4), c);
    }
  }
  return { wood: wood.build(), leaf: leaf.build() };
}

const WIND = `
  float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17; float wy=max(0.,position.y-1.2);
  float ws=length(uWind), wk=min(ws*.17,2.2); vec2 wd=uWind/max(ws,.1); float gust=(.35+wk)*(.65+.35*sin(uTime*(.35+ws*.06)+ph*.6-dot(instanceMatrix[3].xz,wd)*.05));
  float bend=wy*wy*.0011*ws*gust; vec3 wo=vec3(wd.x,0.,wd.y)*bend+vec3(sin(uTime*1.15+ph)*.012*wy+sin(uTime*3.1+position.x*2.3+position.y*1.7+ph*3.)*.035,0.,cos(uTime*.95+ph*1.3)*.010*wy+cos(uTime*2.7+position.z*2.1+position.y*1.9+ph*2.)*.035)*gust; transformed+=transpose(mat3(instanceMatrix))*wo;`;

const FADE = `{ float cd=length(vViewPosition); float cone=smoothstep(.84,.93,vViewPosition.z/cd); float kp=1.-(1.-smoothstep(uFade-1.2,uFade,cd))*max(cone*.93,1.-smoothstep(1.4,2.8,cd)); if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=kp) discard; }`;
// Light that passes through a leaf: brightest looking towards the sun, and only where the sun really reaches.
const THROUGH = `void RE_Direct_Leaf(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial mt,inout ReflectedLight rl){
    RE_Direct_Physical(dl,gp,gn,gv,gc,mt,rl); float nl=dot(gn,dl.direction), vs=saturate(dot(-gv,dl.direction));
    rl.directDiffuse+=dl.color*mt.diffuseColor*vec3(1.0,1.16,.26)*(saturate(.35-nl*.65)*.30+pow(vs,5.)*.42)*.5; }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Leaf
`;
const LEAFN = `float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;
  #ifdef USE_NORMALMAP_TANGENTSPACE
  mat3 tbn=getTangentFrame(-vViewPosition,normal,vNormalMapUv);
  #endif`;
export function leafMaterial(map, alphaTest = 0.42, nmap = null, ao = false) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nmap, alphaTest, side: THREE.DoubleSide, roughness: 0.66, metalness: 0, envMapIntensity: 0.6, vertexColors: ao, alphaToCoverage: quality.level !== 'low' }); m.customProgramCacheKey = () => `leaf${nmap ? 1 : 0}${ao ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind; s.uniforms.uFade = U.fade;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind; varying float vHgt;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvHgt=position.y;\n#ifdef USE_INSTANCING\n${WIND}\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade; varying float vHgt;').replace('#include <color_fragment>', '#include <color_fragment>\n { float lm=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lm),diffuseColor.rgb,.82)*vec3(.79,.76,.65); }')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        ${FADE}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=.28; reflectedLight.directSpecular*=.2;').replace('#include <normal_fragment_begin>', LEAFN).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${THROUGH}`);
  };
  return m;
}

export class Vegetation {
  constructor(scene, renderer, w) {
    this.scene = scene; this.grp = new THREE.Group(); scene.add(this.grp); this.r = renderer;
    const lo = quality.level === 'low'; this.atlas = tex(lo ? 'leaves_s' : 'leaves', { repeat: false, size: 2048 }); this.atlasN = lo ? null : tex('leaves_n', { repeat: false, srgb: false });
    this.leafM = leafMaterial(this.atlas, 0.4, this.atlasN, true);
    this.barkM = new THREE.MeshStandardMaterial({ map: tex('bark'), normalMap: tex('bark_n', { srgb: false }), roughness: 0.95 });
    this.barkM.onBeforeCompile = (s) => { s.uniforms.uFade = U.fade; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${FADE}`); };
    const t = w.trees, n = t.length / 4; this.n = n;
    this.x = new Float32Array(n); this.z = new Float32Array(n); this.k = new Uint8Array(n); this.s = new Float32Array(n); this.y = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.x[i] = t[i * 4] / 10; this.z[i] = t[i * 4 + 1] / 10; this.k[i] = t[i * 4 + 2]; this.s[i] = t[i * 4 + 3] / 100; this.y[i] = groundHeight(this.x[i], this.z[i]); }
    this.addRidge();
    this.last = new V3(1e9, 0, 0);
    this.hedges(w);
  }
  addRidge() { // scrubby cover on the hills outside the mapped area
    const rnd = mulberry(33), ex = []; const N = quality.level === 'low' ? 1500 : 4200;
    for (let i = 0; i < N; i++) { const x = 1200 + Math.pow(rnd(), 0.8) * 900, z = -1300 + rnd() * 2700; ex.push([x, z, rnd() < 0.8 ? 2 : 0, 0.55 + rnd() * 0.4]); }
    const n = this.n + ex.length, g = (a, T, j) => { const b = new T(n); b.set(a); ex.forEach((e, i) => { b[this.n + i] = j(e); }); return b; };
    this.x = g(this.x, Float32Array, (e) => e[0]); this.z = g(this.z, Float32Array, (e) => e[1]); this.k = g(this.k, Uint8Array, (e) => e[2]); this.s = g(this.s, Float32Array, (e) => e[3]); this.y = g(this.y, Float32Array, (e) => groundHeight(e[0], e[1]) - 0.2); this.n = n;
  }
  build() { // needs the leaf atlas loaded: paints the far billboards from the real trees
    const cap = { near: quality.level === 'low' ? 60 : 240, mid: quality.level === 'low' ? 260 : 900 };
    this.kinds = KIND.map((K, i) => {
      const lods = [0, 1].map((l) => {
        const g = makeTree(K, l, 40 + i * 7), c = l ? cap.mid : cap.near;
        const mk = (geo, m) => { const o = new THREE.InstancedMesh(geo, m, c); o.count = 0; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c * 3).fill(1), 3); this.grp.add(o); return o; };
        return { wood: mk(g.wood, this.barkM), leaf: mk(g.leaf, this.leafM), c };
      });
      return { K, lods };
    });
    this.billboards();
  }
  billboards() {
    const R = this.r, cells = KIND.length, W = quality.level === 'low' ? 256 : 512, H = W, rt = new THREE.WebGLRenderTarget(W * 4, H * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    rt.texture.anisotropy = 4;
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 60), old = R.getClearColor(new THREE.Color()).clone(), oa = R.getClearAlpha(), tm = R.toneMapping;
    const flat = new THREE.MeshBasicMaterial({ map: this.atlas, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false, vertexColors: true }), bark = new THREE.MeshBasicMaterial({ color: 0x6b5a48, toneMapped: false });
    // shade the inside and underside of crowns so billboards keep depth
    flat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 normal2; varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=clamp(.62+.42*normal.y+.16*normal.x,.3,1.1);'); s.vertexShader = s.vertexShader.replace('attribute vec3 normal2;', ''); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vS;'); };
    R.toneMapping = THREE.NoToneMapping; R.setClearColor(0x4c5a2a, 0); R.setRenderTarget(rt); R.clear(); this.bbSize = [];
    KIND.forEach((K, i) => {
      const g = this.kinds[i].lods[0], a = new THREE.Mesh(g.leaf.geometry, flat), b = new THREE.Mesh(g.wood.geometry, bark); sc.clear(); sc.add(a, b);
      g.leaf.geometry.computeBoundingBox(); const bb = g.leaf.geometry.boundingBox, hw = Math.max(bb.max.x, -bb.min.x, bb.max.z, -bb.min.z) * 1.02, h = bb.max.y * 1.02; this.bbSize.push([hw, h]);
      Object.assign(cam, { left: -hw, right: hw, top: h, bottom: 0 }); cam.position.set(0, 0, 30); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
      rt.viewport.set((i % 4) * W, Math.floor(i / 4) * H, W, H); rt.scissor.copy(rt.viewport); rt.scissorTest = true; R.setRenderTarget(rt); const ac = R.autoClear; R.autoClear = false; R.render(sc, cam); R.autoClear = ac;
    });
    R.setRenderTarget(null); R.setClearColor(old, oa); R.toneMapping = tm;
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    this.bA = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.bB = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4).setUsage(THREE.DynamicDrawUsage); q.setAttribute('iA', this.bA); q.setAttribute('iB', this.bB); q.instanceCount = 0;
    const m = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.36, roughness: 0.9, envMapIntensity: 0.8, side: THREE.DoubleSide, alphaToCoverage: quality.level !== 'low' });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA,iB; varying vec2 vB; varying vec3 vTint; varying vec3 vRt;')
        .replace('#include <beginnormal_vertex>', 'vec3 toC=normalize(vec3(cameraPosition.x-iA.x,0.,cameraPosition.z-iA.z)); vec3 rt=vec3(toC.z,0.,-toC.x); vec3 objectNormal=normalize(toC*.75+vec3(0.,.55,0.)+rt*(uv.x-.5)*1.1); vRt=rt;')
        .replace('#include <begin_vertex>', 'float fl=iB.w>.5?1.:-1.; vec3 transformed=iA.xyz+rt*position.x*iB.x*fl+vec3(0.,position.y*iB.y,0.); vB=uv; vTint=vec3(iA.w);')
        .replace('#include <uv_vertex>', 'vMapUv=vec2((mod(iB.z,4.)+uv.x)/4.,(floor(iB.z/4.)+uv.y)/2.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <map_fragment>', 'vec4 sampledDiffuseColor=texture2D(map,vMapUv); diffuseColor*=sampledDiffuseColor; diffuseColor.rgb/=max(diffuseColor.a,.35); diffuseColor.rgb*=vTint*.95; { float lm=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lm),diffuseColor.rgb,.82)*vec3(.83,.80,.69); }')
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    this.bb = new THREE.Mesh(q, m); this.bb.frustumCulled = false; this.grp.add(this.bb);
  }
  update(p, force) {
    if (!this.bb || (!force && Math.hypot(p.x - this.last.x, p.z - this.last.z) < 5)) return; this.last.copy(p);
    const near2 = quality.treeNear ** 2, mid2 = quality.treeMid ** 2, cnt = this.kinds.map(() => [0, 0]), A = this.bA.array, B = this.bB.array; let b = 0;
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - p.x, dz = this.z[i] - p.z, d2 = dx * dx + dz * dz, k = this.k[i], q = this.kinds[k], j = i * 2654435761 >>> 0, s = this.s[i];
      let l = d2 < near2 ? 0 : d2 < mid2 ? 1 : 2; if (l < 2 && cnt[k][l] >= q.lods[l].c) l = l === 0 && cnt[k][1] < q.lods[1].c ? 1 : 2;
      const tint = 0.82 + ((j >> 8) % 100) / 100 * 0.34;
      if (l < 2) {
        const c = cnt[k][l]++, a = (j % 628) / 100, C = Math.cos(a) * s, S = Math.sin(a) * s, sy = s * (0.9 + (j >> 16) % 100 / 500);
        for (const o of [q.lods[l].wood, q.lods[l].leaf]) { const M = o.instanceMatrix.array, e = c * 16; M[e] = C; M[e + 1] = 0; M[e + 2] = -S; M[e + 3] = 0; M[e + 4] = 0; M[e + 5] = sy; M[e + 6] = 0; M[e + 7] = 0; M[e + 8] = S; M[e + 9] = 0; M[e + 10] = C; M[e + 11] = 0; M[e + 12] = this.x[i]; M[e + 13] = this.y[i]; M[e + 14] = this.z[i]; M[e + 15] = 1; }
        const I = q.lods[l].leaf.instanceColor.array; I[c * 3] = tint * (0.94 + ((j >> 4) % 10) / 60); I[c * 3 + 1] = tint; I[c * 3 + 2] = tint * 0.94;
      } else { const e = b++ * 4, z = this.bbSize[k]; A[e] = this.x[i]; A[e + 1] = this.y[i]; A[e + 2] = this.z[i]; A[e + 3] = tint; B[e] = z[0] * s; B[e + 1] = z[1] * s; B[e + 2] = k; B[e + 3] = j & 1; }
    }
    this.kinds.forEach((q, k) => q.lods.forEach((L, l) => { for (const o of [L.wood, L.leaf]) { o.count = cnt[k][l]; o.visible = o.count > 0; o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.count * 16); o.instanceMatrix.needsUpdate = true; } L.leaf.instanceColor.needsUpdate = true; }));
    this.bb.geometry.instanceCount = b; this.bA.needsUpdate = this.bB.needsUpdate = true;
  }
  // small clipped bushes in planters: one leafy ball, many places
  planters(list) {
    const g = makeTree({ n: 'ball', h: 1, trunk: 0, r: 0.01, crown: [0.25, 0.21], cell: 3, card: 0.3, count: 44, limbs: 0 }, 0, 91).leaf, m = leafMaterial(this.atlas, 0.4, this.atlasN, true), S = 60, cells = new Map(); g.translate(0, -0.21, 0);
    list.forEach((e) => { const k = `${Math.floor(e[0].elements[12] / S)},${Math.floor(e[0].elements[14] / S)}`; (cells.get(k) || cells.set(k, []).get(k)).push(e); });
    cells.forEach((l) => { const o = new THREE.InstancedMesh(g, m, l.length); l.forEach(([q, c], i) => { o.setMatrixAt(i, q); const b = Math.max(...c) || 1; o.setColorAt(i, new THREE.Color(0.62 + (c[0] / b) * 0.3, 0.86, 0.6)); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.grp.add(o); });
  }
  hedges(w) {
    const lg = new Geo(false), rnd = mulberry(9), cu = 3 / 4, cv = 0.5; this.hedgeLines = [];
    w.hedges.forEach((h) => {
      const L = pts(h);
      for (let i = 1; i < L.length; i++) {
        const [ax, az] = L[i - 1], [bx, bz] = L[i], len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax); this.hedgeLines.push([ax, az, bx, bz]);
        const n = Math.ceil(len * 62);
        for (let k = 0; k < n; k++) { // dense clipped box of leaf cards
          const t = rnd(), sd = rnd() * 2 - 1, y = 0.12 + rnd() * 0.72, x = ax + (bx - ax) * t + Math.sin(ry) * sd * 0.36, z = az + (bz - az) * t + Math.cos(ry) * sd * 0.36, a = rnd() * 6.28, s = 0.3 + rnd() * 0.12, e = rnd() * 0.9 - 0.2, q = lg.count, C = Math.cos(a) * s, S = Math.sin(a) * s, nx = Math.sin(ry) * Math.sign(sd) * 0.7;
          [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([u, v]) => lg.v(x + C * u * 0.7 - S * v * e, y - s * 0.4 + v * s, z + S * u * 0.7 + C * v * e, nx, 0.75, Math.cos(ry) * Math.sign(sd) * 0.7, cu + (0.5 + u * 0.48) / 4, cv + (0.06 + v * 0.8) / 2)); lg.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
      }
    });
    const o = new THREE.Mesh(lg.build(), leafMaterial(this.atlas, 0.35, this.atlasN)); o.castShadow = o.receiveShadow = true; this.grp.add(o);
  }
  grass() { // tufts on a wrapping grid around the camera; the splat map decides where they grow
    if (quality.grass <= 0) return;
    const S = quality.level === 'high' ? 52 : 36, N = quality.level === 'high' ? 52000 : 21000, g = new THREE.InstancedBufferGeometry(), rnd = mulberry(4), cu = 3 / 4;
    const P = [], NN = [], UV = [], I = []; for (let q = 0; q < 2; q++) { const a = q * 1.57, C = Math.cos(a), Z = Math.sin(a), k = P.length / 3; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([u, v]) => { P.push(C * u * 0.2, v * 0.24, Z * u * 0.2); NN.push(0, 1, 0); UV.push(cu + (0.5 + u * 0.49) / 4, 0.005 + v * 0.49); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([rnd() * S, rnd() * S, rnd(), rnd()], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const m = new THREE.MeshStandardMaterial({ map: this.atlas, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.7, alphaToCoverage: true }); m.customProgramCacheKey = () => 'tuft';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind, splat: U.splat, wBounds: U.bounds, uP: U.player, uRing: U.ring, S: { value: S } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA; uniform float uTime,S; uniform vec2 uWind; uniform sampler2D splat; uniform vec4 wBounds; uniform vec3 uP,uRing; varying vec3 vT;')
        .replace('#include <begin_vertex>', `vec2 c=uP.xz; vec2 w=iA.xy+S*floor((c-iA.xy)/S+.5); vec2 suv=(w-wBounds.xy)*wBounds.zw; vec4 sp=textureLod(splat,suv,0.);
          float d=distance(w,c)/(S*.5); float cl=.5+.5*sin(w.x*.21+sin(w.y*.17)*2.)*sin(w.y*.19+cos(w.x*.13)*2.); float grow=smoothstep(.24,.58,sp.r*(.74+.66*cl)+(iA.z-.5)*.3)*step(.93,sp.a)*(1.-smoothstep(.72,1.,d)); if(suv.x<0.||suv.y<0.||suv.x>1.||suv.y>1.||w.x>1190.||distance(w,uRing.xy)<uRing.z) grow=0.;
          float lush=smoothstep(.55,.95,sp.b); float sz=grow*mix(.45+iA.w*iA.w*1.15,.30+iA.w*.14,lush); float an=iA.z*6.28; mat2 r=mat2(cos(an),sin(an),-sin(an),cos(an)); vec3 transformed=position*vec3(mix(1.,2.1,lush),1.,mix(1.,2.1,lush))*sz; transformed.xz=r*transformed.xz;
          float bend=position.y*position.y*6.*sz; transformed.xz+=(uWind*.012+normalize(uWind+.001)*sin(uTime*(1.2+length(uWind)*.25)-dot(w,normalize(uWind+.001))*.5)*(.03+.012*length(uWind)))*bend; transformed.xz+=w; vT=mix(mix(vec3(1.12,1.0,.74),vec3(.86,.98,.62),iA.w),vec3(.66,.92,.42),lush)*(.66+.62*uv.y*2.)*1.18;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vT*.92;').replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${THROUGH}`).replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; this.scene.add(o); this.tufts = o;
  }
}
export { KIND, hex };
