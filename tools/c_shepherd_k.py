"""THE SHEPHERD: Voss, with everybody he ever comforted speaking out of him at once."""
import ink2; from ink2 import *; import c_voss_k as V0, c_ashcroft_k as A0
from c_voss_k import SIL,hp
BLK=(.055,.030,.050); RED=(.640,.090,.050); BARK=(.230,.150,.140); SC=1.34
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2; r=np.random.default_rng(5)
    for s in (1,-1):
        # nothing behind the eyes but light
        p.fill([(s*(ic[0]-6),ic[1]-9),(s*m,g['top']-12),(s*(oc[0]+10),oc[1]-9),(s*(oc[0]+9),oc[1]+10),(s*m,oc[1]+19),(s*(ic[0]-3),ic[1]+13)],BLK,1)
        p.fill([(s*(ic[0]),ic[1]+1),(s*m,ic[1]-7),(s*(oc[0]+2),oc[1]+1),(s*m,ic[1]+8)],(1.,.80,.42),1); p.fill([(s*(m-4),ic[1]),(s*m,ic[1]-3),(s*(m+4),ic[1]),(s*m,ic[1]+3)],(1.,.97,.86),1)
        # it runs down his face like tears
        for q in range(4):
            x=s*(ic[0]+4+q*9); z=oc[1]+14; P_=[(x,z)]
            for j in range(5): x+=s*r.uniform(-3,3.5); z+=r.uniform(9,15); P_.append((x,z))
            p.line(P_,[4.,3.6,3.,2.2,1.4,.2],BLK); p.line([(a+.8,b) for a,b in P_],[1.6,1.6,1.3,1.,.6,.1],RED)
        # jaw comes down to the collar
        p.fill([(0,lz-12),(s*lx*.6,lz-14),(s*(lx+12),lz-8),(s*(lx+16),lz+18),(s*(lx+9),lz+46),(s*lx*.6,lz+60),(0,lz+63)],BLK,1)
        for q in np.linspace(.05,1,6): x=(lx+3)*q; p.fill([(s*(x-2.6),lz-9),(s*(x+2.6),lz-9),(s*(x+.2),lz+2-3*q)],(.84,.78,.62),1); p.fill([(s*(x*.8-2.4),lz+58-14*q),(s*(x*.8+2.4),lz+58-14*q),(s*x*.8,lz+44-13*q)],(.78,.70,.54),1)
    p.fill([(-8,lz+30),(8,lz+30),(12,lz+54),(-12,lz+54)],RED,1)
st=dict(V0.st); st.update(extra=ex,browtilt=7,browt=6)
cfg=dict(V0.cfg); cfg.update(name='shepherd',scale=SC,seed=53,rigid={},eyetex='shepherd_eye.webp',softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02,root=.0)),uvw=dict(coat=1.15,vest=1.,linen=.8,trouser=.7,boot=.5,hair=.7,scarf=.8,root=.9)); A0.cfg=cfg
def dress_():
    A0.hair=lambda c:crop2(c,hp,h=.020,side=.012,clump=.007,gap=.12,edge=8.); c=A0.dress_(); H=c.HB; fl=c.fl; R_=lambda *a:np.array(a)*SC
    for q in list(c.parts):
        if q[2]=='coat': ragged(c,q[0],fl+.62*SC,.34,7,holes=.0)
    surf=join_tmp([p[0] for p in c.parts if p[2] in('coat','linen','vest')]+[c.body]); rng=np.random.default_rng(8)
    seeds=[H['shoulder.R']+R_(-.03,.03,.03),H['shoulder.L']+R_(.03,.03,.03),H['spine.003']+R_(.06,-.2,.1),H['spine.003']+R_(-.05,-.2,.0),H['spine.002']+R_(.03,-.2,.0),H['neck']+R_(-.05,-.03,.03),H['neck']+R_(.05,-.03,.03),H['upper_arm.R'],H['upper_arm.L'],H['forearm.R'],H['forearm.L'],H['hand.R'],H['hand.L'],H['thigh.R']+R_(-.05,-.2,-.1),H['thigh.L']+R_(.05,-.2,-.1)]
    tendrils(c,surf,seeds,.46,.020,seed=5,tris=130,out=.016,steps=15)
    # a nimbus. In the painted ones it is gold
    k=skinp.face_marks(c); cy=k['back']+.045*SC; cz=k['eye'][2]+.03*SC; M=[]
    for i in range(23):
        a=2*math.pi*i/23+rng.uniform(-.05,.05)
        if math.cos(a)<-.72: continue
        L=(.20+.13*(i%2)+rng.uniform(-.02,.03))*SC; d=np.array([math.sin(a),0,math.cos(a)]); s_=np.array([d[2],0,-d[0]]); w=rng.uniform(-.03,.03)*SC; o=np.array([0,cy,cz])
        M.append(tube([np.array([0,k['back']-.05*SC,cz])+d*.05*SC,o+d*.115*SC,o+d*(.115*SC+L*.45)+s_*w+R_(0,.02,0),o+d*(.115*SC+L*.8)-s_*w+R_(0,.012,0),o+d*(.115*SC+L)+R_(0,-.02,0)],[.016*SC,.015*SC,.011*SC,.006*SC,.001],6))
    for rr in (.150,.178):
        T=np.linspace(-2.25,2.25,30); M.append(tube([np.array([math.sin(t)*rr*SC,cy+.012*SC+rng.uniform(-.004,.004),cz+math.cos(t)*rr*SC*(1+rng.uniform(-.02,.02))]) for t in T],[.0095*SC]*30,6))
    bl.sel(*M); bpy.ops.object.join(); M[0].name='nimbus'; add(c,M[0],2600,'root'); cfg['rigid']['nimbus']='head'
    # hands: longer than he needs
    cl=[]
    for s_ in 'LR':
        for fn in ('f_index','f_middle','f_ring','f_pinky','thumb'):
            ks=[k_ for k_ in H if k_.startswith(fn) and k_.endswith('.'+s_)]
            if len(ks)<2: continue
            ks.sort(); b_=np.array(H[ks[-1]]); a_=np.array(H[ks[-2]]); d=b_-a_; d/=np.linalg.norm(d)+1e-6; cl.append(tube([b_+d*.012,b_+d*.06,b_+d*.12+R_(0,-.012,-.010),b_+d*.17+R_(0,-.030,-.022)],[.0125,.011,.007,.001],6))
    bl.sel(*cl); bpy.ops.object.join(); cl[0].name='claws'; add(c,cl[0],60*len(cl),'root'); return c
def painter(c,m,nm,P,N,ao):
    if m=='root': r=flat(P,(.235,.140,.115),3,.30); q=pt.ridged(P,18,1,5)>.93; r[0][q]=(.66,.20,.07); return r
    r=V0.painter(c,m,nm,P,N,ao)
    if m in('coat','trouser','vest'): e=pt.ridged(P,6,1,31)>.965; r[0][e]=(.42,.07,.05)
    return r
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); H=c.HB; r=pt.ridged(P,8.,1,72); n=pt.vnoise(P,7,9); body=P[...,2]<k['chinz']-.01
        g=np.abs(P[...,0])-abs(H['forearm.L'][0])-.02+(n-.5)*.16; w=body&(g>0); col[w]=np.array(BARK); col[w&(pt.ridged(P,13,1,4)>.90)]=np.array((.10,.06,.075)); q=body&(r>.965); col[q]=np.array(RED); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=dress_()
    for q in c.parts:
        Q=bl.co(q[0]); print('PART',q[0].name,q[2],len(Q),'bad',int((~np.isfinite(Q).all(1)).sum()),flush=True)
    ink.eye_tex(ink.INKOUT+'/shepherd_eye.webp',iris=(.98,.78,.40),white=(1.,.90,.62),ri=.090); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,morphs=False,skin_size=min(Z,1024))
