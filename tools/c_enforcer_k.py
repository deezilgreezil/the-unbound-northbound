"""An enforcer of the Order. The collar was made to stay on whatever happened to the neck."""
import ink2; from ink2 import *; import c_cobb_k as K0
SC=1.12; IR=(.330,.325,.355); BLK=(.055,.035,.050); RED=(.640,.110,.050)
SHAPE=dict(race={'caucasian':1},age=.42,muscle=.92,weight=.60,height=.62,prop=.5,extra={'chin/chin-width-incr':.6,'chin/chin-height-incr':.3})
WARP=dict(head=1.02,eye=(1.04,.92),jaw=1.12,chin=.06,nose=.96,gaunt=.06,brow=.09,hands=1.26)
def hp(k): return [(0,-90),(40,-88),(70,-70),(92,-40),(130,-34),(175,-10),(262,10),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2; r=np.random.default_rng(3)
    for s in (1,-1):
        p.fill([(s*(ic[0]-5),ic[1]-6),(s*m,g['top']-8),(s*(oc[0]+7),oc[1]-6),(s*(oc[0]+6),oc[1]+8),(s*m,oc[1]+13),(s*(ic[0]-3),ic[1]+9)],BLK,1)
        p.fill([(s*ic[0],ic[1]+1),(s*m,ic[1]-5),(s*(oc[0]+1),oc[1]+1),(s*m,ic[1]+5)],(1.,.62,.26),1)
        for q in range(3):
            x=s*(oc[0]+2+q*8); z=oc[1]-16-q*3; P_=[(x,z)]
            for j in range(5): x+=s*r.uniform(-2,4); z-=r.uniform(8,14); P_.append((x,z))
            p.line(P_,[3.,2.6,2.2,1.6,.9,.1],BLK); p.line([(a+.6,b) for a,b in P_],[1.1,1.,.8,.6,.4,.1],RED)
    # the plate: cheekbone to throat, riveted, with a grille to shout through
    top=ic[1]+15; E=oc[0]+22
    out=[(0,top-2),(ic[0]+6,top+1),(m+6,top+8),(E,top+10),(E+3,lz+8),(E-8,lz+44),(20,lz+66),(0,lz+68)]
    p.fill([(a,b) for a,b in out]+[(-a,b) for a,b in out[::-1]],BLK,1)
    ins=[(0,top+2),(ic[0]+5,top+5),(m+5,top+12),(E-4,top+14),(E-1,lz+8),(E-11,lz+40),(18,lz+61),(0,lz+63)]
    p.fill([(a,b) for a,b in ins]+[(-a,b) for a,b in ins[::-1]],IR,1)
    p.fill([(0,top+2),(ic[0]+5,top+5),(m+5,top+12),(m-4,lz+6),(14,lz+30),(0,lz+32)],(.44,.435,.47),1)
    p.line([(0,top+4),(0,lz+60)],[1.6,2.4],BLK)
    for q in range(4): z=lz-6+q*8; p.line([(-lx*.86+q*2,z),(lx*.86-q*2,z)],[3.6,3.6],BLK)
    for s in (1,-1):
        for a,b in ((E-10,top+22),(E-8,lz+6),(E-18,lz+34),(24,lz+52),(ic[0]+9,top+13)): p.fill([(s*a+3.4*math.cos(t),b+3.4*math.sin(t)) for t in np.linspace(0,6.283,9)],(.62,.60,.60),1); p.line([(s*a-3,b+4),(s*a+3,b+4)],[.8,.8],BLK)
st=dict(tone=(.600,.500,.470),hair=(.10,.09,.09),lip=(.30,.20,.20),liph=(3.0,4.2),nosew=15.5,browt=8.0,browtilt=9.0,browgap=5.0,line=1.5,cheek=0,sad=0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(K0.cfg); cfg.update(name='enforcer',scale=SC,shape=SHAPE,warp=warp(**WARP),seed=67,rigid={},eyetex='enforcer_eye.webp',softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02,iron=.0,root=.0)),uvw=dict(coat=1.15,vest=1.,linen=.8,trouser=.7,boot=.6,hair=.4,felt=.8,leather=.7,scarf=.4,iron=.9,root=.6)); K0.cfg=cfg
def hair(c): hat(c,brim=.092,crown=.088,tris=900,seed=21,lift=.012)
K0.hair=hair
def dress_():
    c=K0.dress_(); H=c.HB; R_=lambda *a:np.array(a)*SC
    surf=join_tmp([p[0] for p in c.parts if p[2] in('coat','linen','vest','scarf')]+[c.body]); N_=np.array(H['neck'])
    # collar: two halves, a hasp, and a ring at the nape
    nk=join_tmp([c.body]); band(c,'ironcollar',nk,N_+R_(0,-.006,.046),(0,-.20,1),.066*SC,off=.026*SC,thick=.018*SC,mat='iron',tris=520,rows=3,Rmax=.17)
    h=bvh(surf).ray_cast(Vector(tuple(N_+R_(0,-1,.0))),Vector((0,1,0)),2)[0]; y=(h.y if h else N_[1]-.09*SC)
    add(c,box('hasp',(.050*SC,.030*SC,.070*SC),(0,y-.030*SC,N_[2]+.004*SC),.006,seg=1),60,'iron'); cfg['rigid']['hasp']='spine.003'
    for q in 'LR': a=np.array(H[f'forearm.{q}']);e=np.array(H[f'hand.{q}']); band(c,'shackle'+q,surf,a+(e-a)*.80,e-a,.070*SC,off=.008*SC,thick=.014*SC,mat='iron',tris=300,Rmax=.16)
    tendrils(c,surf,[H['shoulder.R']+R_(-.03,.03,.03),H['shoulder.L']+R_(.03,.03,.03),H['neck']+R_(-.05,-.02,.02),H['neck']+R_(.05,-.02,.02),H['forearm.R'],H['forearm.L']],.30,.014,seed=9,tris=110,out=.012,steps=11)
    for q in list(c.parts):
        if q[2]=='coat' and q[0].name.startswith('tails'): ragged(c,q[0],c.fl+.44*SC,.14,7,holes=.0)
    return c
def painter(c,m,nm,P,N,ao):
    H=c.HB; fl=c.fl
    if m=='iron': r=flat(P,IR,3,.22); q=pt.ridged(P,14,1,5)>.95; r[0][q]=(.34,.17,.09); return r
    if m=='root': r=flat(P,(.215,.130,.110),3,.30); q=pt.ridged(P,18,1,5)>.93; r[0][q]=RED; return r
    if m=='coat': return flat(P,(.120,.160,.150),3,.10,(.10,.09,.08),hem=fl+.60)
    if m=='vest': return flat(P,(.235,.175,.120),4,.06)
    if m=='linen': r=flat(P,(.34,.31,.28),1,.06); return r
    if m=='scarf': return flat(P,(.120,.100,.100),6,.1)
    if m=='felt': r=flat(P,(.095,.115,.115),9,.12); k=np.abs(P[...,2]-(c.zb+.018))<.006; r[0][k]=(.30,.28,.30); return r
    if m=='trouser': return flat(P,(.190,.165,.150),5,.12,(.13,.10,.08),hem=fl+.30)
    if m=='boot': return flat(P,(.095,.080,.078),2,.2,(.16,.12,.09),hem=fl+.10)
    if m=='brass': return flat(P,(.50,.49,.50),3,.2)
    return flat(P,(.170,.115,.085),7,.12)
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); H=c.HB; body=P[...,2]<k['chinz']-.01; q=body&(pt.ridged(P,8.,1,72)>.955); col[q]=np.array(RED); g=body&(np.abs(P[...,0])>abs(H['hand.L'][0])-.02); col[g]=col[g]*.5+np.array((.16,.10,.095))*.5; return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/enforcer_eye.webp',iris=(1.,.62,.26),white=(1.,.74,.40),ri=.100); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,morphs=False,skin_size=min(Z,1024))
