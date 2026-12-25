import ink2; from ink2 import *
HAIR=(0.092,0.063,0.048)
SHAPE=dict(race={'african':1},age=.10,muscle=.96,weight=.50,height=.12,prop=.95,extra={'chin/chin-width-incr':.45,'chin/chin-bones-incr':.3,'chin/chin-prominent-incr':.2,'armslegs/l-lowerarm-muscle-incr':.5,'armslegs/r-lowerarm-muscle-incr':.5,'armslegs/l-upperarm-shoulder-muscle-incr':.5,'armslegs/r-upperarm-shoulder-muscle-incr':.5})
WARP=dict(head=1.08,eye=(1.27,1.30),jaw=1.0,chin=.05,nose=.94,gaunt=.03,hands=1.16)
def hp(k):
    t=(k['top']-k['eye'][2])*1000
    return [(0,-67),(30,-67),(50,-66),(60,-62),(70,-62),(90,-61),(112,-60),(140,-55),(175,-38),(215,-14),(258,0),(262,0),(262,-164),(0,-164)]
def fade(w,k):
    y,x=np.mgrid[0:w.H,0:w.W]; s=x/w.R; z=y/w.R-165; e=np.interp(s,[0,62,90,112,140,175,215,262],[-66,-62,-61,-60,-55,-38,-14,0]); L=np.interp(s,[0,62,100,140,262],[50,54,60,56,46]); hl=62+3*np.clip((z+62)/12,0,1)+np.clip((z+44)/14,0,1)*20; return (np.clip((s-hl)/1.2,0,1)*np.clip(1-(z-e)/L,0,1)**.8*(z>e-6)).astype(np.float32)
def side(k,g): return []
def scar(p,g):
    x=g['oc'][0]-5; y=g['by']; p.fill([(x+5.5,y-14),(x+8,y-13),(x+3.2,y+7),(x+.6,y+6)],g['S']*1.12,1,False); p.line([(x+4,g['ic'][1]+10),(x+1.4,g['ic'][1]+20)],[.3,2.2,.3],g['D'])
    for q in (0,6.5): p.line([(-24+q,g['by']-16-q),(-6,g['by']-18.5-q),(14-q,g['by']-17-q)],[.1,1.3,.1],g['B'])
st=dict(tone=(.510,.335,.222),browt=12.5,browtilt=8.5,browgap=7.0,line=1.5,cheek=3.2,hair=HAIR,lip=(.47,.255,.180),extra=scar,hairpoly=hp,fadefn=fade,sidelines=side)
cfg=dict(name='isaiah',shape=SHAPE,warp=warp(**WARP),out=ink.INKOUT,seed=1,nobake=1,ink=paintfolds(),folds2=folds2,apronfolds=1,softn=softnormals(),extrafolds=lambda c:kerch_lines(c),eyetex='isaiah_eye.webp',uvw=UVW,rigid={'cuffL':'forearm.L'})
def head(): return start(cfg)
def hair(c): return crop2(c,hp,h=.0145,side=.0030,clump=.0066,gap=.135,edge=12.)
def dress_():
    c=head(); H=c.HB; zw=waistz(c)
    sh=clean(shirt(c,cut=.10,open_front=(.010,H['spine.003'][2]+.33),infl=.016),16,.5,c); tr=clean(trousers(c),10,.5,c); log('cloth')
    for s in 'LR':
        a=A_(H[f'forearm.{s}']);e=A_(H[f'hand.{s}']); band(c,'roll'+s,sh,a+(e-a)*.045,e-a,.050,off=.003,thick=.008,mat='linen',tris=260,Rmax=.13)
        band(c,'hem'+s,tr,[H[f'foot.{s}'][0],H[f'foot.{s}'][1],H[f'foot.{s}'][2]+.055],(0,0,1),.03,off=.0,thick=.004,mat='trouser',tris=200,Rmax=.12)
    boots(c); U=join_tmp([sh,tr]); top=H['neck'][2]; cy=(H['spine.002'][1]+H['spine.003'][1])/2-.02; hy=H['hips'][1]
    # collar: two plain flaps standing at the throat
    ctr=np.array([0,cy,(zw+top)/2+.02]); bx=.088; zt=top-.135
    ap=drape(c,'apron',U,[(zt,.098),(zt-.03,.103),(zt-.07,.118),(zt-.11,.145),(zt-.15,.180),(zt-.19,.215),(zw+.02,.235),(zw-.03,.250),(zw-.10,.262),(zw-.18,.262),(zw-.26,.255),(zw-.34,.245),(zw-.42,.235),(zw-.47,.228)],'apron',1500,off=.011,cy=hy,fold=lambda u,v:.006*math.sin(u*9)*max(0,v-.45)*2+.020*max(0,min(1,(v-.45)*3)),lift=lambda u,v:-.010*(1-u*u)*(v>.95))
    J=join_tmp([U,ap])
    for s in (1,-1): ringstrap(c,'brace%d'%s,U,ctr+np.array([bx*s,0,0]),(1,0,.0),.036,a0=-158,a1=158,off=.009,thick=.004,mat='brace',tris=260,n=70,Rmax=.42)
    J2=join_tmp([J]+[p[0] for p in c.parts if p[0].name.startswith('brace')])
    for s in (1,-1): buckle(c,J2,bx*s,zt+.004,w=.043,h=.030,name='bkl%d'%(s>0))
    band(c,'tie',J,[0,hy,zw-.015],(0,0,1),.030,off=.002,thick=.005,mat='brace',tris=300,Rmax=.40)
    sh_=np.array([-.115,cy,top+.03]); q_=np.array([.19,cy,zw-.02]); dv=(q_-sh_)/np.linalg.norm(q_-sh_); ringstrap(c,'sstrap',J2,(sh_+q_)/2,np.cross(dv,np.array([0,1.,0])),.036,off=.008,thick=.004,mat='leather',tris=420,n=100,up=-dv,Rmax=.5)
    hipL=np.array(H['thigh.L']); sx=hipL[0]+.125; sy=hipL[1]+.03; sz=zw-.115; bag=[box('b1',(.075,.23,.19),(sx+.012,sy,sz),.018,rot=(0,.10,0),seg=2),box('b2',(.082,.238,.10),(sx+.016,sy,sz+.052),.014,rot=(0,.10,0),seg=2)]; bl.sel(*bag); bpy.ops.object.join(); add(c,bag[0],420,'leather'); c.parts[-1][0].name='bag'; cfg['rigid']['bag']='hips'
    for dy in (-.06,.06): add(c,box('bk%d'%(dy>0),(.012,.022,.05),(sx+.058,sy+dy,sz-.0),.003,rot=(0,.10,0),seg=1),44,'brass'); cfg['rigid']['bk%d'%(dy>0)]='hips'
    kc=kerchief(c,join_tmp([U,c.body]),front=J2)
    for s in 'LR':
        a=A_(H[f'forearm.{s}']);e=A_(H[f'hand.{s}']); band(c,'glove'+s,c.body,a+(e-a)*.93,e-a,.062,off=.0075,thick=.005,mat='glove',tris=280,rows=4,Rmax=.10); cfg['rigid']['glove'+s]='forearm.'+s
    a=A_(H['forearm.L']);e=A_(H['hand.L']); band(c,'cuffL',c.body,a+(e-a)*.70,e-a,.026,off=.004,thick=.007,mat='iron',tris=260,rows=3,Rmax=.10)
    d=(e-a)/np.linalg.norm(e-a); q=bvh(c.body).find_nearest(Vector(a+(e-a)*.70+np.array([0,-.1,-.05])))[0]; o=chain(c,[np.array(q)+np.array([0,-.018,-.004]),np.array(q)+np.array([.004,-.03,-.075])],R=.013,r=.0036,tris=70); o.name='links'; cfg['rigid']['links']='forearm.L'
    hair(c); cfg['_surf']=join_tmp([U,ap,kc]); log('parts',len(c.parts)); return c
def painter(c,m,nm,P,N,ao):
    fl=c.fl
    if m=='linen': return flat(P,(.80,.755,.655),3,.0)
    if m=='trouser': r=flat(P,(.275,.245,.245),11,.10,(.20,.14,.10),hem=fl+.13); zw=waistz(c); u=(P[...,1]<c.HB['hips'][1]+.01)&(P[...,2]>zw-.40)&(P[...,2]<zw+.02)&(np.abs(P[...,0])<.20); r[0][u]=(.385*.72,.255*.72,.175*.72); return r
    if m=='apron': r=flat(P,(.345,.235,.165),5,.10); return r
    if m=='brace': return flat(P,(.340,.205,.125),4,.12)
    if m=='leather': return flat(P,(.385,.225,.130),7,.12)
    if m=='glove': return flat(P,GLOVE,3,.14)
    if m=='boot': return flat(P,(.165,.110,.085),2,.2,(.20,.14,.10),hem=fl+.04)
    if m=='indigo': return flat(P,(.235,.330,.545),8,.0)
    if m=='iron': return flat(P,(.23,.23,.26),3,.25)
    if m=='steel': return flat(P,(.27,.27,.30),3,.2)
    if m=='brass': return flat(P,(.62,.42,.14),3,.2)
    if m=='hair': return hairpaint(P,N,HAIR,1,shine=(1.75,1.7,1.65),curl=120)
    return flat(P,(.3,.2,.1))
if __name__=='__main__':
    c=dress_(); ink.eye_tex(ink.INKOUT+'/isaiah_eye.webp',iris=(.125,.068,.040),white=(.90,.87,.82),ri=.112); Z=int(os.environ.get('TEX','2048')); finish(c,Z,painter,skin=body_skin(skinpaint(c,st),glove=GLOVE),hair=None,skin_size=Z)
