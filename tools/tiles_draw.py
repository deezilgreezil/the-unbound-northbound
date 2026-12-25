"""Drawn surfaces for the inked look: every plank, brick and patch of ground laid down as flat shapes of paint and tapering ink, no photographs."""
import numpy as np,math,os,sys
from PIL import Image,ImageDraw
from concurrent.futures import ProcessPoolExecutor
O='/root/work/game/public/ink/world/'; os.makedirs(O,exist_ok=True); SS=2
INK=(24,16,20)
class Sheet:
    def __init__(s,n,seed): s.n=n*SS; s.im=Image.new('RGB',(s.n,s.n)); s.d=ImageDraw.Draw(s.im); s.r=np.random.default_rng(seed)
    def poly(s,P,c):
        P=np.asarray(P)*SS; lo=P.min(0);hi=P.max(0); c=tuple(int(np.clip(x,0,255)) for x in c)
        for dx in (-s.n,0,s.n):
            for dy in (-s.n,0,s.n):
                if hi[0]+dx>=0 and lo[0]+dx<s.n and hi[1]+dy>=0 and lo[1]+dy<s.n: s.d.polygon([tuple(p) for p in P+(dx,dy)],fill=c)
    def stroke(s,pts,w,c):
        P=np.array(pts,float); t=np.linspace(0,1,len(P)); g=np.gradient(P,axis=0); g/=np.linalg.norm(g,axis=1)[:,None]+1e-9; m=np.c_[-g[:,1],g[:,0]]; ww=np.interp(t,np.linspace(0,1,len(w)),w)[:,None]/2; s.poly(np.vstack([P+m*ww,(P-m*ww)[::-1]]),c)
    def save(s,name): s.im.resize((s.n//SS,)*2,Image.LANCZOS).save(f'{O}t_{name}_d.webp',quality=88,method=5); return name
def V(x,y0,L,r,amp=1.5,n=9,axis=1):
    t=np.linspace(0,1,n); w=np.cumsum(r.normal(0,amp,n)); w-=np.linspace(w[0],w[-1],n); P=np.c_[x+w,y0+L*t]; return P if axis==1 else P[:,::-1]
def mul(c,k): return tuple(np.array(c)*k)
def wood(name,base,seed,strips=8,n=1024,axis=1,var=.10,cracks=3,streaks=13,knots=.55,hi=1.13,dk=(.84,.70)):
    """each strip is one board's worth of grain: a flat tone, long brushy streaks a step darker, a few lighter, and a crack or two in ink"""
    s=Sheet(n,seed); r=s.r; W=n/strips
    for k in range(strips):
        x0=k*W; tone=np.array(base)*(1+r.uniform(-var,var))*np.array((1+r.uniform(-.03,.03),1,1+r.uniform(-.04,.04))); q=[(x0,0),(x0+W,0),(x0+W,n),(x0,n)]; s.poly(q if axis==1 else [(b,a) for a,b in q],tone)
        inx=lambda m=.10:x0+W*r.uniform(m,1-m)
        for j in range(streaks):
            L=n*r.uniform(.10,.42); w=W*r.uniform(.03,.13); s.stroke(V(inx(),r.uniform(0,n),L,r,W*.012,axis=axis),[0,w,w*.8,w*.9,0],mul(tone,dk[0]))
        for j in range(streaks//2):
            L=n*r.uniform(.05,.22); w=W*r.uniform(.02,.07); s.stroke(V(inx(),r.uniform(0,n),L,r,W*.012,axis=axis),[0,w,w*.7,0],mul(tone,dk[1]))
        for j in range(streaks//3):
            L=n*r.uniform(.08,.28); w=W*r.uniform(.02,.06); s.stroke(V(inx(),r.uniform(0,n),L,r,W*.012,axis=axis),[0,w,w,0],mul(tone,hi))
        for j in range(r.integers(1,cracks+1)):
            L=n*r.uniform(.03,.12); s.stroke(V(inx(.14),r.uniform(0,n),L,r,W*.014,axis=axis),[0,W*.022,W*.014,0],INK)
        if r.random()<knots:
            cx,cy=inx(.3),r.uniform(0,n); a=np.linspace(0,2*math.pi,18)
            for R,c in ((.13,mul(tone,dk[0])),(.085,mul(tone,dk[1])),(.040,INK)): P=np.c_[cx+np.cos(a)*W*R,cy+np.sin(a)*W*R*1.9]; s.poly(P if axis==1 else P[:,::-1],c)
    return s.save(name)
def brick(name='brick',seed=5,rows=16,cols=6,n=1024,base=(168,84,52),mortar=(66,44,40)):
    s=Sheet(n,seed); r=s.r; s.poly([(0,0),(n,0),(n,n),(0,n)],mortar); h=n/rows;w=n/cols; g=2.6
    for j in range(rows):
        for i in range(cols):
            x=(i+(j%2)*.5)*w; y=j*h; k=r.uniform(.78,1.10); c=np.array(base)*k*np.array((1,1+r.uniform(-.10,.08),1+r.uniform(-.12,.10))); a,b_,e,f=x+g,y+g,x+w-g,y+h-g; J=lambda:r.uniform(-1.3,1.3)
            P=[(a+J(),b_+3),(a+3,b_+J()),((a+e)/2,b_+J()),(e-3,b_+J()),(e+J(),b_+3),(e+J(),f-3),(e-3,f+J()),((a+e)/2,f+J()),(a+3,f+J()),(a+J(),f-3)]; C=np.mean(P,0); s.poly([tuple(C+(np.array(p)-C)*(1+4.2/abs(np.array(p)-C).max())) for p in P],INK); s.poly(P,c)
            s.poly([(a+3,f-h*.20),(e-3,f-h*.24),(e-2,f-1),(a+2,f-1)],mul(c,.78))
            if r.random()<.75: L=w*r.uniform(.2,.6); x1=r.uniform(a+6,e-6-L); s.stroke([(x1,b_+h*.20),(x1+L/2,b_+h*.18),(x1+L,b_+h*.22)],[0,h*.10,0],mul(c,1.2))
            for q in range(r.integers(0,3)): x1=r.uniform(a+8,e-14); y1=r.uniform(b_+h*.3,f-h*.3); s.stroke([(x1,y1),(x1+r.uniform(3,9),y1+r.uniform(-2,2))],[0,2.6,0],mul(c,.62))
    return s.save(name)
def ground(name,base,seed,n=1024,blobs=70,dk=.86,hi=1.10,marks=40,size=(30,110),mk=.6,flat=.45,extra=None):
    s=Sheet(n,seed); r=s.r; s.poly([(0,0),(n,0),(n,n),(0,n)],base)
    for i in range(blobs):
        cx,cy=r.uniform(0,n,2); R=r.uniform(*size); a=np.sort(r.uniform(0,2*math.pi,11)); q=1+r.normal(0,.16,11); P=np.c_[cx+np.cos(a)*R*q,cy+np.sin(a)*R*q*flat]; s.poly(P,mul(base,dk if i%3 else hi))
    for i in range(marks): x,y=r.uniform(0,n,2); L=r.uniform(14,46); s.stroke([(x,y),(x+L*.5,y+r.uniform(-4,4)),(x+L,y+r.uniform(-5,5))],[0,4.5,0],mul(base,mk))
    if extra: extra(s,r,n)
    return s.save(name)
def blades(cols,count,L=(18,46),w=5,spread=.5):
    def fn(s,r,n):
        for i in range(count):
            x,y=r.uniform(0,n,2); c=cols[r.integers(len(cols))]
            for k in range(r.integers(2,5)): a=-math.pi/2+r.normal(0,spread); l=r.uniform(*L); s.stroke([(x,y),(x+math.cos(a)*l*.55,y+math.sin(a)*l*.55),(x+math.cos(a+.25)*l,y+math.sin(a+.25)*l)],[w,w*.8,0],mul(c,r.uniform(.85,1.12)))
    return fn
def weave(name,base,seed,n=1024):
    s=Sheet(n,seed); r=s.r; s.poly([(0,0),(n,0),(n,n),(0,n)],base)
    for i in range(130): x,y=r.uniform(0,n,2); L=r.uniform(20,90); s.stroke([(x,y),(x+L,y+r.uniform(-1,1))] if i%2 else [(x,y),(x+r.uniform(-1,1),y+L)],[0,3,3,0],mul(base,.82 if i%5 else 1.12))
    return s.save(name)
def bark(name,base,seed,n=1024,cols=15):
    s=Sheet(n,seed); r=s.r; s.poly([(0,0),(n,0),(n,n),(0,n)],mul(base,.55))
    for k in range(cols):
        y=r.uniform(0,n); end=y+n
        while y<end:
            L=r.uniform(60,190); w=n/cols*r.uniform(.62,.86); x=(k+.5)*n/cols+r.uniform(-6,6); c=mul(base,r.uniform(.85,1.12)); P=V(x,y,L,r,4); s.stroke(P,[w*.25,w,w*.9,w*.25],c); s.stroke(P+(w*.2,0),[0,w*.28,w*.24,0],mul(c,.76)); s.stroke(P-(w*.25,0),[0,w*.10,0],mul(c,1.2)); y+=L*.93
    return s.save(name)
JOBS=[lambda:wood('planks',(126,84,60),1),lambda:wood('plankd',(104,66,48),2),lambda:wood('siding',(132,106,86),3),lambda:wood('floor',(108,76,56),4),lambda:wood('beam',(122,84,60),6,strips=8,streaks=10,cracks=2),lambda:brick(),
 lambda:ground('soil',(104,70,48),7,marks=26),lambda:ground('mud',(92,74,62),8,marks=30),lambda:ground('leaf',(72,58,42),9,blobs=60,extra=blades([(112,74,40),(96,56,34),(84,84,44)],170,(10,24),9,1.6)),lambda:ground('grass',(70,78,46),10,blobs=60,extra=blades([(88,104,54),(66,84,44),(112,112,62)],420)),
 lambda:ground('ash',(150,140,124),11,blobs=36,dk=.92,hi=1.05,marks=16),lambda:ground('iron',(92,88,92),12,blobs=46,dk=.82,hi=1.16,marks=20,flat=.8),lambda:weave('burlap',(150,126,88),13),lambda:bark('bark',(110,96,76),14),lambda:bark('pine',(122,86,62),15,cols=12)]
def run(i): return JOBS[i]()
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: print(list(ex.map(run,range(len(JOBS)))))
