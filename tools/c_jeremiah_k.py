import ink2; from ink2 import *
HAIR=(0.111,0.080,0.058)
SHAPE=dict(race={'african':1},age=.16,muscle=.62,weight=.30,height=.06,prop=.95,extra={'chin/chin-width-incr':.2,'chin/chin-bones-incr':.15,'chin/chin-prominent-incr':.2,})
WARP=dict(head=1.08,eye=(1.27,1.46),jaw=.94,chin=.05,nose=.92,gaunt=.055,hands=1.16)
def hp(k):
    t=(k['top']-k['eye'][2])*1000
    return [(0,-66),(30,-66),(52,-64),(60,-58),(63,-44),(76,-40),(92,-34),(97,-28),(112,-30),(140,-34),(175,-20),(215,8),(258,22),(262,22),(262,-164),(0,-164)]
def fade(w,k):
    y,x=np.mgrid[0:w.H,0:w.W]; s=x/w.R; z=y/w.R-165; return (np.clip((s-62)/10,0,1)*np.clip((32-z)/60,0,1)*np.clip((s-60)/50,.25,1)).astype(np.float32)
def side(k,g): return [([(62,-58),(66,-50),(64,-42)],[.2,1.4,.2],1)]
def worn(p,g):
    for q in (0,7): p.line([(-26+q,g['by']-13-q),(-7,g['by']-17-q),(8,g['by']-15-q),(22-q,g['by']-16.5-q)],[.1,1.5,1.2,.1],g['B'])
    for s in (1,-1): p.line([(s*(g['oc'][0]+5),g['oc'][1]+1),(s*(g['oc'][0]+11),g['oc'][1]+4)],[1.4,.1],g['B'])
st=dict(tone=(.475,.292,.198),hair=HAIR,lip=(.47,.255,.180),extra=worn,browtilt=2.6,browt=11.2,line=1.28,browgap=9.5,frown=0,sad=3.4,cheek=3.0,hairpoly=hp,fadefn=fade,sidelines=side)
cfg=dict(name='jeremiah',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=5,nobake=1,ink=paintfolds(),folds2=folds2,softn=softnormals(),uvw=UVW,eyetex='jeremiah_eye.webp',rigid={'cuffR':'forearm.R','collar':'neck'})
def head(): return start(cfg)
def hair(c): return locs(c,hp,n=44,seed=3,r0=.0066)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.85,infl=.016,tris=2300,tuck=False,low=.14,open_front=(.040,H['spine.003'][2]+.22)); clean(s,14,.5,c); t=clean(trousers(c,ank=.12,tris=1800),10,.5,c)
    ragged(c,s,zw-.10,.09,3,holes=.03); ragged_sleeve(c,s,.62,.12,5); ragged(c,t,c.fl+.27,.14,7,holes=.06)
    c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12)); U=join_tmp([s,t]); cfg['_surf']=U
    cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02; ctr=np.array([0,cy,(zw+H['neck'][2])/2+.02])
    ringstrap(c,'brace1',U,ctr+np.array([.092,0,0]),(1,0,0),.034,a0=-158,a1=158,off=.007,thick=.004,mat='brace',tris=260,n=70,Rmax=.42)
    a=H['forearm.R'];e=H['hand.R']; band(c,'cuffR',c.body,a+(e-a)*.88,e-a,.030,off=.003,thick=.007,mat='iron',tris=260,rows=3,Rmax=.09)
    band(c,'collar',c.body,np.array(H['neck'])+np.array([0,-.012,.045]),(0,-.30,1),.028,off=.005,thick=.008,mat='iron',tris=420,rows=3,Rmax=.16)
    hair(c); return c
def painter(c,m,nm,P,N,ao):
    zw=waistz(c); fl=c.fl
    if m=='linen':
        r=flat(P,(.80,.720,.590),5,.10); g=np.clip((zw-.04-P[...,2])/.10,-1,1)+(pt.vnoise(P*np.array((1,1,.5)),22,5)-.5)*1.4; r[0][g>.3]*=np.array((.72,.66,.58)); f=(pt.fbm(P,9,3,71)-np.abs(P[...,0]+.06)*1.2+.12); b_=(f>.60)&(P[...,1]<0); r[0][b_]=(.42,.055,.050); r[0][(f>.70)&(P[...,1]<0)]=(.26,.028,.030); return r
    if m=='iron': return flat(P,(.24,.23,.25),3,.25,(.32,.17,.09))
    if m=='brace': return flat(P,(.340,.205,.125),4,.12)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.6,1.55,1.5),curl=140)
    return flat(P,(.330,.285,.240),6,.12,(.20,.14,.10),hem=fl+.36)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/jeremiah_eye.webp',iris=(.21,.115,.060),white=(.89,.84,.78),ri=.118); Z=int(os.environ.get('TEX','2048')); finish(c,Z//2 if Z<2048 else 2048,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=Z)
