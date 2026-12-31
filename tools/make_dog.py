"""Models one Indian street dog from scratch (no outside assets): smooth-blended muscle shapes -> surface mesh -> two levels of detail with bone weights.
Writes public/data/dog.json. Needs numpy, scikit-image, and bpy for thinning the mesh: python make_dog.py.  App space: x right, y up, the dog looks along -z. Metres."""
import numpy as np, json, base64, os, sys, subprocess
from skimage.measure import marching_cubes
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V=lambda *a:np.array(a,float)
# joints of the standing dog. Left is -x.
J={'hips':V(0,.475,.235),'spine':V(0,.485,.05),'chest':V(0,.470,-.13),'neck':V(0,.515,-.265),'head':V(0,.665,-.375),'jaw':V(0,.640,-.40),
   'tail1':V(0,.490,.335),'tail2':V(0,.560,.425),'tail3':V(0,.655,.435)}
PAR={'hips':None,'spine':'hips','chest':'spine','neck':'chest','head':'neck','jaw':'head','tail1':'hips','tail2':'tail1','tail3':'tail2'}
for s,x in(('L',-1),('R',1)):
    J.update({f'ear{s}':V(.047*x,.733,-.375),f'fu{s}':V(.066*x,.430,-.205),f'fl{s}':V(.074*x,.295,-.150),f'fp{s}':V(.072*x,.105,-.185),f'hu{s}':V(.062*x,.440,.235),f'hl{s}':V(.082*x,.300,.170),f'hk{s}':V(.074*x,.160,.300),f'hp{s}':V(.074*x,.040,.268)})
    PAR.update({f'ear{s}':'head',f'fu{s}':'chest',f'fl{s}':f'fu{s}',f'fp{s}':f'fl{s}',f'hu{s}':'hips',f'hl{s}':f'hu{s}',f'hk{s}':f'hl{s}',f'hp{s}':f'hk{s}'})
B=list(J); IX={b:i for i,b in enumerate(B)}
# --- distance to rounded cones and ellipsoids, blended ---
def cone(p,a,b,r1,r2):
    ba=b-a; h=np.clip(((p-a)@ba)/(ba@ba),0,1); return np.linalg.norm(p-a-h[...,None]*ba,axis=-1)-(r1+(r2-r1)*h)
def ell(p,c,r,rx=0.):
    q=p-c; ca,sa=np.cos(rx),np.sin(rx); y=q[...,1]*ca+q[...,2]*sa; z=-q[...,1]*sa+q[...,2]*ca; k=np.stack([q[...,0]/r[0],y/r[1],z/r[2]],-1); l=np.linalg.norm(k,axis=-1); g=np.linalg.norm(k/np.array(r),axis=-1); return l*(l-1)/np.maximum(g,1e-6)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def sdf(p,mouth=False):
    d=ell(p,V(0,.415,-.125),(.088,.128,.185),.10)                         # rib cage
    d=smin(d,ell(p,V(0,.350,-.215),(.052,.075,.075)),.05)                 # breastbone
    d=smin(d,ell(p,V(0,.452,.075),(.066,.076,.17),-.10),.07)              # loin, tucked up
    d=smin(d,ell(p,V(0,.445,.235),(.074,.082,.115)),.05)                  # rump
    d=smin(d,cone(p,V(0,.455,-.225),V(0,.610,-.335),.076,.055),.06)       # neck
    d=smin(d,cone(p,V(0,.395,-.265),V(0,.585,-.365),.046,.040),.05)
    d=smin(d,ell(p,V(0,.672,-.385),(.055,.054,.070),.1),.035)             # skull
    d=smin(d,ell(p,V(0,.645,-.375),(.056,.040,.050)),.03)                 # cheeks
    d=smin(d,cone(p,V(0,.655,-.425),V(0,.637,-.522),.033,.0195),.028)     # muzzle
    d=smin(d,cone(p,V(0,.640,-.415),V(0,.620,-.507),.026,.0125),.012)     # lower jaw
    d=smin(d,ell(p,V(0,.645,-.533),(.0145,.0105,.011)),.006)              # nose
    ax=np.abs(p[...,0]); q=np.stack([ax,p[...,1],p[...,2]],-1)
    d=smin(d,ell(q,V(.026,.690,-.428),(.018,.011,.020)),.016)             # brow
    d=np.minimum(d,ell(q,V(.0335,.6785,-.4345),(.0098,.0098,.0098)))      # eyes
    # erect ears: thin leaves with the tip bent a little outwards
    e=q-V(.036,.705,-.368); h=np.clip(e[...,1]/.088,0,1); w=.030*(1-h**1.35)+.0025; cx=.010+.022*h; ez=e[...,2]-.004*h; ear=np.sqrt(np.maximum(0,np.abs(e[...,0]-cx)/w*w)**2+(ez*1.0)**2+np.maximum(0,e[...,1]-.088)**2+np.maximum(0,-e[...,1])**2)
    er=np.maximum(np.maximum(np.abs(e[...,0]-cx)-w,np.abs(ez-.35*np.maximum(0,w*.55-np.abs(e[...,0]-cx)))-.0062),np.maximum(e[...,1]-.088,-e[...,1]-.012)); d=smin(d,er,.012)
    # front legs
    d=smin(d,ell(q,V(.066,.405,-.185),(.034,.092,.060),.25),.035)
    d=smin(d,cone(q,V(.070,.375,-.180),V(.073,.292,-.152),.038,.026),.03); d=smin(d,cone(q,V(.073,.295,-.152),V(.072,.110,-.186),.0255,.0145),.015); d=smin(d,cone(q,V(.072,.110,-.186),V(.072,.034,-.200),.0165,.0150),.012)
    d=smin(d,ell(q,V(.072,.0165,-.214),(.0225,.0165,.0330)),.014)
    # hind legs
    d=smin(d,ell(q,V(.064,.385,.215),(.036,.100,.074),-.35),.035); d=smin(d,cone(q,V(.070,.345,.200),V(.081,.292,.172),.046,.031),.03)
    d=smin(d,cone(q,V(.081,.296,.174),V(.074,.165,.292),.030,.0150),.018); d=smin(d,cone(q,V(.074,.168,.306),V(.074,.155,.296),.013,.0145),.012); d=smin(d,cone(q,V(.074,.160,.298),V(.074,.038,.268),.0155,.0145),.010); d=smin(d,ell(q,V(.074,.0160,.250),(.0215,.0160,.0310)),.014)
    # toes
    for x in(-.012,-.004,.004,.012): d=smin(d,ell(q,V(.072+x,.012,-.238+abs(x)*.55),(.0056,.0100,.0120)),.004); d=smin(d,ell(q,V(.074+x,.012,.226+abs(x)*.55),(.0054,.0098,.0115)),.004)
    # tail, carried in a curve over the back
    T=[J['tail1']+V(0,-.004,-.05),J['tail1'],V(0,.520,.385),J['tail2'],V(0,.612,.443),J['tail3'],V(0,.690,.405),V(0,.700,.372)]; rr=[.024,.024,.0225,.0215,.0205,.0185,.0140,.0070]
    for a,b,r1,r2 in zip(T,T[1:],rr,rr[1:]): d=smin(d,cone(p,a,b,r1,r2),.012)
    if mouth: d=np.maximum(d,-ell(p,V(0,.6345,-.498),(.030,.0022,.050),.13))   # lip line
    return d
h=.0046; lo=V(-.14,-.012,-.57); hi=V(.14,.83,.49); n=np.ceil((hi-lo)/h).astype(int); g=[lo[i]+h*np.arange(n[i]) for i in range(3)]
F=np.empty(tuple(n),np.float32)
for i in range(0,n[0]): F[i]=sdf(np.stack(np.meshgrid(g[0][i:i+1],g[1],g[2],indexing='ij'),-1))[0]
v,f,_,_=marching_cubes(F,0.,spacing=(h,)*3); v=v+lo; f=f[:,::-1]; print('surface',len(v),len(f))
np.savez('/tmp/dog.npz',v=v,f=f)
thin='''
import bpy,numpy as np,sys
d=np.load('/tmp/dog.npz'); out={}
for k,t in(('a',9000),('b',1500)):
    bpy.ops.wm.read_factory_settings(use_empty=True); m=bpy.data.meshes.new('d'); m.from_pydata(d['v'].tolist(),[],d['f'].tolist()); o=bpy.data.objects.new('d',m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    q=o.modifiers.new('d','DECIMATE'); q.ratio=t/len(d['f']); q.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    out[k+'v']=np.array([p.co[:] for p in o.data.vertices]); out[k+'f']=np.array([p.vertices[:] for p in o.data.polygons])
np.savez('/tmp/dog2.npz',**out)
'''
open('/tmp/thin.py','w').write(thin); subprocess.run([sys.argv[1] if len(sys.argv)>1 else '/tmp/bpy/v/bin/python','/tmp/thin.py'],check=True,stdout=subprocess.DEVNULL)
D=np.load('/tmp/dog2.npz'); b64=lambda a:base64.b64encode(a.tobytes()).decode()
def grad(p,e=.0022): return np.stack([sdf(p+np.eye(3)[i]*e,False)-sdf(p-np.eye(3)[i]*e,False) for i in range(3)],-1)
# bones pull on nearby skin; the segment each bone moves
END={'hips':V(0,.47,.15),'spine':V(0,.48,-.04),'chest':V(0,.49,-.24),'neck':V(0,.615,-.335),'head':V(0,.655,-.50),'jaw':V(0,.620,-.507),'tail1':J['tail2'],'tail2':J['tail3'],'tail3':V(0,.700,.372)}
for s,x in(('L',-1),('R',1)): END.update({f'ear{s}':V(.066*x,.79,-.366),f'fu{s}':J[f'fl{s}'],f'fl{s}':J[f'fp{s}'],f'fp{s}':V(.072*x,.012,-.230),f'hu{s}':J[f'hl{s}'],f'hl{s}':J[f'hk{s}'],f'hk{s}':J[f'hp{s}'],f'hp{s}':V(.074*x,.012,.225)})
RAD={'hips':.085,'spine':.085,'chest':.115,'neck':.065,'head':.060,'jaw':.016,'tail1':.024,'tail2':.021,'tail3':.016}; RAD.update({k+s:r for s in 'LR' for k,r in(('ear',.02),('fu',.040),('fl',.022),('fp',.018),('hu',.052),('hl',.026),('hk',.015),('hp',.018))})
def weights(p):
    W=np.zeros((len(p),len(B)))
    for b in B:
        a,e=J[b],END[b]; ba=e-a; t=np.clip(((p-a)@ba)/(ba@ba),0,1); q=np.linalg.norm(p-a-t[:,None]*ba,axis=1)/RAD[b]
        if b[-1] in 'LR' and b[:2] in('fu','fl','fp','hu','hl','hk','hp','ea'): q=q+np.clip((-1 if b[-1]=='R' else 1)*p[:,0]+.012,0,1)*60   # legs do not grab the other side
        W[:,IX[b]]=1/np.maximum(q,.08)**(5 if b[:2] in('fu','hu') else 7)
    low=np.clip((.33-p[:,1])/.05,0,1)
    for b in('hips','spine','chest'): W[:,IX[b]]*=1-low*.985          # knees and elbows belong to the legs
    face=(p[:,2]<-.40)&(p[:,1]>.55); lowj=p[:,1]<.6375-(p[:,2]+.45)*-.13; W[:,IX['jaw']]=np.where(face&lowj&(p[:,2]<-.425),W[:,IX['head']]*8*np.clip((-.425-p[:,2])/.03,0,1),0)
    ear=p[:,1]>.728; 
    for s in 'LR': W[:,IX[f'ear{s}']]*=np.clip((p[:,1]-.712)/.02,0,1)
    W/=W.sum(1,keepdims=True); o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=w.sum(1,keepdims=True); return o,w
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def marks(p,n):   # r: white areas  g: dark skin (nose, lips, eyes, pads)  b: dark saddle and ear tips  a: eye shine
    x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
    sock=np.maximum(sm(.115,.055,y),0); chest=sm(.05,.015,x)*sm(-.215,-.26,z)*sm(.60,.52,y)*sm(.24,.30,y); belly=sm(-.35,-.8,n[:,1])*sm(.33,.36,y)*sm(.45,.40,y); tip=sm(.635,.675,y)*(z>.34); blaze=sm(.014,.004,x)*sm(-.40,-.44,z)*sm(.64,.66,y); muz=sm(-.455,-.49,z)*sm(.665,.64,y)
    white=np.clip(np.max([sock*.95,chest,belly*.7,tip,blaze*.8,muz*.75],0),0,1)
    eye=(np.linalg.norm(np.stack([x,y,z],-1)-V(.0325,.6785,-.4345),axis=1)<.0118); nose=np.linalg.norm((np.stack([x,y,z],-1)-V(0,.6455,-.535))/V(.016,.0125,.0125),axis=1)<1.12; lip=(np.abs(ell(p,V(0,.6345,-.498),(.030,.0022,.050),.13))<.004)&(z<-.45); rim=(np.linalg.norm(np.stack([x,y,z],-1)-V(.0325,.6785,-.4345),axis=1)<.0145); pad=(y<.006)
    dark=np.where(pad,.8,0.)
    sad=np.clip(sm(.49,.56,y+.02*np.sin(z*30))*sm(-.30,-.2,z)*sm(.36,.30,z)+sm(.755,.79,y)*.9*(z>-.42)*(z<-.3)+sm(-.44,-.49,z)*(y>.6)*.55,0,1)
    return np.stack([white,dark,sad,np.zeros(len(p))],-1)
L=[]
for k in 'ab':
    p,t=D[k+'v'],D[k+'f']; n=grad(p); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; o,w=weights(p); q=np.floor(w*255).astype(int); q[:,0]+=255-q.sum(1); c=marks(p,n)
    fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); 
    if (np.einsum('ij,ij->i',fn,n[t].mean(1))<0).mean()>.5: t=t[:,::-1]
    L.append(dict(n=len(p),t=len(t),p=b64(np.round(p*10000).astype('<i2')),nr=b64(np.round(n*127).astype('i1')),c=b64((c*255).astype('u1')),j=b64(o.astype('u1')),w=b64(q.astype('u1')),i=b64(t.astype('<u2').ravel())))
json.dump(dict(bones=B,parent=[-1 if PAR[b] is None else IX[PAR[b]] for b in B],pos=[[round(float(v),4) for v in J[b]] for b in B],lod=L),open(f'{R}/public/data/dog.json','w'),separators=(',',':'))
print([(l['n'],l['t']) for l in L],'KB',os.path.getsize(f'{R}/public/data/dog.json')//1024,len(B),'bones')
