"""Thaddeus Harrow, ironmaster, who hired two hundred men by the year from the people who owned them. He is held together by what they made. The plates themselves are hung on him in the game, so that they can come off."""
import ink2; from ink2 import *
SC=1.42; HAIR=(.42,.24,.13); IR=(.300,.290,.315); BLK=(.050,.030,.040); RED=(.720,.150,.050)
SHAPE=dict(race={'caucasian':1},age=.62,muscle=1.,weight=.92,height=.30,prop=.30,extra={'head/head-square':.9,'head/head-scale-horiz-incr':.6,'nose/nose-volume-incr':.6,'nose/nose-scale-horiz-incr':.4,'nose/nose-curve-convex':.4,'chin/chin-width-incr':.8,'chin/chin-prominent-incr':.6,'chin/chin-height-incr':.4,'cheek/l-cheek-volume-incr':.5,'cheek/r-cheek-volume-incr':.5,'mouth/mouth-angles-down':.7})
WARP=dict(head=1.00,eye=(1.0,.90),jaw=1.18,chin=.08,nose=1.06,gaunt=.02,brow=.12,hands=1.36,neck=1.2)
cfg=dict(name='ironbound',seed=91,scale=SC,warp=warp(**WARP),shape=SHAPE,out=ink.INKOUT,nobake=1,ink=paintfolds(),folds2=lambda c:[x for x in folds2(c) if x[0]=='trouser'],softn=softnormals(dict(trouser=.06,iron=.0,leather=.03)),uvw=dict(iron=1.,root=.8,trouser=.8,boot=.6,leather=.8,hair=.5),eyetex='ironbound_eye.webp',rigid={})
def hp(k): return [(0,-116),(40,-114),(66,-104),(82,-80),(92,-50),(106,-38),(140,-32),(175,-8),(215,18),(262,28),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; m=(ic[0]+oc[0])/2; lx,lz=g['lipx'],g['lz']; r=np.random.default_rng(6)
    for s in (1,-1):
        p.fill([(s*(ic[0]-5),ic[1]-7),(s*m,g['top']-9),(s*(oc[0]+8),oc[1]-6),(s*(oc[0]+6),oc[1]+9),(s*m,oc[1]+14),(s*(ic[0]-3),ic[1]+9)],BLK,1); p.fill([(s*ic[0],ic[1]+1),(s*m,ic[1]-5),(s*(oc[0]+1),oc[1]+1),(s*m,ic[1]+5)],(1.,.70,.30),1)
        p.line([(s*(lx+8),lz-14),(s*(lx+17),lz+2),(s*(lx+14),lz+22)],[.2,3.2,.1],B)
    # a riveted patch from the brow over one side of the skull, and the crack that runs out of it, still hot
    p.fill([(18,-34),(60,-38),(92,-20),(98,-70),(70,-108),(24,-104),(12,-66)],BLK,1); p.fill([(21,-38),(58,-42),(89,-25),(94,-70),(68,-104),(27,-100),(16,-66)],IR,1)
    for a,b in ((27,-44),(58,-48),(84,-34),(88,-70),(66,-98),(32,-94),(22,-68)): p.fill([(a+3.6*math.cos(t),b+3.6*math.sin(t)) for t in np.linspace(0,6.283,9)],(.56,.53,.52),1)
    x,z=16,-60; P=[(x,z)]
    for q in range(8): x-=r.uniform(2,10); z+=r.uniform(-2,16); P.append((x,z))
    p.line(P,[6,5.4,5,4.4,4,3.4,2.6,1.6,.2],BLK); p.line(P,[2.8,2.6,2.4,2.2,2,1.6,1.2,.6,.1],(1.,.42,.10))
    for q in (0,9): p.line([(-34,g['by']-12-q),(-8,g['by']-17-q),(12,g['by']-13-q)],[.1,2.4,.1],B)
st=dict(tone=(.560,.395,.335),shmul=(.60,.48,.52),hair=np.array(HAIR)*.9,lip=(.40,.22,.20),liph=(3.0,5.0),nosew=20.0,browt=13.0,browtilt=8.0,browgap=4.0,line=1.6,cheek=4,sad=4,frown=1,extra=ex,hairpoly=hp,fade=0,beardpoly=[(60,-2),(78,-22),(92,-56),(102,-36),(113,-36),(115,8),(110,52),(92,80),(70,74),(64,44),(66,18)])
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl; B_=c.body
    t=trousers(c,ank=.05,tris=1300,flare=.02); boots(c,top=.26,tris=900,infl=.016,vox=.010); cfg['_surf']=t; U=join_tmp([B_,t])
    band(c,'belt',U,[0,H['hips'][1],zw+.0],(0,0,1),.16,off=.012,thick=.014,mat='leather',tris=420,rows=3,Rmax=.8)
    band(c,'collar',B_,np.array(H['neck'])+np.array([0,-.01,.03]),(0,-.25,1),.07,off=.018,thick=.022,mat='iron',tris=320,rows=3,Rmax=.34); cfg['rigid']['collar']='spine.003'
    for s in 'LR':
        a=np.array(H[f'forearm.{s}']);e=np.array(H[f'hand.{s}']); u=np.array(H[f'upper_arm.{s}'])
        for nm,o_,ax,f,h in (('wr'+s,a,e-a,.82,.12),('el'+s,a,e-a,.30,.05),('up'+s,u,a-u,.55,.06)): band(c,nm,B_,o_+ax*f,ax,h,off=.008,thick=.014,mat='iron',tris=260,rows=3,Rmax=.32)
    # chain, criss-crossed and let into the skin years ago
    ctr=np.array([0,(H['spine.002'][1]+H['spine.003'][1])/2-.02,(zw+H['neck'][2])/2])
    for sg in (1,-1):
        ax=np.cross(np.array([.62*sg,0,1.0]),np.array([0,1.,0])); r=ringstrap(c,'tmp',B_,ctr+np.array([0,0,.03]),ax,.01,off=.012,n=60,Rmax=.8,up=np.array([.62*sg,0,1])); P=bl.co(r); c.parts.pop(); P=P[:len(P)//2].reshape(-1,3,3)[:,1]; P=np.vstack([P,P[:1]]); chain(c,P,R=.034,r=.010,tris=56,every=.060); c.parts[-1][0].name='chain%d'%sg
    R_=lambda *a:np.array(a)
    tendrils(c,B_,[H['upper_arm.R']+R_(-.05,-.06,.02),H['upper_arm.L']+R_(.05,-.06,.02),H['shoulder.L']+R_(.05,.06,.05),H['spine.003']+R_(.12,.2,.2),H['spine.003']+R_(-.12,.2,.1),H['forearm.L']+R_(.05,-.05,0),H['neck']+R_(.08,-.02,.0)],.55,.022,seed=17,tris=150,out=.018,steps=16)
    crop2(c,hp,h=.010,side=.010,clump=.006,gap=.18,edge=8.); beardsolid(c,h=.020,point=.0,tris=500); return c
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k_=skinp.face_marks(c); b=P[...,2]<k_['chinz']-.02
        burn=b&(pt.vnoise(P,5,3)>.60); col[burn]=col[burn]*np.array((.70,.48,.44)); r=pt.ridged(P,5.2,1,31); q=b&(r>.972); e=b&(r>.950)&~q; col[e]=np.array(BLK); col[q]=np.array(RED); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
def painter(c,m,nm,P,N,ao):
    if m=='root': r=flat(P,(.200,.115,.105),3,.30); q=pt.ridged(P,18,1,5)>.93; r[0][q]=(.60,.13,.05); return r
    if m=='iron': return flat(P,IR,3,.22,(.36,.19,.11))
    if m=='boot': return flat(P,(.110,.080,.070),2,.2)
    if m=='leather': return flat(P,(.245,.140,.085),4,.18)
    if m=='hair': return flat(P,HAIR,3,.16)
    return flat(P,(.190,.180,.190),6,.14,(.16,.11,.09),hem=c.fl+.50)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/ironbound_eye.webp',iris=(1.,.70,.30),white=(1.,.62,.28),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,morphs=False,skin_size=Z)
