import sys; import ink2; from ink2 import *
which=(sys.argv[1] if len(sys.argv)>1 and sys.argv[1] in 'ab' else os.environ.get('WHICH','a')); A_ON=which=='a'
SHAPE=dict(race={'african':1},age=.3,muscle=.42,weight=.12,height=.15,prop=.45) if A_ON else dict(race={'african':.85,'caucasian':.15},gender='female',age=.35,muscle=.4,weight=.18,height=.1,prop=.5)
WARP=dict(head=1.06,eye=(1.30,1.40),jaw=.88,chin=.03,nose=.88,gaunt=.12,brow=.05,hands=1.20)
def hp(k): return [(0,-164),(262,-164)] if False else [(0,-70),(40,-66),(62,-52),(84,-36),(100,-26),(140,-22),(175,-8),(215,14),(262,26),(262,-164),(0,-164)]
BLK=(.055,.030,.050); RED=(.560,.085,.050)
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2
    for s in (1,-1):
        p.fill([(s*(ic[0]-5),ic[1]-9),(s*m,g['top']-8),(s*(oc[0]+8),oc[1]-4),(s*(oc[0]+5),oc[1]+11),(s*m,oc[1]+17),(s*(ic[0]-3),ic[1]+9)],BLK,.78)
        p.fill([(s*(lx+30),lz-46),(s*(lx+33),lz-26),(s*(lx+22),lz-6),(s*(lx+10),lz+2),(s*(lx+13),lz-14),(s*(lx+20),lz-32)],np.array(g['S'])*.42,1)
        p.line([(s*(lx+31),lz-47),(s*(lx+17),lz-25),(s*(lx+9),lz-3)],[.3,2.4,.3],B)
        r=np.random.default_rng(3+(s>0)); x,z=s*(oc[0]+4),oc[1]+8   # the Root under the skin
        P=[(x,z)]
        for q in range(5): x+=s*r.uniform(1,7); z+=r.uniform(8,16); P.append((x,z))
        p.line(P,[3.4]*3+[2.6,1.8,.3],RED); p.line([P[2],(P[2][0]-s*9,P[2][1]+8),(P[2][0]-s*13,P[2][1]+20)],[2.4,1.8,.2],RED)
        P=[(s*(ic[0]+6),g['top']-10),(s*(ic[0]+10),g['top']-24),(s*(ic[0]+4),g['top']-36),(s*(ic[0]+11),g['top']-52)]; p.line(P,[2.8,2.6,2.0,.2],RED)
    p.fill([(-lx*.86,lz-1.4),(0,lz-2.6),(lx*.86,lz-1.4),(lx*.70,lz+4.8),(0,lz+6.4),(-lx*.70,lz+4.8)],BLK,1); 
    for x in np.linspace(-lx*.62,lx*.62,7): p.fill([(x-2.0,lz-1.6),(x+2.0,lz-1.6),(x+1.4,lz+2.6),(x-1.4,lz+2.6)],(.62,.55,.40),1)
st=dict(tone=(.355,.300,.260),shmul=(.60,.56,.66),hair=(.10,.075,.070),lip=(.26,.165,.150),liph=(4.2,5.2),nosew=14.5,browt=5.6,browtilt=6.0,browgap=7.5,line=1.4,cheek=0,sad=4.0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
def sk(c,paint):
    """drawn cracks where the Root has come through the skin of the body"""
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); r=pt.ridged(P,10.,1,c.cfg['seed']+60); body=P[...,2]<k['chinz']-.02; q=body&(r>.972); e=body&(r>.950)&~q; col[e]=np.array(BLK); col[q]=np.array(RED); n=pt.vnoise(P,8,9); d=body&(n>.68)&~q&~e; col[d]=col[d]*.80; return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
cfg=dict(name='hollow_'+which,shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=1 if A_ON else 5,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(dict(trouser=.05,linen=.05,dress=.05,root=.0)),uvw=dict(root=.7,trouser=1.1,linen=1.1,dress=1.1,hair=.6),eyetex='hollow_eye.webp')
def head(): return start(cfg)
def hair(c): return crop2(c,hp,h=.012 if A_ON else .030,side=.004 if A_ON else .018,clump=.007,gap=.16,edge=8.)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    if A_ON:
        t=clean(trousers(c,ank=.10,tris=1100),8,.5,c); ragged(c,t,fl+.36,.22,9,holes=.05); c.cover[:]=False; surf=c.body; c.cfg['_surf']=t
        seeds=[H['shoulder.R']+np.array([-.03,.03,.03]),H['spine.003']+np.array([.05,.12,.16]),H['spine.003']+np.array([-.06,.12,.10]),H['neck']+np.array([-.05,.03,.03]),H['spine.002']+np.array([.04,-.14,.10]),H['upper_arm.R'],H['spine.003']+np.array([-.10,-.12,.12]),H['neck']+np.array([.02,.06,.06]),H['forearm.R'],H['shin.L'],H['head']+np.array([-.07,-.02,.06])]
    else:
        o=clean(shirt(c,cut=.35,infl=.015,tris=1300,tuck=False,low=.10),10,.5,c); s=clean(skirt(c,bottom=.30,tris=1100,flare=1.08,frames=22),5,.5); ragged(c,s,fl+.42,.30,4,holes=.05); ragged_sleeve(c,o,.12,.2,6); c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.6)&(np.abs(c.P[:,2]-zw)<.12)); surf=join_tmp([c.body,o]); c.cfg['_surf']=join_tmp([o,s])
        seeds=[H['shoulder.L']+np.array([.03,.03,.03]),H['neck']+np.array([.05,.03,.05]),H['upper_arm.L'],H['forearm.L'],H['neck']+np.array([-.02,.06,.03]),H['head']+np.array([.07,.0,.05]),H['forearm.R'],H['shin.R']]
    tendrils(c,surf,seeds,.30,.015,seed=cfg['seed'],tris=110,out=.013,steps=14)
    rng=np.random.default_rng(cfg['seed']); t=bvh(surf); sp=[]
    for i in range(7):
        p=H['spine.003']+np.array([rng.uniform(-.11,.11),.2,rng.uniform(-.02,.30)]); h,n,_,_=t.find_nearest(Vector(p)); L=rng.uniform(.08,.20); u=(n+Vector((0,0,.8))+Vector(rng.normal(size=3))*.25).normalized(); sd=Vector(rng.normal(size=3))*.03; sp.append(tube([h-n*.01,h+u*L*.4+sd*.4,h+u*L*.75+sd,h+u*L+sd*.3],[.014,.011,.007,.0015],6))
    bl.sel(*sp); bpy.ops.object.join(); sp[0].name='spikes'; add(c,sp[0],520,'root'); hair(c); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='root': r=flat(P,(.200,.115,.105),3,.30); q=pt.ridged(P,24,1,5)>.93; r[0][q]=(.46,.10,.06); return r
    if m=='linen': return flat(P,(.560,.520,.450),6,.14,(.30,.22,.16),hem=waistz(c)-.05)
    if m=='dress': return flat(P,(.400,.330,.290),6,.14,(.24,.17,.13),hem=fl+.55)
    if m=="hair": return hairpaint(P,N,(.10,.075,.070),2,shine=(1.7,1.6,1.6),curl=120)
    return flat(P,(.300,.270,.260),2,.14,(.22,.15,.11),hem=fl+.48)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/hollow_eye.webp',iris=(.95,.56,.12),white=(.52,.30,.20),ri=.120); Z=int(os.environ.get('TEX','2048')); Z=min(Z,1024); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st))),hair=None,morphs=False,skin_size=Z)
