import numpy as np, paint as pt
def lin(*c): return np.array(c,dtype=float)
def cloth(P,N,ao,col,texn='rough_linen',scale=9,stain=.5,hem=None,seed=0,contrast=.4,dirtcol=(.10,.075,.05)):
    t=pt.triplanar(texn,P,N,scale); L=pt.lum(t); L=L/ L.mean(); L=1+(L-1)*contrast
    n=pt.fbm(P,5,4,seed); n2=pt.fbm(P,22,3,seed+5); c=np.array(col)*L*(.90+.2*n)[...,None]
    d=pt.smoothstep(.48,.78,n2*.5+pt.fbm(P,3.2,3,seed+9)*.55)*stain; d=np.maximum(d,(1-ao)*.55*stain)
    if hem is not None: d=np.maximum(d,pt.smoothstep(hem+.42,hem,P[...,2])*(.45+.5*n2)*min(1,stain*1.6))
    d=np.clip(d,0,1)[...,None]; c=c*(1-d*.6)+np.array(dirtcol)*1.6*L*d*.6
    return c,np.clip(.86+.1*(n-.5)-d[...,0]*.08,0,1),np.zeros(P.shape[:-1]),(L[...,0]-1)*2.5
def leather(P,N,ao,col,seed=0,wear=.5):
    r=pt.triplanar('brown_leather',P,N,6,'rough',True)[...,0]; n=pt.fbm(P,12,4,seed); s=pt.ridged(P,60,2,seed); c=np.array(col)*(.55+.9*n)[...,None]; w=pt.smoothstep(.55,.8,pt.fbm(P,26,3,seed+3))*wear; c=c*(1-w[...,None]*.5)+np.array(col)*1.9*(w*.5)[...,None]
    c=c*(.6+.4*ao)[...,None]; return c,np.clip(.45+.45*(r-.5)+.25*n,.25,.95),np.zeros(P.shape[:-1]),n*2+s*.8
def iron(P,N,ao,seed=0,rust=.55,base=(.17,.165,.16)):
    n=pt.fbm(P,30,4,seed); rm=pt.smoothstep(.62-rust*.35,.8-rust*.25,n)[...,None]; t=pt.triplanar('rust_coarse_01',P,N,5); c=np.array(base)*(.7+.6*pt.fbm(P,70,3,seed+2))[...,None]*(1-rm)+t*.75*rm
    return c,np.clip(.42+.45*rm[...,0]+.12*n,0,1),np.clip(.92-.75*rm[...,0],0,1),n*3
def wood(P,N,ao,seed=0):
    t=pt.triplanar('rough_wood',P,N,1.5); return t*np.array((.75,.6,.45)),np.full(P.shape[:-1],.8),np.zeros(P.shape[:-1]),pt.lum(t)[...,0]*4
def root(P,N,ao,seed=0,glow=0):
    r=pt.ridged(P,26,3,seed); n=pt.fbm(P,40,3,seed); c=np.array((.33,.25,.18))*(.45+.9*n)[...,None]; v=pt.smoothstep(.72,.9,r)[...,None]; c=c*(1-v*.7)+np.array((.20,.035,.03))*v*.7; c*=(.5+.5*ao)[...,None]
    return c,np.clip(.35+.4*n,0,1),np.zeros(P.shape[:-1]),r*4
