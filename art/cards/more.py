from cafe import *
TX=lambda name,x,y,color,font='normal',max=72,big=False,at=None,align='center',**k: dict(name=name,x=x,y=y,color=list(hx(color)),font=font,align=align,max=max,big=big,at=at,**k)
def stars(c,t,n=40,seed=3,h=60):
    random.seed(seed)
    for i in range(n): x,y=random.randrange(c.w),random.randrange(h); b=(i+t//2)%5; c.put(x,y,'fff1c2' if b else '8a6ab0'); (i%7==0 and b) and [c.put(x+a,y+d,'b98ae0') for a,d in((1,0),(-1,0),(0,1),(0,-1))]
def confetti(c,t,n=34,seed=8,h=96,spd=2):
    random.seed(seed)
    for i in range(n):
        x=random.randrange(c.w); y=(random.randrange(h+10)+t*(spd+i%2))%(h+10)-5; col=('f0568c','ffd98a','8fc9ee','9cc49f','b98ae0','fff8ee')[i%6]; X=x+round(2*math.sin(t*.5+i))
        c.rect(X,y,*((2,1) if (t+i)%3 else (1,2)),col)
# ---------- the record ----------
def desk():
    c=Cv(W,H); c.grad(0,0,W,70,'3b2747','6b3a5e',5); 
    for x in range(0,W,24): c.rect(x,0,1,70,'4a2f55')
    c.rect(0,70,W,26,'8a5638'); c.rect(0,70,W,1,'c98d5c'); c.rect(0,71,W,1,'a8714c'); [c.rect(x,y,l,1,'7c4b31') for x,y,l in((10,80,40),(80,88,60),(130,78,50),(200,86,30),(40,92,50))]
    return c
def deck(c):
    o=Cv(W,H); o.rect(5,5,100,88,'d95a8d'); o.rect(5,3,100,84,'ff94bf'); o.outline(); c.over(o); c.rect(6,3,98,1,'ffd6e6'); c.rect(6,86,98,1,'c24a7c')
    c.ell(49,45,41,40.5,'c24a7c'); c.ell(49,45,39.5,39,'33191a')
def vinyl(c,a):
    cx,cy=49,45; yy,xx=np.mgrid[0:H,0:W]; d=np.hypot(xx-cx,yy-cy); th=np.arctan2(yy-cy,xx-cx)
    c.a[d<=38.4]=hx('2a1a26'); g=(d<=37)&((d.astype(int)%4)==0); c.a[g]=hx('3b2735')
    sh=(np.abs(np.sin(th+.75))<.16)&(d<37); c.a[sh]=hx('4d3547'); c.a[sh&g]=hx('66495e')
    for k in(0,1): x,y=cx+30*math.cos(a+k*math.pi),cy+30*math.sin(a+k*math.pi); c.rect(x,y,2,2,'8a6480')
    c.a[d<=17.6]=hx('f0568c'); c.a[d<=16.4]=hx('ff94bf')
def arm(c,k=1.):   # the needle: k 1 on the record, 0 parked
    o=Cv(W,H); px,py=95,14; a=math.radians(97+k*24); ex,ey=px+46*math.cos(a),py+46*math.sin(a); o.ell(px,py,6,6,'dcc3d0'); o.line(px,py,ex,ey,'fff8ee',2); a2=a+.45; x2,y2=ex+9*math.cos(a2),ey+9*math.sin(a2); o.line(ex,ey,x2,y2,'fff8ee',3); o.outline(); c.over(o); c.ell(px,py,3,3,'f0568c'); c.rect(x2-1,y2-1,3,2,'f0568c')
    for y in(58,68,78): c.rect(97,y,4,4,'c24a7c'); c.rect(97,y,3,3,'fff8ee')
def eq(c,t,x=118,y=89,on=1):
    for i in range(37):
        h=1+on*(2.4+2.2*math.sin(t*1.1+i*.9)+1.6*math.sin(t*.7+i*2.3)); h=max(1,round(h)); c.rect(x+i*3,y-h,2,h,('ff94bf','f0568c')[i%5==0])
def notes(c,t):
    for i,(x,sh) in enumerate(((126,0),(215,5),(140,9))):
        k=(t+sh)%14; y=38-k*2.4; X=round(x+3*math.sin(k*.6+i)); 
        if k<12: c.art(X,round(y),['..##','..#+','..#.','.##.','###.','.#..'] if i%2 else ['.####','.#..#','.#..#','##.##','##.##'],{'#':('ff94bf','ffd98a','8fc9ee')[i],'+':'d95a8d'})
def vib(k,m=None): d=[0,1,2,1][k%4]; return rig(hy=d,sq=[0,.6,1.2,.6][k%4],tilt=[-1,-2,-1,0,1,2,1,0][k%8],ear=((-1,-1),(0,0),(1,1),(0,0))[k%4],e='shut' if k%16>5 else 'joy',m=m or ('sing' if k%4<2 else 'cat'))
def record():
    back=[];front=[];ms=[];fa=[];tn=[];ti=[]
    def fr(k,ang,ne,bearf,m=85,f_=True,nm=1.,play=1,show=1):
        b=desk(); deck(b); vinyl(b,ang); 
        o=Cv(W,H); o.rect(112,56,122,36,'5b3028'); o.rect(114,58,118,32,'241627'); o.outline(); 
        b.spr(bearf,153,18); 
        s1=Cv(W,H)
        for x in(118,205): s1.rect(x,24,24,33,'8a5638'); 
        s1.outline(); b.over(s1)
        for x in(118,205): 
            b.rect(x,24,24,1,'c98d5c'); p=(k%4==2)*play; b.ell(x+11.5,45,9,9,'33191a'); b.ell(x+11.5,45,7.4+p*.8,7.4+p*.8,'6b4a5a'); b.ell(x+11.5,45,3,3,'ff94bf'); b.ell(x+11.5,30.5,4,4,'33191a'); b.ell(x+11.5,30.5,2.4,2.4,'ff94bf')
        b.over(o); eq(b,k,on=play); f=Cv(W,H); 
        f.rect(48,44,2,2,'fff8ee'); arm(f,ne); play and notes(f,k)
        back.append(b);front.append(f);ms.append(m);fa.append([49,45,15.4,ang,show] if f_ else None); tn.append([0,0,nm] if nm>0 else None); ti.append([0,0] if play else None)
    fr(1,0,1,vib(3,'big'),3400)
    A=math.pi*2/16
    for k in range(16): fr(k+2,A*(k+1),1,vib(k+4),85)
    calm=rig(m='cat',fx=-2); 
    for ne in(.6,0): fr(0,0,ne,calm,90,ne>.5,0,0)
    for k in range(4): fr(0,0,0,rig(m='o',e='big',fx=-2.4,hy=-(k%2)),80,True,0,0,(k+1)/4)
    for ne in(.5,1): fr(0,0,ne,rig(m='smile',fx=-2.2),90,True,0,0)
    for k in range(16): fr(k,A*(k+1),1,vib(k),85,True,min(1,(k+1)/8))
    bake('welcome_record',back,front,ms,dict(frontLast=True,face=dict(at=fa),text=[TX('top',173,66,'c98ad0','small',110,at=ti),TX('name',173,78,'fff1e2','bold',112,at=tn)]))
# ---------- level up: one step higher on the sweet stairs ----------
STEP=(('fff8ee','e9d9cc'),('d9954e','b06f35'),('f0b46c','d9954e'),('6d3b24','4f2a1c'),('f0568c','c24a7c'),('ffd98a','e0a94a'))
def stairs(c):
    for i,(a,b) in enumerate(STEP):
        x=6+i*25; y=86-i*7.5; o=Cv(W,H); o.rect(x,y,25,H-y+4,a); o.outline(); c.over(o); c.rect(x,y+6,25,H-y,b); 
        for k in range(0,25,5): c.rect(x+k,y+6,3,2+(k//5+i)%3,a)
def level():
    back=[];front=[];ms=[];fa=[];tn=[];nw=[];old=[]
    pos=lambda i: (6+i*25+12, 86-i*7.5-37)
    def fr(t,x,y,hop,bearf,m=80,arm_=None,burst=0,new=1,nm=1):
        b=Cv(W,H); b.grad(0,0,W,H,'2b2350','7a4a86',6); stars(b,t); stairs(b)
        b.spr(bearf,197,56); q,cy=cooky(t,False,arm_ or ((-3,3),(3,3)),0); X,Y=round(x)-20,round(y-hop); f=Cv(W,H)
        o=Cv(W,H); o.rect(169,6,66,31,'5b3028'); o.outline(); b.over(o); b.rect(171,8,62,27,'fff1e2'); b.rect(171,8,62,2,'ffffff')
        for a in(180,223): b.rect(a,0,2,6,'955839')
        b.spr(q,X,Y); fa.append([X+19.5,Y+cy,11.6])
        if burst: 
            for i in range(14): a=i/14*6.28+.2; r=burst*4+6; f.rect(X+19+r*1.3*math.cos(a),Y+15+r*math.sin(a),2,2,('ffd98a','ff94bf','fff8ee')[i%3])
        back.append(b);front.append(f if burst else None);ms.append(m);tn.append([0,0] if nm else None);nw.append([0,0 if new>=1 else round((1-new)*-6)] if new else None);old.append(None if new else [0,0])
    x0,y0=pos(3); x1,y1=pos(4); up=((-3,-8),(3,-8)); hp=lambda k:rig(m='big',e='joy',hy=-[0,2,3,2][k%4],arms=(),front=((9,34,4,[20,16,14,16][k%4],0,3,30),(30.5,34.5,35,[20,16,14,16][k%4],0,36,30)))
    fr(0,x1,y1,0,hp(2),3000,up)
    for k in range(4): fr(k+1,x1,y1,0,hp(k),100,up if k%2 else None)
    for k in range(3): fr(k,x0,y0,0,rig(m='cat',fx=-2.4,fy=-1),130,None,0,0)
    fr(3,x0,y0+1,-1,rig(m='o',e='big',fx=-2.4,fy=-1),130,((-3,5),(3,5)),0,0)
    for k in range(1,6): p=k/6; fr(4+k,x0+(x1-x0)*p,y0+(y1-y0)*p,15*math.sin(p*math.pi),rig(m='o',e='big',fx=-2.4,fy=-2,hy=-1),65,up,0,0)
    for k in range(5): fr(10+k,x1,y1+(k==0),0,hp(k),75,up,k+1,min(1,.4+k*.3))
    for k in range(8): fr(15+k,x1,y1,[0,3,4,3][k%4],hp(k+1),85,up)
    bake('level',back,front,ms,dict(frontLast=True,face=dict(at=fa),text=[TX('top',202,17,'a08474','small',60),TX('level',202,31,'d95a8d','bold',60,at=nw),TX('before',202,31,'8a5638','bold',60,at=old),TX('name',7,24,'fff1e2','bold',100,True,align='left',edge=list(hx('33191a'))),TX('line',7,34,'ffb3d0','small',110,align='left',edge=list(hx('33191a')))]))
# ---------- boost: extra sprinkles ----------
def boost():
    back=[];front=[];ms=[];fa=[]
    SC=('f0568c','ffd98a','8fc9ee','9cc49f','b98ae0','fff8ee'); random.seed(9); SP=[(random.uniform(-10,10),random.uniform(-13.4,-3),SC[i%6],i%2) for i in range(26)]
    def shaker(c,x,y,t):
        o=Cv(W,H); o.rect(x,y,15,13,'dff1f7'); o.rect(x-1,y+13,17,4,'f0568c'); o.outline(); c.over(o); random.seed(2)
        for i in range(22): c.rect(x+1+random.randrange(12),y+3+random.randrange(9),2,1,SC[i%6])
        c.rect(x+1,y+1,1,11,'ffffff')
    def fr(t,m,n,shake,e='joy',ar=((-3,-8),(3,-8)),hop=0):
        b=Cv(W,H); b.rect(0,0,W,H,'f7a8c6')
        for y in range(-W,W,16): 
            for j in range(H): b.rect((y+j+t//1*0)%(W+16)-8,j,8,1,'f9b9d2') 
        b.rect(0,78,W,18,'ffdbe6'); b.rect(0,77,W,1,'d95a8d'); b.rect(0,79,W,1,'fff3f7')
        o=Cv(W,H); o.ell(50,82,24,5,'fff8ee'); o.outline('8a4a68'); b.over(o); b.ell(50,81.4,19,3.4,'ecdcd6')
        q,cy=cooky(t,False,ar,hop); b.spr(q,30,45); fa.append([49.5,45+cy,11.6]); f=Cv(W,H)
        dy=[0,-2][t%2]*shake; bf=rig(m='smile' if not shake else 'big',e=e,fx=-2.6,fy=1,hy=dy*.5,front=((30.5,34.5,29,37,0,36,38),)); 
        o=Cv(W,H); o.rect(77,58,36,26,'c9855a'); o.rect(79,61,32,20,'b9774c'); o.line(79,61,110,80,'c9855a',3); o.line(110,61,79,80,'c9855a',3); o.outline(); b.over(o); b.spr(bf,75,18)
        shaker(f,51,23+dy,t); f.over(lift(dy))
        for i,(x,y,cl,h) in enumerate(SP[:n]):
            if abs(x)>3 or y<-11: f.rect(49.5+x*.98,45+cy+y,*((2,1) if h else (1,2)),cl)
        if shake:
            for i in range(9): y=43+(i*7+t*5)%9; f.rect(50+(i*5)%15,y,*((2,1) if (i+t)%2 else (1,2)),SC[(i+t)%6])
        back.append(b);front.append(f);ms.append(m)
    def lift(dy):   # bear's arm that holds the shaker
        g=Cv(W,H)
        for k in range(20): t=k/19; g.ell(85-17*t,52-(18-dy)*t**1.3,2.3,2.3,'b9774c')
        g.ell(68,34+dy,3.4,3.4,'b9774c'); g.outline(); g.rect(66,32+dy,2,1,'d39a68'); return g
    fr(0,3200,26,0)
    for k in range(3): fr(k,110,26,0,hop=[0,3,2][k])
    for k in range(2): fr(k,140,0,0,'open',((-3,3),(3,3)))
    for k in range(14): fr(k,75,int((k)*1.95),1,'joy',((-3,-7 if k%4<2 else -5),(3,-5 if k%4<2 else -7)))
    for k in range(8): fr(k,85,26,0,hop=[0,3,4,3][k%4])
    bake('boost',back,front,ms,dict(frontLast=True,face=dict(at=fa),text=[TX('top',178,19,'a93d6c','small',116),TX('name',178,44,'33191a','bold',116,True),TX('line',178,56,'a93d6c','small',116),TX('line2',178,66,'c24a7c','small',114)]))
# ---------- birthday ----------
def birthday():
    back=[];front=[];ms=[];fa=[]
    def cake(c,t,lit):
        o=Cv(W,H); o.rect(24,70,72,20,'f0b46c'); o.outline(); c.over(o); c.rect(24,70,72,5,'ff94bf'); c.rect(24,81,72,3,'fff1e2')
        for i in range(12): c.rect(24+i*6,75,4,1+(i*5)%4,'ff94bf')
        for i in range(9): c.ell(29+i*8,69,2.6,2.2,'fff8ee'); 
        o=Cv(W,H); o.ell(60,91.5,46,3.5,'fff8ee'); o.outline('8a4a68'); c.over(o)
        for i,x in enumerate((29,37,83,91)):
            o=Cv(W,H); o.rect(x-1,54,3,13,'8fc9ee' if i%2 else 'ffd98a'); o.outline(); c.over(o); [c.rect(x-1,55+j*4,3,1,'ffffff') for j in range(3)]
            if lit: s=(t+i)%3; c.art(x-1,47,[['.o.','.oo','oyo','oyo','.o.'],['...','.o.','oyo','oyo','.o.'],['.o.','oo.','oyo','oyo','.o.']][s],{'o':'ff9a4a','y':'fff1a6'})
            elif t%6<4: c.rect(x+(t%2),50-(t%6)*2,1,2,'dcc3d0')
    def hat(c,x,y):
        y=int(y)
        o=Cv(W,H)
        for j in range(11): w=j*.62; o.rect(x-w,y+j,2*w+1,1,'8fc9ee' if (j//3)%2 else 'f0568c')
        o.ell(x,y-1,2,2,'ffd98a'); o.outline(); c.over(o)
    def fr(t,m,lit,bf,hop=0,ar=((-3,-8),(3,-8)),conf=True):
        b=Cv(W,H); b.grad(0,0,W,H,'5a3f86','c96f9c',5); 
        for i in range(12): o=Cv(W,H); x=i*21; o.art(x,1,['#############','.###########.','..#########..','...#######...','....#####....','.....###.....','......#......'],{'#':('f0568c','ffd98a','8fc9ee','9cc49f')[i%4]}); b.over(o)
        b.rect(0,0,W,1,'33191a'); q,cy=cooky(t,False,ar,hop); b.spr(q,40,31); fa.append([59.5,31+cy,11.6]); f=Cv(W,H); hat(f,59,31+cy-22); cake(f,t,lit); f.spr(bf,100,56); conf and confetti(f,t)
        back.append(b);front.append(f);ms.append(m)
    hp=lambda k:rig(m='big',e='joy',hy=-[0,2,3,2][k%4],front=((9,34,4,[20,16,14,16][k%4],0,3,30),(30.5,34.5,35,[20,16,14,16][k%4],0,36,30)))
    fr(0,3200,True,hp(2))
    for k in range(9): fr(k+1,90,True,hp(k),[0,2,3,2][k%4])
    for k in range(4): fr(10+k,100,True,rig(m='o',e='shut',fx=-2.2,hx=[0,1,1,2][k]),0,((-3,3),(3,3)))
    for k in range(5): fr(14+k,90,k<1,rig(m='o',e='shut',fx=-3,hx=-2),0,((-3,3),(3,3)))
    for k in range(8): fr(19+k,90,False,hp(k),[0,3,4,3][k%4])
    bake('birthday',back,front,ms,dict(frontLast=True,face=dict(at=fa),text=[TX('top',184,28,'ffd6e6','small',104,edge=list(hx('33191a'))),TX('name',184,54,'fff8ee','bold',104,True,edge=list(hx('33191a')))]))
# ---------- goodbye ----------
def bye():
    back=[];front=[];ms=[];fa=[];tn=[]
    base=room(); door(base); small_shelf(base); rug(base); op=room(); door(op,1,1,'rain'); small_shelf(op); rug(op); T=[0]
    def fr(x,k,opn,bf,m=90,ar=None,walk=True):
        t=T[0]; T[0]+=1; b=(op if opn else base).copy(); snow_window(b,t,1,x=72,y=8,w=52,h=32,kind='rain'); lights(b,t); b.spr(bf,150,14); counter(b); ctop(b,t); board(b)
        if x is not None: q,cy=cooky(k,walk,ar); shadow(b,x,89,11); b.spr(q,x-20,51); fa.append([x-.5,51+cy,11.6])
        else: fa.append(None)
        back.append(b);front.append(None);ms.append(m);tn.append([0,0])
    sad=lambda k: rig(m='wob',e='sad',ear=(2,2),hy=1,hx=-1+(k%2)*.6,front=(R(*WV[k%6][:2],1,36,33),) if k is not None else (),fx=-1.5)
    fr(58,0,1,sad(1),3000,((-3,4),(3,-9)),False)
    for k in range(4): fr(58,0,1,sad(k+2),120,((-3,4),(3,(-11,-9)[k%2])),False)
    for k in range(5): fr(58-round((k+1)*7),k+1,1,sad(k),95)
    for k in range(8): fr(None,0,k<1,rig(m='wob',e='sad' if k%5 else 'blink',ear=(2,2),hy=1+(k%4>1),fx=-2),160)
    for k in range(5): fr(98-k*8,k,k>2,sad(k),95)
    bake('goodbye',back,front,ms,dict(frontLast=True,face=dict(at=fa),text=[TX('hi',192,75,'ffb3d0','small',84,at=tn),TX('name',192,88,'fff1e2','bold',82,True,at=tn)]))
if __name__=='__main__':
    for n in sys.argv[1:] or ('record','level','boost','birthday','bye'): globals()[n]()
