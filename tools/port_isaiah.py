import port,ink,numpy as np,sys
from port import *
from PIL import Image
OUT='/root/work/game/public/ink'; S=float(sys.argv[1]) if len(sys.argv)>1 else 1.07
t,Ht,dt,bt=figure('/root/work/other/assets/toon/isaiah.gltf.json'); o,Ho,_,_=figure('/root/work/old_isaiah/isaiah.glb')
hd,nk,s3=BI['head'],BI['neck'],BI['spine.003']; prims=[]
char=next(p for p in t if p['mat']=='char')
# ---- his clothes and arms: everything but the head
up=char['W'][:,hd]+char['W'][:,nk]; uv=char['uv']; u=uv[char['T']].mean(1); blue=(u[:,0]>.915)&(u[:,1]>.745)&(u[:,1]<.835)
headish=(up[char['T']].min(1)>.5)&~blue; print('head tris dropped',headish.sum(),'of',len(headish))
skin=(u[:,0]<.5)&~headish
apr=(u[:,0]>.5)&(u[:,0]<.75)&(u[:,1]>.75)&~headish
def thick(p,h=.007):
    """a single sheet becomes leather with two faces and an edge, so the brush line can run round it"""
    key={}; w=np.array([key.setdefault(tuple(np.round(x,4)),len(key)) for x in p['P']]); T=p['T']; n=len(p['P']); E={}
    for t in T:
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])): E.setdefault(tuple(sorted((w[a],w[b]))),[]).append((a,b))
    rim=[e[0] for e in E.values() if len(e)==1]; P=[p['P'],p['P']-p['N']*h]; N=[p['N'],-p['N']]; UV=[p['uv'],p['uv']]; W=[p['W'],p['W']]; TT=[T,T[:,::-1]+n]; o=2*n; q=[];qn=[];qi=[]
    for a,b in rim:
        d=p['P'][b]-p['P'][a]; nn=np.cross(d,p['N'][a]); nn/=np.linalg.norm(nn)+1e-9; qi+=[a,b,b,a]; q+=[p['P'][a],p['P'][b],P[1][b],P[1][a]]; qn+=[nn]*4
    k=np.arange(len(rim))*4+o; TT+=[np.stack([k+1,k,k+3],1),np.stack([k+1,k+3,k+2],1)]
    return dict(p,P=np.concatenate(P+[np.array(q)]),N=np.concatenate(N+[np.array(qn)]),uv=np.concatenate(UV+[p['uv'][qi]]),W=np.concatenate(W+[p['W'][qi]]),T=np.concatenate(TT))
ap=sub(char,apr); 
# the sheet's own faces must look outward
fn=np.cross(ap['P'][ap['T'][:,1]]-ap['P'][ap['T'][:,0]],ap['P'][ap['T'][:,2]]-ap['P'][ap['T'][:,0]]); print('apron faces agree with normals',((fn*ap['N'][ap['T'][:,0]]).sum(1)>0).mean(),'forward',(ap['N'][:,2]>0).mean())
ap['uv']=np.c_[(ap['P'][:,0]+.25)/.5,(1.40-ap['P'][:,1])/.82]; prims.append(dict(thick(ap),mat='apron'))
of=dict(sub(char,~headish&~skin&~apr),mat='outfit')
def brace_down(p,lo=1.075,hi=1.48):
    """his two back straps stop short of the belt: draw their lower ends down to it, along the shirt"""
    key={}; w=np.array([key.setdefault(tuple(np.round(x,4)),len(key)) for x in p['P']]); par=np.arange(len(key))
    def f(a):
        while par[a]!=a: a=par[a]
        return a
    for T in w[p['T']]:
        a,b,c=map(f,T); m=min(a,b,c); par[a]=par[b]=par[c]=m
    g=np.array([f(x) for x in w]); P=p['P']=p['P'].copy(); W=p['W']=p['W'].copy(); names=[i for i in set(g) if (g==i).sum()>60]
    box=lambda i:(P[g==i].min(0),P[g==i].max(0)); sh=max(names,key=lambda i:(box(i)[1]-box(i)[0])[0]); S0=P[(g==sh)&(P[:,2]<-.02)]; SW=W[(g==sh)&(P[:,2]<-.02)]
    def back(x,y): d=(S0[:,0]-x)**2+(S0[:,1]-y)**2; i=np.argsort(d)[:6]; k=1/(d[i]+1e-5); return (S0[i,2]*k).sum()/k.sum(),(SW[i]*k[:,None]).sum(0)/k.sum()
    for i in names:
        a,b=box(i)
        if not(1.15<a[1]<1.23 and b[1]>1.6 and a[2]<-.11): continue
        v=np.where((g==i)&(P[:,1]<hi))[0]; lowx=P[v[P[v,1]<a[1]+.04],0].mean(); upx=P[v[abs(P[v,1]-1.42)<.03],0].mean(); sl=(lowx-upx)/(1.42-a[1]-.02); print('strap',a.round(3),b.round(3),'slope',sl.round(2))
        for q in v:
            y=P[q,1]; y2=hi-(hi-y)*(hi-lo)/(hi-a[1]); x2=P[q,0]+sl*(y-y2); z0,_=back(P[q,0],y); z1,w1=back(x2,y2); P[q]=(x2,y2,P[q,2]+z1-z0); W[q]=w1/w1.sum()
    return p
prims.append(brace_down(of)); prims.append(dict(sub(char,skin),mat='skin_b'))
# ---- the head we drew, warped onto his neck
H2=dict(Ht); off=np.zeros(3)
def warp(p):
    q=dict(p); W=p['W']; P=np.zeros_like(p['P']); tot=np.zeros(len(P))
    for i,b in enumerate(mh.BONES):
        w=W[:,i]
        if not w.any(): continue
        b2='neck' if b not in('head','neck') else b; P+=w[:,None]*(Ht[b2]+S*(p['P']-Ho[b2])); tot+=w
    q['P']=P/tot[:,None]; q['morphs']=[(n,x*S) for n,x in p['morphs']]; return q
for p in o:
    w=p['W'][:,hd]+p['W'][:,nk]; keep=w[p['T']].min(1)>.5
    if p['mat']=='outfit': keep=p['W'][:,hd][p['T']].min(1)>.9
    if not keep.any(): continue
    q=warp(sub(p,keep)); q['mat']={'outfit':'hair_t','skin':'skin','eye':'eye'}[p['mat']]; print(q['mat'],keep.sum(),q['P'].min(0).round(3),q['P'].max(0).round(3)); prims.append(q)
# ---- paint
im=image(dt,bt,0).convert('RGB'); a=np.asarray(im).astype(np.float32)/255; n=a.shape[0]
sk=a[:,:n//2]; ref=np.array([136,89,65],np.float32)/255; import os
own=np.asarray(Image.open('/root/work/old_isaiah/isaiah_s_d.webp').convert('RGB')).astype(np.float32)/255
ow=own.copy(); K=own.shape[0]/900; sk0=np.median(own.reshape(-1,3),0)
from PIL import ImageDraw as _D, ImageFilter as _F
def side(flip):
    f=(lambda y:900-y) if flip else (lambda y:y); q=lambda L:[(x*K,(f(y)+(9 if flip else 0))*K) for x,y in L]; n=own.shape[0]
    a,b=sorted((f(280)+(9 if flip else 0),f(324)+(9 if flip else 0))); r=ow[int(a*K):int(b*K),int(196*K):int(318*K)]; dk=r.sum(-1)<.62; r[dk]=sk0
    for m,L in((.80,[(196,276),(230,279),(262,277),(300,280),(330,286),(352,300),(350,322),(330,318),(296,318),(262,320),(230,322),(196,320)]),
               (.62,[(206,282),(236,285),(268,283),(300,285),(334,292),(350,312),(326,314),(296,313),(262,314),(232,315),(206,312)]),
               (.42,[(246,290),(272,288),(300,289),(334,294),(350,310),(322,311),(296,309),(270,308),(246,303)]),
               (.24,[(282,292),(300,291),(336,296),(350,309),(322,309),(300,307),(282,303)])):
        M=Image.new('L',(n,n),0); _D.Draw(M).polygon(q(L),fill=255); M=np.asarray(M)>0; M&=ow.sum(-1)>sk0.sum()*m; ow[M]=sk0*np.array([m,m*.96,m*.92])
side(False); side(True)
Image.fromarray((np.clip(ow,0,1)*255).astype(np.uint8)).save(OUT+'/isaiah_s_d.webp',quality=90,method=6)
tone=np.array(eval(os.environ.get('TONE','(.510,.335,.222)')),np.float32); print('their skin',np.median(sk.reshape(-1,3),0)*255,'ours',tone*255, np.median(own.reshape(-1,3),0)*255)
a[:,:n//2]=np.clip(sk*(tone/np.median(sk.reshape(-1,3),0)),0,1)
Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(OUT+'/isaiah_o_d.webp',quality=88,method=6)
Image.open('/root/work/old_isaiah/isaiah_o_d.webp').convert('RGB').resize((1024,1024),Image.LANCZOS).save(OUT+'/isaiah_h_d.webp',quality=86,method=6)
from PIL import ImageDraw,ImageFilter
R=np.random.default_rng(4); X,Y=1000,1640; A=Image.new('RGB',(X,Y),(118,76,50)); D=ImageDraw.Draw(A); px=lambda x,y:((x+.25)/.5*X,(1.40-y)/.82*Y)
def blot(cx,cy,r,c):
    a=np.linspace(0,6.283,18,endpoint=False); k=r*(1+.45*R.normal(size=18)*.5); D.polygon([(cx+np.cos(t)*q*1.5,cy+np.sin(t)*q) for t,q in zip(a,k)],fill=c)
def fold(x0,y0,x1,y1,w,c,bend=0):
    n=22; L=[];Rr=[]
    for i in range(n+1):
        t=i/n; x=x0+(x1-x0)*t+bend*np.sin(t*3.14); y=y0+(y1-y0)*t; q=w*np.sin(3.14*t**.75)**.8; a=px(x-q/2,y); b=px(x+q/2,y); L.append(a);Rr.append(b)
    D.polygon(L+Rr[::-1],fill=c)
S1=(88,54,40); S2=(66,40,34); INKC=(34,20,20)
for i in range(16): blot(R.uniform(0,X),R.uniform(0,Y),R.uniform(14,44),(107,68,45))
for i in range(9): blot(R.uniform(0,X),px(0,R.uniform(.60,.70))[1],R.uniform(24,60),(92,58,42))
for x0,x1,y0,y1,w,b in((-.055,-.105,1.10,.74,.017,-.012),(-.02,-.045,1.09,.86,.011,0),(.03,.055,1.10,.80,.014,.006),(.075,.135,1.10,.70,.019,.012),(-.11,-.175,1.08,.68,.017,-.01),(.125,.185,1.07,.78,.012,.006),(-.075,-.09,.80,.61,.014,0),(.02,.03,.76,.60,.015,0),(.10,.115,.72,.60,.012,0)): fold(x0,y0,x1,y1,w,S1,b); fold(x0+.002,y0-.02,x0+(x1-x0)*.7,y0+(y1-y0)*.62,w*.34,S2,b*.7)
for x0,x1,y0,y1,w in((-.06,-.03,1.33,1.19,.012),(.07,.035,1.31,1.17,.013),(-.1,-.075,1.24,1.16,.012)): fold(x0,y0,x1,y1,w,S1)
a=px(-.25,1.150);b=px(.25,1.122); D.rectangle([a,b],fill=(92,52,33)); D.line([a,(b[0],a[1])],fill=INKC,width=7); D.line([(a[0],b[1]),b],fill=INKC,width=9)
a=px(-.075,1.355);b=px(.075,1.352)
for x in np.arange(-.074,.075,.012): D.line([px(x,1.352),px(x+.007,1.352)],fill=(168,122,82),width=5)
# a pocket on the bib, stitched
p0,p1=px(-.05,1.285),px(.045,1.20); D.rectangle([p0,p1],outline=INKC,width=6); D.line([(p0[0],p0[1]+26),(p1[0],p0[1]+26)],fill=S2,width=5)
A.resize((640,1050),Image.LANCZOS).save(OUT+'/isaiah_a_d.webp',quality=86,method=6)
fl=min(p['P'][:,1].min() for p in prims); H={b:Ht[b].copy() for b in mh.BONES}; H['hips']=np.array([0,(H['thigh.L'][1]+.035),H['thigh.L'][2]]); print('floor',fl)
write(OUT+'/isaiah.glb','isaiah',prims,H,dict(outfit=('isaiah_o_d.webp',True,.85),apron=('isaiah_a_d.webp',False,.85),skin_b=('isaiah_o_d.webp',True,.85),hair_t=('isaiah_h_d.webp',True,.85),skin=('isaiah_s_d.webp',False,.85),eye=('isaiah_eye.webp',False,.18)),fl)
