"""One of the ladies on the Committee for Relief."""
import ink2; from ink2 import *; import c_beaumont_k as B0
HAIR=(.120,.085,.070); GR=(.130,.270,.235); BLK=(.050,.045,.060); LACE=(.80,.77,.70)
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; m=(ic[0]+oc[0])/2
    for s in (1,-1):
        p.fill([(0,ic[1]-10),(s*(ic[0]-2),ic[1]-13),(s*m,g['top']-14),(s*(oc[0]+12),oc[1]-22),(s*(oc[0]+62),oc[1]-14),(s*(oc[0]+62),oc[1]-2),(s*(oc[0]+10),oc[1]+8),(s*m,oc[1]+15),(s*(ic[0]+1),ic[1]+12),(0,ic[1]+5)],BLK,1)
        p.fill([(s*(ic[0]-1),ic[1]+1),(s*(ic[0]+4),ic[1]-5),(s*m,g['top']-1),(s*(oc[0]-1),oc[1]-3),(s*(oc[0]+2),oc[1]+1),(s*(oc[0]-4),oc[1]+6),(s*m,oc[1]+8),(s*(ic[0]+4),ic[1]+6)],np.array(g['S'])*.92,1)
st=dict(B0.st); st.update(extra=ex,tone=(.850,.660,.570),hair=np.array(HAIR)*.8,lip=(.60,.24,.22),liph=(4.6,6.4),nosew=12.5,browt=5.2)
SHAPE=dict(B0.SHAPE); SHAPE.update(age=.48,weight=.62,height=.02,prop=.7)
cfg=dict(B0.cfg); cfg.update(name='lady',shape=SHAPE,warp=warp(**dict(B0.WARP,jaw=.98)),seed=33,rigid={},eyetex='lady_eye.webp',uvw=dict(gown=1.2,bodice=1.,hair=.8,boot=.3,wine=.6,gold=.4)); B0.cfg=cfg
def painter(c,m,nm,P,N,ao):
    H=c.HB; fl=c.fl; zw=waistz(c)
    if m in('gown','bodice'):
        r=flat(P,GR,3,.06); z=P[...,2]-fl
        if m=='gown':
            for z0,h in ((.09,.040),(.30,.030)): w=np.abs(z-z0)<h*.55; r[0][w&(P[...,2]<zw-.1)]=np.array(LACE)*.92
        else: q=np.abs(P[...,0])>abs(H['forearm.L'][0])-.01; r[0][q]=LACE
        return r
    if m=='wine': return flat(P,LACE,6,.05)
    if m=='gold': return flat(P,(.70,.70,.72),3,.15)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=70)
    return flat(P,(.09,.08,.09),2,.1)
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); q=np.abs(P[...,0])>abs(c.HB['forearm.L'][0])+.02; col[q]=LACE; return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=B0.dress_(); ink.eye_tex(ink.INKOUT+'/lady_eye.webp',iris=(.24,.20,.16),white=(.94,.90,.86),ri=.106); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,skin_size=min(Z,1024),morphs=False)
