from more import *
def meadow(t):
    c=Cv(W,H); c.grad(0,0,W,68,'8fc9ee','ffe3d0',5); 
    for x,y,s in((30,14,1),(120,9,.8),(196,18,1.1)):
        X=(x+t//3)%(W+30)-15
        for a,b,r in((0,0,7),(8,2,6),(-8,2,5),(3,-4,5)): c.ell(X+a*s,y+b*s,r*s,r*s*.62,'ffffff')
    c.ell(40,76,70,24,'a9d3a4'); c.ell(180,80,90,28,'9cc99a'); c.rect(0,66,W,30,'8cbf8c'); c.rect(0,66,W,1,'b9dfae')
    random.seed(6)
    for i in range(36): x,y=random.randrange(W),random.randrange(70,95); c.rect(x,y,1,2,'74a878'); c.put(x+1,y+1,'74a878')
    for i in range(12): x,y=random.randrange(W),random.randrange(70,94); q=('ffffff','ff94bf','ffd98a')[i%3]; [c.put(x+a,y+b,q) for a,b in((1,0),(-1,0),(0,1),(0,-1))]; c.put(x,y,'e0a94a')
    return c
class Film:
    def __init__(s): s.b=[];s.f=[];s.ms=[];s.a=[];s.c=[]
    def add(s,bg,A,B,m=90,front=None,back=None):
        b=bg; front=front or Cv(W,H)
        if back: b.over(back)
        for (x,y,k,arms,hop),L in((A,s.a),(B,s.c)): 
            q,cy=cooky(k,False,arms,0); 
            if 60<y+38-hop: pass
            shadow(b,round(x),y+38,11) if y+39<H else 0; b.spr(q,round(x)-20,round(y-hop)); L.append([round(x)-.5,round(y-hop)+cy,11.6])
        s.b.append(b); s.f.append(front); s.ms.append(m)
    def bake(s,name,text,**k): bake(name,s.b,s.f,s.ms,dict(frontLast=True,face=dict(at=s.a),face2=dict(at=s.c),text=text,**k))
E_=list(hx('33191a')); LINE=[TX('line',120,15,'fff8ee','bold',226,edge=E_)]
IDLE=((-3,3),(3,3)); UPR=((-3,3),(4,-9)); UPL=((-4,-9),(3,3)); OUTR=((-3,3),(9,-2)); OUTL=((-9,-2),(3,3)); BOTH=((-4,-9),(4,-9))
def glove(c,x,y): c.art(round(x)-2,round(y)-2,['.www.','wwwww','wwwwl','.wll.'],{'w':'ffffff','l':'ecdcd6'})
def reach(f,x0,y0,x1,y1): o=Cv(W,H); o.line(x0,y0,x1,y1,'b06f35',2); o.ell(x1,y1,3,3,'ffffff'); o.outline(); o.ell(x1+.6,y1+.8,1.6,1.6,'ecdcd6'); f.over(o)
def hug():
    F=Film(); Y=52
    def hearts(k):
        f=Cv(W,H); [heart(f,round(x+2*math.sin(k*.7+o)),round(48-((k*3+o*9)%27)),i%2) for i,(x,o) in enumerate(((112,0),(124,1),(104,2)))]; return f
    F.add(meadow(0),(108,Y,0,OUTR,0),(130,Y,0,OUTL,0),2800,hearts(3))
    for k in range(4): F.add(meadow(k),(60,Y,0,IDLE if k%2 else UPR,0),(180,Y,0,IDLE if k%2 else UPL,0),130)
    for k in range(1,7): p=(k/6)**1.4; F.add(meadow(4+k),(60+48*p,Y,k,OUTR,[0,3][k%2]),(180-50*p,Y,k,OUTL,[0,3][k%2]),70)
    for k in range(14): a=[0,1,1,0,-1,-1][k%6]; F.add(meadow(11+k),(109+a-(k<2),Y,0,OUTR,0),(129+a+(k<2),Y,0,OUTL,0),100,hearts(k))
    F.bake('pair_hug',LINE)
def pat():
    F=Film(); Y=53
    def fr(k,d,m): f=Cv(W,H); reach(f,98,Y+15,122,Y-1+d); k>=0 and k%8<6 and heart(f,140+round(2*math.sin(k)),50-(k%8)*3,k%2); return f
    F.add(meadow(0),(88,Y-3,0,IDLE,0),(127,Y,0,IDLE,0),2600,fr(2,0,0))
    for k in range(18): d=[0,-4,-6,-3][k%4]; F.add(meadow(k),(88,Y-3,0,IDLE,0),(127,Y+(1 if d==0 else 0),0,IDLE,0),85,fr(k,d,0))
    F.bake('pair_pat',LINE)
def boop():
    F=Film(); Y=53
    def fr(p,k): 
        f=Cv(W,H); reach(f,94,Y+17,94+36*p,Y+18)
        if p>=1: f.art(145,40-(k%2),['y...y...y','.y..y..y.','...','yy.....yy'],{'y':'ffd98a'}); word_(f)
        return f
    def word_(f): 
        for x,y in((126,40),(148,36),(152,56)): f.art(x,y,['.w.','www','.w.'],{'w':'ffffff'})
    F.add(meadow(0),(82,Y,0,IDLE,0),(142,Y,0,BOTH,0),2600,fr(1,0))
    for k in range(4): F.add(meadow(k),(82,Y,0,IDLE,0),(142,Y,0,IDLE,0),120)
    for k in range(5): F.add(meadow(4+k),(82,Y,0,IDLE,0),(142,Y,0,IDLE,0),90,fr((k+1)/6,0))
    for k in range(7): F.add(meadow(9+k),(82,Y,0,IDLE,0),(142+(k<2)*2,Y,0,BOTH,[2,4,3,1,0,0,0][k]),95,fr(1,k))
    F.bake('pair_boop',LINE)
def slap():
    F=Film(); Y=53
    def pillow(f,x,y,a):
        o=Cv(W,H); co,si=math.cos(a),math.sin(a)
        for j in range(-12,13):
            for i in range(-15,16):
                u,v=i*co+j*si,j*co-i*si
                if abs(u/11)**3+abs(v/7.5)**3<=1: o.put(x+i,y+j,'ffdbe6' if v<2 else 'e9b9c8'); 
        o.outline(); f.over(o); heart(f,round(x)-3,round(y)-3,1)
    def feath(f,k,n=12):
        random.seed(5)
        for i in range(n): a,b=random.uniform(-1,1),random.uniform(.3,1); x=134+a*(6+k*4); y=54-b*(k*4)+k*k*.42; y<92 and f.rect(x,y,3 if (i+k)%2 else 2,1 if (i+k)%2 else 2,'ffffff')
    A0=(3,-9)
    def fr(a,x,y,k=None): f=Cv(W,H); pillow(f,x,y,a); k is not None and feath(f,k); return f
    F.add(meadow(0),(92,Y,0,OUTR,0),(146,Y,0,BOTH,2),2600,fr(.3,118,Y+12,3))
    for k in range(4): F.add(meadow(k),(80,Y,0,UPL,0),(136,Y,0,IDLE,0),110,fr(-.9,62,Y-2+(k%2)))
    for k,(x,y,a) in enumerate(((74,38,-.4),(98,42,0),(114,58,.3))): F.add(meadow(4+k),(84+k*3,Y,0,BOTH,0),(136,Y,0,IDLE,0),50,fr(a,x,y))
    for k in range(10): F.add(meadow(7+k),(92,Y,0,OUTR,0),(136+min(k,4)*3,Y,0,BOTH if k<7 else IDLE,[3,6,7,5,2,0,0,0,0,0][k]),85,fr(.3,118-min(k,3),Y+12,k))
    F.bake('pair_slap',LINE)
def ship(good):
    F=Film(); Y=34
    def bg(t):
        c=Cv(W,H)
        if good: c.grad(0,0,W,H,'3b2a6a','e27a9c',6); stars(c,t,40,3,50); c.ell(120,40,30,30,'fff1c2'); c.ell(108,30,5,4,'f3dfa6'); c.ell(133,48,6,5,'f3dfa6'); c.ell(125,26,3,2.4,'f3dfa6')
        else:
            c.grad(0,0,W,H,'3a4256','6d7790',5); 
            for x,y in((40,8),(90,5),(140,9),(200,6)): c.ell(x,y,30,10,'59627a')
            random.seed(8)
            for i in range(46): x=random.randrange(W); y=(random.randrange(H)+t*9)%H; c.rect(x-y//12,y,1,4,'a9bcd8')
        c.rect(0,72,W,24,'2f1c2a'); c.rect(0,72,W,1,'33191a'); return c
    def fr(t,gap,m,arA,arB,hopA=0,hopB=0,fill=1):
        b=bg(t); f=Cv(W,H); o=Cv(W,H); o.rect(48,77,144,12,'3a2230'); o.outline('1c0f18'); b.over(o); b.rect(49,78,142,10,'1c0f18')
        if good and fill>=1: [heart(f,round(x+2*math.sin(t*.6+i)),round(44-((t*3+i*11)%33)),i%2) for i,x in enumerate((116,106,128))]
        if not good and fill>=1:
            for d,rw in((-2,['.##.','#o##','###.','.###','..#.','...#']),(3,['##.','###','.##','##.','#..','...'])): h_=Cv(W,H); h_.art(116+d+(3 if d>0 else 0),24+(d>0),rw,{'#':'f0568c','o':'ffd6e6'}); h_.outline(); f.over(h_)
        F.add(b,(120-gap,Y,0,arA,hopA),(120+gap,Y,0,arB,hopB),m,f); ba.append(fill)
    ba=[]
    if good:
        fr(0,14,3000,OUTR,OUTL)
        for k in range(10): fr(k+1,44-k*3,95,UPR if k%2 else IDLE,UPL if k%2 else IDLE,[0,2][k%2],[0,2][k%2],(k+1)/11)
        for k in range(12): fr(11+k,14,95,OUTR,OUTL,[0,1,2,1][k%4],[0,1,2,1][k%4])
    else:
        fr(0,44,3000,IDLE,IDLE)
        for k in range(10): fr(k+1,20+k*2.4,95,IDLE,IDLE,0,0,(k+1)/11)
        for k in range(12): fr(11+k,44,95,IDLE,IDLE)
    C=lambda s:list(hx(s)); n='pair_ship_good' if good else 'pair_ship_bad'
    # posts under the feet: a little hill line; names left and right, percent in the middle of the bar
    F.bake(n,[TX('a',47,66,'fff8ee','bold',60,edge=E_) if False else TX('a',6,16,'fff8ee','bold',92,align='left',edge=E_),TX('b',234,16,'fff8ee','bold',92,align='right',edge=E_),TX('pct',120,87,'fff8ee','bold',60,edge=C('1c0f18'))],bar=dict(x=50,y=79,w=140,h=8,color=C('f0568c' if good else '8fa3c4'),light=C('ff94bf' if good else 'b9c8e0'),dark=C('c24a7c' if good else '6d80a0'),at=ba))
if __name__=='__main__': hug(); pat(); boop(); slap(); ship(1); ship(0)
