import ink2; from ink2 import *; from c_dinah_k import folds,wraplines
SHAPE=dict(race={'african':.85,'caucasian':.15},gender='female',age=.60,muscle=.45,weight=.60,height=-.1,prop=.55)
WARP=dict(head=1.08,eye=(1.24,1.30),jaw=.95,chin=.03,nose=.96,gaunt=.03,hands=1.08)
def hp(k): return [(0,-58),(40,-56),(62,-44),(84,-30),(100,-24),(140,-18),(175,-6),(215,14),(262,24),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; lx,lz=g['lipx'],g['lz']
    for s in (1,-1):
        for q in range(3): p.line([(s*(o[0]+4),o[1]-2+q*3),(s*(o[0]+12-q),o[1]-6+q*6)],[1.5,.1],B)
        p.line([(s*(lx+9),lz-9),(s*(lx+13),lz+3),(s*(lx+11),lz+15)],[.2,2.0,.1],B); p.line([(s*(g['ic'][0]+1),g['ic'][1]+7),(s*(g['ic'][0]+9),g['ic'][1]+13),(s*(g['ic'][0]+18),g['ic'][1]+14)],[.2,1.5,.1],B)
    for q in (0,6.5,13): p.line([(-25+q*.6,g['by']-13-q),(-8,g['by']-15.5-q),(9,g['by']-14.5-q),(25-q*.6,g['by']-13-q)],[.1,1.5,1.4,.1],B)
st=dict(tone=(.440,.285,.200),hair=(.42,.40,.39),lip=(.46,.250,.190),liph=(5.6,7.6),nosew=16.5,browt=6.6,browtilt=3.2,browgap=9.0,line=1.3,frown=0,cheek=2.2,sad=1.4,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
def shawl_(c):
    H=c.HB; zw=waistz(c); S=[]
    for sg in (1,-1):
        for x,z0,z1 in ((.03,-.10,-.30),(.075,-.05,-.30),(.13,-.02,-.26)):
            for y in (-.3,.3): S.append(('shawl',[A_([sg*(x+.03),H['neck'][1]+y,H['neck'][2]+z0]),A_([sg*(x+.01),H['neck'][1]+y,H['neck'][2]+(z0+z1)/2]),A_([sg*x*.7,H['neck'][1]+y,H['neck'][2]+z1])],[3,14,.4],'b'))
    return S
cfg=dict(name='celestine',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=4,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.10,extrafolds2=lambda c:wraplines()(c)+shawl_(c),softn=softnormals(dict(dress=.05,shawl=.05,wrap=.03)),uvw=dict(dress=1.,shawl=1.,wrap=1.2,boot=.4),eyetex='celestine_eye.webp')
def head(): return start(cfg)
def hair(c): wrap_cloth(c,'wrap',knot='front',seed=4,infl=.026)
def dress_():
    c=head(); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.92,infl=.013,tris=1700,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.06,tris=600); k=skirt(c,bottom=.10,tris=1900,flare=1.24); clean(k,6,.5)
    band(c,'sash',join_tmp([s,k]),[0,H['hips'][1],zw],(0,0,1),.045,off=.003,thick=.006,mat='sash',tris=300,Rmax=.4)
    tz=H['neck'][2]; sh=shell_torso(c,'shawl',-.35,.032,'shawl',1500,low=-.10,front_open=(.004,.022,tz-.12)); ragged(c,sh,zw+.13,.006,3,freq=60); clean(sh,5,.5)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.16)&(c.P[:,2]<zw+.1)); hair(c); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.200,.235,.355),3,.12,(.17,.13,.11),hem=fl+.16)
    if m=='shawl': r=flat(P,(.610,.515,.385),5,.10); z=waistz(c)+.13; r[0][(P[...,2]<z+.030)&(P[...,2]>z+.018)]=(.40,.16,.11); return r
    if m=='wrap': r=flat(P,(.600,.165,.120),6,.0); g=(np.abs(((P[...,0]*26)%1)-.5)<.07)|(np.abs(((P[...,2]*26)%1)-.5)<.07); r[0][g]=(.70,.47,.20); return r
    if m=='sash': return flat(P,(.140,.140,.200),4,.0)
    return flat(P,(.150,.105,.080),2,.15)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/celestine_eye.webp',iris=(.16,.090,.055),white=(.88,.84,.78),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
