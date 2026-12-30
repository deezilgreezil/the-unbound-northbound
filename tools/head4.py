"""The face rebuilt the way it is drawn in anime: one smooth shape with a pointed nose, long angular eyes set flat behind their lids, an angular jaw.
Everything is given in millimetres in front of the face: x to the side, y down from the eyes, d out of the face. Hair stays whatever it was."""
import head3; from head3 import *
from scipy.interpolate import RBFInterpolator, griddata
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from jaw4 import Jaw,bow
def resample(P,n):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; t=np.linspace(0,d[-1],n); return np.c_[np.interp(t,d,P[:,0]),np.interp(t,d,P[:,1])]
def inpaint(D,hole):
    """the smoothest skin across a hole"""
    h,w=D.shape; ix=-np.ones((h,w),int); q=np.argwhere(hole); ix[hole]=np.arange(len(q)); o=D.copy(); 
    lap=[(0,0,20.),(0,1,-8.),(1,0,-8.),(0,-1,-8.),(-1,0,-8.),(1,1,2.),(1,-1,2.),(-1,1,2.),(-1,-1,2.),(2,0,1.),(-2,0,1.),(0,2,1.),(0,-2,1.)]; R=[];C=[];V=[];b_=np.zeros(len(q))
    for dy,dx,v in lap:
        yy=np.clip(q[:,0]+dy,0,h-1);xx=np.clip(q[:,1]+dx,0,w-1); j=ix[yy,xx]; inn=j>=0; R.append(np.where(inn)[0]);C.append(j[inn]);V.append(np.full(inn.sum(),v)); b_[~inn]-=v*D[yy[~inn],xx[~inn]]
    o[hole]=spsolve(coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C)))).tocsr(),b_); return o
def reshape(c,f,F):
    """F: the numbers of one face"""
    k=f.k; P0=c.P.copy(); B=P0[:13380]; mmx=lambda P:np.c_[P[:,0]*1000,(f.cz-P[:,2])*1000,-P[:,1]*1000]; Q=mmx(P0); t=bvh(c.body)
    vis=np.zeros(13380,bool)
    for i in np.where((np.abs(Q[:13380,0])<88)&(Q[:13380,1]>-95)&(Q[:13380,1]<150)&(B[:,1]<k['ear'][1]-.004))[0]:
        h=t.ray_cast(Vector((B[i,0],-1,B[i,2])),Vector((0,1,0)),2); vis[i]=h[0] is not None and abs(h[0].y-B[i,1])<.0008
    vi=np.where(vis)[0]
    # ---- in the plane of the face: the eyes opened to the drawn shape, brows, nose and mouth placed
    ul,ll=lids3(f.eyes[0] if f.eyes[0]['ce'][0]>0 else f.eyes[1]); n=len(ul); A=[];Bk=[]
    U=resample(F['up'],n); L=resample(F['lo'],n); A+=[*ul,*ll[1:-1]]; Bk+=[*U,*L[1:-1]]
    for a,b_ in F['move']: A.append(a);Bk.append(b_)
    A=np.array(A);Bk=np.array(Bk); m=A[:,0]>.5; A2=np.vstack([A,A[m]*(-1,1)]);B2=np.vstack([Bk,Bk[m]*(-1,1)])
    an=[(x,y) for x in (-84,-72,72,84) for y in range(-60,30,15)]+[(x,-58) for x in range(-60,61,15)]+[(x,-75) for x in range(-60,61,20)]+[(x,y) for x in (-84,84) for y in (45,70,100,150)]+[(x,165) for x in range(-60,61,20)]
    A2=np.vstack([A2,an]);B2=np.vstack([B2,an]); W2=RBFInterpolator(A2,B2-A2,kernel='thin_plate_spline',smoothing=.0)
    def plane(q):
        d=W2(q[:,:2]); fade=pt.smoothstep(k['ear'][1]*-1000-2,k['ear'][1]*-1000+38,q[:,2])*pt.smoothstep(-70,-50,q[:,1]); r=q.copy(); low=pt.smoothstep(F['ch']+36,F['ch']+12,q[:,1]) if 'ch' in F else 1.; fade=fade*low; r[:,:2]+=d*fade[:,None]
        # the jaw drawn in toward the chin, in straight lines
        s=np.interp(r[:,1],F['jawy'],F['jaws']) if 'jaw' not in F else 1.; fj=pt.smoothstep(k['ear'][1]*-1000-4,k['ear'][1]*-1000+34,q[:,2]); r[:,0]*=1+(s-1)*fj*low; return r
    q=np.arange(len(Q)); hd=np.zeros(len(Q),bool); hd[:13380]=(Q[:13380,1]>-95)&(Q[:13380,1]<190); R=Q.copy(); R[hd]=plane(Q[hd])
    if 'jaw' in F:
        hw=W[:13380,BI['head']]>.35; Tj=np.array([t_ for i in c.bf for t_ in skinp.tris_of(b.F[i])]); Tu=b.T[np.array([t_ for i in c.bf for t_ in skinp.tris_of(b.FT[i])])].mean(1); Tj=Tj[(Tu[:,0]>.62)&(Tu[:,1]>.14)&(Tu[:,1]<.84)]; Tj=Tj[hd[Tj].all(1)&hw[Tj].all(1)]; mp_=F.get('mp'); J=c.jaw=Jaw(R,Tj,k['ear'][1]*-1000,(mp_.y if mp_ is not None else (lambda v:np.asarray(v,float))),F['jaw'],k['w']*820); J0=J.r0.copy(); R[hd]=J(R[hd],pt.smoothstep,F['mouth'])
        for _ in range(3): J2=Jaw(R,Tj,k['ear'][1]*-1000,(mp_.y if mp_ is not None else (lambda v:np.asarray(v,float))),F['jaw'],k['w']*820); J2.r1=J.r1; J2.F=J.F; R[hd]=J2(R[hd],pt.smoothstep,F['mouth'])
        log('jaw',round(J.F,1),J2.r0[[0,30,45,60,80]].round(1).tolist(),J.r1[[0,30,45,60,80]].round(1).tolist())
    # ---- how far out each point stands
    h=1.; gx=np.arange(-90,90.1,h);gy=np.arange(-96,150.1,h); X,Y=np.meshgrid(gx,gy); G=griddata(R[vi][:,:2],R[vi][:,2],(X,Y),method='linear'); bad=np.isnan(G); G[bad]=griddata(R[vi][:,:2],R[vi][:,2],(X[bad],Y[bad]),method='nearest'); G=ndi.gaussian_filter(G,1.2); ax=np.abs(X)
    hole=np.zeros_like(G,bool)
    for poly in F['smooth']: M=Image.new('L',G.shape[::-1],0); ImageDraw.Draw(M).polygon([(x-gx[0],y-gy[0]) for x,y in poly]+[(-x-gx[0],y-gy[0]) for x,y in poly[::-1]],fill=255); hole|=np.asarray(M)>0
    S=inpaint(G,hole); tip0=G[(ax<4)&(Y>30)&(Y<60)].max()
    log('profile',[(int(y),round(float(S[int(y-gy[0]),len(gx)//2]-tip0),1)) for y in (-60,-40,-30,-20,-14,-8,0,5,12,20,30,40,47,55,62,70,80,86,94,104,117,126)]); fl=np.interp(gy,*np.array(F['mid']).T)+tip0-S[:,len(gx)//2]; fl*=np.interp(gy,[F['mid'][0][0]-6,F['mid'][0][0],F['mid'][-1][0],F['mid'][-1][0]+8],[0,1,1,0]); S=S+fl[:,None]*np.exp(-(np.abs(X)/30)**2.6); H=S.copy(); ny,nh,nw=np.array(F['nose']).T; mid=S[:,len(gx)//2]; pr=np.interp(gy,ny,nh); wd=np.interp(gy,ny,nw); on=(gy>ny[0])&(gy<ny[-1]); u=np.clip(1-ax/np.maximum(wd,.1)[:,None],0,1); 
    want=np.interp(gy,F['prof_y'],np.array(F['prof_d'])+tip0); rise=np.where(on,np.maximum(want-mid,0),0); H+=rise[:,None]*(.75*u+.25*pt.smoothstep(0,1,u))
    for (x,y,sx,sy,d) in F['bumps']: H+=d*np.exp(-np.abs((ax-x)/sx)**2.4-np.abs((Y-y)/sy)**2.4)
    H=np.where(on[:,None]&(u>0),H,H); amt=ndi.gaussian_filter(F['mask'](ax,Y).astype(float),3); T_=G*(1-amt)+H*amt; T_=ndi.gaussian_filter(T_,.6)
    at=lambda M,q:ndi.map_coordinates(M,[q[:,1]-gy[0],q[:,0]-gx[0]],order=1,mode='nearest')
    dz=np.zeros(13380); inside=at(amt,R[vi]); dz[vi]=(at(T_,R[vi])-R[vi][:,2])*pt.smoothstep(0,.4,inside)
    # what cannot be seen from the front goes along with its nearest neighbours
    nv=np.where(hd[:13380]&~vis)[0]; tr=cKDTree(Q[vi]); d,i=tr.query(Q[nv],k=5); w=1/(d+.3)**2; w/=w.sum(1)[:,None]; dz[nv]=(dz[vi][i]*w).sum(1)*pt.smoothstep(34,8,d[:,0])
    R[:13380,2]+=dz; c.P=np.c_[R[:,0]/1000,-R[:,2]/1000,f.cz-R[:,1]/1000]; c.P[13380:]=P0[13380:]; bl.setco(c.body,c.P[:13380]); c.vis=vis
    c.depth=lambda x,y:float(ndi.map_coordinates(T_,[[float(y)-gy[0]],[float(x)-gx[0]]],order=1,mode='nearest')[0]); c.front=np.c_[R[:13380,0],R[:13380,1]]; c.lidU,c.lidL=U,L; c.old=Q; log('across',[(y,[(x,round(c.depth(x,y)-tip0,1)) for x in (0,15,36,58,66,74,80)]) for y in (-40,-16,0,20,50)]); return c
def headuv2(uv):
    """the head's own island, with most of the sheet given to the face; the throat has a strip of its own at the right"""
    o=headuv(uv); o[:,0]=np.interp(o[:,0],[0,.42,.49,.84,1],[.004,.15,.26,.80,.892]); o[:,1]=np.interp(o[:,1],[0,.28,.70,1],[.004,.10,.90,.996]); return o
def soft(q,c0,sx,sy,mp=None):
    if mp is not None: a=mp.p([c0])[0]; f_=float(mp.fx(c0[1])); c0=a; sx,sy=sx*f_,sy*mp.k
    return np.exp(-np.abs((np.abs(q[:,0])-c0[0])/sx)**2-np.abs((q[:,1]-c0[1])/sy)**2)
def feelings(c,F):
    """blinks, anger, fear, talk: worked out on the new face"""
    q=c.front; sg=np.sign(q[:,0]); near=c.vis|(cKDTree(c.old[:13380][c.vis]).query(c.old[:13380])[0]<9); on=near&(c.P[:13380,1]<c.wrap.k['ear'][1]-.02); U,L=c.lidU,c.lidL; ax=np.abs(q[:,0]); o={}
    def out(dx,dy,dd=0): return np.c_[dx*sg*on/1000,-dd*on/1000*np.ones(len(q)),-dy*on/1000]
    uy=np.interp(ax,U[:,0],U[:,1]); ly=np.interp(ax,L[:,0],L[:,1]); inx=pt.smoothstep(U[0,0]-8.5,U[0,0]-2,ax)*pt.smoothstep(U[-1,0]+7,U[-1,0]+1,ax); shut=ly*.72+uy*.28
    top=q[:,1]<(uy+ly)/2; e=(q[:,1]-uy); up=np.where(top,(shut-uy)*pt.smoothstep(-15,-.6,e),0)*inx; lo=np.where(~top,(shut-ly)*pt.smoothstep(9,.6,q[:,1]-ly),0)*inx; o['blink']=out(0,up*1.10+lo,1.3*np.exp(-((ax-37)/24)**4)*pt.smoothstep(-12,-3,e)*pt.smoothstep(9,2,q[:,1]-ly))
    e_='expression/units/african/'; d=lambda *t:sum(bl.toB(mh.target_delta(e_+a)*k_) for a,k_ in t)[:13380]; o['mouth']=d(*F.get('open',[('mouth-open',.85)]))
    g_=F.get('gape',(0,0)); mw,mz=F['mouth']; o['mouth']=o['mouth']+out(g_[0]*soft(q,(mw+2,mz+3),9,12),0,-g_[1]*soft(q,(mw+2,mz+3),10,13))
    M_=F.get('mp'); br=lambda x,y,sx=13,sy=11:soft(q,(x,y),sx,sy,M_); lid=lambda x,s_:np.where(top,1,0)*np.exp(-((ax-x)/s_)**2)*pt.smoothstep(-9,-.5,e)*inx
    o['strain']=out(-3.0*br(13,-9),5.6*br(13,-9,14,9)+3.4*br(33,-17,13,11)-1.2*br(60,-24,10,10)+5.4*lid(U[0,0]+7,11)+2.6*lid(38,13)-1.6*np.where(~top,1,0)*np.exp(-((ax-34)/14)**2)*pt.smoothstep(10,.5,q[:,1]-ly)*inx-1.6*br(12,52,8,8)-1.6*br(22,80,9,8))
    if F.get('ease'): q_=F['ease']; o['strain']=o['strain']+out(-.3*q_*br(13,-12),q_*br(13,-12,15,10)+.7*q_*br(30,-17,12,9)+.55*q_*lid(U[0,0]+12,13))
    o['fear']=out(1.0*br(13,-9),-6.0*br(13,-10,15,10)-1.5*br(40,-17,16,9)-2.4*lid(34,18),2.0*br(16,-12,20,12)+1.5*br(40,-14,20,10))
    o['warm']=out(2.5*br(22,81,8,9),-2.4*br(12,-9,14,9)-3.2*br(22,81,9,9)-1.4*np.where(~top,1,0)*pt.smoothstep(10,.5,q[:,1]-ly)*inx,1.2*br(16,-12,18,12))
    return [(k_,o[k_]) for k_ in ('blink','mouth','strain','fear','warm')]
def eyeplate(c,F,sg,back,mo=None):
    """the eye itself: a piece of the same curve a little way in, with the whole eye drawn on it"""
    U,L=c.lidU,c.lidL; x0,x1=U[0,0]-4,U[-1,0]+(.6 if F.get('tuck') else 4); y0,y1=U[:,1].min()-3.4,L[:,1].max()+5; nx,ny=10,7; gx=np.linspace(x0,x1,nx);gy=np.linspace(y0,y1,ny); P=[];UV=[];T_=[]
    # it keeps behind the lids however they move
    st_=[]
    if mo:
        q=np.where(c.vis&(np.abs(c.front[:,0]-sg*(x0+x1)/2)<(x1-x0)/2+14)&(c.front[:,1]>y0-14)&(c.front[:,1]<y1+12))[0]; st_=[c.P[q]*1000+mo[m_][q]*1000*s_ for m_,s_ in (('strain',.5),('strain',1.),('blink',.5),('blink',1.))]
        if F.get('tuck'): st_.append(c.P[q]*1000)
    def lim(x,y):
        g=1e9
        for q in st_:
            m=np.hypot(q[:,0]-x,(c.face.cz*1000-q[:,2])-y)<3.2
            if m.any(): g=min(g,(-q[m,1]).min()-1.)
        return g
    for y in gy:
        for x in gx: P.append((sg*x/1000,-min(c.depth(sg*x,y)-back-(1.6 if y==gy[0] else 0),lim(sg*x,y))/1000,c.face.cz-y/1000)); u=(x-x0)/(x1-x0); UV.append(((.0+.5*(u if sg>0 else 1-u)) if sg>0 else (.5+.5*(1-u) if False else .5+.5*(1-u)),1-(y-y0)/(y1-y0)*.94))
    for j in range(ny-1):
        for i in range(nx-1): a=j*nx+i; T_+=[(a,a+nx,a+nx+1),(a,a+nx+1,a+1)]
    P=np.array(P);T_=np.array(T_); fn=np.cross(P[T_[0,1]]-P[T_[0,0]],P[T_[0,2]]-P[T_[0,0]]); T_=T_ if fn[1]<0 else T_[:,::-1]; return dict(P=P,N=np.tile([[0,-1.,0]],(len(P),1)),uv=np.array(UV),T=T_),(x0,x1,y0,y1)
def eyedraw(path,c,F,box,size=512):
    """left half his left eye, right half his right: both with the light on the same side"""
    x0,x1,y0,y1=box; R_=(size/(x1-x0),size*.94/(y1-y0)); E=F['eye']; im=np.zeros((size,size*2,3)); S=3
    for h_ in (0,1):
        n=size*S; Yp,Xp=np.mgrid[0:n,0:n]/S; X=x0+(Xp if h_==0 else size-Xp)/R_[0]; Y=y0+Yp/R_[1]; U,L=c.lidU,c.lidL; uy=np.interp(X,U[:,0],U[:,1]); C=np.ones((n,n,3))*np.array(E['white']); C[Y<uy+E['shade']+1.6*np.sin((X-x0)*.10)]=np.array(E['white'])*np.array((.70,.69,.80))
        ix,iy=E['at']; a=(X-ix)/E['r'][0]; b_=(Y-iy)/E['r'][1]; r=np.hypot(a,b_); ir=np.array(E['iris']); m=r<1; C[m]=ir; C[m&(Y<iy-.6+.02*(X-ix)**2)]=ir*.42; C[(r<.80)&(b_>.28)&(np.hypot(a*1.0,(b_-.62)*1.8)<.62)]=np.minimum(ir*1.75,1); C[(r<1.0)&(r>.84)]=(.030,.016,.016); C[np.hypot(a*1.05,b_*.92)<.36]=(.016,.010,.012)
        sx=-1 if h_==0 else 1; C[np.hypot((X-ix)-sx*2.6,(Y-iy+3.0)*.9)<1.75]=(1,.99,.96); C[np.hypot((X-ix)+sx*2.7,(Y-iy-3.4))<.8]=(.95,.90,.82)
        im[:,h_*size:(h_+1)*size]=np.asarray(Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8)).resize((size,size),Image.LANCZOS))/255
    a=(im*255).astype(np.uint8); w=size*2; a[-24:,:40]=(226,218,198); a[-24:,40:80]=(124,42,38); a[-24:,80:120]=(48,14,16); Image.fromarray(a).save(path,quality=94)
def jawedge(c,f,w):
    """the lower edge of the jaw on the unrolled head: how far down it lies at each step round"""
    J=c.jaw; q=bow(np.c_[c.front,-c.P[:13380,1]*1000]); x,y=q[:,0],q[:,1]-J.cy; r=np.hypot(x,y); a=np.arctan2(np.abs(x),y); r1=np.interp(a,J.ph,J.r1); D=-c.P[:13380,1]*1000; m=(np.abs(r/r1-1)<.055)&(a<math.radians(88))&(D>J.eard-10)&(W[:13380,BI['head']]>.35); s_,z_=w.sz(c.P[:13380][m]); s_=np.abs(s_); an=np.degrees(a[m]); B=np.arange(0,89,8); S=[];Z=[]
    for b0 in B:
        i=np.abs(an-b0)<6
        if i.sum()>=2: S.append(np.median(s_[i]));Z.append(np.median(z_[i]))
    o=np.argsort(S); S=np.array(S)[o];Z=np.array(Z)[o]; g=np.linspace(0,S.max(),40); Z=ndi.gaussian_filter1d(np.interp(g,S,Z),2.,mode='nearest'); Z=np.minimum.accumulate(Z)+5.; log('jaw edge',list(zip(g[::6].round(0).tolist(),Z[::6].round(0).tolist()))); e=S.max(); return np.r_[g,e+7,e+16,e+30],np.r_[Z,Z[-1]-22,Z[-1]-44,Z[-1]-54]
def build4(cfg,st,F,draw,size=2048,out='/root/work/head3',hairfrom='/root/work/isaiah_0151/',hair=None,c=None):
    nm=cfg['name']; c=c or start(cfg); f=c.face=Face3(c); Wrap.R=8; w=c.wrap=Wrap(c,f); k=f.k; w.k=k; hn=headnormals(c,cfg.get('one',.97)); F=F(c,f,w) if callable(F) else F; c.F=F; reshape(c,f,F); log('reshaped')
    hw=W[:13380,BI['head']]+W[:13380,BI['neck']]; Fa=[];U=[]
    for i in c.bf:
        q=b.F[i];t=b.FT[i]
        for j in range(1,len(q)-1): Fa.append((q[0],q[j],q[j+1]));U.append((t[0],t[j],t[j+1]))
    Fa=np.array(Fa);U=np.array(U); cx=b.T[U].mean(1); isl=(cx[:,0]>.62)&(cx[:,1]>.14)&(cx[:,1]<.84); cen=c.P[Fa].mean(1); own=(hw[Fa].min(1)>.35)&(Wg('shoulder.L','shoulder.R','upper_arm.L','upper_arm.R')[Fa].mean(1)<.35); throat=own&~isl&(cx[:,1]>.86)&(cx[:,0]<.62)&(cen[:,2]<k['chinz']+.075)
    # nostrils and the backs of the lids are not part of a drawing
    cf=c.front[Fa].mean(1); ax0=np.abs(cf[:,0]); hid=(~c.vis[Fa]).all(1)&(((ax0<F['mouth'][0]*1.4)&(cf[:,1]>14)&(cf[:,1]<62))|((not F.get('tuck'))&(ax0>c.lidU[0,0]-8)&(ax0<c.lidU[-1,0]+6)&(cf[:,1]>c.lidU[:,1].min()-7)&(cf[:,1]<c.lidL[:,1].max()+7)))&(cen[:,1]<k['ear'][1]-.035); hid|=(~c.vis[Fa]).all(1)&(np.abs(cf[:,0])<42)&(np.abs(cf[:,1]-F['mouth'][1])<26)&(cen[:,1]<k['mf']+.05)&(F.get('lining',0)==0); hd=((own&isl)|throat)&~hid; inm=(~c.vis[Fa]).sum(1)>=2; inm&=(np.abs(cf[:,0])<32)&(np.abs(cf[:,1]-F['mouth'][1])<13)&(cen[:,1]<k['mf']+.05); hd0=set(map(tuple,Fa[own&(isl|throat)])); Fa,U,thr,cen,inm=Fa[hd],U[hd],throat[hd],cen[hd],inm[hd]
    uvv=headuv2(b.T[U.ravel()]); q_=c.P[Fa[thr].ravel()]; uvv[np.repeat(thr,3)]=np.c_[.902+.094*np.clip((q_[:,2]-(f.cz-.180))/.115,0,1),.5+np.clip(q_[:,0]/.150,-.495,.495)]; uvv[np.repeat(inm,3)]=(.020,.004); ey_=c.front[Fa].mean(1); ax_=np.abs(ey_[:,0]); Ul,Ll=c.lidU,c.lidL; lidm=(~c.vis[Fa]).sum(1)>=2; lidm&=(ax_>Ul[0,0]-7)&(ax_<Ul[-1,0]+(-2. if F.get('tuck') else 9))&(ey_[:,1]>Ul[:,1].min()-8)&(ey_[:,1]<Ll[:,1].max()+8)&(cen[:,1]<k['ear'][1]-.035)&~inm&~thr; upl=ey_[:,1]<(np.interp(ax_,Ul[:,0],Ul[:,1])+np.interp(ax_,Ll[:,0],Ll[:,1]))/2; uvv[np.repeat(lidm&upl,3)]=(.0275,.004); uvv[np.repeat(lidm&~upl,3)]=(.0353,.004); log(f'lining {inm.sum()} {lidm.sum()}'); key=np.c_[Fa.ravel(),np.round(uvv*65536)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=Fa.ravel()[ui]; pos=c.P[vi]; nor=bl.normals(c.body)[vi]; uv=uvv[ui]; tri=inv.ravel().reshape(-1,3)
    img,mask=pt.raster(uv,tri[~(inm|lidm)],np.c_[pos,nor],size); Pm,Nm=img[mask][:,:3],img[mask][:,3:6]; log('raster')
    front=Sheet(f.W,f.H,f.R,120,120); wrap=Sheet(w.W,w.H,w.R,0,165); ear=Sheet(70*12,90*12,12,35,45); crease=Sheet(f.W,f.H,f.R,120,120); draw(c,f,w,dict(front=front,wrap=wrap,ear=ear,crease=crease),st); log('drawn')
    col=np.ones_like(Pm)*np.array(st['tone']); s_,z_=w.sz(Pm); x=Pm[:,0]*1000; z=(f.cz-Pm[:,2])*1000; e=k['ear']; ex=(Pm[:,1]-e[1])*1000; isear=(np.abs(Pm[:,0])>k['w']*.86)&(((ex-3)/26)**2+((Pm[:,2]-e[2])*1000/37)**2<1); isear2=(np.abs(Pm[:,0])>k['w']*.84)&(((ex-3)/30)**2+((Pm[:,2]-e[2])*1000/43)**2<1); fr=(Pm[:,1]<e[1]-.022)&(Nm[:,2]>-.80)&~isear
    # the shadow under the jaw, one clean shape right round the throat; what is drawn from the side stays off the throat
    thp=np.zeros((size,size),bool); thp[:,int(size*.898):]=True; thp=thp[mask]; mp_=F.get('mp'); Yc=(mp_.y if mp_ is not None else (lambda v:np.asarray(v,float))); chn=float(Yc(130.)); low_=pt.smoothstep(-.8,.8,z-(chn+21-9*(x/45)**2)); jl=np.interp(s_,[0,30,58,82,100,116,124,134],Yc(np.array([139,137,129,116,96,70,46,40.]))); 
    if getattr(c,'jaw',None) is not None:       # the shadow starts where this jaw turns under, from the chin back to its corner and up behind it
        sj,zj=jawedge(c,f,w); jl=np.interp(s_,sj,zj)
    nkc=((~isear)&(thp|(z>jl))&(thp|(Pm[:,1]<e[1]-.002+.036*pt.smoothstep(float(Yc(52.)),float(Yc(122.)),z)))); D_=np.array(st['tone'])*np.array(st['shade'])
    if mp_ is not None or True: col[nkc]=D_*(1-low_[nkc][:,None])+col[nkc]*low_[nkc][:,None]
    for sh,xx,zz,m in ((wrap,s_,z_,~isear&~thp),(front,x,z,fr),(ear,ex,(e[2]-Pm[:,2])*1000,isear2)): C_,A=sh.at(xx,zz); col=col*(1-(A*m)[:,None])+C_*m[:,None]
    if st.get('neckbeard') is not None: col[thp&(z<chn+5-6*(x/40)**2)&(Pm[:,1]<e[1]-.030)]=np.array(st['neckbeard'])
    I=np.zeros((size,size,3),np.float32); I[mask]=col; I=pt.dilate(I,mask); q_=size//256; I[-2*q_:,:2*q_]=np.array(st['tone'])*np.array(st['shade']); I[-2*q_:,2*q_:4*q_]=st['tone']; I[-2*q_:,4*q_:6*q_]=(.075,.032,.032); I[-2*q_:,6*q_:8*q_]=(.030,.016,.016); I[-2*q_:,8*q_:10*q_]=np.array(st['tone'])*np.array(st['shade'])*.8; Image.fromarray((np.clip(I,0,1)*255+.5).astype(np.uint8)).save(f'{out}/{nm}_s_d.webp',quality=93,method=6)
    C_,A=crease.at(x,z); X=np.zeros((size,size,3),np.float32); X[mask]=C_*fr[:,None]; Image.fromarray((np.clip(X,0,1)*255).astype(np.uint8)).save(f'{out}/{nm}_x_d.webp',quality=88,method=6)
    mo=feelings(c,F); prims=[dict(mat='skin',P=pos,N=hn(pos,nor),uv=uv,T=tri,W=W[vi],morphs=[(n,D[vi]) for n,D in mo])]; wh=lambda n:np.tile(np.eye(len(mh.BONES))[BI['head']],(n,1))
    for sg in (1,-1): p,box=eyeplate(c,F,sg,F.get('set',2.6),dict(mo)); p['N']=hn(p['P'],p['N']); prims.append(dict(p,mat='eye',W=wh(len(p['P'])),morphs=[]))
    eyedraw(f'{out}/{nm}_eye.webp',c,F,box)
    MQ=F['mouth'][0]/21.5; MK=F['mp'].k if 'mp' in F else 1.; lz=F['mouth'][1]; low=np.where((np.abs(c.front[:,0])<9)&(c.front[:,1]>lz+3)&(c.front[:,1]<lz+9)&c.vis)[0]; dm=dict(mo); Dl=lambda n:dm[n][low].mean(0)
    sk_=np.where(c.vis&(np.abs(c.front[:,0])<45)&(np.abs(c.front[:,1]-lz)<45))[0]; sP=c.P[sk_]*1000; sD=dm['mouth'][sk_]*1000
    def guard(X_,Z_,J_,r=5.):
        """how far forward something behind the lips may stand, with the mouth shut, half open and wide open"""
        g=1e9; dl=Dl('mouth')*1000
        for s_ in (0,.35,.7,1.):
            q=sP+sD*s_; d=np.hypot(q[:,0]-X_,(f.cz*1000-q[:,2])-(Z_-s_*J_*dl[2])); m=d<r; m=m if m.any() else d<=d.min()+1; g=min(g,(-q[m,1]).min()+s_*J_*dl[1])
        return g
    def sheet_(y0,y1,back,hx,uvx,jaw,arch=0.):
        hx*=MQ;back*=MK;y0*=MK;y1*=MK;arch*=MK; xs=np.linspace(-hx,hx,9); f_=xs/hx; Q=[]
        for r_,yy in enumerate((y0,y1)):
            for i in range(9): Q.append((xs[i]/1000,-min(min(c.depth(xs[i],lz-6),c.depth(xs[i],lz+7),c.depth(xs[i],lz+min(yy,16*MK)))-back,guard(xs[i],lz+yy-(arch*(1-f_[i]**2) if r_ else 0),jaw[r_])-1.2)/1000,f.cz-(lz+yy-(arch*(1-f_[i]**2) if r_ else 0))/1000))
        Q=np.array(Q); T_=[]
        for i in range(8): T_+=[(i,9+i,10+i),(i,10+i,i+1)]
        T_=np.array(T_); fn=np.cross(Q[T_[0,1]]-Q[T_[0,0]],Q[T_[0,2]]-Q[T_[0,0]]); T_=T_ if fn[1]<0 else T_[:,::-1]; prims.append(dict(mat='eye',P=Q,N=np.tile([[0,-1.,0]],(18,1)),uv=np.tile([[uvx,.012]],(18,1)).astype(float),T=T_,W=wh(18),morphs=[(k_,np.outer(np.r_[np.full(9,jaw[0]),np.full(9,jaw[1])],Dl(k_) if k_=='mouth' else np.zeros(3))) for k_,_ in mo]))
    # the hollow of it: a bowl behind the lips, so nothing shows through from any side
    Q=[];J=[];n=20; dy=c.depth(0,lz)
    for bk,hx,hy in [(a_*MK,b_1*MQ,c_1*MK) for a_,b_1,c_1 in ((3.6,24.5,6.5),(12,23,11),(24,15,10))]:
        for i in range(n): a=2*math.pi*i/n; X_,Y_=hx*math.cos(a),hy*math.sin(a); Q.append((X_/1000,-min(c.depth(X_*.98,lz-7)-bk,guard(X_,lz+Y_,float(pt.smoothstep(-.35,.35,math.sin(a))))-1.4)/1000,f.cz-(lz+Y_)/1000)); J.append(pt.smoothstep(-.35,.35,math.sin(a)))
    Q.append((0,-(dy-34)/1000,f.cz-(lz+4)/1000)); J.append(.5); Q=np.array(Q);J=np.array(J); T_=[(r_*n+i,r_*n+(i+1)%n,(r_+1)*n+(i+1)%n) for r_ in (0,1) for i in range(n)]+[(r_*n+i,(r_+1)*n+(i+1)%n,(r_+1)*n+i) for r_ in (0,1) for i in range(n)]+[(2*n+i,2*n+(i+1)%n,3*n) for i in range(n)]; T_=np.array(T_); fn=np.cross(Q[T_[-1,1]]-Q[T_[-1,0]],Q[T_[-1,2]]-Q[T_[-1,0]]); T_=T_ if fn[1]<0 else T_[:,::-1]
    prims.append(dict(mat='eye',P=Q,N=np.tile([[0,-1.,0]],(len(Q),1)),uv=np.tile([[.098,.012]],(len(Q),1)).astype(float),T=T_,W=wh(len(Q)),morphs=[(k_,np.outer(J,Dl(k_)) if k_=='mouth' else np.zeros((len(Q),3))) for k_,_ in mo]))
    sheet_(-11,.6,8,17.5,.02,(0,.24),.4); sheet_(2.4,18,7,14.5,.02,(1,1)); sheet_(6.4,20,11,14,.058,(1,.92),6)
    Y=lambda P:np.c_[P[:,0],P[:,2],-P[:,1]]
    for p in prims: p['P']=Y(p['P'])-np.array([0,c.fl,0]); p['N']=Y(p['N']); p['morphs']=[(n,Y(D)) for n,D in p['morphs']]
    if hair:
        hp_=hair(c,st); hair_tex(f'{out}/{nm}_h_d.webp',st['hair'],size=st.get('hairtex',(512,256)))
        for p in hp_: p['P']=Y(p['P'])-np.array([0,c.fl,0]); p['N']=Y(p['N'])
        prims+=hp_; H={n:np.array([v[0]*.1,v[1]*.1-c.fl,v[2]*.1]) for n,v in c.H.items()}
    elif hair is False: H={n:np.array([v[0]*.1,v[1]*.1-c.fl,v[2]*.1]) for n,v in c.H.items()}
    else: o=pickle.load(open(hairfrom+nm+'.pkl','rb')); prims+=[p for p in o['prims'] if p['mat']=='hair_t']; import shutil; shutil.copy(hairfrom+nm+'_h_d.webp',f'{out}/{nm}_h_d.webp'); assert abs(o['fl']-c.fl)<1e-6; H=o['H']
    c.headkeep=hd0; pickle.dump(dict(prims=prims,H=H,fl=c.fl),open(f'{out}/{nm}.pkl','wb')); log('head',[(p['mat'],len(p['T'])) for p in prims]); return c
