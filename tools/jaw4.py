"""The jaw as an outline of its own: down from the cheek to a corner below the ear, along to the chin, and a chin with a flat or a round base.
Everybody gives their own; the head is pushed out (or in) to it, so no face runs in two straight lines to a point."""
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
#   cheek: width half way down, corner: (width, height) of the jaw's corner, chin: half width of the chin's flat part, all against the width of the face at the cheekbone
#   full: how much the line from corner to chin swells outward (mm)
#   base: how far down the chin's own corner sits above its lowest point (mm), cut: how far each corner is rounded off, drop: chin longer or shorter (mm)
DEF=dict(cheek=.80,corner=(.755,99.),chin=.30,base=2.5,cut=.24,ccut=.55,drop=0.,full=3.2,own=1.)
def bez(P,cuts,n=14):
    """a line with its corners rounded"""
    P=np.array(P,float); o=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1]; q=cuts[i-1]; u=b+(a-b)*q; v=b+(c-b)*q; t=np.linspace(0,1,n)[:,None]; o+=list((1-t)**2*u+2*t*(1-t)*b+t*t*v)
    return np.array(o+[P[-1]])
def rays(M,k,cx,cy,ph):
    """how far the shape reaches from its middle, along each ray"""
    r=np.arange(0,190,.25); x=cx+np.outer(np.sin(ph),r)*k; y=cy+np.outer(np.cos(ph),r)*k; v=ndi.map_coordinates(M,[y,x],order=1,mode='constant')>.5; return np.array([r[np.where(q)[0].max()] if q.any() else 0. for q in v])
TILT=.13         # people stand with the head a little bowed and are seen from a little above: the outline is set for that view
CT,ST=float(np.cos(TILT)),float(np.sin(TILT))
def bow(q): o=q.copy(); o[...,1]=q[...,1]*CT+q[...,2]*ST; o[...,2]=q[...,2]*CT-q[...,1]*ST; return o
def unbow(q): o=q.copy(); o[...,1]=q[...,1]*CT-q[...,2]*ST; o[...,2]=q[...,2]*CT+q[...,1]*ST; return o
class Jaw:
    def __init__(s,R,tri,eard,y_,J,lobe,k=3.):
        """R: the head in millimetres (x, down, out); tri: its faces; eard: how far out the ear stands; y_: old measure -> this face"""
        J=s.J=dict(DEF,**J); s.eard=eard; s.lobe=lobe; g_=lambda v:float(y_(v))*CT+(eard+12)*ST; s.cy=cy=g_(64.); W_,H_=240,300; o=(W_/2,40.); C=R[tri]; dmin=C[:,:,2].min(1); m1=dmin>eard+9; m2=(dmin>eard-6)&(C[:,:,1].min(1)>float(y_(46.)))&~((np.abs(C[:,:,0]).max(1)>s.lobe)&(dmin<eard+9)&(C[:,:,1].min(1)<float(y_(74.)))); C=bow(C)
        im=Image.new('L',(int(W_*k),int(H_*k)),0); D=ImageDraw.Draw(im)
        for t in C[m1|m2]:
            if t[:,1].max()>-20 and t[:,1].min()<200: D.polygon([((p[0]+o[0])*k,(p[1]+o[1])*k) for p in t],fill=1)
        M=ndi.binary_closing(np.asarray(im)>0,iterations=3).astype(float); s.ph=np.radians(np.arange(0,128.1,1.)); c=(o[0]*k,(cy+o[1])*k); s.r0=ndi.gaussian_filter1d(rays(M,k,*c,s.ph),1.2,mode='nearest')
        row=np.where(M[int((g_(22.)+o[1])*k)]>.5)[0]; s.F=F=(row.max()-row.min())/2/k; yb=cy+s.r0[0]+J['drop']; gx,gy=J['corner']; gy=cy+(gy-64.)/66.*(yb-cy)
        # wide cheeks carry the whole jaw with them
        up=max(0.,s.r0[88]*np.sin(np.radians(88))/F+.015-J['cheek'])*J['own']; J['cheek']+=up; gx+=.65*up
        P=[(F*(J['cheek']+.06),g_(24.)),(F*J['cheek'],g_(56.)),(F*gx,gy),(F*J['chin'],yb-J['base']),(0,yb)]; a_,b_=np.array(P[2]),np.array(P[3]); n_=np.array([(b_-a_)[1],-(b_-a_)[0]]); n_=n_/np.linalg.norm(n_); P.insert(3,tuple(.52*a_+.48*b_+n_*J['full'])); q=bez(P,[.5,J['cut'],.5,J['ccut']]); s.line=q
        # nothing changes above the cheekbone
        im=Image.new('L',(int(W_*k),int(H_*k)),0); pts=[(p[0]+o[0],p[1]+o[1]) for p in q]; pts=[(o[0],20.),(pts[0][0],20.)]+pts; full=pts+[(2*o[0]-x,y) for x,y in pts[::-1]]; ImageDraw.Draw(im).polygon([(x*k,y*k) for x,y in full],fill=1); r1=rays(np.asarray(im).astype(float),k,*c,s.ph)
        top=np.degrees(s.ph); w=np.clip((116-top)/22,0,1); w=w*w*(3-2*w); r1=np.where(top>86,np.maximum(r1,s.r0),r1); s.r1=ndi.gaussian_filter1d(s.r0*(1-w)+r1*w,.8,mode='nearest')
    def __call__(s,q,ss,mouth):
        """move points: all of it at the edge, none at the mouth, and less and less down the neck and behind the ear"""
        dq=q[:,2]; mz_=ss(1.15,2.1,np.hypot(q[:,0]/(mouth[0]+3),(q[:,1]-mouth[1])/14.)); q=bow(q); x,y=q[:,0],q[:,1]-s.cy; r=np.hypot(x,y); a=np.arctan2(np.abs(x),y); r0=np.interp(a,s.ph,s.r0); d=np.interp(a,s.ph,s.r1)-r0; u=r/r0; g=ss(.40,1.,u)*(1-ss(1.05,1.95,u)); g=g*ss(s.eard-36,s.eard-10,dq)*mz_; g=np.where(a>s.ph[-1],0,g); o=q.copy(); o[:,0]+=np.sin(a)*np.sign(x)*d*g; o[:,1]+=np.cos(a)*d*g; return unbow(o)
