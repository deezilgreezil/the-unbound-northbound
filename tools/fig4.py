"""The figure without its old head: python fig4.py name -> ~/work/fig4/name.pkl (outfit, body skin) + pictures"""
import sys,os,re,pickle
import cast4; from cast4 import *; import chars,ink,ink2,skinp,importlib
OUTD='/root/work/fig4'; os.makedirs(OUTD,exist_ok=True)
HAIRY=re.compile(r'^(hair|beard|tash|bun|brow|side)')
def headset(c):
    k=skinp.face_marks(c); hw=W[:13380,BI['head']]+W[:13380,BI['neck']]; Fa=[];U=[]
    for i in c.bf:
        q=b.F[i];t=b.FT[i]
        for j in range(1,len(q)-1): Fa.append((q[0],q[j],q[j+1]));U.append((t[0],t[j],t[j+1]))
    Fa=np.array(Fa);U=np.array(U); cx=b.T[U].mean(1); isl=(cx[:,0]>.62)&(cx[:,1]>.14)&(cx[:,1]<.84); cen=c.P[Fa].mean(1); own=(hw[Fa].min(1)>.35)&(Wg('shoulder.L','shoulder.R','upper_arm.L','upper_arm.R')[Fa].mean(1)<.35); throat=own&~isl&(cx[:,1]>.86)&(cx[:,0]<.62)&(cen[:,2]<k['chinz']+.075); return set(tuple(sorted(x)) for x in Fa[own&(isl|throat)].tolist())
def build_body(nm):
    sp=person(nm); M,cfg=figure_(nm,sp); base=M.cfg; base.update(cfg); base['out']=OUTD; ink.INKOUT=ink2.INKOUT=M.INKOUT=OUTD
    if sp.get('tone') is not None: M.st['tone']=sp['tone']
    keep=sp.get('keep',()); state={}
    src=open(M.__file__).read(); src=src[src.index("if __name__=='__main__':")+len("if __name__=='__main__':"):]; lines=src.split('\n'); body='\n'.join([lines[0].strip()] if lines[0].strip() else [])+'\n'+'\n'.join(re.sub(r'^    ','',l) for l in lines[1:])
    def wrapd(fn):
        def g(*a,**k):
            c=fn(*a,**k); state['c']=c; dr=[p for p in c.parts if (HAIRY.match(p[0].name) or p[2] in('hair','hair2')) and not any(p[0].name.startswith(x) for x in keep)]; c.parts[:]=[p for p in c.parts if p not in dr]; print('dropped',[p[0].name for p in dr],'kept',[(p[0].name,p[2]) for p in c.parts],flush=True); return c
        return g
    m=re.search(r'c=([A-Z0-9]*\.?dress_)\(\)',body); fn=eval('M.'+m[1]); body=body.replace(m[0],'c=DRESS__()',1); M.DRESS__=wrapd(fn)
    def export(c,prims):
        hs=headset(c); o=[]
        for p in prims:
            if p['mat']=='outfit': o.append(dict(mat='outfit',P=p['pos'],N=p['nor'],uv=p['uv'],T=np.asarray(p['tri']),W=p['W'],morphs=[]))
            elif p['mat']=='skin':
                T=np.asarray(p['tri']); s=np.sort(np.asarray(p['src'])[T],1); keep_=np.array([tuple(x) not in hs for x in s.tolist()]); T=T[keep_]; hm=(p['uv'][T][:,:,0].max(1)<.527); nz=p['pos'][T].mean(1); st_=hm&(nz[:,2]>skinp.face_marks(c)['chinz']-.02); T=T[~st_]; print('inside left out',int(st_.sum()),'lower neck',int((hm&~st_).sum())); u,inv=np.unique(T,return_inverse=True); o.append(dict(mat='skin_b',P=p['pos'][u],N=p['nor'][u],uv=np.c_[(p['uv'][u][:,0]-.53)/.47,p['uv'][u][:,1]],T=inv.reshape(-1,3),W=p['W'][u],morphs=[])); q=o[-1]; bad=q['uv'][:,0]<-.004; q['uv'][bad]=(.004,.996)
        Y=lambda P:np.c_[P[:,0],P[:,2],-P[:,1]]
        for p in o: p['P']=Y(p['P'])-np.array([0,c.fl,0]); p['N']=Y(p['N']); p['uv']=np.c_[p['uv'][:,0],1-p['uv'][:,1]]
        H={n:np.array([v[0]*.1,v[1]*.1-c.fl,v[2]*.1]) for n,v in c.H.items()}; pickle.dump(dict(prims=o,H=H,fl=c.fl),open(f'{OUTD}/{nm}.pkl','wb')); im=Image.open(f'{OUTD}/{nm}_s_d.webp').convert('RGB'); w,h=im.size; im=im.crop((int(w*.53),0,w,h)).resize((w//2,h),Image.LANCZOS); im.paste(tuple(int(255*x) for x in M.st['tone']),(0,0,w//100,h//100)); im.save(f'{OUTD}/{nm}_b_d.webp',quality=90,method=6); print('exported',[(p['mat'],len(p['T']),float(p['uv'].min()),float(p['uv'].max())) for p in o],flush=True)
    chars.export=export
    for q in (ink,ink2,M): 
        if hasattr(q,'export'): q.export=export
    exec(compile(body,M.__file__,'exec'),M.__dict__)
if __name__=='__main__':
    for n_ in sys.argv[1:]: build_body(n_)
