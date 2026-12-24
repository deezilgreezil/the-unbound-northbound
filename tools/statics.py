"""Original hard-surface props: guns, smithy, gin house machinery, Root growths. One painted atlas per set."""
import sys,json,math,numpy as np,bl,glb,paint as pt,fabrics as fb,bmesh,bpy
from bl import *; from garments import box,torus,cyl,fixn; from chars import tube
OUT='/root/work/out/world'; rng=np.random.default_rng(7); V3=Vector
def J_(obs,name): bl.sel(*obs); (bpy.ops.object.join() if len(obs)>1 else None); obs[0].name=name; return obs[0]
def lathe(prof,n=20,axis='z',loc=(0,0,0)):
    V=[];F=[]
    for r,z in prof:
        for j in range(n): a=2*math.pi*j/n; V.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(len(prof)-1):
        for j in range(n): k=(j+1)%n; F.append([i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j])
    F.append(list(range(n))[::-1]); F.append([(len(prof)-1)*n+j for j in range(n)]); o=bl.mesh('l',V,F)
    if axis=='y': o.data.transform(Matrix.Rotation(-math.pi/2,4,'X'))
    if axis=='x': o.data.transform(Matrix.Rotation(math.pi/2,4,'Y'))
    o.data.transform(Matrix.Translation(loc)); fixn(o); return o
def extrude(poly,w,bev=.002,plane='yz',x=0):
    """2D outline (a,b) in the yz plane, extruded along x"""
    n=len(poly); V=[(x-w/2,p[0],p[1]) for p in poly]+[(x+w/2,p[0],p[1]) for p in poly]; F=[list(range(n)),[i+n for i in range(n)][::-1]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]; o=bl.mesh('e',V,F); fixn(o)
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=2; m.limit_method='ANGLE'; m.angle_limit=.6; bl.apply(o)
    return o
# Blender axes here: barrel along -y (forward), up z.  exported to three as +z forward, y up
def revolver():
    s=[]; 
    s.append((extrude([(.030,.018),(.018,.052),(-.028,.054),(-.030,.046),(-.095,.044),(-.098,.018),(-.060,.010),(-.028,.012),(-.005,.006)],.019,.003),'steel'))
    b=cyl('b',(0,-.195,.058),.0098,.200,rot=(math.pi/2,0,0),v=8); s.append((b,'steel')); s.append((cyl('m',(0,-.2955,.058),.0058,.003,rot=(math.pi/2,0,0),v=12),'bore')); s.append((cyl('ld',(0,-.185,.040),.0052,.150,rot=(math.pi/2,0,0),v=8),'steel')); s.append((box('lk',(.010,.022,.022),(0,-.112,.044),.002),'steel')); s.append((box('sight',(.0025,.012,.008),(0,-.288,.071),.001),'brass'))
    cy=lathe([(.0165,-.026),(.0195,-.024),(.0198,.018),(.0185,.024),(.012,.026)],18,'y',(0,-.062,.044)); s.append((cy,'steel'))
    for i in range(6): a=i*math.pi/3+.5; s.append((cyl('n',(.0135*math.cos(a),-.036,.044+.0135*math.sin(a)),.004,.008,rot=(math.pi/2,0,0),v=8),'brass'))
    s.append((extrude([(.012,.050),(.020,.072),(.030,.078),(.034,.074),(.026,.060),(.026,.048)],.008,.0015),'steel'))
    g=tube([V3((0,.012,.022)),V3((0,.026,.000)),V3((0,.036,-.030)),V3((0,.040,-.060)),V3((0,.034,-.082)),V3((0,.030,-.092))],[.017,.0165,.017,.0195,.0205,.015],10); P=bl.co(g); P[:,0]*=.80; bl.setco(g,P); s.append((g,'walnut'))
    t=torus('tg',(0,-.022,-.004),.0195,.0026,rot=(0,math.pi/2,0),sc=(1,1.25,1),seg=18,rs=6); s.append((t,'brass')); s.append((tube([V3((0,-.018,.012)),V3((0,-.024,.0)),V3((0,-.020,-.012))],[.0032,.0028,.002],5),'steel')); return s,V3((0,.036,-.030))
def shotgun():
    s=[]
    for x in(-.0115,.0115): s.append((lathe([(.0122,0),(.0118,.05),(.0102,.35),(.0096,.74),(.0100,.745)],14,'y',(x,-.10,.036)),'steel')); s.append((cyl('m',(x,-.8455,.036),.0076,.003,rot=(math.pi/2,0,0),v=12),'bore'))
    for o,_ in s[0::2]: P=bl.co(o); P[:,1]=-.10-(P[:,1]+.10); bl.setco(o,P); fixn(o)
    s.append((box('rib',(.006,.74,.004),(0,-.47,.046),.001),'steel')); s.append((box('bead',(.003,.003,.004),(0,-.838,.050),.001),'brass'))
    s.append((extrude([(.075,.030),(.0,.042),(-.10,.044),(-.105,.012),(-.06,.0),(.0,.002),(.06,.006)],.030,.004),'steel'))
    for x in(-.0165,.0165): s.append((extrude([(.012,.036),(.024,.060),(.040,.068),(.043,.062),(.030,.050),(.034,.034)],.007,.0015,x=x),'steel')); s.append((cyl('np',(x*.9,-.012,.050),.0035,.010,v=8),'brass'))
    fe=tube([V3((0,-.105,.016)),V3((0,-.18,.014)),V3((0,-.28,.014)),V3((0,-.36,.018))],[.019,.021,.018,.012],10); P=bl.co(fe); P[:,0]*=1.10; bl.setco(fe,P); s.append((fe,'walnut')); s.append((cyl('rod',(0,-.46,.021),.0035,.70,rot=(math.pi/2,0,0),v=8),'walnut'))
    st=tube([V3((0,.055,.018)),V3((0,.10,.004)),V3((0,.16,-.018)),V3((0,.24,-.040)),V3((0,.34,-.062)),V3((0,.415,-.074)),V3((0,.425,-.076))],[.019,.0185,.0215,.033,.050,.060,.058],12); P=bl.co(st); P[:,0]*=.50+.18*np.exp(-((P[:,1]-.10)/.06)**2); bl.setco(st,P); s.append((st,'walnut')); s.append((box('bp',(.036,.006,.118),(0,.427,-.076),.002,rot=(-.2,0,0)),'steel'))
    t=torus('tg',(0,.028,-.012),.024,.0028,rot=(0,math.pi/2,0),sc=(1,1.5,1),seg=18,rs=6); s.append((t,'steel'))
    for y in(.016,.034): s.append((tube([V3((0,y,.004)),V3((0,y-.005,-.010)),V3((0,y,-.022))],[.0032,.0028,.002],5),'steel'))
    return s,V3((0,.105,-.006))
def bowie():
    s=[]; b=extrude([(0,-.018),(-.17,-.020),(-.215,-.004),(-.232,.016),(-.195,.010),(-.165,.017),(0,.017)],.005,0); P=bl.co(b); P[:,0]*=np.where(P[:,2]<-.010,.08,1); bl.setco(b,P); s.append((b,'blade')); s.append((box('gd',(.012,.010,.066),(0,.004,0),.003),'brass')); g=tube([V3((0,.008,0)),V3((0,.05,.001)),V3((0,.095,-.001)),V3((0,.120,-.004))],[.013,.0155,.0145,.016],10); P=bl.co(g); P[:,0]*=.72; bl.setco(g,P); s.append((g,'walnut')); return s,V3((0,.06,0))
def lantern_hand(): return None
def anvil():
    s=[]; s.append((extrude([(.14,.30),(.14,.385),(-.17,.385),(-.17,.375),(-.19,.372),(-.19,.31),(-.08,.265),(-.055,.18),(-.075,.10),(-.13,.06),(-.14,0),(.14,0),(.13,.06),(.075,.10),(.055,.18),(.08,.265)],.115,.008),'iron')); h=tube([V3((0,-.18,.342)),V3((0,-.24,.350)),V3((0,-.32,.362)),V3((0,-.40,.374))],[.040,.036,.024,.007],12); s.append((h,'iron')); s.append((box('w',(.20,.30,.05),(0,0,.025),.01),'iron')); 
    st=lathe([(.27,0),(.26,.02),(.245,.20),(.235,.40),(.225,.42)],16,'z'); st.data.transform(Matrix.Translation((0,0,-.42))); P=bl.co(st); a=np.arctan2(P[:,1],P[:,0]); P[:,:2]*=(1+.03*np.sin(a*5)+.02*np.sin(a*11))[:,None]; bl.setco(st,P); s.append((st,'timber')); s.append((torus('hp',(0,0,-.08),.236,.008,seg=24,rs=6),'iron'))
    for o,_ in s: o.data.transform(Matrix.Translation((0,0,.42)))
    return s,V3((0,0,0))
def bellows():
    s=[]
    def pear(z,t,sc=1,mat='timber'):
        o=[(math.sin(a)*.36*sc*(1-.0),-.0) for a in[]]; pts=[]
        for i in range(24): a=2*math.pi*i/24; r=.40*sc; x=math.sin(a)*r; y=math.cos(a)*r; y=y if y>0 else y*1.9; x=x*(1 if y>0 else max(.12,(1+y/(.76*sc))**.75)); pts.append((x,y))
        V=[(x,y,z) for x,y in pts]+[(x,y,z+t) for x,y in pts]; n=24; o=bl.mesh('p',V,[list(range(n)),[i+n for i in range(n)][::-1]]+[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]); fixn(o); return o
    for z in(0,.30,.62): s.append((pear(z,.035),'timber'))
    for k in range(10): z=.035+k*.0265 if k<10 else 0; s.append((pear(z,.022,.94 if k%2 else 1.0),'leather'))
    for k in range(11): s.append((pear(.335+k*.0262,.022,.94 if k%2 else 1.0),'leather'))
    s.append((lathe([(.055,0),(.035,.16),(.030,.34)],12,'y',(0,-.74,.32)),'iron')); o=s[-1][0]; P=bl.co(o); P[:,1]=-.74-(P[:,1]+.74); bl.setco(o,P); fixn(o); s.append((box('lv',(.05,.62,.05),(0,.55,.66),.008),'timber')); return s,V3((0,0,0))
def bell():
    s=[]; s.append((lathe([(.19,0),(.20,.01),(.185,.03),(.160,.08),(.135,.16),(.120,.24),(.105,.29),(.06,.325),(.02,.335)],24,'z'),'bronze')); s.append((box('yk',(.34,.07,.07),(0,0,.375),.012),'timber')); s.append((torus('r',(0,0,.342),.025,.010,rot=(math.pi/2,0,0),seg=14,rs=6),'iron')); s.append((tube([V3((0,0,.30)),V3((.01,0,.12)),V3((.012,0,-.01))],[.008,.010,.022],8),'iron')); return s,V3((0,0,.335))
def gin():
    """cotton gin stand: hopper, saw cylinder, ribs, brush drum, band wheel"""
    s=[]; s.append((box('a',(1.25,.06,1.05),(0,.42,.62),.012),'timber')); s.append((box('b',(1.25,.06,.55),(0,-.42,.38),.012),'timber'))
    for x in(-.62,.62): s.append((extrude([(-.46,.10),(-.46,.66),(-.30,.98),(-.38,1.24),(.05,1.24),(.46,1.14),(.46,.10)],.055,.010,x=x),'timber'))
    s.append((box('h1',(1.18,.05,.42),(0,-.30,1.12),.008,rot=(.42,0,0)),'timber')); s.append((box('h2',(1.18,.05,.36),(0,.04,1.12),.008,rot=(-.35,0,0)),'timber'))
    for i in range(24): x=-.54+i*.047; s.append((cyl('sw',(x,-.10,.82),.155,.0035,rot=(0,math.pi/2,0),v=28),'steel'))
    s.append((cyl('ax',(0,-.10,.82),.032,1.62,rot=(0,math.pi/2,0),v=12),'iron')); s.append((cyl('br',(0,.18,.70),.17,1.14,rot=(0,math.pi/2,0),v=16),'timber'))
    for x in(.76,): 
        s.append((torus('wh',(x,-.10,.82),.30,.028,rot=(0,math.pi/2,0),seg=28,rs=8),'iron')); 
        for k in range(3): s.append((box('sp',(.02,.60,.045),(x,-.10,.82),.004,rot=(k*math.pi/3,0,0)),'iron'))
    for x in(-.56,.56):
        for y in(-.38,.38): s.append((box('lg',(.10,.10,.34),(x,y,.12),.008),'timber'))
    return s,V3((0,0,0))
def bale():
    s=[]; o=box('bl',(.78,1.38,.70),(0,0,.36),.05,seg=3); m=o.modifiers.new('s','SUBSURF'); m.levels=2; m.subdivision_type='SIMPLE'; bl.apply(o); P=bl.co(o); N=bl.normals(o); P+=N*((pt.fbm(P,7,3,2)-.5)*.06-.022*np.exp(-((((P[:,1]+.69)%.276)-.138)/.02)**2))[:,None]; P[:,2]=np.maximum(P[:,2],.0); bl.setco(o,P); s.append((o,'bagging'))
    for k in range(5): y=-.552+k*.276; r=[V3((x*.40,y,.36+z*.36)) for x,z in[(-1,-1),(-1,0),(-1,1),(0,1.02),(1,1),(1,0),(1,-1)]]; s.append((tube(r,[.009]*7,5),'rope'))
    return s,V3((0,0,0))
def gear():
    s=[]; n=16; pts=[]
    for i in range(n*4): a=2*math.pi*i/(n*4); r=.36 if i%4 in(1,2) else .305; pts.append((r*math.cos(a),r*math.sin(a)))
    s.append((extrude(pts,.07,.004),'iron')); s.append((cyl('hub',(0,0,0),.085,.13,rot=(0,math.pi/2,0),v=16),'iron')); 
    for k in range(5): a=k*2*math.pi/5; s.append((cyl('hl',(.0,.19*math.cos(a),.19*math.sin(a)),.055,.074,rot=(0,math.pi/2,0),v=14),'bore'))
    return s,V3((0,0,0))
def padlock(): 
    s=[]; s.append((box('b',(.026,.062,.072),(0,0,0),.008,seg=3),'iron')); s.append((tube([V3((0,-.02,.03)),V3((0,-.021,.062)),V3((0,0,.082)),V3((0,.021,.062)),V3((0,.02,.03))],[.0062]*5,8),'steel')); s.append((cyl('k',(-.0138,0,-.006),.007,.002,rot=(0,math.pi/2,0),v=10),'bore')); return s,V3((0,0,0))
def key_():
    s=[]; s.append((torus('b',(0,.045,0),.017,.0035,rot=(0,math.pi/2,0),seg=16,rs=6),'iron')); s.append((cyl('s',(0,-.01,0),.0038,.076,rot=(math.pi/2,0,0),v=8),'iron')); s.append((box('w',(.004,.016,.018),(0,-.038,-.010),.001),'iron')); return s,V3((0,0,0))
def shackles():
    s=[]
    for x in(-.10,.10): s.append((torus('sh',(x,0,.0),.045,.009,rot=(math.pi/2,0,0),sc=(1,1,1.1),seg=18,rs=7),'iron')); s.append((box('lg',(.014,.022,.024),(x,0,-.054),.003),'iron'))
    for k in range(6): o=torus('lk',(0,0,0),.012,.0034,seg=10,rs=5); o.data.transform(Matrix.Diagonal((1.5,1,1,1))); o.data.transform(Matrix.Rotation(math.pi/2*(k%2),4,'X')); u=(k+.5)/6; o.data.transform(Matrix.Translation((-.08+.16*u,0,-.075-.05*math.sin(math.pi*u)))); s.append((o,'iron'))
    return s,V3((0,0,0))
def medicine():
    s=[]; s.append((lathe([(.032,0),(.034,.004),(.034,.085),(.026,.100),(.013,.108),(.012,.128),(.016,.130),(.016,.138)],16,'z'),'glass')); s.append((cyl('ck',(0,0,.146),.012,.020,v=10),'cork')); s.append((lathe([(.0346,.022),(.0346,.070)],16,'z'),'paper')); return s,V3((0,0,.07))
def pouch():
    s=[]; o=lathe([(.03,0),(.052,.012),(.060,.045),(.048,.080),(.020,.102),(.028,.122)],14,'z'); P=bl.co(o); a=np.arctan2(P[:,1],P[:,0]); P[:,:2]*=(1+.10*np.sin(a*7)*np.clip((P[:,2]-.06)/.05,0,1))[:,None]; bl.setco(o,P); s.append((o,'leather')); s.append((torus('st',(0,0,.100),.021,.004,seg=14,rs=5),'rope')); return s,V3((0,0,.05))
def letter(): s=[]; V=[];F=[]; 
def paper():
    n=8; V=[];F=[]
    for i in range(n+1):
        for j in range(n+1): x=(i/n-.5)*.19;y=(j/n-.5)*.25; V.append((x,y,.004+.006*math.sin(j*1.1)*abs(math.sin(i*.6))+(.012 if abs(j-4)<1 else 0)*0))
    for i in range(n):
        for j in range(n): a=i*(n+1)+j; F.append([a,a+n+1,a+n+2,a+1])
    o=bl.mesh('pp',V,F); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.0012; bl.apply(o); return [(o,'paper')],V3((0,0,0))
def rootpod():
    """the weak point: a swollen sac held in fingers of root"""
    s=[]; bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=14,radius=.085); o=bpy.context.object; P=bl.co(o); P+=bl.normals(o)*((pt.fbm(P,16,3,4)-.5)*.035)[:,None]; P[:,2]*=.85; bl.setco(o,P); s.append((o,'sac'))
    for k in range(7):
        a=k*.9; pts=[]
        for i in range(6): th=-1.4+i*.52; pts.append(V3((math.cos(a+th*.3)*math.cos(th)*.092,math.sin(a+th*.3)*math.cos(th)*.092,math.sin(th)*.080))+V3(rng.normal(size=3)*.004))
        s.append((tube(pts,[.018,.015,.012,.009,.006,.002],6),'root'))
    return s,V3((0,0,0))
def rootmass():
    """wall / ground growth"""
    s=[]
    for k in range(20):
        a=rng.uniform(0,6.28); r=rng.uniform(.0,.25); p=V3((r*math.cos(a),r*math.sin(a),-.05)); d=V3((math.cos(a)*.9,math.sin(a)*.9,rng.uniform(.4,1.6))).normalized(); L=rng.uniform(.5,1.35); pts=[];rd=[]
        for i in range(9): u=i/8; pts.append(p.copy()); rd.append(.050*(1-u)**.8*rng.uniform(.8,1.2)+.004); d=(d+V3(rng.normal(size=3)*.30)+V3((0,0,-.16*u*2))).normalized(); p=p+d*L/8
        s.append((tube(pts,rd,6),'root'))
    return s,V3((0,0,0))
def cage():
    s=[]
    for z in(.03,1.0,1.97): s.append((box('h',(1.2,.035,.05),(0,0,z),.004),'iron'))
    for i in range(9): s.append((cyl('v',(-.58+i*.145,0,1.0),.012,1.96,v=8),'iron'))
    s.append((box('lk',(.14,.05,.18),(.52,0,1.0),.006),'iron')); return s,V3((0,0,0))
SETS=dict(guns=(1024,[('revolver',revolver,3200),('shotgun',shotgun,3400),('bowie',bowie,900),('padlock',padlock,500),('key',key_,400),('medicine',medicine,420),('pouch',pouch,500),('paper',paper,128)]),
 works=(1024,[('anvil',anvil,1500),('bellows',bellows,1300),('bell',bell,900),('gin',gin,4200),('bale',bale,900),('gear',gear,1200),('shackles',shackles,1000),('rootpod',rootpod,1300),('rootmass',rootmass,1500),('cage',cage,700)]))
def paintm(m,P,N,ao):
    n=len(P); one=np.ones((n,1)); fl=lambda c,r,me:(np.array(c)*(.8+.4*pt.fbm(P,60,3,3))[:,None],np.full(n,r)+.2*(pt.fbm(P,40,3,5)-.5),np.full(n,me),None)
    if m=='steel': c,r,me,h=fb.iron(P,N,ao,3,.12,base=(.23,.225,.22)); return c,r*.8,me,None
    if m=='iron': return fb.iron(P,N,ao,3,.5)
    if m=='bronze': c=fl((.36,.27,.13),.45,.9); v=pt.smoothstep(.5,.7,pt.fbm(P,14,4,7))[:,None]; return c[0]*(1-v*.6)+np.array((.16,.24,.18))*v*.6,c[1]+v[:,0]*.25,c[2]-v[:,0]*.5,None
    if m=='brass': return fl((.50,.37,.16),.36,.95)
    if m=='bore': return np.full((n,3),.012),np.full(n,.9),np.zeros(n),None
    if m=='blade': return fl((.52,.51,.49),.30,1)
    if m=='walnut': t=pt.triplanar('rough_wood',P,N,6); L=pt.lum(t); L=L/L.mean(); return np.array((.21,.105,.052))*(.35+.65*L)*(.8+.4*pt.fbm(P*np.array((1,.2,1)),60,3,2))[:,None],np.full(n,.46),np.zeros(n),None
    if m=='timber': t=pt.triplanar('rough_wood',P,N,.9); return t*np.array((.62,.50,.39)),np.full(n,.85),np.zeros(n),pt.lum(t)[:,0]*3
    if m=='leather': return fb.leather(P,N,ao,(.17,.10,.06),3,.5)
    if m=='bagging': t=pt.triplanar('hessian_230',P,N,2.4); w=pt.smoothstep(.60,.68,pt.fbm(P,5,4,8))[:,None]; return t*np.array((.80,.74,.62))*(1-w)+np.array((.72,.69,.60))*(.8+.3*pt.fbm(P,60,3,4))[:,None]*w,np.full(n,.95),np.zeros(n),pt.lum(t)[:,0]*3
    if m=='rope': return fl((.34,.27,.17),.95,0)
    if m=='glass': return fl((.13,.075,.03),.12,0)
    if m=='cork': return fl((.38,.26,.15),.9,0)
    if m=='paper':
        c=np.array((.66,.58,.43))*(.8+.35*pt.fbm(P,30,4,2))[:,None]; ln=(np.abs(((P[:,1]*70)%1)-.5)<.16)&(np.abs(P[:,0])<.075)&(pt.vnoise(P*np.array((300,70,0)),1,3)>.33); return np.where(ln[:,None],c*.35,c),np.full(n,.95),np.zeros(n),None
    if m=='sac': r=pt.ridged(P,24,3,3); v=pt.smoothstep(.70,.9,r)[:,None]; return np.array((.72,.26,.08))*(.55+.7*pt.fbm(P,18,3,5))[:,None]*(1-v)+np.array((.25,.02,.02))*v,np.full(n,.28),np.zeros(n),r*3
    if m=='root': return fb.root(P,N,ao,3)
def run(setn):
    size,items=SETS[setn]; bl.reset(); parts=[];org={}; off=0
    for k,(name,fn,tris) in enumerate(items):
        s,o=fn(); org[name]=o
        # lay the objects out apart so AO does not leak between them
        for ob,m in s: ob.data.transform(Matrix.Translation((off,0,0))); parts.append((ob,m,k))
        org[name]=(V3(o)+V3((off,0,0))); off+=6; bl.sel(*[x[0] for x in s])
    mats=sorted({m for _,m,_ in parts}); 
    for ob,m,k in parts:
        n=len(ob.data.vertices)
        for an,val in(('mat',mats.index(m)),('obj',k)): a=ob.data.attributes.new(an,'INT','POINT'); a.data.foreach_set('value',[val]*n)
        while ob.data.uv_layers: ob.data.uv_layers.remove(ob.data.uv_layers[0])
        ob.data.materials.clear()
    # decimate per object when over budget
    for k,(name,_,tr) in enumerate(items):
        obs=[p for p in parts if p[2]==k]; T=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o,_,_ in obs)
        if T>tr:
            for o,_,_ in obs: d=o.modifiers.new('d','DECIMATE'); d.ratio=max(.05,tr/T); bl.apply(o)
        print(name,T,'->',min(T,tr))
    low=J_([p[0] for p in parts],'low'); low.data.uv_layers.new(name='UV'); bl.sel(low); bpy.ops.object.shade_smooth_by_angle(angle=.7) if hasattr(bpy.ops.object,'shade_smooth_by_angle') else bl.smooth(low)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); 
    # texel density: small objects get magnified in UV space
    bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT'); lm=low.data; uv=np.empty(len(lm.loops)*2,np.float32); lm.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); tri=np.array([p.vertices[:] for p in lm.polygons]); ok=np.empty(len(lm.vertices),int); lm.attributes['obj'].data.foreach_get('value',ok); dens=DENS[setn]; uv=uv*np.repeat(np.array([dens[k] for k in ok[tri[:,0]]]),3)[:,None]; lm.uv_layers[0].data.foreach_set('uv',uv.ravel()); bl.sel(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    m=bpy.data.materials.new('bk'); m.use_nodes=True; low.data.materials.clear(); low.data.materials.append(m); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.world=bpy.data.worlds.new('w'); im=bpy.data.images.new('ao',size,size); im.colorspace_settings.name='Non-Color'; nd=m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; m.node_tree.nodes.active=nd; bl.sel(low); sc.render.bake.use_selected_to_active=False; bpy.ops.object.bake(type='AO'); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); AO=a.reshape(size,size,4)[::-1,:,0]
    lm.uv_layers[0].data.foreach_get('uv',(u:=np.empty(len(lm.loops)*2,np.float32))); uv=u.reshape(-1,2); mk=np.empty(len(lm.vertices),int); lm.attributes['mat'].data.foreach_get('value',mk); LN=np.empty(len(lm.loops)*3); lm.corner_normals.foreach_get('vector',LN); LN=LN.reshape(-1,3); LP=bl.co(low)
    key=np.c_[tri.ravel(),np.round(uv*8192),np.round(LN*40)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=tri.ravel()[ui]; pos=LP[vi];nor=LN[ui];uvv=uv[ui];T=inv.ravel().reshape(-1,3); og=ok[vi]; shift=pos-np.stack([og*6.0,og*0,og*0],1)
    img,mask=pt.raster(uvv,T,np.c_[shift,nor,mk[vi]],size); K=np.round(img[...,6]).astype(int); D=np.zeros((size,size,3));O=np.ones((size,size,3));H=np.zeros((size,size))
    for i,mn in enumerate(mats):
        s=mask&(K==i)
        if s.any():
            d,r,me,h=paintm(mn,img[s][:,:3],img[s][:,3:6],AO[s]); D[s]=d;O[s,1]=np.clip(r,.1,1);O[s,2]=np.clip(me,0,1)
            if h is not None: H[s]=h
    O[...,0]=AO; D*=(.45+.55*AO)[...,None]; f=lambda x:pt.dilate(x,mask); pt.save(f(D),f'{OUT}/{setn}_d.webp',86); pt.save(f(O),f'{OUT}/{setn}_m.webp',80); pt.save(f(pt.height_to_normal(H,.7)*.5+.5),f'{OUT}/{setn}_n.webp',84)
    g=glb.B(); j=g.j; j['meshes']=[];j['nodes']=[]
    for k,(name,_,_) in enumerate(items):
        ft=T[og[T[:,0]]==k]; vs,iv=np.unique(ft,return_inverse=True); P=bl.fromB(pos[vs]-np.array(org[name])); N=bl.fromB(nor[vs]); at=dict(POSITION=g.acc(P.astype(np.float32),5126,'VEC3',mm=True,target=34962),NORMAL=g.acc(glb.i8n(N),5120,'VEC3',True,34962,stride=4),TEXCOORD_0=g.acc(np.c_[uvv[vs][:,0],1-uvv[vs][:,1]].astype(np.float32),5126,'VEC2',target=34962)); j['meshes'].append(dict(name=name,primitives=[dict(attributes=at,indices=g.acc(iv.astype(np.uint16).ravel(),5123,'SCALAR',target=34963))])); j['nodes'].append(dict(name=name,mesh=k))
    j['scenes']=[dict(nodes=list(range(len(items))))]; j['scene']=0; j['extensionsUsed']=['KHR_mesh_quantization']; g.write(f'{OUT}/{setn}.glb'); print(setn,len(T),'tris',len(g.bin)//1024,'KB')
DENS=dict(guns=[4.2,2.4,3.6,3.2,3.5,3.2,2.6,2.4],works=[1.5,1.0,1.4,.75,.9,1.3,2.6,3.2,.9,.9])
run(sys.argv[1])
