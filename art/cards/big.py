# the bigger bear and cookie: 80 × 80 points, for stickers
import numpy as np, math, random, sys
from PIL import Image
DITH=True; N=80; YY,XX=np.mgrid[0:N,0:N]
hx=lambda s: tuple(int(s[i:i+2],16) for i in(0,2,4))
C=dict(o='33191a',o2='5b3028',f0='7a4730',f1='955839',f2='b9774c',f3='cb8d5e',f4='dda678',m1='dfb88c',m2='f8dfb8',m3='fff0d6',i1='c96f8c',i2='ee9bb0',i3='ffc4d4',h1='a93d6c',h2='d95a8d',h3='ff94bf',h4='ffd6e6',n='2a1416',w='ffffff',r='f0568c',c='f58a92',
 k0='8a5226',k1='b06f35',k2='d9954e',k3='f0b46c',k4='ffd9a0',b='6a3b25',b2='4a2517',b3='8f5a3c',u1='6fb7e8',u2='bfe3f5',y='ffd98a',y2='e0a94a',g='9cc49f',v='b98ae0',cr='fff8ee',cr2='ecdcd6',cr3='d3bdb8',gr='6b4a5a',t1='c24a7c')
RGB={k:hx(v) for k,v in C.items()}
class L:
    def __init__(s): s.a=np.zeros((N,N,4),int)
    def copy(s): z=L(); z.a=s.a.copy(); return z
    def m(s,mask,c): s.a[mask]=(*(RGB[c] if c in RGB else hx(c)),255); return s
    def el(s,cx,cy,rx,ry,c,e=2.,rot=0,clip=None):
        x,y=XX-cx,YY-cy
        if rot: q=math.radians(rot); x,y=x*math.cos(q)+y*math.sin(q),-x*math.sin(q)+y*math.cos(q)
        k=np.abs(x/rx)**e+np.abs(y/ry)**e<=1
        if clip is not None: k&=clip
        return s.m(k,c)
    def rect(s,x,y,w,h,c): x,y,w,h=map(round,(x,y,w,h)); s.a[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]=(*(RGB[c] if c in RGB else hx(c)),255); return s
    def px(s,x,y,c): 
        x,y=round(x),round(y)
        if 0<=x<N and 0<=y<N: s.a[y,x]=(*(RGB[c] if c in RGB else hx(c)),255)
        return s
    def art(s,x,y,rows,m=None,fl=False):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r[::-1] if fl else r):
                if ch!='.': s.px(x+i,y+j,(m or {}).get(ch,ch))
        return s
    def line(s,pts,w,c):
        for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
            n=int(max(abs(x1-x0),abs(y1-y0),1)*2)
            for k in range(n+1): s.el(x0+(x1-x0)*k/n,y0+(y1-y0)*k/n,w,w,c)
        return s
    def out(s,c='o',d=False):
        m=s.a[...,3]>0; e=np.zeros_like(m); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]
        if d: e[1:,1:]|=m[:-1,:-1]; e[:-1,1:]|=m[1:,:-1]; e[1:,:-1]|=m[:-1,1:]; e[:-1,:-1]|=m[1:,1:]
        return s.m(e&~m,c)
    def over(s,o,dx=0,dy=0):
        dx,dy=round(dx),round(dy); z=np.zeros_like(s.a); a=o.a
        ys=slice(max(0,dy),min(N,N+dy)); xs=slice(max(0,dx),min(N,N+dx)); z[ys,xs]=a[max(0,-dy):N-max(0,dy),max(0,-dx):N-max(0,dx)]; k=z[...,3]>0; s.a[k]=z[k]; return s
    @property
    def on(s): return s.a[...,3]>0
def edge(f): # white border all around, like a cut-out sticker
    z=f.copy(); m=f.on; 
    for k in range(2):
        e=m.copy(); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]
        if k==0: e[1:,1:]|=m[:-1,:-1]; e[:-1,1:]|=m[1:,:-1]; e[1:,:-1]|=m[:-1,1:]; e[:-1,:-1]|=m[1:,1:]
        z.m(e&~f.on,'w'); m=e
    return z
def ball(z,cx,cy,rx,ry,cols,e=2.,rot=0,lx=-.18,ly=-.24):   # round thing: from its dark edge to the light side
    n=len(cols)
    for i,c in enumerate(cols): t=i/n; z.el(cx+rx*lx*t*1.4,cy+ry*ly*t*1.4,rx*(1-t*.62),ry*(1-t*.62),c,e,rot)
    return z
EYES={'open':['..nnnnnn..','.nnnnnnnn.','nnwwwnnnnn','nnwwwnnnnn','nnwwwnnnnn','nnnnnnnnnn','nnnnnnnwnn','nnnnnnwwnn','.nnnnnnnn.','..nnnnnn..'],
 'happy':['........','........','..nnnn..','.nnnnnn.','nnn..nnn','nn....nn','n......n','........','........'],
 'shut':['........','........','........','n......n','nn....nn','.nnnnnn.','..nnnn..','........','........'],
 'sad':['........','..nnnn..','.nnnnnn.','nnnnnnnn','nnnnwwnn','nnnnwwnn','nwnnnnnn','.nnnnnn.','..nnnn..'],
 'half':['........','........','nnnnnnnn','nnnnnnnn','nnwwnnnn','nnwwnnnn','.nnnnnn.','..nnnn..','........'],
 'mad':['nn......','nnnn....','.nnnnn..','nnnnnnn.','nnwwnnnn','nnwwnnnn','nnnnnnnn','.nnnnnn.','..nnnn..'],
 'star':['...yy...','...yy...','yyyyyyyy','.yywwyy.','..yyyy..','..yyyy..','.yyyyyy.','.yy..yy.','.y....y.'],
 'heart':['........','.rr..rr.','rrrrrrrr','rwwrrrrr','rwrrrrrr','.rrrrrr.','..rrrr..','...rr...','........'],
 'gt':['nn......','.nnn....','...nnn..','.....nnn','.....nnn','...nnn..','.nnn....','nn......','........'],
 'x':['n......n','nn....nn','.nn..nn.','..nnnn..','...nn...','..nnnn..','.nn..nn.','nn....nn','n......n'],
 'wide':['..nnnn..','.nwwwwn.','nwwwwwwn','nwwnnwwn','nwwnnwwn','nwwwwwwn','nwwwwwwn','.nwwwwn.','..nnnn..'],
 'up':['..nnnn..','.nwwnnn.','nnwwwnnn','nnnwwnnn','nnnnnnnn','nnnnnnnn','nnnnnwnn','.nnnnnn.','..nnnn..']}
MO={'cat':['n....n....n','nn..nnn..nn','.nnnn.nnnn.'],'smile':['n.........n','nn.......nn','.nnnnnnnnn.'],'open':['nnnnnnnnnnn','nrrrrrrrrrn','.nrrrrrrrn.','.nrrcccrrn.','..nncccnn..','....nnn....'],'big':['nnnnnnnnnnnnn','nwwwwwwwwwwwn','nrrrrrrrrrrrn','.nrrrrrrrrrn.','.nrrcccccrrn.','..nncccccnn..','....nnnnn....'],'o':['.nnn.','nrrrn','nrrrn','nrrrn','.nnn.'],'frown':['..nnnnnnn..','.nn.....nn.','nn.......nn'],'wob':['.nn...nn...','nnnn.nnnn.n','n..nnn..nnn'],'flat':['nnnnnnn'],'tiny':['nnnn'],'cry':['..nnnnnnn..','.nrrrrrrrn.','nrrrrrrrrrn','nrrcccccrrn','nnnnnnnnnnn'],'tongue':['n....n....n','nn..nnn..nn','.nnnncnnnn.','....ccc....','....ccc....','.....c.....'],'grit':['.nnnnnnnnn.','nwwnwwnwwwn','nnnnnnnnnnn','nwwnwwnwwwn','.nnnnnnnnn.'],'chew':['.nnn..nn...','n..nnnnnn..']}
def ear(cx,cy,r=9.4,s=1): z=L(); ball(z,cx,cy,r,r,['f1','f2']); z.out(); z.el(cx+.4,cy+1.4,r*.56,r*.58,'i1'); z.el(cx+.7,cy+2,r*.48,r*.47,'i2'); return z
def bear(hx_=0,hy=0,sq=0,fx=0,fy=0,e='open',er=None,m='cat',tilt=0,ears=(0,0),phones=True,body=True,bx=0,by=0,cheek=True,arms=(),front=(),hair=0,bsq=0,scarf=None):
    z=L(); cups=[]; cx,cy=39.5+hx_*.8,41+hy*.8+sq
    if body:
        b=L(); c=39.5+bx; t=64.5+by; ball(b,c,t+14+bsq,18+bsq,17-bsq,['f1','f1','f2'],2.4); b.a[min(79,round(t+16)):]=0; b.out(); b.el(c,t+17,8.6,13,'m1',clip=b.on&(b.a[...,0]!=RGB['o'][0])); b.el(c-.5,t+17.5,7.4,12.4,'m2',clip=b.on&(b.a[...,0]!=RGB['o'][0])); z.over(b)
    for a in arms: z.over(arm(*a))
    rx,ry=28.5+sq,24-sq; sh=lambda y: tilt*(60-y)/40
    for s in(-1,1): z.over(ear(cx+s*(rx-8)+sh(cy-ry),cy-ry+3+ears[0 if s<0 else 1],10.2,s))
    if phones:      # band over the head
        b=L(); k=(((XX-cx-sh(YY))/(rx+1.5))**2+((YY-cy)/(ry+3.8))**2<=1)&(((XX-cx-sh(YY))/(rx-1.5))**2+((YY-cy)/(ry+.4))**2>1)&(YY<cy-6)&(np.abs(XX-cx-sh(YY))<rx+3); b.m(k,'h2'); k2=k&(((XX-cx-sh(YY)+.6)/(rx+.6))**2+((YY-cy-1)/(ry+3.6))**2>.985)&(XX<cx+4); b.m(k2,'h4'); b.out(); z.over(b)
    h=L(); X=lambda y: cx+sh(y)
    for i,(c,dx,dy,k) in enumerate((('f0',0,0,1),('f1',-.4,-.7,.975),('f2',-1.2,-2,.92),('f3',-3.5,-5,.7))):
        h.m((np.abs((XX-cx-dx-sh(YY))/(rx*k*(1+.05*np.clip((YY-cy)/ry,-1,1))))**2.35+np.abs((YY-cy-dy)/(ry*k))**2.35)<=1,c)
    dith=((XX+YY)%2==0); f3=(h.a[...,0]==RGB['f3'][0])&h.on; inner=(np.abs((XX-cx+3.5-sh(YY))/(rx*.6))**2.3+np.abs((YY-cy+5)/(ry*.58))**2.3)<=1; DITH and h.m(f3&~inner&dith,'f2')
    h.out(); mask=h.on
    for (a,b_) in((-19,-13),(-18,-14),(-17,-15),(-16,-16),(-15,-16),(-20,-11),(-20,-10)): h.px(X(cy+b_)+a,cy+b_,'f4')
    # hair
    q=L()
    for k,(a,l) in enumerate(((-4,4),(-1,6),(2,5),(5,3))): 
        q.line([(X(cy-ry)+a,cy-ry+2),(X(cy-ry)+a+1.5+hair,cy-ry+2-l)],1,'f2')
    q.out(); q.a[(YY>cy-ry+1)&q.on&(q.a[...,0]==RGB['o'][0])]=0; z.over(q); z.over(h)
    F=X(cy+6)+fx; my=cy+10.5+fy; q=L(); q.el(F,my+.6,13,9.6,'m1',2.2); q.el(F-.5,my,12.2,8.8,'m2',2.2); q.el(F-2.5,my-2.6,6,3.2,'m3',2); q.a[~mask]=0; z.over(q)
    nx,ny=round(F),round(my-5.5); z.art(nx-4,ny,['.nnnnnn.','nnwnnnnn','nnnnnnnn','.nnnnnn.','...nn...']); 
    if m: R=MO[m]; z.art(round(F-len(R[0])/2+.5)-(0 if len(R[0])%2 else 0)-0,ny+5,R)
    ey=cy+1+fy*1.1-4; E=X(cy-2)+fx
    for s,k in((-1,e),(1,er or e)):
        if k: z.art(round(E+s*15-len(EYES[k][0])/2),round(ey),EYES[k],fl=(s>0 and k in('mad','gt','sad')))
    if cheek:
        for s in(-1,1): xx,yy=round(X(cy+6)+fx+s*20-2.5),round(cy+8+fy); z.art(xx,yy,['.ccc.','ccccc','.ccc.'])
    if phones:
        for s in(-1,1):
            q=L(); a=max(7.5,min(71.5,X(cy+1)+s*(rx+.5))); q.el(a,cy+1,5.8,11,'h2',2.4); q.el(a-.6,cy,4.8,9.6,'h3',2.3); q.el(a-1.8,cy-3,1.7,4.2,'h4',2); q.out(); z.over(q); cups.append(q)
    for a in front:
        a=list(a)
        if phones and abs(a[2]-39.5)>20 and a[3]<54: a[3]=11+(a[3]-20)*.5 if a[3]<45 else 60   # beside the ear or under the cup, never on it
        z.over(arm(*a)); [z.over(c) for c in cups if abs(a[2]-39.5)>20]
    return z
def arm(x0,y0,x1,y1,mx=None,my=None,pad=False,w=4.2):
    z=L(); mx=(x0+x1)/2 if mx is None else mx; my=(y0+y1)/2 if my is None else my; P=[((1-t)**2*x0+2*t*(1-t)*mx+t*t*x1,(1-t)**2*y0+2*t*(1-t)*my+t*t*y1) for t in np.linspace(0,1,14)]
    z.line([(a+.7,b+.9) for a,b in P],w+.5,'f1'); z.line(P,w-.4,'f2')
    if pad:
        ball(z,x1,y1,6.6,6.2,['f1','f2']); 
        for a in(-4.6,0,4.6): z.el(x1+a,y1-6+abs(a)*.28,2.5,2.6,'f2')
        z.out(); z.el(x1,y1+.6,3.2,2.6,'i2'); 
        for a in(-4.4,0,4.4): z.el(x1+a,y1-5.8+abs(a)*.28,1.2,1.3,'i2')
    else: z.el(x1,y1,5.8,5.4,'f1'); z.el(x1-.5,y1-.7,5.2,4.7,'f2'); z.el(x1-1.4,y1-1.8,2.8,2,'f3'); z.out(); z.rect(x1-2,y1+2.4,1,2.6,'f0'); z.rect(x1+1.5,y1+2.4,1,2.6,'f0')
    return z
CHIPS=[(-15,-14,3),(3,-19,2.6),(16,-9,2.8),(-20,2,2.4),(17,12,3),(-12,17,2.8),(5,19,2.4),(-4,-10,2)]
def cookie(cx=39.5,cy=36,r=25,e='open',er=None,m='cat',ang=0,sq=0,bites=(),ex=0,ey=0,cheek=True,chips=True,arms=None,legs=None,milk=0,dark=0,fy=0):
    z=L()
    if legs:
        q=L()
        for s,(a,b) in zip((-1,1),legs): q.line([(cx+s*9,cy+r-sq-4),(cx+s*9+a,71+b)],1.9,'k1'); q.el(cx+s*9+a+s*1.5,73.5+b,5,3,'h3'); q.el(cx+s*9+a+s*1.5-1,72.7+b,3,1.4,'h4')
        z.over(q.out())
    if arms:
        q=L()
        for s,(a,b) in zip((-1,1),arms): x0=cx+s*(r+sq-2); q.line([(x0,cy+4),(x0+a,cy+4+b)],1.8,'k1'); q.el(x0+a,cy+4+b,3.8,3.8,'w'); q.el(x0+a+.8,cy+4.8+b,2.6,2.6,'cr2'); q.el(x0+a-.4,cy+3.4+b,2.8,2.8,'w')
        z.over(q.out())
    q=L(); rx,ry=r+sq,r-sq; ball(q,cx,cy,rx,ry,['k1','k2','k3'],2.1); th=np.arctan2(YY-cy,XX-cx); d=np.hypot((XX-cx)/rx,(YY-cy)/ry); q.a[(d>.975+.018*np.sin(th*11+ang*3))]=0
    k3=(q.a[...,0]==RGB['k3'][0]); random.seed(3)
    for _ in range(26): a,b=random.uniform(0,6.28),random.uniform(.2,.88); x,y=cx+rx*b*math.cos(a+ang),cy+ry*b*math.sin(a+ang); q.px(x,y,'k2' if k3[min(79,max(0,round(y))),min(79,max(0,round(x)))] else 'k1')
    for x,y in((-16,-12),(-15,-14),(-14,-15),(-13,-16),(-17,-10),(-11,-17)): q.px(cx+x*r/25,cy+y*r/25,'k4')
    if chips:
        for x,y,w in CHIPS:
            X=(x*math.cos(ang)-y*math.sin(ang))*r/25; Y=(x*math.sin(ang)+y*math.cos(ang))*r/25; X=X*rx/r; Y=Y*ry/r; w*=r/25; on=q.on; q.el(cx+X,cy+Y,w+.4,w+.3,'b2',2.4,clip=on); q.el(cx+X-.3,cy+Y-.4,w-.4,w-.5,'b',2.4,clip=on); q.px(cx+X-w*.4,cy+Y-w*.5,'b3')
    for bx,by,br in bites:
        k=((XX-cx-bx)**2+(YY-cy-by)**2<=(br+1.6)**2)&q.on; q.m(k,'k2'); q.a[((XX-cx-bx)**2+(YY-cy-by)**2<=br**2)]=0
    q.out(); fx,fy0=cx+ex,cy+ey
    for s,k in((-1,e),(1,er or e)):
        if k: q.art(round(fx+s*10-len(EYES[k][0])/2),round(fy0-6),EYES[k],fl=(s>0 and k in('mad','gt','sad')))
    if m: R=MO[m]; q.art(round(fx-len(R[0])/2+.5),round(fy0+5),R)
    if cheek:
        for s in(-1,1): q.art(round(fx+s*16-2.5),round(fy0+4),['.ccc.','ccccc','.ccc.'])
    return z.over(q)
_f=None
def text(z,s,y,c='w',edge_='o',cx=40,size=1,x=None): z.words=getattr(z,'words',[])+[(s,y,c,cx,size)]; return z   # written at the very end, sharp
HEART=['..rrr...rrr..','.rrrrr.rrrrr.','rrcccrrrrrrrr','rrcwcrrrrrrrr','rrccrrrrrrrrr','rrrrrrrrrrrtt','.rrrrrrrrrtt.','..rrrrrrrtt..','...rrrrrtt...','....rrrtt....','.....rtt.....','......t......']
def heart(z,x,y,s=1):
    q=L(); q.art(x,y,[r.replace('t','T') for r in HEART] if s else ['.rr.rr.','rcrrrrr','rrrrrrr','.rrrrT.','..rrT..','...T...'],{'r':'r','c':'h4','w':'w','T':'t1'}); return z.over(q.out())
NOTE=['...hhhhhh','...hhhhhh','...h....h','...h....h','...h....h','.hhh..hhh','hhhh.hhhh','.hh...hh.']
def note(z,x,y,c='h3',one=False):
    q=L(); q.art(x,y,['..hh.','..hhh','..h.h','..h..','hhh..','hhh..','.h...'] if one else NOTE,{'h':c}); return z.over(q.out())
U=7; PAD=20   # every point of the 40 × 40 drawing is 7 × 7 in the picture, with room around it for the edge
def disk(r): n=int(math.ceil(r)); y,x=np.mgrid[-n:n+1,-n:n+1]; return ((x*x+y*y)<=r*r+.5).astype(np.uint8)
def soft(m,r=0.,up=4):   # a mask at 4 × the size: grown by r, then brought down with clean, see-through edges
    import cv2
    d=cv2.distanceTransform((m==0).astype(np.uint8),cv2.DIST_L2,5); return cv2.resize((np.clip(r*up-d+.5,0,1) if r else m.astype(np.float32)).astype(np.float32),(320,320),interpolation=cv2.INTER_AREA)
def words_(W,up=4):   # the letters: colour, dark line around them, and the holes in o, g, d, p, a really are holes
    import cv2; from PIL import ImageFont,ImageDraw
    fills=[]; allm=np.zeros((320*up,320*up),np.uint8); holes=allm.copy()
    for s,y,c,cx,size in W:
        px=(54 if size==1 else 98)*up; F=ImageFont.truetype(FONT,px); track=2.2*up; ws=[F.getlength(ch) for ch in s]; w=sum(ws)+track*(len(s)-1); m0=17*up
        x=max(m0,min(320*up-m0-w,(PAD+cx*U/2)*up-w/2)); d0=ImageDraw.Draw(Image.new('L',(1,1))); bb=d0.textbbox((0,0),s,font=F); h=bb[3]-bb[1]; Y=max(m0,min(320*up-m0-h,(PAD+y*U/2)*up-4*up)); im=Image.new('L',(320*up,320*up)); d=ImageDraw.Draw(im)
        for ch,a in zip(s,ws): d.text((x,Y-bb[1]),ch,font=F,fill=255); x+=a+track
        m=(np.array(im)>127).astype(np.uint8); cs,hr=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); h_=np.zeros_like(m)
        for q,k in zip(cs,hr[0] if hr is not None else []):
            if k[3]>=0: cv2.drawContours(h_,[q],-1,1,-1)
        h_&=1-m; h_=cv2.dilate(h_,disk(1.1*up)); m&=1-h_; fills.append((m,c)); allm|=m; holes|=h_
    return fills,allm,holes
def finish(f,loose=60):
    """a clean cut-out sticker: crisp points inside, one smooth white edge around, thick round letters with open middles"""
    import cv2; up=4
    a=f.a[::2,::2]; on=(a[...,3]>0).astype(np.uint8); n,lab,st_,_c=cv2.connectedComponentsWithStats(on,connectivity=8); big_=np.isin(lab,[k for k in range(1,n) if st_[k,4]>=loose]); small=(on>0)&~big_
    def full(m): z=np.zeros((320*up,320*up),np.uint8); q=m.astype(np.uint8).repeat(U*up,0).repeat(U*up,1); z[PAD*up:PAD*up+q.shape[0],PAD*up:PAD*up+q.shape[1]]=q; return z
    W=getattr(f,'words',[]); fills,letters,holes=words_(W,up) if W else ([],None,None)
    body=full(big_); dark=None
    if W: dark=(cv2.distanceTransform((letters==0).astype(np.uint8),cv2.DIST_L2,5)<=6.5*up).astype(np.uint8); body|=dark
    r=9; k2=cv2.resize(body,(640,640),interpolation=cv2.INTER_NEAREST); p=cv2.copyMakeBorder(k2,60,60,60,60,cv2.BORDER_CONSTANT,value=0)
    p=cv2.morphologyEx(p,cv2.MORPH_CLOSE,disk(22)); g=cv2.dilate(p,disk(2*r)); g=cv2.GaussianBlur(g.astype(np.float32),(0,0),11); g=np.maximum(np.clip((g-.5)*14+.5,0,1),cv2.GaussianBlur(cv2.dilate(p,disk(9)).astype(np.float32),(0,0),1.2)); edge_=cv2.resize(g[60:-60,60:-60],(320,320),interpolation=cv2.INTER_AREA)   # the steps of the points disappear in one soft line
    img=np.zeros((320,320,3),np.float32); al=np.zeros((320,320),np.float32)
    def lay(col,m):
        nonlocal img,al
        o=m+al*(1-m); img=np.where(o[...,None]>0,(np.asarray(col,np.float32)*m[...,None]+img*(al*(1-m))[...,None])/np.maximum(o,1e-6)[...,None],img); al=o
    lay((255,255,255),edge_)
    if small.any(): lay((255,255,255),soft(full(small),2.5,up))
    art=np.zeros((320,320,3),np.float32); q=a[...,:3].repeat(U,0).repeat(U,1); art[PAD:PAD+280,PAD:PAD+280]=q; lay(art,full(on).reshape(320,up,320,up).mean((1,3)).astype(np.float32))
    if W:
        lay(hx(C['o']),soft(letters,6.5,up))
        for m,c in fills: lay(hx(C[c]) if c in C else hx(c),soft(m,0,up))
        al=al*(1-soft(holes,0,up))
    return Image.fromarray(np.dstack([img.clip(0,255),al*255]).round().astype(np.uint8),'RGBA')
FONT='/home/claude/bear/bot/assets/cards/Fredoka_700Bold.ttf'
def save(name,frames,ms):
    ims=[finish(f) for f in frames]; ms=ms if isinstance(ms,list) else [ms]*len(ims); p=f'/home/claude/cards/st/{name}.png'; q=Image.new('RGBA',(320,320*len(ims))); [q.paste(i,(0,320*k)) for k,i in enumerate(ims)]
    z=np.array(q); z[...,3]=(z[...,3]/17.).round()*17; z[z[...,3]==0]=0; pal=Image.fromarray(z,'RGBA'); ims=[pal.crop((0,320*k,320,320*k+320)) for k in range(len(ims))]
    ims[0].save(p,save_all=True,append_images=ims[1:],duration=ms,loop=0,disposal=1,blend=0); np.save(f'/home/claude/cards/st/_{name}.npy',np.array([np.array(i.resize((160,160),Image.BOX)) for i in ims]))
