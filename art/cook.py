from kit import *
import random
RGB.update({k:tuple(int(v[i:i+2],16) for i in(0,2,4)) for k,v in dict(n1='f0b46c',n2='d9954e',n3='b06f35',nh='ffd9a0',b1='6a4a40',b2='4f342f',b3='38221f',d1='fbe6bd',d2='ecca92',d3='cfa468',g1='c9793f',g2='a95d2c',g3='84431f',mk='f7fbff',mk2='cfe0ee',gl='bfe3f5',gl2='8cbcd8').items()})
PAL=dict(cookie=('n1','n2','n3','nh'),burnt=('b1','b2','b3','a'),dough=('d1','d2','d3','w'),ginger=('g1','g2','g3','n1'))
CH=((-7,-8),(3,-10),(9,-3),(-11,1),(9,7),(-7,9),(2,10))
def disc(cx,cy,r,pal='cookie',ang=0,sq=0,bites=(),chips=True,mask=None):
    a,b,c,h=PAL[pal]; q=G(); rx,ry=r+sq,r-sq
    q.ell(cx,cy,rx,ry,c,2.1); q.ell(cx-.5,cy-.7,rx-.7,ry-.8,b,2.1); q.ell(cx-1.2,cy-1.6,rx-2,ry-2.3,a,2.1)
    k=r/13.5
    for x,y in((-8,-5),(-7,-7),(-8,-6),(-6,-8)): q.put(round(cx+x*k),round(cy+y*k),h) if q.g[min(39,max(0,round(cy+y*k))),min(39,max(0,round(cx+x*k)))]==a else None
    if chips:
        for x,y in CH:
            X=(x*math.cos(ang)-y*math.sin(ang))*k; Y=(x*math.sin(ang)+y*math.cos(ang))*k; X,Y=round(cx+X),round(cy+Y); w=3 if r>9 else 2
            for i in range(w):
                for j in range(w):
                    if w==3 and i==2 and j==2: continue
                    if 0<=X+i<N and 0<=Y+j<N and q.g[Y+j,X+i]!='': q.g[Y+j,X+i]='f'
            if 0<=X<N and 0<=Y<N and q.g[Y,X]=='f': q.g[Y,X]='B'
    for bx,by,br in bites:
        for y in range(N):
            for x in range(N):
                if (x-cx-bx*k)**2+(y-cy-by*k)**2<=(br*k)**2: q.g[y,x]=''
    return q
def face(q,cx,cy,e='bead',m='cat',b=None,er=None,ch=True,ex=0,ey=0):
    dx,dy=round(cx-19.5),round(cy-19.5); a=E_[e] if e else None
    if ch:
        for x in(9,10,28,29): q.put(x+dx+(1 if x<20 else -1),24+dy,'x')
    for s,k in((-1,e),(1,er or e)):
        if k: a=E_[k]; a=[r.replace('d','n').replace('e','B') for r in a]; w=len(a[0]); q.art(13-w//2+dx+ex+(0 if s<0 else 13),18-len(a)//2+dy+ey,a,flip=(s>0 and k in FLIP))
    if m: X,Y,R=M_[m]; q.art(X+dx+ex,Y-3+dy+ey,R)
    if b: 
        for s,x in((-1,11),(1,25)): q.art(x+dx+ex,12+dy+ey,[r.replace('d','B') for r in B_[b]],s>0)
    return q
def limb(z,x0,y0,x1,y1,c='n3'):
    for k in range(24): t=k/23; X,Y=round(x0+(x1-x0)*t),round(y0+(y1-y0)*t); z.put(X,Y,c); z.put(X+1,Y,c)
def ck(e='bead',m='cat',b=None,cx=19.5,cy=17.5,r=13,pal='cookie',ang=0,sq=0,bites=(),legs=((0,0),(0,0)),arms=((-3,4),(3,4)),er=None,ch=True,ex=0,ey=0,chips=True,gap=0,top=None):
    z=G(); gy=36
    if legs:
        for s,(lx,ly) in zip((-1,1),legs):
            x0=cx+s*5; limb(z,x0,cy+r-sq-2,x0+lx,gy+ly); X=round(x0+lx); z.art(X-(2 if s<0 else 0),round(gy+ly)+1,['pppp','PPPP'])
    if arms:
        for s,(ax,ay) in zip((-1,1),arms):
            if (ax,ay)==(None,None): continue
            x0=cx+s*(r+sq-1); limb(z,x0,cy+2,x0+ax,cy+2+ay); X,Y=round(x0+ax),round(cy+2+ay); z.art(X-1,Y-1,['ww.','www','wwl'])
    z.out(); q=disc(cx,cy,r,pal,ang,sq,bites,chips); q.out(); face(q,cx,cy,e,m,b,er,ch,ex,ey); 
    if top: q.over(top)
    return z.over(q)
def shape(rows,x,y,o=True): q=G(); q.art(x,y,rows); return q.out() if o else q
def glass(level=14,x0=6,x1=33,y0=8,front=True):
    q=G()
    for y in range(y0,39):
        i=(y-y0)//10
        for x in range(x0+i,x1-i+1): q.g[y,x]='mk' if y>=level else ''
        q.g[y,x0+i]='gl'; q.g[y,x1-i]='gl2'
        if y>=level: q.g[y,x1-i-1]='mk2'; q.g[y,x1-i-2]='mk2'
    for x in range(x0+3,x1-2): q.g[38,x]='gl2'
    m=q.g.copy()
    for y in range(y0,39):
        i=(y-y0)//10
        for x in(x0+i-1,x1-i+1): q.put(x,y,'o')
    for x in range(x0+2,x1-1): q.put(x,39,'o')
    return q
