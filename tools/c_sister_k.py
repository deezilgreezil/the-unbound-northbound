"""A sister of Good Accord, in the cap and grey they all wear. She will tell you what the man across the green was about to say."""
import ink2; from ink2 import *; from c_dinah_k import folds,wraplines
HAIR=(.330,.200,.105)
SHAPE=dict(race={'caucasian':1},gender='female',age=.42,muscle=.45,weight=.40,height=.02,prop=.7)
WARP=dict(head=1.08,eye=(1.32,1.36),jaw=.95,chin=.05,nose=.92,gaunt=.05,hands=1.06)
def hp(k): return [(0,-66),(36,-62),(56,-48),(70,-30),(84,-20),(100,-16),(140,-14),(175,0),(215,18),(262,26),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; o=g['oc']; ic=g['ic']; lz=g['lz']; R=(.50,.17,.14)
    for s in (1,-1): p.line([(s*(o[0]+2),o[1]-2.),(s*(o[0]+7),o[1]-4.)],[2.,.2],B); p.line([(s*(ic[0]+1),ic[1]+8),(s*(ic[0]+12),ic[1]+13)],[.2,1.3],B)
    for a in ([(-76,lz+40),(-68,lz+20),(-72,lz+0),(-62,lz-18)],[(-68,lz+20),(-56,lz+13),(-51,lz+4)],[(74,lz+34),(68,lz+12),(72,lz-4)]): p.line(a,[2.6]*(len(a)-1)+[.3],R)
st=dict(tone=(.830,.640,.545),shmul=(.72,.62,.66),hair=np.array(HAIR)*.9,lip=(.64,.36,.33),liph=(3.8,5.2),nosew=14.0,browt=5.6,browtilt=-1.,browgap=10.5,line=1.25,cheek=0,sad=.4,mus=0,beard=0,extra=ex,hairpoly=hp,fade=0)
cfg=dict(name='sister',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=67,nobake=1,ink=paintfolds(),folds2=folds(),hemz=.10,extrafolds2=lambda c:wraplines()(c),softn=softnormals(dict(dress=.05,apron=.05,wrap=.03,linen=.03)),uvw=dict(dress=1.,apron=1.,wrap=1.1,linen=.8,boot=.4),eyetex='sister_eye.webp')
def bonnet(c):
    """a stiff white brim, deep enough that you must turn your whole body to look at anybody"""
    k=skinp.face_marks(c); ex_=abs(k['ear'][0]); cz=k['eye'][2]+.018; y0=k['ear'][1]-.012; n=30; V=[];F=[]; R=[(.96,.020),(1.02,-.030),(1.12,-.082),(1.15,-.094),(1.135,-.088),(1.04,-.030),(1.0,.024)]
    for i in range(n+1):
        t=math.radians(-142+284*i/n); sx=math.sin(t); cx=math.cos(t); w=max(0,-cx)
        for r,dy in R: V.append((sx*(ex_+.040)*r*(1-.10*w),y0+dy*(1-.45*w)+.02*w,cz+.004+cx*.163*r*(1-.02*w)))
    m=len(R)
    for i in range(n):
        for j in range(m-1): a=i*m+j; F.append((a,a+1,a+m+1,a+m))
    me=bpy.data.meshes.new('bonnet'); me.from_pydata(V,[],F); me.update(); o=bpy.data.objects.new('bonnet',me); bpy.context.collection.objects.link(o); me.polygons.foreach_set('use_smooth',[True]*len(F)); add(c,o,420,'wrap'); cfg.setdefault('rigid',{})['bonnet']='head'
def dress_():
    c=start(cfg); zw=waistz(c); H=c.HB; fl=c.fl
    s=shirt(c,cut=.94,infl=.012,tris=1500,mat='dress',tuck=True,low=.08); clean(s,10,.5,c); boots(c,top=.06,tris=500); k=skirt(c,bottom=.10,tris=1700,flare=1.22); clean(k,6,.5)
    band(c,'collar',s,[0,H['neck'][1]+.006,H['neck'][2]+.004],(0,.22,1),.050,off=.002,thick=.006,mat='linen',tris=300,Rmax=.14)
    band(c,'belt',join_tmp([s,k]),[0,H['hips'][1],zw-.005],(0,0,1),.050,off=.004,thick=.006,mat='linen',tris=300,Rmax=.4)
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.16)&(c.P[:,2]<zw+.1)); wrap_cloth(c,'wrap',knot='back',seed=4,infl=.026); c.cfg['_surf']=join_tmp([p[0] for p in c.parts]); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl; zw=waistz(c)
    if m=='dress':
        r=flat(P,(.400,.405,.450),3,.04); q=(np.abs(P[...,0])<.135)&(P[...,1]<c.HB['hips'][1])&(P[...,2]<zw)&(P[...,2]>fl+.20); r[0][q]=(.800,.785,.745); e=q&(np.abs(np.abs(P[...,0])-.131)<.004); r[0][e]=(.40,.38,.40); return r
    if m=='boot': return flat(P,(.120,.100,.095),2,.1)
    return flat(P,(.860,.845,.805),4,.02)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/sister_eye.webp',iris=(.66,.70,.66),white=(.94,.91,.86),ri=.116); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024),morphs=False)
