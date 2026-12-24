import numpy as np,rig,mh,ual,glb,sys
def qmul(a,b):
    ax,ay,az,aw=np.moveaxis(a,-1,0);bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
HIPH=0.917
def norm_clip(c):
    """drop the root node: hips in Y-up character space, offset from rest, in units of hip height"""
    r=c['rot']['root'][:1]; R=rig.q2m(r[0]); c['rot']['hips']=qmul(np.repeat(r,c['n'],0),c['rot']['hips']); rest=R@np.array(rig.R[rig.IDX['hips']]['t']); c['hip']=(c['pos']@R.T-rest)/HIPH; return c
UAL=dict(idle='Idle_Loop',walk='Walk_Loop',walkf='Walk_Formal_Loop',jog='Jog_Fwd_Loop',sprint='Sprint_Loop',crouch='Crouch_Idle_Loop',crouchwalk='Crouch_Fwd_Loop',roll='Roll',pistol='Pistol_Aim_Neutral',pistolup='Pistol_Aim_Up',pistoldown='Pistol_Aim_Down',pistolidle='Pistol_Idle_Loop',pistolfire='Pistol_Shoot',pistolreload='Pistol_Reload',sword='Sword_Attack',swordidle='Sword_Idle',punch='Punch_Cross',jab='Punch_Jab',hitchest='Hit_Chest',hithead='Hit_Head',death='Death01',interact='Interact',pickup='PickUp_Table',kneelfix='Fixing_Kneeling',push='Push_Loop',talk='Idle_Talking_Loop',torch='Idle_Torch_Loop',sitdown='Sitting_Enter',situp='Sitting_Exit',sit='Sitting_Idle_Loop',sittalk='Sitting_Talking_Loop',land='Jump_Land',jump='Jump_Start',cast='Spell_Simple_Idle_Loop')
def export(clips,path):
    g=glb.B(); j=g.j; j['extensionsUsed']=['KHR_mesh_quantization']; j['extensionsRequired']=[]
    j['nodes']=[dict(name='root',children=[1])]; bi={'root':0}
    for b in mh.BONES: bi[b]=len(j['nodes']); j['nodes'].append(dict(name=b.replace('.','_')))
    for b in mh.BONES:
        p=rig.parent(b); 
        if p in bi and p!='root': j['nodes'][bi[p]].setdefault('children',[]).append(bi[b])
    j['scenes']=[dict(nodes=[0])]; j['scene']=0; j['animations']=[]; times={}
    for c in clips:
        A=dict(name=c['name'],channels=[],samplers=[]); n=c['n']
        def T(m):
            k=(m,round(c['dur'],4))
            if k not in times: times[k]=g.acc(np.linspace(0,c['dur'],m).astype(np.float32),5126,'SCALAR',mm=True)
            return times[k]
        for b in mh.BONES:
            q=c['rot'][b]; q=q/np.linalg.norm(q,axis=1)[:,None]
            for i in range(1,len(q)):
                if q[i]@q[i-1]<0: q[i]=-q[i]
            if np.abs(q-q[0]).max()<2e-3: q=q[:1]
            A['samplers'].append(dict(input=T(len(q)),output=g.acc(np.round(q*32767).astype(np.int16),5122,'VEC4',True),interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=bi[b],path='rotation')))
        A['samplers'].append(dict(input=T(n),output=g.acc(c['hip'].astype(np.float32),5126,'VEC3'),interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=bi['hips'],path='translation')))
        j['animations'].append(A)
    g.write(path); print(path,len(clips),'clips',len(g.bin)//1024,'KB')
def base():
    out=[]
    for k,v in UAL.items(): c=norm_clip(ual.clip(v)); c['name']=k; out.append(c)
    return out
if __name__=='__main__':
    export(base(),'/root/work/out/chars/anims.glb')
