"""Abigail Carter. She was nineteen when they took her off the Nashville road. She is twenty-five. What is left of her is all her own."""
import ink2; from ink2 import *; from c_dinah_k import folds
HAIR=(.085,.058,.048); BLK=(.055,.030,.050); RED=(.560,.120,.070)
SHAPE=dict(race={'african':1},gender='female',age=.16,muscle=.35,weight=.16,height=.12,prop=.9,extra={'cheek/l-cheek-bones-incr':.4,'cheek/r-cheek-bones-incr':.4,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.35})
WARP=dict(head=1.09,eye=(1.34,1.44),jaw=.95,chin=.05,nose=.95,gaunt=.09,hands=1.08)
def hp(k): return [(0,-54),(34,-52),(56,-42),(68,-26),(74,-10),(80,0),(88,-4),(100,-2),(112,8),(130,20),(160,32),(210,42),(262,46),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1): p.line([(s*(o[0]+2),o[1]-2.2),(s*(o[0]+7),o[1]-4.6)],[2.4,.2],B); p.line([(s*(ic[0]+1),ic[1]+9),(s*(ic[0]+13),ic[1]+15),(s*(ic[0]+24),ic[1]+13)],[.2,1.8,.1],B)
    # it has come up as far as her cheek, on the one side, and stopped
    for a in ([(84,lz+44),(76,lz+22),(80,lz+4),(68,lz-16),(72,lz-34),(64,lz-50)],[(76,lz+22),(60,lz+16),(52,lz+4)],[(68,lz-16),(54,lz-22),(48,lz-32)],[(-86,lz+40),(-78,lz+18),(-82,lz+2)]): p.line(a,[4.6]*(len(a)-1)+[.5],BLK); p.line([(x+.8,z) for x,z in a],[1.8]*(len(a)-1)+[.2],RED)
st=dict(tone=(.390,.245,.170),hair=HAIR,lip=(.44,.220,.180),liph=(7.4,9.6),nosew=15.5,browt=8.0,browtilt=-7.0,browgap=10.4,line=1.3,frown=0,cheek=0,naso=0,sad=2.6,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='abigail',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=71,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.24,extrafolds2=lambda c:[],softn=softnormals(dict(dress=.05,hair=.03,root=.0)),uvw=dict(dress=1.,root=1.,hair=.8),eyetex='abigail_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl; R_=lambda *a:np.array(a)
    s=shirt(c,cut=.44,infl=.013,tris=1500,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); ragged_sleeve(c,s,.34,.14,5); k=skirt(c,'dress',bottom=.20,tris=1700,flare=1.16); clean(k,6,.5); ragged(c,k,fl+.50,.30,7,holes=.0)
    body_cover(c,(Wg('hips','thigh.L','thigh.R')>.5)&(c.P[:,2]>fl+.62)&(c.P[:,2]<zw+.1)); crop2(c,hp,h=.016,side=.012,clump=.0024,gap=.10,edge=9.); locs(c,hp,n=64,ln=.095,r0=.0066,seed=5,tris=66)
    surf=join_tmp([c.body,s,k]); c.cfg['_surf']=join_tmp([s,k])
    seeds=[H['hips']+R_(.10,-.2,-.05),H['hips']+R_(-.10,-.2,-.05),H['hips']+R_(.0,-.2,-.15),H['hips']+R_(.16,.0,-.10),H['hips']+R_(-.16,.0,-.10),H['thigh.L']+R_(.05,-.2,-.2),H['thigh.R']+R_(-.05,-.2,-.2),H['spine.003']+R_(.10,-.2,-.02),H['shoulder.L']+R_(.03,.03,.03),H['neck']+R_(.05,.03,.02),H['upper_arm.L'],H['forearm.L'],H['hand.L'],H['forearm.R'],H['shin.L'],H['shin.R'],H['spine.003']+R_(-.08,.2,.0),H['spine.003']+R_(.08,.2,.1)]
    tendrils(c,surf,seeds,.46,.017,seed=9,tris=120,out=.013,steps=15); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='root': r=flat(P,(.200,.115,.105),3,.30); q=pt.ridged(P,20,1,5)>.93; r[0][q]=(.56,.16,.07); return r
    if m=='dress': r=flat(P,(.340,.420,.560),3,.10,(.16,.12,.12),hem=fl+.62); return r
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.6,1.5,1.4),curl=60)
    return flat(P,(.3,.25,.2),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/abigail_eye.webp',iris=(.17,.095,.055),white=(.93,.89,.83),ri=.116); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
