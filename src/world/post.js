// Finishing pass for medium and high quality: contact shade, light rays, lamp glow, wet-road reflections, background blur, motion blur,
// glow, tone curve and colour mood. The scene is drawn in linear light into a smoothed float buffer first; phones on low quality skip all of this.
import * as THREE from 'three';
import { U, quality, smooth, clamp, lerp } from './shared.js';

// Switches from the menu. Each one is described there in plain words.
export const FX = { look: 'natural', dof: true, mblur: true, rays: true, bits: true };
export const LOOKS = { natural: 'Natural', gulabi: 'Gulabi', film: 'Film', vivid: 'Bright' };
// Colour moods: shadows get `lift` added, lights are multiplied by `gain`; then saturation and contrast.
const MOOD = {
  night: { lift: [0, 0.003, 0.012], gain: [0.985, 1, 1.05], sat: 1.02, con: 0.16 }, blue: { lift: [0.003, 0.003, 0.014], gain: [1.01, 0.985, 1.04], sat: 1.07, con: 0.16 },
  gold: { lift: [-0.001, 0.002, 0.011], gain: [1.04, 1.0, 0.955], sat: 1.1, con: 0.18 }, day: { lift: [-0.002, 0.0005, 0.005], gain: [1.012, 1.003, 0.985], sat: 1.08, con: 0.18 }, grey: { lift: [0, 0.001, 0.004], gain: [0.985, 1, 1.02], sat: 1.0, con: 0.2 },
};
const LOOK = { natural: { lift: [0, 0, 0], gain: [1, 1, 1], sat: 1, con: 0 }, gulabi: { lift: [0.014, 0.003, 0.009], gain: [1.05, 0.975, 0.965], sat: 1.05, con: 0.02 }, film: { lift: [0.016, 0.015, 0.019], gain: [0.985, 0.98, 0.94], sat: 0.84, con: 0.16 }, vivid: { lift: [-0.003, -0.003, -0.002], gain: [1.02, 1.02, 1.01], sat: 1.22, con: 0.1 } };

const VERT = 'varying vec2 uv2; void main(){ uv2=uv; gl_Position=vec4(position.xy,0.,1.); }';
const VIEW = `uniform highp sampler2D tDepth; uniform vec4 pj; uniform vec2 zz; uniform vec2 px;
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
  vec3 ray(vec2 u){ return vec3((u*2.-1.+pj.zw)*pj.xy,-1.); }
  vec3 vpos(vec2 u){ u=(floor(u/px+.001)+.5)*px; return ray(u)*viewZ(raw(u)); } // always at the middle of a pixel, or flat floors get false bands of shade
  vec2 scr(vec3 v){ return (v.xy/-v.z/pj.xy-pj.zw)*.5+.5; }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
// Surface direction at a point, from its nearest neighbours.
const NORM = `vec3 norm(vec2 u,vec3 P){ vec3 r1=vpos(u+vec2(px.x,0.))-P, l1=P-vpos(u-vec2(px.x,0.)), u1=vpos(u+vec2(0.,px.y))-P, b1=P-vpos(u-vec2(0.,px.y)); return normalize(cross(abs(r1.z)<abs(l1.z)?r1:l1,abs(u1.z)<abs(b1.z)?u1:b1)); }`;

export class Post {
  constructor(r) {
    this.r = r; this.hi = quality.level === 'high'; const hi = this.hi, rev = r.state.buffers.depth.getReversed(); this.rev = rev; this.fxl = 2; const HF = THREE.HalfFloatType, o = { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, RT = (q = o) => new THREE.WebGLRenderTarget(4, 4, q);
    this.main = RT({ type: HF, samples: Math.min(4, r.capabilities.maxSamples), minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = THREE.NearestFilter;
    this.ao = [0, 1].map(() => RT({ ...o, type: THREE.UnsignedByteType })); this.bl = Array.from({ length: 5 }, () => [0, 1].map(() => RT())); this.sh = [0, 1].map(() => RT()); this.air = [0, 1].map(() => RT()); this.comp = [0, 1].map(() => RT()); this.dof = RT(); this.ssr = RT();
    const D = rev ? { REV: 1 } : {}, u0 = { tDepth: { value: this.main.depthTexture }, pj: { value: new THREE.Vector4() }, zz: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, camW: { value: new THREE.Matrix4() }, camP: { value: new THREE.Vector3() } }, mk = (fs, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec2 uv2;\n${fs}`, uniforms: u, defines, depthTest: false, depthWrite: false, toneMapped: false }); this.u0 = u0;
    // ---- shade in corners: a tight ring for creases and a wide one for the dark under cars and trees ----
    this.mAO = mk(`${VIEW} ${NORM}
      float ring(vec3 P,vec3 N,float z,float R,int n,float turns,float an,float asp){ float sr=min(R/(z*pj.y)*.5,.2), s=0.; for(int i=0;i<n;i++){ float k=(float(i)+.5)/float(n), t=an+k*6.2831853*turns; vec2 q=uv2+vec2(cos(t)*asp,sin(t))*sr*(k*k*.9+.02*k+.03); vec3 v=vpos(q)-P; float vv=dot(v,v), vn=dot(v,N); s+=max(0.,vn-.012-.0016*z)/(vv+.02)*pow(max(0.,1.-vv/(R*R)),2.)*sqrt(vv+.0004); } return s/float(n); }
      void main(){ float d0=raw(uv2); if(isSky(d0)){ gl_FragColor=vec4(1.); return; } vec3 P=vpos(uv2); float z=-P.z; if(z>160.){ gl_FragColor=vec4(1.); return; }
        vec3 N=norm(uv2,P); float an=ign(gl_FragCoord.xy)*6.2831853, asp=px.x/px.y;
        float s=ring(P,N,z,mix(.7,1.6,smoothstep(8.,60.,z)),N1,${hi ? '5.' : '3.'},an,asp)*4.4+ring(P,N,z,mix(3.,5.,smoothstep(8.,60.,z)),N2,${hi ? '4.' : '3.'},an*1.7+1.,asp)*2.5;
        float a=.3+.7*exp(-s*1.35); a=mix(a,1.,smoothstep(90.,160.,z)); gl_FragColor=vec4(a,clamp(z/160.,0.,1.),0.,1.); }`, u0, { ...D, N1: hi ? 13 : 7, N2: hi ? 11 : 6 });
    this.mBlur = mk('uniform sampler2D t; uniform vec2 dir; void main(){ vec4 c=texture2D(t,uv2); float w=1.; vec2 s=c.rb; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=texture2D(t,uv2+dir*float(i)); float k=exp(-float(i*i)*.16)*max(0.,1.-abs(q.g-c.g)*160./(.25+c.g*9.)); s+=q.rb*k; w+=k; } gl_FragColor=vec4(s.x/w,c.g,s.y/w,1.); }', { t: { value: null }, dir: { value: new THREE.Vector2() } });
    // ---- light in the air: walk along each line of sight and ask the shadow map where the sun gets through; at night, the glow under street lamps ----
    this.mAir = mk(`${VIEW} uniform highp sampler2DShadow sm; uniform mat4 smM,camW; uniform vec3 camP,sunD; uniform float sunOn; uniform vec4 lamp[NL]; uniform int nl;
      void main(){ float d=raw(uv2); vec3 v=ray(uv2); float k=length(v), L=isSky(d)?400.:viewZ(d)*k; vec3 dir=mat3(camW)*(v/k); float j=ign(gl_FragCoord.xy), sun=0., lm=0.;
        if(sunOn>.5){ float T=min(L,REACH), p0=0., al=0.; for(int i=0;i<NS;i++){ float e=(float(i)+1.)/float(NS), p1=T*e*e, t=mix(p0,p1,j); vec3 w=camP+dir*t; vec3 c=(smM*vec4(w,1.)).xyz; float s=c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.?texture(sm,c):1.; float h=(p1-p0)*exp(-max(0.,w.y)*.045); sun+=s*h; al+=h; p0=p1; } float c=dot(dir,sunD); sun=max(0.,sun-.38*al)*.7/pow(1.42-1.1*c,1.5)*(isSky(d)?.28:1.); }
        for(int i=0;i<NL;i++){ if(i>=nl) break; vec3 oc=camP-lamp[i].xyz; float b=dot(oc,dir), h=sqrt(max(dot(oc,oc)-b*b,0.)+.06), g=(atan((L+b)/h)-atan(b/h))/h; vec3 n=normalize(camP+dir*clamp(-b,0.,L)-lamp[i].xyz+vec3(0.,-.001,0.)); lm+=lamp[i].w*max(0.,g-.05)*mix(.16,1.,smoothstep(.25,.85,-n.y)); }
        gl_FragColor=vec4(sun,clamp(min(L,400.)/160.,0.,1.),lm,1.); }`, { ...u0, sm: { value: null }, smM: { value: new THREE.Matrix4() }, sunD: { value: new THREE.Vector3() }, sunOn: { value: 0 }, lamp: { value: Array.from({ length: hi ? 8 : 4 }, () => new THREE.Vector4()) }, nl: { value: 0 } }, { ...D, NS: hi ? 18 : 10, NL: hi ? 8 : 4, REACH: '95.' });
    // ---- wet roads: follow each reflected line until it meets something in the picture ----
    this.mSSR = mk(`${VIEW} ${NORM} uniform sampler2D t,nz; uniform mat4 camW; uniform vec3 camP; uniform float wet,rain,gy,time;
      float gh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      vec2 ripple(vec2 p){ vec2 o=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.6:3.7)+float(k)*7.3, i=floor(q), f=fract(q)-.5; float r=gh(i+float(k)*31.), t=fract(time*(1.1+r*.5)+r*9.); vec2 c=f-(vec2(r,gh(i+9.))-.5)*.5; float d=length(c); o+=c/max(d,.02)*sin((d-t*.5)*46.)*smoothstep(.07,.0,abs(d-t*.5))*(1.-t); } return o; }
      void main(){ gl_FragColor=vec4(0.); float d=raw(uv2); if(isSky(d)) return; vec3 P=vpos(uv2); float z=-P.z; if(z>75.) return; vec3 W=(camW*vec4(P,1.)).xyz; if(W.y>gy+.14||W.y<gy-.6) return; vec3 N=mat3(camW)*norm(uv2,P); if(N.y<.96) return;
        float q=texture2D(nz,W.xz*.021).r*.6+texture2D(nz,W.zx*.093+.3).r*.4, pud=smoothstep(.945,.985,q+wet*.045)*wet; vec2 g=(vec2(gh(gl_FragCoord.xy),gh(gl_FragCoord.yx+3.))-.5)*mix(.05,.0,pud)+(rain>.01?ripple(W.xz)*min(rain*6.,1.)*.06*smoothstep(26.,8.,z):vec2(0.));
        vec3 n=normalize(vec3(g.x,1.,g.y)), V=normalize(W-camP), R=reflect(V,n); R.y=abs(R.y); float F=.03+.97*pow(1.-max(0.,dot(-V,n)),5.); vec3 r=transpose(mat3(camW))*R; float s=.25+.25*ign(gl_FragCoord.xy), a=0.; vec2 h=vec2(0.);
        for(int i=0;i<NR;i++){ vec3 Q=P+r*s; if(Q.z>-.2) break; vec2 u=scr(Q); if(u.x<0.||u.x>1.||u.y>1.||u.y<0.) break; float gap=-Q.z-viewZ(raw(u)); if(gap>.0&&gap<.35+s*.28){ float lo=s*.78, hi2=s; for(int k=0;k<4;k++){ float m=(lo+hi2)*.5; vec3 M=P+r*m; vec2 w=scr(M); if(-M.z-viewZ(raw(w))>0.) hi2=m; else lo=m; } h=scr(P+r*hi2); a=1.; break; } s*=1.22; }
        if(a<.5) return; vec2 e=smoothstep(vec2(0.),vec2(.07),h)*smoothstep(vec2(1.),vec2(.93),h); a*=e.x*e.y*clamp(F*mix(.8,1.25,pud),0.,.9)*smoothstep(75.,50.,z)*smoothstep(.02,.35,wet); gl_FragColor=vec4(min(texture2D(t,h).rgb,vec3(20.)),a); }`, { ...u0, t: { value: null }, nz: { value: null }, wet: U.wet, rain: U.rain, gy: { value: 0 }, time: U.time }, { ...D, NR: hi ? 26 : 17 });
    // ---- shade, rays and reflections laid over the scene ----
    this.LAY = `${VIEW} uniform vec2 ax; uniform float airOn; uniform sampler2D t,tAO,tAir,tR;
      vec4 air(vec2 u){ float d=raw(u), g=clamp(isSky(d)?1.:viewZ(d)*length(ray(u))/160.,0.,1.); vec4 s=vec4(0.); float w=0.; for(int i=0;i<4;i++){ vec4 q=texture2D(tAir,u+(vec2(i==1||i==3?1.:0.,i>1?1.:0.)-.5)*ax); float k=1./(.0015+abs(q.g-g)); s+=q*k; w+=k; } return s/w; } uniform vec3 airC,lampC; uniform float ssrOn; uniform float ex;
      vec3 lay(vec2 u){ vec3 c=texture2D(t,u).rgb; if(ssrOn>.5){ vec4 q=texture2D(tR,u); c=mix(c,q.rgb/max(q.a,1e-4),q.a); } c*=ex; float ao=texture2D(tAO,u).r, l=dot(c,vec3(.2126,.7152,.0722)); ao=mix(ao,1.,smoothstep(.4,1.8,l)*.55); c*=pow(vec3(ao),vec3(1.,1.06,1.12)); if(airOn>.5){ vec4 a=air(u); c+=a.r*airC+a.b*lampC; } return c; }`;
    const lay = { ...u0, ax: { value: new THREE.Vector2() }, airOn: { value: 0 }, t: { value: null }, tAO: { value: null }, tAir: { value: null }, tR: { value: null }, airC: { value: new THREE.Color() }, lampC: { value: new THREE.Color() }, ssrOn: { value: 0 }, ex: { value: 1 } }; this.lay = lay;
    this.mLay = mk(`${this.LAY} void main(){ gl_FragColor=vec4(lay(uv2),1.); }`, lay, D);
    this.mSoft = mk('uniform sampler2D t; uniform vec2 px; void main(){ vec4 s=texture2D(t,uv2)*2.; float w=2.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ if(x==0&&y==0) continue; vec4 q=texture2D(t,uv2+vec2(x,y)*px*1.5); s+=q; w+=1.; } s/=w; gl_FragColor=vec4(s.rgb*s.a,s.a); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    // ---- motion blur: where was each point one moment ago? The rider, who moves with the camera, stays sharp ----
    this.mMB = mk(`${VIEW} uniform sampler2D t; uniform mat4 camW,prev; uniform vec3 pl; uniform float amt;
      bool mine(vec2 u){ vec3 w=(camW*vec4(vpos(u),1.)).xyz-pl; return dot(w.xz,w.xz)<1.7&&w.y<2.5; }
      void main(){ vec3 c=texture2D(t,uv2).rgb; float d=raw(uv2); if(!isSky(d)&&mine(uv2)){ gl_FragColor=vec4(c,1.); return; } vec3 P=isSky(d)?ray(uv2)*3000.:vpos(uv2); vec4 q=prev*(camW*vec4(P,1.)); vec2 v=(uv2-(q.xy/q.w*.5+.5))*amt; float l=length(v); v*=min(1.,.045/max(l,1e-5)); if(l<px.y*.7){ gl_FragColor=vec4(c,1.); return; }
        float j=ign(gl_FragCoord.xy)-.5, w=1.; for(int i=0;i<NM;i++){ vec2 u=uv2+v*((float(i)+.5+j)/float(NM)-.5); if(mine(u)) continue; c+=texture2D(t,u).rgb; w+=1.; } gl_FragColor=vec4(c/w,1.); }`, { ...u0, t: { value: null }, prev: { value: new THREE.Matrix4() }, pl: { value: new THREE.Vector3() }, amt: { value: 0 } }, { ...D, NM: hi ? 10 : 6 });
    // ---- background blur, like portrait mode: a disc of samples, each counted only if it is out of focus itself ----
    const COC = 'uniform float foc,wid,far; float coc(float z){ return clamp(z>foc?max(0.,(z-foc)/z-wid/(foc+wid))*far:max(0.,(foc-z-wid)/foc)*far*.4,0.,1.); }', cu = { foc: { value: 5 }, wid: { value: 1 }, far: { value: 0 } }; this.cu = cu;
    this.mDof = mk(`${VIEW} ${COC} uniform sampler2D t; void main(){ float z0=viewZ(raw(uv2)), c0=coc(z0), j=ign(gl_FragCoord.xy)*6.2831853; vec3 s=min(texture2D(t,uv2).rgb,vec3(8.)); float w=1.; vec2 R=vec2(px.x/px.y,1.)*.019; for(int i=0;i<ND;i++){ float r=sqrt((float(i)+.5)/float(ND)), a=float(i)*2.39996+j; vec2 u=uv2+vec2(cos(a),sin(a))*r*R; float z=viewZ(raw(u)), c=coc(z); if(z>z0) c=min(c,c0*1.1); float k=smoothstep(r-.12,r+.06,c); vec3 q=min(texture2D(t,u).rgb,vec3(8.)); k*=1.+dot(q,vec3(.12)); s+=q*k; w+=k; } gl_FragColor=vec4(s/w,c0); }`, { ...u0, ...cu, t: { value: null } }, { ...D, ND: hi ? 34 : 18 });
    // ---- glow ----
    this.mDown = mk('uniform sampler2D t; uniform vec2 px; uniform float first,ex; vec3 g(vec2 o){ vec3 c=texture2D(t,uv2+o*px).rgb; if(first>.5){ c=min(c*ex,vec3(24.)); float l=dot(c,vec3(.2126,.7152,.0722)); c*=smoothstep(.75,2.4,l)/(1.+l*.22); } return c; } void main(){ vec3 c=g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, ex: { value: 1 } });
    this.mUp = mk('uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=texture2D(t,uv2+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(texture2D(b,uv2).rgb+s/16.*k,1.); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.mMask = mk(`${VIEW} uniform sampler2D t; uniform vec2 sun; uniform float ex,asp; void main(){ float d=raw(uv2); vec3 c=isSky(d)?min(texture2D(t,uv2).rgb*ex,vec3(5.)):vec3(0.); float r=length((uv2-sun)*vec2(asp,1.)); gl_FragColor=vec4(c*smoothstep(.75,.0,r),1.); }`, { ...u0, t: { value: null }, sun: { value: new THREE.Vector2() }, ex: { value: 1 }, asp: { value: 1 } }, D);
    this.mRay = mk('uniform sampler2D t; uniform vec2 sun; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); } void main(){ vec2 d=(sun-uv2)*.92/20.; vec2 p=uv2+d*ign(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.,a=0.; for(int i=0;i<20;i++){ s+=texture2D(t,p).rgb*w; a+=w; w*=.94; p+=d; } gl_FragColor=vec4(s/a,1.); }', { t: { value: null }, sun: { value: new THREE.Vector2() } });
    // ---- last step: sharpen, tone curve, colour mood. Two versions: one lays the shade and rays itself, one reads a picture where that is done ----
    const ou = { tB: { value: null }, tS: { value: null }, tD: { value: null }, px: u0.px, rayK: { value: 0 }, rayC: { value: new THREE.Color() }, sharp: { value: 0.3 }, bloom: { value: 0.5 }, time: { value: 0 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1 }, con: { value: 0.16 }, dofOn: { value: 0 } }; this.ou = ou;
    const out = (pre) => mk(`${pre ? 'uniform sampler2D t; vec3 hdr(vec2 u){ return texture2D(t,u).rgb; }' : `${this.LAY} vec3 hdr(vec2 u){ return texture2D(t,u).rgb*ex; }`} uniform sampler2D tB,tS,tD; ${pre ? 'uniform vec2 px;' : ''} uniform float rayK,sharp,bloom,time,sat,con,dofOn; uniform vec3 rayC,lift,gain;
      vec3 fit(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); }
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*fit(A*(c/.6)),0.,1.); }
      ${pre ? 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }' : ''}
      void main(){ vec3 c=${pre ? 'hdr(uv2)' : 'lay(uv2)'};
        #ifdef SHARP
        { vec3 h=hdr(uv2),a=hdr(uv2+vec2(px.x,0.)),b=hdr(uv2-vec2(px.x,0.)),d=hdr(uv2+vec2(0.,px.y)),e=hdr(uv2-vec2(0.,px.y)); vec3 m=(a+b+d+e)*.25, lo=min(h,min(min(a,b),min(d,e))), hi=max(h,max(max(a,b),max(d,e))); float e2=dot(abs(h-m),vec3(.333))/(dot(m,vec3(.333))+.04); vec3 q=clamp(h+(h-m)*sharp*smoothstep(.02,.09,e2),lo*.92,hi*1.06); c*=(q+.002)/(h+.002); }
        #endif
        if(dofOn>.5){ vec4 q=texture2D(tD,uv2); c=mix(c,q.rgb,smoothstep(.04,.3,q.a)); }
        c+=texture2D(tB,uv2).rgb*bloom; c+=texture2D(tS,uv2).rgb*rayC*rayK;
        c=aces(c); c=max(vec3(0.),c*gain+lift*(1.-c)); float g=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(g),c,sat)); c=min(c,vec3(1.)); c=mix(c,c*c*(3.-2.*c),con);
        vec2 q=uv2-.5; c*=1.-dot(q,q)*.34;
        c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(ign(gl_FragCoord.xy+time)-.5)/255.;
        ${pre ? '' : `#ifdef SHOWAO
        c=vec3(texture2D(tAO,uv2).r);
        #endif`}
        gl_FragColor=vec4(c,1.); }`, { ...ou, ...(pre ? { t: { value: null } } : lay) }, { ...D, ...(hi ? { SHARP: 1 } : {}), ...(new URLSearchParams(location.search).has('ao') ? { SHOWAO: 1 } : {}) });
    this.mOut = out(false); this.mOut2 = out(true); this.mood = null; this.look = null; this.focus = null; this.fk = 0; this.dist = 8; this.lamps = []; this.prev = new THREE.Matrix4(); this.pm = new THREE.Matrix4(); this.cp = new THREE.Vector3(1e9, 0, 0); this.pl = new THREE.Vector3(); this.speed = 0; this.dt = 1 / 60;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.q = new THREE.Mesh(g, this.mOut); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.v = new THREE.Vector3(); this.sz = new THREE.Vector2(); this.t = 0;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); this.black.needsUpdate = true;
  }
  setSize() {
    const s = this.r.getDrawingBufferSize(this.sz), w = s.x, h = s.y, at = (l, k) => l.forEach((t) => t.setSize(Math.max(2, Math.ceil(w / k)), Math.max(2, Math.ceil(h / k)))); this.main.setSize(w, h); at(this.ao, this.hi ? 1.5 : 2); at(this.air, this.hi ? 2 : 3); at([this.ssr], this.hi ? 1.5 : 2); at([this.dof], 2); at(this.sh, 4);
    at(this.comp, this.full ? 1 : 1e5); this.bl.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))));
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  // Colour mood for the height of the sun and the clouds, mixed with the look chosen in the menu. Eases across about two seconds.
  grade(alt, ovc, dt) {
    const f = (k) => { const a = MOOD[k]; return [...a.lift, ...a.gain, a.sat, a.con]; }, mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)); let m = mix(f('night'), f('blue'), smooth(-9, -3, alt)); m = mix(m, f('gold'), smooth(-3, 3, alt)); m = mix(m, f('day'), smooth(9, 26, alt)); m = mix(m, f('grey'), ovc * smooth(-3, 3, alt));
    const L = LOOK[FX.look] || LOOK.natural; m = [m[0] + L.lift[0], m[1] + L.lift[1], m[2] + L.lift[2], m[3] * L.gain[0], m[4] * L.gain[1], m[5] * L.gain[2], m[6] * L.sat, m[7] + L.con]; this.mood = this.mood ? mix(this.mood, m, 1 - Math.exp(-dt * 2.2)) : m; const q = this.mood, o = this.ou; o.lift.value.set(q[0], q[1], q[2]); o.gain.value.set(q[3], q[4], q[5]); o.sat.value = q[6]; o.con.value = q[7];
  }
  render(scene, camera, sky, night, shafts) {
    const r = this.r, M = this.main, L = this.fxl, hr = this.hi; r.setRenderTarget(M); r.render(scene, camera); const ex = r.toneMappingExposure, P = camera.projectionMatrix.elements, ac = r.shadowMap.autoUpdate, sun = sky.sun, alt = sky.sunInfo.alt; r.shadowMap.autoUpdate = false; this.info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const u = this.u0; u.pj.value.set(1 / P[0], 1 / P[5], P[8], P[9]); u.px.value.set(1 / M.width, 1 / M.height); u.zz.value.set(P[10], P[14]); u.camW.value.copy(camera.matrixWorld); u.camP.value.setFromMatrixPosition(camera.matrixWorld); const cp = u.camP.value;
    const blur = (p, n = 1) => { const B = this.mBlur.uniforms; for (let i = 0; i < n; i++) { B.t.value = p[0].texture; B.dir.value.set((1 + i) / p[0].width, 0); this.pass(this.mBlur, p[1]); B.t.value = p[1].texture; B.dir.value.set(0, (1 + i) / p[0].height); this.pass(this.mBlur, p[0]); } };
    this.pass(this.mAO, this.ao[0]); blur(this.ao, hr ? 2 : 1);
    // light in the air
    const A = this.mAir.uniforms, sm = sun.shadow.map?.depthTexture, low = smooth(34, 4, alt), hz = sky.cur ? clamp(sky.cur.pm / 90, 0.5, 2.2) * (1 + 0.8 * sky.cur.fog) : 1, K = FX.rays && L > 0 && sm && alt > -0.6 && sun.intensity > 0.05 ? sun.intensity * ex * (0.0002 + 0.00085 * low) * hz : 0, near = FX.rays && L > 0 && night > 0.05 ? this.lamps.length : 0, airOn = K > 0 || near > 0;
    if (airOn) { A.sm.value = sm || null; A.smM.value.copy(sun.shadow.matrix); A.sunD.value.copy(sky.lightD); A.sunOn.value = K > 0 ? 1 : 0; const n = Math.min(near, A.lamp.value.length); for (let i = 0; i < n; i++) A.lamp.value[i].set(...this.lamps[i]); A.nl.value = n; this.pass(this.mAir, this.air[0]); blur(this.air, hr ? 2 : 1); }
    // wet ground
    const wetOn = L > 0 && U.wet.value > 0.02 && this.nz; if (wetOn) { const S = this.mSSR.uniforms; S.t.value = M.texture; S.nz.value = this.nz; S.gy.value = this.pl.y; this.pass(this.mSSR, this.ssr); const q = this.mSoft.uniforms; q.t.value = this.ssr.texture; q.px.value.set(1 / this.ssr.width, 1 / this.ssr.height); this.pass(this.mSoft, this.bl[0][1]); }
    const y = this.lay; y.t.value = M.texture; y.tAO.value = this.ao[0].texture; y.tAir.value = airOn ? this.air[0].texture : this.black; y.airOn.value = airOn ? 1 : 0; y.ax.value.set(1 / this.air[0].width, 1 / this.air[0].height); y.tR.value = wetOn ? this.bl[0][1].texture : this.black; y.ssrOn.value = wetOn ? 1 : 0; y.ex.value = ex; y.airC.value.copy(sun.color).multiplyScalar(K); y.lampC.value.setRGB(1, 0.66, 0.34).multiplyScalar(0.055 * night * ex * hz);
    // background blur and motion blur need the finished light first
    const F = FX.dof && L > 0 ? this.focus : null; if (F) this.dist += (F.d - this.dist) * (this.fk < 0.06 ? 1 : 1 - Math.exp(-this.dt * 9)); this.fk += ((F ? F.k : 0) - this.fk) * (1 - Math.exp(-this.dt * (F ? 5 : 10))); if (!F && this.fk < 0.02) this.fk = 0; const dofOn = this.fk > 0.03;
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); const jump = cp.distanceTo(this.cp) > 2.2, mb = FX.mblur && L > 0 && !jump && this.speed > 4.2 && !dofOn ? 0.55 * smooth(4.2, 10, this.speed) * clamp(1 / 60 / Math.max(this.dt, 1e-3), 0.25, 1.4) : 0, full = dofOn || mb > 0; this.cp.copy(cp); if (full !== !!this.full) { this.full = full; const w = M.width, h = M.height; this.comp.forEach((t, i) => t.setSize(full && !(i && !mb) ? w : 2, full && !(i && !mb) ? h : 2)); } else if (mb && this.comp[1].width < 4) this.comp[1].setSize(M.width, M.height);
    let src = M, fin = this.mOut; if (full) { this.pass(this.mLay, this.comp[0]); src = this.comp[0]; fin = this.mOut2; if (mb) { const m = this.mMB.uniforms; m.t.value = src.texture; m.prev.value.copy(this.prev); m.pl.value.copy(this.pl); m.amt.value = mb; this.pass(this.mMB, this.comp[1]); src = this.comp[1]; } fin.uniforms.t.value = src.texture; if (dofOn) { const c = this.cu; c.foc.value = this.dist; c.wid.value = F ? F.w : c.wid.value; c.far.value = 2.4 * this.fk; this.mDof.uniforms.t.value = src.texture; this.pass(this.mDof, this.dof); } } this.prev.copy(this.pm);
    const Dn = this.mDown.uniforms; let s0 = src; this.bl.forEach(([a], i) => { Dn.t.value = s0.texture; Dn.px.value.set(1 / s0.width, 1 / s0.height); Dn.first.value = i ? 0 : 1; Dn.ex.value = full ? 1 : ex; this.pass(this.mDown, a); s0 = a; }); let up = this.bl[4][0]; const Q = this.mUp.uniforms; for (let i = 3; i >= 1; i--) { Q.t.value = up.texture; Q.b.value = this.bl[i][0].texture; Q.px.value.set(1 / up.width, 1 / up.height); Q.k.value = 0.9; this.pass(this.mUp, this.bl[i][1]); up = this.bl[i][1]; } Q.t.value = up.texture; Q.b.value = this.bl[0][0].texture; Q.px.value.set(1 / up.width, 1 / up.height); this.pass(this.mUp, this.glow()); up = this.gl_;
    // wide rays from the sun itself: only while it is in or near the picture
    const sd = sky.mat.uniforms.sunT.value, v = this.v.copy(sd).multiplyScalar(900).add(camera.position).project(camera), fwd = camera.getWorldDirection(new THREE.Vector3()).dot(sd); let ray = 0; if (shafts && FX.rays && fwd > 0.25 && alt > -1) ray = smooth(0.25, 0.7, fwd) * smooth(1.9, 1.0, Math.max(Math.abs(v.x), Math.abs(v.y))) * (0.04 + 0.17 * smooth(26, 3, alt)) * smooth(0.05, 0.6, sun.intensity);
    if (ray > 0.01) { const sx = v.x * 0.5 + 0.5, sy = v.y * 0.5 + 0.5; this.mMask.uniforms.t.value = M.texture; this.mMask.uniforms.sun.value.set(sx, sy); this.mMask.uniforms.ex.value = ex; this.mMask.uniforms.asp.value = M.width / M.height; this.pass(this.mMask, this.sh[0]); this.mRay.uniforms.sun.value.set(sx, sy); this.mRay.uniforms.t.value = this.sh[0].texture; this.pass(this.mRay, this.sh[1]); }
    this.grade(alt, sky.cur ? smooth(0.6, 1, sky.cur.cloud) : 0, this.dt); const O = this.ou; O.tB.value = up.texture; O.tS.value = this.sh[1].texture; O.tD.value = dofOn ? this.dof.texture : this.black; O.dofOn.value = dofOn ? 1 : 0; O.rayK.value = ray; O.rayC.value.copy(sun.color); O.bloom.value = 0.2 + 0.3 * night; O.time.value = this.t = (this.t + 7.3) % 61; this.pass(fin, null); r.shadowMap.autoUpdate = ac;
  }
  glow() { const a = this.bl[0][0]; if (!this.gl_) this.gl_ = a.clone(); if (this.gl_.width !== a.width || this.gl_.height !== a.height) this.gl_.setSize(a.width, a.height); return this.gl_; } // bl[0][1] holds the wet-road reflections
}
