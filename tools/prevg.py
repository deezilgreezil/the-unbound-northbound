"""quick look at a finished figure's head, straight from its glb. prevg.py out.jpg size views names..."""
import sys,json,os,numpy as np,port
from port import *
from scipy import ndimage as ndi
from concurrent.futures import ProcessPoolExecutor
DIR=os.environ.get('GDIR','/root/work/game/public/ink/'); SPAN=float(os.environ.get('SP','.40')); UPP=float(os.environ.get('UPP','.02'))
def view(a):
    n,yaw,pit,Z=a; prims,H,d,b=figure(DIR+n+'.glb'); L=np.array((-.55,.55,.62)); L/=np.linalg.norm(L); c,s=np.cos(yaw),np.sin(yaw); R=np.array([[c,0,s],[0,1,0],[-s,0,c]]); cp,sp=np.cos(pit),np.sin(pit); R=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@R
    ey=np.mean([p['P'][:,1].mean() for p in prims if p['mat']=='eye']); 
    zb=np.full((Z,Z),-9.); im=np.ones((Z,Z,3))*np.array((.55,.62,.70)); k=Z/SPAN; txs={}
    for p in prims:
        mt=[m for m in d['materials'] if m['name']==p['mat']][0]; ti=mt['pbrMetallicRoughness']['baseColorTexture']['index']; T=d['textures'][ti]; src=T.get('source',T.get('extensions',{}).get('EXT_texture_webp',{}).get('source')); u=d['images'][src]['uri']
        if u not in txs: txs[u]=np.asarray(Image.open(DIR+u).convert('RGB')).astype(np.float32)/255
        tex=txs[u]; P=(p['P']-np.array([0,ey,0]))@R.T; N=p['N']@R.T; q=np.c_[P[:,0]*k+Z/2-(.05*k*np.sin(yaw)),Z/2-P[:,1]*k-Z*UPP]; own=1
        t=p['T']; A,B,C=q[t[:,0]],q[t[:,1]],q[t[:,2]]; x0=np.maximum(np.floor(np.minimum(np.minimum(A,B),C)).astype(int),0); x1=np.minimum(np.ceil(np.maximum(np.maximum(A,B),C)).astype(int),Z-1); de=(B[:,0]-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(B[:,1]-A[:,1]); ds=mt.get('doubleSided')
        for i in np.where((x1>=x0).all(1)&((de<-1e-9)|(bool(ds))&(np.abs(de)>1e-9)))[0]:
            a_,b_,c_=A[i],B[i],C[i]; X,Y=np.meshgrid(np.arange(x0[i,0],x1[i,0]+1),np.arange(x0[i,1],x1[i,1]+1)); w1=((X-a_[0])*(c_[1]-a_[1])-(c_[0]-a_[0])*(Y-a_[1]))/de[i]; w2=((b_[0]-a_[0])*(Y-a_[1])-(X-a_[0])*(b_[1]-a_[1]))/de[i]; w0=1-w1-w2; m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
            if not m.any(): continue
            w=np.stack([w0[m],w1[m],w2[m]],1); z=w@P[t[i]][:,2]; yy,xx=Y[m],X[m]; g=z>zb[yy,xx]
            if not g.any(): continue
            w=w[g];yy=yy[g];xx=xx[g]; uv=w@p['uv'][t[i]]; nn=w@N[t[i]]; nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9; h_,w_=tex.shape[:2]; col=tex[np.clip((uv[:,1]*h_).astype(int),0,h_-1),np.clip((uv[:,0]*w_).astype(int),0,w_-1)]; lit=(nn@L)>.17; col=np.where(lit[:,None],col*np.array((1.32,1.27,1.16)),col*np.array((.72,.66,.72))) if p['mat']!='eye' else col; im[yy,xx]=col; zb[yy,xx]=z[g]
    ma=ndi.maximum_filter(zb,3)-zb; ed=(ma>.012)&(ndi.maximum_filter(zb,3)>-5); im[ndi.binary_dilation(ed)]=(.05,.03,.03); return (np.clip(im,0,1)*255).astype(np.uint8)
if __name__=='__main__':
    out,Z,V,cols=sys.argv[1],int(sys.argv[2]),eval(sys.argv[3]),int(sys.argv[4]); ns=sys.argv[5:]
    with ProcessPoolExecutor(4) as ex: o=list(ex.map(view,[(n,*v,Z) for n in ns for v in V]))
    from PIL import ImageDraw; cells=[]
    for i,n in enumerate(ns):
        c=Image.fromarray(np.hstack(o[i*len(V):(i+1)*len(V)])); ImageDraw.Draw(c).text((6,4),n,fill=(0,0,0)); cells.append(np.asarray(c))
    while len(cells)%cols: cells.append(cells[0]*0)
    Image.fromarray(np.vstack([np.hstack(cells[i:i+cols]) for i in range(0,len(cells),cols)])).save(out,quality=88)
