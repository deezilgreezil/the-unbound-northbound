"""The Bayou Widow: one river animal and what the Root has sewn to it. Signed-distance sculpt, painted by part, written as plain glTF (Y up, +Z forward)."""
import numpy as np,sys,math,bpy,bl,glb
from skimage.measure import marching_cubes
V3=lambda *a:np.array(a,float)
rng=np.random.default_rng(4)
_T=rng.random((33,33,33))
def noise(P,f):
    q=P*f; i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); o=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): o=o+_T[(i[...,0]+a)%32,(i[...,1]+b)%32,(i[...,2]+c)%32]*np.where(a,t[...,0],1-t[...,0])*np.where(b,t[...,1],1-t[...,1])*np.where(c,t[...,2],1-t[...,2])
    return o-.5
def cap(P,a,b,r0,r1=None,sq=(1,1,1)):
    r1=r0 if r1 is None else r1; s=np.array(sq,float); p=P/s; a=np.array(a,float)/s; b=np.array(b,float)/s
    d=b-a; t=np.clip(((p-a)@d)/max(d@d,1e-9),0,1); return (np.linalg.norm(p-a-t[...,None]*d,axis=-1)-(r0+(r1-r0)*t))*s.min()
def ell(P,c,r): 
    r=np.array(r,float); q=(P-np.array(c))/r; k=np.linalg.norm(q,axis=-1); return (k-1)*r.min()
def tube(P,pts,r0,r1):
    n=len(pts)-1; o=None
    for i in range(n):
        d=cap(P,pts[i],pts[i+1],r0+(r1-r0)*i/n,r0+(r1-r0)*(i+1)/n); o=d if o is None else np.minimum(o,d)
    return o
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
C=dict(hide=(.20,.27,.21),back=(.12,.155,.14),belly=(.56,.55,.42),dun=(.47,.35,.23),hog=(.185,.155,.165),root=(.56,.15,.095),bone=(.83,.77,.62),mouth=(.60,.18,.15),deer=(.42,.30,.20),eye=(.93,.86,.55),dark=(.045,.035,.04),claw=(.30,.27,.22))
class Part:
    """list of (sdf, colour name, blend)"""
    def __init__(s,lo,hi,h): s.L=[]; s.lo,s.hi,s.h=np.array(lo,float),np.array(hi,float),h; s.disp=0
    def add(s,f,c,k=.05): s.L.append((f,c,k)); return s
    def val(s,P):
        o=None
        for f,c,k in s.L: d=f(P); o=d if o is None else (smin(d,o,k) if k>0 else np.minimum(d,o))
        return o+(s.disp*noise(P,7.) if s.disp else 0)
    def build(s,tris,name,paint=None):
        ax=[np.arange(s.lo[i],s.hi[i]+s.h,s.h) for i in range(3)]; g=np.stack(np.meshgrid(*ax,indexing='ij'),-1); F=np.empty(g.shape[:3])
        for i in range(0,len(ax[0]),12): F[i:i+12]=s.val(g[i:i+12])
        v,f,_,_=marching_cubes(F,0,spacing=(s.h,)*3); v+=s.lo; bl.reset() if 0 else None
        o=bl.mesh(name,v,f[:,::-1]); 
        if len(f)>tris: m=o.modifiers.new('d','DECIMATE'); m.ratio=tris/len(f); bl.apply(o)
        me=o.data; me.calc_loop_triangles(); v=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); t=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
        e=.012; N=np.stack([s.val(v+V3(e,0,0))-s.val(v-V3(e,0,0)),s.val(v+V3(0,e,0))-s.val(v-V3(0,e,0)),s.val(v+V3(0,0,e))-s.val(v-V3(0,0,e))],-1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
        n0=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
        if (n0*N[t[:,0]]).sum()<0: t=t[:,::-1]
        D=np.stack([f_(v)-(.006 if c not in('hide',) else 0) for f_,c,k in s.L],1); id_=D.argmin(1); col=np.array([C[c] for _,c,_ in s.L])[id_]; nm=np.array([c for _,c,_ in s.L])[id_]
        # an ink seam where one creature meets the next
        srt=np.sort(D,1); 
        ao=np.clip((s.val(v+N*.10))/.10,0,1); ao=.55+.45*ao
        big=noise(v,2.3); mott=np.where(noise(v,6.)>.10,.80,1.)*np.where(big>.12,1.12,1.)
        up=N[:,1]; hide=nm=='hide'; col=np.where((hide&(up<-.45+.25*big))[:,None],C['belly'],col); col=np.where((hide&(up>.45+.3*big))[:,None],C['back'],col)
        col=col*np.where(np.isin(nm,('hide','dun','hog','deer')),mott,1)[:,None]*ao[:,None]
        if paint: col=paint(v,N,nm,col)
        return v,N,t,np.clip(col,0,1)
def scutes(p,path,r,n,rows=(0,),size=.07,c='back'):
    """raised back plates down a line; path(t)->(centre,up)"""
    for i in range(n):
        t=(i+.5)/n; q,up,side=path(t); R=r(t)
        for w in rows: 
            a=w; o=q+(up*math.cos(a)+side*math.sin(a))*R*.97; k=size*(1-.35*abs(w))*(.6+.8*R)
            p.add((lambda P,o=o,k=k,a=a:cap(P,o+V3(0,0,-k*.9),o+V3(0,k*.75*math.cos(a),-k*1.7),k*.62,k*.10,(1,1,1))),c,.02)
def spiral(p,r,z0,z1,turn,ph,w=.035,n=26,off=.0,wob=.12):
    pts=[]
    for i in range(n+1):
        t=i/n; z=z0+(z1-z0)*t; a=ph+turn*t*6.283+math.sin(t*9+ph)*wob*3; R=r(z)+off; pts.append(V3(math.cos(a)*R,math.sin(a)*R,z+math.sin(t*14+ph)*.05))
    p.add(lambda P:tube(P,pts,w,w*.8),'root',.03)
OUT={}
def head():
    p=Part((-1.15,-.55,-1.0),(1.15,1.45,2.25),.024); p.disp=.018; s=V3(1,1,1)
    W=lambda z:np.interp(z,[-.3,.1,.55,1.0,1.5,1.8,1.98],[.44,.50,.40,.265,.225,.285,.21]); H=lambda z:np.interp(z,[-.3,.1,.5,1.0,1.5,1.8,1.98],[.34,.34,.24,.15,.12,.15,.11])
    def skull(P):
        z=np.clip(P[...,2],-.25,1.86); w,h=W(z),H(z); x=np.abs(P[...,0])/w; y=(P[...,1]-.10-.05*np.interp(z,[1.4,1.85],[0,1]))/h; y=np.where(y<-.42,(y+.42)*2.6-.42,y)
        k=np.sqrt(x**2.6+np.abs(y)**2.2+((P[...,2]-z)/.16)**2+1e-9); return (k-1)*np.minimum(w,h)*.8
    p.add(skull,'hide',.05)
    for sx in (1,-1):
        p.add(lambda P,sx=sx:ell(P,(sx*.27,.38,.30),(.13,.13,.17)),'hide',.09)   # brow
        p.add(lambda P,sx=sx:ell(P,(sx*.355,.375,.345),(.066,.070,.075)),'eye',.0)
        p.add(lambda P,sx=sx:cap(P,(sx*.24,.50,.12),(sx*.37,.47,.46),.05,.035),'back',.04)
        p.add(lambda P,sx=sx:cap(P,(sx*.16,.20,.60),(sx*.10,.16,1.55),.045,.03),'back',.04)
        p.add(lambda P,sx=sx:ell(P,(sx*.10,.255,1.83),(.075,.06,.085)),'hide',.04); p.add(lambda P,sx=sx:ell(P,(sx*.11,.30,1.87),(.034,.03,.04)),'dark',.0)
        p.add(lambda P,sx=sx:ell(P,(sx*.44,.02,.05),(.16,.24,.27)),'hog',.08)                 # boar cheeks sewn on
        p.add(lambda P,sx=sx:tube(P,[V3(sx*.40,-.04,.42),V3(sx*.55,.04,.60),V3(sx*.60,.22,.66),V3(sx*.54,.40,.62)],.062,.012),'bone',.015)
        # antlers, grown through the back of the skull
        a=[V3(sx*.22,.34,-.10),V3(sx*.42,.62,-.36),V3(sx*.70,.92,-.52),V3(sx*.86,1.24,-.42)]; r=[.075,.056,.044,.016]
        p.add(lambda P,a=a:tube(P,a,.075,.018),'bone',.03)
        for b,e in ((1,V3(sx*.40,.98,-.12)),(2,V3(sx*.60,1.30,-.30)),(2,V3(sx*1.02,1.02,-.72))): p.add(lambda P,b=a[b],e=e:cap(P,b,e,.044,.010),'bone',.02)
        p.add(lambda P,sx=sx:tube(P,[V3(sx*.10,.40,-.42),V3(sx*.26,.42,-.12),V3(sx*.23,.36,.10),V3(sx*.33,.24,.52),V3(sx*.22,.20,.92),V3(sx*.25,.10,1.30)],.045,.018),'root',.02)
        p.add(lambda P,sx=sx:tube(P,[V3(sx*.34,.30,-.40),V3(sx*.50,.22,-.05),V3(sx*.52,.05,.30),V3(sx*.38,-.02,.70)],.04,.016),'root',.02)
        for i,z in enumerate(np.linspace(.62,1.86,11)):
            L=(.10,.17,.08,.13,.19,.09,.12,.08,.20,.17,.11)[i]; x=float(W(z))*.90-(.03 if i>8 else 0); p.add(lambda P,sx=sx,x=x,z=z,L=L:cap(P,(sx*x,.03,z),(sx*(x+.025),.03-L,z+.012),.034,.006),'bone',.01)
    # a third and a fourth eye, that were a hound's and a deer's
    for x,y,z,r in ((.12,.37,.50,.05),(-.13,.33,.66,.042),(-.30,.24,.62,.036),(.04,.45,.26,.04)): p.add(lambda P,c=(x,y-.02,z),r=r:ell(P,c,(r*1.5,r*1.2,r*1.5)),'dun',.03); p.add(lambda P,c=(x,y+.012,z+.01),r=r:ell(P,c,(r,r*.9,r)),'eye',.0)
    p.add(lambda P:cap(P,(0,.02,-.2),(0,-.02,-.95),.42,.44),'hide',.12)
    for i in range(5): p.add(lambda P,i=i:cap(P,(0,.42,-.25-i*.15),(0,.56,-.33-i*.15),.055,.012),'back',.02)
    def paint(v,N,nm,c):
        c=c.copy(); m=(nm=='hide')&(N[:,1]<-.5)&(v[:,2]>.35)&(v[:,1]<.12); c[m]=C['mouth']; return c
    OUT['head']=p.build(17000,'head',paint)
def jaw():
    p=Part((-.65,-.55,-.35),(.65,.35,1.95),.022); p.disp=.014
    W=lambda z:np.interp(z,[-.15,.1,.5,1.,1.5,1.78],[.40,.44,.36,.235,.20,.15]); H=lambda z:np.interp(z,[-.15,.1,.5,1.,1.5,1.78],[.20,.20,.15,.10,.09,.08])
    def m(P):
        z=np.clip(P[...,2],-.1,1.68); w,h=W(z),H(z); x=np.abs(P[...,0])/w; y=(P[...,1]+.10)/h; y=np.where(y>.35,(y-.35)*2.8+.35,y); k=np.sqrt(x**2.6+np.abs(y)**2.2+((P[...,2]-z)/.12)**2+1e-9); return (k-1)*np.minimum(w,h)*.8
    p.add(m,'hide',.05); p.add(lambda P:cap(P,(0,-.045,.25),(0,-.035,1.25),.14,.06,(1,.5,1)),'mouth',.03)
    for sx in (1,-1):
        for i,z in enumerate(np.linspace(.50,1.72,10)):
            L=(.09,.14,.10,.18,.09,.15,.10,.12,.21,.12)[i]; x=float(W(z))*.86; p.add(lambda P,sx=sx,x=x,z=z,L=L:cap(P,(sx*x,-.05,z),(sx*(x+.03),-.05+L,z+.01),.032,.006),'bone',.01)
        p.add(lambda P,sx=sx:tube(P,[V3(sx*.36,-.12,-.1),V3(sx*.34,-.24,.3),V3(sx*.20,-.22,.75),V3(sx*.17,-.17,1.2)],.045,.018),'root',.02)
    for k in range(4): x=-.18+k*.12; p.add(lambda P,x=x,k=k:tube(P,[V3(x,-.24,.35+k*.12),V3(x*1.1,-.40,.33+k*.12),V3(x*.9,-.52+.05*k,.38+k*.12)],.026,.006),'root',.01)   # beard of root
    def paint(v,N,nm,c): c=c.copy(); m=(nm=='hide')&(N[:,1]>.5); c[m]=C['mouth']; return c
    OUT['jaw']=p.build(7000,'jaw',paint)
def neck():
    r=lambda z:float(np.interp(-z,[0,.8,2,3.5,5,6.4],[.43,.46,.52,.66,.84,.9])); rv=lambda z:np.interp(-z,[0,.8,2,3.5,5,6.4],[.43,.46,.52,.66,.84,.9])
    p=Part((-1.35,-1.25,-6.5),(1.35,1.5,.15),.036); p.disp=.03
    def body(P): z=np.clip(P[...,2],-6.4,0); R=rv(z)*(1+.05*np.sin(z*7.5)); return np.sqrt(P[...,0]**2+P[...,1]**2+(P[...,2]-z)**2)-R
    p.add(body,'hide',.06)
    path=lambda t:(V3(0,0,-.1-t*6.2),V3(0,1,0),V3(1,0,0)); scutes(p,path,lambda t:r(-.1-t*6.2),19,(-.42,0,.42),.16)
    # a hound, to the shoulders, on the left; it still has its own jaws
    def beast(o,sx,s,c,ear):
        f=lambda x,y,z:o+V3(sx*x,y,z)*s
        p.add(lambda P:cap(P,f(-.1,-.05,-.30),f(.22,.03,.05),.24*s,.17*s),c,.10); p.add(lambda P:ell(P,f(.30,.07,.14),(.15*s,.14*s,.16*s)),c,.05)
        p.add(lambda P:cap(P,f(.34,.05,.24),f(.40,.0,.50),.085*s,.060*s),c,.04); p.add(lambda P:cap(P,f(.33,-.06,.20),f(.37,-.15,.43),.055*s,.036*s),c,.02)
        p.add(lambda P:cap(P,f(.355,-.045,.26),f(.385,-.07,.46),.035*s,.030*s),'mouth',.01); p.add(lambda P:ell(P,f(.41,.02,.545),(.04*s,.035*s,.035*s)),'dark',.01)
        for q in (1,-1): p.add(lambda P,q=q:cap(P,f(.28+q*.09,.17,.08),f(.28+q*ear[0],.17+ear[1],-.02),.05*s,.012*s),c,.02)
        for q in (1,-1): p.add(lambda P,q=q:ell(P,f(.33+q*.075,.125,.225),(.03*s,.03*s,.03*s)),'eye',.0)
        for k in range(4): p.add(lambda P,k=k:cap(P,f(.375+.05*(k%2)-.02,-.02,.33+k*.045),f(.38+.05*(k%2)-.02,-.075,.34+k*.045),.012*s,.003*s),'bone',.0)
    beast(V3(.42,.10,-1.35),1,1.05,'dun',(.16,-.16)); beast(V3(-.50,.20,-2.55),-1,1.35,'hog',(.18,.12)); beast(V3(.55,.42,-3.6),1,1.2,'deer',(.26,.10))
    for z in (-2.0,-2.22,-2.44,-2.66):  # ribs that were never put away
        R=r(z); p.add(lambda P,z=z,R=R:tube(P,[V3(math.cos(a)*R*1.05,math.sin(a)*R*1.05,z+.08*math.sin(a*2)) for a in np.linspace(-.95,.75,8)],.036,.026),'bone',.015)
    for k in range(7): spiral(p,rv,-.05-k*.15,-6.2,1.5+.35*(k%3),k*.9,.05 if k%2 else .036)
    for k in range(9): a=k*.75+.3; z=-.7-k*.6; R=r(z); q=V3(math.cos(a)*R,math.sin(a)*R,z); d=q*V3(1,1,0)/R; p.add(lambda P,q=q,d=d:tube(P,[q,q+d*.16+V3(0,.0,-.05),q+d*.26+V3(0,.10,-.16),q+d*.24+V3(0,.2,-.26)],.032,.006),'root',.02)
    OUT['neck']=p.build(26000,'neck')
def arm():
    p=Part((-.5,-.5,-.45),(.5,.5,2.15),.026); p.disp=.02
    p.add(lambda P:cap(P,(0,0,0),(0,0,.9),.30,.20,(1,1.1,1)),'hide',.1); p.add(lambda P:cap(P,(0,.02,.9),(0,0,1.95),.20,.17),'hide',.1)
    for i in range(7): p.add(lambda P,i=i:cap(P,(0,.24-.015*i,.15+i*.25),(0,.36-.02*i,.05+i*.25),.05,.01),'back',.02)
    for k in range(4): spiral(p,lambda z:.27-.045*z if np.ndim(z)==0 else .27,-.2,2.0,1.4,k*1.6,.032,18)
    OUT['arm']=p.build(6000,'arm')
    p=Part((-1.0,-.55,-.3),(1.0,.5,2.75),.024); p.disp=.014
    p.add(lambda P:cap(P,(0,0,0),(0,0,1.55),.19,.145),'hide',.08)
    for k in range(3): spiral(p,lambda z:.175-.02*z if np.ndim(z)==0 else .17,-.1,1.6,1.2,k*2.1,.028,16)
    p.add(lambda P:cap(P,(0,.02,.2),(0,.16,.05),.09,.02),'bone',.02)
    for i,a in enumerate((-.62,-.30,0,.30,.62)):
        L=(.62,.80,.86,.80,.62)[i]; d=V3(math.sin(a),0,math.cos(a)); o=V3(0,0,1.55); k=o+d*L*.55+V3(0,.13,0); e=o+d*L+V3(0,-.03,0)
        p.add(lambda P,k=k:cap(P,o,k,.095,.062),'hide',.06); p.add(lambda P,k=k,e=e:cap(P,k,e,.062,.050),'hide',.03); p.add(lambda P,e=e,d=d:tube(P,[e,e+d*.13+V3(0,.03,0),e+d*.27+V3(0,-.10,0)],.045,.006),'claw' if 0 else 'bone',.01)
    for i in range(4):   # web
        a=(-.46,-.15,.15,.46)[i]; d=V3(math.sin(a),0,math.cos(a)); p.add(lambda P,d=d:cap(P,V3(0,.03,1.6),V3(0,.06,1.55)+d*.46,.05,.15,(1,.28,1)),'mouth',.03)
    OUT['hand']=p.build(9000,'hand')
def tail():
    rv=lambda z:np.interp(-z,[0,1,3,5,6.4],[.62,.52,.33,.17,.05]); r=lambda z:float(rv(z)); p=Part((-.8,-.75,-6.6),(.8,1.0,.4),.034); p.disp=.025
    def body(P): z=np.clip(P[...,2],-6.4,0); R=rv(z); return (np.sqrt((P[...,0]*1.25)**2+(P[...,1]*.95)**2+(P[...,2]-z)**2)-R)*.85
    p.add(body,'hide',.05); path=lambda t:(V3(0,0,-.05-t*6.1),V3(0,1,0),V3(1,0,0)); scutes(p,path,lambda t:r(-.05-t*6.1)/.95+.02,22,(0,),.26)
    for k in range(5): spiral(p,rv,0,-5.6,1.6,k*1.3,.036,30)
    OUT['tail']=p.build(12000,'tail')
def hump():
    p=Part((-1.7,-.9,-2.6),(1.7,1.75,2.4),.05); p.disp=.05
    p.add(lambda P:ell(P,(0,0,0),(1.25,.72,2.1)),'hide',.1); p.add(lambda P:ell(P,(.55,.25,.7),(.62,.55,.95)),'dun',.12); p.add(lambda P:ell(P,(-.6,.22,-.4),(.66,.56,1.0)),'hog',.12)
    for sx in(1,-1): 
        for k in range(3): a=V3(sx*.8,.4,-.9+k*.75); p.add(lambda P,a=a,sx=sx:tube(P,[a,a+V3(sx*.35,.6,.05),a+V3(sx*.62,.25,.15),a+V3(sx*.85,-.5,.2)],.13,.05),'deer',.05)  # legs that go nowhere
    for i in range(11): z=1.7-i*.34; h=.72*math.sqrt(max(0,1-(z/2.1)**2)); p.add(lambda P,z=z,h=h:cap(P,(0,h,z),(.0,h+.30,z-.2),.13,.02),'back',.04)
    for k in range(9): a=k*.7; pts=[V3(math.cos(a+t*1.4)*1.22*math.cos((t-.5)*2.4),abs(math.sin(a+t*1.4))*.74*math.cos((t-.5)*2.4)+.02,(t-.5)*3.8) for t in np.linspace(0,1,14)]; p.add(lambda P,pts=pts:tube(P,pts,.07,.04),'root',.03)
    OUT['hump']=p.build(14000,'hump')
def write(path):
    b=glb.B(); b.j['extensionsUsed']=b.j['extensionsRequired']=['KHR_mesh_quantization']; b.j.update(scene=0,scenes=[dict(nodes=list(range(len(OUT))))],nodes=[],meshes=[],materials=[dict(name='widow',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.55))])
    lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
    for i,(k,(v,n,t,c)) in enumerate(OUT.items()):
        cc=np.zeros((len(c),4),np.uint16); cc[:,:3]=np.round(lin(c)*65535); cc[:,3]=65535
        a=dict(POSITION=b.acc(v.astype(np.float32),5126,'VEC3',mm=True,target=34962),NORMAL=b.acc(glb.i8n(n),5120,'VEC3',norm=True,target=34962,stride=4),COLOR_0=b.acc(cc,5123,'VEC4',norm=True,target=34962))
        b.j['meshes'].append(dict(name=k,primitives=[dict(attributes=a,indices=b.acc(t.astype(np.uint16 if len(v)<65535 else np.uint32).ravel(),5123 if len(v)<65535 else 5125,'SCALAR',target=34963),material=0)])); b.j['nodes'].append(dict(name=k,mesh=i)); print(k,len(v),len(t))
    b.write(path)
if __name__=='__main__':
    for f in (head,jaw,neck,arm,tail,hump): f()
    write(sys.argv[1]); print('ok')
