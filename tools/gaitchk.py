import anims,ual,numpy as np,rig,mh
from port import figure
H=figure('/root/work/game/public/ink/isaiah.glb')[1]
A=rig.bind(H); off={}
for b in mh.BONES:
    p=rig.parent(b); 
    if p in H: off[b]=A[p].T@(H[b]-H[p])
for c in anims.base():
    if c['name'] not in('walk','jog','sprint','crouchwalk','walkf'): continue
    n=c['n']; L=[];R=[];hy=[]
    for i in range(n):
        G={}
        def g(b):
            if b in G: return G[b]
            m=rig.q2m(c['rot'][b][min(i,len(c['rot'][b])-1)]); p=rig.parent(b)
            if b=='hips': G[b]=(m,H['hips']+c['hip'][i]*H['hips'][1]); return G[b]
            Rp,Pp=g(p); G[b]=(Rp@m,Pp+Rp@off[b]); return G[b]
        L.append(g('toe.L')[1]);R.append(g('toe.R')[1]);hy.append(g('hips')[1])
    L=np.array(L);R=np.array(R);hy=np.array(hy); ph=lambda k:round(k/(n-1),3)
    print(c['name'],'dur',round(c['dur'],3),'n',n,'L fwd max',ph(L[:,2].argmax()),'R fwd max',ph(R[:,2].argmax()),'L low',ph(L[:,1].argmin()),'stride z L',round(np.ptp(L[:,2]),2),'hip y range',round(np.ptp(hy[:,1]),3),'mean z hip',hy[:,2].mean().round(2))
    # ground speed while the foot is planted
    v=np.diff(L[:,2])/(c['dur']/(n-1)); lo=L[:-1,1]<L[:,1].min()+.03; print('   planted speed',np.round(-np.median(v[lo]),2), 'planted frames',lo.sum(),'/',n)
    mid=[i for i in range(n-1) if (L[i,2]-hy[i,2])>=0>(L[i+1,2]-hy[i+1,2])]; mr=[i for i in range(n-1) if (R[i,2]-hy[i,2])>=0>(R[i+1,2]-hy[i+1,2])]; print('   L under hip',[ph(k) for k in mid],[round(L[k,1],3) for k in mid],'R',[ph(k) for k in mr],'toe heights L',np.round(L[::4,1],2), 'vel',np.round(-v[::3],1))
