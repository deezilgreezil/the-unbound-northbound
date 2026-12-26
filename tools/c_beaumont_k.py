"""MADAME BEAUMONT, the Collector: not a line on her, a collar to the chin and gloves to the elbow in a warm room."""
import ink2; from ink2 import *; from c_dinah_k import folds
HAIR=(.330,.120,.060)
IV=(.860,.800,.715); WINE=(.330,.060,.105); GOLD=(.76,.58,.26)
SHAPE=dict(race={'caucasian':1},gender='female',age=.22,muscle=.40,weight=.36,height=.42,prop=.98,extra={'cheek/l-cheek-bones-incr':.6,'cheek/r-cheek-bones-incr':.6,'mouth/mouth-lowerlip-volume-incr':.3,'mouth/mouth-upperlip-volume-incr':.25,'chin/chin-width-decr':.5})
WARP=dict(head=1.05,eye=(1.32,1.28),jaw=.86,chin=.06,nose=.84,gaunt=.05,hands=1.06)
def hp(k): return [(0,-88),(24,-78),(48,-62),(64,-42),(73,-18),(78,2),(83,6),(88,-8),(100,-14),(114,4),(128,24),(160,36),(210,46),(262,50),(262,-164),(0,-164)]
def ex(p,g):
    o=g['oc']; ic=g['ic']; B=g['B']
    for s in (1,-1):
        p.line([(s*(o[0]+1),o[1]-2.0),(s*(o[0]+9.0),o[1]-7.5)],[3.2,.2],B); p.line([(s*(o[0]-3),o[1]-3.8),(s*(o[0]+4),o[1]-10.5)],[2.4,.2],B)
        p.fill([(s*(ic[0]+2),g['top']-3),(s*((ic[0]+o[0])/2),g['top']-9),(s*(o[0]+7),o[1]-7),(s*(o[0]+1),o[1]-1),(s*((ic[0]+o[0])/2),g['top']+1)],(.60,.34,.36),.55)
        p.fill([(s*(g['lipx']+16),g['lz']-40),(s*(g['lipx']+34),g['lz']-46),(s*(g['lipx']+38),g['lz']-34),(s*(g['lipx']+20),g['lz']-24)],(.80,.42,.38),.30)
    # a hair of a crack, by the ear, that the powder does not quite fill
    p.line([(g['oc'][0]+14,g['oc'][1]+2),(g['oc'][0]+17,g['oc'][1]+12),(g['oc'][0]+13,g['oc'][1]+20),(g['oc'][0]+18,g['oc'][1]+34)],[.2,1.1,.9,.1],B)
    p.fill([(g['lipx']+7,g['lz']-13),(g['lipx']+10.4,g['lz']-13),(g['lipx']+10.4,g['lz']-9.6),(g['lipx']+7,g['lz']-9.6)],B,1)
st=dict(tone=(.905,.765,.700),shmul=(.80,.68,.74),hair=np.array(HAIR)*.6,lip=(.62,.10,.11),liph=(6.0,8.0),nosew=11.0,browt=4.6,browtilt=-2.4,browgap=11.5,line=1.15,frown=0,cheek=0,naso=0,sad=0,mus=0,beard=0,fade=0,extra=ex,hairpoly=hp)
def lace(c):
    H=c.HB; zw=waistz(c); hy=H['hips'][1]; S=[]
    for sg in (1,-1): S.append(('gown',[A_([sg*.085,-.3,H['spine.003'][2]+.16]),A_([sg*.055,-.3,zw+.12]),A_([sg*.012,-.3,zw-.03])],[2.4,3.,2.],'l'))
    return S
cfg=dict(name='beaumont',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=23,nobake=1,ink=paintfolds(),folds2=folds('gown','gown'),hemz=.02,extrafolds2=lace,softn=softnormals(dict(gown=.05,bodice=.05,hair=.03,wine=.03)),uvw=dict(gown=1.4,bodice=1.1,hair=1.,boot=.3,wine=.7,gold=.4,glove=.7),eyetex='beaumont_eye.webp')
def head(): return start(cfg)
def crin(k,c,zw,amt=.62):
    Q=bl.co(k); hc=np.array(c.HB['hips']); d=Q-hc; d[:,2]=0; R=np.linalg.norm(d,axis=1,keepdims=True); t=np.clip((zw-Q[:,2])/(zw-c.fl),0,1); f=np.sqrt(np.clip(1-(1-t)**2,0,1)); a=np.arctan2(d[:,0],-d[:,1])
    Q+=d*(amt*f*(1+.10*np.clip(np.cos(a),-1,0)*-1))[:,None]+d/np.maximum(R,1e-6)*(.022*np.sin(a*13)*t)[:,None]; bl.setco(k,Q)
def updo(c,full=True):
    crop2(c,hp,h=.024,side=.013,clump=.0030,gap=.10,edge=9.); k=skinp.face_marks(c); cy=(k['mf']+k['back'])/2; e=k['eye'][2]; M=[]
    for i,(x,y,z,r) in enumerate([(0,.055,.150,.044),(.036,.040,.136,.034),(-.036,.040,.136,.034),(0,.012,.158,.036),(.024,.082,.112,.032),(-.024,.082,.112,.032),(0,.095,.085,.034)]):
        M.append(tube(np.array([[x+r*.62*math.cos(t),cy+y+r*.5*math.sin(t),e+z+r*.35*math.sin(t+i)] for t in np.linspace(0,6.0,13)]),[r*.62]*12+[r*.4],7))
    for sg in (1,-1):
        for j in range(3 if full else 1):
            x0=sg*(abs(k['ear'][0])-.002-j*.006); y0=k['ear'][1]+.006+j*.022; z0=k['ear'][2]+.026-j*.004
            M.append(tube(np.array([[x0+sg*.004+.0085*math.cos(t*2.1+j),y0+.0085*math.sin(t*2.1+j),z0-t*.0105] for t in np.linspace(0,12.5 if full else 7,26)]),[.0065]*23+[.005,.003,.001],5))
    bl.sel(*M); bpy.ops.object.join(); M[0].name='curls'; add(c,M[0],1700,'hair'); cfg.setdefault('rigid',{})['curls']='head'
    J=[tube(np.array([[ .078*math.sin(a),cy-.088*math.cos(a)+.004,e+.108+.004*math.cos(a*9)] for a in np.linspace(-1.25,1.25,31)]),[.0034]*31,5)]
    for a in np.linspace(-1.0,1.0,7): b=np.array([.079*math.sin(a),cy-.090*math.cos(a)+.002,e+.112]); h=.020+.016*math.cos(a*1.4); J.append(tube([b,b+np.array([0,.004,h*.6]),b+np.array([0,.008,h])],[.0040,.0060,.0012],5))
    bl.sel(*J); bpy.ops.object.join(); J[0].name='tiara'; add(c,J[0],360,'gold'); cfg['rigid']['tiara']='head'
def trims(c,s,k,zw,cuffs=True):
    H=c.HB; tz=H['neck'][2]
    band(c,'collar',join_tmp([s,c.body]),[0,H['neck'][1]-.002,tz+.026],(0,-.22,1),.078,off=.001,thick=.005,mat='wine',tris=420,rows=5,Rmax=.13)
    p=bvh(c.parts[-1][0]).ray_cast(Vector((0,-1,tz+.030)),Vector((0,1,0)),2)[0]
    if p: add(c,box('gem',(.026,.012,.032),(p.x,p.y-.004,p.z),.006,seg=2),60,'gold'); cfg.setdefault('rigid',{})['gem']='neck'
    band(c,'belt',join_tmp([s,k]),[0,H['hips'][1],zw+.005],(0,.10,1),.050,off=.0,thick=.005,mat='wine',tris=320,Rmax=.4)
    # sleeves gathered in puffs, and a fall of ribbon behind
    for q in 'LR':
        a=H[f'upper_arm.{q}'];e=H[f'forearm.{q}']; band(c,'puff'+q,s,a+(e-a)*.30,e-a,.120,off=.016,thick=.012,mat='gown',tris=520,rows=6,jit=.006,Rmax=.18)
        if not cuffs: continue
        a=H[f'forearm.{q}'];e=H[f'hand.{q}']; band(c,'cuff'+q,s,a+(e-a)*.90,e-a,.026,off=.004,thick=.006,mat='gold',tris=160,Rmax=.12)
def dress_():
    c=head(); zw=waistz(c)+.02; H=c.HB; fl=c.fl
    s=shirt(c,cut=.97,infl=.006,tris=1700,mat='bodice',tuck=True,low=.08); clean(s,12,.5,c); boots(c,top=.07,tris=500); k=skirt(c,'gown',bottom=.012,tris=3400,flare=1.24); clean(k,6,.5); crin(k,c,zw)
    trims(c,s,k,zw); cfg['rigid']['_']='hips'; cfg['rigid'].pop('_')
    body_cover(c,(Wg('hips','thigh.L','thigh.R','shin.L','shin.R')>.5)&(c.P[:,2]>fl+.10)&(c.P[:,2]<zw+.1)); updo(c); c.cfg['_surf']=join_tmp([p_[0] for p_ in c.parts if p_[2] not in('hair','gold')]); return c
def painter(c,m,nm,P,N,ao):
    H=c.HB; fl=c.fl; zw=waistz(c); hy=H['hips'][1]
    if m=='gown':
        r=flat(P,IV,3,.05); a=np.arctan2(P[...,0],-(P[...,1]-hy)); z=P[...,2]-fl; 
        for z0,h in ((.10,.030),(.27,.022),(.43,.016)): w=np.abs(z-(z0+.030*np.abs(np.sin(a*7))))<h*.55; r[0][w&(P[...,2]<zw-.1)]=WINE
        d=(z<.06)&(P[...,2]<zw); r[0][d]=np.array(WINE)*.9; g=(np.abs(z-.066)<.006); r[0][g]=GOLD; return r
    if m=='bodice':
        r=flat(P,np.array(IV)*.97,4,.05); q=np.abs(P[...,0])>abs(H['forearm.L'][0])-.01; r[0][q]=np.array(WINE)*.85
        b=(np.abs(P[...,0])<.040+.10*np.clip(P[...,2]-zw,0,1))&(P[...,1]<H['spine.003'][1])&(P[...,2]>zw-.05); r[0][b]=WINE; l=b&(np.abs(((P[...,2]*34)%1)-.5)<.10); r[0][l]=GOLD; return r
    if m=='wine': r=flat(P,WINE,6,.05); q=(np.abs(P[...,2]-(H['neck'][2]+.062))<.004); r[0][q]=GOLD; return r
    if m=='gold': return flat(P,GOLD,3,.15)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.9,1.7,1.5),curl=70)
    return flat(P,(.160,.060,.070),2,.1)
def sk(c,paint):
    # gloves to the elbow
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); q=np.abs(P[...,0])>abs(c.HB['forearm.L'][0])+.02; col[q]=np.array(WINE)*.85; return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/beaumont_eye.webp',iris=(.36,.50,.42),white=(.97,.95,.92),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,skin_size=min(Z,1024))
