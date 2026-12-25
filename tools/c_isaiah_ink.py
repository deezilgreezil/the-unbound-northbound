import ink; from ink import *; import fabrics as fb
src=open('/root/work/tools/c_isaiah.py').read(); a,z=src.split("log('parts',len(c.parts))")
a=a.split('import os\n',1)[1]
cfg=dict(name='isaiah',out=ink.INKOUT,ink=folds(cache='/tmp/isa_folds.npz'),strokes=dress,eyetex='isaiah_eye.webp',shape=dict(race={'african':1},age=.10,muscle=.90,weight=.48,height=.12,prop=.9,extra={}),rigid={'cuffL':'forearm.L'},warp=warp(head=1.08,eye=(1.14,1.58),jaw=.90,chin=.06,nose=.96,hands=1.12))
exec(a)
crop(c,h=.030,seed=4,front=0); beardsolid(c,h=.009,point=.005); cfg['_surf']=join_tmp([c.parts[0][0],c.parts[1][0]]); log('parts',len(c.parts)); fl=c.fl
HAIR=(.050,.036,.040)
def painter(c,m,nm,P,N,ao):
    if m=='linen':
        r=flat(P,(.80,.72,.56),3,.12,(.42,.32,.22)); return r
    if m=='trouser': return flat(P,(.200,.170,.170),11,.16,(.16,.10,.07),hem=fl+.16)
    if m=='trouser2': return flat(P,(.13,.11,.115),11,.1)
    if m=='brace': return flat(P,(.24,.115,.06),4,.2)
    if m=='leather': return flat(P,(.36,.175,.085),7,.22)
    if m=='boot': return flat(P,(.115,.075,.060),2,.25,(.20,.13,.085),hem=fl+.05)
    if m=='indigo': return flat(P,(.085,.135,.40),8,.3)
    if m=='iron': return flat(P,(.16,.16,.19),3,.35)
    if m=='brass': return flat(P,(.62,.42,.14),3,.2)
    if m=='horn': return flat(P,(.30,.22,.14),3,.2)
    if m=='hair': return hairpaint(P,N,HAIR,1)
def scar(p,g):
    x=g['oc'][0]-4; y=g['bz']; p.line([(x+2.5,y-10),(x+.6,y-3),(x-1.4,y+3.2)],[.3,2.6,.5],np.array((.62,.36,.27))); p.line([(x+.6,g['ic'][1]+7.5),(x-1.2,g['ic'][1]+13)],[.3,1.9,.3],np.array((.62,.36,.27)))
ink.eye_tex(ink.INKOUT+'/isaiah_eye.webp',iris=(.17,.075,.035))
st=dict(tone=(.385,.215,.135),hair=HAIR,lip=(.40,.195,.155),browgap=5.4,browt=6.8,browtilt=3.4,beard=1,extra=scar)
if __name__=='__main__': finish(c,2048,painter,skin=ink_skin(st),hair=None)
