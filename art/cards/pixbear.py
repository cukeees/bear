# the pixel bear and the plain cookie from the emotes, for the 80 × 80 pictures (every point is 2 × 2)
import sys,os; sys.path[:0]=[p for p in('/home/claude/own',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) if os.path.exists(os.path.join(p,'rig.py'))]
import numpy as np, rig as _r, cook as _c
from moves import NOTE as _N1, NOTE2 as _N2, HE as _HE, HS as _HS, Z1 as _Z1, Z2 as _Z2, MUG, pr as _pr
from big import L, hx
EM=dict(happy='joy'); MM=dict(chew='chewC',cry='scream'); MC=dict(smile='cat',open='big',cry='scream')
def up(q):
    z=L(); g=q.g
    for y in range(40):
        for x in range(40):
            if g[y,x]!='': z.a[y*2:y*2+2,x*2:x*2+2]=(*_r.RGB[g[y,x]],255)
    return z
def _arm(a): a=list(a)+[None]*(7-len(a)); return (a[0]/2,a[1]/2,a[2]/2,a[3]/2,1 if a[6] else 0)+((a[4]/2,a[5]/2) if a[4] is not None else ())
def bear(hx_=0,hy=0,sq=0,fx=0,fy=0,e='open',er=None,m='cat',tilt=0,ears=(0,0),phones=True,body=True,bx=0,by=0,cheek=True,arms=(),front=(),hair=0,bsq=0,b=None,**k):
    return up(_r.rig(hx=hx_,hy=hy/2,sq=sq/2,fx=fx/2,fy=fy/2,e=EM.get(e,e),er=EM.get(er,er),m=MM.get(m,m),tilt=tilt/2,ear=(ears[0]/2,ears[1]/2),phones=phones,body=body,bx=bx/2,by=by/2,ch=cheek,front=[_arm(a) for a in front],arms=[_arm(a) for a in arms],tf=hair/2,b=b,**k))
def arm(*a,**k): q=_r.G(); x=_arm(a); _r.limb_(q,*x[:4],*x[5:7]); _r.paw_(q,x[2],x[3],x[4]==1); return up(q)
CE=dict(open='bead',happy='joy',shut='rest',sad='closedsad'); 
def cookie(cx=39.5,cy=36,r=25,e='open',er=None,m='cat',ang=0,sq=0,bites=(),ex=0,ey=0,cheek=True,chips=True,**k):
    return up(_c.ck(CE.get(e,e),MC.get(m,m),cx=cx/2,cy=cy/2,r=r/2,ang=ang,sq=sq/2,bites=tuple((x/2,y/2,w/2) for x,y,w in bites),legs=None,arms=None,ex=ex/2,ey=ey/2,ch=cheek,chips=chips,er=CE.get(er,er)))
def heart(z,x,y,s=1): return z.over(up(_pr(_HE if s else _HS,x/2,y/2)))
def note(z,x,y,c='h3',one=False): return z.over(up(_pr(_N2 if one else _N1,x/2,y/2)))
def zz(z,x,y,s,c=None): z.over(up(_pr(_Z2 if s<6 else _Z1,x/2,y/2)))
