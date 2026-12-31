// Finishing pass for medium and high quality: contact shade, glow, sun shafts, tone curve, grading and sharpening.
// The scene is drawn in linear light into a smoothed float buffer first; phones on low quality skip all of this.
import * as THREE from 'three';
import { quality, smooth } from './shared.js';

const VERT = 'varying vec2 uv2; void main(){ uv2=uv; gl_Position=vec4(position.xy,0.,1.); }';
const VIEW = `uniform sampler2D tDepth; uniform vec4 pj; uniform vec2 zz; uniform vec2 px;
  float raw(vec2 u){ return texture2D(tDepth,u).r; }
  float viewZ(float d){
    #ifdef REV
    return zz.y/(d+zz.x);
    #else
    return zz.y/(d*2.-1.+zz.x);
    #endif
  } // distance in front of the camera, positive
  bool isSky(float d){
    #ifdef REV
    return d<=1e-7;
    #else
    return d>=.9999999;
    #endif
  }
  vec3 vpos(vec2 u){ float z=viewZ(raw(u)); return vec3((u*2.-1.+pj.zw)*pj.xy*z,-z); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;

export class Post {
  constructor(r) {
    this.r = r; this.hi = quality.level === 'high'; const rev = r.state.buffers.depth.getReversed(); this.rev = rev; const HF = THREE.HalfFloatType, o = { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: HF, samples: Math.min(4, r.capabilities.maxSamples), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = THREE.NearestFilter;
    this.ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, type: THREE.UnsignedByteType })); this.bl = Array.from({ length: 5 }, () => [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, o))); this.sh = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    const D = rev ? { REV: 1 } : {}, U0 = () => ({ tDepth: { value: this.main.depthTexture }, pj: { value: new THREE.Vector4() }, zz: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } }), mk = (fs, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 uv2;\n${fs}`, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.mAO = mk(`${VIEW}
      void main(){ float d0=raw(uv2); if(isSky(d0)){ gl_FragColor=vec4(1.); return; } vec3 P=vpos(uv2); float z=-P.z; if(z>140.){ gl_FragColor=vec4(1.); return; }
        vec3 r1=vpos(uv2+vec2(px.x,0.))-P, l1=P-vpos(uv2-vec2(px.x,0.)), u1=vpos(uv2+vec2(0.,px.y))-P, b1=P-vpos(uv2-vec2(0.,px.y)); vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1, dy=abs(u1.z)<abs(b1.z)?u1:b1; vec3 N=normalize(cross(dx,dy));
        float R=mix(.9,1.9,smoothstep(8.,60.,z)), sr=min(R/(z*pj.y)*.5,.16), an=ign(gl_FragCoord.xy)*6.2831853, asp=px.x/px.y, s=0.;
        for(int i=0;i<NS;i++){ float k=(float(i)+.5)/float(NS), t=an+k*6.2831853*TURNS; vec2 q=uv2+vec2(cos(t)*asp,sin(t))*sr*(k*k*.9+.02*k+.03); vec3 v=vpos(q)-P; float vv=dot(v,v), vn=dot(v,N); s+=max(0.,vn-.012-.0016*z)/(vv+.02)*pow(max(0.,1.-vv/(R*R)),2.)*sqrt(vv+.0004); }
        float a=max(0.,1.-s*5.6/float(NS)); a=mix(a,1.,smoothstep(80.,140.,z)); gl_FragColor=vec4(a,clamp(z/140.,0.,1.),0.,1.); }`, U0(), { ...D, NS: this.hi ? 16 : 9, TURNS: this.hi ? '7.' : '4.' });
    this.mBlur = mk('uniform sampler2D t; uniform vec2 dir; void main(){ vec4 c=texture2D(t,uv2); float w=1.,s=c.r; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=texture2D(t,uv2+dir*float(i)); float k=exp(-float(i*i)*.16)*max(0.,1.-abs(q.g-c.g)*140./(.25+c.g*8.)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }', { t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mDown = mk('uniform sampler2D t; uniform vec2 px; uniform float first,ex; vec3 g(vec2 o){ vec3 c=texture2D(t,uv2+o*px).rgb; if(first>.5){ c=min(c*ex,vec3(24.)); float l=dot(c,vec3(.2126,.7152,.0722)); c*=smoothstep(.75,2.4,l)/(1.+l*.22); } return c; } void main(){ vec3 c=g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, ex: { value: 1 } });
    this.mUp = mk('uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=texture2D(t,uv2+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(texture2D(b,uv2).rgb+s/16.*k,1.); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.mMask = mk(`${VIEW} uniform sampler2D t; uniform vec2 sun; uniform float ex,asp; void main(){ float d=raw(uv2); vec3 c=isSky(d)?min(texture2D(t,uv2).rgb*ex,vec3(5.)):vec3(0.); float r=length((uv2-sun)*vec2(asp,1.)); gl_FragColor=vec4(c*smoothstep(.75,.0,r),1.); }`, { ...U0(), t: { value: null }, sun: { value: new THREE.Vector2() }, ex: { value: 1 }, asp: { value: 1 } }, D);
    this.mRay = mk('uniform sampler2D t; uniform vec2 sun; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } void main(){ vec2 d=(sun-uv2)*.92/20.; vec2 p=uv2+d*ign(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.,a=0.; for(int i=0;i<20;i++){ s+=texture2D(t,p).rgb*w; a+=w; w*=.94; p+=d; } gl_FragColor=vec4(s/a,1.); }', { t: { value: null }, sun: { value: new THREE.Vector2() } });
    this.mOut = mk(`uniform sampler2D t,tAO,tB,tS; uniform vec2 px; uniform float ex,ray,night,sharp,bloom,time; uniform vec3 rayC;
      vec3 fit(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); }
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*fit(A*(c/.6)),0.,1.); }
      vec3 hdr(vec2 u){ return texture2D(t,u).rgb*ex; }
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec3 c=hdr(uv2);
        #ifdef SHARP
        { vec3 a=hdr(uv2+vec2(px.x,0.)),b=hdr(uv2-vec2(px.x,0.)),d=hdr(uv2+vec2(0.,px.y)),e=hdr(uv2-vec2(0.,px.y)); vec3 m=(a+b+d+e)*.25, lo=min(c,min(min(a,b),min(d,e))), hi=max(c,max(max(a,b),max(d,e))); float e2=dot(abs(c-m),vec3(.333))/(dot(m,vec3(.333))+.04); c=clamp(c+(c-m)*sharp*smoothstep(.02,.09,e2),lo*.92,hi*1.06); }
        #endif
        float ao=texture2D(tAO,uv2).r, l=dot(c,vec3(.2126,.7152,.0722)); ao=mix(ao,1.,smoothstep(.4,1.8,l)*.6); c*=pow(vec3(ao),vec3(1.,1.05,1.1));
        c+=texture2D(tB,uv2).rgb*bloom; c+=texture2D(tS,uv2).rgb*rayC*ray;
        c=aces(c); float g=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(g),c,mix(1.07,1.03,night)); // colours a touch richer
        c=mix(c,c*c*(3.-2.*c),.16); c+=(1.-smoothstep(0.,.45,g))*vec3(-.003,.001,.007)+smoothstep(.45,1.,g)*vec3(.010,.004,-.008); // cool shade, warm light
        vec2 q=uv2-.5; c*=1.-dot(q,q)*.34;
        c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(ign(gl_FragCoord.xy+time)-.5)/255.; 
        #ifdef SHOWAO
        c=vec3(texture2D(tAO,uv2).r);
        #endif
        gl_FragColor=vec4(c,1.); }`, { t: { value: null }, tAO: { value: null }, tB: { value: null }, tS: { value: null }, px: { value: new THREE.Vector2() }, ex: { value: 1 }, ray: { value: 0 }, rayC: { value: new THREE.Color() }, night: { value: 0 }, sharp: { value: 0.32 }, bloom: { value: 0.5 }, time: { value: 0 } }, { ...(this.hi ? { SHARP: 1 } : {}), ...(new URLSearchParams(location.search).has('ao') ? { SHOWAO: 1 } : {}) });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.q = new THREE.Mesh(g, this.mOut); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.v = new THREE.Vector3(); this.sz = new THREE.Vector2(); this.t = 0;
  }
  setSize() { const s = this.r.getDrawingBufferSize(this.sz), w = s.x, h = s.y; this.main.setSize(w, h); const a = this.hi ? 1.5 : 2; this.ao.forEach((t) => t.setSize(Math.ceil(w / a), Math.ceil(h / a))); this.bl.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))); this.sh.forEach((t) => t.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2))); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, camera, sky, night, shafts) {
    const r = this.r, M = this.main; r.setRenderTarget(M); r.render(scene, camera); const ex = r.toneMappingExposure, P = camera.projectionMatrix.elements, ac = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    for (const m of [this.mAO, this.mMask]) { m.uniforms.pj.value.set(1 / P[0], 1 / P[5], P[8], P[9]); m.uniforms.px.value.set(1 / M.width, 1 / M.height); m.uniforms.zz.value.set(P[10], P[14]); }
    this.pass(this.mAO, this.ao[0]); const B = this.mBlur.uniforms; B.t.value = this.ao[0].texture; B.dir.value.set(1 / this.ao[0].width, 0); this.pass(this.mBlur, this.ao[1]); B.t.value = this.ao[1].texture; B.dir.value.set(0, 1 / this.ao[0].height); this.pass(this.mBlur, this.ao[0]);
    const D = this.mDown.uniforms; let src = M; this.bl.forEach(([a], i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i ? 0 : 1; D.ex.value = ex; this.pass(this.mDown, a); src = a; }); const Q = this.mUp.uniforms; let up = this.bl[4][0]; for (let i = 3; i >= 0; i--) { Q.t.value = up.texture; Q.b.value = this.bl[i][0].texture; Q.px.value.set(1 / up.width, 1 / up.height); Q.k.value = 0.9; this.pass(this.mUp, this.bl[i][1]); up = this.bl[i][1]; }
    // shafts: only while the sun is in or near the picture
    const sd = sky.mat.uniforms.sunT.value, v = this.v.copy(sd).multiplyScalar(900).add(camera.position).project(camera), fwd = camera.getWorldDirection(new THREE.Vector3()).dot(sd); let ray = 0; if (shafts && fwd > 0.25 && sky.sunInfo.alt > -1) ray = smooth(0.25, 0.7, fwd) * smooth(1.9, 1.0, Math.max(Math.abs(v.x), Math.abs(v.y))) * (0.05 + 0.26 * smooth(26, 3, sky.sunInfo.alt)) * smooth(0.05, 0.6, sky.sun.intensity);
    if (ray > 0.01) { const sx = v.x * 0.5 + 0.5, sy = v.y * 0.5 + 0.5; this.mMask.uniforms.t.value = M.texture; this.mMask.uniforms.sun.value.set(sx, sy); this.mMask.uniforms.ex.value = ex; this.mMask.uniforms.asp.value = M.width / M.height; this.pass(this.mMask, this.sh[0]); this.mRay.uniforms.sun.value.set(sx, sy); this.mRay.uniforms.t.value = this.sh[0].texture; this.pass(this.mRay, this.sh[1]); }
    const O = this.mOut.uniforms; O.t.value = M.texture; O.tAO.value = this.ao[0].texture; O.tB.value = up.texture; O.tS.value = this.sh[1].texture; O.px.value.set(1 / M.width, 1 / M.height); O.ex.value = ex; O.ray.value = ray; O.rayC.value.copy(sky.sun.color); O.night.value = night; O.bloom.value = 0.2 + 0.3 * night; O.time.value = this.t = (this.t + 7.3) % 61; this.pass(this.mOut, null); r.shadowMap.autoUpdate = ac;
  }
}
