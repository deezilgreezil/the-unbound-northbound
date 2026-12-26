"""LETTIE, Caleb's sister, thirteen. Dressed warm, chin up."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines
HAIR=(.070,.048,.040)
LR=lambda n,v:{n%'l':v,n%'r':v}
SHAPE=dict(race={'african':1},gender='female',age=-.45,muscle=.30,weight=.36,height=-.30,prop=.7,extra={**LR('cheek/%s-cheek-volume-incr',.3),'head/head-round':.3,'head/head-age-decr':.4,'chin/chin-width-decr':.3})
WARP=dict(head=1.13,eye=(1.36,1.50),jaw=.95,chin=.01,nose=.86,gaunt=-.01,brow=.0,hands=1.04,mouth=.92)
def hp(k): return [(0,-58),(36,-55),(54,-46),(64,-30),(70,-8),(75,4),(80,2),(84,-16),(92,-24),(104,-16),(112,2),(125,20),(160,34),(210,42),(262,46),(262,-164),(0,-164)]
def ex(p,g): pass
st=dict(tone=(.500,.320,.215),hair=HAIR,lip=(.50,.255,.200),liph=(6.0,8.0),nosew=13.0,browt=6.0,browtilt=2.6,browgap=12,line=1.0,frown=0,cheek=0,naso=0,sad=1.0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='lettie',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=11,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.16,extrafolds2=lambda c:[],softn=softnormals(dict(dress=.05,shawl=.05,wrap=.03)),uvw=dict(dress=1.,shawl=1.,wrap=1.2,boot=.5,hair=.7),eyetex='lettie_eye.webp')
def head(): return start(cfg)
def puffs(c):
    # two short thick braids and a parting
    crop2(c,hp,h=.012,side=.008,clump=.0055,gap=.14,edge=9.); k=skinp.face_marks(c); obs=[]
    for s in (1,-1):
        p=np.array([s*.062,k['back']-.030,k['ear'][2]+.030]); P=[p+np.array([s*.006*i,.006*i,-.024*i]) for i in range(7)]; obs.append(tube(P,[.017*(1+.22*(i%2))*(1-.055*i) for i in range(7)],8))
    bl.sel(*obs); bpy.ops.object.join(); obs[0].name='braids'; add(c,obs[0],420,'hair'); cfg.setdefault('rigid',{})['braids']='head'
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.92,infl=.014,tris=1500,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.08,tris=700); k=skirt(c,bottom=.20,tris=1600,flare=1.22); clean(k,6,.5)
    band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.036,off=.0,thick=.005,mat='wrap',tris=280,Rmax=.4)
    tz=H['neck'][2]; sh=shell_torso(c,'shawl',.25,.026,'shawl',1200,low=.02,front_open=(.010,.030,tz-.10)); clean(sh,5,.5)
    body_cover(c,(Wg('hips','thigh.L','thigh.R')>.5)&(c.P[:,2]>fl+.26)&(c.P[:,2]<zw+.1)); puffs(c); c.cfg['_surf']=join_tmp([p[0] for p in c.parts if p[2]!='hair']); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': r=flat(P,(.640,.480,.260),3,.12,(.28,.20,.14),hem=fl+.26); g=(np.abs(((P[...,0]*22)%1)-.5)<.05); r[0][g]=r[0][g]*.72; return r
    if m=='shawl': return flat(P,(.270,.300,.380),5,.12)
    if m=='wrap': return flat(P,(.440,.150,.110),4,.0)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=130)
    return flat(P,(.180,.120,.085),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/lettie_eye.webp',iris=(.20,.11,.055),white=(.94,.90,.85),ri=.126); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
