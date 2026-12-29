"""Miss Amelia Shaw. Twenty-eight, born free in Philadelphia, teaches fifty-three children and eleven grandmothers in one room."""
import ink2; from ink2 import *; from c_dinah_k import folds
HAIR=(.060,.042,.036)
SHAPE=dict(race={'african':1},gender='female',age=.12,muscle=.40,weight=.34,height=.34,prop=.9,extra={'head/head-oval':.7,'forehead/forehead-scale-vert-incr':.3,'nose/nose-scale-vert-incr':.3,'nose/nose-width3-decr':.2,'cheek/l-cheek-bones-incr':.5,'cheek/r-cheek-bones-incr':.5,'chin/chin-width-decr':.4,'chin/chin-prominent-incr':.3,'mouth/mouth-lowerlip-volume-incr':.4})
WARP=dict(head=1.06,eye=(1.26,1.22),jaw=.90,chin=.05,nose=.92,gaunt=.03,brow=.0,hands=1.06)
def hp(k): return [(0,-92),(14,-78),(40,-64),(60,-46),(70,-24),(76,-4),(82,4),(88,-8),(100,-14),(114,4),(128,22),(160,34),(210,44),(262,48),(262,-164),(0,-164)]
def ex(p,g):
    o=g['oc']; B=g['B']; ic=g['ic']; m=(ic[0]+o[0])/2; zc=(ic[1]+o[1])/2+1
    for s in (1,-1):
        p.line([(s*(o[0]+1),o[1]-2.0),(s*(o[0]+8.0),o[1]-6.0)],[2.8,.2],B)
        p.line([(s*(m+23*math.cos(t)),zc+18*math.sin(t)) for t in np.linspace(0,6.283,22)],[2.0]*22,(.52,.44,.30)); p.line([(s*(m+23),zc-2),(s*(m+44),zc-6),(s*98,zc-8)],[2.2]*3,(.42,.34,.22))
    p.line([(-(m-23),zc-3),(0,zc-9),(m-23,zc-3)],[2.4]*3,(.52,.44,.30))
st=dict(tone=(.395,.245,.170),hair=HAIR,lip=(.500,.235,.190),liph=(7.0,9.4),nosew=14.6,browt=6.8,browtilt=-1.0,browgap=10.5,line=1.15,frown=0,cheek=0,naso=0,sad=.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='amelia',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=28,nobake=1,ink=paintfolds(),folds2=folds('gown','gown'),hemz=.03,extrafolds2=lambda c:[],softn=softnormals(dict(gown=.05,bodice=.05,hair=.03,linen=.02)),uvw=dict(gown=1.3,bodice=1.1,hair=1.,boot=.3,linen=.6,brass=.3),eyetex='amelia_eye.webp')
def updo(c):
    crop2(c,hp,h=.018,side=.012,clump=.0035,gap=.10,edge=9.); k=skinp.face_marks(c); e=k['eye'][2]; y=k['back']; M=[]
    for q in range(3): r=.040-.009*q; M.append(tube(np.array([[r*math.cos(t),y+.020+.012*q,e+.052+r*.9*math.sin(t)] for t in np.linspace(0,6.283,15)]),[.017]*15,8))
    bl.sel(*M); bpy.ops.object.join(); M[0].name='bun'; add(c,M[0],700,'hair'); cfg.setdefault('rigid',{})['bun']='head'
def dress_():
    c=start(cfg); zw=waistz(c)+.015; H=c.HB; fl=c.fl
    s=shirt(c,cut=.97,infl=.009,tris=1700,mat='bodice',tuck=True,low=.08); clean(s,12,.5,c); boots(c,top=.07,tris=500); k=skirt(c,'gown',bottom=.03,tris=2400,flare=1.42); clean(k,6,.5); c.skirt=k
    tz=H['neck'][2]; band(c,'collar',join_tmp([s,c.body]),[0,H['neck'][1]-.002,tz+.010],(0,-.24,1),.046,off=.002,thick=.006,mat='linen',tris=360,rows=5,Rmax=.13)
    p=bvh(join_tmp([s,c.parts[-1][0]])).ray_cast(Vector((0,-1,tz-.006)),Vector((0,1,0)),2)[0]
    if p: add(c,box('pin',(.024,.010,.024),(p.x,p.y-.004,p.z),.007,seg=2),60,'brass'); cfg.setdefault('rigid',{})['pin']='neck'
    band(c,'belt',join_tmp([s,k]),[0,H['hips'][1],zw+.005],(0,.06,1),.034,off=.0,thick=.005,mat='bodice',tris=280,Rmax=.4)
    for q in 'LR': a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.88,e-a,.030,off=.003,thick=.006,mat='linen',tris=160,Rmax=.12)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.12)&(c.P[:,2]<zw+.1)); updo(c); c.cfg['_surf']=join_tmp([p_[0] for p_ in c.parts if p_[2] not in('hair','brass')]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='gown': r=flat(P,(.165,.265,.300),3,.07,(.20,.17,.13),hem=fl+.10); q=np.abs(P[...,2]-fl-.16)<.007; r[0][q]=(.075,.120,.145); return r
    if m=='bodice':
        r=flat(P,(.175,.280,.315),4,.06); q=(np.abs(P[...,0])<.007)&(np.abs(((P[...,2]*22)%1)-.5)<.22)&(P[...,1]<0); r[0][q]=(.80,.72,.52); return r
    if m=='linen': return flat(P,(.92,.90,.85),2,.03)
    if m=='brass': return flat(P,(.74,.58,.28),3,.15)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.8,1.7,1.6),curl=90)
    return flat(P,(.110,.085,.075),2,.1)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/amelia_eye.webp',iris=(.17,.095,.055),white=(.94,.91,.86),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
