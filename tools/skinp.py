"""Skin, eyes, teeth, short hair and beard for a character."""
from chars import *
D_=pt.PH and '/root/work/dl/tex/'
HEADBOX=(.62,.14,1.0,.83)   # u0,v0,u1,v1 (v up) in MakeHuman UV
def remap(uv,fc,hd):
    """piecewise atlas: head left half, rest right half. fc = True where head island"""
    o=np.empty_like(uv); h=fc
    o[h,0]=(uv[h,0]-.63)/.37*.52; o[h,1]=.02+(uv[h,1]-.145)/.685*.96
    r=~h; o[r,0]=.53+uv[r,0]*.46; o[r,1]=.02+uv[r,1]*.5
    o[hd,0]=.53+(uv[hd,0]-.35)/.44*.46; o[hd,1]=.56+uv[hd,1]/.215*.24
    return o
def make_skin(base='young_darkskinned_male_diffuse',tone=(1,1,1),beard=0.0,beardcol=(.02,.016,.014),veins=0,grey=0,hairline=True,scar=False,bald=False,sweat=.0,paintfn=None,hands=True,eye=(.10,.05,.025),glow=0,headonly=False):
    def fn(c,size,dec,morphs):
        body_v=c.P[:13380]; keep=[]
        for i in c.bf:
            f=b.F[i]
            if not all(c.cover[v] for v in f): keep.append(i)
        F=[];U=[];
        for i in keep:
            f=b.F[i];t=b.FT[i]
            for k in range(1,len(f)-1): F.append((f[0],f[k],f[k+1]));U.append((t[0],t[k],t[k+1]))
        F=np.array(F);U=np.array(U)
        # normals of the full body for seam-free shading
        me=c.body.data; Nn=bl.normals(c.body)
        uvv=b.T[U.ravel()]; cx=b.T[U].mean(1); AW=Wg(*[x+'.'+s_ for x in ('shoulder','upper_arm','forearm','hand') for s_ in 'LR']); headt=(cx[:,0]>.62)&(cx[:,1]>.14)&(cx[:,1]<.84)&(AW[F].mean(1)<.35); hf=np.repeat(headt,3)
        HWt=W[:,[k_ for k_,n_ in enumerate(mh.BONES) if n_[:4] in('hand','fore','thum') or n_[:2]=='f_']].sum(1); ub=b.T[U]; handt=(~headt)&(ub[:,:,1].max(1)<.225)&(ub[:,:,0].min(1)>.34)&(ub[:,:,0].max(1)<.80)&(HWt[F].mean(1)>.5); hh_=np.repeat(handt,3)
        # tongue/teeth islands have small uv areas inside; leave
        uv2=remap(uvv,hf,hh_); key=np.c_[F.ravel(),np.round(uv2*65536)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
        vi=F.ravel()[ui]; pos=body_v[vi]; nor=Nn[vi]; uv=uv2[ui]; tri=inv.reshape(-1,3); mhuv=uvv[ui]
        img,mask=pt.raster(uv,tri,np.c_[pos,nor,mhuv],size); Pm=img[...,:3];Nm=img[...,3:6];MU=img[...,6:8]
        from PIL import Image
        T=np.asarray(Image.open(D_+base+'.png').convert('RGB')).astype(np.float32)/255
        col=pt.samp(T,MU[...,0],MU[...,1]); col=col*np.array(tone)
        L=pt.lum(col)[...,0]
        # landmarks
        H=c.HB; mouth=c.P[mouthv(c)]; chin=c.P[:13380][(np.abs(c.P[:13380,0])<.01)&(c.P[:13380,1]<H['head'][1]-.06)&(c.P[:13380,2]>H['head'][2]-.06)]
        rough=np.full((size,size),.62,np.float32); hgt=np.zeros((size,size),np.float32)
        det=L-ndi_blur(L,4); hgt+=det*6
        P_=Pm
        if beard>0:
            bm=beard_mask(c,Pm); n=pt.fbm(Pm,900,2,3); bmn=np.clip(bm*1.15-(n*.8),0,1); g=np.array(beardcol)*(1-grey)+np.array((.35,.34,.33))*grey*pt.vnoise(Pm,1400,5)[...,None]
            a=(np.clip(bmn*1.6,0,1)*beard)[...,None]; col=col*(1-a)+g*a; rough=rough*(1-a[...,0])+.9*a[...,0]; hgt+=n*bm*1.5
        k=face_marks(c); S=(k['eye'][2]-k['chinz'])/.115; bx=(np.abs(Pm[...,0])-k['ex']*1.0)/(.027*S); arch=k['eye'][2]+(.0215-.0045*bx**2-.0025*bx)*S+c.cfg.get('browz',0)
        br=pt.smoothstep(1.12,.7,np.abs(bx))*np.exp(-(((Pm[...,2]-arch)/(.0030*S*(1.15-.35*bx)))**2))*(Pm[...,1]<k['mf']+.045); hn=pt.fbm(Pm*np.array((1,1,.35)),1500,2,5); br=np.clip(br*1.35-hn*.45,0,1)*c.cfg.get('brow',.8); col=col*(1-br[...,None])+np.array(beardcol)*br[...,None]; hgt+=br
        # weathering
        n=pt.fbm(Pm,14,4,9); col=col*(.86+.28*n)[...,None]
        dirt=pt.smoothstep(.52,.75,pt.fbm(Pm,9,4,21))*.45; handz=(Nm[...,2]*0); col=col*(1-dirt[...,None])+np.array((.035,.028,.022))*dirt[...,None]
        rough+=.12*(n-.5); rough-=sweat*pt.smoothstep(.4,.7,pt.fbm(Pm,30,2,33))*.3
        if veins>0:
            r=pt.ridged(Pm,16,3,40+c.cfg.get('seed',0)); vm=pt.smoothstep(.80,.93,r)*pt.smoothstep(.62-veins*.55,.75-veins*.35,pt.fbm(Pm,5,3,77)); col=col*(1-vm[...,None]*.85)+np.array((.018,.006,.010))*vm[...,None]*.85; hgt+=vm*.7; rough-=vm*.15
            pale=np.clip(veins,0,1)*.35; g=pt.lum(col); col=col*(1-pale)+g*np.array((.95,.97,.86))*pale
        if paintfn: col,rough,hgt=paintfn(c,Pm,Nm,MU,col,rough,hgt)
        O=np.stack([np.ones_like(rough),np.clip(rough,.40,1),np.zeros_like(rough)],-1)
        f=lambda a:pt.dilate(a,mask); nm=c.cfg['name']
        pt.save(f(col),f'{OUT}/{nm}_s_d.webp',88); pt.save(f(pt.height_to_normal(hgt,.55)*.5+.5),f'{OUT}/{nm}_s_n.webp',86); pt.save(f(O),f'{OUT}/{nm}_s_m.webp',75); log('skin paint')
        pr=dict(name='skin',pos=pos,nor=nor,uv=uv,tri=tri,W=W[vi],mat='skin',src=vi)
        out=[pr]
        if dec<1: out=[decimate(pr,dec)]
        elif morphs:
            race='african' if 'dark' in base else 'caucasian'; pr['morphs']=[]; e=f'expression/units/{race}/'
            for nmn,ts in dict(blink=[('eye-left-closure',1),('eye-right-closure',1)],mouth=[('mouth-open',.8)],strain=[('eyebrows-left-down',.9),('eyebrows-right-down',.9),('mouth-retraction',.5),('nose-compression',.6)],fear=[('eyebrows-left-inner-up',1),('eyebrows-right-inner-up',1),('eye-left-opened-up',.8),('eye-right-opened-up',.8)],warm=[('eyebrows-left-inner-up',1.25),('eyebrows-right-inner-up',1.25),('eyebrows-left-up',.7),('eyebrows-right-up',.7),('mouth-corner-puller',.6)]).items():
                D=sum(mh.target_delta(e+t)*w for t,w in ts); pr['morphs'].append((nmn,bl.toB(D*c.cfg.get('scale',1))[vi]))
        # eyes
        for g in ('helper-l-eye','helper-r-eye'):
            ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); Q=c.P[ev]; ce=(Q.min(0)+Q.max(0))/2; r=(Q.max(0)-Q.min(0)).max()/2*.985
            out.append(eyeball(ce,r))
        if morphs and dec>=1:
            for g in ('helper-upper-teeth','helper-lower-teeth','helper-tongue'):
                fi=np.where(b.G==g)[0]; Ft=np.array([t for i in fi for t in tris_of(b.F[i])]); vs,inv=np.unique(Ft,return_inverse=True); Q=c.P[vs]; tr_=inv.reshape(-1,3); N=vnorm(Q,tr_)
                w=np.zeros((len(vs),len(mh.BONES)));w[:,BI['head']]=1; uvt=np.tile([[.985,.985]] if 'tongue' not in g else [[.955,.985]],(len(vs),1)).astype(float)
                pr_=dict(name=g,pos=Q,nor=N,uv=uvt,tri=tr_,W=w,mat='eye',morphs=[(n_,bl.toB((mh.target_delta(f'expression/units/african/mouth-open')*.8 if n_=='mouth' else np.zeros((19158,3))))[vs]) for n_ in('blink','mouth','strain','fear','warm')]); out.append(pr_)
        return out
    return fn
def tris_of(f): return [(f[0],f[k],f[k+1]) for k in range(1,len(f)-1)]
def ndi_blur(a,s): return pt.ndi.gaussian_filter(a,s)
def vnorm(P,T):
    n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); N=np.zeros_like(P); [np.add.at(N,T[:,k],n) for k in range(3)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def eyeball(ce,r,nr=9,ns=16):
    V=[];U=[];F=[]
    for i in range(nr+1):
        th=i/nr*math.pi*.62
        for j in range(ns+1):
            a=2*math.pi*j/ns; bul=1+.045*math.exp(-(th/.42)**4); V.append([ce[0]+r*bul*math.sin(th)*math.cos(a),ce[1]-r*bul*math.cos(th),ce[2]+r*bul*math.sin(th)*math.sin(a)]); q=th/(math.pi*.62)*.45; U.append([.5+q*math.cos(a),.5+q*math.sin(a)])
    for i in range(nr):
        for j in range(ns): a=i*(ns+1)+j; F+=[(a,a+ns+1,a+ns+2),(a,a+ns+2,a+1)]
    V=np.array(V);F=np.array(F); N=V-ce; N/=np.linalg.norm(N,axis=1)[:,None]
    if (np.cross(V[F[20,1]]-V[F[20,0]],V[F[20,2]]-V[F[20,0]])@N[F[20,0]])<0: F=F[:,::-1]
    w=np.zeros((len(V),len(mh.BONES)));w[:,BI['head']]=1; return dict(name='eye',pos=V,nor=N,uv=np.array(U),tri=F,W=w,mat='eye',iseye=True)
def eye_texture(path,iris=(.10,.05,.025),scl=(.62,.57,.52),glow=None,size=256):
    y,x=np.mgrid[0:size,0:size]/size-.5; r=np.hypot(x,y); a=np.arctan2(y,x); P=np.stack([x,y,x*0],-1)*1.0; n=pt.fbm(P,20,3,1); st=pt.vnoise(np.stack([np.cos(a)*9,np.sin(a)*9,r*8],-1),1,4)
    c=np.ones((size,size,3))*np.array(scl)*(.85+.25*n)[...,None]; v=pt.smoothstep(.86,.95,pt.ridged(P,12,2,6))*pt.smoothstep(.14,.4,r)*.5; c=c*(1-v[...,None])+np.array((.45,.12,.08))*v[...,None]
    ri=.118; m=1-pt.smoothstep(ri-.012,ri+.006,r); ir=np.array(iris)*(.45+1.1*st)[...,None]*(1.25-.8*pt.smoothstep(.06,ri,r))[...,None]; c=c*(1-m[...,None])+ir*m[...,None]
    p=1-pt.smoothstep(.044,.051,r); c*=(1-p*.985)[...,None]; c*=(1-.35*pt.smoothstep(.25,.45,r))[...,None]
    c[:10,-10:]=(.55,.5,.4); c[:10,-18:-10]=(.25,.07,.06); pt.save(c,path,90)
def mouthv(c):  # approx vertex index at lips centre by search
    P=c.P[:13380]; m=(np.abs(P[:,0])<.004)&(P[:,2]<c.HB['head'][2]+.06); q=np.where(m)[0]; return q[np.argmin(P[q,1])]
def face_marks(c):
    ey=[]
    for g in ('helper-l-eye','helper-r-eye'):
        ev=np.unique(np.concatenate([b.F[i] for i in np.where(b.G==g)[0]])); ey.append(c.P[ev].mean(0))
    up=np.unique(np.concatenate([b.F[i] for i in np.where(b.G=='helper-upper-teeth')[0]])); te=c.P[up]; lt=np.unique(np.concatenate([b.F[i] for i in np.where(b.G=='helper-lower-teeth')[0]])); tl=c.P[lt]
    mz=(te[:,2].min()+tl[:,2].max())/2; mf=te[:,1].min(); Pb=c.P[:13380]; hd=W[:13380,BI['head']]>.6; chinz=Pb[hd&(np.abs(Pb[:,0])<.012)&(Pb[:,1]<mf+.03)][:,2].min(); w=Pb[hd][:,0].max()
    ear=Pb[hd&(np.abs(Pb[:,0])>w*.94)]; return dict(eye=(ey[0]+ey[1])/2,ex=abs(ey[0][0]),mz=mz,mf=mf,chinz=chinz,w=w,ear=ear.mean(0),top=Pb[:,2].max(),back=Pb[hd][:,1].max())
def beard_mask(c,P,full=1):
    k=face_marks(c); x=np.abs(P[...,0]);y=P[...,1];z=P[...,2]; mz=k['mz'];s=(k['eye'][2]-k['chinz'])/.115
    side=np.clip((y-k['mf'])/(k['ear'][1]-k['mf']),0,1)
    topline=mz+.016*s+ side*(k['ear'][2]-mz-.01*s)*.9 - .028*s*np.exp(-((side-.38)/.22)**2)
    low=k['chinz']-.028*s+side*.03*s
    m=pt.smoothstep(topline+.006,topline-.006,z)*pt.smoothstep(low-.01,low+.012,z)
    m*=pt.smoothstep(k['ear'][1]-.002,k['ear'][1]-.020,y)*(1-.55*side)
    lip=np.exp(-((x/(.030*s))**4))*np.exp(-(((z-(mz-.001))/(.0125*s))**4))*(y<k['mf']+.03); m*=1-np.clip(lip*1.6,0,1)
    soul=np.exp(-((x/(.006*s))**2))*np.exp(-(((z-(mz-.02*s))/(.006*s))**2)); return np.clip(m+0*soul,0,1)
def hair_shells(c,layers=6,length=.011,beard=.006,top=True,scalemask=None,tri_dec=.5):
    """fuzz shells over scalp + beard. returns prims with uv = noise coords and per-layer alpha threshold in color"""
    from PIL import Image
    T=np.asarray(Image.open(D_+'young_darkskinned_male_diffuse.png').convert('L')).astype(np.float32)[...,None]/255
    P=c.P[:13380]; vuv=np.zeros((13380,2)); 
    for i in c.bf:
        for v,t in zip(b.F[i],b.FT[i]): vuv[v]=b.T[t]
    hd=(W[:13380,BI['head']]+W[:13380,BI['neck']]>.7)&(vuv[:,0]>.62)&(vuv[:,1]>.14)
    dark=1-pt.smoothstep(.10,.17,pt.samp(pt.ndi.gaussian_filter(T,(6,6,0)),vuv[:,0],vuv[:,1])[...,0]); k=face_marks(c)
    dark*=(P[:,2]>k['ear'][2]-.045); hm=np.where(hd,dark,0) if top else np.zeros(13380); bm=beard_mask(c,P)*hd if beard>0 else hm*0
    # keep fuzz out of ears
    e=np.exp(-(((P-(k['ear']*np.array([0,1,1])))[:,1:]**2).sum(1)/.024**2))*(np.abs(P[:,0])>k['w']*.86); hm*=1-np.clip(e*1.5,0,1)
    m=np.maximum(hm,bm); F=np.array([t for i in c.bf for t in tris_of(b.F[i])]); F=F[(m[F]>.12).sum(1)>=2]; vs,inv=np.unique(F,return_inverse=True); tr_=inv.reshape(-1,3); Q=P[vs];N=bl.normals(c.body)[vs]
    out=dict(pos=[],nor=[],uv=[],tri=[],W=[],col=[]); base=0; ln=np.where(hm[vs]>=bm[vs],length*(.25+.75*hm[vs]),beard*(.2+.8*bm[vs]))
    uv=np.c_[np.arctan2(Q[:,0],-(Q[:,1]-k['ear'][1]))*.095*10, (Q[:,2]+ (Q[:,1])*.5)*10]
    # better: project along dominant axis to avoid stretch
    for l in range(layers):
        f=(l+1)/layers; out['pos'].append(Q+N*(ln*f)[:,None]+np.array([0,0,-1])*(ln*f*f*.15)[:,None]); out['nor'].append(N); out['uv'].append(uv); out['tri'].append(tr_+base); out['W'].append(W[vs]); base+=len(vs)
        out['col'].append(np.c_[np.full(len(vs),f),np.clip(m[vs]*1.2,0,1),np.full(len(vs),.5),np.ones(len(vs))])
    return [dict(name='hair',mat='hair',**{k_:np.concatenate(v) for k_,v in out.items()},src=np.tile(vs,layers))]
def decimate(pr,ratio):
    me=bl.mesh('dec',pr['pos'],pr['tri'],uv=pr['uv'][pr['tri'].ravel()]); bm=bmesh.new(); bm.from_mesh(me.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6); bm.to_mesh(me.data); bm.free(); d=me.modifiers.new('d','DECIMATE'); d.ratio=ratio; bl.apply(me); bl.smooth(me); lm=me.data
    sel(me); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    tri=np.array([p.vertices[:] for p in lm.polygons]); u=np.empty(len(lm.loops)*2,np.float32); lm.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,2); LP=bl.co(me)
    key=np.c_[tri.ravel(),np.round(u*8192)]; _,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); vi=tri.ravel()[ui]; t=cKDTree(pr['pos']); d_,i=t.query(LP[vi],k=3); w=1/(d_+1e-4); w/=w.sum(1)[:,None]
    N=np.einsum('ij,ijk->ik',w,pr['nor'][i]); N/=np.linalg.norm(N,axis=1)[:,None]
    return dict(pr,pos=LP[vi],nor=N,uv=u[ui],tri=inv.ravel().reshape(-1,3),W=np.einsum('ij,ijk->ik',w,pr['W'][i]),src=None)
