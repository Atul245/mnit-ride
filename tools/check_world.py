"""Checks that nothing stands on a road: buildings, parked vehicles, pots, lamps, trees, guards, fences. Run after build_world.py."""
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import json,math
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
from shapely import prepare
W=json.load(open('public/data/world.json')); R=lambda f,a=0:[(f[i]/10,f[i+1]/10) for i in range(a,len(f)-1,2)]
road=unary_union([Polygon(R(c[0]),[R(h) for h in c[1:]]).buffer(.01) for c in W['road']]); prepare(road)
B=[(b[0],b[1],b[3],Polygon(R(b[7]),[R(h) for h in b[8:]]).buffer(0)) for b in W['b']]
bad=[(i,s,round(p.centroid.x),round(p.centroid.y),round(p.intersection(road).area,1)) for i,s,c,p in B if c and p.intersection(road).area>.3]; badt=sum(1 for i,s,c,p in B if not c and p.intersection(road).area>.3)
gap=sorted((round(p.distance(road),2),i,round(p.centroid.x),round(p.centroid.y)) for i,s,c,p in B if c)[:6]
print('campus buildings on road',bad,'town',badt,'smallest gaps',gap)
N=W['nodes']; thru=[]
allc=unary_union([p for i,s,c,p in B if s!='canopy']); prepare(allc)
for w in W['ways']:
    l=LineString([(N[2*k]/10,N[2*k+1]/10) for k in w[4]]); x=l.intersection(allc).length
    if x>1: thru.append((w[3],w[0],w[2],round(x,1),[round(v) for v in l.centroid.coords[0]]))
print('lines through buildings',len(thru),[t for t in thru if t[2]])
for k,r in(('parked',0),('benches',.9),('groups',.3),('dogs',.5),('cones',.17),('pots',.3)):
    L=W[k]; n=0
    for q in L:
        x,z=(q[1],q[2]) if k=='parked' else (q[0],q[1]); n+=road.distance(Point(x/10,z/10))<r+1e-6
    print(k,len(L),'on road',n)
L=W['lamps']; print('lamps on road',sum(road.distance(Point(L[i]/10,L[i+1]/10))<.2 for i in range(0,len(L),3)),'boards',sum(road.distance(Point(p['bx'],p['bz']))<.6 for p in W['places'] if 'bx' in p),'poles',sum(road.distance(Point(*q))<.4 for l in W['poles'] for q in R(l)),'guards',sum(road.distance(Point(g[0]/10,g[1]/10))<.4 for g in W['guards']),'hedges',sum(LineString(R(h)).distance(road)<.3 for h in W['hedges']),'walls',sum(LineString(R(h)).distance(road)<.2 for h in W['wall']+W['swalls']),'trees',sum(road.distance(Point(W['trees'][i]/10,W['trees'][i+1]/10))<.8 for i in range(0,len(W['trees']),4)),'nets',sum(LineString(R(n,1)).distance(road)<.3 for n in W['nets']))
print('compound walls on road',sum(LineString(R(q,2)).distance(road)<.5 for q in W['cwalls']),'gate chairs on road',sum(road.distance(Point(g['seat'][0]/10,g['seat'][1]/10))<.6 for g in W['cgates'] if g['seat']),'gates without a chair',sum(not g['seat'] for g in W['cgates']))
wd=sorted(w[1]/10 for w in W['ways'] if w[2] and w[0]>0); print('campus road widths',wd[0],wd[len(wd)//2],wd[-1])
SA=[(s[0],s[1]/10,s[2]/10,s[3]) for s in W['stands']]; st=lambda x,z,h:Polygon([(x+a*math.cos(h)+b*math.sin(h),z-a*math.sin(h)+b*math.cos(h)) for a,b in((-2.2,-1),(2.4,-1),(2.4,1.1),(-2.2,1.1))])
print('cycle stands',len(SA),'on road',[n for n,x,z,h in SA if st(x,z,h).distance(road)<.15],'in buildings',[n for n,x,z,h in SA if st(x,z,h).distance(allc)<.15]); print('story spots in buildings',[k for k,v in W['spots'].items() if allc.distance(Point(v[0]/10,v[1]/10))<.5])
