"""plain outlines of the heads: no hair, the neck in grey, front / between / side. python outline.py out.jpg dir name..."""
import sys,pickle,numpy as np
from PIL import Image,ImageDraw
from concurrent.futures import ProcessPoolExecutor
Z=int(__import__('os').environ.get('OZ','190'))
def load(D,n):
    d=pickle.load(open(f'{D}/{n}.pkl','rb')); p=[p for p in d['prims'] if p['mat']=='skin'][0]; e=np.vstack([q['P'] for q in d['prims'] if q['mat']=='eye'][:2]); return d,p,e
def shape(p,e,yaw,pit=0.):
    ey=np.array([0,e[:,1].mean(),0]); wd=np.abs(p['P'][np.abs(p['P'][:,1]-ey[1]-.03)<.006][:,0]).max(); sc=.083/wd; P=p['P']-ey; T=p['T']; P=np.c_[P[:,0],P[:,1]*np.cos(pit)-P[:,2]*np.sin(pit)+.09*np.sin(pit),P[:,2]*np.cos(pit)+P[:,1]*np.sin(pit)]; c,s=np.cos(yaw),np.sin(yaw); q=np.c_[c*P[:,0]+s*P[:,2],P[:,1]]; k=Z*3/.27*sc; off=.062*np.sin(yaw)/sc; o=[]
    face=(p['uv'][T][:,:,0].max(1)<.899)&(p['P'][T][:,:,2].min(1)>e[:,2].min()-.062)
    for F in (T,T[face]):
        im=Image.new('L',(Z*3,Z*3),0); D=ImageDraw.Draw(im)
        for t in F: D.polygon([((q[i,0]-off)*k+Z*1.5,Z*1.18-q[i,1]*k) for i in t],fill=255)
        o.append(np.asarray(im.resize((Z,Z),Image.LANCZOS))/255.)
    return o
def one(a):
    D,n=a; d,p,e=load(D,n); o=[]
    for y,pi_ in ((0.,0.),(0.,.28),(.62,.16),(1.571,0.)): a_,b_=shape(p,e,y,pi_); g=.93-a_*.28; o.append(np.dstack([g-(g-c)*b_ for c in (.12,.12,.16)]))
    im=Image.fromarray((np.hstack(o)*255).astype(np.uint8)); ImageDraw.Draw(im).text((4,3),n,fill=(170,30,20)); return np.asarray(im)
def full(D,n):
    """how full the face is below the ears: .5 is a triangle, .79 an oval, 1 a box; and how wide the chin still is just above its base"""
    d,p,e=load(D,n); P=p['P']-np.array([0,e[:,1].mean(),0]); T=p['T']; m=(p['uv'][T][:,:,0].max(1)<.899)&(P[T][:,:,2].min(1)>e[:,2].min()-.056); im=Image.new('L',(800,900),0); D_=ImageDraw.Draw(im)
    for t in T[m]: D_.polygon([(400+P[i,0]*3000,200-P[i,1]*3000) for i in t],fill=1)
    w=np.asarray(im).sum(1)/3000.; b=np.where(w>.004)[0].max(); ch=(b-200)/3000.; a=int(200+ch*.46*3000); return w[a:b].sum()/3000./(w[a]*(b-a)/3000.),w[int(b-ch*.10*3000)]/w[a]
if __name__=='__main__':
    out,D,*N=sys.argv[1:]; C=int(__import__('os').environ.get('OC','2'))
    with ProcessPoolExecutor(4) as ex: I=list(ex.map(one,[(D,n) for n in N]))
    while len(I)%C: I.append(np.full_like(I[0],237))
    Image.fromarray(np.vstack([np.hstack(I[i:i+C]) for i in range(0,len(I),C)])).save(out,quality=92)
