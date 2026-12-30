import ink2; from ink2 import *
SC=1.30
HAIR=(.16,.115,.085)
WARP=dict(head=1.05,eye=(1.12,1.10),jaw=1.06,chin=.07,nose=1.0,gaunt=.06,brow=.05,hands=1.1)
cfg=dict(name='warden',seed=8,scale=SC,warp=warp(**WARP),out=ink.INKOUT,nobake=1,ink=paintfolds(),folds2=lambda c:[x for x in folds2(c) if x[0]=='trouser'],softn=softnormals(dict(trouser=.06,iron=.0)),uvw=dict(iron=1.,root=.8,trouser=.8,boot=.6),shape=dict(race={'caucasian':1},age=.45,muscle=1,weight=.80,height=.1,prop=.35),eyetex='warden_eye.webp')
_s=mh.shape
def shp(**k):
    V=_s(**k); H=mh.bone_heads(V); W_=W
    for bn,nx,g in (('upper_arm.R','forearm.R',1.42),('forearm.R','hand.R',1.72)):
        a=H[bn];d=H[nx]-a;L=np.linalg.norm(d);d/=L; t=(V-a)@d; ax=a+np.outer(t,d); w=W_[:,BI[bn]]; V=V+(V-ax)*((g-1)*w)[:,None]
    hr=H['hand.R']; hw=W_[:,[BI[x] for x in mh.BONES if x.endswith('.R') and (x.startswith('hand') or x[:2]=='f_' or x.startswith('thumb'))]].sum(1); V=V+(V-hr)*(.45*hw)[:,None]
    P=V; n=pt.fbm(V,.9,3,5)-.5; rw=W_[:,[BI['forearm.R'],BI['upper_arm.R'],BI['shoulder.R']]].sum(1); ce=(H['upper_arm.R']+H['hand.R'])/2; V=V+(V-ce)*(n*rw*.22)[:,None]; return V
mh.shape=shp
zw=0;fl=0
BODY_="c=start(cfg); zw=waistz(c)-.0; H=c.HB; fl=c.fl\nt=trousers(c,ank=.05,tris=1300,flare=.02); boots(c,top=.28,tris=900,infl=.014,vox=.009); B_=c.body\nIR='iron'\ndef bd(name,a,ax,h,off=.004,th=.010,tr=260,R=.5,rows=3,surf=B_): return band(c,name,surf,a,ax,h,off=off,thick=th,mat=IR,tris=tr,rows=rows,Rmax=R,n=44)\nbd('waistiron',[0,H['hips'][1],zw+.0],(0,0,1),.085,surf=join_tmp([B_,t]),off=.012,th=.014,tr=360,R=.7)\nbd('collar',np.array(H['neck'])+np.array([0,-.01,.03]),(0,-.25,1),.05,off=.016,th=.016,R=.3)\nfor i,a in enumerate((90,210,330)):\n    a=math.radians(a); ce=np.array(H['neck'])+np.array([0,-.02,.03]); d=np.array([math.cos(a),math.sin(a),0]); p=[ce+d*.13,ce+d*.22+np.array([0,0,.02]),ce+d*.29+np.array([0,0,.10]),ce+d*.27+np.array([0,0,.19]),ce+d*.22+np.array([0,0,.215])]; o=tube(p,[.011,.011,.010,.009,.006],7); o.name='prong%d'%i; add(c,o,110,IR); cfg.setdefault('rigid',{})[o.name]='spine.003'\ncfg['rigid']['collar']='spine.003'\nfor s in 'LR':\n    a=np.array(H[f'forearm.{s}']);e=np.array(H[f'hand.{s}']); u=np.array(H[f'upper_arm.{s}']); bd('wrist'+s,a+(e-a)*.84,e-a,.06,R=.26,off=.006,th=.012); bd('fore'+s,a+(e-a)*.42,e-a,.045,R=.26,off=.004); bd('upper'+s,u+(a-u)*.45,a-u,.05,R=.24,off=.003)\n# cage mask: the punishment iron he used on others\nk=skinp.face_marks(c); hc=np.array([0,(k['mf']+k['back'])/2+.012,0]); hd=join_tmp([B_])\nfor nme,z in (('cage1',k['eye'][2]+.062),('cage2',k['mz']-.012)): bd(nme,hc+np.array([0,0,z]),(0,0,1),.024,R=.3,off=.012,th=.009,rows=2); cfg['rigid'][nme]='head'\nT_=bvh(hd); sl=[]\nfor ang in (-62,-37,-12,12,37,62,150,180,210):\n    a=math.radians(ang); d=Vector((math.sin(a),-math.cos(a),0)); pts=[]\n    for z in np.linspace(k['mz']-.012,k['eye'][2]+.062,5): \n        o_=Vector((0,hc[1],z)); h=T_.ray_cast(o_+d*.4,-d,.4)[0]; r=(h-o_).length if h else .1; pts.append(o_+d*(r+.018))\n    m=max((p-Vector((0,hc[1],p.z))).length for p in pts); pts=[Vector((0,hc[1],p.z))+d*((p-Vector((0,hc[1],p.z))).length*.4+m*.6) for p in pts]; sl.append(tube(pts,[.0055]*5,5))\nbl.sel(*sl); bpy.ops.object.join(); sl[0].name='slats'; add(c,sl[0],520,IR); cfg['rigid']['slats']='head'\n# chains drawn tight across the chest\nctr=np.array([0,(H['spine.002'][1]+H['spine.003'][1])/2-.02,(zw+H['neck'][2])/2])\nfor sg in (1,-1):\n    ax=np.cross(np.array([.75*sg,0,1.0]),np.array([0,1.,0])); r=ringstrap(c,'tmp',B_,ctr+np.array([0,0,.04]),ax,.01,off=.012,n=60,Rmax=.7,up=np.array([.75*sg,0,1])); P=bl.co(r); c.parts.pop(); P=P[:len(P)//2].reshape(-1,3,3)[:,1]; P=np.vstack([P,P[:1]]); chain(c,P,R=.026,r=.0075,tris=60,every=.047); c.parts[-1][0].name='chain%d'%sg\n# root mass over the great arm, shoulder and back\nR_=lambda *a:np.array(a); seeds=[H['upper_arm.R'],H['shoulder.R']+R_(-.05,.05,.05),H['forearm.R'],H['forearm.R']+R_(-.05,-.08,-.05),H['hand.R']+R_(.03,.05,.05),H['spine.003']+R_(-.12,.2,.2),H['spine.003']+R_(-.05,.2,.05),H['spine.003']+R_(.10,.2,.22),H['spine.002']+R_(.1,-.2,.05),H['neck']+R_(-.08,.05,.02),H['upper_arm.R']+R_(-.06,-.05,-.08),H['spine.003']+R_(-.18,-.15,.12)]\ntendrils(c,B_,seeds,.60,.026,seed=11,tris=170,out=.020,steps=18); rng=np.random.default_rng(3); tb=bvh(B_); sp=[]\nfor i in range(14):\n    if i<8: p=H['spine.003']+R_(rng.uniform(-.26,.10),.35,rng.uniform(.0,.36))\n    else: f=rng.uniform(0,1); p=np.array(H['upper_arm.R'])*(1-f)+np.array(H['hand.R'])*f+R_(-.1,.12,.12)\n    h,n,_,_=tb.find_nearest(Vector(p)); L=rng.uniform(.12,.30); u=(n+Vector((0,.1,.7))+Vector(rng.normal(size=3))*.25).normalized(); sd=Vector(rng.normal(size=3))*.05; sp.append(tube([h-n*.02,h+u*L*.4+sd*.4,h+u*L*.75+sd,h+u*L+sd*.3],[.028,.020,.012,.002],6))\nbl.sel(*sp); bpy.ops.object.join(); sp[0].name='spikes'; add(c,sp[0],900,'root')"
def dress_():
    exec(compile(BODY_,'warden','exec'),globals()); globals()['c'].cfg['_surf']=t; return globals()['c']
BLK=(.055,.030,.050); RED=(.600,.095,.050)
def hp(k): return [(0,-92),(30,-86),(46,-66),(66,-64),(76,-46),(92,-38),(112,-34),(140,-30),(175,-8),(215,20),(262,32),(262,-164),(0,-164)]
def ex(p,g):
    B=g['B']; ic,oc=g['ic'],g['oc']; m=(ic[0]+oc[0])/2; lx,lz=g['lipx'],g['lz']
    for s_ in (1,-1):
        p.fill([(s_*(ic[0]-5),ic[1]-9),(s_*m,g['top']-8),(s_*(oc[0]+8),oc[1]-4),(s_*(oc[0]+5),oc[1]+10),(s_*m,oc[1]+15),(s_*(ic[0]-3),ic[1]+8)],BLK,.72)
        x,z=s_*(oc[0]+2),oc[1]+8; P=[(x,z)]; r=np.random.default_rng(5+(s_>0))
        for q in range(5): x+=s_*r.uniform(0,6); z+=r.uniform(8,15); P.append((x,z))
        p.line(P,[3.6,3.6,3.2,2.6,1.8,.3],RED); p.line([(s_*(lx+9),lz-9),(s_*(lx+15),lz+3),(s_*(lx+12),lz+17)],[.2,2.6,.1],B)
    p.fill([(-lx*.9,lz-1.6),(0,lz-2.6),(lx*.9,lz-1.6),(lx*.74,lz+5.4),(0,lz+7),(-lx*.74,lz+5.4)],BLK,1)
    for x in np.linspace(-lx*.62,lx*.62,7): p.fill([(x-2.2,lz-1.8),(x+2.2,lz-1.8),(x+1.7,lz+2.8),(x-1.7,lz+2.8)],(.66,.58,.42),1)
st=dict(tone=(.560,.430,.385),shmul=(.62,.52,.60),hair=HAIR,lip=(.40,.235,.215),liph=(4,5.4),browt=9.5,browtilt=8.,browgap=5.0,line=1.5,cheek=3.2,sad=4,extra=ex,hairpoly=hp,fade=0)
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k_=skinp.face_marks(c); b=P[...,2]<k_['chinz']-.02
        g=(-.02-P[...,0]+(pt.vnoise(P,6,3)-.5)*.22)>.12; g&=P[...,2]>zw-.05; w=b&(pt.ridged(P,11,1,4)>.90); col[g&b]=np.array((.265,.190,.170)); col[g&w]=np.array((.130,.080,.090))
        r=pt.ridged(P,6.5,1,31); q=b&(r>.970); e=b&(r>.945)&~q; col[e]=np.array(BLK); col[q]=np.array(RED); n=b&~g&(pt.vnoise(P,6,9)>.70)&~q&~e; col[n]=col[n]*np.array((.86,.70,.68)); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
def painter(c,m,nm,P,N,ao):
    if m=='root': r=flat(P,(.200,.115,.105),3,.30); q=pt.ridged(P,18,1,5)>.93; r[0][q]=(.50,.11,.06); return r
    if m=='iron': return flat(P,(.255,.250,.285),3,.22,(.36,.19,.11))
    if m=='boot': return flat(P,(.150,.100,.080),2,.2)
    return flat(P,(.250,.215,.205),6,.14,(.20,.14,.11),hem=fl+.40)
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/warden_eye.webp',iris=(.95,.52,.10),white=(.62,.36,.26),ri=.110); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st))),hair=None,morphs=False,skin_size=Z)
