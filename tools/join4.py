"""new head on the old shoulders: python join4.py name ... -> public/ink"""
import sys,pickle,shutil,os,numpy as np,port,subprocess
from port import *
OUT=os.environ.get('JOUT','/root/work/game/public/ink'); HD='/root/work/head3/'; BD='/root/work/fig4/'
WRAPS=dict(sarah=.010,dinah=.010,esther=.010,ida=.011,hester=.008,ruby=.011,phillis=.008,candace=.010,viney=.010,dovie=.010,sister=.008)
def join(n,body=None):
    a=pickle.load(open(HD+n+'.pkl','rb')); b=pickle.load(open(BD+(body or n)+'.pkl','rb')); dy=a['fl']-b['fl']; prims=[p for p in b['prims'] if len(p['T'])]
    # what the old head left inside itself (tongue, teeth, the lining of the nose) stays behind
    for i,p in enumerate(prims):
        if p['mat']=='skin_b': w=p['W'][:,BI['head']][p['T']].min(1); cy=p['P'][p['T']].mean(1); lo=min(q['P'][:,1].min() for q in a['prims'] if q['mat']=='eye')+dy-.022; T=p['T'][~((w>.5)&(cy[:,1]>lo)&(np.abs(cy[:,0])<.066))]; u,inv=np.unique(T,return_inverse=True); prims[i]=dict(p,P=p['P'][u],N=p['N'][u],uv=p['uv'][u],W=p['W'][u],T=inv.reshape(-1,3))
    for p in a['prims']: p=dict(p); p['P']=p['P']+np.array([0,dy,0]); p['uv']=np.c_[p['uv'][:,0],1-p['uv'][:,1]]; prims.append(p)
    if n in WRAPS:      # a headwrap sits a little higher now, so the brows can be seen
        ey=np.mean([p['P'][:,1].mean() for p in prims if p['mat']=='eye']); hz=b['H']['head'][2]; o=[p for p in prims if p['mat']=='outfit'][0]; P=o['P']=o['P'].copy(); w=o['W'][:,BI['head']]; sm=lambda a,b_,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b_-a),0,1)); y=P[:,1]-ey; P[:,1]+=WRAPS[n]*(w>.5)*sm(.085,.030,y)*sm(-.03,.05,P[:,2]-hz); P[:,2]+=.002*(w>.5)*sm(.085,.030,y)*sm(-.03,.05,P[:,2]-hz)
    H={k:v for k,v in b['H'].items()}
    for s,d in (('_s_d','_s_d'),('_x_d','_x_d'),('_eye','_eye')): shutil.copy(HD+n+s+'.webp',f'{OUT}/{n}{d}.webp')
    mats=dict(outfit=(f'{n}_o_d.webp',True,.85),skin_b=(f'{n}_b_d.webp',False,.85),skin=(f'{n}_s_d.webp',False,.85,f'{n}_x_d.webp'),eye=(f'{n}_eye.webp',False,.18)); shutil.copy(BD+n+'_o_d.webp',f'{OUT}/{n}_o_d.webp'); shutil.copy(BD+n+'_b_d.webp',f'{OUT}/{n}_b_d.webp')
    if any(p['mat']=='hair_t' for p in prims): mats['hair_t']=(f'{n}_h_d.webp',False,.85); shutil.copy(HD+n+'_h_d.webp',f'{OUT}/{n}_h_d.webp')
    port.DRAWN.add(f'{n}_eye.webp'); H={b_:H[b_] for b_ in mh.BONES}; write(f'{OUT}/{n}.glb',n,prims,H,mats,0.); return {m:sum(len(p['T']) for p in prims if p['mat']==m) for m in mats}
BASE=lambda n:n.split('_')[0] if not n.startswith('hollow') else n[:8]
def headonly(n):
    """another face for a body that is already there"""
    a=pickle.load(open(HD+n+'.pkl','rb')); b=pickle.load(open(BD+BASE(n)+'.pkl','rb')); dy=a['fl']-b['fl']; prims=[]
    for p in a['prims']: p=dict(p); p['P']=p['P']+np.array([0,dy,0]); p['uv']=np.c_[p['uv'][:,0],1-p['uv'][:,1]]; prims.append(p)
    H=b['H']; H={b_:H[b_] for b_ in mh.BONES}; mats=dict(skin=(f'{n}_s_d.webp',False,.85,f'{n}_x_d.webp'),eye=(f'{n}_eye.webp',False,.18)); S_=['_s_d','_x_d','_eye']
    if any(p['mat']=='hair_t' for p in prims): mats['hair_t']=(f'{n}_h_d.webp',False,.85); S_.append('_h_d')
    for s in S_: shutil.copy(HD+n+s+'.webp',f'{OUT}/{n}{s}.webp')
    port.DRAWN.add(f'{n}_eye.webp'); write(f'{OUT}/{n}.glb',n,prims,H,mats,0.); return {m:sum(len(p['T']) for p in prims if p['mat']==m) for m in mats}
if __name__=='__main__':
    if sys.argv[1]=='--heads':
        for n in sys.argv[2:]: print(n,headonly(n),os.path.getsize(f'{OUT}/{n}.glb')//1024,'KB')
        sys.exit()
    for n in sys.argv[1:]: print(n,join(n),os.path.getsize(f'{OUT}/{n}.glb')//1024,'KB')
