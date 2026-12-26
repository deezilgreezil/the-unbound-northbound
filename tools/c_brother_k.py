"""A brother of Good Accord. He came of his own will. He is very well, thank you; they all are."""
import ink2; from ink2 import *; import c_cobb_k
HAIR=(.300,.215,.130)
SHAPE=dict(race={'caucasian':1},age=.52,muscle=.60,weight=.40,height=.16,prop=.6)
WARP=dict(head=1.07,eye=(1.22,1.22),jaw=1.0,chin=.04,nose=.98,gaunt=.06,brow=.0,hands=1.14)
def hp(k): return [(0,-70),(30,-68),(56,-60),(70,-48),(80,-30),(86,-6),(94,8),(106,16),(120,20),(140,24),(175,34),(215,42),(262,46),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,o=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; R=(.50,.17,.14)
    for s in (1,-1): p.line([(s*(ic[0]+1),ic[1]+7),(s*(ic[0]+13),ic[1]+13)],[.2,1.5],B); p.line([(s*(lx+9),lz-10),(s*(lx+13),lz+1),(s*(lx+10),lz+13)],[.2,1.9,.1],B)
    for a in ([(74,lz+40),(66,lz+20),(70,lz+2),(60,lz-16)],[(66,lz+20),(54,lz+12),(50,lz+2)],[(-78,lz+36),(-70,lz+10),(-74,lz-8)]): p.line(a,[2.6]*(len(a)-1)+[.3],R)
st=dict(tone=(.800,.610,.500),shmul=(.70,.60,.64),hair=np.array(HAIR)*.9,lip=(.60,.37,.32),liph=(3.0,4.4),nosew=16.5,browt=6.6,browtilt=-1.2,browgap=9.5,line=1.35,cheek=1.6,sad=.6,mus=0,beard=0,extra=ex,hairpoly=hp,fade=0)
cfg=dict(name='brother',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=61,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(dict(linen=.03,trouser=.05)),uvw=dict(linen=1.,trouser=.8,boot=.5,hair=.6,leather=.8),eyetex='brother_eye.webp')
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; s=clean(shirt(c,cut=.94,infl=.014,tris=1500,tuck=True,low=.10),12,.5,c); t=clean(trousers(c,ank=.05,tris=1150),8,.5,c); boots(c,top=.09,tris=600,infl=.010); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02
    for n,x in (('b1',-.092),('b2',.092)): ringstrap(c,n,U,np.array([x,cy,(zw+H['neck'][2])/2+.02]),(1,0,0),.030,a0=-158,a1=158,off=.007,thick=.004,mat='leather',tris=200,n=60,Rmax=.42)
    crop2(c,hp,h=.016,side=.007,clump=.0056,gap=.15,edge=8.); return c
def painter(c,m,nm,P,N,ao):
    if m=='linen': return flat(P,(.780,.765,.720),4,.03)
    if m=='trouser': return flat(P,(.330,.335,.370),5,.05)
    if m=='boot': return flat(P,(.130,.105,.095),2,.1)
    if m=='hair': return hairpaint(P,N,HAIR,3,shine=(1.4,1.4,1.4),curl=90)
    return flat(P,(.215,.195,.215),7,.05)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/brother_eye.webp',iris=(.66,.70,.66),white=(.94,.91,.86),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024),morphs=False)
