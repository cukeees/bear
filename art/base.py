# Pixel art by rules a pixel artist uses: 32x32 grid, no anti-aliasing, few colours per material, shadows shifted to red/purple,
# light from the top left, one dark outline around the silhouette, every feature placed by hand.
import numpy as np
from PIL import Image
N=32
C=dict(o='3a1d1f', f1='e0a069', f2='c47d4c', f3='9c5a3c', fh='f3c08a', m1='fbe3c0', m2='e8c194', k='2a1418', p1='ff9cc4', p2='e8669b', p3='b4417a', ph='ffd0e2', ch='f58a8a', w='fff6ec', r='e2445c', r2='a82a4c', rh='ff8a94', b1='8fd3ff', b2='4f9fe6', bh='dff4ff', y='ffd35c', y2='e59a35', c1='d99a55', c2='b0713b', c3='6b3a2a', g='7ccf7a', g2='3f9a63', v='9b7be8', v2='6a4fc0', s1='f4f0ea', s2='cfc3c4', s3='9a8a96', t='5a3a34', x='1b1016')
RGB={k:tuple(int(v[i:i+2],16) for i in (0,2,4)) for k,v in C.items()}
class Px:
    def __init__(s): s.g=np.full((N,N),'',dtype=object)
    def put(s,x,y,c):
        if 0<=x<N and 0<=y<N: s.g[y,x]=c
    def ell(s,cx,cy,rx,ry,c,only=None,e=2):
        for y in range(N):
            for x in range(N):
                if abs((x-cx)/rx)**e+abs((y-cy)/ry)**e<=1 and (only is None or s.g[y,x] in only): s.g[y,x]=c
    def art(s,x,y,rows,pal,flip=False):
        for j,r in enumerate(rows):
            r=r[::-1] if flip else r
            for i,ch in enumerate(r):
                if ch in pal: s.put(x+i,y+j,pal[ch])
    def outline(s,c='o'):
        m=s.g!=''; out=[]
        for y in range(N):
            for x in range(N):
                if not m[y,x] and any(0<=x+a<N and 0<=y+b<N and m[y+b,x+a] for a,b in((1,0),(-1,0),(0,1),(0,-1))): out.append((x,y))
        for x,y in out: s.g[y,x]=c
    def over(s,o,dx=0,dy=0):
        for y in range(N):
            for x in range(N):
                if o.g[y,x]!='': s.put(x+dx,y+dy,o.g[y,x])
    def img(s,k=4):
        a=np.zeros((N,N,4),np.uint8)
        for y in range(N):
            for x in range(N):
                if s.g[y,x]!='': a[y,x]=(*RGB[s.g[y,x]],255)
        return Image.fromarray(a).resize((N*k,N*k),0)
P={'k':'k','w':'w','o':'o','p':'p1','P':'p2','Q':'p3','h':'ph','r':'r','R':'r2','H':'rh','b':'b1','B':'b2','i':'bh','y':'y','Y':'y2','c':'c1','C':'c2','D':'c3','g':'g','G':'g2','v':'v','V':'v2','s':'s1','S':'s2','Z':'s3','t':'t','m':'m1','M':'m2','f':'f1','F':'f2','E':'f3','x':'x','e':'ch','L':'fh'}
def head(phones=True, ear=0, squash=0, dx=0, dy=0, bg=None, hat=False):
    """the bear's head without a face. squash: 1 = a pixel flatter and wider"""
    import math
    p=Px(); cx,cy=15.5+dx,18.5+dy+squash*.5; rx,ry=11.9+squash*.5,10.4-squash*.5
    p.ell(cx,cy,rx,ry,'f3',e=2.35); p.ell(cx-.6,cy-.8,rx-.6,ry-.8,'f2',e=2.35); p.ell(cx-1.2,cy-1.5,rx-1.7,ry-1.7,'f1',e=2.35)
    for x,y in((-6,-6),(-5,-6),(-7,-5),(-7,-4)): p.put(int(cx+x+.5),int(cy+y+.5),'fh')
    if phones:
        for a in range(-88,89):   # the band lies on the head
            t=math.radians(a)
            for r,c in((0,'p2' if a<35 else 'p3'),(1,'p1' if a<30 else 'p2')):
                bx,by=cx+math.sin(t)*(rx-.6+r),cy-math.cos(t)*(ry-.6+r); p.put(int(round(bx)),int(round(by)),'ph' if r and -34<a<-6 else c)
    for sx in(-1,1):   # the ears stand in front of the band
        ex,ey=cx+sx*9,cy-8+ear
        e=Px(); e.ell(ex,ey,4.3,4.3,'f2'); e.ell(ex-.5,ey-.5,3.7,3.7,'f1' if sx<0 else 'f2'); 
        if sx>0: e.ell(ex-.9,ey-.9,2.9,2.9,'f1')
        e.ell(ex,ey+.5,2.3,2.3,'p2'); e.ell(ex+.5,ey+1,1.5,1.5,'p1')
        for y in range(N):
            for x in range(N):   # the lower inner corner belongs to the head
                if e.g[y,x]!='' and ((x-cx)/(rx-1.6))**2+((y-cy)/(ry-1.6))**2>1: p.put(x,y,e.g[y,x])
    if phones:
        for sx in(-1,1):
            x0=int(round(cx+sx*12)); y0=int(round(cy))
            for y in range(-3,6):
                for x in(-1,0,1):
                    if y in(-3,5) and x==sx: continue
                    c='p1' if x*1<=0 and y<3 else 'p2'
                    if x==-sx: c='p3'
                    p.put(x0+x,y0+y,c)
            p.put(x0+(0 if sx>0 else -1),y0-1,'ph'); p.put(x0+(0 if sx>0 else -1),y0,'ph')
    return p
def muzzle(p,dx=0,dy=0,mouth='smile'):
    x,y=11+dx,20+dy
    p.art(x,y,['..mmmmmm..','.mmmmmmmm.','mmmmmmmmmm','mmmmmmmmmM','.mmmmmmMM.','..MMMMMM..'],P)
    p.art(x+3,y,['kkkk','ktkk','.kk.'],P)
    M={'smile':(3,3,['k..k','.kk.']),'cat':(2,3,['k.kk.k','.k..k.']),'open':(3,3,['kkkk','kRRk','krek','.kk.']),'big':(2,3,['kkkkkk','kRRRRk','kRreek','.kkkk.']),'flat':(3,4,['kkkk']),'sad':(3,3,['.kk.','k..k']),'wob':(2,3,['.kk.k.','k..k.k']),'oh':(4,3,['kk','RR','kk']),'chew':(2,3,['.kkkk.','k....k']),'smirk':(4,3,['...k','kkk.']),'teeth':(2,3,['kkkkkk','kwswsk','kkkkkk'])}
    if mouth: a,b,r=M[mouth]; p.art(x+a,y+b,r,P)
EYES={'dot':(['.kk.','kwwk','kwkk','kkkk','.kk.'],)*2,'happy':(['.kkk.','kk.kk','k...k'],)*2,'closed':(['k...k','kk.kk','.kkk.'],)*2,'blink':(['kkkk'],)*2,'wide':(['.ww.','wwww','wkkw','wkkw','.ww.'],)*2,'heart':(['rr.rr','rHrrr','rrrrR','.rrR.','..R..'],)*2,'gt':(['kk..','.kkk','.kkk','kk..'],['..kk','kkk.','kkk.','..kk']),'angry':(['kk...','kkkk.','.kwkk','.kkkk','..kk.'],['...kk','.kkkk','kwkk.','kkkk.','.kk..']),'wet':(['.kkk.','kkkkk','kwkkk','kkkwk','.kbb.'],)*2,'half':(['kkkkk','.kwkk','.kkkk','..kk.'],)*2}
def eyes(p,kind,dx=0,dy=0,look=0):
    l,r=EYES[kind]; w=len(l[0]); h=len(l); y=17-h//2+dy; x=10.5-w/2
    x1=int(round(x+.01)); p.art(x1+dx+look,y,l,P); p.art(31-x1-w+1-1+dx+look,y,r,P)
def cheeks(p,dx=0,dy=0,c='ch'):
    for x in(6,7,8,23,24,25): p.put(x+dx,21+dy,c)
    for x in(7,8,23,24): p.put(x+dx,22+dy,c)
def paw(p,x,y,flip=False): p.art(x,y,['.LffF.','LffffF','ffffFE','fffFFE','.FFEE.'],P,flip)
