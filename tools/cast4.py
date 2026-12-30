"""Everybody after Isaiah. python cast4.py name [name...] : builds the head of each into ~/work/head3"""
import faces4; from faces4 import *; import hair4; from hair4 import *; import importlib,sys
def measure(c,f,w):
    k=f.k; P=c.P[:13380]; hd=W[:13380,BI['head']]>.5; Z=(f.cz-P[:,2])*1000; ul,ll=lids3(f.eyes[0] if f.eyes[0]['ce'][0]>0 else f.eyes[1]); wd=lambda y:float(np.abs(P[hd&(np.abs(Z-y)<9)&(P[:,1]<k['ear'][1]-.016)][:,0]).max()*1000)
    t=bvh(c.body); lz=f.lz; dep=lambda x,y:(lambda q:q[0].y if q[0] is not None else .3)(t.ray_cast(Vector((x/1000,-1,f.cz-y/1000)),Vector((0,1,0)),2)); pr=[(y,dep(0,y)) for y in np.arange(14,lz-9,1)]; tz=min(pr,key=lambda a:a[1])[0]
    q=(lz-tz)/32; ds=[max(dep(x,tz+d*q) for d in (3,6)) for x in range(6,34)]; g=np.diff(ds); gg=np.where(g[:20]>.0009)[0]; nw=float(np.clip(7+(gg.max() if len(gg) else 11),13,27)); lp=f.lip[np.abs(f.lip[:,1]-lz)<3]
    tz=min(tz,lz*.62); return dict(tz=float(tz),lz=float(lz),chin=float((f.cz-k['chinz'])*1000),we=wd(0),wm=wd(lz),up=float((k['top']-f.cz)*1000)/UP,nw=float(nw),lipx=float(min(25.,.62*ul[-1][0]*.82)),ul=[ul[0].round(1).tolist(),ul[-1].round(1).tolist()])
UP=123.3
def person(nm):
    import people4; return people4.PEOPLE[nm]
def figure_(nm,sp):
    if nm.startswith('hollow'): sys.argv=['c_hollow_k.py',nm[7]]
    M=importlib.import_module('c_%s_k'%sp.get('from','hollow' if nm.startswith('hollow') else {'overseer':'cobb'}.get(nm,nm))); cfg=dict(M.cfg); s=dict(M.SHAPE if 'shape' not in cfg else cfg['shape']); s=dict(s,**sp.get('shape',{})); s['extra']=dict(s.get('extra',{}),**sp.get('extra_shape',{})); cfg['shape']=s; cfg['name']=nm
    if sp.get('warp'): cfg['warp']=sp['warp'](M) if callable(sp['warp']) else warp(**dict(M.WARP,**sp['warp']))
    return M,cfg
def head(nm,size=1024,c=None,cfg=None):
    sp=person(nm)
    if c is None: M,cfg=figure_(nm,sp); st0=M.st
    else: M=c.M; st0=M.st
    st=dict(tone=tuple(sp.get('tone',st0['tone'])),shade=sp.get('shade',st0.get('shmul',(.60,.49,.49))),hair=tuple(sp.get('hair',st0['hair']))); st['hairtex']=sp.get('hairtex',(512,256))
    if sp.get('beard') in ('full','jaw','goat'): st['neckbeard']=sp.get('beardc',st['hair'])
    def F(c,f,w):
        if 'scalp' not in sp and st0.get('hairpoly'): sp['scalp']=st0['hairpoly'](f.k)
        m=measure(c,f,w); m.update(sp.get('m',{})); c.sp=sp; log('measure',m); mp=Map(m,sp); ul,ll=lids3(f.eyes[0] if f.eyes[0]['ce'][0]>0 else f.eyes[1]); q=numbers(c,f,sp,mp,ul,ll); q.update(sp.get('F',{})); return q
    hf=sp.get('hairfn'); return build4(dict(cfg,name=nm,one=sp.get('one',.97)),st,F,draw_face,size=size,hair=(lambda c,s:[p for g in (hf if isinstance(hf,(list,tuple)) else [hf]) for p in (lambda o:o if isinstance(o,list) else [o])(g(c))]) if hf else False,c=c)
if __name__=='__main__':
    for n_ in list(sys.argv[1:]): head(n_,int(os.environ.get('TEX','1024')))
