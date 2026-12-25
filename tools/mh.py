"""MakeHuman base mesh (CC0) loader: shape targets, joints, merged skin weights."""
import json, os, re, numpy as np
MH='/root/work/dl/mh/makehuman/data'
_base=None
class Base: pass
def load_base():
    global _base
    if _base: return _base
    b=Base(); V=[];T=[];F=[];FT=[];G=[];g=''
    for l in open(MH+'/3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            p=[q.split('/') for q in l.split()[1:]]
            F.append([int(q[0])-1 for q in p]); FT.append([int(q[1])-1 for q in p]); G.append(g)
    b.V=np.array(V);b.T=np.array(T);b.F=F;b.FT=FT;b.G=np.array(G); _base=b
    sk=json.load(open(MH+'/rigs/default.mhskel')); b.skel=sk
    b.W=json.load(open(MH+'/rigs/default_weights.mhw'))['weights']
    return b
def target(V,name,w):
    if abs(w)<1e-4: return
    p=MH+'/targets/'+name+'.target'
    for l in open(p):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
def target_delta(name,n=19158):
    D=np.zeros((n,3)); target(D,name,1.0); return D
def shape(race='african',gender='male',age=0.1,muscle=0.5,weight=0.5,height=0.0,extra={},prop=0.5):
    """age 0=young(25) 1=old ; muscle/weight 0..1 (0.5 average); height -1..1"""
    b=load_base(); V=b.V.copy()
    races=race if isinstance(race,dict) else {race:1.0}
    ages={'young':1+age,'child':-age} if age<0 else {'young':1-age,'old':age}
    m={'minmuscle':max(0,1-2*muscle),'averagemuscle':1-abs(2*muscle-1),'maxmuscle':max(0,2*muscle-1)}
    w={'minweight':max(0,1-2*weight),'averageweight':1-abs(2*weight-1),'maxweight':max(0,2*weight-1)}
    for a,av in ages.items():
        for r,rv in races.items(): target(V,f'macrodetails/{r}-{gender}-{a}',av*rv)
        for mk,mv in m.items():
            for wk,wv in w.items():
                target(V,f'macrodetails/universal-{gender}-{a}-{mk}-{wk}',av*mv*wv)
                if height: target(V,f"macrodetails/height/{gender}-{a}-{mk}-{wk}-{'max' if height>0 else 'min'}height",av*mv*wv*abs(height))
                if prop!=0.5:
                    target(V,f"macrodetails/proportions/{gender}-{a}-{mk}-{wk}-{'ideal' if prop>.5 else 'uncommon'}proportions",av*mv*wv*abs(prop-.5)*2)
    for k,v in extra.items(): target(V,k,v)
    return V
def joints(V):
    b=load_base(); return {k:V[i].mean(0) for k,i in b.skel['joints'].items()}
BONES=['hips','spine.001','spine.002','spine.003','neck','head']
for s in 'LR':
    BONES+=[f'shoulder.{s}',f'upper_arm.{s}',f'forearm.{s}',f'hand.{s}']
    for f in ['thumb','f_index','f_middle','f_ring','f_pinky']: BONES+=[f'{f}.0{i}.{s}' for i in (1,2,3)]
    BONES+=[f'thigh.{s}',f'shin.{s}',f'foot.{s}',f'toe.{s}']
MAP={}
def _m(dst,*src):
    for s in src: MAP[s]=dst
_m('hips','root','pelvis.L','pelvis.R');_m('spine.001','spine05');_m('spine.002','spine04','spine03');_m('spine.003','spine02','spine01','breast.L','breast.R')
_m('neck','neck01','neck02'); _m('head','neck03','head')
for s in 'LR':
    _m(f'shoulder.{s}',f'clavicle.{s}',f'shoulder01.{s}');_m(f'upper_arm.{s}',f'upperarm01.{s}',f'upperarm02.{s}')
    _m(f'forearm.{s}',f'lowerarm01.{s}',f'lowerarm02.{s}');_m(f'hand.{s}',f'wrist.{s}',*[f'metacarpal{i}.{s}' for i in range(1,5)])
    for i,f in enumerate(['thumb','f_index','f_middle','f_ring','f_pinky']):
        for k in (1,2,3): _m(f'{f}.0{k}.{s}',f'finger{i+1}-{k}.{s}')
    _m(f'thigh.{s}',f'upperleg01.{s}',f'upperleg02.{s}');_m(f'shin.{s}',f'lowerleg01.{s}',f'lowerleg02.{s}');_m(f'foot.{s}',f'foot.{s}')
    for i in range(1,6):
        for k in (1,2,3): _m(f'toe.{s}',f'toe{i}-{k}.{s}')
_W=None
def weights():
    """(19158, nb) dense merged weights"""
    global _W
    if _W is not None: return _W
    b=load_base(); W=np.zeros((len(b.V),len(BONES)))
    for k,l in b.W.items():
        d=MAP.get(k,'head'); j=BONES.index(d)
        for i,w in l: W[int(i),j]+=w
    s=W.sum(1); W[s>0]/=s[s>0][:,None]; _W=W; return W
def bone_heads(V):
    J=joints(V); b=load_base(); B=b.skel['bones']
    h=lambda n:J[B[n]['head']]; t=lambda n:J[B[n]['tail']]
    H={'hips':(h('upperleg01.L')+h('upperleg01.R'))/2*np.array([1,0,1])+np.array([0,(h('upperleg01.L')[1])+.35,0]),
       'spine.001':h('spine05'),'spine.002':h('spine04'),'spine.003':h('spine02'),'neck':h('neck01'),'head':h('head'),'_headtip':t('head')}
    for s in 'LR':
        H[f'shoulder.{s}']=h(f'clavicle.{s}');H[f'upper_arm.{s}']=h(f'upperarm01.{s}');H[f'forearm.{s}']=h(f'lowerarm01.{s}');H[f'hand.{s}']=h(f'wrist.{s}')
        for i,f in enumerate(['thumb','f_index','f_middle','f_ring','f_pinky']):
            for k in (1,2,3): H[f'{f}.0{k}.{s}']=h(f'finger{i+1}-{k}.{s}')
            H[f'_{f}tip.{s}']=t(f'finger{i+1}-3.{s}')
        H[f'thigh.{s}']=h(f'upperleg01.{s}');H[f'shin.{s}']=h(f'lowerleg01.{s}');H[f'foot.{s}']=h(f'foot.{s}');H[f'toe.{s}']=h(f'toe2-1.{s}');H[f'_toetip.{s}']=t(f'toe2-3.{s}')
    return H
