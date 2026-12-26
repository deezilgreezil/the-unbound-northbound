"""A gentleman of the Order, dressed for charity, with a strip of black silk where the shame would show."""
import ink2; from ink2 import *; import c_cobb_k, c_ashcroft_k as A0
HAIR=(.230,.165,.110); BLK=(.050,.045,.060)
SHAPE=dict(race={'caucasian':1},age=.62,muscle=.45,weight=.66,height=.22,prop=.55,extra={'nose/nose-hump-incr':.3})
WARP=dict(head=1.07,eye=(1.14,1.06),jaw=1.04,chin=.05,nose=.96,gaunt=.01,brow=.03,hands=1.08)
def hp(k): return [(0,-76),(24,-74),(44,-60),(60,-60),(72,-46),(86,-38),(100,-34),(140,-30),(175,-4),(215,30),(262,42),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2
    for s in (1,-1):
        # the silk: round the eye, not over it
        p.fill([(0,ic[1]-11),(s*(ic[0]-2),ic[1]-13),(s*m,g['top']-13),(s*(oc[0]+8),oc[1]-14),(s*(oc[0]+62),oc[1]-16),(s*(oc[0]+62),oc[1]+4),(s*(oc[0]+12),oc[1]+12),(s*m,oc[1]+17),(s*(ic[0]+1),ic[1]+13),(0,ic[1]+6)],BLK,1)
        p.fill([(s*(ic[0]-1),ic[1]+1),(s*(ic[0]+4),ic[1]-5),(s*m,g['top']-1),(s*(oc[0]-1),oc[1]-3),(s*(oc[0]+2),oc[1]+1),(s*(oc[0]-4),oc[1]+6),(s*m,oc[1]+8),(s*(ic[0]+4),ic[1]+6)],np.array(g['S'])*.9,1)
        p.line([(s*(lx+9),lz-10),(s*(lx+14),lz+4),(s*(lx+10),lz+18)],[.2,2.2,.1],B)
st=dict(tone=(.800,.590,.490),shmul=(.72,.58,.60),hair=np.array(HAIR)*.9,lip=(.60,.33,.29),liph=(3.0,4.4),nosew=16.0,browt=7.4,browtilt=4.0,browgap=7,line=1.35,cheek=2,sad=2.,mus=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(74,-10),(90,-24),(97,-60),(101,-34),(112,-34),(114,0),(112,30),(100,44),(88,30),(80,8)])
cfg=dict(A0.cfg); cfg.update(name='gent',shape=SHAPE,warp=warp(**WARP),seed=31,rigid={},eyetex='gent_eye.webp',uvw=dict(coat=1.15,vest=1.1,linen=.8,trouser=.7,boot=.5,hair=.5,scarf=.8,felt=.8)); A0.cfg=cfg
def hair(c): crop2(c,hp,h=.012,side=.010,clump=.004,gap=.16,edge=8.,fade=(62,-30)); hat(c,mat='felt',brim=.044,crown=.150,tris=700,seed=3,lift=.010); mustache(c,w=.040,h=.0085,drop=.012,mat='hair')
A0.hair=hair
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c)
    if m=='linen':
        r=flat(P,(.90,.88,.84),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.075,.070,.095); return r
    if m=='coat': return flat(P,(.080,.075,.105),3,.08)
    if m=='vest': return flat(P,(.820,.800,.760),4,.0)
    if m=='trouser': return flat(P,(.100,.095,.125),5,.08)
    if m=='boot': return flat(P,(.055,.050,.065),2,.1)
    if m=='felt': r=flat(P,(.075,.070,.090),9,.06); k=np.abs(P[...,2]-(skinp.face_marks(c)['eye'][2]+.088))<.014; r[0][k]=(.150,.130,.160); return r
    if m=='hair': return hairpaint(P,N,HAIR,3,shine=(1.5,1.5,1.5),curl=120)
    return flat(P,(.90,.88,.84),6,.06)
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/gent_eye.webp',iris=(.30,.26,.20),white=(.92,.88,.82),ri=.104); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024),morphs=False)
