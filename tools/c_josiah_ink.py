import ink; from ink import *; from parts import *
HAIR=(.085,.075,.080)
cfg=dict(name='josiah',out=ink.INKOUT,ink=folds(),strokes=dress,seed=5,eyetex='josiah_eye.webp',shape=dict(race={'african':1},age=.30,muscle=.42,weight=.22,height=.05,prop=.75),warp=warp(head=1.09,eye=(1.14,1.62),jaw=.86,chin=.03,nose=.96,gaunt=.075,hands=1.12))
c=start(cfg); zw=waistz(c); H=c.HB; s=shirt(c,cut=.85,infl=.014,tris=2300,tuck=False,low=.14,open_front=(.05,H['spine.003'][2]+.2)); t=trousers(c,ank=.12,tris=1800)
ragged(c,s,zw-.10,.09,3,holes=.10); ragged_sleeve(c,s,.62,.12,5); ragged(c,t,c.fl+.27,.14,7,holes=.06); fl=c.fl
c.cover[:]=False; body_cover(c,(Wg('hips','spine.001','spine.002')>.5)&(c.P[:,2]>zw-.12)&(c.P[:,2]<zw+.12))
cfg['_surf']=join_tmp([s,t]); a=H['forearm.R'];e=H['hand.R']; band(c,'cuffR',c.body,a+(e-a)*.88,e-a,.030,off=.003,thick=.007,mat='iron',tris=260,rows=3,Rmax=.09); cfg.setdefault('rigid',{})['cuffR']='forearm.R'
band(c,'collar',c.body,np.array(H['neck'])+np.array([0,-.012,.045]),(0,-.30,1),.030,off=.005,thick=.008,mat='iron',tris=420,rows=3,Rmax=.16); cfg['rigid']['collar']='neck'
twists(c,n=105,ln=.034,seed=3); 
def painter(c,m,nm,P,N,ao):
    if m=='linen': r=flat(P,(.66,.60,.50),5,.14,(.30,.22,.15),hem=zw-.02); b_=((pt.fbm(P,9,3,71)-np.abs(P[...,0]+.06)*1.2+.12)>.60)&(P[...,1]<0); r[0][b_]=(.30,.030,.030); b2=((pt.fbm(P,9,3,71)-np.abs(P[...,0]+.06)*1.2+.12)>.70)&(P[...,1]<0); r[0][b2]=(.17,.012,.018); return r
    if m=='iron': return flat(P,(.17,.15,.165),3,.35,(.32,.13,.06))
    if m=='hair': return hairpaint(P,N,HAIR,2,shine=(1.9,1.8,1.8),curl=140)
    return flat(P,(.255,.215,.185),6,.16,(.15,.10,.07),hem=fl+.36)
def worn(p,g):
    D=g['D']*.75; bz=g['bz']
    for q in (0,5.2): p.line([(-19,bz-12-q),(-7,bz-14.5-q),(5,bz-13-q),(18,bz-15-q)],[.1,1.3,1.0,.1],D)
    for s in (1,-1): p.line([(s*g['oc'][0]+s*4,g['oc'][1]-1),(s*g['oc'][0]+s*10,g['oc'][1]-4)],[1.0,.1],D); p.line([(s*g['oc'][0]+s*4,g['oc'][1]+1.5),(s*g['oc'][0]+s*10,g['oc'][1]+2.5)],[1.0,.1],D)
ink.eye_tex(ink.INKOUT+'/josiah_eye.webp',iris=(.13,.065,.035),white=(.78,.70,.60),ri=.112)
st=dict(tone=(.335,.185,.120),hair=HAIR,lip=(.33,.165,.13),browgap=6.6,browt=5.0,browtilt=-1.6,frown=0,beard=.8,gaunt=1.3,bag=1,fold2=1.0,extra=worn)
if __name__=='__main__': finish(c,1024,painter,skin=ink_skin(st),hair=None)
