"""Quick look at a head without building the whole figure: python lab.py isaiah out.png  (front, three-quarter, side)"""
import sys,importlib; import ink2; from ink2 import *
def views(c,paint,path,size=(420,560),scale=.00056,lights=(.5,-.7,.35),extra=[],zoff=-.02):
    k=skinp.face_marks(c); w,h=size; ctr=np.array([0,(k['mf']+k['back'])/2,k['eye'][2]+zoff]); objs=[c.body]+[e for e in extra]; T=[(bvh(o),o) for o in objs]; ims=[]
    L=np.array(lights);L/=np.linalg.norm(L); snc=headnormals(c)
    for a in (0,38,90):
        a=math.radians(a); d=np.array([math.sin(a),-math.cos(a),0]); r=np.array([math.cos(a),math.sin(a),0]); P=np.full((h,w,3),np.nan);N=np.zeros((h,w,3));K_=np.full((h,w),-1)
        for i in range(h):
            for j in range(w):
                o=ctr+d+r*((j-w/2)*scale)+np.array([0,0,(h*.5-i)*scale]); best=9
                for q,(t,ob) in enumerate(T):
                    x=t.ray_cast(Vector(o),Vector(-d),2)
                    if x[0] is not None and x[3]<best: best=x[3]; P[i,j]=x[0]; N[i,j]=x[1]; K_[i,j]=q
        ok=K_>=0; im=np.ones((h,w,3))*np.array((.36,.30,.28)); sk=K_==0; Pn=np.nan_to_num(P); col=paint(c,Pn,N); im[sk]=col[sk]
        for q in range(1,len(T)): im[K_==q]=np.array(T[q][1].get('col',(.05,.035,.03)))
        Ns=N.copy(); Ns[sk]=snc(Pn[sk],N[sk]); lit=(Ns@L)>.08; im=np.where((ok&~lit)[...,None],im*np.array((.66,.58,.62)),im)
        Z=np.where(ok,(Pn-ctr)@d,-9); e=np.zeros((h,w),bool)
        for ax in (0,1):
            for s in (1,-1): e|=(np.roll(Z,s,ax)-Z<-.006)
        e=ndi.binary_dilation(e&ok,iterations=1); im[e]=K
        for ey in eyes_of(c):
            u=(Pn-ey['ce']); rr=ey['rr']; 
        ims.append(im)
    out=np.concatenate(ims,1); out=out**1.0; Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save(path); return out
if __name__=='__main__':
    m=importlib.import_module('c_'+sys.argv[1]+'_k'); c=m.head(); p=painter_skin(c,m.st); hair=m.hair(c) if len(sys.argv)<4 else []; views(c,p,sys.argv[2],extra=[q[0] for q in c.parts]); print('ok',time.time()-T0)
