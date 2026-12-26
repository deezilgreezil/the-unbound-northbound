import ink2; from ink2 import *; from c_dinah_k import folds,wraplines,panel,apl
HAIR=(.075,.052,.042)
SHAPE=dict(race={'african':1},gender='female',age=.30,muscle=.55,weight=.46,height=.22,prop=.85,extra={'cheek/l-cheek-bones-incr':.45,'cheek/r-cheek-bones-incr':.45,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.35,'chin/chin-width-decr':.25})
WARP=dict(head=1.08,eye=(1.30,1.40),jaw=.98,chin=.05,nose=.96,gaunt=.06,hands=1.10)
def hp(k): return [(0,-58),(36,-55),(54,-46),(64,-30),(70,-8),(75,4),(80,2),(84,-16),(92,-24),(104,-16),(112,2),(125,20),(160,34),(210,42),(262,46),(262,-164),(0,-164)]
def ex(p,g):
    o=g['oc']
    for s in (1,-1): p.line([(s*(o[0]+2),o[1]-2.2),(s*(o[0]+7.5),o[1]-4.6)],[2.6,.2],g['B']); p.line([(s*(g['lipx']+15),g['lz']-16),(s*(g['lipx']+17),g['lz']-9)],[.2,1.2],g['D'])
st=dict(tone=(.375,.228,.155),hair=HAIR,lip=(.48,.225,.180),liph=(7.6,10.0),nosew=16.0,browt=9.0,browtilt=3.4,browgap=8.8,line=1.3,frown=0,cheek=0,naso=0,sad=.5,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
cfg=dict(name='ruth',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=15,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.12,extrafolds2=lambda c:[],softn=softnormals(dict(dress=.05,coat=.05,hair=.03)),uvw=dict(dress=1.,coat=1.1,hair=.8,boot=.5,linen=.5,leather=.5),eyetex='ruth_eye.webp')
def head(): return start(cfg)
def hair(c):
    # drawn up off the brow into a knot on the crown
    crop2(c,hp,h=.019,side=.012,clump=.0022,gap=.10,edge=9.); k=skinp.face_marks(c)
    y=k['back']-.050; z=k['ear'][2]+.128; o=[tube(np.array([[.036*math.cos(t),y+.012*math.sin(t),z+.012+.036*math.sin(t)*.8] for t in np.linspace(0,6.283,17)]),[.027]*17,8),tube(np.array([[0,y+.006,z-.03],[0,y-.004,z+.046]]),[.046,.030],8)]
    bl.sel(*o); bpy.ops.object.join(); o[0].name='bun'; add(c,o[0],380,'hair'); cfg.setdefault('rigid',{})['bun']='head'
    E=[tube(np.array([[sg*(abs(k['ear'][0])+.004),k['ear'][1]+.004+.010*math.cos(t),k['ear'][2]-.036+.010*math.sin(t)] for t in np.linspace(0,6.283,9)]),[.0026]*9,5) for sg in (1,-1)]
    bl.sel(*E); bpy.ops.object.join(); E[0].name='rings'; add(c,E[0],120,'linen'); cfg['rigid']['rings']='head'
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.94,infl=.012,tris=1700,mat='coat',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.09,tris=800); k=skirt(c,bottom=.10,tris=1900,flare=1.20); clean(k,6,.5)
    for q in 'LR': a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.86,e-a,.040,off=-.001,thick=.007,mat='linen',tris=200,Rmax=.12)
    tz=H['neck'][2]; band(c,'collar',s,[0,H['neck'][1]+.006,tz+.004],(0,.22,1),.036,off=.0,thick=.006,mat='linen',tris=280,Rmax=.13)
    band(c,'belt',join_tmp([s,k]),[0,H['hips'][1],zw-.005],(0,0,1),.042,off=.0,thick=.006,mat='leather',tris=300,Rmax=.4)
    p=box('pouch',(.095,.045,.115),(H['thigh.L'][0]+.080,H['hips'][1]-.135,zw-.10),.012,rot=(0,0,.35),seg=2); add(c,p,160,'leather'); cfg.setdefault('rigid',{})['pouch']='hips'
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.18)&(c.P[:,2]<zw+.1)); hair(c); c.cfg['_surf']=join_tmp([p_[0] for p_ in c.parts if p_[2]!='hair']); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.165,.150,.185),3,.08,(.24,.18,.13),hem=fl+.16)
    if m=='coat': return flat(P,(.400,.150,.140),4,.08)
    if m=='linen': return flat(P,(.800,.765,.680),4,.04)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=60)
    if m=='apron': return flat(P,(.735,.690,.590),4,.08,(.42,.33,.25),hem=fl+.40)
    if m=='wrap': return flat(P,(.225,.300,.500),6,.0)
    if m=='leather': return flat(P,(.385,.235,.140),2,.12)
    return flat(P,(.190,.125,.090),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/ruth_eye.webp',iris=(.15,.080,.045),white=(.92,.88,.82),ri=.116); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
