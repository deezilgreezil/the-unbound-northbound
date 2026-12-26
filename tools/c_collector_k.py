"""THE COLLECTOR: what was holding the dress up."""
import ink2; from ink2 import *; import c_beaumont_k as B0; from c_beaumont_k import HAIR,IV,WINE,GOLD
BLK=(.055,.030,.050); RED=(.640,.090,.050); BARK=(.230,.150,.140)
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; r=np.random.default_rng(9)
    # her right side has let go: the cheek hangs, and there is no face behind it
    s=-1
    p.fill([(s*(ic[0]-5),ic[1]-13),(s*(oc[0]+9),oc[1]-15),(s*(oc[0]+22),oc[1]+4),(s*(oc[0]+20),lz-20),(s*(lx+22),lz+2),(s*(lx+4),lz-6),(s*(ic[0]+2),ic[1]+22),(s*(ic[0]-6),ic[1]+6)],BLK,1)
    p.fill([(s*(ic[0]+3),ic[1]-2),(s*((ic[0]+oc[0])/2),ic[1]-9),(s*(oc[0]+2),oc[1]-1),(s*((ic[0]+oc[0])/2),ic[1]+8)],RED,1)
    p.fill([(s*((ic[0]+oc[0])/2-3),ic[1]-4),(s*((ic[0]+oc[0])/2+3),ic[1]-4),(s*((ic[0]+oc[0])/2+2),ic[1]+4),(s*((ic[0]+oc[0])/2-2),ic[1]+4)],(.98,.72,.30),1)
    for q in range(6): x=s*(oc[0]-4+q*4.2); z=oc[1]+18+q*3; p.line([(x,z-10),(x+s*2,z+4),(x-s*1,z+22)],[.4,2.8,.4],RED)
    for q in np.linspace(0,1,7): x=s*(lx*.2+(lx+20)*q); p.fill([(x-2.2,lz-7-12*q),(x+2.2,lz-7-12*q),(x+.3,lz+4-12*q)],(.80,.72,.54),1)
    # the other half is still very lovely, and coming away in plates
    s=1; o=oc
    p.line([(s*(o[0]+1),o[1]-2.0),(s*(o[0]+9.0),o[1]-7.5)],[3.2,.2],B)
    for a in ([(4,g['by']-40),(9,g['by']-20),(3,g['by']-2),(8,ic[1]+16),(3,lz-20),(5,lz+20)],[(8,ic[1]+16),(26,ic[1]+24),(40,ic[1]+16),(58,ic[1]+30)],[(26,ic[1]+24),(22,lz-12),(34,lz+6)],[(9,g['by']-20),(32,g['by']-30),(46,g['by']-18)]): p.line(a,[2.6]*(len(a)-1)+[.4],BLK); p.line([(x+.8,z) for x,z in a],[1.]*(len(a)-1)+[.2],RED)
    p.line([(-lx*.9,lz-2),(0,lz-1),(lx*1.05,lz-5)],[2.6,3.4,.6],BLK)
st=dict(B0.st); st.update(extra=ex)
cfg=dict(B0.cfg); cfg.update(name='collector',scale=1.08,seed=29,rigid={},eyetex='collector_eye.webp',softn=softnormals(dict(gown=.05,bodice=.05,hair=.03,wine=.03,root=.0)),uvw=dict(gown=1.2,bodice=1.1,hair=1.,boot=.3,wine=.6,gold=.4,root=.7)); B0.cfg=cfg
def dress_():
    c=start(cfg); zw=waistz(c)+.02; H=c.HB; fl=c.fl; R_=lambda *a:np.array(a)
    s=shirt(c,cut=.80,infl=.006,tris=1700,mat='bodice',tuck=True,low=.08); clean(s,12,.5,c); ragged_sleeve(c,s,.46,.22,5)
    k=skirt(c,'gown',bottom=.34,tris=3000,flare=1.24); clean(k,6,.5); B0.crin(k,c,zw,.42); ragged(c,k,fl+.62,.30,9,holes=.0)
    B0.trims(c,s,k,zw,False); body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R','foot.L','foot.R')>.3)&(c.P[:,2]<zw+.02))
    B0.updo(c,False); surf=join_tmp([c.body,s]); c.cfg['_surf']=join_tmp([s,k]); 
    seeds=[H['shoulder.R']+R_(-.03,.03,.03),H['spine.003']+R_(-.08,-.2,.10),H['spine.003']+R_(-.04,-.2,.02),H['neck']+R_(-.05,-.03,.04),H['neck']+R_(-.04,.05,.03),H['upper_arm.R'],H['upper_arm.R']+R_(0,.03,-.05),H['forearm.R'],H['forearm.R']+R_(0,-.03,0),H['hand.R'],H['head']+R_(-.07,-.05,.05),H['forearm.L'],H['hand.L'],H['spine.003']+R_(.06,.2,.1)]
    tendrils(c,surf,seeds,.40,.017,seed=5,tris=120,out=.013,steps=15)
    # the back of the bodice has split, and it stands up out of there like a collar
    rng=np.random.default_rng(6); tb=bvh(surf); sp=[]
    for i in range(14):
        f=i/13; a=(f-.5)*2.5; p=H['spine.003']+R_(math.sin(a)*.13,.30,.10+.05*math.cos(a)); h,n,_,_=tb.find_nearest(Vector(p)); L=.24+.20*math.cos(a*1.1)+rng.uniform(0,.05); u=Vector((math.sin(a)*.75,.42,1.0)).normalized(); sd=Vector(rng.normal(size=3))*.022
        sp.append(tube([h-n*.02,h+u*L*.4+sd*.4,h+u*L*.78+sd,h+u*L+sd*.3+Vector((0,-.05,.0))],[.019,.014,.008,.0014],6))
    bl.sel(*sp); bpy.ops.object.join(); sp[0].name='ruff'; add(c,sp[0],1100,'root')
    cl=[]
    for s_ in 'LR':
        for fn in ('f_index','f_middle','f_ring','f_pinky','thumb'):
            ks=[k_ for k_ in H if k_.startswith(fn) and k_.endswith('.'+s_)]
            if len(ks)<2: continue
            ks.sort(); b_=np.array(H[ks[-1]]); a_=np.array(H[ks[-2]]); d=b_-a_; d/=np.linalg.norm(d)+1e-6; cl.append(tube([b_+d*.010,b_+d*.045,b_+d*.090+R_(0,-.012,-.010),b_+d*.130+R_(0,-.030,-.022)],[.010,.009,.006,.001],6))
    if cl: bl.sel(*cl); bpy.ops.object.join(); cl[0].name='claws'; add(c,cl[0],60*len(cl),'root')
    return c
def painter(c,m,nm,P,N,ao):
    if m=='root': r=flat(P,(.200,.110,.105),3,.30); q=pt.ridged(P,20,1,5)>.93; r[0][q]=(.56,.10,.05); return r
    r=B0.painter(c,m,nm,P,N,ao)
    if m in('gown','bodice'):
        n=pt.vnoise(P,9,4); z=P[...,2]-c.fl; g=m=='gown'
        k=pt.vnoise(P,26,4)*.7+pt.vnoise(P,60,5)*.3+(np.clip((.62-z)*1.3,0,.5) if g else -.05); q=k>.80; r[0][q]*=np.array((.60,.40,.38))
        e=pt.ridged(P,7,1,31)>.955; e=e&(n>.42)&((z>99) if g else True); r[0][e]=(.46,.07,.06)
    return r
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); H=c.HB; r=pt.ridged(P,8.,1,72); n=pt.vnoise(P,7,9); body=P[...,2]<k['chinz']-.01
        g=np.abs(P[...,0])-abs(H['forearm.L'][0])-.02+(n-.5)*.16; w=body&((g>0)|((P[...,0]<-.02)&(P[...,2]>H['spine.003'][2]))); col[w]=np.array(BARK); col[w&(pt.ridged(P,13,1,4)>.90)]=np.array((.10,.06,.075)); q=body&(r>.965); col[q]=np.array(RED); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=dress_()
    for q in c.parts:
        Q=bl.co(q[0]); n=~np.isfinite(Q).all(1); me=q[0].data; tr=sum(len(f.vertices)-2 for f in me.polygons); print('PART',q[0].name,q[2],len(Q),tr,q[1],'bad',int(n.sum()),'max',np.abs(Q[~n]).max() if (~n).any() else None,flush=True)
    ink.eye_tex(ink.INKOUT+'/collector_eye.webp',iris=(.36,.50,.42),white=(.97,.92,.86),ri=.098); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,morphs=False,skin_size=min(Z,1024))
