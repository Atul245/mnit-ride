"""Paints every texture used by the game. All original, generated from noise and drawing code."""
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'public/tex'); os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(11)
def noise(n,beta=1.6,lo=1,hi=1e9,seed=None):
    r=np.random.default_rng(seed) if seed is not None else rng
    f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1
    a=np.where((k>=lo)&(k<=hi),k**-beta,0); s=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*a).real
    s-=s.mean(); return s/(s.std()+1e-9)
def save(a,name,q=82):
    a=np.clip(a,0,1); im=Image.fromarray((a*255+.5).astype(np.uint8)); im.save(f'{OUT}/{name}.webp',quality=q,method=6)
def normal(h,strength,name,size=None,q=84):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength
    z=np.ones_like(h); l=np.sqrt(dx*dx+dy*dy+1); n=np.stack([-dx/l,dy/l,z/l],-1)*.5+.5
    im=Image.fromarray((np.clip(n,0,1)*255).astype(np.uint8))
    if size: im=im.resize((size,size),Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp',quality=q,method=6)
rgb=lambda *c:np.array(c)/255.
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
sm=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))

# --- asphalt ---
n=1024; fine=noise(n,.15,60); med=noise(n,1.2,3); big=noise(n,1.8,1,9)
c=np.ones((n,n,3))*rgb(86,85,84); c*=1+(.075*fine+.045*med+.05*big)[...,None]
sp=noise(n,0,150); c=mix(c,np.ones(3)*rgb(150,146,140),sm(sp,2.1,2.7)*.8); c=mix(c,np.ones(3)*rgb(38,37,37),sm(-sp,2,2.6)*.7)
cr=np.abs(noise(n,1.25,2,60,5)); crack=(1-sm(cr,.0,.022))*sm(noise(n,2,1,5,8),.7,1.4); c=mix(c,np.ones(3)*rgb(40,38,37),crack*.8)
c=mix(c,np.ones(3)*rgb(140,124,100),sm(big+.5*med,1,2.6)*.35)
save(c,'asphalt'); normal(.5*fine+.4*sp-2.2*crack,.16,'asphalt_n',512)
# --- pavers: grey zig-zag interlocking blocks, as on the campus footpaths ---
n=512; y,x=np.mgrid[0:n,0:n]; bw,bh=64,32; row=y//bh; zig=np.where((x%32)<16,x%16,16-(x%16))*.42; yy=(y+zig)%n; row=(yy//bh).astype(int); xs=(x+(row%2)*bw//2)%n; col=(xs//bw).astype(int)
r=np.random.default_rng(3).random((17,9)); v=r[row,col]; ex=np.minimum(xs%bw,bw-1-xs%bw); ey=np.minimum(yy%bh,bh-1-yy%bh); e=np.minimum(ex,ey)
c=np.ones((n,n,3))*rgb(158,155,149)*(.84+.24*v[...,None])*(1+.06*noise(n,.4,20))[...,None]; j=1-sm(e.astype(float),.4,2.8); c=mix(c,np.ones(3)*rgb(92,88,80),j)
c*= (1+.08*noise(n,1.8,1,8))[...,None]; save(c,'paver'); normal(sm(e.astype(float),0,4)*3+.12*noise(n,.4,20),.7,'paver_n',512)
# --- Spice Square floor: pale terrazzo tiles with small brown diamonds ---
n=512; y,x=np.mgrid[0:n,0:n]; t=128; fx,fy=np.minimum(x%t,t-1-x%t),np.minimum(y%t,t-1-y%t); c=np.ones((n,n,3))*rgb(222,216,206)*(1+.03*noise(n,.2,60)+.03*noise(n,1.6,1,8))[...,None]
sp=noise(n,0,120,seed=12); c=mix(c,np.ones(3)*rgb(150,140,128),sm(sp,1.6,2.4)*.5); dm=(np.abs((x+t//2)%t-t//2)+np.abs((y+t//2)%t-t//2)); c=mix(c,np.ones(3)*rgb(118,66,48),1-sm(dm.astype(float),25,28)); gr=((fx<1.5)|(fy<1.5))&(dm>27); c[gr]*=.72; save(c,'tile')
# --- rubble stone / sandstone ashlar ---
def voronoi(n,cells,seed,aspect=1.):
    r=np.random.default_rng(seed); p=r.random((cells,2)); P=np.concatenate([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); idx=np.tile(np.arange(cells),9)
    y,x=np.mgrid[0:n,0:n]/n; q=np.stack([y.ravel()*aspect,x.ravel()],-1); PP=P*[aspect,1]; d,i=cKDTree(PP).query(q,k=2); return (d[:,1]-d[:,0]).reshape(n,n),idx[i[:,0]].reshape(n,n)
def stone(name,pal,mortar,cells,seed,aspect):
    n=512; e,i=voronoi(n,cells,seed,aspect); r=np.random.default_rng(seed+1); pc=np.array(pal)[r.integers(0,len(pal),cells)]/255*(.86+.26*r.random((cells,1)))
    m=1-sm(e,.004,.017); c=pc[i]*(1+.10*noise(n,.9,6)+.05*noise(n,.2,60))[...,None]; c=mix(c,np.ones(3)*rgb(*mortar),m); c*=(1+.06*noise(n,1.8,1,6))[...,None]
    save(c,name); normal(sm(e,0,.03)*4+r.random(cells)[i]*.8+.35*noise(n,.8,8),.5,name+'_n',512)
stone('rubble',[(142,134,122),(120,113,104),(158,146,128),(108,104,100),(150,128,104)],(176,170,160),110,21,1.5)
stone('sandstone',[(206,172,142),(192,156,128),(216,184,152),(178,148,126),(208,178,150),(190,162,140)],(222,198,168),95,33,1.7)
# --- brick ---
n=512; y,x=np.mgrid[0:n,0:n]; bw,bh=64,64//3; bh=n/24; row=(y/bh).astype(int); xs=(x+(row%2)*bw//2)%n; col=xs//bw; v=np.random.default_rng(6).random((24,8))[row,col]
e=np.minimum(np.minimum(xs%bw,bw-1-xs%bw),np.minimum(y%bh,bh-1-y%bh)); j=1-sm(e,.4,2); c=np.ones((n,n,3))*rgb(146,66,50)*(.8+.38*v[...,None])*(1+.08*noise(n,.4,20))[...,None]; c=mix(c,np.ones(3)*rgb(170,152,138),j*.75)
save(c,'brick'); normal(sm(e,0,3)*2.6+.15*noise(n,.4,20),.6,'brick_n',512)
# --- plaster (tinted in the shader), roof ---
n=512; s=noise(n,1.5,1,40); f=noise(n,.3,60); c=np.ones((n,n,3))*(.93+.022*s+.018*f)[...,None]; save(c,'plaster'); normal(.4*f+.7*noise(n,1,8),.10,'plaster_n',256)
c=np.ones((n,n,3))*rgb(168,160,148)*(1+.09*noise(n,1.5,1)+.03*f)[...,None]; st=sm(noise(n,1.7,2,30),.6,1.8); c=mix(c,np.ones(3)*rgb(98,92,84),st*.55)
g=((x%128<2)|(y%128<2)); c[g]*=.8; save(c,'roof')
# --- ground: dry grass, bare sandy soil ---
def strokes(n,count,pal,ln,seed,bg,wid=(1,2),curl=.5):
    r=np.random.default_rng(seed); S=2; im=Image.fromarray((np.clip(bg,0,1)*255).astype(np.uint8)).resize((n*S,n*S)); d=ImageDraw.Draw(im); pal=np.array(pal)
    for k in range(count):
        x,y=r.random(2)*n*S; a=r.normal(-1.57,curl*1.6); L=r.uniform(*ln)*S; c=tuple(int(v) for v in np.clip(pal[r.integers(len(pal))]*r.uniform(.72,1.2),0,255)); w=int(r.integers(wid[0],wid[1]+1))*S//2 or 1
        b=a+r.normal(0,curl); pts=[(x,y),(x+np.cos(a)*L*.5,y+np.sin(a)*L*.5),(x+np.cos(a)*L*.5+np.cos(b)*L*.5,y+np.sin(a)*L*.5+np.sin(b)*L*.5)]
        for ox in(-n*S,0,n*S):
            for oy in(-n*S,0,n*S):
                if any(-9<px+ox<n*S+9 and -9<py+oy<n*S+9 for px,py in pts): d.line([(px+ox,py+oy) for px,py in pts],fill=c,width=w)
    return np.asarray(im.resize((n,n),Image.LANCZOS))/255.
n=1024
soil=np.ones((n,n,3))*rgb(176,148,112)*(1+.07*noise(n,1.5,1)+.05*noise(n,.4,40))[...,None]; pb=noise(n,.05,90,400); soil=mix(soil,np.ones(3)*rgb(126,104,80),sm(pb,1.9,2.5)*.7); soil=mix(soil,np.ones(3)*rgb(206,186,154),sm(-pb,2,2.6)*.7)
soil2=strokes(n,1500,[(150,132,86),(120,108,66),(96,82,58)],(5,14),4,soil,(1,1),1.4); save(soil2,'soil',80); normal(gaussian_filter(soil2.mean(-1),.8,mode='wrap')*9+.12*noise(n,1.2,4),.35,'soil_n',512)
bg=np.ones((n,n,3))*rgb(86,92,46)*(1+.12*noise(n,1.4,2))[...,None]
gr=strokes(n,26000,[(106,122,56),(88,108,46),(124,130,66),(146,142,82),(74,94,40),(162,150,96)],(9,26),5,bg,(1,2),.55); save(gr,'grass',78); normal(gaussian_filter(gr.mean(-1),.7,mode='wrap')*9,.4,'grass_n',512)
lf=strokes(n,2600,[(128,96,58),(150,116,70),(104,80,50),(96,98,52),(170,140,88)],(4,10),9,soil*.78,(2,5),1.6); save(lf,'litter',78)
# --- bark ---
n=512; y,x=np.mgrid[0:n,0:n]; a=noise(n,1.1,2,seed=2); b=noise(n,1.3,2,seed=4); st=np.abs(np.sin((x/n*2*np.pi*7)+gaussian_filter(a,(14,2),mode='wrap')*2.4+b*.5)); h=sm(st,.05,.75)*(.75+.25*np.sin(y/n*2*np.pi*11+3*gaussian_filter(b,6,mode='wrap')))+.10*noise(n,.7,10); c=mix(np.ones((n,n,3))*rgb(58,48,40),np.ones(3)*rgb(126,108,90),np.clip(h,0,1)); c*=(1+.1*noise(n,1.6,1,9))[...,None]; save(c,'bark'); normal(h,1.6,'bark_n',256)

# leaves.webp and leaves_n.webp are painted by make_leaves.py
import make_leaves  # noqa
print({f:os.path.getsize(f'{OUT}/{f}')//1024 for f in sorted(os.listdir(OUT))})

# ================= facades: 4 bays x 4 storeys, row 0 (bottom) is the ground floor =================
def facade(name,bw,fh,base,draw,seed,stain=.5):
    N=1024; S=2; n=N*S; r=np.random.default_rng(seed); cu=n//4
    b=base; b=np.tile(b,(int(np.ceil(n/b.shape[0])),int(np.ceil(n/b.shape[1])),1))[:n,:n] if b.shape[0]!=n else b
    C=Image.fromarray((np.clip(b,0,1)*255).astype(np.uint8)); H=Image.new('L',(n,n),128); M=Image.new('RGB',(n,n),(0,215,255)); SH=Image.new('L',(n,n),0)
    dc,dh,dm_,ds=ImageDraw.Draw(C),ImageDraw.Draw(H),ImageDraw.Draw(M),ImageDraw.Draw(SH)
    class K: pass
    def ctx(row,col):
        k=K(); k.row,k.col,k.r=row,col,r; ox=col*cu; oy=n-(row+1)*cu; sx,sy=cu/bw,cu/fh
        px=lambda x0,y0,x1,y1:(ox+x0*sx,oy+(fh-y1)*sy,ox+x1*sx-1,oy+(fh-y0)*sy-1)
        def rect(x0,y0,x1,y1,c=None,h=None,tint=None,rough=None,glow=0):
            q=px(x0,y0,x1,y1)
            if q[2]<=q[0] or q[3]<=q[1]: return
            if c is not None: dc.rectangle(q,fill=tuple(int(v) for v in c))
            if h is not None: dh.rectangle(q,fill=int(h))
            if tint is not None or rough is not None or glow: dm_.rectangle(q,fill=(int(glow*255),int((rough if rough is not None else .84)*255),int(255*(tint if tint is not None else 0))))
        def shade(x0,y0,x1,y1,a): 
            q=px(x0,y0,x1,y1); m=max(2,int(q[3]-q[1]))
            for i in range(m): ds.line([(q[0],q[1]+i),(q[2],q[1]+i)],fill=int(a*255*(1-i/m)))
        def win(x0,y0,x1,y1,fr=(210,208,202),nx=2,ny=2,bars=False,glass=(58,72,82),ft=.055,sill=True,recess=74):
            rect(x0-.05,y0-.05,x1+.05,y1+.05,fr,118,0,.5); rect(x0,y0,x1,y1,glass,recess,0,.07,1)
            q=px(x0,y0,x1,y1); g=np.array(glass); m=int(q[3]-q[1])
            for i in range(m): 
                t=i/max(1,m); dc.line([(q[0],q[1]+i),(q[2],q[1]+i)],fill=tuple(int(v) for v in np.clip(g*(1.35-.6*t),0,255)))
            if r.random()<.45:                      # curtains or paper
                cc=[(196,186,164),(150,120,104),(120,136,150),(206,200,188),(168,150,96)][r.integers(5)]; a,b_=sorted(r.uniform(x0,x1,2)); w=min(x1,a+max(.25,b_-a)); rect(a,y0+(0 if r.random()<.6 else (y1-y0)*.45),w,y1,np.array(cc)*.62,None)
                for t in np.arange(a+.05,w,.09): dc.line([px(t,y0,t,y1)[:2],(px(t,y0,t,y1)[0],px(t,y0,t,y1)[3])],fill=tuple(int(v*.5) for v in cc),width=2)
            for i in range(1,nx): t=x0+(x1-x0)*i/nx; rect(t-ft/2,y0,t+ft/2,y1,fr,112,0,.5)
            for i in range(1,ny): t=y0+(y1-y0)*i/ny; rect(x0,t-ft/2,x1,t+ft/2,fr,112,0,.5)
            if bars:
                for t in np.arange(x0+.12,x1,.13): rect(t-.009,y0,t+.009,y1,(70,68,66),124,0,.5)
                for t in np.arange(y0+.25,y1,.4): rect(x0,t-.009,x1,t+.009,(70,68,66),124,0,.5)
            shade(x0,y1-(y1-y0)*.42,x1,y1,.62)
            if sill: rect(x0-.1,y0-.13,x1+.1,y0-.04,np.array(fr)*.94,168,.4,.8); shade(x0-.06,y0-.5,x1+.06,y0-.13,.2)
        def chajja(x0,y,x1,c,t=.1,sh=.55): rect(x0,y,x1,y+t,c,205,.6,.85); shade(x0,y-sh,x1,y,.55)
        def ac(x,y): rect(x,y,x+.82,y+.55,(204,204,198),220,0,.6); q=px(x+.08,y+.06,x+.52,y+.49); dc.ellipse(q,fill=(70,72,74)); shade(x,y-.35,x+.82,y,.5)
        def door(x0,x1,h,c,g=False): rect(x0-.08,0,x1+.08,h+.08,(200,196,186),120,0,.7); rect(x0,0,x1,h,c,84,0,.55 if not g else .08,.8 if g else 0); shade(x0,h*.6,x1,h,.5)
        k.rect,k.win,k.chajja,k.ac,k.door,k.shade,k.px,k.dc=rect,win,chajja,ac,door,shade,px,dc; return k
    for row in range(4):
        for col in range(4): draw(ctx(row,col))
    c=np.asarray(C).astype(float)/255; sh=gaussian_filter(np.asarray(SH).astype(float)/255,2.5,mode='wrap'); c*=(1-.62*sh)[...,None]
    s1=np.asarray(Image.fromarray(noise(256,1.0,2,seed=seed).astype(np.float32)).resize((n,n),Image.BICUBIC)); st=gaussian_filter(np.asarray(Image.fromarray(noise(256,.2,20,seed=seed+3).astype(np.float32)).resize((n,n),Image.BICUBIC)),(90,3),mode='wrap'); st/=st.std()
    c*=(1+.030*s1-stain*.085*sm(st,.4,2.2))[...,None]
    c=np.asarray(Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).resize((N,N),Image.LANCZOS))/255.; save(c,'f_'+name,80)
    h=np.asarray(H.resize((512,512),Image.BOX)).astype(float)/32+.10*noise(512,.4,40,seed=seed); normal(gaussian_filter(h,.5,mode='wrap'),.55,'f_'+name+'_n',512,80)
    M.resize((512,512),Image.BOX).save(f'{OUT}/f_{name}_m.webp',quality=78,method=6)
def tex(name,scale=1.,n=2048,px_=512):
    im=Image.open(f'{OUT}/{name}.webp').convert('RGB').resize((px_,px_),Image.LANCZOS); a=np.asarray(im)/255.*scale; return np.tile(a,(n//px_,n//px_,1))
flat_=lambda *c:np.ones((2048,2048,3))*rgb(*c)*(1+.02*np.asarray(Image.fromarray(noise(512,.5,8,seed=77).astype(np.float32)).resize((2048,2048))))[...,None]
CR=(214,208,196)
def d_dept(k):                                   # stone panels in a pale concrete frame, long shaded windows
    k.rect(0,0,.32,3.7,(196,190,178),196,.8,.9); k.rect(3.68,0,4,3.7,(196,190,178),196,.8,.9); k.rect(0,3.2,4,3.7,(204,198,186),190,.8,.9); k.rect(0,0,4,.16,(188,182,170),180,.8,.9)
    if k.row==0 and k.col==1: k.door(1.1,2.9,2.45,(74,66,58)); k.win(1.1,2.5,2.9,3.0,ny=1,sill=False)
    else: k.win(.55,1.02,3.45,2.72,nx=4,ny=2,bars=k.row==0,fr=(120,124,122)); k.chajja(.32,2.86,3.68,(206,200,188))
    if k.r.random()<.35 and k.row: k.ac(k.r.uniform(.6,2.4),.32)
facade('dept',4,3.7,tex('rubble',1.0),d_dept,21)
def d_prabha(k):                                 # white walls, teal windows in pairs, thin terracotta fins (visitor photos, 2017 to 2023)
    W=(238,235,226); T=(196,104,78); k.rect(0,0,4,3.2,W,128,.0,.8); k.rect(0,2.98,4,3.2,(226,222,212),140,0,.8)
    lo,hi=[(.35,1.75),(.6,1.95),(.75,2.75),(.75,2.75)][k.row]
    for i,x in enumerate((.28,1.22,2.28,3.22)):
        if k.row==0 and i%2: k.rect(x-.05,lo-.05,x+.55,hi+.05,(214,210,200),120,0,.7); k.win(x+.02,lo,x+.46,hi,nx=1,ny=2,fr=(236,236,230),glass=(38,96,104),sill=False); continue
        k.win(x,lo,x+.62,hi,nx=1,ny=2,fr=(238,238,232),glass=(40,104,112),sill=True)
    for x in (.04,1.02,2.04,3.02): k.rect(x,0,x+.07,3.2,T,206,0,.8); k.rect(x+.07,0,x+.12,3.2,(206,202,192),150,0,.8)
    k.chajja(.2,hi+.14,3.8,(244,241,232),.1,.3)
facade('prabha',4,3.2,flat_(238,235,226),d_prabha,22,.3)
def d_vltc(k):                                   # deep red brick with cream bands
    k.rect(0,3.62,4,4.2,(222,206,180),190,0,.85); k.rect(0,0,4,.12,(214,198,172),170,0,.85)
    if k.row==0 and k.col==2: k.door(.7,3.3,2.7,(48,62,70),True); k.win(.7,2.85,3.3,3.4,nx=4,ny=1,sill=False,fr=(226,216,198))
    else:
        for x in(.45,2.2): k.win(x,.95,x+1.35,3.0,nx=2,ny=2,fr=(228,218,200),glass=(56,70,80)); k.chajja(x-.12,3.1,x+1.47,(220,204,178),.1,.4)
    k.rect(-.01,0,.13,4.2,(216,200,174),176,0,.85) if k.col%2==0 else None
facade('vltc',4,4.2,tex('brick',.94,px_=256)*rgb(255,238,230),d_vltc,23,.3)
def d_auro(k):
    k.rect(0,3.18,4,3.3,(146,124,104),104,.7,.9)
    for x in(.5,2.45): k.rect(x-.13,.72,x+1.13,2.55,(168,146,124),150,.8,.9); k.win(x,.85,x+1.0,2.2,nx=2,ny=1,fr=(92,82,74),bars=k.row==0,glass=(44,52,58)); k.chajja(x-.16,2.36,x+1.16,(186,164,142),.13,.4)
    if k.r.random()<.2: k.ac(1.55,.4)
    for t in range(int(k.r.integers(0,3))): x=.5+k.r.uniform(0,.8)+1.95*int(k.r.integers(2)); k.rect(x,.55,x+.24,.85,np.array([(170,60,60),(70,100,150),(210,200,190),(90,130,90)][k.r.integers(4)]),170,0,.95)
facade('aurobindo',4,3.3,flat_(190,166,142),d_auro,24,.55)
def d_peach(k):
    k.rect(0,2.98,4,3.3,(204,150,124),176,.2,.88)
    if k.row==0 and k.col==1: k.door(1.2,2.8,2.3,(66,74,80),True)
    else:
        for x in(.55,2.4): k.rect(x-.16,.62,x+1.26,2.5,(236,216,194),160,.5,.88); k.win(x,.82,x+1.1,2.2,nx=2,ny=1,fr=(226,222,214),glass=(50,64,74)); k.chajja(x-.2,2.42,x+1.3,(214,162,136),.12,.42)
facade('peach',4,3.3,flat_(230,196,170),d_peach,25,.35)
def d_brown(k):
    if k.col%2==0: k.rect(0,0,4,3.3,(212,208,202),140,.3,.85)
    k.rect(0,3.15,4,3.3,(186,176,166),170,.2,.88)
    if k.col%2==0: k.rect(.5,.15,3.5,2.75,(88,84,82),60,0,.85); k.win(.75,.9,1.95,2.5,nx=2,ny=1,fr=(150,146,140)); k.rect(2.3,.16,3.1,2.4,(112,84,66),70,0,.6); k.rect(.4,.12,3.6,.95,(196,190,182),205,.2,.85); k.shade(.5,1.5,3.5,2.75,.6)
    else:
        for x in(.6,2.35): k.win(x,.85,x+1.05,2.2,nx=2,ny=1,fr=(206,200,192),glass=(46,56,64)); k.chajja(x-.12,2.34,x+1.17,(156,120,104),.12,.4)
facade('brown',4,3.3,flat_(150,112,98),d_brown,26,.3)
def d_old(k):
    k.rect(0,2.95,4,3.3,(176,112,86),180,.0,.9); k.rect(0,0,4,.1,(170,108,84),170,0,.9)
    if k.row==0 and k.col==2: k.door(1.3,2.6,2.2,(72,60,48))
    else:
        for x in(.55,2.35): k.win(x,.85,x+1.1,2.15,nx=2,ny=1,bars=True,fr=(96,110,102),glass=(50,58,60)); k.chajja(x-.2,2.32,x+1.3,(206,196,176),.1,.45)
    if k.r.random()<.3 and k.row: k.ac(1.6,.3)
facade('oldhostel',4,3.3,flat_(216,200,168),d_old,27,.9)
def d_quart(k):
    k.rect(0,2.92,4,3.2,(226,222,212),176,.7,.88)
    if k.row==0 and k.col==0: k.door(.6,1.6,2.15,(94,66,44)); k.win(2.2,.95,3.4,2.1,nx=3,ny=1,bars=True)
    elif k.col==3: k.rect(.45,.1,3.55,2.6,(104,100,96),64,.2,.9); k.rect(.7,.12,1.55,2.2,(98,72,50),60,0,.7); k.win(1.9,.9,3.2,2.1,nx=2,ny=1,sill=False); k.rect(.35,.08,3.65,.98,(224,218,206),205,.7,.88); k.shade(.45,1.3,3.55,2.6,.6)
    else:
        for x in((.6,2.45) if k.col==1 else (1.2,)): w=1.05 if k.col==1 else 1.6; k.win(x,.92,x+w,2.1,nx=2,ny=1,bars=True,fr=(110,134,128) if k.col==1 else (150,120,86)); k.chajja(x-.2,2.26,x+w+.2,(222,218,206),.09,.45)
    if k.r.random()<.35: k.ac(k.r.uniform(.4,2.6),.25)
facade('quarters',4,3.2,flat_(228,222,208),d_quart,28,.9)
def d_town(k):
    k.rect(0,2.9,4,3.2,(214,208,196),180,.6,.88)
    if k.row==0:
        if k.col in(0,2): 
            k.rect(.3,0,3.7,2.5,[(92,112,128),(128,122,114)][k.col//2],90,0,.45)
            for t in np.arange(.08,2.5,.11): k.rect(.3,t,3.7,t+.03,(70,78,86),110,0,.5)
            k.rect(.15,2.5,3.85,2.95,[(172,62,48),(52,96,140),(204,158,58),(68,120,88)][k.r.integers(4)],170,0,.5)
        elif k.col==1: k.door(.5,1.5,2.15,(110,70,44)); k.win(2.1,.95,3.4,2.1,nx=2,ny=1,bars=True)
        else: k.rect(.3,0,3.7,2.35,(60,58,56),40,0,.9); [k.rect(x,0,x+.03,1.9,(40,60,70),120,0,.5) for x in np.arange(.4,3.7,.14)]; k.shade(.3,.6,3.7,2.35,.7)
    elif k.col in(1,3): k.rect(.35,.1,3.65,2.65,(120,112,104),60,.4,.9); k.rect(.6,.12,1.5,2.15,(112,78,52),58,0,.7); k.win(1.85,.9,3.3,2.1,nx=2,ny=1,sill=False); k.rect(.25,.05,3.75,.2,(214,208,196),210,.5,.88); [k.rect(x,.2,x+.025,1.0,(60,60,62),190,0,.5) for x in np.arange(.3,3.75,.13)]; k.rect(.25,.98,3.75,1.04,(70,70,72),205,0,.5); k.shade(.35,1.4,3.65,2.65,.6)
    else: k.win(.8,.9,2.0,2.15,nx=2,ny=1,bars=True,fr=(140,110,78)); k.win(2.6,1.3,3.3,2.15,nx=1,ny=1); k.chajja(.6,2.3,2.2,(214,208,196),.1,.4)
    if k.r.random()<.3 and k.row: k.ac(k.r.uniform(.4,2.6),.3)
facade('town',4,3.2,flat_(232,226,216),d_town,29,1.1)
def d_work(k):
    k.rect(0,0,.3,6,(214,208,196),190,.6,.9); k.rect(0,5.5,4,6,(158,64,48),180,.0,.9)
    if k.row==0 and k.col==1: k.rect(.8,0,3.6,3.8,(94,104,108),90,0,.5); [k.rect(.8,t,3.6,t+.05,(72,82,86),110,0,.5) for t in np.arange(.1,3.8,.2)]
    else: k.win(.6,3.3,3.7,4.9,nx=5,ny=2,fr=(116,120,118),glass=(70,80,84))
    k.chajja(.3,5.05,4,(200,194,182),.12,.4)
facade('workshop',4,6,flat_(232,228,218),d_work,30,1.0)
def d_stone(k):                                  # random rubble walls with cream plaster reveals: hostels H-1 to H-7
    if k.col in(0,2):
        k.rect(.75,.1,3.25,3.0,(226,204,150),84,.4,.9); k.win(1.2,.95,2.8,2.25,nx=3,ny=1,bars=True,fr=(116,120,112),glass=(46,54,58)); k.chajja(.9,2.4,3.1,(214,196,150),.12,.5); k.shade(.75,2.2,3.25,3.0,.35)
        if k.row==0 and k.col==2: k.door(1.35,2.65,2.2,(84,66,50))
    else: k.win(1.5,1.1,2.5,2.2,nx=2,ny=1,bars=True,fr=(120,122,116),glass=(46,54,58)); k.rect(1.3,2.28,2.7,2.44,(206,192,158),190,.3,.9)
    k.rect(0,3.16,4,3.3,(196,182,152),176,.2,.9)
    if k.r.random()<.25 and k.row: k.ac(k.r.uniform(.6,2.5),.3)
facade('stone',4,3.3,tex('rubble',1.04,px_=256)*rgb(244,230,220),d_stone,31,.5)
def d_varun(k):                                  # grey stone cladding, cream recesses, maroon line under a cream parapet: H-8
    for x in np.arange(0,4,1.0): k.rect(x,0,x+.03,3.4,(118,120,120),100,0,.9)
    for y in np.arange(0,3.4,.85): k.rect(0,y,4,y+.03,(118,120,120),100,0,.9)
    if k.col%2==0:
        k.rect(.9,0,3.1,3.4,(232,206,142),70,.0,.9); k.win(1.15,.95,2.0,2.4,nx=2,ny=1,fr=(70,68,66),bars=True); k.win(2.1,.95,2.85,2.4,nx=1,ny=1,fr=(70,68,66),bars=True); k.shade(.9,2.4,3.1,3.4,.5); k.rect(.82,0,.9,3.4,(150,152,152),190,0,.9); k.rect(3.1,0,3.18,3.4,(150,152,152),190,0,.9)
    if k.row==0 and k.col==1: k.door(1.2,2.8,2.4,(70,60,54))
facade('varun',4,3.4,flat_(166,168,168),d_varun,32,.55)
def d_aravali(k):                                # cream frame, paired windows, blue glass strip
    k.rect(0,0,.22,3.4,(238,230,214),205,.2,.85); k.rect(3.78,0,4,3.4,(238,230,214),205,.2,.85); k.rect(0,3.12,4,3.4,(236,226,206),188,.2,.85)
    if k.row==0 and k.col==1: k.win(.6,.1,3.4,2.8,nx=4,ny=2,fr=(222,220,214),glass=(56,96,140),sill=False)
    else:
        for x in(.55,2.25): k.rect(x-.1,.7,x+1.3,2.6,(206,190,162),96,.2,.85); k.win(x,.85,x+1.2,2.35,nx=2,ny=1,fr=(196,194,188),glass=(50,66,82)); k.chajja(x-.16,2.5,x+1.36,(236,228,212),.12,.42)
    if k.r.random()<.12: k.ac(1.55,.2)
facade('aravali',4,3.4,flat_(226,212,184),d_aravali,33,.35)
def d_chandra(k):                                # cream bands, brown pillars, corridors either screened with lattice or open: H-16
    cream=(222,204,170); br=(146,108,80); dk=(58,50,44)
    if k.row==0:
        k.rect(0,3.05,4,3.4,(232,216,184),170,.2,.85); k.win(1.1,.95,2.9,2.35,nx=3,ny=1,fr=(232,230,224),glass=(54,60,66),bars=True); k.chajja(.9,2.5,3.1,(150,112,84),.14,.5); return
    k.rect(0,0,4,1.02,cream,170,.2,.85); k.rect(0,2.92,4,3.4,cream,170,.2,.85)
    if (k.col+k.row)%2:                          # clay-brown lattice
        k.rect(.24,1.02,3.76,2.92,(120,88,66),96,0,.85); 
        for i in range(1,5): t=.24+3.52*i/5; k.rect(t-.045,1.02,t+.045,2.92,br,150,0,.8)
        for t in np.arange(.32,3.76,.13): k.rect(t-.016,1.08,t+.016,2.86,(164,126,98),124,0,.8)
        for t in np.arange(1.1,2.9,.13): k.rect(.24,t-.016,3.76,t+.016,(164,126,98),124,0,.8)
        k.shade(.24,2.3,3.76,2.92,.5)
    else:                                        # open corridor with a rail
        k.rect(.24,1.02,3.76,2.92,dk,60,0,.9,.35); k.rect(.24,2.55,3.76,2.92,(150,140,122),66,0,.9,.35)
        for x in(.7,2.3): k.rect(x,1.02,x+.8,2.5,(108,74,54),66,0,.7)
        for y in(1.18,1.34,1.5): k.rect(.24,y-.02,3.76,y+.02,(196,196,192),150,0,.4)
        for x in np.arange(.6,3.7,.62): k.rect(x-.02,1.02,x+.02,1.5,(196,196,192),150,0,.4)
        k.shade(.24,1.9,3.76,2.92,.75)
    k.rect(0,0,.24,3.4,br,215,0,.85); k.rect(3.76,0,4,3.4,br,215,0,.85); k.rect(0,.98,4,1.05,(236,222,194),200,.2,.8)
facade('chandra',4,3.4,flat_(224,206,172),d_chandra,41,.3)
def d_tower(k):                                  # tall residential blocks: beige with maroon bays and balconies
    if k.col%2==1: k.rect(0,0,4,3.2,(158,92,76),128,.0,.9)
    k.rect(0,3.02,4,3.2,(214,202,182),176,.3,.88)
    if k.col%2==0: k.rect(.5,.1,3.5,2.65,(112,104,96),60,.2,.9); k.rect(.7,.12,1.5,2.15,(104,76,54),58,0,.7); k.win(1.9,.9,3.2,2.1,nx=2,ny=1,sill=False); k.rect(.4,.05,3.6,.95,(226,214,196),208,.3,.88); k.shade(.5,1.4,3.5,2.65,.6)
    else: k.win(.7,.9,1.7,2.1,nx=2,ny=1); k.win(2.4,.9,3.4,2.1,nx=2,ny=1); k.chajja(.5,2.28,3.6,(214,202,182),.1,.4)
    if k.r.random()<.3 and k.row: k.ac(k.r.uniform(.5,2.6),.2)
facade('tower',4,3.2,flat_(222,206,178),d_tower,34,.55)
# ================= departments, from Street View (2014) and later visitor photos =================
def d_block(k):                                  # buff stone spandrels, long window strips, white bands and sun hoods: CSE, Chemical, Physics, Electrical, Civil
    wh=(234,229,217); k.rect(0,2.62,4,3.7,wh,170,0,.85); k.rect(0,.78,4,.93,wh,196,0,.85)
    if k.row==0 and k.col==1: k.rect(0,0,4,.14,(150,136,116),150,0,.9); k.rect(.5,0,3.5,2.5,(58,54,50),52,0,.85); k.win(.7,.05,3.3,2.35,nx=4,ny=2,fr=(196,190,178),sill=False,glass=(44,52,58)); 
    else:
        k.win(.06,1.0,3.94,2.3,nx=5,ny=2,fr=(222,218,208),bars=k.row==0,glass=(60,74,84),sill=False)
        if k.r.random()<.75 and k.row: k.ac(k.r.uniform(.3,2.8),.12)
    k.chajja(0,2.38,4,(240,236,226),.24,.7); k.rect(0,0,4,.12,(168,150,126),150,.2,.9) if k.row==0 else None
facade('block',4,3.7,tex('sandstone',.95)*rgb(250,247,240),d_block,51,.7)
def d_ece(k):                                    # white walls, upright fins, a ledge of air conditioners under each strip
    k.rect(0,0,.42,3.7,(248,246,241),216,0,.85); k.rect(.42,0,.5,3.7,(196,194,188),110,0,.85); k.rect(0,3.5,4,3.7,(222,220,213),176,0,.85)
    if k.row==0 and k.col==2: k.rect(.8,0,3.6,2.7,(64,66,68),52,0,.85); k.win(1,.05,3.4,2.5,nx=3,ny=2,fr=(214,212,206),sill=False)
    else:
        k.win(.72,1.25,3.86,2.45,nx=5,ny=2,fr=(216,214,208),glass=(58,72,84),sill=False); k.chajja(.55,2.6,4,(246,244,239),.12,.45); k.rect(.55,.62,4,.74,(206,204,198),214,0,.85); k.shade(.55,.2,4,.62,.45)
        for x in (.9,2.05,3.05):
            if k.r.random()<.62: k.ac(x,.74)
    if k.row==0: k.rect(0,0,4,.3,(168,166,160),150,0,.9)
facade('ece',4,3.7,flat_(236,234,228),d_ece,52,.9)
def d_dms(k):                                    # white with board-marked grey concrete bands and dark hooks: the old administration block
    g=(172,170,163); k.rect(0,2.75,4,3.7,g,176,0,.92)
    for x in np.arange(0,4,.16): k.rect(x,2.75,x+.02,3.7,(150,148,142),160,0,.92)
    k.rect(0,2.68,4,2.78,(236,234,228),204,0,.85); k.win(.06,1.35,3.94,2.3,nx=6,ny=1,fr=(206,204,198),glass=(54,64,70),sill=False); k.rect(0,.95,4,1.3,g,150,0,.92); k.shade(0,1.7,4,2.68,.5)
    for x in np.arange(.5,4,1.0): k.rect(x,2.2,x+.07,2.72,(40,40,42),222,0,.7); k.rect(x-.05,2.1,x+.12,2.24,(40,40,42),222,0,.7)
    if k.r.random()<.7: k.ac(k.r.uniform(.4,2.8),1.42)
    if k.row==0: k.rect(0,0,4,.25,(150,148,142),150,0,.9)
facade('dms',4,3.7,flat_(238,236,230),d_dms,53,.6)
def d_wing(k):                                   # low stone wings: rubble panels with a ribbed concrete hood over every other window
    c=(204,196,178); k.rect(0,3.86,4,4.2,(212,205,190),188,.4,.9)
    if k.col%2==0:
        k.rect(.7,0,3.3,1.9,(70,64,58),60,0,.9); k.win(.95,.45,3.05,1.85,nx=4,ny=1,fr=(150,146,136),bars=True,glass=(50,58,62),sill=False); k.rect(.8,1.9,3.2,3.86,c,212,.3,.92)
        for x in np.arange(.8,3.2,.17): k.rect(x,1.9,x+.025,3.86,(172,163,146),190,.2,.92)
        k.shade(.7,1.2,3.3,1.9,.7)
    elif k.row==0 and k.col==1: k.rect(1.0,0,3.0,2.5,(84,112,140),84,0,.6); [k.rect(1.0,t,3.0,t+.03,(66,92,118),104,0,.6) for t in np.arange(.1,2.5,.2)]; k.rect(.9,2.5,3.1,2.7,c,190,.3,.9)
    else: k.rect(3.6,0,3.68,3.86,(120,104,88),96,0,.95)
facade('wing',4,4.2,tex('sandstone',.66)*rgb(248,244,240),d_wing,54,.6)
def d_lib(k):                                    # big stone panels, tall dark recesses, a deep ribbed concrete fascia: library and lecture halls
    k.rect(2.95,0,3.95,4.2,(52,48,44),44,0,.9); k.win(3.05,.1,3.85,3.0,nx=1,ny=3,fr=(96,92,86),glass=(46,54,60),sill=False); k.shade(2.95,1.6,3.95,4.2,.6)
    if k.row!=0 or False:
        k.rect(0,2.9,4,4.2,(196,188,170),196,.4,.92)
        for x in np.arange(0,4,.4): k.rect(x,2.9,x+.03,4.2,(160,152,136),168,.2,.92)
        k.shade(0,2.3,4,2.9,.5)
    else: k.rect(0,4.0,4,4.2,(190,182,164),180,.3,.92)
facade('lib',4,4.2,tex('sandstone',.74)*rgb(250,244,238),d_lib,55,.5)
def d_coe(k):                                    # pale grey stone tiles with small deep windows: Centre of Excellence and the soft materials lab
    for x in np.arange(0,4,1.0): k.rect(x,0,x+.03,4.2,(136,138,134),104,0,.9)
    for y in np.arange(0,4.2,.6): k.rect(0,y,4,y+.03,(136,138,134),104,0,.9)
    k.rect(0,3.9,4,4.2,(206,204,196),186,.3,.88)
    if k.row==0 and k.col==2: k.door(1.2,2.8,2.5,(52,60,58),True)
    elif k.col!=3: 
        for x in (.8,2.4): k.rect(x-.08,1.12,x+.88,2.38,(110,112,108),60,0,.9); k.win(x,1.2,x+.8,2.3,nx=1,ny=2,fr=(86,104,92),glass=(52,72,64),sill=False)
facade('coe',4,4.2,flat_(182,184,180),d_coe,56,.55)
def d_works(k):                                  # rubble walls between concrete posts, tall steel windows, corrugated sheet above: workshops, Mechanical, stores
    k.rect(0,0,.28,6,(186,176,158),196,.5,.92); k.rect(0,4.35,4,6,(196,188,170),150,.5,.75)
    for x in np.arange(0,4,.14): k.rect(x,4.35,x+.05,6,(158,150,132),110,.4,.75)
    k.rect(0,4.2,4,4.4,(110,76,60),176,.2,.8); k.rect(0,5.85,4,6,(150,142,126),190,.4,.8)
    if k.row==0 and k.col==1: k.rect(.7,0,3.5,3.7,(74,108,146),86,0,.5); [k.rect(.7,t,3.5,t+.04,(56,86,120),108,0,.5) for t in np.arange(.1,3.7,.18)]; k.rect(.6,3.7,3.6,3.9,(196,188,172),196,.4,.9)
    elif k.col!=3:
        for x in (.9,2.3): k.win(x,1.3,x+.95,3.5,nx=2,ny=4,fr=(120,136,140),glass=(74,88,94))
facade('works',4,6,tex('sandstone',.76)*rgb(250,244,236),d_works,57,.6)
# --- cast concrete slabs with wide dark joints: the forecourt of Spice Square ---
n=512; y,x=np.mgrid[0:n,0:n]; t=128; fx,fy=np.minimum(x%t,t-1-x%t),np.minimum(y%t,t-1-y%t); v=np.random.default_rng(8).random((4,4))[y//t,x//t]; c=np.ones((n,n,3))*rgb(198,186,168)*(.92+.14*v[...,None])*(1+.05*noise(n,1.2,2,seed=61)+.03*noise(n,.3,60,seed=62))[...,None]; j=1-sm(np.minimum(fx,fy).astype(float),2.2,5); c=mix(c,np.ones(3)*rgb(92,86,74),j*.85); save(c,'slab')
import glob; print('total KB',sum(os.path.getsize(f) for f in glob.glob(OUT+'/*'))//1024)
