"""Another. Forty, lean, black hair combed flat and a moustache trimmed with a ruler. He has done well out of the last war and is looking for the next."""
import ink2; from ink2 import *; import c_ashcroft_k as A0
BK=(.075,.060,.060)
SHAPE=dict(race={'caucasian':1},age=.42,muscle=.52,weight=.24,height=.46,prop=.8,extra={'head/head-rectangular':.7,'head/head-scale-horiz-decr':.4,'nose/nose-hump-incr':.7,'nose/nose-scale-vert-incr':.5,'nose/nose-width3-decr':.4,'chin/chin-cleft-incr':.6,'chin/chin-height-incr':.4,'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'mouth/mouth-scale-horiz-decr':.2})
WARP=dict(head=1.04,eye=(1.08,.96),jaw=.92,chin=.08,nose=.98,gaunt=.08,brow=.05,hands=1.10)
def hp(k): return [(0,-86),(18,-74),(38,-68),(56,-66),(70,-52),(82,-42),(98,-34),(140,-30),(175,-4),(215,24),(262,36),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1): p.line([(s*(ic[0]+1),ic[1]+7),(s*(ic[0]+13),ic[1]+13)],[.2,1.6],B); p.line([(s*(lx+22),lz-34),(s*(lx+18),lz-14),(s*(lx+10),lz+4)],[.1,1.7,.1],B)
    # a sabre, once, from the brow to the cheek
    p.line([(o[0]-4,g['by']-14),(o[0]+3,o[1]-6),(o[0]+5,o[1]+14),(o[0]-2,o[1]+34)],[.4,2.4,2.2,.2],(.60,.38,.34))
st=dict(tone=(.700,.505,.410),shmul=(.70,.58,.62),hair=np.array(BK)*.95,lip=(.50,.30,.27),liph=(3.0,4.6),nosew=13.5,browt=8.4,browtilt=4.4,browgap=6.0,line=1.3,cheek=0,sad=.8,mus=0,frown=1,extra=ex,hairpoly=hp,fade=0)
cfg=dict(A0.cfg); cfg.update(name='tableb',shape=SHAPE,warp=warp(**WARP),seed=37,rigid={},eyetex='tableb_eye.webp'); A0.cfg=cfg
def hair(c): crop2(c,hp,h=.012,side=.008,clump=.004,gap=.14,edge=8.,fade=(62,-30)); mustache(c,w=.046,h=.0075,drop=.006,mat='hair')
A0.hair=hair
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.90,.88,.84),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.135,.165,.255); return r
    if m=='coat':
        r=flat(P,(.135,.165,.255),3,.08); q=(np.abs(np.abs(P[...,0])-.095)<.010)&(np.abs(((P[...,2]*11)%1)-.5)<.16)&(P[...,1]<0)&(P[...,2]>zw); r[0][q]=(.80,.64,.30); return r
    if m=='vest': return flat(P,(.700,.660,.560),4,.0)
    if m=='scarf': return flat(P,(.085,.080,.095),6,.06)
    if m=='trouser': return flat(P,(.260,.270,.330),5,.08)
    if m=='boot': return flat(P,(.065,.055,.065),2,.1)
    if m=='hair': return hairpaint(P,N,BK,3,shine=(1.9,1.9,2.0),curl=20)
    return flat(P,(.70,.55,.25),3,.2)
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/tableb_eye.webp',iris=(.22,.17,.12),white=(.93,.90,.86),ri=.102); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
