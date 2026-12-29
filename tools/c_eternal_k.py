"""THE ETERNAL MASTER: Colonel Augustus Ashcroft, in his white summer linen, wearing the front of the big house on his back."""
import ink2; from ink2 import *; import c_ashcroft_k as A0
A0.hp=lambda k,h=A0.hp:[(a,-300 if b==-164 else b) for a,b in h(k)]
BLK=(.055,.030,.045); RED=(.700,.120,.050); BARK=(.215,.140,.130); SC=1.46
def ex(p,g):
    A0.ex(p,g); B=g['B']; ic,oc=g['ic'],g['oc']; lx,lz=g['lipx'],g['lz']; m=(ic[0]+oc[0])/2; r=np.random.default_rng(3)
    # one side of him is still a gentleman. The other is not anything
    p.fill([(6,-164),(262,-164),(262,60),(150,70),(96,80),(56,lz+62),(20,lz+52),(10,lz+26),(16,lz+8),(8,lz-12),(18,-6),(8,-34),(16,-70),(4,-110)],BARK,1)
    p.fill([(ic[0]-7,ic[1]-10),(m,g['top']-14),(oc[0]+12,oc[1]-9),(oc[0]+10,oc[1]+12),(m,oc[1]+20),(ic[0]-4,ic[1]+13)],BLK,1); p.fill([(ic[0]+1,ic[1]+1),(m,ic[1]-6),(oc[0]+1,oc[1]+1),(m,ic[1]+7)],(1.,.62,.20),1)
    for q in range(7):
        x=r.uniform(24,110); z=r.uniform(-150,-40); P_=[(x,z)]
        for j in range(7): x+=r.uniform(-9,9); z+=r.uniform(14,26); P_.append((x,z))
        p.line(P_,[.2,4.4,4.6,4.,3.4,2.6,1.6,.2],BLK)
        if q%2==0: p.line([(a+1,b) for a,b in P_],[.1,1.7,1.8,1.6,1.3,1.,.5,.1],RED)
    # the seam, down the middle, where they meet
    P_=[(4,-110),(13,-70),(6,-34),(15,-6),(7,lz-14),(14,lz+8),(9,lz+26),(18,lz+50)]; p.line(P_,[2,5.2,5,4.6,4.4,4,3.4,.4],BLK); p.line(P_,[1,2.4,2.4,2.2,2,1.8,1.4,.2],RED)
st=dict(A0.st); st.update(extra=ex,browtilt=8,browt=9)
cfg=dict(A0.cfg); cfg.update(name='eternal',scale=SC,seed=77,rigid={},eyetex='eternal_eye.webp',softn=softnormals(dict(linen=.03,trouser=.05,coat=.05,tails=.05,vest=.05,scarf=.02,root=.0)),uvw=dict(coat=1.15,vest=1.,linen=.8,trouser=.7,boot=.5,hair=.8,scarf=1.,root=.9,brass=.4)); A0.cfg=cfg
def dress_():
    c=A0.dress_(); H=c.HB; fl=c.fl; R_=lambda *a:np.array(a)*SC; rng=np.random.default_rng(12)
    for q in list(c.parts):
        if q[2]=='coat': ragged(c,q[0],fl+.50*SC,.22,11,holes=.0)
    surf=join_tmp([p[0] for p in c.parts if p[2] in('coat','linen','vest','trouser')]+[c.body]); k=skinp.face_marks(c)
    seeds=[H['shoulder.L']+R_(.03,.05,.03),H['shoulder.L']+R_(.08,-.05,.02),H['spine.003']+R_(.10,-.2,.1),H['spine.003']+R_(.06,.2,.1),H['spine.002']+R_(.05,-.2,.0),H['neck']+R_(.05,-.03,.03),H['upper_arm.L'],H['upper_arm.L']+R_(.05,.04,-.02),H['forearm.L'],H['forearm.L']+R_(.03,-.03,0),H['hand.L'],H['thigh.L']+R_(.05,-.2,-.1),H['shin.L']+R_(.03,-.1,0)]
    tendrils(c,surf,seeds,.60,.030,seed=9,tris=170,out=.020,steps=17)
    # four columns, a lintel and a pediment. He was always proudest of the front
    by=k['back']+.075*SC; z0=H['spine.003'][2]-.02*SC; z1=k['eye'][2]+.13*SC; M=[]
    for i,x in enumerate((-.27,-.095,.095,.27)):
        j=rng.uniform(-.012,.012); M.append(tube([np.array([x*.55*SC,H['spine.003'][1]+.03*SC,z0-.10*SC]),np.array([x*.9*SC,by,z0+.03*SC]),np.array([(x+j)*SC,by+.01*SC,(z0+z1)/2]),np.array([x*SC,by,z1])],[.034*SC,.030*SC,.025*SC,.024*SC],8))
        for zz,w in ((z1,.040),(z0+.06*SC,.038)): M.append(tube([np.array([x*SC,by,zz-.012*SC]),np.array([x*SC,by,zz+.012*SC])],[w*SC,w*SC],8))
    T=lambda a,b,r0,r1,n=7:M.append(tube([np.array(a)+(np.array(b)-np.array(a))*t+np.array([0,rng.uniform(-.006,.006)*SC,rng.uniform(-.005,.005)*SC]) for t in np.linspace(0,1,n)],[r0+(r1-r0)*t for t in np.linspace(0,1,n)],7))
    w=.36*SC; T((-w,by,z1+.028*SC),(w,by,z1+.028*SC),.030*SC,.030*SC); T((-w-.02*SC,by,z1+.045*SC),(0,by,z1+.205*SC),.024*SC,.030*SC); T((w+.02*SC,by,z1+.045*SC),(0,by,z1+.205*SC),.024*SC,.030*SC)
    for i in range(5): x=(-.2+.1*i)*SC; T((x,by,z1+.03*SC),(x*.7,by,z1+(.17-.045*abs(i-2))*SC),.013*SC,.008*SC,4)
    bl.sel(*M); bpy.ops.object.join(); M[0].name='portico'; add(c,M[0],3000,'root'); cfg['rigid']['portico']='spine.003'
    # and the hand he signs with, drawn out long
    cl=[]
    for fn in ('f_index','f_middle','f_ring','f_pinky','thumb'):
        ks=[k_ for k_ in H if k_.startswith(fn) and k_.endswith('.L')]
        if len(ks)<2: continue
        ks.sort(); b_=np.array(H[ks[-1]]); a_=np.array(H[ks[-2]]); d=b_-a_; d/=np.linalg.norm(d)+1e-6; cl.append(tube([a_-d*.02,b_+d*.05,b_+d*.16+R_(0,-.012,-.010),b_+d*.27+R_(0,-.030,-.030),b_+d*.34+R_(0,-.05,-.055)],[.022,.020,.015,.010,.001],6))
    bl.sel(*cl); bpy.ops.object.join(); cl[0].name='claws'; add(c,cl[0],70*len(cl),'root'); cfg['rigid']['claws']='hand.L'
    return c
def painter(c,m,nm,P,N,ao):
    if m=='root': r=flat(P,(.225,.140,.120),3,.30); q=pt.ridged(P,16,1,5)>.92; r[0][q]=(.66,.16,.06); return r
    if m=='coat':
        r=flat(P,(.800,.775,.720),3,.08); e=(pt.ridged(P,4.4,1,31)>.955)|((P[...,0]>.10)&(pt.vnoise(P,3.4,2)>.66)); r[0][e]=(.175,.095,.085); d=np.clip((P[...,2]-c.fl)/(.9*SC),0,1); r[0][:]=r[0]*(.62+.38*d)[...,None]; return r
    if m=='trouser': r=flat(P,(.780,.750,.700),5,.08); d=np.clip((P[...,2]-c.fl)/(.7*SC),0,1); r[0][:]=r[0]*np.stack([.50+.50*d,.40+.60*d,.36+.64*d],-1); return r
    if m=='vest': return flat(P,(.640,.590,.470),4,.0)
    return A0.painter(c,m,nm,P,N,ao)
def sk(c,paint):
    def f(c_,P,N,*a):
        col=paint(c_,P,N,*a); k=skinp.face_marks(c); body=P[...,2]<k['chinz']-.01; w=body&(P[...,0]>.03+.05*(pt.vnoise(P,7,9)-.5)); col[w]=np.array(BARK); col[w&(pt.ridged(P,12,1,4)>.90)]=np.array(BLK); q=body&(pt.ridged(P,7.,1,72)>.968); col[q]=np.array(RED); return col
    f.G=paint.G; f.w=paint.w; f.f=paint.f; return f
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/eternal_eye.webp',iris=(.98,.62,.24),white=(.92,.84,.70),ri=.098); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(sk(c,skinpaint(c,st)),nails=False),hair=None,morphs=False,skin_size=min(Z,1024))
