"""shared costume pieces"""
from chars import *; import skinp, fabrics as fb
def ragged(c,o,z0,amp,seed=0,axis=2,freq=26,holes=.0):
    """tear a hem at height z0 (keep above) and punch a few holes"""
    def fn(P):
        n=pt.fbm(P*np.array((1,1,.25)),freq,2,seed)-.5; k=(z0+n*amp)-P[:,2]
        if holes: k=np.maximum(k,(pt.vnoise(P,20,seed+4)-(1-holes))*1.0)
        return k
    cut_ragged(o,fn)
def ragged_sleeve(c,o,cut,amp,seed=0):
    for s in 'LR':
        a=c.HB[f'forearm.{s}'];e=c.HB[f'hand.{s}'];L=np.linalg.norm(e-a);d=(e-a)/L
        def fn(P):
            t=(P-a)@d; near=np.linalg.norm(P-a-np.outer(t,d),axis=1)<.14; n=pt.fbm(P,30,2,seed)-.5; return np.where(near,t-(cut*L+n*amp),-1)
        cut_ragged(o,fn)
def wrap_cloth(c,mat='wrap',infl=.020,tris=900,knot='front',seed=0,low=.0):
    H=c.HB; k=skinp.face_marks(c); P=c.P[:13380]; hd=W[:13380,BI['head']]>.8; fz=k['eye'][2]+.047+low; bz=k['ear'][2]-.012
    y0=k['mf'];y1=k['back']; line=fz+(bz-fz)*np.clip((P[:,1]-y0)/(y1-y0),0,1)**1.0; m=hd&(P[:,2]>line)
    ax=np.array([0,(y0+y1)/2+.01,0]); vs=np.where(m)[0]; import scipy.spatial as ss
    hull=ss.ConvexHull(P[vs]); hv=P[vs][hull.vertices]; o=bl.mesh('wrap',P[vs],[list(f) for f in hull.simplices]); fixn(o)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.007; bl.apply(o); s=o.modifiers.new('sm','SMOOTH'); s.iterations=6; s.factor=.6; bl.apply(o)
    Q=bl.co(o); N=bl.normals(o); ce=Q.mean(0); a=np.arctan2(Q[:,0],-(Q[:,1]-ce[1])); fold=np.sin((Q[:,2]-ce[2])*150+np.sin(a*2+seed)*2.4)+.5*np.sin((Q[:,2])*260+a*3)
    Q=Q+N*(infl+.0028*fold)[:,None]; bl.setco(o,Q); add(c,o,tris,mat); t=bvh(o)
    dirv=Vector((0,-1,.35)) if knot=='front' else Vector((0,1,-.25)); ob_=Vector(ce)+dirv*.3; h=t.ray_cast(ob_,-dirv,1)[0]; kn=[]
    for sg in (1,-1): kn.append(tube([h+Vector((sg*.004,0,0)),h+dirv.normalized()*.018+Vector((sg*.022,0,.008)),h+dirv.normalized()*.012+Vector((sg*.048,0,.004+.012*sg)),h+Vector((sg*.066,0,-.018))],[.012,.019,.015,.003]))
    kn.append(tube([h+Vector((-.014,0,0)),h+dirv.normalized()*.02,h+Vector((.014,0,0))],[.012,.017,.012])); bl.sel(*kn); bpy.ops.object.join(); kn[0].name='knot'; add(c,kn[0],260,mat); c.cover|=m; c.wrapmask=m; c.cfg.setdefault('rigid',{}).update(wrap='head',knot='head')
def hat(c,mat='felt',brim=.085,crown=.115,tris=900,seed=0,lift=0.):
    k=skinp.face_marks(c); P=c.P[:13380]; hd=W[:13380,BI['head']]>.8; z0=k['eye'][2]+.050+lift; ring=P[hd&(np.abs(P[:,2]-z0)<.02)]; cx=0;cy=(ring[:,1].min()+ring[:,1].max())/2; rx=np.abs(ring[:,0]).max()+.012; ry=(ring[:,1].max()-ring[:,1].min())/2+.012
    prof=[(1+brim/rx*1.0,-.012),(1+brim/rx*.7,-.006),(1+brim/rx*.35,0),(1.04,.0),(1.0,.006),(1.0,.03),(1.01,.032),(.99,crown*.6),(.95,crown*.92),(.84,crown),(.5,crown*.97),(.18,crown*.86),(0.02,crown*.84)]; n=36; V=[];F=[]
    for i,(r,z) in enumerate(prof):
        for j in range(n):
            a=2*math.pi*j/n; dr=(math.cos(a*2)*.022-.012*math.cos(a+math.pi/2-1.2)) if i<3 else 0; w=.004*math.sin(a*5+seed+i); pinch=(-.03*math.exp(-(math.sin(a)/.35)**2) if i>=8 else 0); V.append((cx+math.cos(a)*r*rx,cy+math.sin(a)*r*ry*(1+0*pinch),z0+z+dr*(3-i)/3+w+pinch*(1-abs(r))*.6))
    for i in range(len(prof)-1):
        for j in range(n): q=(j+1)%n; F.append([i*n+j,i*n+q,(i+1)*n+q,(i+1)*n+j])
    o=bl.mesh('hat',V,F); s=o.modifiers.new('sub','SUBSURF'); s.levels=1; so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.004; bl.apply(o); fixn(o); add(c,o,tris,mat); c.cfg.setdefault('rigid',{})['hat']='head'
def skirt(c,mat='dress',bottom=.10,tris=2000,flare=1.12,frames=34,ztop=None,front_open=None,name='skirt'):
    zw=waistz(c); y=c.P[:,2]; zb=c.fl+bottom; ztop=ztop or zw+.03
    m=(y<ztop)&(y>zb)
    if front_open: m&=~((c.P[:,1]<c.HB['hips'][1]-.02)&(np.abs(c.P[:,0])<front_open))
    def infl(Q): return .016+(flare-1)*.35*np.clip((zw-Q[:,2])/.8,0,1)
    top=y[18002:18722].max()
    pin=lambda Q:np.clip((Q[:,2]-(min(zw,top)-.05))/.03,0,1)
    o=garment(c,name,m,0,pin,tris=tris,mat=mat,infl_fn=infl,group='helper-skirt',frames=frames,mass=.35,bend=.2,tension=9,gravity=1); c.skirt=o; return o
def shell_torso(c,name,cut,infl,mat,tris,low=.09,front_open=None,shrink=-.04,sim=False):
    """coat / waistcoat upper made from the same suit region"""
    zw=waistz(c); tz=c.HB['neck'][2]; tors=Wg('hips','spine.001','spine.002','spine.003','neck')>.4; m=(tors&(c.P[:,2]>zw-low)&(c.P[:,2]<tz+.045))|(arm_mask(c,cut)&(c.P[:,2]<tz+.05))
    if cut<-1: m=(tors&(c.P[:,2]>zw-low)&(c.P[:,2]<tz+.03))&~(Wg('upper_arm.L','upper_arm.R')>.35)
    o=garment(c,name,m,infl,lambda Q:np.maximum(np.clip((Q[:,2]-tz)/.05,0,.8),sleeve_pin(c,Q,cut)),tris=tris,mat=mat,mass=.5,bend=1.2,tension=14,shrink=shrink,sim=sim,frames=18,sub=3)
    if front_open: cut_ragged(o,lambda Q:np.where(Q[:,1]<c.HB['neck'][1]-.01,front_open[0]+front_open[1]*np.clip((Q[:,2]-front_open[2])/(tz-front_open[2]),0,1)-np.abs(Q[:,0]),-1))
    so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.005; so.offset=1; bl.apply(o); return o
def vis_skin(c,extra=None): pass
