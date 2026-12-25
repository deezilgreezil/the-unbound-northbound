import ink2; from ink2 import *
HAIR=(.070,.048,.040)
SHAPE=dict(race={'african':1},gender='female',age=.10,muscle=.55,weight=.46,height=.1,prop=.85,extra={'chin/chin-width-decr':.45,'cheek/l-cheek-bones-incr':.35,'cheek/r-cheek-bones-incr':.35,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3})
WARP=dict(head=1.08,eye=(1.34,1.46),jaw=.90,chin=.02,nose=.90,gaunt=.02,hands=1.10)
def hp(k): return [(0,-58),(40,-56),(62,-44),(84,-30),(100,-24),(140,-18),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    for s in (1,-1):   # lashes at the outer corner
        o=g['oc']; p.line([(s*(o[0]+2),o[1]-2.2),(s*(o[0]+7.5),o[1]-5.4)],[2.6,.2],g['B']); p.line([(s*(o[0]-1.5),o[1]-3.6),(s*(o[0]+3.5),o[1]-8.0)],[2.2,.2],g['B'])
st=dict(tone=(.470,.300,.205),hair=HAIR,lip=(.52,.250,.200),liph=(8.0,10.6),nosew=15.0,browt=7.6,browtilt=.6,browgap=10.5,line=1.25,frown=0,cheek=0,naso=0,sad=.6,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
def folds(M='dress',S_='dress'):
    def fn(c):
        H=c.HB; zw=waistz(c); hy=H['hips'][1]; r=np.random.default_rng(c.cfg['seed']); S=[((M if m=='linen' else m),p,w,k) for m,p,w,k in folds2(c) if m!='trouser']
        for i in range(17):
            a=2*math.pi*(i+r.uniform(-.25,.25))/17; d=np.array([math.sin(a),-math.cos(a)*.9]); z1=c.fl+c.cfg.get('hemz',.18)+.02; L=r.uniform(.45,1.); z0=zw-.03-r.uniform(0,.10); e=z0-(z0-z1)*L
            S.append((S_,[A_([d[0]*.13,hy+d[1]*.13,z0]),A_([d[0]*.20,hy+d[1]*.20,(z0+e)/2]),A_([d[0]*.27,hy+d[1]*.27,e])],[3,15,.4],'b')); 
            if i%2: S.append((S_,[A_([d[0]*.27,hy+d[1]*.27,z1]),A_([d[0]*.24,hy+d[1]*.24,z1+.12]),A_([d[0]*.21,hy+d[1]*.21,z1+.30])],[17,11,.3],'b'))
        return S+(c.cfg['extrafolds2'](c) if c.cfg.get('extrafolds2') else [])
    return fn
def wraplines(m='wrap',seed=0):
    def fn(c):
        k=skinp.face_marks(c); S=[]; cy=(k['mf']+k['back'])/2; e=k['eye'][2]
        for z0,z1,w in ((.060,.105,8),(.082,.135,9),(.110,.155,8)):
            for sg in (1,-1): S.append((m,[A_([sg*math.sin(a)*.2,cy-math.cos(a)*.2,e+z0+(z1-z0)*(a/2.4)]) for a in np.linspace(.15,2.4,5)],[.4,w,w,w*.7,.4],'b'))
        return S
    return fn
def panel(c):
    zw=waistz(c); H=c.HB; k=c.skirt; t=bvh(k); V=[];F=[];nx,nz=13,16
    for i in range(nz):
        z=zw+.005-i/(nz-1)*.52
        for j in range(nx): x=(j/(nx-1)-.5)*(.30+.10*i/nz); h=t.ray_cast(Vector((x,-.9,z)),Vector((0,1,0)),2)[0]; y=h.y if h else H['hips'][1]-.15; V.append((x,y-.016-.035*(i/nz)**.6,z))
    for i in range(nz-1):
        for j in range(nx-1): a=i*nx+j; F.append([a,a+nx,a+nx+1,a+1])
    o=bl.mesh('apron',V,F); so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.003; bl.apply(o); fixn(o); add(c,o,420,'apron'); return o
def apl(c):
    zw=waistz(c); return [('apron',[A_([x,-.5,zw-.02]),A_([x*1.15,-.5,zw-.22]),A_([x*1.4,-.5,zw-.46])],[5,13,.4],'b') for x in (-.10,-.045,.05,.11)]+[('dress',[A_([s*.035,-.4,c.HB['neck'][2]-.02]),A_([s*.020,-.4,c.HB['neck'][2]-.10])],[2.2,.4],'l') for s in (1,-1)]
cfg=dict(name='dinah',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=1,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.16,extrafolds2=lambda c:wraplines()(c)+apl(c),softn=softnormals(dict(dress=.05,apron=.05,wrap=.03)),uvw=dict(dress=1.,apron=1.,wrap=1.2,boot=.5),eyetex='dinah_eye.webp')
def head(): return start(cfg)
def hair(c): wrap_cloth(c,'wrap',knot='front',seed=1)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.55,infl=.012,tris=1700,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.07,tris=800); k=skirt(c,bottom=.16,tris=1900,flare=1.20); clean(k,6,.5)
    for q in 'LR': a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.50,e-a,.03,off=-.001,thick=.006,mat='dress',tris=200,Rmax=.12)
    ap=panel(c); band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.04,off=.0,thick=.004,mat='apron',tris=300,Rmax=.4)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.2)&(c.P[:,2]<zw+.1)); hair(c); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.355,.290,.430),3,.10,(.26,.17,.12),hem=fl+.24)
    if m=='apron': return flat(P,(.760,.710,.610),4,.08,(.42,.33,.25),hem=fl+.42)
    if m=='wrap': return flat(P,(.690,.470,.165),6,.0)
    return flat(P,(.190,.125,.090),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/dinah_eye.webp',iris=(.17,.090,.050),white=(.92,.88,.82),ri=.120); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
