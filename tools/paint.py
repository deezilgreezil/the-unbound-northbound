"""UV-space painting: rasterise position/normal maps, procedural noise, triplanar sampling of CC0 textures."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
PH='/root/work/ph/'
def _hash(ix,iy,iz,s):
    h=(ix*374761393+iy*668265263+iz*2147483647+s*1274126177)&0xffffffff
    h=((h^(h>>13))*1274126177)&0xffffffff; return ((h^(h>>16))&0xffff)/65535.0
def vnoise(P,scale=1,seed=0):
    p=P*scale; i=np.floor(p).astype(np.int64); f=p-i; f=f*f*(3-2*f); r=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1):
                w=(f[...,0] if dx else 1-f[...,0])*(f[...,1] if dy else 1-f[...,1])*(f[...,2] if dz else 1-f[...,2])
                r=r+w*_hash(i[...,0]+dx,i[...,1]+dy,i[...,2]+dz,seed)
    return r
def fbm(P,scale=1,oct=4,seed=0):
    a=.5;r=0;t=0
    for o in range(oct): r=r+a*vnoise(P,scale*2**o,seed+o); t+=a; a*=.5
    return r/t
def ridged(P,scale,oct=3,seed=0):
    a=.5;r=0;t=0
    for o in range(oct): r=r+a*(1-np.abs(2*vnoise(P,scale*2**o,seed+o)-1)); t+=a; a*=.5
    return r/t
def smoothstep(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def raster(uv,tri,attrs,size):
    """uv (n,2) v up; tri (m,3); attrs (n,k) -> img (size,size,k), mask"""
    img=np.zeros((size,size,attrs.shape[1]),np.float32); mask=np.zeros((size,size),bool)
    px=uv*size-.5; px=np.stack([px[:,0],size-1-px[:,1]],1)
    for t in tri:
        a,b,c=px[t]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)-1).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)+1).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,size-1);y1=min(y1,size-1)
        if x1<x0 or y1<y0: continue
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
        w1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; w2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; w0=1-w1-w2
        e=-.02; m=(w0>=e)&(w1>=e)&(w2>=e)
        if not m.any(): continue
        img[Y[m],X[m]]=w0[m][:,None]*attrs[t[0]]+w1[m][:,None]*attrs[t[1]]+w2[m][:,None]*attrs[t[2]]; mask[Y[m],X[m]]=True
    return img,mask
def dilate(img,mask):
    ix=ndi.distance_transform_edt(~mask,return_distances=False,return_indices=True); return img[tuple(ix)]
_tc={}
def tex(name,kind='diff',gray=False):
    k=(name,kind,gray)
    if k not in _tc:
        im=Image.open(f'{PH}{name}/{name}_{kind}_1k.jpg').convert('L' if gray else 'RGB'); a=np.asarray(im).astype(np.float32)/255
        if a.ndim==2: a=a[...,None]
        _tc[k]=a
    return _tc[k]
def samp(t,u,v):
    h,w=t.shape[:2]; x=(u%1)*w-.5; y=((1-v)%1)*h-.5; x0=np.floor(x).astype(int);y0=np.floor(y).astype(int); fx=(x-x0)[...,None];fy=(y-y0)[...,None]
    g=lambda a,b:t[b%h,a%w]
    return g(x0,y0)*(1-fx)*(1-fy)+g(x0+1,y0)*fx*(1-fy)+g(x0,y0+1)*(1-fx)*fy+g(x0+1,y0+1)*fx*fy
def triplanar(name,P,N,scale,kind='diff',gray=False):
    t=tex(name,kind,gray); w=np.abs(N)**6; w=w/(w.sum(-1,keepdims=True)+1e-9)
    return samp(t,P[...,0]*scale,P[...,1]*scale)*w[...,2:3]+samp(t,P[...,2]*scale,P[...,1]*scale)*w[...,0:1]+samp(t,P[...,0]*scale,P[...,2]*scale)*w[...,1:2]
def lum(a): return (a*np.array([.3,.59,.11])).sum(-1,keepdims=True)
def height_to_normal(h,strength):
    gx=ndi.sobel(h,1)/8; gy=ndi.sobel(h,0)/8; n=np.stack([-gx*strength,gy*strength,np.ones_like(h)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
def mixn(a,b):
    n=np.stack([a[...,0]+b[...,0],a[...,1]+b[...,1],a[...,2]*b[...,2]],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
def save(a,path,q=84):
    a=np.clip(a,0,1); Image.fromarray((a*255+.5).astype(np.uint8)).save(path,quality=q,method=5)
