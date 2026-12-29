"""One of the men at the table. Heavy, bald, white whiskers down to his collar. He has not given his name, and does not think anybody should need to ask."""
import ink2; from ink2 import *; import c_ashcroft_k as A0
WH=(.78,.76,.72)
SHAPE=dict(race={'caucasian':1},age=.78,muscle=.36,weight=.92,height=.10,prop=.45,extra={'head/head-square':.6,'head/head-fat-incr':.7,'nose/nose-width3-incr':.4,'nose/nose-scale-horiz-incr':.5,'chin/chin-jaw-drop-incr':.5,'cheek/l-cheek-volume-incr':.8,'cheek/r-cheek-volume-incr':.8,'mouth/mouth-angles-down':.7,'neck/neck-double-incr':.7})
WARP=dict(head=1.09,eye=(1.0,.90),jaw=1.12,chin=.0,nose=1.06,gaunt=-.03,brow=.04,hands=1.12)
def hp(k): return [(60,-90),(74,-66),(84,-46),(100,-36),(140,-30),(175,-6),(215,22),(262,34),(262,-60),(150,-84),(100,-100)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        p.line([(s*(ic[0]+1),ic[1]+9),(s*(ic[0]+13),ic[1]+18),(s*(ic[0]+26),ic[1]+14)],[.2,2.4,.1],B); p.line([(s*(lx+4),lz-10),(s*(lx+11),lz+6),(s*(lx+9),lz+22)],[.2,2.6,.1],B)
    p.line([(-16,lz+26),(0,lz+30),(16,lz+26)],[.1,2.0,.1],B)
    for q in (0,8,16): p.line([(-28,g['by']-14-q),(0,g['by']-17-q),(28,g['by']-14-q)],[.1,1.5,.1],B)
st=dict(tone=(.815,.585,.500),shmul=(.72,.58,.60),hair=np.array(WH)*.93,lip=(.60,.36,.33),liph=(2.4,4.6),nosew=20.0,browt=9.6,browtilt=5.0,browgap=7.5,line=1.4,cheek=1.5,sad=3.0,mus=0,frown=1,extra=ex,hairpoly=hp,fade=0,beardpoly=[(62,2),(82,-22),(94,-54),(102,-36),(112,-34),(116,4),(114,52),(100,84),(76,78),(64,44)])
cfg=dict(A0.cfg); cfg.update(name='tablea',shape=SHAPE,warp=warp(**WARP),seed=61,rigid={},eyetex='tablea_eye.webp'); A0.cfg=cfg
A0.hair=lambda c: crop2(c,hp,h=.012,side=.014,clump=.004,gap=.18,edge=8.,fade=(62,-30))
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.90,.88,.84),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.110,.115,.150); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.11)&(P[...,2]>zw-.1); r[0][v]=(.16,.15,.17); return r
    if m=='coat': return flat(P,(.110,.115,.160),3,.08)
    if m=='vest': r=flat(P,(.180,.170,.190),4,.0); q=(np.abs(P[...,0]-.05)<.055)&(np.abs(P[...,2]-(zw+.13)-.6*(P[...,0]-.05)**2*8)<.004); r[0][q]=(.82,.66,.30); return r
    if m=='scarf': return flat(P,(.100,.095,.110),6,.06)
    if m=='trouser': return flat(P,(.130,.130,.165),5,.08)
    if m=='boot': return flat(P,(.075,.065,.075),2,.1)
    if m=='hair': return flat(P,WH,3,.12)
    return flat(P,(.70,.55,.25),3,.2)
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/tablea_eye.webp',iris=(.34,.38,.40),white=(.90,.86,.82),ri=.098); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
