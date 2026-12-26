from base import *
import base
WW,TAPER,EXP,EX,ER=11.3,-.11,2.25,4.9,3.1
RGB.update({k:tuple(int(v[i:i+2],16) for i in(0,2,4)) for k,v in dict(o='24110f',a1='955a3d',a2='774433',a3='56302a',ah='b87a50',d1='f7dcb4',d2='e2b988',d3='c08f68',br='f0b878',E1='fffaf2',E2='d9cfd8',in1='e88aa6',in2='b85a80',tn='ff8fae',tn2='e0607f',bl='e8798a',ck1='e6ab62',ck2='c98646',ck3='9c5d36',ckh='f7cd8c',cd='4a2620',cdh='7a4636').items()})
P.update({'1':'a1','2':'a2','3':'a3','4':'ah','5':'d1','6':'d2','7':'d3','n':'k','W':'E1','q':'E2','T':'tn','U':'tn2','u':'br'})
def bear(dx=0,dy=0,sq=0,ear=0,flop=0,red=0,tuft=0):
    """chunky, wider at the bottom. sq: flatter (+) or taller (-)"""
    p=Px(); cx=15.5+dx; b=28.6+dy; w=WW+sq*.8; h=10.4-sq*.7
    # ears: small, far apart; his left one is chewed
    for s in(-1,1):
        ex=cx+s*8.3; ey=b-h*2+1.6+ear+(flop if s>0 else 0)
        p.ell(ex,ey,3.9,3.9,'a2' if s>0 else 'a1'); p.ell(ex+.2,ey+.9,2,2.1,'in2'); p.ell(ex+.5,ey+1.3,1.2,1.4,'in1')
        if s>0:
            for x,y in((2,-4),(3,-3),(3,-2),(2,-3),(4,-2),(4,-3)): 
                X,Y=int(round(ex+x)),int(round(ey+y)); 
                if 0<=X<N and 0<=Y<N: p.g[Y,X]=''
    cy=b-h
    def blob(ox,oy,k,c):
        for y in range(N):
            for x in range(N):
                t=(y-(cy+oy))/(h-k)
                if abs(t)<=1:
                    ww=(w-k)*(1-abs(t)**EXP)**(1/EXP)*(1+TAPER*t)
                    if abs(x-(cx+ox))<=ww: p.g[y,x]=c
    blob(0,0,0,'a3'); blob(-.5,-.7,.7,'a2'); blob(-1.2,-1.5,1.9,'a1')
    for y in range(N):   # no single-pixel bumps at the cheeks
        for x in(0,N-1):
            pass
    for side in(0,1):
        ys=[y for y in range(N) if (p.g[y]!='').any() and y>cy-3]; e=[(p.g[y]!='').nonzero()[0][0 if side==0 else -1] for y in ys]
        far=min(e) if side==0 else max(e); 
        if e.count(far)<4:
            for y,v in zip(ys,e):
                if v==far: p.g[y,v]=''
    for x,y in((-6,-6),(-5,-7),(-7,-5),(-7,-4)): p.put(int(cx+x),int(round(cy+y)),'ah')
    top=int(round(cy-h)); X=int(cx)+tuft                       # scruffy hair
    p.art(X-2,top-3,['...1.','1.11.','.1112','..112'],P)
    if red:
        for y in range(N):
            for x in range(N):
                if y<cy-h+red and p.g[y,x] in('a1','a2','a3','ah'): p.g[y,x]={'a1':'r','ah':'rh','a2':'r2','a3':'r2'}[p.g[y,x]]
    p.c=(cx,cy,b,h); return p
def snout(p,mouth='smile',oy=0):
    cx,cy,b,h=p.c; x=int(cx-.5); y=int(round(b-8.4))+oy
    p.ell(cx,y+3.4,6.1,4.3,'d2',e=2.2); p.ell(cx-.4,y+3,5.5,3.6,'d1',e=2.2)
    p.art(x-2,y-2,['nnnnnn','nWqnnn','.nnnn.','..nn..'],P)
    M={'smile':(-4,1,['n........n','.n..nn..n.','..nn..nnW.']),'grin':(-5,1,['nnnnnnnnnnnn','nWWnWWnWWnWn','.nWnWWnWWnn.','..nnnnnnnn..']),'laugh':(-4,1,['nnnnnnnnnn','nWWnRRRnWn','nRRRRRRRRn','.nRTTTTRn.','..nTTTTn..','...nnnn...']),'flat':(-3,3,['nnnnnnnn']),'smirk':(-3,1,['.......n','......n.','nnnnnn..','....W...']),'pout':(-3,2,['..nnnn..','.n....n.','..TTTT..']),'sob':(-4,1,['..nnnnnn..','.nRRRRRRn.','nRRRRRRRRn','nRTTTTTTRn','.nnnnnnnn.']),'jaw':(-3,1,['.nnnnnn.','nWWnnWWn','nRRRRRRn','nRRRRRRn','nRTTTTRn','nTTTTTTn','.nnnnnn.']),'derp':(-3,1,['n......n','.nnnnnn.','..nTTUn.','...TTU..','...TTU..','....T...']),'rage':(-5,1,['nnnnnnnnnnnn','nWnWWnWWnWWn','nnRRRRRRRRnn','nWnWWnWWnWWn','.nnnnnnnnnn.']),'chew1':(-3,2,['.nnnnnn.','n......n']),'chew2':(-3,3,['.nnnn...','n...nn..']),'o':(-1,2,['.nn.','nRRn','nRRn','.nn.']),'kiss':(0,2,['nn.','..n','nn.','..n','nn.']),'drool':(-3,1,['n......n','.nnnnnn.','...nRn..','...TTb..','.....b..','....iB..']),'wob':(-4,2,['.nn..nn..n','n..nn..nn.'])}
    a,c,r=M[mouth]; p.art(x+a+(0 if a!=-1 else 0),y+1+c,r,P)
def eye(p,s,kind='open',px=0,py=0,r=ER,lid=0,pup=3,oy=0):
    cx,cy,b,h=p.c; ex=cx+s*EX; ey=b-12.2+oy
    X=int(round(ex-.5)); Y=int(round(ey))
    if kind=='open':
        p.ell(ex,ey,r+.9,r+.9,'a3'); p.ell(ex,ey,r,r,'E1'); 
        if pup:
            for y in range(pup):
                for x in range(pup):
                    if pup>=5 and (x in(0,pup-1)) and (y in(0,pup-1)): continue
                    p.put(int(round(ex-pup/2+.5+px))+x,int(round(ey-pup/2+.5+py))+y,'k')
            X0,Y0=int(round(ex-pup/2+.5+px)),int(round(ey-pup/2+.5+py))
            for a,c in {3:[(0,0)],4:[(0,0),(1,0),(0,1)],5:[(1,1),(2,1),(1,2),(2,2)]}.get(pup,[]): p.put(X0+a,Y0+c,'E1')
        for k in range(lid):
            yy=int(round(ey-r+.4))+k
            for x in range(int(ex-r-1),int(ex+r+2)):
                if 0<=yy<N and 0<=x<N and p.g[yy,x] in('E1','k'): p.g[yy,x]='a2' if k<lid-1 else 'k'
    else:
        R={'happy':['..nnn..','.nnnnn.','nn...nn'],'shut':['nn...nn','.nnnnn.','..nnn..'],'gt':['nn....','.nnn..','...nnn','.nnn..','nn....'],'heart':['.rr.rr.','rHHrrrr','rHrrrrR','rrrrrrR','.rrrrR.','..rrR..','...R...'],'x':['nn..nn','.nnnn.','..nn..','.nnnn.','nn..nn'],'line':['nnnnnn'],'star':['...y...','..yyy..','yyyyyyY','.yyyyY.','.yyYyY.','.Y...Y.']}[kind]
        p.art(X-len(R[0])//2+1,Y-len(R)//2,R,P,flip=(s>0 and kind=='gt'))
def brow(p,s,kind,oy=0):
    cx,cy,b,h=p.c; R={'up':['.uuu.','uu.uu'],'mad':['uu...','.uuu.','...uu'],'sad':['...uu','.uuu.','uu...'],'flat':['uuuuu'],'high':['..uu.','uuu.u']}[kind]
    x=int(cx+s*5.4)-2+(1 if s>0 else 0); p.art(x,int(round(b-18.6))+oy,R,P,flip=(s>0))
def blush(p,c='bl'):
    cx,cy,b,h=p.c
    for s in(-1,1):
        for y,l in((0,2),(1,2)):
            for k in range(l): p.put(int(cx+s*8.3)+k-1+(1 if s>0 else 0),int(round(b-7.5))+y,c)
def mk(L=None,R=None,mouth='smile',brows=None,bl=True,**h):
    p=bear(**h); 
    if bl: blush(p)
    snout(p,mouth); L=L or {}; R=R if R is not None else L
    eye(p,-1,**L); eye(p,1,**R)
    if brows: brow(p,-1,brows if isinstance(brows,str) else brows[0]); brow(p,1,brows if isinstance(brows,str) else brows[1])
    return p
def item(rows,x,y,flip=False):
    q=Px(); q.art(x,y,rows,P,flip); q.outline(); return q
def paw(x,y,flip=False): return item(['.1114.','111112','111122','211223','.2233.'],x,y,not flip)
def fin(p,*t):
    g=p.g
    for _ in range(2):
        for y in range(N):
            for x in range(N):
                if g[y,x]!='' and sum(0<=x+a<N and 0<=y+b<N and g[y+b,x+a]!='' for a,b in((1,0),(-1,0),(0,1),(0,-1)))<(1 if y<12 else 2): g[y,x]=''
    p.outline()
    for q in t: p.over(q)
    return p
def tilt(p,k):  # lean: k pixels at the top, 0 at the bottom
    q=Px()
    for y in range(N):
        d=int(round(k*(28-y)/20))
        for x in range(N):
            if 0<=x-d<N: q.g[y,x]=p.g[y,x-d]
    return q
def shift(p,dx,dy):
    q=Px(); q.over(p,dx,dy); return q
# ---- the cookie ----
def cookie(cx=15.5,cy=15.5,r=10.5,eyes='open',px=0,py=0,mouth='smile',bites=(),legs=None,arms=None,sq=0,brows=None,out=True):
    p=Px(); rx,ry=r+sq*.7,r-sq*.7
    p.ell(cx,cy,rx,ry,'ck3'); p.ell(cx-.4,cy-.6,rx-.5,ry-.6,'ck2'); p.ell(cx-.9,cy-1.2,rx-1.5,ry-1.6,'ck1')
    k=r/10.5
    for x,y in((-5,-6),(-6,-5),(-7,-4),(-4,-7)): p.put(int(cx+x*k),int(cy+y*k),'ckh')
    for x,y in((2,-7),(7,-2),(-8,2),(6,5),(-5,6),(1,8)):
        X,Y=int(cx+x*k),int(cy+y*k); s=3 if r>8 else 2
        for a in range(s):
            for b in range(s):
                if not(s==3 and a==2 and b==2): p.put(X+a,Y+b,'cd')
        p.put(X,Y,'cdh')
    for bx,by,br in bites:
        for y in range(N):
            for x in range(N):
                if (x-bx)**2+(y-by)**2<=br*br: p.g[y,x]=''
    ex=3.6*k; ey=cy-1.2*k; er=2.9*k
    for s in(-1,1):
        X=cx+s*ex
        if eyes in('open','scared'): 
            p.ell(X,ey,er+.2,er+.2,'E1'); w=2 if eyes=='open' and r>8 else 1
            for a in range(w):
                for b in range(w+(1 if w==2 else 0)): p.put(int(round(X-w/2+.5+px))+a,int(round(ey-w/2+py))+b,'k')
        elif eyes=='x': p.art(int(X-1.5),int(ey-1),['n..n','.nn.','.nn.','n..n'],P)
        elif eyes=='happy': p.art(int(X-1.5),int(ey-1),['.nn.','n..n'],P)
        elif eyes=='half': p.ell(X,ey,er+.2,er+.2,'E1'); [p.put(x,y,'ck2') for x in range(int(X-4),int(X+5)) for y in range(int(ey-4),int(ey)) if p.g[y,x]=='E1']; [p.put(x,int(ey),'k') for x in range(int(X-2),int(X+3))]; p.art(int(X-.5+px),int(ey)+1,['nn'],P)
    M={'smile':['n....n','.nnnn.'],'big':['nnnnnn','nRRRRn','.nTTn.'],'scream':['.nnnn.','nRRRRn','nRTTRn','.nnnn.'],'wob':['.nn.n.','n..n.n'],'flat':['nnnn'],'tongue':['nnnnn','..TT.','..TU.'],'o':['.nn.','nRRn','.nn.'],'ts':['nn'] }[mouth]
    p.art(int(round(cx-len(M[0])/2+.5)),int(round(cy+2.6*k)),M,P)
    if brows=='worry': p.art(int(cx-6*k),int(cy-6.3*k),['..nn','nn..'],P); p.art(int(cx+3*k),int(cy-6.3*k),['nn..','..nn'],P)
    if brows=='mad': p.art(int(cx-6*k),int(cy-6*k),['nn..','..nn'],P); p.art(int(cx+3*k),int(cy-6*k),['..nn','nn..'],P)
    if out: p.outline()
    if legs is not None:
        q=Px(); y0=int(cy+ry)
        for s,(lx,ly) in zip((-1,1),legs):
            x0=int(cx+s*4)
            for t in range(4): q.put(int(round(x0+lx*t/3)),int(round(y0+1+min(t,3)+ly*t/3)),'ck2')
            X=int(round(x0+lx)); Y=int(round(y0+4+ly)); q.art(X-(2 if s<0 else 0),Y,['CCC'],dict(C='ck1'))
        q.over(p); p=q
    if arms is not None:
        for s,(ax,ay) in zip((-1,1),arms):
            x0=cx+s*(rx+.3); y0=cy+1
            for t in range(17): p.put(int(round(x0+ax*t/16)),int(round(y0+ay*t/16)),'ck2')
    return p

def palm(x,y): return item(['.4.4.4.','4T4T4T4','1444441','14TTT41','.1TTT1.','..111..'],x,y)
