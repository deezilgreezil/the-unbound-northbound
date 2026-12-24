import numpy as np,json,math,glb
d=json.load(open('/root/work/out/hound.json')); Z=np.load('/root/work/out/hound.npz'); BON,PAR=d['BON'],d['PAR']; yup=lambda v:np.array([v[0],v[2],-v[1]]); J={k:yup(v) for k,v in d['J'].items()}; bi={k:i for i,k in enumerate(BON)}
def ang(v): return math.atan2(v[1],v[2])            # angle in (z,y) plane; rotation about +X by -a raises angle... handled in rx
def eul(p,y=0,r=0):   # radians; quaternion for R = Ry*Rx*Rz  (p>0 nose down)
    cx,sx=math.cos(p/2),math.sin(p/2);cy,sy=math.cos(y/2),math.sin(y/2);cz,sz=math.cos(r/2),math.sin(r/2)
    qx=(sx,0,0,cx);qy=(0,sy,0,cy);qz=(0,0,sz,cz)
    m=lambda a,b:(a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]); return np.array(m(m(qy,qx),qz))
def ik(r,l1,l2,t,sgn):
    v=t-r; L=min(max(np.hypot(*v),abs(l1-l2)+1e-3),l1+l2-1e-3); a=math.atan2(v[1],v[0]); c=math.acos((l1*l1+L*L-l2*l2)/(2*l1*L)); a1=a+sgn*c; k=r+l1*np.array([math.cos(a1),math.sin(a1)]); e=r+v/np.hypot(*v)*L; a2=math.atan2(*(e-k)[::-1]); return a1,a2
zy=lambda v:np.array([v[2],v[1]])
def frame(p):
    """p: hy,hz (hips offset), pitch, spine(list3), neck, head, jaw, tail(p,y), yaw, roll, feet{L/R front/hind:(z,y,toe)}"""
    e={b:[0,0,0] for b in BON}; e['hips']=[p.get('pitch',0),p.get('yaw',0),p.get('roll',0)]; s=p.get('spine',(0,0,0)); e['spine1'][0],e['spine2'][0],e['chest'][0]=s; by=p.get('bend',0); e['spine1'][1]=e['spine2'][1]=e['chest'][1]=by/3
    e['neck']=[p.get('neck',0),p.get('nyaw',0),0]; e['head']=[p.get('head',0),p.get('hyaw',0),p.get('hroll',0)]; e['jaw'][0]=p.get('jaw',.12); t=p.get('tail',(0,0)); e['tail1']=[t[0],t[1],0]; e['tail2']=[t[0]*.6,t[1]*.8,0]
    # planar fk of trunk for leg roots
    acc=e['hips'][0]; pos=zy(J['hips'])+np.array([p.get('hz',0),p.get('hy',0)]); g={'hips':(pos,acc)}; rot=lambda v,a:np.array([v[0]*math.cos(a)+v[1]*math.sin(a),v[1]*math.cos(a)-v[0]*math.sin(a)])
    for b,pr in(('spine1','hips'),('spine2','spine1'),('chest','spine2')): pp,pa=g[pr]; g[b]=(pp+rot(zy(J[b]-J[pr]),pa),pa+e[b][0])
    for s_ in 'LR':
        z,y,toe=p['feet']['F'+s_]; cp,ca=g['chest']; sw=p.get('scap',{}).get(s_,0); e[f'scap.{s_}'][0]=sw; sp=cp+rot(zy(J[f'scap.{s_}']-J['chest']),ca); a_=sp+rot(zy(J[f'arm.{s_}']-J[f'scap.{s_}']),ca+sw); w=zy(J[f'paw.{s_}'])+np.array([z,y]); l1=np.linalg.norm(zy(J[f'fore.{s_}']-J[f'arm.{s_}'])); l2=np.linalg.norm(zy(J[f'paw.{s_}']-J[f'fore.{s_}']))
        a1,a2=ik(a_,l1,l2,w,-1); r1=math.atan2(*zy(J[f'fore.{s_}']-J[f'arm.{s_}'])[::-1]); r2=math.atan2(*zy(J[f'paw.{s_}']-J[f'fore.{s_}'])[::-1]); d1=-(a1-r1); d2=-(a2-r2); e[f'arm.{s_}'][0]=d1-(ca+sw); e[f'fore.{s_}'][0]=d2-d1; e[f'paw.{s_}'][0]=toe-d2
        z,y,toe=p['feet']['H'+s_]; hp,ha=g['hips']; tp=hp+rot(zy(J[f'thigh.{s_}']-J['hips']),ha); ft=zy(J[f'foot.{s_}'])+np.array([z,y]); hk=p.get('hock',0)+toe*.45; h=ft+rot(zy(J[f'hock.{s_}']-J[f'foot.{s_}']),hk); l1=np.linalg.norm(zy(J[f'shin.{s_}']-J[f'thigh.{s_}'])); l2=np.linalg.norm(zy(J[f'hock.{s_}']-J[f'shin.{s_}']))
        a1,a2=ik(tp,l1,l2,h,1); r1=math.atan2(*zy(J[f'shin.{s_}']-J[f'thigh.{s_}'])[::-1]); r2=math.atan2(*zy(J[f'hock.{s_}']-J[f'shin.{s_}'])[::-1]); d1=-(a1-r1); d2=-(a2-r2); e[f'thigh.{s_}'][0]=d1-ha; e[f'shin.{s_}'][0]=d2-d1; e[f'hock.{s_}'][0]=hk-d2; e[f'foot.{s_}'][0]=toe-hk
    w=lambda a:(a+math.pi)%(2*math.pi)-math.pi
    return np.array([eul(w(e[b][0]),e[b][1],e[b][2]) for b in BON]), np.array([p.get('hx',0),p.get('hy',0),p.get('hz',0)])
def foot(ph,stride,duty,lift,off=0,toe=.9):
    ph=ph%1
    if ph<duty: u=ph/duty; return (stride*(.5-u)+off,0,max(0,u-.72)/.28*.5)
    u=(ph-duty)/(1-duty); return (stride*(-.5+(u*u*(3-2*u)))+off,lift*math.sin(math.pi*u)**.8,toe*math.sin(math.pi*min(1,u*1.15))*(1-u)+.1*u)
def gait(T,st,duty,lift,ph,**k):
    def f(t):
        p=t/T; q={'feet':{n:foot(p+ph[n],st,duty,lift,k.get('off',0)) for n in ph}}; q.update(k['body'](p*2*math.pi)); 
        for s_ in 'LR': q.setdefault('scap',{})[s_]=-q['feet']['F'+s_][0]*.9
        return q
    return T,f
s,c=math.sin,math.cos; stand={k:(0,0,0) for k in('FL','FR','HL','HR')}
def key(ks,T):
    """interpolated scalar/tuple keyposes"""
    def ev(t):
        ts=[k[0] for k in ks]; i=max(0,min(len(ks)-2,sum(t>=x for x in ts)-1)); a,b=ks[i],ks[i+1]; u=min(1,max(0,(t-a[0])/(b[0]-a[0]))); u=u*u*(3-2*u); o={}
        L=lambda x,y:{k:L(x.get(k,0 if not isinstance(y[k],(tuple,dict)) else (stand[k] if k in stand else y[k])),y.get(k,0)) for k in set(x)|set(y)} if isinstance(x,dict) else tuple(L(m,n) for m,n in zip(x,y)) if isinstance(x,tuple) else x+(y-x)*u
        A={**{'feet':stand},**a[1]};B={**{'feet':stand},**b[1]}
        for k in set(A)|set(B):
            va,vb=A.get(k),B.get(k); z=(0,)*len(va or vb) if isinstance(va if va is not None else vb,tuple) else 0; o[k]=L(va if va is not None else z,vb if vb is not None else z)
        o['jaw']=o.get('jaw',.12); return o
    return T,ev
crouchf=dict(FL=(.05,0,0),FR=(.03,0,0),HL=(.04,0,0),HR=(-.05,0,0))
C={
 'idle':(2.4,lambda t:dict(feet=dict(FL=(.03,0,0),FR=(-.02,0,0),HL=(.02,0,0),HR=(-.05,0,0)),hy=-.035+.006*s(t*2.618*2),pitch=.03,spine=(.02,.02+.015*s(t*5.236),-.05),neck=.42+.05*s(t*2.618),head=-.18-.04*s(t*2.618+.6),jaw=.16+.05*s(t*15.7),nyaw=.12*s(t*2.618),tail=(.25,.12*s(t*2.618+1)))),
 'walk':gait(.92,.36,.62,.07,dict(FL=.0,HR=.25,FR=.5,HL=.75),body=lambda a:dict(hy=-.03+.008*c(2*a),pitch=.01*s(2*a),bend=.08*s(a),spine=(.02,.02,-.03),neck=.38+.04*c(2*a),head=-.15,jaw=.15,tail=(.2,.15*s(a)),roll=.03*s(a))),
 'sniff':gait(1.05,.32,.64,.06,dict(FL=.0,HR=.25,FR=.5,HL=.75),body=lambda a:dict(hy=-.05,pitch=.08,bend=.12*s(a),spine=(.05,.08,.08),neck=1.12+.05*s(2*a),head=-.12+.08*s(3*a),nyaw=.28*s(a),jaw=.05,tail=(-.1,.2*s(a)))),
 'run':gait(.44,.78,.30,.13,dict(FL=.0,FR=.12,HL=.52,HR=.62),off=.0,body=lambda a:dict(hy=-.03+.045*s(a+2.4),pitch=.10*s(a+.4),spine=(.17*s(a+2.0),.20*s(a+2.0),.16*s(a+2.0)),neck=.12-.20*s(a+1.2),head=-.10+.12*s(a+1.2),jaw=.32,hock=.0,tail=(-.45+.12*s(a),.06*s(a)))),
 'attack':key([(0,dict(hy=-.04,neck=.35,head=-.15,jaw=.2)),(.26,dict(hy=-.15,hz=-.10,pitch=-.10,spine=(-.05,0,.1),neck=.55,head=-.45,jaw=.35,feet=dict(FL=(.02,0,0),FR=(-.02,0,0),HL=(.12,0,0),HR=(.08,0,0)))),(.44,dict(hy=.20,hz=.24,pitch=-.42,spine=(-.12,-.12,-.1),neck=.25,head=.05,jaw=1.0,feet=dict(FL=(.46,.36,.9),FR=(.40,.30,.9),HL=(-.16,.0,.7),HR=(-.20,.0,.7)))),(.56,dict(hy=.10,hz=.36,pitch=-.12,spine=(.05,.05,.1),neck=.5,head=-.1,jaw=.0,nyaw=.2,feet=dict(FL=(.50,.12,.3),FR=(.44,.08,.3),HL=(.10,.12,.6),HR=(.06,.12,.6)))),(.72,dict(hy=-.10,hz=.32,pitch=.05,neck=.5,head=-.2,jaw=.1,nyaw=-.45,feet=dict(FL=(.38,0,0),FR=(.32,0,0),HL=(.32,0,0),HR=(.26,0,0)))),(1.0,dict(hy=-.04,neck=.35,head=-.15,jaw=.2))],1.0),
 'howl':key([(0,dict(hy=-.03,neck=.35,head=-.15,jaw=.15)),(.35,dict(hy=-.05,pitch=-.06,neck=-.10,head=-.35,jaw=.3)),(.55,dict(hy=-.05,pitch=-.09,neck=-.42,head=-.45,jaw=.62)),(1.25,dict(hy=-.04,pitch=-.09,neck=-.46,head=-.48,jaw=.66)),(1.6,dict(hy=-.03,neck=.35,head=-.15,jaw=.15))],1.6),
 'hit':key([(0,dict(neck=.35,head=-.15,jaw=.15)),(.10,dict(hy=-.10,hz=-.10,pitch=.06,bend=.55,neck=.1,head=.2,nyaw=.6,jaw=.7,roll=.15)),(.42,dict(neck=.35,head=-.15,jaw=.15))],.42),
 'death':key([(0,dict(neck=.35,head=-.15,jaw=.2)),(.22,dict(hy=-.10,roll=.35,neck=-.1,head=-.3,jaw=.8,bend=.3,feet=dict(FL=(.1,.08,0),FR=(0,.0,0),HL=(.1,.05,0),HR=(0,0,0)))),(.55,dict(hy=-.50,hx=.10,roll=1.35,neck=.25,head=0,jaw=.5,bend=.2,feet=dict(FL=(.18,.0,.3),FR=(.10,-.02,.3),HL=(.10,-.1,.3),HR=(.05,-.1,.3)))),(.75,dict(hy=-.535,hx=.12,roll=1.52,neck=.35,head=.1,jaw=.4,feet=dict(FL=(.14,.0,.5),FR=(.04,.0,.5),HL=(.04,-.05,.4),HR=(-.05,-.05,.4)))),(1.1,dict(hy=-.54,hx=.12,roll=1.55,neck=.38,head=.12,jaw=.42,feet=dict(FL=(.12,.0,.6),FR=(.02,.0,.6),HL=(.02,-.05,.5),HR=(-.06,-.05,.5))))],1.1)}
C['land']=(.4,lambda t:C['idle'][1](0)); del C['land']
g=glb.B(); j=g.j; j['materials']=[dict(name='outfit',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),normalTexture=dict(index=2),occlusionTexture=dict(index=1))]; j['images']=[dict(uri=f'hound_o_{k}.webp') for k in 'dmn']; j['textures']=[dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)]
P=np.stack([Z['pos'][:,0],Z['pos'][:,2],-Z['pos'][:,1]],1);N=np.stack([Z['nor'][:,0],Z['nor'][:,2],-Z['nor'][:,1]],1); U=Z['uv']; mn,mx=P.min(0),P.max(0); sc=float((mx-mn).max()/2); ce=(mn+mx)/2; q=np.zeros((len(P),4),np.int16); q[:,:3]=np.round((P-ce)/sc*32767); I,W=glb.top4(Z['W'])
at=dict(POSITION=g.acc(q,5122,'VEC3',True,34962,True,8),NORMAL=g.acc(glb.i8n(N),5120,'VEC3',True,34962,stride=4),TEXCOORD_0=g.acc(np.c_[U[:,0],1-U[:,1]].astype(np.float32),5126,'VEC2',False,34962),JOINTS_0=g.acc(I,5121,'VEC4',False,34962),WEIGHTS_0=g.acc(W,5121,'VEC4',True,34962))
j['meshes']=[dict(name='hound',primitives=[dict(attributes=at,indices=g.acc(Z['tri'].astype(np.uint16).ravel(),5123,'SCALAR',target=34963),material=0)])]
ni={b:i+2 for i,b in enumerate(BON)}; j['nodes']=[dict(name='hound_outfit',mesh=0,skin=0),dict(name='root',children=[ni['hips']])]+[dict(name=b.replace('.','_'),translation=[float(x) for x in (J[b]-(J[PAR[b]] if PAR[b] else 0))]) for b in BON]
for b in BON:
    if PAR[b]: j['nodes'][ni[PAR[b]]].setdefault('children',[]).append(ni[b])
ib=[]
for b in BON: M=np.eye(4);M[:3,3]=-J[b];D=np.eye(4);D[:3,:3]*=sc;D[:3,3]=ce; ib.append((M@D).T.ravel())
j['skins']=[dict(joints=[ni[b] for b in BON],inverseBindMatrices=g.acc(np.array(ib,np.float32),5126,'MAT4'),skeleton=1)]; j['scenes']=[dict(nodes=[0,1])]; j['scene']=0; j['animations']=[]
for name,(T,f) in C.items():
    n=int(round(T*30))+1; ts=np.linspace(0,T,n); R=[];H=[]
    for t in ts: r,h=frame(f(t if name not in('walk','sniff','run') else t%T)); R.append(r);H.append(h)
    R=np.array(R);H=np.array(H)+J['hips']
    for i in range(1,n):
        fl=(R[i]*R[i-1]).sum(1)<0; R[i][fl]*=-1
    ti=g.acc(ts.astype(np.float32),5126,'SCALAR',mm=True); A=dict(name=name,channels=[],samplers=[])
    for b in BON: A['samplers'].append(dict(input=ti,output=g.acc(np.round(R[:,bi[b]]*32767).astype(np.int16),5122,'VEC4',True))); A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=ni[b],path='rotation')))
    A['samplers'].append(dict(input=ti,output=g.acc(H.astype(np.float32),5126,'VEC3'))); A['channels'].append(dict(sampler=len(A['samplers'])-1,target=dict(node=ni['hips'],path='translation'))); j['animations'].append(A)
g.write('/root/work/out/chars/hound.glb'); print(len(g.bin)//1024,'KB')
