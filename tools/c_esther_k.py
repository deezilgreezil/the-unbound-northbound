import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
HAIR=(.075,.052,.042)
SHAPE=dict(race={'african':1},gender='female',age=.34,muscle=.50,weight=.34,height=.02,prop=.85,extra={'cheek/l-cheek-bones-incr':.45,'cheek/r-cheek-bones-incr':.45,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.35,'chin/chin-width-decr':.25})
WARP=dict(head=1.08,eye=(1.26,1.34),jaw=.90,chin=.03,nose=.98,gaunt=.10,hands=1.10)
def hp(k): return [(0,-58),(40,-56),(62,-44),(84,-30),(100,-24),(140,-18),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    o=g['oc']
    for s in (1,-1): p.line([(s*(o[0]+2),o[1]-2.2),(s*(o[0]+7.5),o[1]-4.6)],[2.6,.2],g['B']); p.line([(s*(g['lipx']+15),g['lz']-16),(s*(g['lipx']+17),g['lz']-9)],[.2,1.2],g['D'])
st=dict(tone=(.330,.200,.138),hair=HAIR,lip=(.38,.180,.150),liph=(7.6,10.0),nosew=16.0,browt=8.6,browtilt=.4,browgap=9.5,line=1.3,frown=0,cheek=0,naso=.45,sad=1.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='esther',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=7,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.12,extrafolds2=lambda c:wraplines()(c)+apl(c),softn=softnormals(dict(dress=.05,apron=.05,wrap=.03)),uvw=dict(dress=1.,apron=1.,wrap=1.2,boot=.5),eyetex='esther_eye.webp')
def head(): return start(cfg)
def hair(c): wrap_cloth(c,'wrap',knot='back',seed=6,infl=.022)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.62,infl=.012,tris=1700,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.07,tris=800); k=skirt(c,bottom=.12,tris=1900,flare=1.22); clean(k,6,.5)
    for q in 'LR': a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.58,e-a,.035,off=-.001,thick=.006,mat='dress',tris=200,Rmax=.12)
    band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.04,off=.0,thick=.004,mat='wrap',tris=300,Rmax=.4)
    a=H['forearm.L'];e=H['hand.L']; band(c,'cuffL',c.body,a+(e-a)*.88,e-a,.030,off=.004,thick=.007,mat='iron',tris=260,rows=3,Rmax=.09)
    p=0 and box('pouch',(.095,.045,.115),(H['thigh.L'][0]+.075,H['hips'][1]-.135,zw-.10),.012,rot=(0,0,.35),seg=2)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.18)&(c.P[:,2]<zw+.1)); hair(c); c.cfg['_surf']=join_tmp([p_[0] for p_ in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.560,.560,.545),4,.14,(.34,.22,.17),hem=fl+.18)
    if m=='iron': return flat(P,(.24,.23,.25),3,.25,(.32,.17,.09))
    if m=='apron': return flat(P,(.735,.690,.590),4,.08,(.42,.33,.25),hem=fl+.40)
    if m=='wrap': return flat(P,(.780,.745,.660),5,.05)
    if m=='leather': return flat(P,(.385,.235,.140),2,.12)
    return flat(P,(.190,.125,.090),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/esther_eye.webp',iris=(.15,.080,.045),white=(.92,.88,.82),ri=.116); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
