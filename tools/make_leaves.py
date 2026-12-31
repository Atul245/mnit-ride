"""Paints the leaf sheet (leaves.webp) and the matching surface-direction sheet (leaves_n.webp). Original drawing code.
4 x 2 cells: neem, ashoka, khejri, broad leaf, palm frond, gulmohar, bougainvillea, grass. Sprays start at the bottom centre of a cell."""
import numpy as np, os
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'public/tex')
C=512; S=2; Z=C*S; r=np.random.default_rng(5); full=np.zeros((2*Z,4*Z,4),np.float32); fn=np.zeros((2*Z,4*Z,3),np.float32); fn[...,2]=1
class Cell:
    def __init__(s): s.a=Image.new('RGBA',(Z,Z),(0,0,0,0)); s.n=Image.new('RGB',(Z,Z),(128,128,255)); s.d=ImageDraw.Draw(s.a); s.m=ImageDraw.Draw(s.n)
    def put(s,i):
        x,y=(i%4)*Z,(i//4)*Z; a=np.asarray(s.a).astype(np.float32); e=6*S; a[:e]=0; a[:,:e]=0; a[:,-e:]=0; full[y:y+Z,x:x+Z]=a; fn[y:y+Z,x:x+Z]=np.asarray(s.n).astype(np.float32)/127.5-1
def enc(nx,ny): l=(nx*nx+ny*ny+1)**.5; return tuple(int(v) for v in ((nx/l+1)*127.5,(ny/l+1)*127.5,(1/l+1)*127.5))
def leaf(c,x,y,a,L,w,col,bend=0.,sh=1.,rib=1.18,shape=.75,n=9,tilt=.42):   # one leaf: two halves folded along the rib, each facing its own way
    A=[];B=[];M=[]; px,py=x,y; b=a
    for i in range(n+1):
        t=i/n; ww=w*np.sin(np.pi*t**shape) if t<1 else 0; A.append((px-np.sin(b)*ww,py+np.cos(b)*ww)); B.append((px+np.sin(b)*ww,py-np.cos(b)*ww)); M.append((px,py)); b+=bend/n; px+=np.cos(b)*L/n; py+=np.sin(b)*L/n
    k=r.uniform(.8,1.16)*sh; col=np.array(col,float)*k; tx,ty=r.normal(0,tilt,2); sx,sy=-np.sin(a),np.cos(a)
    for P,s,q in((A,1,1.07),(B,-1,.88)):
        c.d.polygon(P+M[::-1],fill=tuple(int(min(255,v)) for v in col*q)+(255,)); c.m.polygon(P+M[::-1],fill=enc(tx+sx*s*.45,-(ty+sy*s*.45)))
    c.d.line(M[:-1],fill=tuple(int(min(255,v*rib)) for v in col)+(255,),width=max(1,int(S*w/(7*S))+S//2))
def stem(c,x,y,a,L,w0,w1,col,wob=.07,bend=0.,k=10):
    P=[(x,y,a)]
    for i in range(k): a+=r.normal(0,wob)+bend/k; x+=np.cos(a)*L/k; y+=np.sin(a)*L/k; P.append((x,y,a))
    for i in range(k): q=int(max(1,(w0+(w1-w0)*i/k)*S)); c.d.line([P[i][:2],P[i+1][:2]],fill=tuple(col)+(255,),width=q); c.m.line([P[i][:2],P[i+1][:2]],fill=(128,128,255),width=q)
    return P
UP=-np.pi/2; BR=(92,74,54); pick=lambda g:g[r.integers(len(g))]
def pinnate(c,x,y,a,L,pairs,ll,lw,g,sh,col=(112,118,62),ang=1.0,bend=0.,falc=.35): # a feather-shaped compound leaf
    P=stem(c,x,y,a,L,2.2,1.,[int(v*sh) for v in col],.03,bend,pairs+1)
    for i,(px,py,b) in enumerate(P[1:]):
        t=(i+1)/(pairs+1); s=ll*(1.05-.55*abs(t-.42))*r.uniform(.86,1.1)
        for sg in(-1,1): leaf(c,px,py,b+sg*(ang-.35*t)+r.normal(0,.12),s,lw,pick(g),-sg*falc+r.normal(0,.12),sh)
    leaf(c,*P[-1][:2],P[-1][2],ll*.8,lw,pick(g),0,sh)
def spray(i,fn_,n,g,spread,lenr,main=.62):
    c=Cell(); 
    P=stem(c,Z/2,Z*.995,UP,Z*main,5,2,BR,.05)
    order=list(range(n)); r.shuffle(order)
    for q,j in enumerate(order):
        t=(j+.6)/n; px,py,b=P[min(len(P)-1,1+int(t*(len(P)-1)))]; sg=1 if j%2 else -1; a=UP+sg*spread*(1.12-.75*t)*r.uniform(.75,1.15); fn_(c,px,py,a,Z*r.uniform(*lenr)*(1.08-.38*t),g,.62+.42*(q/n),-sg)
    fn_(c,*P[-1][:2],P[-1][2],Z*lenr[0]*.95,g,1.02,1); c.put(i)
NE=[(96,128,50),(112,142,58),(82,114,44),(126,150,70),(140,158,84)]
spray(0,lambda c,x,y,a,L,g,sh,sg:pinnate(c,x,y,a,L,9,Z*.115,Z*.0125,g,sh,bend=sg*-.45+r.normal(0,.15),falc=.5),15,NE,1.25,(.29,.385))
c=Cell()                                                                                       # ashoka: long wavy leaves on three hanging twigs
for x0,a0,L0 in((0,-.3,.6),(0,.32,.62),(0,.0,.74)):
    P=stem(c,Z/2+x0,Z*.995,UP+a0,Z*L0,4,2,BR,.03)
    for q in range(20): t=(q*7%20+.5)/20; px,py,_=P[min(10,int(t*10))]; sg=1 if q%2 else -1; leaf(c,px,py,UP+a0+sg*r.uniform(.25,.85),Z*r.uniform(.2,.29),Z*.019,pick([(58,98,38),(72,114,44),(48,84,32),(92,130,56)]),sg*-.35+r.normal(0,.2),.6+.45*q/20)
c.put(1)
AC=[(118,130,72),(134,142,84),(104,118,62),(150,152,98)]
def bipin(c,x,y,a,L,g,sh,sg):
    P=stem(c,x,y,a,L,2,1,(110,104,66),.04,sg*-.3,6)
    for i,(px,py,b) in enumerate(P[1:]):
        for s in(-1,1): pinnate(c,px,py,b+s*r.uniform(.75,1.05),L*r.uniform(.28,.4),9,Z*.024,Z*.0048,g,sh,(120,122,72),1.25,falc=.1)
spray(2,bipin,13,AC,1.2,(.28,.37))
c=Cell(); g=[(76,112,44),(92,130,52),(62,96,38),(108,140,62),(126,150,72)]                   # broad leaf: ficus, jamun and the like
P=stem(c,Z/2,Z*.995,UP,Z*.6,6,2.5,BR,.06); tw=[P]
for q in range(7): px,py,_=P[2+q]; sg=1 if q%2 else -1; tw.append(stem(c,px,py,UP+sg*(1.15-.1*q),Z*r.uniform(.3,.4),3,1.5,BR,.07,-sg*.3))
L_=[(px,py,b) for T in tw for px,py,b in T[2:]]; r.shuffle(L_)
for q,(px,py,b) in enumerate(L_+L_[:26]): leaf(c,px,py,b+r.uniform(-1.25,1.25),Z*r.uniform(.105,.15),Z*r.uniform(.026,.034),pick(g),r.normal(0,.35),.6+.5*q/len(L_),1.3,.62)
c.put(3)
c=Cell(); P=stem(c,Z/2,Z*.995,UP,Z*.955,7,2,(132,136,72),.0,0,40)                              # palm frond with gaps between the blades
for q in range(1,40):
    px,py,b=P[q]; t=q/40
    for sg in(-1,1): leaf(c,px,py,UP+sg*(1.12-.62*t)+r.normal(0,.05),Z*(.44*np.sin(np.pi*min(1,.2+.8*t))+.05),Z*.0085,pick([(88,120,50),(104,138,60),(76,106,44),(122,148,74)]),sg*.35+r.normal(0,.1),r.uniform(.78,1.05),1.25,.6)
c.put(4)
def flowers(i,fc,n,base,R_):
    c=Cell()
    if base=='gul': 
        P=stem(c,Z/2,Z*.995,UP,Z*.55,5,2,BR,.05)
        for q in range(12): px,py,b=P[2+q%8]; sg=1 if q%2 else -1; bipin(c,px,py,UP+sg*r.uniform(.5,1.35),Z*r.uniform(.3,.4),[(92,124,54),(108,138,62),(78,110,46)],.6+.4*q/12,sg)
    else:
        for q in range(9): a=UP+np.linspace(-1.2,1.2,9)[q]; T=stem(c,Z/2,Z*.99,a,Z*r.uniform(.6,.82)*(1-.34*abs(a-UP)),3,1,BR,.06,r.normal(0,.3)); [leaf(c,px,py,b+r.uniform(-1.3,1.3),Z*r.uniform(.06,.09),Z*.02,pick([(78,112,48),(96,130,58),(66,98,40)]),r.normal(0,.3),r.uniform(.65,1.05),1.2,.6) for px,py,b in T[2:] for _ in range(3)]
    for k in range(n):
        a=UP+np.clip(r.normal(0,.5),-1,1); q=Z*R_*np.sqrt(r.uniform(.16,1))*(1-.2*abs(a-UP)); x,y=Z/2+np.cos(a)*q,Z*.97+np.sin(a)*q*1.02
        for m in range(r.integers(4,8)): x2,y2=x+r.normal(0,Z*.018),y+r.normal(0,Z*.018); o=r.uniform(0,6.28); [leaf(c,x2,y2,o+w*2.09,Z*.021,Z*.0095,pick(fc),0,r.uniform(.72,1.12),1.1,.7,5) for w in range(3)]
    c.put(i)
flowers(5,[(196,62,40),(214,84,48),(178,46,34),(226,112,62)],36,'gul',.86)
flowers(6,[(188,58,124),(206,90,150),(166,44,106),(220,122,170)],60,'bou',.84)
c=Cell()                                                                                     # grass tuft
for k in range(150):
    x=Z*(.5+np.clip(r.normal(0,.15),-.4,.4)); a=UP+(x-Z/2)/Z*1.7+r.normal(0,.17); leaf(c,x,Z*.998,a,Z*r.uniform(.35,.92),Z*r.uniform(.0045,.0075),pick([(108,128,58),(92,116,48),(140,146,80),(124,134,66),(162,156,102),(82,106,42)]),(x-Z/2)/Z*1.4+r.normal(0,.25),.55+.5*k/150,1.12,.45)
c.put(7)
# colour bled outwards under the transparent parts, so edges never show a pale rim
al=full[...,3:]/255; num=full[...,:3]*al; bl=num*1; w=al.copy()
for s in(2,6,16,40): bl+=np.stack([gaussian_filter(num[...,i],s) for i in range(3)],-1)*.03; w+=gaussian_filter(al[...,0],s)[...,None]*.03
col=bl/np.maximum(w,1e-5); a=np.concatenate([np.where(al>.99,full[...,:3],col),full[...,3:]],-1); im=Image.fromarray(np.clip(a,0,255).astype(np.uint8),'RGBA').resize((4*C,2*C),Image.LANCZOS)
im.save(f'{OUT}/leaves.webp',quality=84,method=6,exact=True); im.resize((1024,512),Image.LANCZOS).save(f'{OUT}/leaves_s.webp',quality=82,method=6,exact=True)
nn=fn/np.linalg.norm(fn,axis=-1,keepdims=True); Image.fromarray(((nn+1)*127.5).astype(np.uint8)).resize((2*C,C),Image.LANCZOS).save(f'{OUT}/leaves_n.webp',quality=80,method=6)
if __name__=='__main__': print({f:os.path.getsize(f'{OUT}/{f}')//1024 for f in('leaves.webp','leaves_s.webp','leaves_n.webp')},'cover',[round(float((full[(i//4)*Z:(i//4+1)*Z,(i%4)*Z:(i%4+1)*Z,3]>128).mean()),2) for i in range(8)])
