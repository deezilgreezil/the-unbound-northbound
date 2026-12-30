"""quick look at a head: the game's two tones, a drawn outline, four views"""
import pickle,sys,numpy as np,paint as pt
from PIL import Image
from scipy import ndimage as ndi
from concurrent.futures import ProcessPoolExecutor
D='/root/work/head3/'; nm=sys.argv[1]; Z=int(sys.argv[3]) if len(sys.argv)>3 else 620; mv=dict(a.split('=') for a in sys.argv[4:])
def view(a):
    yaw,pit=a; d=pickle.load(open(D+nm+'.pkl','rb')); T={'skin':'_s_d','eye':'_eye','hair_t':'_h_d'}; tx={k:np.zeros((8,8,3),np.float32) if not __import__('os').path.exists(D+nm+v+'.webp') else np.asarray(Image.open(D+nm+v+'.webp').convert('RGB')).astype(np.float32)/255 for k,v in T.items()}; cx=np.asarray(Image.open(D+nm+'_x_d.webp').convert('RGB')).astype(np.float32)/255
    ey=d['H']['head'][1]+.095; c,s=np.cos(yaw),np.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]); cp,sp=np.cos(pit),np.sin(pit); R=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@R; L=np.array((-.55,.55,.62)); L/=np.linalg.norm(L)
    zb=np.full((Z,Z),-9.,np.float32); im=np.ones((Z,Z,3),np.float32)*np.array((.55,.62,.70),np.float32); idb=np.zeros((Z,Z),np.int32); k=Z/float(mv.get('span',.36)); sx=float(mv.get('sx',0))
    for pi,p in enumerate(d['prims']):
        P=p['P'].copy()
        for n,x in p['morphs']: P+=x*float(mv.get(n,0))
        P=(P-np.array([0,ey,0]))@R.T; N=p['N']@R.T; q=np.c_[P[:,0]*k+Z/2-(.07*k*np.sin(yaw) if yaw else 0),Z/2-P[:,1]*k-Z*float(mv.get('up',.06))]; tex=tx[p['mat']]; back=p['mat']!='hair_t'
        for t in p['T']:
            A,B,C=q[t]; x0,y0=np.floor(np.minimum(np.minimum(A,B),C)).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(A,B),C)).astype(int); x0=max(x0,0);y0=max(y0,0);x1=min(x1,Z-1);y1=min(y1,Z-1)
            if x1<x0 or y1<y0: continue
            de=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
            if de>-1e-9: continue
            X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); w1=((X-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y-A[1]))/de; w2=((B[0]-A[0])*(Y-A[1])-(X-A[0])*(B[1]-A[1]))/de; w0=1-w1-w2; m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
            if not m.any(): continue
            w=np.stack([w0[m],w1[m],w2[m]],1); z=w@P[t][:,2]; yy,xx=Y[m],X[m]; g=z>zb[yy,xx]
            if not g.any(): continue
            w=w[g];yy=yy[g];xx=xx[g]; uv=w@p['uv'][t]; n=w@N[t]; n/=np.linalg.norm(n,axis=1)[:,None]+1e-9; h_,w_=tex.shape[:2]; col=tex[np.clip(((1-uv[:,1])*h_).astype(int),0,h_-1),np.clip((uv[:,0]*w_).astype(int),0,w_-1)]
            if p['mat']=='skin':
                e=cx[np.clip(((1-uv[:,1])*cx.shape[0]).astype(int),0,cx.shape[0]-1),np.clip((uv[:,0]*cx.shape[1]).astype(int),0,cx.shape[1]-1)]; a=np.clip(e[:,0]*float(mv.get('strain',0))+e[:,1]*float(mv.get('mouth',0))+e[:,2]*float(mv.get('fear',0)),0,1)[:,None]; col=col*(1-a)+np.array((.05,.026,.024))*a
            lit=np.ones(len(n),bool); col=np.where(lit[:,None],col*np.array((1.32,1.27,1.16)),col*np.array((.72,.66,.72))) if p['mat']!='eye' else col; im[yy,xx]=col; zb[yy,xx]=z[g]; idb[yy,xx]=1 if p['mat']=='hair_t' else 2
    ma=ndi.maximum_filter(zb,3)-zb; ed=(ma>.012)&(ndi.maximum_filter(zb,3)>-5); ed=ndi.binary_dilation(ed,iterations=1); im[ed]=(.05,.03,.03); return (np.clip(im,0,1)*255).astype(np.uint8)
if __name__=='__main__':
    V=[(0.,.04),(.62,.04),(1.571,.0),(3.6,.1)]
    if 'views' in mv: V=eval(mv.pop('views'))
    with ProcessPoolExecutor(4) as ex: o=np.hstack(list(ex.map(view,V)))
    Image.fromarray(o).save(sys.argv[2],quality=92)
