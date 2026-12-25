"""Paint over the photographed surfaces: flat strokes of colour, few values, and the dark gaps drawn as ink."""
import numpy as np,sys,os
from PIL import Image
from scipy import ndimage as ndi
from concurrent.futures import ProcessPoolExecutor
G='/root/work/game/public/world/'; O='/root/work/game/public/ink/world/'; os.makedirs(O,exist_ok=True)
LUM=np.array([.3,.59,.11])
def kuwahara(a,r,mode):
    """edge-keeping smoothing: each pixel takes the calmest of the eight quarters round it"""
    n=2*r+1; y,x=np.mgrid[-r:r+1,-r:r+1]; an=np.arctan2(y,x); best=None; l=a@LUM
    for k in range(8):
        th=k*np.pi/4; d=np.abs((an-th+np.pi)%(2*np.pi)-np.pi); w=((d<np.pi/7)&(x*x+y*y<=r*r+.5))|((x==0)&(y==0)); w=w/w.sum()
        f=lambda q:ndi.convolve(q,w[::-1,::-1],mode=mode); m=f(l); v=f(l*l)-m*m; c=np.stack([f(a[...,i]) for i in range(3)],-1)
        if best is None: best=[v,c]
        else: s=v<best[0]; best[0]=np.where(s,v,best[0]); best[1]=np.where(s[...,None],c,best[1])
    return best[1]
def paint(src,dst,r=5,levels=5,sat=1.25,ink=.085,sig=9,mode='wrap',minpx=60,gain=1.0,big=None,inkw=.92,q=88,contrast=1.):
    im=Image.open(src).convert('RGB'); a=np.asarray(im).astype(np.float32)/255; k=im.size[0]/1024; r=max(2,int(round(r*k)))
    p=kuwahara(kuwahara(a,r,mode),max(2,r-1),mode); l=p@LUM; blur=ndi.gaussian_filter(l,sig*k,mode=mode)
    # few values, spread across this picture's own range
    lo,hi=np.percentile(l,[2,98]); t=np.clip((l-lo)/(hi-lo+1e-6),0,1)*levels; f=t-np.floor(t); qn=(np.floor(t)+np.clip((f-.42)/.16,0,1))/levels; l2=(lo+(hi-lo)*qn); m0=l.mean(); l2=m0+(l2-m0)*contrast; c=p*(np.clip(l2,.004,1)/np.maximum(l,.004))[...,None]
    g=(c@LUM)[...,None]; c=np.clip(g+(c-g)*sat,0,1)*gain
    ls=ndi.gaussian_filter(a@LUM,1.1*k,mode=mode); d=(blur-ls)>ink; lab,n=ndi.label(d,np.ones((3,3)))
    if n: sz=ndi.sum(d,lab,range(1,n+1)); d=np.isin(lab,1+np.where(sz>minpx*k*k)[0])
    d=np.clip(ndi.gaussian_filter(d.astype(np.float32),.8*k)*1.5,0,1)*inkw; c=c*(1-d[...,None])+np.array((.045,.030,.038))*d[...,None]
    if os.path.basename(dst)=='props_d.webp': n=c.shape[0]//4; z_=c[2*n:3*n,n:2*n]; z_[...]=(z_@LUM)[...,None]*np.array((1.02,.70,.47))*.72 # the stool: brown wood, not pink
    Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(dst,quality=q,method=5); return os.path.basename(dst),round(d.mean(),3)
T=dict(planks=dict(ink=.06,levels=4,r=9),plankd=dict(ink=.045,levels=4,r=9),floor=dict(ink=.06,levels=4),siding=dict(ink=.06,levels=4,r=8),beam=dict(ink=.05,levels=4),brick=dict(ink=.07,levels=4,sat=1.4),bark=dict(ink=.09,r=6),pine=dict(ink=.07,r=6),iron=dict(ink=.06,levels=3),ash=dict(ink=.07,levels=4),burlap=dict(ink=.12,r=9,levels=3),leaf=dict(r=7,ink=.13,levels=4),mud=dict(r=8,ink=.10,levels=3),soil=dict(r=8,ink=.09,levels=3),grass=dict(r=7,ink=.14,levels=4))
A=dict(props=dict(r=9,levels=3,ink=.20,minpx=90,sat=1.15,contrast=.8),tools=dict(r=9,levels=3,ink=.20,minpx=90,sat=1.1,contrast=.8),guns=dict(r=7,levels=3,ink=.16,minpx=60),works=dict(r=8,levels=3,ink=.18,minpx=80,contrast=.8))
def job(x): n,kw,at=x; return paint(f'{G}{n}_d.webp' if at else f'{G}t_{n}_d.webp',f'{O}{n}_d.webp' if at else f'{O}t_{n}_d.webp',mode='nearest' if at else 'wrap',**kw)
if __name__=='__main__':
    J=[(n,k,False) for n,k in T.items()]+[(n,k,True) for n,k in A.items()]
    if len(sys.argv)>1: J=[j for j in J if j[0] in sys.argv[1:]]
    with ProcessPoolExecutor(4) as ex: print(list(ex.map(job,J)))
