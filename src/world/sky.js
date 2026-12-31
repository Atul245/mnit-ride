// The real sky: scattering computed for the actual sun height, plus clouds, haze, rain, stars and the moon.
import * as THREE from 'three';
import { U, quality, clamp, lerp, smooth } from './shared.js';
import { sunAt, moonAt } from './live.js';

// Softer sun shadows: twice the usual samples, so the blurred edge has no visible grain. Falls back to the library's own if its code ever changes.
export function smoothShadows() {
  const k = 'shadowmap_pars_fragment', c = THREE.ShaderChunk[k], a = c.indexOf('shadow = (\n\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi )'), b = c.indexOf(') * 0.2;', a); if (a < 0 || b < 0) return false;
  THREE.ShaderChunk[k] = `${c.slice(0, a)}shadow = 0.0; for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi ) * radius, shadowCoord.z ) ); shadow /= 12.0;${c.slice(b + 8)}`; return true;
}
const R0 = 6360, R1 = 6460, BR = [5.802e-3, 13.558e-3, 33.1e-3], BO = [0.65e-3, 1.881e-3, 0.085e-3], D2R = Math.PI / 180;
const NX = 48, NY = 40, HF = THREE.DataUtils.toHalfFloat;
const dens = (h) => [Math.exp(-h / 8), Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)];
const exitDist = (r, mu, top) => { const d = r * r * (mu * mu - 1) + top * top; return d < 0 ? 0 : Math.max(0, -r * mu + Math.sqrt(d)); };
function opticalDepth(r, mu, n = 14) { // Rayleigh, Mie and ozone columns towards space
  if (mu < 0 && r * r * (1 - mu * mu) < R0 * R0) return null; const L = exitDist(r, mu, R1), o = [0, 0, 0]; let p = 0;
  for (let i = 0; i < n; i++) { const t = L * ((i + 1) / n) ** 2, m = (p + t) / 2, h = Math.sqrt(r * r + m * m + 2 * r * mu * m) - R0, d = dens(h), s = t - p; o[0] += d[0] * s; o[1] += d[1] * s; o[2] += d[2] * s; p = t; }
  return o;
}
const trans = (o, bm) => (o ? [0, 1, 2].map((c) => Math.exp(-(BR[c] * o[0] + bm * 1.11 * o[1] + BO[c] * o[2]))) : [0, 0, 0]);

// Radiance for half the sky (it is symmetric about the sun): NX azimuths, NY heights packed towards the horizon.
export function skyTable(alt, turb) {
  const bm = 3.996e-3 * turb, el = alt * D2R, S = [Math.cos(el), Math.sin(el)], out = new Float32Array(NX * NY * 3), r0 = R0 + 0.43, SH = 24, tab = [];
  for (let i = 0; i <= SH; i++) { const h = 60 * (i / SH) ** 2; tab.push([h, trans(opticalDepth(R0 + h + 0.01, S[1]), bm)]); } // sunlight reaching each height, at the local vertical
  const sunT = (h) => { const k = Math.min(SH - 1e-3, Math.sqrt(Math.max(0, h) / 60) * SH), i = Math.floor(k), f = k - i, a = tab[i][1], b = tab[i + 1][1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  for (let y = 0; y < NY; y++) {
    const v = (y / (NY - 1)) ** 2 * (Math.PI / 2) + 0.004, sv = Math.sin(v), cv = Math.cos(v), L = Math.min(260, exitDist(r0, sv, R1)), N = 22, st = []; let p = 0; const od = [0, 0, 0];
    for (let i = 0; i < N; i++) { const t = L * ((i + 1) / N) ** 2, m = (p + t) / 2, s = t - p, h = Math.sqrt(r0 * r0 + m * m + 2 * r0 * sv * m) - R0, d = dens(h); od[0] += d[0] * s * 0.5; od[1] += d[1] * s * 0.5; od[2] += d[2] * s * 0.5; const T = trans(od, bm), q = sunT(h); st.push([d[0] * s, d[1] * s, T[0] * q[0], T[1] * q[1], T[2] * q[2], T]); od[0] += d[0] * s * 0.5; od[1] += d[1] * s * 0.5; od[2] += d[2] * s * 0.5; p = t; }
    for (let x = 0; x < NX; x++) {
      const az = (x / (NX - 1)) * Math.PI, c = cv * S[0] * Math.cos(az) + sv * S[1], pr = 0.0597 * (1 + c * c), g = 0.78, pm = 0.1194 * ((1 - g * g) * (1 + c * c)) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * c, 1.5)); const o = [0, 0, 0];
      for (const q of st) for (let k = 0; k < 3; k++) { const r = BR[k] * q[0], m = bm * q[1]; o[k] += q[2 + k] * (r * (pr + 0.05) + m * (pm + 0.035)) + q[5][k] * (r + m) * 0.0024 * Math.max(0, Math.min(1, (alt + 7) / 14)); } // small constants stand in for multiple scattering
      out.set(o, (y * NX + x) * 3);
    }
  }
  return { d: out, sun: trans(opticalDepth(r0, S[1]), bm), at(vy, az) { const y = Math.min(NY - 1.001, Math.sqrt(Math.max(0, Math.asin(clamp(vy, 0, 1)) / (Math.PI / 2))) * (NY - 1)), x = Math.min(NX - 1.001, (az / Math.PI) * (NX - 1)), i = Math.floor(x), j = Math.floor(y), k = (j * NX + i) * 3, fx = x - i, fy = y - j; return [0, 1, 2].map((c) => lerp(lerp(out[k + c], out[k + 3 + c], fx), lerp(out[k + NX * 3 + c], out[k + NX * 3 + 3 + c], fx), fy)); } };
}
// three.js mixes fog in after tone mapping, so the haze colour has to be tone mapped here to match the sky behind it.
const aces = (c, ex) => { const v = c.map((q) => (q * ex) / 0.6), m = (M, a) => M.map((r) => r[0] * a[0] + r[1] * a[1] + r[2] * a[2]), a = m([[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]], v), b = a.map((q) => (q * (q + 0.0245786) - 0.000090537) / (q * (0.983729 * q + 0.432951) + 0.238081)); return m([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], b).map((q) => clamp(q, 0, 1)); };
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { lut: { value: null }, sunD: U.sunDir, sunT: { value: new THREE.Vector3(0, 1, 0) }, moonD: { value: new THREE.Vector3(0, -1, 0) }, moonL: { value: new THREE.Vector4() }, time: U.time, cover: { value: 0.3 }, dark: { value: 0 }, over: { value: new THREE.Color() }, overK: { value: 0 }, sunC: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, starK: { value: 0 }, glowC: { value: new THREE.Color() }, grd: { value: new THREE.Color(0x8a7a5f) }, probe: { value: 0 }, fogC: { value: new THREE.Color() }, fogK: { value: 0.05 }, drift: { value: new THREE.Vector2() }, flash: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p; }',
  fragmentShader: `
    varying vec3 d; uniform sampler2D lut; uniform vec3 sunD,sunT,moonD,over,sunC,amb,glowC,grd,fogC; uniform vec4 moonL; uniform vec2 drift; uniform float time,cover,dark,overK,starK,probe,fogK,flash;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
    vec3 sky(vec3 v){ float el=asin(clamp(v.y,0.,1.))/1.5707963, c=dot(normalize(v.xz+1e-5),normalize(sunT.xz+1e-5)); return texture2D(lut,vec2(acos(clamp(c,-1.,1.))/3.14159265*${((NX - 1) / NX).toFixed(5)}+${(0.5 / NX).toFixed(5)}, sqrt(el)*${((NY - 1) / NY).toFixed(5)}+${(0.5 / NY).toFixed(5)})).rgb; }
    void main(){
      vec3 v=normalize(d); float y=v.y; vec3 c=sky(v)+amb*(.35+.65*(1.-max(y,0.)));
      c+=glowC*pow(1.-clamp(y,0.,1.),6.);
      c=mix(c,over*(.42+.58*max(y,0.)),overK);
      float k=0.;
      if(y>.012){
        vec2 p=v.xz/(y+.13)*1.15+drift; float f=fbm(p*1.05); float f2=fbm(p*2.7+3.1); float th=1.-cover; k=smoothstep(th-.10,th+.26,f*.86+f2*.22)*smoothstep(.012,.16,y)*step(.02,cover);
        float dn=fbm(p*1.05+normalize(sunT.xz+1e-4)*.16); float lit=clamp((f-dn)*2.6+.62,0.,1.); float s=max(dot(v,sunT),0.);
        vec3 lo=mix(sky(normalize(vec3(v.x,.35,v.z)))*1.15+amb,over,.55)*(1.-dark*.55), hi=lo*.65+sunC*(.24+.55*pow(s,8.))*(1.-dark*.8); vec3 cc=mix(lo,hi,lit*(1.-dark*.6)); c=mix(c,cc,k*(.93-overK*.35));
      }
      if(starK>.01&&y>.02){ vec2 g=v.xz/(y+.45)*210.; vec2 i=floor(g); float r=h(i); float tw=.75+.25*sin(time*(2.+r*9.)+r*40.); c+=step(.9968,r)*smoothstep(.42,.0,length(fract(g)-.5))*(1.-k)*vec3(.92,.96,1.)*smoothstep(.04,.35,y)*starK*tw*(.4+2.*fract(r*71.)); }
      if(probe<.5){
        float ds=dot(v,sunT); c+=sunC*(smoothstep(.999945,.999962,ds)*30.+pow(max(ds,0.),900.)*1.1)*(1.-k*.96)*(1.-overK);
        float dm=dot(v,moonD); if(dm>.9999&&moonL.w>0.){ vec3 r=normalize(cross(vec3(0,1,0),moonD)), u=cross(moonD,r); vec2 q=vec2(dot(v,r),dot(v,u))/.0098; float m=dot(q,q); if(m<1.){ vec3 nn=vec3(q,sqrt(1.-m)); vec3 L=normalize(moonL.xyz); float li=max(dot(nn,vec3(dot(L,r),dot(L,u),-dot(L,moonD))),0.); float sp=.78+.3*n(q*3.+5.)-.24*smoothstep(.5,.7,n(q*2.2+1.)); c+=vec3(1.,.97,.9)*(smoothstep(0.,.12,li)*sp+.012)*moonL.w*smoothstep(1.,.9,m)*(1.-k*.9); } } else if(moonL.w>0.) c+=vec3(.6,.66,.8)*pow(max(dm,0.),380.)*.05*moonL.w*(1.-k*.7);
      }
      c+=flash*vec3(.7,.75,1.)*(.4+.6*k);
      c=mix(c,fogC,smoothstep(fogK,-.006,y));
      if(probe>.5){ if(y<0.) c=mix(fogC,grd,smoothstep(0.,-.12,y)); c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.46)*vec3(1.05,1.,.93); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export class Sky {
  constructor(renderer, scene, live, hdr = false) {
    this.hdr = hdr; this.r = renderer; this.scene = scene; this.live = live; this.mat = skyMat(); this.last = null; this.S = 13; // S scales the table to scene units
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 40, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -100; scene.add(this.dome);
    this.lut = new THREE.DataTexture(new Uint16Array(NX * NY * 4), NX, NY, THREE.RGBAFormat, THREE.HalfFloatType); this.lut.magFilter = this.lut.minFilter = THREE.LinearFilter; this.mat.uniforms.lut.value = this.lut;
    this.pmrem = new THREE.PMREMGenerator(renderer); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; scene.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x8a7558, 0.25); scene.add(this.fill); scene.fog = new THREE.FogExp2(0xffffff, 0.001); this.lightD = new THREE.Vector3(0, 1, 0); this.setShadow(); this.cur = null; this.buildRain();
  }
  setShadow() {
    const s = this.sun.shadow, ext = quality.level === 'low' ? 42 : quality.level === 'medium' ? 62 : 82; s.mapSize.set(quality.shadow, quality.shadow); this.ext = ext;
    Object.assign(s.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: 620 }); s.camera.updateProjectionMatrix(); s.bias = -0.00035; s.normalBias = 0.05 * (ext / 60); s.radius = quality.level === 'high' ? 2.2 : 1.6; if (s.map) { s.map.dispose(); s.map = null; }
  }
  dir(o, v) { const e = o.alt * D2R, a = o.az * D2R; return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize(); }
  // Eases the weather towards its target and recomputes the light when the sun has moved enough to matter.
  tick(dt, force) {
    const w = this.live.weather(), t = { cloud: w.cloud / 100, rain: w.rain, vis: clamp(w.vis, 60, 16000), wind: w.wind, dir: w.dir, pm: w.pm ?? 60, fog: w.code === 45 || w.code === 48 ? 1 : 0, code: w.code }; const c = this.cur || (this.cur = { ...t }), k = force ? 1 : 1 - Math.exp(-dt / 5);
    for (const q of ['cloud', 'rain', 'wind', 'pm', 'fog']) c[q] = lerp(c[q], t[q], k); c.vis = Math.exp(lerp(Math.log(c.vis), Math.log(t.vis), k)); c.dir = t.dir; c.code = t.code;
    const wa = (c.dir * D2R); U.wind.value.set(-Math.sin(wa) * c.wind, Math.cos(wa) * c.wind); // direction the wind blows towards
    const wet = c.rain > 0.05 ? 1 : 0; this.wet = force ? wet : clamp((this.wet || 0) + dt * (wet ? 0.05 + c.rain * 0.012 : -0.004), 0, 1); U.wet.value = this.wet; U.rain.value = clamp(c.rain / 8, 0, 1);
    this.mat.uniforms.drift.value.addScaledVector(U.wind.value, dt * 0.0011);
    if (c.code >= 95 && !force) { if ((this.bolt = (this.bolt ?? 6) - dt) < 0) { this.bolt = 5 + Math.random() * 16; this.fl = 1; this.onThunder?.(1.5 + Math.random() * 4); } } this.fl = Math.max(0, (this.fl || 0) - dt * 3.2); this.mat.uniforms.flash.value = this.fl * this.fl * (0.6 + 0.4 * Math.sin(U.time.value * 90));
    const ms = this.live.ms(), s = sunAt(ms), L = this.last, key = `${Math.round(c.cloud * 25)},${Math.round(c.rain * 4)},${Math.round(Math.log(c.vis) * 8)},${Math.round(c.pm / 12)}`;
    if (!force && L && Math.abs(L.s.alt - s.alt) < 0.12 && Math.abs(L.s.az - s.az) < 0.5 && (L.key === key || (this.gap = (this.gap || 0) + dt) < 0.7)) return false; this.gap = 0;
    this.last = { s, key }; this.apply(s, moonAt(ms), c); return true;
  }
  apply(s, m, c) {
    const u = this.mat.uniforms, turb = clamp(0.7 + c.pm / 70 + 2.6 * (3500 / Math.max(700, c.vis)) * 0.35, 0.8, 5), T = skyTable(Math.max(s.alt, -14), turb), S = this.S, a = this.lut.image.data; this.sunInfo = s; this.moonInfo = m;
    for (let i = 0; i < NX * NY; i++) { a[i * 4] = HF(T.d[i * 3] * S); a[i * 4 + 1] = HF(T.d[i * 3 + 1] * S); a[i * 4 + 2] = HF(T.d[i * 3 + 2] * S); a[i * 4 + 3] = HF(1); } this.lut.needsUpdate = true;
    this.dir(s, u.sunT.value); this.dir(m, u.moonD.value); const night = smooth(1.5, -7, s.alt), dark = smooth(-4, -13, s.alt), cl = c.cloud, ovc = smooth(0.72, 1, cl), wetD = clamp(c.rain / 10, 0, 1); U.night.value = Math.max(night, ovc * wetD * 0.35 * smooth(20, 4, s.alt));
    // sky average, used for overcast light and for haze
    let av = [0, 0, 0], hz = [0, 0, 0]; for (let i = 0; i < 24; i++) { const az = ((i % 6) / 5) * Math.PI, vy = 0.06 + Math.floor(i / 6) * 0.28, q = T.at(vy, az); const h = T.at(0.03, (i / 23) * Math.PI); for (let k = 0; k < 3; k++) { av[k] += (q[k] * S) / 24; hz[k] += (h[k] * S) / 24; } }
    const moonUp = m.alt > 1 ? m.lit * smooth(1, 14, m.alt) : 0, base = [0.016, 0.023, 0.044].map((v, k) => v * (0.55 + moonUp * [0.9, 1.0, 1.1][k])).map((v) => v * dark); u.amb.value.setRGB(...base); u.glowC.value.setRGB(0.055 * dark, 0.036 * dark, 0.02 * dark).multiplyScalar(1 + cl * 0.9);
    const sunVis = (1 - 0.93 * c.fog) * (1 - ovc * 0.985) * (1 - 0.5 * smooth(0.35, 0.8, cl)) * smooth(-0.6, 1.4, s.alt), sunC = T.sun.map((v) => v * 1.06), g = lum(av) + lum(sunC) * Math.max(0, Math.sin(s.alt * D2R)) * 0.42; const over = [0.93, 0.97, 1.04].map((v, k) => v * g * (1 - 0.5 * wetD) * (0.9) + base[k] * 2.2 + [0.046, 0.034, 0.024][k] * dark); u.over.value.setRGB(...over); u.overK.value = ovc * 0.94;
    u.sunC.value.setRGB(...sunC.map((v) => v * smooth(-0.8, 0.4, s.alt))); u.cover.value = clamp(0.10 + cl * 0.72, 0, 0.98) * (cl < 0.03 ? 0 : 1); u.dark.value = clamp(ovc * 0.35 + wetD * 0.6, 0, 1); u.starK.value = dark * (1 - ovc) * clamp(c.vis / 9000, 0.25, 1) * 0.9;
    const md = u.moonD.value, sd = u.sunT.value; u.moonL.value.set(sd.x, sd.y, sd.z, m.alt > -0.5 ? lerp(0.28, 1.5, dark) * (1 - ovc) : 0);
    // haze colour follows the horizon; visibility sets how thick it is
    const fog = hz.map((v, k) => lerp(v * 0.94, over[k] * 0.62, Math.max(ovc, c.fog * 0.8)) + base[k] * 1.4 + [0.030, 0.022, 0.016][k] * dark * (0.5 + cl * 0.6)); const dust = smooth(100, 240, c.pm) * (1 - ovc); fog[0] *= 1 + 0.18 * dust; fog[2] *= 1 - 0.28 * dust; u.fogC.value.setRGB(...fog); u.fogK.value = 0.035 + clamp(700 / c.vis, 0, 0.9) + 0.03 * smooth(6000, 2500, c.vis);
    const F = this.scene.fog; F.density = 1.978 / clamp(c.vis, 60, 5200); u.grd.value.setRGB(0.30, 0.24, 0.16).multiplyScalar(clamp(g * 1.1, 0.012, 1));
    // key light: the sun by day, the moon when it is up, otherwise only sky and lamps
    const day = s.alt > -0.6; if (day) { const w = sunC, I = 4.1 * sunVis; const mx = Math.max(...w, 1e-4); this.sun.color.setRGB(w[0] / mx, w[1] / mx, w[2] / mx); this.sun.intensity = I * Math.min(1, mx * 1.05); this.lightD.copy(sd); } else { this.sun.color.setRGB(0.66, 0.78, 1); this.sun.intensity = 0.42 * moonUp * (1 - ovc * 0.95) * dark; this.lightD.copy(md); }
    if (this.lightD.y < 0.045) { this.lightD.y = 0.045; this.lightD.normalize(); } U.sunDir.value.copy(this.lightD); this.sun.castShadow = this.sun.intensity > 0.03;
    this.fill.color.setRGB(...av.map((v, k) => v * 1.1 + over[k] * 0.25 * ovc + base[k] * 3)); { const q = Math.max(this.fill.color.r, this.fill.color.g, this.fill.color.b, 1e-3); this.fill.color.multiplyScalar(1 / q); this.fill.intensity = lerp(this.hdr ? 0.44 : 0.36, 0.75, ovc) * clamp(q * 1.6, 0, 1) + (this.hdr ? 0.42 : 0.6) * dark * (1 - 0.6 * moonUp); } this.fill.groundColor.setRGB(0.42, 0.34, 0.24);
    // eyes adapt: brighter exposure as the light goes down
    const E = lum(av) * 1.3 + lum(sunC) * Math.max(0.03, Math.sin(Math.max(0, s.alt) * D2R)) * sunVis * 1.25 + 0.02; this.E = E; this.r.toneMappingExposure = clamp(0.98 * Math.pow(1.0 / Math.max(E, 0.02), 0.46), 0.8, 3.1) * lerp(1, 0.94, dark); this.scene.environmentIntensity = lerp(this.hdr ? 1.24 : 1.0, (this.hdr ? 1.45 : 1.9) - 0.5 * moonUp, dark); if (this.hdr) this.r.toneMappingExposure *= lerp(1.07, 1, dark); F.color.setRGB(...(this.hdr ? fog : aces(fog, this.r.toneMappingExposure)));
    const sc = new THREE.Scene(), mt = this.mat.clone(); mt.uniforms = { ...this.mat.uniforms, probe: { value: 1 }, flash: { value: 0 } }; mt.toneMapped = false; const b = new THREE.Mesh(this.dome.geometry, mt); b.frustumCulled = false; sc.add(b); const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; const rt = this.pmrem.fromScene(sc, 0, 1, 3000); this.r.toneMapping = tm; if (this.env) this.env.dispose(); this.env = rt; this.scene.environment = rt.texture; mt.dispose();
  }
  buildRain() { // streaks in a box that travels with the camera
    const N = quality.level === 'low' ? 900 : quality.level === 'medium' ? 2200 : 4200, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); this.rainN = N;
    this.rainM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.time, wind: U.wind, amt: U.rain, col: { value: new THREE.Color() } }, vertexShader: `attribute vec4 iA; uniform float time,amt; uniform vec2 wind; varying float a; varying vec2 q;
      void main(){ vec3 B=vec3(26.,15.,26.); float sp=8.2+iA.w*2.4; vec3 vel=vec3(wind.x*.8,-sp,wind.y*.8); vec3 p=iA.xyz*B+vel*time; p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec3 ax=normalize(vel), vw=normalize(p-cameraPosition), sd=normalize(cross(ax,vw)); float L=.32+.5*amt; p+=sd*position.x*(.011+.009*amt)-ax*position.y*L; a=smoothstep(.6,2.4,distance(p,cameraPosition))*smoothstep(13.,6.,distance(p,cameraPosition))*step(.05,p.y); q=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform vec3 col; varying float a; varying vec2 q; void main(){ gl_FragColor=vec4(col,a*.62*(1.-abs(q.x)*1.6)*smoothstep(0.,.3,q.y)*smoothstep(1.,.6,q.y)); }' });
    this.rain = new THREE.Mesh(g, this.rainM); this.rain.frustumCulled = false; this.rain.renderOrder = 20; this.rain.visible = false; this.scene.add(this.rain);
  }
  update(focus, cam) {
    this.dome.position.copy(cam.position); const c = this.cur; if (c) { const n = Math.round(this.rainN * clamp(0.12 + c.rain / 9, 0, 1)); this.rain.visible = c.rain > 0.08; this.rain.geometry.instanceCount = n; this.rainM.uniforms.col.value.copy(this.scene.fog.color).multiplyScalar(1.25).addScalar(this.hdr ? 0.03 / this.r.toneMappingExposure : 0.05); }
    const step = (this.ext * 2) / quality.shadow, d = this.lightD, right = new THREE.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(right), a = Math.round(focus.dot(right) / step) * step, b = Math.round(focus.dot(up) / step) * step, q = focus.dot(d), p = right.multiplyScalar(a).add(up.multiplyScalar(b)).addScaledVector(d, q); // snapped so shadows do not shimmer
    this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(d, 280);
  }
}
