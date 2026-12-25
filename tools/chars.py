import sys,time,json,os,pickle
import garments as G; from garments import *
import paint as pt, rig, glb
from scipy.spatial import cKDTree
T0=time.time(); log=lambda *a:print(f'[{time.time()-T0:.0f}s]',*a,flush=True)
OUT='/root/work/out/chars'; os.makedirs(OUT,exist_ok=True)
class C: pass
def lerp(a,b,t): return a+(b-a)*t
def start(cfg):
    bl.reset(); c=C(); c.cfg=cfg; c.V=mh.shape(**cfg['shape'])
    if cfg.get('warp'): c.V=cfg['warp'](c.V)
    c.V=c.V*cfg.get('scale',1.0)
    c.H=mh.bone_heads(c.V); c.P=bl.toB(c.V); c.HB={k:bl.toB([v])[0] for k,v in c.H.items()}
    c.fl=c.P[:13380,2].min(); c.parts=[]  # (obj, tris, material key)
    bf=np.where(b.G=='body')[0]; c.bf=bf
    c.body=bl.mesh('body',c.P[:13380],[b.F[i] for i in bf]); bl.smooth(c.body); c.cover=np.zeros(13380,bool); c.wt=b; return c
def Wg(*names): return W[:,[BI[n] for n in names]].sum(1)
def arm_mask(c,cut,hand=False):
    ok=np.zeros(len(c.V),bool)
    for s in 'LR':
        a=Wg(f'shoulder.{s}',f'upper_arm.{s}',f'forearm.{s}',f'hand.{s}')>.5
        ok|=a&(along(c.V,c.H,f'forearm.{s}',f'hand.{s}')<cut)
    return ok
def sleeve_pin(c,Q,cut,w=.02):
    pin=np.zeros(len(Q))
    for s in 'LR':
        a=c.HB[f'forearm.{s}'];e=c.HB[f'hand.{s}'];L=np.linalg.norm(e-a);d=(e-a)/L;t=(Q-a)@d; near=np.linalg.norm(Q-a-np.outer(t,d),axis=1)<.13
        pin=np.maximum(pin,np.where(near,np.clip((t-(cut*L-w-.02))/w,0,1),0))
    return pin
def garment(c,name,mask,inflate,pinfn,sub=2,tris=2200,frames=26,mat='linen',group='helper-tights',sim=True,infl_fn=None,**kw):
    vs,F=region(c.V,group,mask); o=bl.mesh(name,c.P[vs],F); m=o.modifiers.new('s','SUBSURF'); m.levels=sub; bl.apply(o)
    N=bl.normals(o); Q=bl.co(o); Q=Q+N*(inflate if infl_fn is None else infl_fn(Q)[:,None]); bl.setco(o,Q)
    if sim: G.cloth_sim(o,c.body,pinfn(Q),frames=frames,**kw)
    bl.smooth(o); c.parts.append([o,tris,mat]); return o
def waistz(c,off=0): return c.HB['spine.001'][2]+.035+off
def shirt(c,cut=.22,neckpin=.0,tris=2300,mat='linen',tuck=True,low=.09,shrink=-.10,infl=.013,open_front=None):
    y=c.V[:,1]*.1; zw=waistz(c)
    tors=Wg('hips','spine.001','spine.002','spine.003','neck')>.4
    mask=(tors&(c.P[:,2]>zw-low))|arm_mask(c,cut)
    if open_front is not None: mask&=~((c.P[:,1]<c.HB['neck'][1]-.02)&(np.abs(c.P[:,0])<open_front[0]*np.clip((c.P[:,2]-open_front[1])/(c.HB['neck'][2]-open_front[1]),0,1)))
    tz=c.HB['neck'][2]
    def pin(Q):
        p=np.clip((zw+.0-Q[:,2])/.03,0,1) if tuck else np.zeros(len(Q))
        p=np.maximum(p,np.clip((Q[:,2]-tz)/.05,0,.8)); return np.maximum(p,sleeve_pin(c,Q,cut))
    o=garment(c,'shirt',mask,infl,pin,tris=tris,mat=mat,mass=.3,bend=.15,tension=8,shrink=shrink)
    if tuck:
        Q=bl.co(o); t=np.clip((zw-.0-Q[:,2])/.03,0,1); ax=np.array([0,c.HB['hips'][1],0]); q=Q.copy(); q[:,:2]=ax[:2]+(Q[:,:2]-ax[:2])*(1-.10*t)[:,None]; bl.setco(o,q)
    c.shirt=o; body_cover(c,((tors&(c.P[:,2]>zw-.2)&(c.P[:,2]<tz-.05))|arm_mask(c,cut-.12))&~((np.abs(c.P[:,0])<.085)&(c.P[:,1]<c.HB['neck'][1])&(c.P[:,2]>(9 if open_front is None else open_front[1]-.05)))); return o
def body_cover(c,m): c.cover|=m[:13380]
def trousers(c,ank=.045,tris=1900,mat='trouser',flare=.012,shrink=-.07):
    zw=waistz(c); y=c.P[:,2]; legs=Wg(*[x+'.'+s for x in ['thigh','shin','foot'] for s in 'LR'])>.3; hip=Wg('hips','spine.001')>.4
    za=c.HB['foot.L'][2]+ank; mask=(legs|hip)&(y<zw+.03)&(y>za-.02)
    pin=lambda Q:np.maximum(np.clip((Q[:,2]-(zw-.03))/.02,0,1),np.clip((za+.0-Q[:,2])/.02,0,1))
    o=garment(c,'trousers',mask,0,pin,tris=tris,mat=mat,infl_fn=lambda Q:.013+flare*np.clip((zw-Q[:,2])/.35,0,1),mass=.4,bend=.3,tension=10,shrink=shrink)
    c.trousers=o; body_cover(c,(legs|hip)&(y<zw+.02)&(y>za+.05)); return o
def cut_ragged(o,fn):
    """delete verts where fn(P)>0"""
    P=bl.co(o); k=fn(P)>0; bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.where(k)[0]],context='VERTS'); bm.to_mesh(o.data); bm.free()
def bvh(o): bm=bmesh.new(); bm.from_mesh(o.data); t=BVHTree.FromBMesh(bm); bm.free(); return t
def join_tmp(objs):
    cs=[]
    for o in objs: d=o.copy(); d.data=o.data.copy(); bpy.context.collection.objects.link(d); cs.append(d)
    bl.sel(*cs); bpy.ops.object.join(); return cs[0]
def band(c,name,surf,origin,axis,h,off=.004,thick=.006,n=40,rows=4,mat='trouser',tris=300,Rmax=.4,jit=0,clip=None):
    """ring that hugs a surface around an axis"""
    t=bvh(surf); a=Vector(axis).normalized(); u=a.orthogonal().normalized(); v=a.cross(u); V=[];F=[]
    rad=np.zeros((rows,n))
    for r in range(rows):
        z=(r/(rows-1)-.5)*h
        for i in range(n):
            d=u*math.cos(2*math.pi*i/n)+v*math.sin(2*math.pi*i/n); o_=Vector(origin)+a*z; 
            hit=t.ray_cast(o_+d*Rmax,-d,Rmax); rad[r,i]=(Rmax-hit[3]) if hit[0] is not None else np.nan
    m=np.nanmedian(rad); rad=np.where(np.isnan(rad)|(rad>m*1.7),m,rad)
    rad=np.maximum(rad,np.stack([np.roll(rad,k,1) for k in(-1,0,1)]).mean(0)); rad=rad.max(0,keepdims=True)*.5+rad*.5
    for r in range(rows):
        z=(r/(rows-1)-.5)*h
        for i in range(n):
            d=u*math.cos(2*math.pi*i/n)+v*math.sin(2*math.pi*i/n); V.append(np.array(Vector(origin)+a*(z+jit*math.sin(i*2.3+r)*.5)+d*(rad[r,i]+off)))
    for r in range(rows-1):
        for i in range(n): j=(i+1)%n; F.append([r*n+i,r*n+j,(r+1)*n+j,(r+1)*n+i])
    o=bl.mesh(name,V,F); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=1; bl.apply(o); fixn(o); bl.smooth(o); c.parts.append([o,tris,mat]); return o
def boots(c,top=.10,tris=1100,mat='boot',vox=.0075,infl=.006):
    zt=c.HB['foot.L'][2]+top; m=(Wg('shin.L','shin.R','foot.L','foot.R','toe.L','toe.R')>.5)&(c.P[:,2]<zt+.02); m[13380:]=False
    F=[b.F[i] for i in c.bf if all(m[v] for v in b.F[i])]; vs=np.unique(np.concatenate(F)); re={v:k for k,v in enumerate(vs)}
    o=bl.mesh('boots',c.P[vs],[[re[v] for v in f] for f in F]); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free()
    P=bl.co(o); N=bl.normals(o); P+=N*infl; bl.setco(o,P); r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; bl.apply(o)
    s=o.modifiers.new('sm','SMOOTH'); s.factor=.6; s.iterations=9; bl.apply(o); P=bl.co(o); N=bl.normals(o)
    fl=P[:,2].min(); k=np.clip((fl+.035-P[:,2])/.012,0,1); P[:,:2]+=N[:,:2]*(k*.007)[:,None]; P+=N*.003; P[:,2]=np.maximum(P[:,2],fl+.004)
    P[:,2]=np.where(P[:,2]<fl+.02,fl-.006+ (P[:,2]-fl)*.5,P[:,2]); bl.setco(o,P); bl.smooth(o); c.parts.append([o,tris,mat]); c.boots=o; c.fl=min(c.fl,P[:,2].min())
    body_cover(c,(Wg('shin.L','shin.R','foot.L','foot.R','toe.L','toe.R')>.5)&(c.P[:,2]<zt-.02)); return o
def add(c,o,tris,mat): bl.smooth(o); c.parts.append([o,tris,mat]); return o
def strap(c,name,pts,width,surf,off=.004,mat='leather',tris=220,seg=60,thick=.003): return add(c,ribbon(name,pts,width,surf,off,seg=seg,thick=thick),tris,mat)
def ringstrap(c,name,surf,origin,axis,width,a0=0,a1=360,up=(0,0,1),off=.004,thick=.003,n=90,Rmax=.36,mat='leather',tris=260,hull=True):
    """strap lying in a plane around the body; angle 0 = `up`, increasing toward axis x up"""
    t=bvh(surf); a=Vector(axis).normalized(); u=(Vector(up)-a*Vector(up).dot(a)).normalized(); v=a.cross(u); full=(a1-a0)>=360; m=n if full else n+1; rows=[]
    ang=np.radians(a0+(a1-a0)*np.arange(m)/n)
    for s in (-.5,0,.5):
        o_=Vector(origin)+a*width*s; R=[]
        for g in ang:
            d=u*math.cos(g)+v*math.sin(g); h=t.ray_cast(o_+d*Rmax,-d,Rmax); R.append(Rmax-h[3] if h[0] is not None else np.nan)
        R=np.array(R); ok=~np.isnan(R); R=np.interp(np.arange(m),np.where(ok)[0],R[ok]); X=np.stack([R*np.cos(ang),R*np.sin(ang)],1)
        if hull:
            for _ in range(60):
                q=X.copy(); mid=(np.roll(X,1,0)+np.roll(X,-1,0))/2
                if not full: mid[0]=X[0];mid[-1]=X[-1]
                rm=np.linalg.norm(mid,axis=1); rx=np.linalg.norm(X,axis=1); k=rm>rx; X[k]=mid[k]
        rows.append([Vector(origin)+a*width*s+u*x[0]+v*x[1] for x in X])
    V=[];F=[]
    for i in range(m):
        for r in range(3): p=rows[r][i]; d=(p-Vector(origin)-a*(p-Vector(origin)).dot(a)).normalized(); V.append(tuple(p+d*off))
    for i in range(m if full else m-1):
        j=(i+1)%m
        for r in range(2): F.append([i*3+r,j*3+r,j*3+r+1,i*3+r+1])
    o=bl.mesh(name,V,F); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=thick; s.offset=1; bl.apply(o); fixn(o); return add(c,o,tris,mat)
def chain(c,pts,R=.016,r=.0045,mat='iron',tris=90,every=.026):
    pts=np.array(pts); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; n=max(2,int(d[-1]/every)); obs=[]
    for i in range(n):
        s=(i+.5)/n*d[-1]; p=np.array([np.interp(s,d,pts[:,k]) for k in range(3)]); q=np.array([np.interp(min(s+.01,d[-1]),d,pts[:,k]) for k in range(3)]); t=Vector(q-p)
        if t.length<1e-6: t=Vector((0,0,1))
        o=torus('lk',(0,0,0),R*.72,r,seg=10,rs=5); o.data.transform(Matrix.Diagonal((1.45,1,1,1))); o.data.transform(Matrix.Rotation(math.pi/2*(i%2),4,'X')); o.data.transform(t.to_track_quat('X','Z').to_matrix().to_4x4()); o.data.transform(Matrix.Translation(Vector(p))); obs.append(o)
    bl.sel(*obs); bpy.ops.object.join(); return add(c,obs[0],tris*n,mat)
def tendrils(c,surf,seeds,length=.16,r0=.012,seed=0,mat='root',tris=140,out=.012,steps=12,up=None):
    """root growths crawling over a surface then lifting off"""
    rng=np.random.default_rng(seed); t=bvh(surf); obs=[]
    for k,sd in enumerate(seeds):
        h,n,_,_=t.find_nearest(Vector(sd)); p=h.copy(); d=Vector(rng.normal(size=3)); d=(d-n*d.dot(n)).normalized()
        if up is not None: d=(d*.6+Vector(up)).normalized()
        L=length*rng.uniform(.6,1.3); pts=[];rad=[]
        for i in range(steps):
            f=i/(steps-1); h,n,_,_=t.find_nearest(p); lift=out*.3+max(0,f-.6)*out*5
            pts.append(h+n*lift); rad.append(r0*(1-f*.85)*rng.uniform(.8,1.2)); d=(d+Vector(rng.normal(size=3))*.55); d=(d-n*d.dot(n)).normalized(); p=h+d*L/steps
        obs.append(tube(pts,rad))
    bl.sel(*obs); bpy.ops.object.join() if len(obs)>1 else None; return add(c,obs[0],tris*len(seeds),mat)
def tube(pts,rad,sides=7):
    """tapered tube with a parallel-transported frame, so bends never pinch"""
    V=[];F=[]; pts=[Vector(p) for p in pts]; n=len(pts); T=[(pts[min(i+1,n-1)]-pts[max(i-1,0)]).normalized() for i in range(n)]; u=T[0].orthogonal().normalized()
    for i,p in enumerate(pts):
        u=(u-T[i]*u.dot(T[i])).normalized(); w=T[i].cross(u)
        for j in range(sides): a=2*math.pi*j/sides; V.append(tuple(p+(u*math.cos(a)+w*math.sin(a))*rad[i]))
    for i in range(n-1):
        for j in range(sides): k=(j+1)%sides; F.append([i*sides+j,i*sides+k,(i+1)*sides+k,(i+1)*sides+j])
    o0=len(V); V.append(tuple(pts[0]-T[0]*rad[0]*.35)); V.append(tuple(pts[-1]+T[-1]*rad[-1]*.35))
    for j in range(sides): k=(j+1)%sides; F.append([o0,k,j]); F.append([o0+1,(n-1)*sides+j,(n-1)*sides+k])
    o=bl.mesh('tube',V,F); s=o.modifiers.new('s','SUBSURF'); s.levels=1; bl.apply(o); return o
# ---------- finishing: low poly, uv, bake, paint, weights, export
def finish(c,size=1024,painter=None,skin=None,headdec=1.0,hair=None,morphs=True,skin_size=1024):
    name=c.cfg['name']; lows=[];mid=[]
    for k,(o,tr_,m) in enumerate(c.parts):
        l=o.copy(); l.data=o.data.copy(); l.name='low'; bpy.context.collection.objects.link(l); n=sum(len(p.vertices)-2 for p in l.data.polygons)
        if n>tr_: d=l.modifiers.new('d','DECIMATE'); d.ratio=tr_/n; bl.apply(l)
        bpy.context.view_layer.objects.active=l
        at=l.data.attributes.new('part','INT','POINT'); at.data.foreach_set('value',[k]*len(l.data.vertices)); lows.append(l)
    low=lows[0]
    if len(lows)>1: bl.sel(*lows); bpy.ops.object.join()
    low.data.materials.clear()
    while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name='UV'); bl.sel(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.004,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')
    if c.cfg.get('uvw'):
        lm_=low.data; pv=np.empty(len(lm_.vertices),int); lm_.attributes['part'].data.foreach_get('value',pv); lv_=np.empty(len(lm_.loops),int); lm_.loops.foreach_get('vertex_index',lv_); u_=np.empty(len(lm_.loops)*2,np.float32); lm_.uv_layers[0].data.foreach_get('uv',u_); u_=u_.reshape(-1,2); fac=np.array([c.cfg['uvw'].get(p[0].name,c.cfg['uvw'].get(p[2],1.)) for p in c.parts])[pv[lv_]]; lm_.uv_layers[0].data.foreach_set('uv',(u_*fac[:,None]).ravel()); lm_.update()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); bl.smooth(low)
    log('low',len(low.data.polygons))
    # bake
    m=bpy.data.materials.new('bk'); m.use_nodes=True; nt=m.node_tree; low.data.materials.append(m); imgs={}
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.bake.use_selected_to_active=True; sc.render.bake.cage_extrusion=.012; sc.render.bake.max_ray_distance=.03; sc.render.bake.margin=6
    if not sc.world: sc.world=bpy.data.worlds.new('w')
    hs=[p[0] for p in c.parts]; c.body.hide_render=False
    if c.cfg.get('nobake'): imgs=dict(NORMAL=np.ones((size,size,3),np.float32)*np.array((.5,.5,1),np.float32),AO=np.ones((size,size,3),np.float32))
    for kind,smp in (() if c.cfg.get('nobake') else (('NORMAL',1),('AO',14))):
        im=bpy.data.images.new(kind,size,size,float_buffer=False); im.colorspace_settings.name='Non-Color'; nd=nt.nodes.new('ShaderNodeTexImage'); nd.image=im; nt.nodes.active=nd; sc.cycles.samples=smp
        low.hide_render=(kind=='AO') and False
        bl.sel(low,*hs); bpy.context.view_layer.objects.active=low; bpy.ops.object.bake(type=kind,normal_space='TANGENT'); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); imgs[kind]=a.reshape(size,size,4)[::-1,:,:3]
        log('bake',kind)
    lm=low.data; nv=len(lm.vertices); part=np.empty(nv,int); lm.attributes['part'].data.foreach_get('value',part)
    # split by loop uv
    tri=np.array([p.vertices[:] for p in lm.polygons]); luv=np.empty(len(lm.loops)*2,np.float32); lm.uv_layers[0].data.foreach_get('uv',luv); luv=luv.reshape(-1,2); LP=bl.co(low); LN=np.empty(len(lm.loops)*3); lm.corner_normals.foreach_get('vector',LN); LN=LN.reshape(-1,3)
    lv=tri.ravel(); key=np.c_[lv,np.round(luv*8192),np.round(LN*32)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
    vi=lv[ui]; uv=luv[ui]; pos=LP[vi]; nor=LN[ui]; tris=inv.reshape(-1,3); pp=part[vi]
    img,mask=pt.raster(uv,tris,np.c_[pos,nor,pp],size); Pm=img[...,:3];Nm=img[...,3:6];K=np.round(img[...,6]).astype(int); log('raster')
    mats=[p[2] for p in c.parts]; names=[p[0].name for p in c.parts]
    D=np.zeros((size,size,3),np.float32);O=np.ones((size,size,3),np.float32); DN=np.zeros((size,size,3),np.float32); DN[...,2]=1
    ao=imgs['AO'][...,0]
    for k in range(len(mats)):
        s=mask&(K==k)
        if not s.any(): continue
        d,r,me,h=painter(c,mats[k],names[k],Pm[s],Nm[s],ao[s]); D[s]=d; O[s,1]=r; O[s,2]=me
        if h is not None: hh=np.zeros((size,size),np.float32); hh[s]=h; DN[s]=pt.height_to_normal(hh,1.0)[s]
    if c.cfg.get('ink'): D=c.cfg['ink'](c,D,imgs['NORMAL']*2-1,ao,K,mask,mats,Pm,Nm)
    else: D*=(.55+.45*ao)[...,None]
    O[...,0]=ao
    nm=pt.mixn(imgs['NORMAL']*2-1,DN); 
    f=lambda a:pt.dilate(a,mask)
    if c.cfg.get('ink'): pt.save(f(D),f'{c.cfg["out"]}/{name}_o_d.webp',90)
    else: pt.save(f(D),f'{OUT}/{name}_o_d.webp'); pt.save(f(O),f'{OUT}/{name}_o_m.webp',80); pt.save(f(nm*.5+.5),f'{OUT}/{name}_o_n.webp',88)
    log('paint outfit')
    # weights
    src=np.arange(15328,18722); src=np.r_[src,np.arange(0,13380)]; 
    tree=cKDTree(c.P[src]); d,i=tree.query(pos,k=6); w=1/(d+.004)**2; w/=w.sum(1)[:,None]; We=np.einsum('ij,ijk->ik',w,W[src[i]])
    for k,(o,_,m_) in enumerate(c.parts):
        if o.name in('skirt','apron','tails'):
            s_=pp==k; x=pos[s_][:,0]; z=pos[s_][:,2]; zh=c.HB['thigh.L'][2]; l=pt.smoothstep(-.13,.13,x); f=np.clip((zh+.06-z)/.30,0,1)*(.92 if o.name!='tails' else .8); w_=np.zeros((s_.sum(),len(mh.BONES))); w_[:,BI['hips']]=1-f; w_[:,BI['thigh.L']]=f*l; w_[:,BI['thigh.R']]=f*(1-l); zw_=waistz(c); g_=np.clip((z-(zw_-.05))/.06,0,1)[:,None]*(o.name=='apron'); We[s_]=We[s_]*g_+w_*(1-g_)
        bone=c.cfg.get('rigid',{}).get(o.name)
        if bone: We[pp==k]=0; We[pp==k,BI[bone]]=1
    if c.cfg.get('softn'): nor=c.cfg['softn'](c,pos,nor,pp,names,mats)
    prims=[dict(name='outfit',pos=pos,nor=nor,uv=uv,tri=tris,W=We,mat='outfit')]
    if skin: prims+=skin(c,skin_size,headdec,morphs)
    if hair: prims+=hair(c)
    export(c,prims); return prims
def export(c,prims):
    H={k:np.array([v[0]*.1,v[1]*.1-c.fl,v[2]*.1]) for k,v in c.H.items()}; A=rig.bind(H)
    pickle.dump(dict(name=c.cfg['name'],prims=prims,H=H,A=A,fl=c.fl),open(f"{c.cfg.get('out',OUT)}/{c.cfg['name']}.pkl",'wb')); glb.write_char(f"{c.cfg.get('out',OUT)}/{c.cfg['name']}.glb",c.cfg,prims,H,A,c.fl); log('exported',sum(len(p['tri']) for p in prims),'tris')
