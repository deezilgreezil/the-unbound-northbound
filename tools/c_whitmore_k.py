"""Dr. Elias Whitmore. Sixty-one. Neat, soft-spoken, and interested. He has never raised his hand to anybody."""
import ink2; from ink2 import *; import c_ashcroft_k as A0
GR=(.40,.36,.33)
SHAPE=dict(race={'caucasian':1},age=.70,muscle=.28,weight=.36,height=.20,prop=.6,extra={'head/head-oval':.8,'head/head-scale-depth-incr':.4,'forehead/forehead-scale-vert-incr':.9,'forehead/forehead-temple-decr':.5,'nose/nose-scale-horiz-decr':.5,'nose/nose-point-down':.4,'nose/nose-scale-vert-incr':.35,'nose/nose-nostrils-width-decr':.5,'mouth/mouth-scale-horiz-decr':.45,'mouth/mouth-upperlip-volume-decr':.6,'chin/chin-width-decr':.45,'chin/chin-prominent-decr':.4,'cheek/l-cheek-volume-decr':.4,'cheek/r-cheek-volume-decr':.4})
WARP=dict(head=1.06,eye=(1.06,.98),jaw=.84,chin=.02,nose=.86,gaunt=.05,brow=.0,hands=1.08)
def hp(k): return [(0,-122),(30,-118),(56,-104),(72,-82),(82,-58),(92,-40),(104,-32),(140,-28),(175,-6),(215,22),(262,34),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; m=(ic[0]+oc[0])/2; zc=(ic[1]+oc[1])/2+1; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        R=[(s*(m+22*math.cos(t)),zc+17*math.sin(t)) for t in np.linspace(0,6.283,22)]
        p.fill([(s*(m+21*math.cos(t)),zc+16*math.sin(t)) for t in np.linspace(0,6.283,22)],(.80,.86,.92),.20)
        p.line(R,[4.2]*22,(.13,.10,.09)); p.line(R,[2.4]*22,(.80,.64,.28)); p.line([(s*(m-13),zc-9),(s*(m-3),zc-13)],[2.4,.6],(1.,1.,1.)); p.line([(s*(m+22),zc-2),(s*(m+44),zc-6),(s*98,zc-8)],[3.2,3.0,3.0],(.30,.22,.12))
        p.line([(s*(lx+7),lz-12),(s*(lx+11),lz+1),(s*(lx+8),lz+13)],[.1,1.6,.1],B)
    p.line([(-(m-22),zc-3),(0,zc-9),(m-22,zc-3)],[3.4,3.4,3.4],(.42,.32,.15))
    for q in (0,7,14): p.line([(-24+q*.6,g['by']-18-q),(0,g['by']-20-q),(24-q*.6,g['by']-18-q)],[.1,1.2,.1],B)
st=dict(tone=(.770,.600,.500),shmul=(.72,.62,.64),hair=np.array(GR)*.95,lip=(.60,.37,.33),liph=(2.0,3.8),nosew=12.0,browt=5.2,browtilt=-1.5,browgap=9.0,line=1.2,cheek=0,sad=.4,mus=0,extra=ex,hairpoly=hp,fade=0,beardpoly=[(76,0),(90,-20),(98,-56),(104,-36),(113,-36),(115,4),(110,44),(96,60),(84,52),(82,26)])
cfg=dict(A0.cfg); cfg.update(name='whitmore',shape=SHAPE,warp=warp(**WARP),seed=83,rigid={},eyetex='whitmore_eye.webp'); A0.cfg=cfg
A0.hair=lambda c: crop2(c,hp,h=.012,side=.012,clump=.004,gap=.18,edge=8.,fade=(62,-30))
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.90,.88,.84),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.205,.190,.180); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.11)&(P[...,2]>zw-.1); r[0][v]=(.26,.30,.27); return r
    if m=='coat': return flat(P,(.250,.225,.205),3,.08)
    if m=='vest': r=flat(P,(.255,.320,.285),4,.0); q=(np.abs(P[...,0])<.022)&(np.abs(((P[...,2]*13)%1)-.5)<.10)&(np.abs(P[...,0])>.004); r[0][q]=(.78,.76,.70); return r
    if m=='scarf': return flat(P,(.110,.105,.120),6,.06)
    if m=='trouser': return flat(P,(.420,.395,.360),5,.08)
    if m=='boot': return flat(P,(.085,.075,.080),2,.1)
    if m=='hair': return flat(P,GR,3,.12)
    return flat(P,(.70,.55,.25),3,.2)
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/whitmore_eye.webp',iris=(.36,.44,.46),white=(.93,.91,.87),ri=.100); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
