"""THE HUNTSMAN: Crowe after the needle. Long in the arm, blind, and all ear."""
import ink2; from ink2 import *
SC=1.24
HAIR=(.40,.38,.36)
SHAPE=dict(race={'caucasian':1},age=.55,muscle=.88,weight=.10,height=.5,prop=.5)
WARP=dict(head=1.06,eye=(1.0,.60),jaw=1.02,chin=.05,nose=.72,gaunt=.17,brow=.10,hands=1.36)
BLK=(.055,.030,.050); RED=(.620,.095,.050)
_s=mh.shape
def shp(**k):
    V=_s(**k); W_=W
    for s in 'LR':
        H=mh.bone_heads(V); hand=W_[:,[BI[x] for x in mh.BONES if x.endswith('.'+s) and (x.startswith('hand') or x[:2]=='f_' or x.startswith('thumb'))]].sum(1)
        a=H['forearm.'+s]; e=H['hand.'+s]; d=e-a; w=W_[:,BI['forearm.'+s]]; t=np.clip(((V-a)@d)/(d@d),0,1); V=V+np.outer((w*t+hand)*.26,d)
    return V
mh.shape=shp
def hp(k): return [(0,-104),(40,-98),(70,-70),(92,-46),(104,-34),(140,-20),(175,-6),(215,14),(262,26),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2
    for s in (1,-1):
        # lids grown shut, and stitched with it
        p.fill([(s*(ic[0]-7),ic[1]-10),(s*m,g['top']-11),(s*(oc[0]+10),oc[1]-6),(s*(oc[0]+7),oc[1]+12),(s*m,oc[1]+18),(s*(ic[0]-5),ic[1]+10)],BLK,.92)
        p.line([(s*(ic[0]-4),ic[1]+1),(s*m,ic[1]+4.5),(s*(oc[0]+6),oc[1]+1)],[1.,4.2,1.],RED)
        for q in np.linspace(.15,.9,5): x=s*(ic[0]+(oc[0]-ic[0])*q); p.line([(x-s*1.5,ic[1]-6),(x+s*1.5,ic[1]+12)],[.6,2.4,.6],RED)
        # the mouth goes too far back
        p.fill([(s*lx*.4,lz-3),(s*(lx+12),lz-13),(s*(lx+27),lz-29),(s*(lx+22),lz-14),(s*(lx+11),lz+3),(s*lx*.4,lz+8)],BLK,1)
        for q in np.linspace(.0,1,6): x=lx*.55+(lx*.45+20)*q; z=lz-1-22*q**1.6; p.fill([(s*(x-2.4),z-3),(s*(x+2.4),z-4),(s*(x+.4),z+5)],(.72,.64,.46),1)
        r=np.random.default_rng(3+(s>0)); x,z=s*(oc[0]+8),oc[1]+6; P=[(x,z)]
        for q in range(6): x+=s*r.uniform(1,8); z+=r.uniform(7,14); P.append((x,z))
        p.line(P,[4.]*4+[2.6,1.8,.3],RED); p.line([(s*(ic[0]+4),g['top']-12),(s*(ic[0]+12),g['top']-28),(s*(ic[0]+4),g['top']-44),(s*(ic[0]+14),g['top']-64)],[3.4,3.0,2.2,.2],RED)
        # nostrils, wide and wet
        p.fill([(s*3,g['nb']-9),(s*13,g['nb']-13),(s*17,g['nb']-3),(s*8,g['nb']+2)],BLK,1)
    p.fill([(-lx*.86,lz-3.4),(0,lz-4.6),(lx*.86,lz-3.4),(lx*.70,lz+7),(0,lz+9),(-lx*.70,lz+7)],BLK,1)
    for x in np.linspace(-lx*.6,lx*.6,6): p.fill([(x-2.4,lz-3.4),(x+2.4,lz-3.4),(x+.2,lz+4.6)],(.72,.64,.46),1); p.fill([(x+1,lz+8),(x+5,lz+8),(x+3,lz+1.5)],(.66,.58,.42),1)
st=dict(tone=(.400,.320,.290),shmul=(.58,.52,.62),hair=HAIR,lip=(.26,.13,.12),liph=(4,5),nosew=15,browt=5,browtilt=9,browgap=5,line=1.5,cheek=3.4,sad=0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='huntsman',scale=SC,shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=12,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(dict(trouser=.05,coat=.05,root=.0,felt=.02)),uvw=dict(root=.7,trouser=1.,coat=1.1,felt=.8,fur=1.,hair=.5),eyetex='huntsman_eye.webp')
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); H=c.HB; r=pt.ridged(P,8.,1,72); body=P[...,2]<k['chinz']-.02; q=body&(r>.968); e=body&(r>.942)&~q; col[e]=np.array(BLK); col[q]=np.array(RED); n=pt.vnoise(P,7,9); d=body&(n>.66)&~q&~e; col[d]*=.78
        # hands and forearms gone to bark
        g=np.abs(P[...,0])-abs(H['forearm.L'][0])-.05+(n-.5)*.16; w=body&(g>0); col[w&~q]=np.array((.215,.150,.140)); col[w&(pt.ridged(P,13,1,4)>.90)&~q]=np.array((.10,.06,.075)); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
def feelers(c):
    """his hat is part of him now, and what hangs under the brim is always moving"""
    hat(c,mat='felt',brim=.178,crown=.098,tris=1500,seed=12,lift=-.012); k=skinp.face_marks(c); cy=(k['mf']+k['back'])/2+.004; z=k['eye'][2]+.050*SC; rng=np.random.default_rng(21); M=[]
    for i in range(26):
        a=2*math.pi*(i+rng.uniform(-.3,.3))/26; d=np.array([math.sin(a),-math.cos(a),0]); front=max(0,math.cos(a)); 
        if front>.82: continue
        r0=.098*SC; L=rng.uniform(.16,.42)*(1-.45*front); o=np.array([0,cy,z])+d*r0*np.array([.92,1.12,1]); side=np.array([d[1],-d[0],0])*rng.uniform(-.06,.06)
        P=[o,o+d*.030+np.array([0,0,-L*.28]),o+d*.040+side*.6+np.array([0,0,-L*.62]),o+d*.022+side+np.array([0,0,-L])]; M.append(tube(P,[.0105,.0085,.006,.0012],6))
    # roots up through the crown
    for i in range(9):
        a=rng.uniform(0,6.283); d=np.array([math.sin(a),-math.cos(a),0]); o=np.array([0,cy,z+.060])+d*.082*SC; h=rng.uniform(.05,.16); M.append(tube([o-d*.02,o+d*.012+np.array([0,0,h*.4]),o+d*.004+np.array([0,0,h*.8]),o-d*.02+np.array([0,0,h])],[.013,.011,.007,.0015],6))
    bl.sel(*M); bpy.ops.object.join(); M[0].name='feelers'; add(c,M[0],1500,'root'); cfg.setdefault('rigid',{})['feelers']='head'
    # the wolf collar has grown into his shoulders
    H=c.HB; band(c,'ruff',join_tmp([c.body]),np.array(H['neck'])+np.array([0,.0,.02]),(0,-.32,1),.085,off=.010,thick=.040,mat='fur',tris=900,rows=6,jit=.030,Rmax=.26)
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    t=clean(trousers(c,ank=.10,tris=1200),8,.5,c); ragged(c,t,fl+.40,.24,9,holes=.05); co=clean(shirt(c,cut=.40,infl=.020,tris=1500,mat='coat',tuck=False,low=.16,open_front=(.10,zw-.2)),10,.5,c); ragged(c,co,zw-.12,.20,5,holes=.05); ragged_sleeve(c,co,.26,.24,6)
    c.cover[:]=False; body_cover(c,(Wg('hips')>.6)&(c.P[:,2]<zw+.02)); surf=join_tmp([c.body,co]); c.cfg['_surf']=join_tmp([t,co]); R_=lambda *a:np.array(a)
    seeds=[H['shoulder.R']+R_(-.03,.03,.03),H['shoulder.L']+R_(.03,.03,.03),H['spine.003']+R_(.06,.2,.2),H['spine.003']+R_(-.06,.2,.1),H['neck']+R_(-.05,.03,.03),H['neck']+R_(.05,.05,.03),H['upper_arm.R'],H['upper_arm.L'],H['forearm.R'],H['forearm.L'],H['hand.R'],H['hand.L'],H['spine.003']+R_(-.1,-.2,.12),H['head']+R_(-.07,-.02,.06),H['head']+R_(.07,-.02,.08),H['shin.L']]
    tendrils(c,surf,seeds,.42,.019,seed=5,tris=120,out=.015,steps=15); rng=np.random.default_rng(6); tb=bvh(surf); sp=[]
    for i in range(12):
        f=i/11; p=H['spine.001']*(1-f)+H['neck']*f+R_(rng.uniform(-.05,.05),.35,.02); h,n,_,_=tb.find_nearest(Vector(p)); L=.10+.20*math.sin(f*3.0)+rng.uniform(0,.05); u=(n+Vector((0,.15,.55))).normalized(); sd=Vector(rng.normal(size=3))*.03; sp.append(tube([h-n*.02,h+u*L*.4+sd*.4,h+u*L*.75+sd,h+u*L+sd*.3],[.020,.015,.009,.0015],6))
    bl.sel(*sp); bpy.ops.object.join(); sp[0].name='spikes'; add(c,sp[0],820,'root')
    # claws on every finger
    cl=[]
    for s in 'LR':
        for fn in ('f_index','f_middle','f_ring','f_pinky','thumb'):
            ks=[k for k in H if k.startswith(fn) and k.endswith('.'+s)]
            if len(ks)<2: continue
            ks.sort(); b_=np.array(H[ks[-1]]); a_=np.array(H[ks[-2]]); d=b_-a_; d/=np.linalg.norm(d)+1e-6; cl.append(tube([b_+d*.012,b_+d*.045,b_+d*.085+R_(0,-.012,-.010),b_+d*.115+R_(0,-.030,-.022)],[.011,.010,.006,.001],6))
    if cl: bl.sel(*cl); bpy.ops.object.join() if len(cl)>1 else None; cl[0].name='claws'; add(c,cl[0],60*len(cl),'claw')
    print('claws',len(cl)); feelers(c); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='root': r=flat(P,(.200,.115,.105),3,.30); q=pt.ridged(P,22,1,5)>.93; r[0][q]=(.50,.11,.06); return r
    if m=='claw': return flat(P,(.115,.080,.085),3,.2)
    if m=='felt': r=flat(P,(.250,.215,.180),9,.18); q=pt.ridged(P,12,1,8)>.93; r[0][q]=(.40,.09,.06); return r
    if m=='fur': return flat(P,(.200,.150,.115),6,.34)
    if m=='coat': return flat(P,(.215,.230,.185),3,.16,(.15,.11,.08),hem=waistz(c)+.05)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.4,1.4,1.4),curl=120)
    return flat(P,(.250,.205,.155),5,.14,(.18,.13,.09),hem=fl+.52)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/huntsman_eye.webp',iris=(.08,.03,.03),white=(.10,.05,.05),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st))),hair=None,morphs=False,skin_size=min(Z,1024))
