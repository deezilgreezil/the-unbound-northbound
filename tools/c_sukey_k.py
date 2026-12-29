"""Sukey, six. Four plaits, and a front tooth she is still proud of losing."""
import ink2; from ink2 import *; import c_june_k as J0
HAIR=(.060,.044,.038)
SHAPE=dict(J0.SHAPE); SHAPE=dict(race={'african':1},gender='female',age=-1.0,muscle=.16,weight=.24,height=-.78,prop=.5,extra={**J0.LR('cheek/%s-cheek-volume-incr',.3),'head/head-oval':.5,'head/head-age-decr':.9,'chin/chin-width-decr':.5,'nose/nose-width3-incr':.3,'mouth/mouth-scale-horiz-incr':.3,'measure/measure-shoulder-dist-decr':.85,'torso/torso-vshape-decr':.6,'torso/torso-scale-horiz-decr':.45,'measure/measure-neck-circ-decr':.5,'measure/measure-upperarm-circ-decr':.5,'measure/measure-wrist-circ-decr':.4})
WARP=dict(head=1.20,eye=(1.44,1.56),jaw=.94,chin=.02,nose=.86,gaunt=.0,brow=.0,hands=1.0,mouth=.92)
def ex(p,g): lz=g['lz']; p.fill([(-7,lz-1.4),(-1,lz-1.6),(-1,lz+1.4),(-7,lz+1.4)],(.10,.04,.04),1)
st=dict(tone=(.170,.100,.076),hair=HAIR,lip=(.370,.185,.150),liph=(5.8,7.8),nosew=13.5,browt=4.2,browtilt=-.6,browgap=17,line=.9,frown=0,cheek=0,naso=0,sad=.2,mus=0,beard=0,fade=0,extra=ex,hairpoly=J0.hp)
cfg=dict(J0.cfg); cfg.update(name='sukey',shape=SHAPE,warp=J0.kid(warp(**WARP)),seed=6,rigid={},eyetex='sukey_eye.webp'); J0.cfg=cfg
def puffs(c):
    crop2(c,J0.hp,h=.012,side=.008,clump=.0055,gap=.14,edge=9.); k=skinp.face_marks(c); M=[]
    for x,y,z,dx in ((.070,k['back']-.050,k['ear'][2]+.050,.5),(-.070,k['back']-.050,k['ear'][2]+.050,-.5),(.045,k['back']-.140,k['ear'][2]+.120,.9),(-.045,k['back']-.140,k['ear'][2]+.120,-.9)):
        P=[np.array([x+dx*.012*i,y+.004*i,z+(.014 if i<2 else .014*(3-i))*1.0]) for i in range(6)]; M.append(tube(P,[.013*(1+.2*(i%2))*(1-.08*i) for i in range(6)],8))
    bl.sel(*M); bpy.ops.object.join(); M[0].name='braids'; add(c,M[0],520,'hair'); cfg.setdefault('rigid',{})['braids']='head'
J0.puffs=puffs
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='dress': return flat(P,(.380,.470,.520),3,.12,(.26,.20,.14),hem=fl+.24)
    if m=='shawl': return flat(P,(.780,.700,.560),5,.10)
    if m=='wrap': return flat(P,(.640,.260,.180),4,.0)
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.7,1.6,1.5),curl=130)
    return flat(P,(.180,.120,.085),2,.15)
if __name__=='__main__':
    c=J0.dress_(); ink.eye_tex(ink.INKOUT+'/sukey_eye.webp',iris=(.13,.075,.045),white=(.95,.92,.87),ri=.128); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st)),hair=None,skin_size=min(Z,1024))
