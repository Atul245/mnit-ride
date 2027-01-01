"""Turns the OpenStreetMap extract, Overture building footprints and our checked place list into public/data/world.json.
Coordinates: metres, x = east, z = south, origin 26.8625 N 75.8140 E. Stored as decimetre integers."""
import json, math, random, os
from collections import defaultdict
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box, MultiLineString
from shapely.ops import unary_union, linemerge, nearest_points
from shapely import prepare, affinity, STRtree
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
osm=json.load(open(f'{R}/data/osm-extract.json')); places_in=json.load(open(f'{R}/data/places.json')); FIX=json.load(open(f'{R}/data/corrections.json')); OV=json.load(open(f'{R}/data/overture-buildings.json')); OR=json.load(open(f'{R}/data/overture-roads-places.json'))['r']
random.seed(7)
W=box(-1080,-1060,1180,1030)
dm=lambda v:int(round(v*10))
flat=lambda c:[dm(v) for p in c for v in p[:2]]
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    return [p for p in getattr(g,'geoms',[]) if p.geom_type=='Polygon']
def lines(g):
    if g.is_empty or g.geom_type in('Point','MultiPoint'): return []
    if g.geom_type in('LineString','LinearRing'): return [LineString(g.coords)]
    return [l for s in g.geoms for l in lines(s)]
# ---- OpenStreetMap was traced from older pictures and sits a few metres off. data/alignment.json holds the measured
# shift of every road node and building, and a smooth grid for everything else; all of it is moved here, first. ----
AL=json.load(open(f'{R}/data/alignment.json')); GR={(g[0],g[1]):g[2:] for g in AL['grid']}; gx0=min(k[0] for k in GR); gz0=min(k[1] for k in GR); gx1=max(k[0] for k in GR); gz1=max(k[1] for k in GR)
def fld(x,z):
    x=min(max(x,gx0),gx1-.01); z=min(max(z,gz0),gz1-.01); i=int((x-gx0)//70); j=int((z-gz0)//70); u=(x-gx0)/70-i; v=(z-gz0)/70-j; q=[GR[(gx0+70*(i+a),gz0+70*(j+b))] for a,b in((0,0),(1,0),(0,1),(1,1))]
    return tuple(q[0][k]*(1-u)*(1-v)+q[1][k]*u*(1-v)+q[2][k]*(1-u)*v+q[3][k]*u*v for k in(0,1))
def mv(p): d=fld(p[0],p[1]); return [round(p[0]+d[0],2),round(p[1]+d[1],2)]
use=defaultdict(int)
for e in osm:
    if e['t'].get('highway') and 'g' in e:
        for q in e['g']: use[(round(q[0],1),round(q[1],1))]+=1
MV={}
for e in osm:
    i=e['i']
    if i in AL['buildings']:
        d=AL['buildings'][i]; MV[i]=d; f=lambda q,d=d:[round(q[0]+d[0],2),round(q[1]+d[1],2)]
        if 'g' in e: e['g']=[f(q) for q in e['g']]
        for m in e.get('m',[]): m['g']=[f(q) for q in m['g']]
    elif i in AL['roads']:
        q=AL['roads'][i]; g=[(a+c,b+d) for a,b,c,d in q]; keep=[0]
        for j in range(1,len(q)-1):                      # drop the in-between points that add nothing
            if use[(q[j][0],q[j][1])]>1 or LineString([g[keep[-1]],g[j+1]]).distance(Point(g[j]))>.22: keep.append(j)
        keep.append(len(q)-1); e['g']=[[round(v,2) for v in g[j]] for j in keep]
    else:
        if 'g' in e: e['g']=[mv(q) for q in e['g']]
        if 'p' in e: e['p']=mv(e['p'])
        for m in e.get('m',[]): m['g']=[mv(q) for q in m['g']]
for e in osm:
    if e['i'] in FIX['redraw']: e['g']=[list(q) for q in FIX['redraw'][e['i']]]
    elif e['t'].get('highway') and 'g' in e:
        for q in e['g']:
            for x_,z_,dx,dz,rr in FIX['nudge']:
                d=math.dist(q,(x_,z_))
                if d<rr: k=.5+.5*math.cos(math.pi*d/rr); q[0]=round(q[0]+dx*k,2); q[1]=round(q[1]+dz*k,2)
for d_ in FIX.get('detour',[]):                          # a road that has to bend round an island
    best=min(((LineString(e['g'][i-1:i+1]).distance(Point(d_['near'])),e['i'],i) for e in osm if e['t'].get('highway') in('service','residential') and 'g' in e for i in range(1,len(e['g']))))
    e=next(q for q in osm if q['i']==best[1] and 'g' in q); g=e['g']; q_=[list(v) for v in d_['pts']]
    if math.dist(g[best[2]-1],q_[0])>math.dist(g[best[2]],q_[0]): q_.reverse()
    e['g']=g[:best[2]]+q_+g[best[2]:]; print('detour',best)
for o in OR: o[4]=[v for j in range(0,len(o[4]),2) for v in (lambda t:(t[0]*10,t[1]*10))(mv((o[4][j]/10,o[4][j+1]/10)))]
ways=[e for e in osm if e['i'][0]=='w']; byid={e['i']:e for e in osm}

# ---- campus outline: the west wall is mapped, the rest was read off 2026 satellite pictures; along the public roads it follows the edge of the road ----
PUBK={'primary':10.5,'secondary':8.2,'tertiary':7.5,'trunk':10.5,'primary_link':6,'secondary_link':6,'tertiary_link':6}
PUB=unary_union([LineString(e['g']).buffer(PUBK[e['t']['highway']]/2+1.9) for e in ways if e['t'].get('highway') in PUBK and len(e['g'])>1 and not e['t'].get('bridge')])
G0=next(g for g in places_in['gates'] if g['id']=='main'); GA=-math.radians(G0['r']); gp=lambda a,b:(G0['x']+a*math.cos(GA)+b*math.sin(GA),G0['z']-a*math.sin(GA)+b*math.cos(GA))
WING=[(47.6,48),(42.7,32),(32.2,31.8),(31.2,20.7),(26.4,2),(21,0)]       # the fort walls of the main gate, as modelled in landmarks.js
CAMPUS=Polygon([(-711,219.5),(-713.9,214.7),(-718.3,201.9),(-723,180.5),(-720.7,150.4),(-713,123.1),(-696,48.7),(-681.3,-13.6),(-672.4,-48.6),(-665.8,-75.2),(-646.1,-159.8),(-638.6,-191)]
 +[gp(*q) for q in WING]+[gp(-q[0],q[1]) for q in reversed(WING)]+[(-613.5,-291.5),(-604,-338),(-592,-392),(-575,-467),(-559,-535),(-552,-560)]
 +sorted([tuple(q) for q in byid['w28868599']['g'] if -548<q[0]<745],key=lambda q:q[0])
 +[(743.6,-409),(744.4,-214.6),(863.4,-214),(868.8,-141.6),(877,-8),(884,30),(896,80),(903,110),(910,155),(918,215),(938.9,350.3),(867,357),(723,362),(634,364.3),(553,368.6),(484,370.9),(440,372),(400,372.8),(330,376.5),(327,395),(325.4,414),(315.6,489),(310.4,522.6),(303.8,564),(299.4,601.5),(268,599),(262,590),(256,520),(246,521),(214,508),(165,503),(121,472),(142,447),(153,425),(157,389),(110,386),(-123.7,384.2)]
 +sorted([tuple(q) for q in byid['w28814925']['g']+byid['w1547693758']['g'] if -345<q[0]<-150],key=lambda q:-q[0])
 +[(-365.2,378.4),(-369.6,322),(-386,320),(-430,315),(-434,307),(-487,301),(-535.1,278),(-568,266.7),(-613,252),(-670,233)]).buffer(0)
CAMPUS=max(polys(CAMPUS.difference(PUB).buffer(-.6).buffer(.6)),key=lambda q:q.area).simplify(.15); CAMPUS=Polygon(CAMPUS.exterior)
print('campus',round(CAMPUS.area/1e4,1),'ha, outline',round(CAMPUS.exterior.length),'m')
prepare(CAMPUS)

# ---- buildings ----
ST=json.load(open(f'{R}/data/building_styles.json'))
B=[]
def add_b(i,ring,holes,style,floors,src,name=None,fh=None,roof=0):
    p=Polygon(ring,holes)
    if not p.is_valid: p=p.buffer(0)
    for q in polys(p):
        q=q.simplify(0.25)
        if q.area<12: continue
        B.append(dict(i=i,p=q,s=style,f=floors,src=src,n=name,fh=fh,r=roof))
def guess(p,t,campus):
    a=p.area; c=p.centroid
    lv=t.get('building:levels')
    try: lv=int(lv)
    except: lv=None
    if not campus:
        f=lv or (random.choice([1,2,2,3]) if a<350 else random.choice([2,3,3,4]))
        return 'town',f,('osm' if lv else 'estimate')
    x,z=c.x,c.y
    if x<-180 and z>-60: return 'dept',(lv or (2 if a>280 else 1)),'estimate'
    if z<-200 and x<-20 and a<260: return 'bungalow',(lv or random.choice([1,2])),'estimate'
    if z<-200: return 'quarters',(lv or 3),'estimate'
    if x>290 and z<100 and x<430: return 'bungalow',(lv or 1),'estimate'
    if x>170 and z>-60: return ('oldhostel',(lv or (2 if a>200 else 1)),'estimate')
    return 'quarters',(lv or 2),'estimate'
for e in osm:
    t=e['t']
    if 'building' not in t or e['i'][0]=='n': continue
    rs=[(e['g'],[])] if 'g' in e else None
    if rs is None:
        outs=[m['g'] for m in e['m'] if m['r']=='outer' and len(m['g'])>3]; inn=[m['g'] for m in e['m'] if m['r']=='inner' and len(m['g'])>3]
        rs=[(o,[h for h in inn if Polygon(o).buffer(.5).contains(Point(h[0]))]) for o in outs]
    for ring,holes in rs:
        if len(ring)<4: continue
        p=Polygon(ring)
        if not W.contains(p.centroid): continue
        s,f,src=guess(p,t,CAMPUS.contains(p.centroid)); fh=None
        if e['i'] in ST: 
            o=ST[e['i']]; s=o.get('s',s); src=o.get('src','photo') if 'f' in o else src; f=o.get('f',f); fh=o.get('fh')
        if s=='skip': continue
        roof=ST.get(e['i'],{}).get('r',0)
        if any(Polygon(ring).buffer(0).centroid.within(Polygon(z)) for z in FIX['demolished']): continue
        add_b(e['i'],ring,holes,s,f,src,t.get('name'),fh,roof)
# Overture (Google and Microsoft footprints): everything OpenStreetMap does not have
osmu=unary_union([b['p'] for b in B]); prepare(osmu); OS=FIX['overture']; skipz=[Polygon(z) for z in FIX['demolished']]+[Point(c[0],c[1]).buffer(c[2]) for c in FIX['no_building']]
roadu=unary_union([LineString(e['g']).buffer(2.6 if e['t'].get('highway') in('service','residential') else 4) for e in ways if e['t'].get('highway') in('service','residential','tertiary','secondary','primary','unclassified','living_street') and len(e['g'])>1]); prepare(roadu)
PH=set(FIX['phantom']); nov=0; grp=defaultdict(list); AC=Polygon(FIX['acharya'])
for o in OV:
    if o[0]!='o' and len(o[6])>=8: grp[o[1]].append(Polygon([(o[6][i]/10,o[6][i+1]/10) for i in range(0,len(o[6]),2)]).buffer(0))
for oid,ps in grp.items():          # a footprint on a tile edge arrives in pieces
    k=oid[:4]; c=OS.get(k,{}); p=unary_union([q.buffer(.05) for q in ps]).buffer(-.05)
    if p.is_empty or oid[:7] in PH or not W.contains(p.centroid) or p.area<16 or c.get('s')=='skip' or any(z.contains(p.centroid) for z in skipz): continue
    if osmu.intersects(p) and osmu.intersection(p).area>.18*p.area: continue
    if roadu.intersects(p): p=p.difference(roadu)
    if osmu.intersects(p): p=p.difference(osmu.buffer(.3))
    camp=CAMPUS.contains(p.centroid)
    for q in polys(p):
        if q.area<(20 if camp else 16) or q.buffer(-1.4).is_empty: continue
        m=q.minimum_rotated_rectangle; e=list(m.exterior.coords); l1,l2=sorted([math.dist(e[0],e[1]),math.dist(e[1],e[2])]); roof=c.get('r',0); fh=c.get('fh'); src='overture'
        if AC.contains(q.centroid): st,fl=('tower',8 if q.area>90 else 7)
        elif 's' in c: st,fl=c['s'],c.get('f',1)
        elif not camp: st,fl,_=guess(q,{},False)
        elif l2>24 and l2/l1>4 and l1<10.5: st,fl,roof='canopy',1,2
        elif q.area<70: st,fl='shed',1; roof=random.choice([0,0,1,4])
        else: st,fl,_=guess(q,{},True)
        B.append(dict(i='acharya' if AC.contains(q.centroid) else 'v'+(k if 's' in c and c['s']!='canopy' else oid[:7]),p=q.simplify(.3),s=st,f=fl,src=c.get('src',src),n=None,fh=fh,r=roof)); nov+=1
print('from Overture',nov)
for x in FIX['add']:            # traced from satellite by eye: approximate
    B.append(dict(i=x['i'],p=Polygon(x['g']).buffer(0),s=x['s'],f=x['f'],src='approx',n=None,fh=x.get('fh'),r=x.get('r',0)))
for q in B:                      # houses outside the wall do not cross it, and a row house just inside its line belongs to the town
    if not CAMPUS.contains(q['p'].centroid) and q['p'].intersects(CAMPUS): r_=polys(q['p'].difference(CAMPUS.buffer(.4))); q['p']=max(r_,key=lambda v:v.area) if r_ else Polygon()
nb=len(B); edge_=CAMPUS.exterior; B=[q for q in B if q['p'].area>14 and not(q['src']=='overture' and CAMPUS.contains(q['p'].centroid) and q['p'].intersects(edge_) and q['p'].difference(CAMPUS).area>.12*q['p'].area)]; print('houses dropped at the wall',nb-len(B))
for i_,parts in FIX['split'].items():
    for q in [v for v in B if v['i']==i_]:
        rest=q['p']; B.remove(q)
        for n_,(z_,st_,fl_) in enumerate(parts):
            g_=rest.intersection(Polygon(z_)) if z_ else rest; rest=rest.difference(Polygon(z_)) if z_ else Polygon()
            for k_ in polys(g_):
                if k_.area>12: B.append(dict(q,i=i_+('_b' if n_ else ''),p=k_,s=st_,f=fl_,fh=None))
for i_,c_ in FIX['carve'].items():                       # halls and courtyards you can walk into
    for q in [v for v in B if v['i']==i_]:
        B.remove(q); rest=Polygon(c_['ring'] if 'ring' in c_ else q['p'].exterior).buffer(0).difference(unary_union([Polygon(g).buffer(0) for g in c_['open']]))
        for l_ in c_['low']: g_=rest.intersection(Polygon(l_['g'])); rest=rest.difference(Polygon(l_['g'])); B+=[dict(q,p=k_.simplify(.1),f=l_['f']) for k_ in polys(g_) if k_.area>12]
        B+=[dict(q,p=k_.simplify(.1)) for k_ in polys(rest) if k_.area>12]; print('carved',i_,[(round(v['p'].area),v['f'],len(v['p'].interiors)) for v in B if v['i']==i_])
for x in FIX['cut']:            # courtyards seen on satellite that the outlines miss
    h=affinity.translate(affinity.rotate(box(-x['w']/2,-x['d']/2,x['w']/2,x['d']/2),x['r'],origin=(0,0)),x['x'],x['z'])
    for q in B:
        if q['p'].contains(h.centroid): q['p']=q['p'].difference(h)
for q in B:                      # metal roofs in the workshop quarter
    c=q['p'].centroid
    if q['r']==0 and CAMPUS.contains(c) and any(Polygon(z).contains(c) for z in FIX['blue_roofs']): q['r']=1
    if q['r']==0 and CAMPUS.contains(c) and q['s'] in('dept','block','ece') and q['p'].area>260: q['r']=2
allb=unary_union([b['p'] for b in B]); prepare(allb)

# ---- roads ----
WID={'primary':10.5,'secondary':8.2,'tertiary':7.5,'residential':5.6,'service':4.6,'primary_link':6,'secondary_link':6,'tertiary_link':6,'footway':1.9,'pedestrian':3,'path':1.6,'unclassified':5.5,'living_street':5,'track':3}
FLY=lambda t:t.get('name')=='JLN Marg Flyover'
roads=[];decks=[]
for w_ in FIX['insert']:                                 # where the new gate roads meet the mapped ones
    g=byid[w_['i']]['g']; l=LineString(g); q=l.interpolate(l.project(Point(w_['p']))); q=[round(q.x,2),round(q.y,2)]; d=l.project(Point(q)); k=next(i for i in range(1,len(g)+1) if i==len(g) or l.project(Point(g[i]))>=d); g.insert(k,q)
    for r in FIX['roads']:
        for j in(0,-1):
            if math.dist(r['g'][j],w_['p'])<.2: r['g'][j]=q
for e in ways:
    t=e['t']; h=t.get('highway')
    if e['i'] in FIX['drop_roads']: continue
    if h not in WID or len(e['g'])<2: continue
    if t.get('bridge') and h=='footway': continue
    if 'Bhaskar' in t.get('name',''): continue
    l=LineString(e['g'])
    if not l.intersects(W): continue
    camp=CAMPUS.contains(l.interpolate(.5,normalized=True)) 
    w=WID[h]; c_=0
    if camp and h in('service','residential'): c_=2 if t.get('name') in('MNIT main road','Aurobindo Hostel Road','Gargi Hostel Road') or l.length>150 else 1 if l.length>42 else 0; w=(3.4,4.2,5.2)[c_]
    if FLY(t): decks.append(dict(g=e['g'],w=9.5)); continue
    roads.append(dict(id=e['i'],k=h,w=w,g=[tuple(q) for q in e['g']],c=camp,n=t.get('name'),o=1 if t.get('oneway')=='yes' else 0,q=c_))
for r in FIX['roads']: roads.append(dict(id=r['i'],k=r['k'],w=r['w'],g=[tuple(q) for q in r['g']],c=True,n=r.get('n'),o=r.get('o',0),q=r.get('q',2)))
# roads that only Overture has, joined to the nearest mapped road
hr=[r for r in roads if r['k'] not in('footway','path')]; ex=unary_union([LineString(r['g']).buffer(5) for r in roads]); prepare(ex)
def join(p):
    best=(14,None)
    for r in hr:
        for i in range(1,len(r['g'])):
            l=LineString(r['g'][i-1:i+1]); d=l.distance(Point(p))
            if d<best[0]: q=l.interpolate(l.project(Point(p))); best=(d,(r,i,(q.x,q.y)))
    if best[1] is None: return p
    r,i,q=best[1]
    for v in (r['g'][i-1],r['g'][i]):
        if math.dist(v,q)<1.2: return tuple(v)
    r['g']=list(r['g'][:i])+[q]+list(r['g'][i:]); return q
for i_,j_ in FIX['joins']:
    r=next(q for q in roads if q['id']==i_); hr_=hr; hr=[q for q in hr if q is not r]; q=join(r['g'][j_]); hr=hr_; g=list(r['g'])
    if math.dist(q,g[j_])<14: g=(g+[q]) if j_==-1 else ([q]+g)
    r['g']=g
nor=0
for o in OR:
    g=[(o[4][i]/10,o[4][i+1]/10) for i in range(0,len(o[4]),2)]; l=LineString(g)
    if o[0] in FIX['drop_overture_roads'] or (o[2]=='unknown' and o[0] not in FIX['keep_overture_roads']) or not CAMPUS.contains(l.interpolate(.5,normalized=True)) or (l.length<22 and o[0] not in FIX['keep_as_road']) or (l.intersection(ex).length>.4*l.length and o[0] not in FIX['keep_as_road']) or o[2] in('motorway','trunk'): continue
    foot=o[2] in('footway','path','pedestrian','steps','track','unknown') and o[0] not in FIX['keep_as_road']; g=[join(g[0])]+[tuple(p) for p in g[1:-1]]+[join(g[-1])]
    roads.append(dict(id='v'+o[0],k='footway' if foot else 'service',w=2 if foot else 5 if o[0] in FIX['keep_as_road'] else 3.6,g=g,c=True,n=o[1] or None,o=0,q=0)); nor+=1
print('roads from Overture',nor)
# ---- settle: campus roads step aside until they clear every building; small stray outlines and town blocks give way ----
fixed_ids={r['i'] for r in FIX['roads']}|set(FIX['painted_rings'])
hardc=[r for r in roads if r['c'] and r['k'] not in('footway','path','pedestrian')]
hz=unary_union([LineString(r['g']).buffer(r['w']/2+.9) for r in hardc]); prepare(hz); n0=len(B)
B=[b for b in B if not(b['src']=='overture' and b['s'] in('shed','quarters','oldhostel','dept','bungalow') and b['p'].area<75 and CAMPUS.contains(b['p'].centroid) and hz.intersects(b['p']) and hz.intersection(b['p']).area>.12*b['p'].area)]; print('stray sheds on roads dropped',n0-len(B))
for r in hardc:                                         # add points so a road can bend round a corner
    g=[r['g'][0]]
    for a,b in zip(r['g'],r['g'][1:]):
        L=math.dist(a,b); n=max(1,math.ceil(L/7))
        for i in range(1,n+1): g.append((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) if i<n else tuple(b))
    r['g']=g
bp=[b['p'] for b in B if CAMPUS.buffer(12).contains(b['p'].centroid)]; bt=STRtree(bp); K=lambda p:(round(p[0],2),round(p[1],2)); PT={}; NB=defaultdict(set); NW=defaultdict(float); FXD=set()
for r in hardc:
    for a in r['g']: PT.setdefault(K(a),list(a)); NW[K(a)]=max(NW[K(a)],r['w']); 
    for a,b in zip(r['g'],r['g'][1:]): NB[K(a)].add(K(b)); NB[K(b)].add(K(a))
    if r['id'] in fixed_ids: FXD|={K(a) for a in r['g']}
P0={k:tuple(v) for k,v in PT.items()}; GAP=1.5
for it in range(70):
    mvd=0; new={}
    for k,v in PT.items():
        if k in FXD: continue
        px_,pz_=0,0; need=NW[k]/2+GAP; pt=Point(v)
        for j in bt.query(pt.buffer(need)):
            q=bp[j]; d=q.exterior.distance(pt); ins=q.contains(pt)
            if not ins and d>=need: continue
            e_=nearest_points(q.exterior,pt)[0]; dx,dz=pt.x-e_.x,pt.y-e_.y; m=math.hypot(dx,dz) or 1e-6; s_=(-(d+need) if ins else need-d)/m; px_+=dx*s_*.6; pz_+=dz*s_*.6
        nb=[PT[n] for n in NB[k]]; ox=sum((n[0]-P0[a][0]) for a,n in((a,PT[a]) for a in NB[k]))/max(1,len(nb)); oz=sum((n[1]-P0[a][1]) for a,n in((a,PT[a]) for a in NB[k]))/max(1,len(nb))
        cx_,cz_=v[0]-P0[k][0],v[1]-P0[k][1]; nx=cx_+(ox-cx_)*.45+px_; nz=cz_+(oz-cz_)*.45+pz_; m=math.hypot(nx,nz)
        if m>7: nx*=7/m; nz*=7/m
        new[k]=[P0[k][0]+nx,P0[k][1]+nz]; mvd=max(mvd,math.dist(new[k],v))
    for k,v in new.items(): PT[k]=v
    if mvd<.02: break
for r in roads:
    r['g']=[tuple(round(c,2) for c in PT[K(a)]) if K(a) in PT else a for a in r['g']]
big_=sorted(((round(math.dist(P0[k],PT[k]),1),k) for k in PT),reverse=True)[:14]; print('moved most',big_); print('settled after',it+1,'rounds, largest move',round(max(math.dist(P0[k],PT[k]) for k in PT),1))
ck=[]                                                   # what is still too close, for checking by eye
for r in hardc:
    l=LineString(r['g'])
    for j in bt.query(l.buffer(r['w']/2+.6)):
        d=bp[j].distance(l)
        if d<r['w']/2+.6 and r['id'] not in fixed_ids: c=bp[j].centroid; ck.append((r['id'],round(c.x),round(c.y),round(d,1),round(bp[j].area)))
print('still close:',ck)
blk=unary_union([b['p'] for b in B if b['s']!='canopy']).buffer(.3); prepare(blk)
for r in roads:                                        # a lane that runs into a doorway stops short of it
    if not r['c'] or r['id'] in fixed_ids: continue
    g=list(r['g'])
    while len(g)>2 and blk.contains(Point(g[-1])): g.pop()
    while len(g)>2 and blk.contains(Point(g[0])): g.pop(0)
    r['g']=g
tz=unary_union([LineString(r['g']).buffer(r['w']/2+(1.6 if r['k'] in('primary','secondary','tertiary') else .7)) for r in roads if not r['c'] and r['k'] not in('footway','path','pedestrian')]+[LineString(r['g']).buffer(r['w']/2+1) for r in hardc]); prepare(tz); B2=[]
for b in B:
    if not CAMPUS.contains(b['p'].centroid) and tz.intersects(b['p']):
        q=polys(b['p'].difference(tz)); 
        if not q: continue
        q=max(q,key=lambda v:v.area)
        if q.area<max(18,.3*b['p'].area) or q.buffer(-1.3).is_empty: continue
        b['p']=q.simplify(.2)
    B2.append(b)
print('town blocks removed from roads',len(B)-len(B2)); B=B2; allb=unary_union([b['p'] for b in B]); prepare(allb)
buf=lambda r,x=0:LineString(r['g']).buffer(r['w']/2+x,cap_style='round',join_style='round',quad_segs=4)
hard=[r for r in roads if r['k'] not in('footway','path','pedestrian')]
ring_ids=FIX['painted_rings']                                   # small painted circles, not islands: the junction is open asphalt
gate_ids=[r['i'] for r in FIX['roads']]
cu=unary_union([buf(r) for r in hard if r['c'] and r['id'] not in gate_ids and r['id'] not in ring_ids]+[Point(*mv(q)).buffer(7.5) for q in FIX['mini_circles']]).simplify(.05)
cu=cu.buffer(3.4,quad_segs=5).buffer(-3.4,quad_segs=5).buffer(0)      # rounded, flared corners at every junction
RU=unary_union([buf(r) for r in hard if r['id'] not in ring_ids]+[cu]).intersection(W).difference(unary_union([b['p'] for b in B if CAMPUS.contains(b['p'].centroid)]).buffer(1.1)).difference(allb.buffer(.5)); prepare(RU)
PMR=Point(*FIX['piya']); RU=RU.union(PMR.buffer(9.6)).difference(PMR.buffer(3.05))
for c in places_in['compounds']:                       # a wall that runs between two roads keeps them apart
    for q in c.get('cut',[]): RU=RU.difference(LineString(q).buffer(1.25,cap_style='flat'))
RU=unary_union([p for p in polys(RU) if p.area>8 and not p.buffer(-.7).is_empty]).simplify(.12); prepare(RU)
# ---- gates in the campus wall: each sits where its road meets the wall; any other road that meets the wall gets a shut steel gate ----
RING=LineString(CAMPUS.exterior.coords); gates=places_in['gates']; MGZ=Polygon([gp(*q) for q in WING]+[gp(-q[0],q[1]) for q in reversed(WING)]).buffer(1.3); FL=lambda d:RING.interpolate(d%RING.length)
def tang(d): a,b=FL(d-1.5),FL(d+1.5); return math.degrees(math.atan2(b.y-a.y,b.x-a.x))
XP=[]; WRET=[]
for r in hard:
    q=LineString(r['g']).intersection(RING)
    for p in ([q] if q.geom_type=='Point' else getattr(q,'geoms',[])):
        p=p if p.geom_type=='Point' else p.interpolate(.5,normalized=True)
        if not MGZ.buffer(2).contains(p): XP.append((p,r))
for g in gates[1:]:
    q0=Point(mv((g['x'],g['z']))); c=[(p,r) for p,r in XP if p.distance(q0)<18]; p=min(c,key=lambda v:v[0].distance(q0))[0] if c else RING.interpolate(RING.project(q0)); t=tang(RING.project(p)); t+=180*round((g['r']-t)/180); print('gate',g['id'],'moved',round(p.distance(q0),1),'turned',round(t-g['r'],1),'road' if c else 'NO ROAD'); 
    g['x'],g['z'],g['r']=round(p.x,1),round(p.y,1),round(t,1)
    if g.get('back'):                                   # set back from the public road: the wall turns in on both sides to meet the pillars
        a_=math.radians(t); n_=(-math.sin(a_),math.cos(a_)); k_=1 if CAMPUS.contains(Point(p.x+n_[0]*4,p.y+n_[1]*4)) else -1; n_=(n_[0]*k_,n_[1]*k_); u_=(math.cos(a_),math.sin(a_)); g['w0']=(p.x,p.y,t)
        g['x'],g['z']=round(p.x+n_[0]*g['back'],1),round(p.y+n_[1]*g['back'],1); g['r']=round(t+(180 if k_>0 else 0),1)
        for s_ in(-1,1): o_=RING.interpolate(RING.project(Point(p.x+u_[0]*s_*(g['w']/2+5.2),p.y+u_[1]*s_*(g['w']/2+5.2)))); WRET.append([(o_.x,o_.y),(g['x']+u_[0]*s_*(g['w']/2+1.6),g['z']+u_[1]*s_*(g['w']/2+1.6))])
SHUT=[]; CUTR=[]
for p,r in XP:
    if any(p.distance(Point(g['x'],g['z']))<g['w']/2+4 for g in gates[1:]) or any(p.distance(Point(g['x'],g['z']))<g['w']/2+5 for g in SHUT): continue
    if not r['c']: CUTR.append((p,r)); continue            # a town lane that pokes through the line: the wall simply crosses its end
    SHUT.append(dict(id=f'shut{len(SHUT)}',x=round(p.x,1),z=round(p.y,1),r=round(tang(RING.project(p)),1),w=round(max(3.4,min(6,r['w']+.8)),1),t='shut')); print('shut gate',SHUT[-1],r['id'],r['k'],r.get('n'))
gates+=SHUT; SHUTP=unary_union([Point(g['x'],g['z']).buffer(g['w']/2+1.4) for g in SHUT]) if SHUT else Point(0,0).buffer(0)
for p,r in CUTR: SHUTP=SHUTP.union(p.buffer(r['w']/2+1)); RU=RU.difference(buf(r,.3).intersection(CAMPUS.buffer(.8)).difference(unary_union([buf(q) for q in hard if q['c']])))
prepare(RU); print('town lanes cut at the wall',[(round(p.x),round(p.y),r['id']) for p,r in CUTR])
rs_=[]                                                  # nobody finds a way through a shut gate: the road is cut there
for r in roads:
    if (SHUT or CUTR) and r in hard and LineString(r['g']).intersects(SHUTP):
        for n_,q in enumerate(lines(LineString(r['g']).difference(SHUTP))):
            if q.length>2.5: rs_.append(dict(r,id=f"{r['id']}~{n_}",g=[tuple(round(c,2) for c in v) for v in q.coords]))
    else: rs_.append(r)
roads=rs_; hard=[r for r in roads if r['k'] not in('footway','path','pedestrian')]
FP=unary_union([buf(r) for r in roads if r['k'] in('footway','path','pedestrian')]).intersection(W).difference(RU).difference(allb)
campR=[r for r in hard if r['c']]
pav=unary_union([cu.buffer(.9)]+[buf(r,2.5) for r in campR if r.get('q',0)==2]).union(PMR.buffer(11.2)).intersection(CAMPUS).difference(RU.buffer(.16)).difference(allb.buffer(.3)).difference(PMR.buffer(3.25)).difference(unary_union([Polygon(a['g']) for a in places_in['areas'] if a['k'] in('plaza','court','apron','concrete','slate','tile','slab')]))
pav=unary_union([p for p in polys(pav) if p.area>6]).simplify(.1).union(FP.intersection(CAMPUS))
# ---- paving round the buildings: a concrete strip along the walls, block paving in front and a path to the road ----
def nohole(g):                                          # cuts a shape until no piece has a hole
    out=[]; st=polys(g)
    while st:
        q=st.pop()
        if q.area<1: continue
        if not q.interiors: out.append(q); continue
        x0,z0,x1,z1=q.bounds; mx=q.interiors[0].centroid.x+.013; st+=polys(q.intersection(box(x0-1,z0-1,mx,z1+1)))+polys(q.intersection(box(mx,z0-1,x1+1,z1+1)))
    return out
hl_=[LineString(r['g']) for r in campR]; hw_=[r['w']/2 for r in campR]; ht_=STRtree(hl_); SOFT=unary_union([Polygon(a['g']).buffer(0) for a in places_in['areas'] if a['k'] in('lawn','plaza','court','apron','concrete','slate','tile','slab','sand','pitch','paved')]+[Polygon(q) for q in places_in.get('blocks',[])]); solidb=[b for b in B if b['s'] not in('canopy',)]; sbt=STRtree([b['p'] for b in solidb]); FRONT={}; OPEN=[]; RINGP=[]; FORE=[]
SMALL=('shed','quarters','bungalow','temple','spice','town')
for b in B:
    if b['s'] in('canopy','hand','shed') or b['p'].area<45 or not CAMPUS.contains(b['p'].centroid): continue
    big=b['s'] not in SMALL; pb=b['p']; RINGP.append(pb.buffer(2.3 if big else 1.1,join_style=2,mitre_limit=1.5))
    core=pb.buffer(-1.7,join_style=2).buffer(1.7,join_style=2) if big else pb; core=max(polys(core) or [pb],key=lambda q:q.area).simplify(.5); cs=list(Polygon(core.exterior).exterior.coords); 
    if not Polygon(cs).exterior.is_ccw: cs.reverse()
    best=None; SIDE=[]
    for a,c in zip(cs,cs[1:]):
        L=math.dist(a,c)
        if L<(5 if big else 3): continue
        n=((c[1]-a[1])/L,-(c[0]-a[0])/L); got=[]
        for t_ in ((.5,.3,.7,.12,.88) if L>12 else (.5,)):    # look straight out from a few points along the wall for the road
            m=(a[0]+(c[0]-a[0])*t_,a[1]+(c[1]-a[1])*t_); ray=LineString([(m[0]+n[0]*.4,m[1]+n[1]*.4),(m[0]+n[0]*48,m[1]+n[1]*48)])
            hit=min(((ray.project(q_),j) for j in ht_.query(ray) for q_ in [hl_[j].intersection(ray)] if not q_.is_empty for q_ in [q_ if q_.geom_type=='Point' else q_.centroid]),default=None)
            if not hit: continue
            d=hit[0]+.4-hw_[hit[1]]; way=LineString([ray.coords[0],(m[0]+n[0]*(hit[0]+.4),m[1]+n[1]*(hit[0]+.4))])
            if any(solidb[j]['p'].intersects(way) and solidb[j]['p'].intersection(way).length>.5 for j in sbt.query(way) if solidb[j] is not b): continue
            got.append((d+(0 if t_==.5 else 3),d,m))
        if not got: continue
        _,d,m=min(got)
        if big and d<17 and L>9: SIDE.append((L,m,n,d,a,c))      # any long wall that looks on to a near road is paved up to it
        sc=min(L,34)*.55-d+(40 if b['i'] in FIX['front'] and n[0]*FIX['front'][b['i']][0]+n[1]*FIX['front'][b['i']][1]>.8 else 0)
        if best is None or sc>best[0]: best=(sc,m,n,L,d,a,c)
    for L,m,n,d,a,c in SIDE: D=max(.5,min(9,d-.2)); FORE.append(Polygon([a,c,(c[0]+n[0]*D,c[1]+n[1]*D),(a[0]+n[0]*D,a[1]+n[1]*D)]))
    if not best: continue
    _,m,n,L,d,a,c=best; D=max(.5,min(8 if big else 2.6,d-.2)); FORE.append(Polygon([a,c,(c[0]+n[0]*D,c[1]+n[1]*D),(a[0]+n[0]*D,a[1]+n[1]*D)]))
    if d>D+.3 and d<42: w_=1.8 if big else .85; t_=(-n[1],n[0]); FORE.append(Polygon([(m[0]+t_[0]*w_*i+n[0]*k_,m[1]+t_[1]*w_*i+n[1]*k_) for i,k_ in((-1,-.2),(1,-.2),(1,d+.6),(-1,d+.6))]))
    if big and L>8: OPEN.append(Polygon([(a[0]-n[0],a[1]-n[1]),(c[0]-n[0],c[1]-n[1]),(c[0]+n[0]*min(13,d+1),c[1]+n[1]*min(13,d+1)),(a[0]+n[0]*min(13,d+1),a[1]+n[1]*min(13,d+1))]))      # no tree hides the front
    FRONT[b['i']]=max([FRONT.get(b['i'],(0,)),(L,round(m[0],2),round(m[1],2),round(math.atan2(-n[0],-n[1]),3),d)],key=lambda v:v[0])
fore=unary_union(FORE).intersection(CAMPUS.buffer(-.8)).difference(RU.buffer(.16)).difference(allb.buffer(.02)).difference(SOFT).difference(PMR.buffer(3.25))
ringp=unary_union(RINGP).intersection(CAMPUS.buffer(-.8)).difference(RU.buffer(.16)).difference(allb.buffer(-.05)).difference(SOFT)
pav=unary_union([pav,fore.buffer(-.25).buffer(.25)]).simplify(.08); pav=unary_union([p for p in polys(pav) if p.area>1.5]); prepare(pav); APRON=[q for q in nohole(ringp.difference(pav.buffer(.02)).simplify(.12)) if q.area>.8 and not q.buffer(-.12).is_empty]
U_=unary_union([pav,RU,allb,FP]+APRON+[Polygon(a['g']).buffer(0) for a in places_in['areas'] if a['k'] in('plaza','court','apron','concrete','slate','tile','slab','paved')]).buffer(.12); fill=[Polygon(h) for q in polys(U_) for h in q.interiors if Polygon(h).area<46]+polys(U_.buffer(1.4,join_style=2).buffer(-1.4,join_style=2).difference(U_))   # no odd scraps of grass between two pavings
fill=unary_union([q for q in fill if q.area>.25]).intersection(CAMPUS.buffer(-1.2)).buffer(.14).difference(RU.buffer(.16)).difference(allb.buffer(.02)).difference(unary_union([Polygon(a['g']).buffer(.05) for a in places_in['areas'] if a['k'] in('lawn','plaza','court','apron','concrete','slate','tile','slab','sand','pitch','paved')])).difference(PMR.buffer(3.25)).difference(unary_union([Polygon(q) for q in places_in.get('blocks',[])]))
pav=unary_union([pav,fill]).simplify(.06); pav=unary_union([p for p in polys(pav) if p.area>1.2]); prepare(pav); print('scraps paved',round(fill.area),'m2')
print('fronts',len(FRONT),'paved fronts',round(fore.area),'m2, concrete strips',len(APRON),round(sum(q.area for q in APRON)),'m2')
# ---- hostel compounds: walls, iron gates, cabins and the guard on a chair outside ----
hr_=[LineString(r['g']) for r in campR]; CW=[]; CG=[]; gbox=[]; cabs=[]
for c in places_in['compounds']:
    for g in c['gates']:
        ox,oz=g['out']; m=math.hypot(ox,oz); ox/=m; oz/=m; p=Point(g['x'],g['z'])
        if g.get('on',1):
            l=min(hr_,key=lambda q:q.distance(p)); d=l.project(p); a,b=l.interpolate(max(0,d-.6)),l.interpolate(min(l.length,d+.6)); m=math.dist((a.x,a.y),(b.x,b.y)); t=((b.x-a.x)/m,(b.y-a.y)/m)
            if t[0]*ox+t[1]*oz<0: t=(-t[0],-t[1])
            o=l.interpolate(d); n=(t[1],-t[0]); q=LineString([(o.x-n[0]*9,o.y-n[1]*9),(o.x+n[0]*9,o.y+n[1]*9)]).intersection(RU); q=min(lines(q),key=lambda v:v.distance(o)); e,f=q.coords[0],q.coords[-1]; x,z=(e[0]+f[0])/2,(e[1]+f[1])/2; hw=q.length/2+.12
        else: t=(ox,oz); n=(t[1],-t[0]); x,z=g['x'],g['z']; hw=g['w']/2
        s_=g['side']; at=lambda a,b:(x+n[0]*a*s_+t[0]*b,z+n[1]*a*s_+t[1]*b); inl=isinstance(g.get('cab'),str); far=hw+4.5 if inl else hw+1.95
        gb=Polygon([at(-hw-.55,-.9),at(far,-.9),at(far,.9),at(-hw-.55,.9)]); gbox.append(gb); h=round(math.atan2(-t[0],-t[1]),3); cab=0
        if inl: k_=at(hw+3.3,-.35); cab=[dm(k_[0]),dm(k_[1]),h,g['cab']]
        elif g.get('cab'): cab=[dm(g['cab'][0]),dm(g['cab'][1]),round(math.radians(g['cab'][2])+math.pi,3),g['cab'][3]]
        if cab:
            u=Point(cab[0]/10,cab[1]/10); w_=(math.cos(cab[2]),-math.sin(cab[2])); v_=(w_[1],-w_[0]); cp=Polygon([(u.x+w_[0]*i+v_[0]*j,u.y+w_[1]*i+v_[1]*j) for i,j in((-1.2,-1.2),(1.2,-1.2),(1.2,1.2),(-1.2,1.2))]); cabs.append(cp)
            if RU.intersection(cp).area>.05 or allb.intersection(cp).area>.05: print('  cabin touches a road or building',c['id'],round(u.x),round(u.y),round(RU.intersection(cp).area,1))
        seat=None
        for a_,b_ in [(hw+q,r_) for r_ in(1.5,1.9,2.4,1.1) for q in(1.3,1.8,2.4,.9,3)]+[(-hw-q,r_) for r_ in(1.5,2.1) for q in(1.2,2)]:
            q=at(a_,b_)
            if RU.distance(Point(q))>.62 and allb.distance(Point(q))>.6 and all(v.distance(Point(q))>.65 for v in cabs): seat=[dm(q[0]),dm(q[1]),round(h+(.35 if a_>0 else -.35)*-s_,3)]; break
        if isinstance(g.get('seat'),list): seat=[dm(g['seat'][0]),dm(g['seat'][1]),round(math.radians(g['seat'][2]),3)]
        elif g.get('seat')==0: seat=None
        elif not seat: print('  no room for a chair at',c['id'],g['x'],g['z'])
        CG.append(dict(c=c['id'],x=dm(x),z=dm(z),h=h,w=dm(hw*2),s=s_,cab=cab,inl=int(inl),seat=seat,board=g.get('board',0),arch=g.get('arch',0),num=g.get('num',''),leaf=g['leaf'],wall=c['k'],white=g.get('white',0)))
gu=unary_union(gbox+[v.buffer(.1) for v in cabs])
for c in places_in['compounds']:
    for l in c['w']:
        for q in lines(LineString(l).difference(RU.buffer(.62)).difference(FP.buffer(.35)).difference(allb.buffer(.3)).difference(gu)):
            if q.length>1.2: CW.append([c['k'],dm(c['h'])]+flat(q.simplify(.05).coords))
SOLID=unary_union([LineString([(q[i]/10,q[i+1]/10) for i in range(2,len(q)-1,2)]).buffer(.25) for q in CW]+gbox+cabs+[Point(g['seat'][0]/10,g['seat'][1]/10).buffer(.55) for g in CG if g['seat']]+[Polygon(q) for q in places_in.get('blocks',[])]+[Point(q[0],q[1]).buffer(q[2]) for q in places_in.get('rounds',[])]); prepare(SOLID)
# ---- cycle stands: a 4.4 by 2.1 m strip of free ground along the nearest road ----
STD=[]; nz_=unary_union([Polygon(n['g']).buffer(1.2) for n in places_in['nets']]); hs_=[LineString(r['g']) for r in campR]
for nm,x0,z0 in places_in.get('stands',[]):
    best=None
    for R_ in [k*1.2 for k in range(0,26)]:
        for t_ in range(1 if R_==0 else 18):
            a_=t_/18*2*math.pi; x,z=x0+math.cos(a_)*R_,z0+math.sin(a_)*R_; p=Point(x,z); d_=RU.distance(p)
            if not 1.9<d_<6: continue
            l=min(hs_,key=lambda q:q.distance(p)); k_=l.project(p); a,b=l.interpolate(max(0,k_-1)),l.interpolate(min(l.length,k_+1)); q=l.interpolate(k_); m=math.dist((a.x,a.y),(b.x,b.y)) or 1; u=((b.x-a.x)/m,(b.y-a.y)/m); n=(-u[1],u[0])
            if (q.x-x)*n[0]+(q.y-z)*n[1]<0: n=(-n[0],-n[1])
            rc=Polygon([(x+u[0]*i*2.2+n[0]*j*1.05,z+u[1]*i*2.2+n[1]*j*1.05) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
            if RU.distance(rc)<.55 or allb.distance(rc)<.9 or SOLID.distance(rc)<.7 or nz_.intersects(rc) or not CAMPUS.contains(rc): continue
            best=(x,z,math.atan2(-n[0],-n[1]),rc); break
        if best: break
    if best: STD.append([nm,dm(best[0]),dm(best[1]),round(best[2],3)]); SOLID=SOLID.union(best[3].buffer(.35))
    else: print('  no room for a stand at',nm)
prepare(SOLID); print('cycle stands',len(STD),[(s[0],s[1]/10,s[2]/10) for s in STD])
print('compound walls',len(CW),'m',round(sum(LineString([(q[i],q[i+1]) for i in range(2,len(q)-1,2)]).length for q in CW)/10),'gates',[(g['c'],g['x']/10,g['z']/10,g['w']/10,round(g['h'],2),bool(g['seat'])) for g in CG])
def cells(g,n=180):
    out=[]
    x0,z0,x1,z1=g.bounds
    x=math.floor(x0/n)*n
    while x<x1:
        z=math.floor(z0/n)*n
        while z<z1:
            for p in polys(g.intersection(box(x,z,x+n,z+n))):
                if p.area>.5: out.append([flat(p.exterior.coords[:-1])]+[flat(h.coords[:-1]) for h in p.interiors])
            z+=n
        x+=n
    return out
kerb=[]
KZ=CAMPUS.buffer(2)
main_city=unary_union([buf(r) for r in roads if r['k'] in('primary','secondary','tertiary')])
for l in lines(RU.boundary):
    for s in lines(l.intersection(KZ)): 
        if s.length>1.2: kerb.append([1]+flat(s.simplify(.08).coords))
    for s in lines(l.difference(KZ).intersection(main_city.buffer(.6))):
        if s.length>3 and W.buffer(-2).contains(s): kerb.append([0]+flat(s.simplify(.15).coords))
marks=[]
for r in roads:
    l=LineString(r['g']).intersection(W)
    for s in lines(l):
        if r['k']=='primary': marks+= [[1]+flat(o.coords) for off in(-1.75,1.75) for o in lines(s.offset_curve(off))]; marks+=[[0]+flat(o.coords) for off in(-4.8,4.8) for o in lines(s.offset_curve(off))]
        elif r['k'] in('secondary','tertiary'): marks.append([1]+flat(s.coords))
        elif r['c'] and r.get('q',0)==2 and s.length>60: marks.append([1]+flat(s.coords))
marks=[m for m in marks if len(m)>=5]
# routing graph
nid={};N=[];WY=[]
for r in roads+[dict(id='',k='primary',w=9.5,g=d['g'],c=False,n='JLN Marg Flyover',o=1) for d in decks]:
    ix=[]
    for p in r['g']:
        k=(round(p[0],1),round(p[1],1))
        if k not in nid: nid[k]=len(N); N.append(k)
        ix.append(nid[k])
    WY.append([{'primary':3,'secondary':2,'tertiary':2,'residential':1,'service':1}.get(r['k'],0 if r['k'] in('footway','path','pedestrian') else 1),dm(r['w']),1 if r['c'] else 0,r['n'] or '',ix])

# ---- junctions: guards, crossings and speed humps ----
from collections import Counter
adj=defaultdict(set); wn={}
for r in hard:
    if not r['c'] or r['w']<3.5: continue
    ks=[nid[(round(p[0],1),round(p[1],1))] for p in r['g']]
    for a,b in zip(ks,ks[1:]):
        if a!=b: adj[a].add(b); adj[b].add(a); wn[(a,b)]=wn[(b,a)]=r['w']
jn=[k for k in adj if len(adj[k])>=3]; J=[]
for k in jn:                                      # nodes of one physical junction are close together
    for c in J:
        if any(math.dist(N[k],N[q])<17 for q in c): c.append(k); break
    else: J.append([k])
CROSS=[]; GUARD=[]; campus_hard=unary_union([buf(r) for r in campR]); prepare(campus_hard)
def walk(k,b,d,inside):                           # follow a road from a junction for d metres
    a=k; p=N[a]; left=d
    while True:
        q=N[b]; L=math.dist(p,q)
        if L>=left: t=left/L; return (p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,math.atan2(q[1]-p[1],q[0]-p[0]))
        left-=L; nx=[n for n in adj[b] if n!=a]
        if len(nx)!=1 or b in inside: return None
        a,b,p=b,nx[0],q
CROSSP=[]
for ci,c in enumerate(J):
    cx=sum(N[k][0] for k in c)/len(c); cz=sum(N[k][1] for k in c)/len(c); arms=[(k,b) for k in c for b in adj[k] if b not in c]
    big=max(wn[a] for a in arms) if arms else 0
    if len(arms)<3: continue
    for n,(k,b) in enumerate(arms):
        w=wn[(k,b)]
        if w<4: continue
        q=walk(k,b,10 if w>5 else 8,c)
        if q and PMR.distance(Point(q[0],q[1]))<11.5: q=walk(k,b,20,c)       # crossings keep clear of the roundabout
        if q and PMR.distance(Point(q[0],q[1]))<11.5: q=None
        if q and all(math.dist(q[:2],o)>7 for o in CROSSP) and RU.contains(Point(q[0],q[1])): CROSSP.append(q[:2]); CROSS.append([dm(q[0]),dm(q[1]),round(q[2],3),dm(w),0])
        q=walk(k,b,25,c) if w>5 and n%2==ci%2 else None
        if q and all(math.dist(q[:2],o)>9 for o in CROSSP) and RU.contains(Point(q[0],q[1])): CROSSP.append(q[:2]); CROSS.append([dm(q[0]),dm(q[1]),round(q[2],3),dm(w),1])
    best=None                                     # guard: on the pavement at a corner, facing the middle
    for R0 in(5,5.8,6.5,7.5,8.5,9.5,11,12.5,14):
        for t in range(24):
            a=t/24*2*math.pi+ci; x,z=cx+math.cos(a)*R0,cz+math.sin(a)*R0; d=RU.distance(Point(x,z)); 
            if d<.9 or d>2.6 or allb.distance(Point(x,z))<1.2: continue
            sc=abs(d-1.4)+R0*.15
            if best is None or sc<best[0]: best=(sc,x,z)
        if best: break
    if best: GUARD.append([dm(best[1]),dm(best[2]),round(math.atan2(-(cx-best[1]),-(cz-best[2])),3),len(arms) if big>5 else 2])
gz=[[-552,-252,'main'],[-552,-217,'main'],[-586,-256,'main']]
for x,z,_ in gz: GUARD.append([dm(x),dm(z),round(math.atan2(-(-569-x),-(-234-z)),3),4])
for g in gates[1:]:
    if g['t']=='shut': continue
    a=math.radians(g['r']); GUARD.append([dm(g['x']+math.cos(a)*(g['w']/2-1)),dm(g['z']+math.sin(a)*(g['w']/2-1)),round(a+1.57,3),4])
for g in GUARD:                                      # nobody stands in the road or in a gateway
    x,z=g[0]/10,g[1]/10
    if RU.distance(Point(x,z))<.6 or SOLID.distance(Point(x,z))<.4:
        c=[(x+math.cos(t)*r_,z+math.sin(t)*r_) for r_ in(1,2,3,4,5,6) for t in [k*math.pi/12 for k in range(24)]]; c=[q for q in c if RU.distance(Point(q))>.9 and allb.distance(Point(q))>.8 and SOLID.distance(Point(q))>.45 and all(abs(math.dist(q,(e_['x'],e_['z']))-e_.get('w',10)/2-.8)>1.7 for e_ in places_in['gates'][1:])]
        if c: q=c[0]; g[0],g[1]=dm(q[0]),dm(q[1])
print('junctions',len(J),'guards',len(GUARD),'crossings',len(CROSS))
EDGE=[]                                           # thin white edge line along the main campus road
for r in campR:
    if r['n']!='MNIT main road': continue
    for off in(-1,1):
        o=LineString(r['g']).offset_curve(off*(r['w']/2-.22))
        for l in lines(o.intersection(RU.buffer(-.12))):
            if l.length>6: EDGE.append([2]+flat(l.simplify(.05).coords))
junz=unary_union([Point(sum(N[k][0] for k in c)/len(c),sum(N[k][1] for k in c)/len(c)).buffer(11) for c in J]+[PMR.buffer(13)]); prepare(junz)
marks=[[m[0]]+flat(l.coords) for m in marks+EDGE for l in lines(LineString([(m[i]/10,m[i+1]/10) for i in range(1,len(m),2)]).difference(junz)) if l.length>3]

# ---- ground areas ----
AREA=[]
def area(kind,ring): AREA.append([kind]+flat(ring))
for e in ways:
    t=e['t']
    if 'building' in t or len(e['g'])<4: continue
    k=None
    if t.get('landuse')=='forest' or t.get('natural') in('wood',): k='forest'
    elif t.get('natural')=='scrub': k='scrub'
    elif t.get('landuse')=='grass' or t.get('leisure') in('garden','park') : k='grass'
    elif t.get('natural')=='sand': k='sand'
    elif t.get('leisure')=='pitch' and e['i']!='w1421920203': k='pitch'
    elif t.get('leisure')=='playground': k='pitch'
    elif t.get('amenity') in('parking','bicycle_parking','motorcycle_parking'): k='paved'
    if k and Polygon(e['g']).buffer(0).intersects(W):
        for p in polys(Polygon(e['g']).buffer(0).intersection(W)): area(k,p.exterior.coords[:-1])
SOLIDB=unary_union([b['p'] for b in B if b['s']!='canopy']).buffer(.05)
for a in places_in['areas']:
    if a['k'] in('court','plaza','apron','concrete','slate','tile','paved','slab'):
        for q in polys(Polygon(a['g']).buffer(0).difference(RU.buffer(.12)).difference(SOLIDB).difference(Polygon(a['minus']).buffer(0) if 'minus' in a else Polygon())): # paving runs on under an open shed
            if q.area>3 and not q.interiors: area(a['k'],q.exterior.coords[:-1])
            elif q.area>3:                      # split a ring so it needs no holes
                x0,z0,x1,z1=q.bounds; mx=q.interiors[0].centroid.x
                for h in(box(x0,z0,mx,z1),box(mx,z0,x1,z1)):
                    for r_ in polys(q.intersection(h)):
                        if r_.area>1: area(a['k'],r_.exterior.coords[:-1])
    else: area(a['k'],a['g'])

for q in APRON: area('concrete',q.exterior.coords[:-1])

# ---- campus wall and gates ----
def gw(g):
    if g.get('w0'): x_,z_,t_=g['w0']; a=math.radians(t_); h=g['w']/2+5.2; return LineString([(x_-math.cos(a)*h,z_-math.sin(a)*h),(x_+math.cos(a)*h,z_+math.sin(a)*h)]).buffer(1.2,cap_style='flat')
    a=math.radians(g['r']); h=g['w']/2+(1.45 if g['t']=='plain' else .35); return LineString([(g['x']-math.cos(a)*h,g['z']-math.sin(a)*h),(g['x']+math.cos(a)*h,g['z']+math.sin(a)*h)]).buffer(1.2,cap_style='flat')
cut=unary_union([gw(g) for g in gates[1:]]+[MGZ]); wall=[flat(q.coords) for q in lines(linemerge(lines(RING.difference(cut).difference(allb.buffer(-.15))))) if q.length>.3]+[flat(l.coords) for q in WRET for l in lines(LineString(q).difference(RU.buffer(.55))) if l.length>.5]
gaps=[q for q in lines(RING.difference(unary_union([LineString([(l[i]/10,l[i+1]/10) for i in range(0,len(l),2)]).buffer(.25) for l in wall])).difference(cut.buffer(.1)).difference(allb.buffer(.1))) if q.length>.6]
print('campus wall',len(wall),'pieces',round(sum(LineString([(l[i]/10,l[i+1]/10) for i in range(0,len(l),2)]).length for l in wall)),'m, open gaps',[(round(q.length,1),round(q.coords[0][0]),round(q.coords[0][1])) for q in gaps])

# ---- trees: mapped trees, tree rows, then avenue and woodland planting ----
NEEM,ASHOKA,ACACIA,BROAD,PALM,GULMOHAR,SHRUB,BUSH=range(8)
T=[]; occupied=defaultdict(list)
clear=unary_union([RU.buffer(1.3),allb.buffer(2.2),pav.buffer(.2)]+[Polygon(a['g']).buffer(1) for a in places_in['areas'] if a['k'] in('pitch','court','paved','plaza','apron','concrete','slate','tile','sand','slab')]+[Point(g['x'],g['z']).buffer(12) for g in gates]+[Polygon([(c[0]/10+math.cos(t)*4,c[1]/10+math.sin(t)*4) for t in(0,1.57,3.14,4.71)]) for c in GUARD]+[Point(c[0],c[1]).buffer(c[2]) for c in places_in['clear']]+[Polygon(n['g']).buffer(1.6) for n in places_in['nets']]+[SOLID.buffer(.9)]+[LineString(d['g']).buffer(7) for d in decks]+OPEN); prepare(clear)
def ok(x,z,gap):
    if clear.contains(Point(x,z)) or not W.contains(Point(x,z)): return False
    cx,cz=int(x//8),int(z//8)
    for i in(-1,0,1):
        for j in(-1,0,1):
            for (a,b) in occupied[(cx+i,cz+j)]:
                if (a-x)**2+(b-z)**2<gap*gap: return False
    return True
def tree(x,z,k,s,gap=3.2):
    if not ok(x,z,gap): return False
    occupied[(int(x//8),int(z//8))].append((x,z)); T.append((x,z,k,s)); return True
for x,z,k,s in places_in.get('trees',[]): occupied[(int(x//8),int(z//8))].append((x,z)); T.append((x,z,k,s))
for e in osm:
    if e['t'].get('natural')=='tree' and e['i'][0]=='n': tree(*e['p'],random.choice([NEEM,NEEM,BROAD,ACACIA]),random.uniform(.8,1.15),2)
    if e['t'].get('natural')=='tree_row':
        l=LineString(e['g'])
        for i in range(int(l.length/7)): p=l.interpolate(i*7); tree(p.x,p.y,NEEM,random.uniform(.8,1.1))
sp=lambda c:random.choices([NEEM,ACACIA,BROAD,GULMOHAR,ASHOKA],c)[0]
for r in campR:                                    # avenue trees both sides
    l=LineString(r['g'])
    if l.length<25: continue
    for off in(-1,1):
        o=l.offset_curve(off*(r['w']/2+3.6)); step=11
        for s in lines(o):
            k=random.choice([NEEM,NEEM,BROAD]) ; d=random.uniform(0,6)
            while d<s.length:
                p=s.interpolate(d)
                if random.random()<.72: tree(p.x+random.uniform(-.6,.6),p.y+random.uniform(-.6,.6),k if random.random()<.8 else sp([2,1,2,1,1]),random.uniform(.9,1.45),5)
                d+=step*random.uniform(.8,1.25)
def scatter(poly,gap,n,mix,sm=(.7,1.15)):
    x0,z0,x1,z1=poly.bounds; prepare(poly); c=0
    for _ in range(int(n)):
        x,z=random.uniform(x0,x1),random.uniform(z0,z1)
        if poly.contains(Point(x,z)): c+=tree(x,z,sp(mix),random.uniform(*sm),gap)
    return c
for e in ways:
    t=e['t']
    if (t.get('landuse')=='forest' or t.get('natural')=='wood') and len(e['g'])>3:
        p=Polygon(e['g']).buffer(0).intersection(W)
        for q in polys(p): scatter(q,6.2,q.area/16,[2,7,2,0,0],(.65,1.05))
    if t.get('leisure') in('garden','park') and len(e['g'])>3:
        for q in polys(Polygon(e['g']).buffer(0).intersection(W)): scatter(q,8,q.area/60,[3,1,3,2,1])
fields=unary_union([Polygon(a['g']).buffer(0) for a in places_in['areas'] if a['k']!='grass'])
for g in FIX['woods']:                             # thick acacia and neem cover seen on satellite
    p=Polygon(g).buffer(0).intersection(CAMPUS).difference(fields.buffer(2))
    for q in polys(p): scatter(q,4.9,q.area/7,[4,8,2,.3,.1],(.62,1.12)); area('scrub',q.exterior.coords[:-1])
hostel=unary_union([b['p'].buffer(14) for b in B if CAMPUS.contains(b['p'].centroid)])
scatter(hostel.intersection(CAMPUS).difference(fields.buffer(2)),6.4,9000,[5,3,4,.9,.9],(.62,1.15))
scatter(CAMPUS.difference(fields.buffer(3)),7.0,9500,[4,5,3,.7,.4],(.7,1.3))
def bushes(poly,gap,n,flower):
    x0,z0,x1,z1=poly.bounds; prepare(poly)
    for _ in range(n):
        x,z=random.uniform(x0,x1),random.uniform(z0,z1)
        if poly.contains(Point(x,z)): tree(x,z,SHRUB if random.random()<flower else BUSH,random.uniform(.6,1.3),gap)
bushes(CAMPUS.difference(fields.buffer(2)),3.4,5200,.10)
scatter(W.difference(CAMPUS.buffer(3)),12,5200,[5,2,4,1,1])
for a in places_in['palms']:
    l=LineString(a['g'])
    for i in range(int(l.length/a['step'])+1): p=l.interpolate(i*a['step']); tree(p.x,p.y,a.get('k',PALM),random.uniform(.9,1.1),2.4)
# hedges
hed=[flat(l.coords) for h in places_in['hedges'] for l in lines(LineString(h).difference(RU.buffer(.7)).difference(allb.buffer(.4)).difference(SOLID.buffer(.3))) if l.length>1.5]

# ---- street lamps, benches, parked bikes ----
L=[];used=[]; GWAY=unary_union([Polygon([(g['x']+math.cos(a)*i*(g['w']/2+2)-math.sin(a)*j*9,g['z']+math.sin(a)*i*(g['w']/2+2)+math.cos(a)*j*9) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]) for g in gates[1:] for a in[math.radians(g['r'])]]); prepare(GWAY)
for r in campR:
    l=LineString(r['g'])
    if l.length<20: continue
    o=l.offset_curve(r['w']/2+.75)
    for s in lines(o):
        d=9
        while d<s.length:
            p=s.interpolate(d); q=l.interpolate(l.project(p))
            if allb.distance(p)>.4 and SOLID.distance(p)>.35 and RU.distance(p)>.35 and not GWAY.contains(p) and all((p.x-a)**2+(p.y-b)**2>400 for a,b in used):
                used.append((p.x,p.y)); L+= [dm(p.x),dm(p.y),int(round(math.degrees(math.atan2(q.x-p.x,q.y-p.y))))]
            d+=27

# ---- things that stand about: each one is checked against roads, buildings and courts ----
solid=unary_union([allb,SOLID]+[Polygon(n['g']).buffer(.6) for n in places_in['nets']]); prepare(solid)
def free(x,z,rad,road): p=Point(x,z); return RU.distance(p)>road and solid.distance(p)>rad
def settle(x,z,rad,road):                          # nearest free spot within 9 m, or None
    for R_ in(0,1,2,3,4.5,6,7.5,9):
        for t in range(1 if R_==0 else 20):
            a=t/20*2*math.pi; q=(x+math.cos(a)*R_,z+math.sin(a)*R_)
            if free(*q,rad,road): return q
VEH=[]; lostv=0; inside_ok=unary_union([b['p'] for b in B if b['s']=='canopy']); wallb=unary_union([SOLID]+[b['p'] for b in B if b['s']!='canopy']+[Polygon(n['g']).buffer(.6) for n in places_in['nets']]); prepare(wallb)
for p in places_in['parking']:                      # cars, scooters and cycles
    r_=-math.radians(p['r']); C_,S_=math.cos(r_),math.sin(r_); sp_={'car':2.7,'moto':.95}.get(p['k'],.72); rs_=6 if p['k']=='car' else 2.6; hl={'car':2.5,'moto':1.15}.get(p['k'],1.0)
    for j in range(p['rows']):
        for i in range(p['n']):
            if random.random()<.16: continue
            a=(i-(p['n']-1)/2)*sp_; b=(j-(p['rows']-1)/2)*rs_; x=p['x']+a*C_+b*S_; z=p['z']-a*S_+b*C_; l=LineString([(x-S_*hl,z-C_*hl),(x+S_*hl,z+C_*hl)])
            if RU.distance(l)<.45 or wallb.distance(l)<.35: lostv+=1; continue
            k=p['k']; k={'car':'suv' if random.random()<.4 else 'car','moto':'scoot' if random.random()<.45 else 'moto'}.get(k,k); VEH.append([k,dm(x),dm(z),round(r_+random.uniform(-.05,.05)+(math.pi if random.random()<.2 else 0),2)])
print('parked',len(VEH),'left out because of a road or wall',lostv)
BEN=[[dm(q[0]),dm(q[1]),b[2]] for b in places_in['benches'] for q in [settle(b[0],b[1],1.1,1.2)] if q]
GRP=[[dm(q[0]),dm(q[1])] for g in places_in['groups'] for q in [settle(g[0],g[1],1.3,1.2)] if q]
CON=[[dm(q[0]),dm(q[1])] for g in places_in['cones'] for q in [settle(g[0],g[1],.4,.5)] if q]
# dogs: the hand-placed ones, then one, two or three together about every 100 m near the roads and buildings of the whole campus
hard_=unary_union([Polygon(a['g']).buffer(0) for a in places_in['areas'] if a['k'] in('court','paved','plaza','apron','concrete','slate','tile')]+[pav]); prepare(hard_); rd=random.Random(11); DOG=[]; near_=unary_union([buf(r,16) for r in campR]+[b['p'].buffer(12) for b in B if CAMPUS.contains(b['p'].centroid)]); prepare(near_)
netz=unary_union([Polygon(n['g']).buffer(1.5) for n in places_in['nets']]); CI=CAMPUS.buffer(-9); prepare(CI)
def dog(x,z):
    q=settle(x,z,.7,1.1)
    if not q or not CI.contains(Point(q)) or any(math.dist(q,(d[0]/10,d[1]/10))<1.3 for d in DOG): return False
    DOG.append([dm(q[0]),dm(q[1]),int(hard_.contains(Point(q)))]); return True
for g in places_in['dogs']: dog(*g)
x0,z0,x1,z1=CAMPUS.bounds; nd=len(DOG)
for i in range(int((x1-x0)/104)+1):
    for j in range(int((z1-z0)/104)+1):
        for _ in range(14):
            x,z=x0+104*i+rd.uniform(8,96),z0+104*j+rd.uniform(8,96); p=Point(x,z)
            if not CI.contains(p) or not near_.contains(p) or netz.contains(p) or any(math.dist((x,z),(d[0]/10,d[1]/10))<34 for d in DOG): continue
            for k in range(rd.choice([1,1,2,2,3])): dog(x+rd.uniform(-3.4,3.4)*min(k,1),z+rd.uniform(-3.4,3.4)*min(k,1))
            break
print('dogs',nd,'by hand,',len(DOG),'in all,',sum(d[2] for d in DOG),'on paving')
SPT={}
for nm,x,z,tx,tz in places_in.get('spots',[]):
    q=settle(x,z,.55,.7)
    if q: SPT[nm]=[dm(q[0]),dm(q[1]),round(math.atan2(-(tx-q[0]),-(tz-q[1])),3)]
    else: print('  no room to stand at',nm)
POT=[]
for g in places_in['pots']:
    l=LineString(g); n=max(1,round(l.length/3.4))
    for i in range(n+1):
        p=l.interpolate(l.length*i/n); q=settle(p.x,p.y,.5,.55)
        if q and math.dist(q,(p.x,p.y))<3.2 and all(math.dist(q,(o[0]/10,o[1]/10))>1.4 for o in POT): POT.append([dm(q[0]),dm(q[1])])
print('benches',len(BEN),'groups',len(GRP),'cones',len(CON),'pots',len(POT))
NET=[]                                              # net fences with a 3 m way in
for n in places_in['nets']:
    g=n['g']; run=[]
    for i in range(len(g)):
        a,b=g[i],g[(i+1)%len(g)]
        if i==n['way']:
            L_=math.dist(a,b); u=((b[0]-a[0])/L_,(b[1]-a[1])/L_); m1=(a[0]+u[0]*(L_/2-1.6),a[1]+u[1]*(L_/2-1.6)); m2=(a[0]+u[0]*(L_/2+1.6),a[1]+u[1]*(L_/2+1.6)); first=run+[a,m1]; run=[m2]
        else: run.append(a)
    NET.append([dm(n['h'])]+flat(run+first))
PO=[]
for l in FIX['poles']:
    L_=LineString(l); n=max(2,round(L_.length/31)); run=[]
    for i in range(n+1):
        p=L_.interpolate(L_.length*i/n); q=None
        for off in(0,1,-1,2,-2,3,-3,4.5,-4.5):
            a=L_.interpolate(max(0,L_.length*i/n-.5)); b=L_.interpolate(min(L_.length,L_.length*i/n+.5)); d=math.dist((a.x,a.y),(b.x,b.y)) or 1; c=Point(p.x-(b.y-a.y)/d*off,p.y+(b.x-a.x)/d*off)
            if RU.distance(c)>.7 and allb.distance(c)>1 and SOLID.distance(c)>.4: q=c; break
        if q: run+=[dm(q.x),dm(q.y)]
    if len(run)>=4: PO.append(run)
SW=[flat(l.coords) for g in FIX['stone_walls'] for l in lines(LineString(g).difference(RU.buffer(.6)).difference(allb.buffer(.6))) if l.length>3]

# ---- places: snap each to its building, find the closest road point and heading ----
hl=[LineString(r['g']) for r in hard if r['c']]; tr=STRtree(hl); P=[]
bb=defaultdict(list)
for b in B: bb[b['i']].append(b['p'])
for p in places_in['places']:
    if 'b' in p:
        g=unary_union([q for i in p['b'] for q in bb[i]]); assert not g.is_empty,p; c=g.representative_point() if not g.contains(g.centroid) else g.centroid
        x,z=p.get('at',(c.x,c.y)); ref=g
    else:
        x,z=p['x'],p['z']
        if p['id'] in('staff-gate','south-gate','back-gate'): x,z=mv((x,z))
        ref=Point(x,z)
    na=Point(p['acc']) if 'acc' in p else ref; l=hl[tr.nearest(na)]; d=l.project(na if na.geom_type=='Point' else na.centroid); a=l.interpolate(d)
    if allb.buffer(.8).contains(a): a=nearest_points(RU.buffer(-1.3).difference(allb.buffer(1.6)),ref)[0]
    q=dict(id=p['id'],n=p['n'],l=p.get('l',p['n']),k=p['k'],x=round(x,1),z=round(z,1),ax=round(a.x,1),az=round(a.y,1),h=round(math.atan2(x-a.x,z-a.y),2),r=p.get('r',round(max(24,min(70,ref.distance(a)+14 if ref.geom_type!='Point' else 24)))),f=p.get('f',''),s=p.get('s','google'),c=p.get('c',2))
    # board: just off the road between road and building
    dx,dz=x-a.x,z-a.y; m=math.hypot(dx,dz) or 1
    if p.get('board',1) and m>4.4:
        for off in(3.9,4.6,5.4,6.4,7.5,9):
            bx,bz=a.x+dx/m*off,a.y+dz/m*off
            u_=(-dz/m*1.35,dx/m*1.35)
            if all(RU.distance(Point(bx+u_[0]*k_,bz+u_[1]*k_))>.6 and allb.distance(Point(bx+u_[0]*k_,bz+u_[1]*k_))>.4 and SOLID.distance(Point(bx+u_[0]*k_,bz+u_[1]*k_))>.3 for k_ in(-1,0,1)): q['bx'],q['bz']=round(bx,1),round(bz,1); break
    P.append(q)
BD=[]                                               # two name boards never stand in front of each other
for q in P:
    if 'bx' not in q: continue
    if any(math.dist((q['bx'],q['bz']),o)<3.6 for o in BD):
        l=hl[tr.nearest(Point(q['bx'],q['bz']))]; d=l.project(Point(q['bx'],q['bz'])); a=l.interpolate(d); off=(q['bx']-a.x,q['bz']-a.y); done=0
        for sh in (4,-4,6,-6,8,-8,11,-11):
            if not 0<d+sh<l.length: continue
            e=l.interpolate(d+sh); c=(e.x+off[0],e.y+off[1])
            if RU.distance(Point(c))>1.6 and allb.distance(Point(c))>1.4 and SOLID.distance(Point(c))>1.2 and all(math.dist(c,o)>=3.6 for o in BD): q['bx'],q['bz']=round(c[0],1),round(c[1],1); done=1; break
        if not done: del q['bx'],q['bz']; continue
    BD.append((q['bx'],q['bz']))
STARTS=[]
for q in places_in['starts']:                       # start points sit on the nearest campus road, facing the given way along it
    l=hl[tr.nearest(Point(q[2],q[3]))]; d=min(max(l.project(Point(q[2],q[3])),1),l.length-1); a=l.interpolate(d); b=l.interpolate(min(l.length,d+.5)); c=l.interpolate(max(0,d-.5)); h=math.atan2(-(b.x-c.x),-(b.y-c.y)); w_=math.radians(q[4])
    if math.cos(h-w_)<0: h+=math.pi
    STARTS.append([q[0],q[1],round(a.x,1),round(a.y,1),round(h,2)])
out=dict(bounds=[-1080,-1060,1180,1030],campus=flat(CAMPUS.exterior.coords[:-1]),
 b=[[b['i'],b['s'],b['f'],1 if CAMPUS.contains(b['p'].centroid) else 0,b['src'],b['fh'] or 0,b.get('r',0),flat(b['p'].exterior.coords[:-1])]+[flat(h.coords[:-1]) for h in b['p'].interiors] for b in B],
 road=cells(RU),pav=cells(pav),kerb=kerb,marks=marks,nodes=[dm(v) for p in N for v in p],ways=WY,decks=[[dm(d['w'])]+flat(d['g']) for d in decks],
 area=AREA,wall=wall,fronts={p['id']:[dm(v[1]),dm(v[2]),v[3],dm(v[0]),dm(v[4])] for p in places_in['places'] for v in [max([FRONT[i] for i in p.get('b',[]) if i in FRONT],key=lambda v:v[0],default=None)] if v},gates=gates,trees=[v for t in T for v in(dm(t[0]),dm(t[1]),t[2],int(t[3]*100))],hedges=hed,lamps=L,places=P,
 cross=CROSS,guards=GUARD,poles=PO,swalls=SW,dogs=DOG,cwalls=CW,cgates=CG,courts=places_in['courts'],parked=VEH,benches=BEN,groups=GRP,cones=CON,pots=POT,nets=NET,mv={k:MV[k] for k in('w1421920109','w1066413482','r5381977','w361514403','r5381880') if k in MV},starts=STARTS,stands=STD,spots=SPT,attribution='© OpenStreetMap contributors and Overture Maps Foundation (Google Open Buildings, Microsoft), ODbL 1.0')
json.dump(out,open(f'{R}/public/data/world.json','w'),separators=(',',':'),ensure_ascii=False)
print('buildings',len(B),'campus',sum(CAMPUS.contains(b['p'].centroid) for b in B),'trees',len(T),'lamps',len(L)//3,'places',len(P),'kerb',len(kerb),'wall',len(wall),'campus ha',round(CAMPUS.area/1e4,1),'KB',os.path.getsize(f'{R}/public/data/world.json')//1024)
