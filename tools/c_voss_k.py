"""The Reverend Malachi Voss. Sixty, silver, never raises his voice. Nobody in Good Accord has raised theirs in two years."""
import ink2; from ink2 import *; import c_cobb_k, c_ashcroft_k as A0
SIL=(.60,.58,.57)
SHAPE=dict(race={'caucasian':1},age=.70,muscle=.42,weight=.18,height=.66,prop=.8,extra={'nose/nose-hump-incr':.25,'chin/chin-height-incr':.45})
WARP=dict(head=1.07,eye=(1.20,1.16),jaw=.94,chin=.07,nose=.94,gaunt=.12,brow=.03,hands=1.16)
def hp(k): return [(0,-98),(26,-92),(46,-76),(62,-58),(76,-34),(82,-14),(86,0),(94,12),(106,18),(120,20),(140,26),(175,40),(215,50),(262,54),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,o=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-1+q*3),(s*(o[0]+13-q),o[1]-5+q*6)],[1.5,.1],B)
        p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+11),ic[1]+15),(s*(ic[0]+22),ic[1]+14)],[.2,1.8,.1],B); p.line([(s*(lx+8),lz-14),(s*(lx+14),lz+2),(s*(lx+12),lz+20)],[.2,2.4,.1],B)
        p.fill([(s*(lx+31),lz-46),(s*(lx+36),lz-24),(s*(lx+25),lz-2),(s*(lx+13),lz+8),(s*(lx+16),lz-12),(s*(lx+23),lz-32)],np.array(g['S'])*np.array((.72,.64,.68)),1)
    for q in (0,8,16): p.line([(-24+q*.6,g['by']-15-q),(-8,g['by']-17-q),(9,g['by']-16-q),(24-q*.6,g['by']-15-q)],[.1,1.5,1.3,.1],B)
    # one fine root at the temple, where he parts his hair to hide it
    p.line([(o[0]+30,o[1]-44),(o[0]+22,o[1]-30),(o[0]+26,o[1]-14),(o[0]+18,o[1]+2),(o[0]+24,o[1]+20)],[.4,2.,1.8,1.4,.2],(.46,.12,.10))
st=dict(tone=(.780,.610,.520),shmul=(.68,.58,.64),hair=np.array(SIL)*.92,lip=(.58,.36,.33),liph=(2.8,4.2),nosew=14.5,browt=8.0,browtilt=1.2,browgap=8.0,line=1.4,cheek=0,sad=1.8,mus=0,beard=0,extra=ex,hairpoly=hp,fade=0)
cfg=dict(A0.cfg); cfg.update(name='voss',shape=SHAPE,warp=warp(**WARP),seed=47,rigid={},eyetex='voss_eye.webp'); A0.cfg=cfg
def hair(c): return crop2(c,hp,h=.017,side=.009,clump=.0062,gap=.12,edge=8.,fade=0 if False else (62,-30))
A0.hair=hair
def painter(c,m,nm,P,N,ao):
    H=c.HB; zw=waistz(c)
    if m=='linen':
        r=flat(P,(.90,.88,.84),1,.0); q=(np.abs(P[...,0])>.088)&(np.abs(P[...,0])<abs(H['forearm.L'][0])+.02); r[0][q]=(.060,.055,.075); v=(np.abs(P[...,0])<=.088)&(P[...,2]<H['spine.003'][2]+.11)&(P[...,2]>zw-.1); r[0][v]=(.11,.10,.13); return r
    if m=='coat': return flat(P,(.062,.058,.082),3,.08)
    if m=='vest': return flat(P,(.105,.098,.130),4,.0)
    if m=='scarf': return flat(P,(.92,.90,.86),6,.03)
    if m=='trouser': return flat(P,(.088,.082,.112),5,.08)
    if m=='boot': return flat(P,(.055,.050,.060),2,.1)
    if m=='hair': return hairpaint(P,N,SIL,3,shine=(1.25,1.25,1.25),curl=70)
    return flat(P,(.3,.3,.3),3,.2)
if __name__=='__main__':
    c=A0.dress_(); ink.eye_tex(ink.INKOUT+'/voss_eye.webp',iris=(.44,.54,.58),white=(.94,.90,.85),ri=.104); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
