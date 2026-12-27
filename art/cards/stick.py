from big import *
S=lambda t: math.sin(t*math.pi*2); D={}
def st(name,ms=80): 
    def w(fn): D[name]=(fn,ms); return fn
    return w
def zz(z,x,y,s,c='u2'):
    q=L(); n=s; q.rect(x,y,n,1,c); [q.px(x+n-1-k,y+1+k,c) for k in range(n-2)]; q.rect(x,y+n-1,n,1,c); z.over(q.out('o',True))
def mug(z,x,y,steam=None,tilt=0):
    q=L(); q.el(x+10,y+1,5,5,'h2'); q.el(x+10,y+1,2.6,2.8,'o'); q.rect(x-9,y-8,18,17,'h2'); q.rect(x-9,y-8,14,16,'h3'); q.rect(x-8,y-7,2,13,'h4'); q.out(); q.a[(np.hypot(XX-x-10,YY-y-1)<1.7)]=0
    q.el(x,y-8,9,2.4,'o'); q.el(x,y-8,8,1.7,'b'); q.art(x-3,y-2,['.w.w.','wwwww','wwwww','.www.','..w..']); z.over(q)
    if steam is not None:
        for i,xx in enumerate((-5,0,5)):
            for j in range(7):
                yy=y-13-j*2-(steam%3); (j+i+steam)%4 and z.rect(x+xx+1.6*math.sin(j*.9+steam*.8+i),yy,2,2,'cr' if j<4 else 'cr3')
@st('hi',85)
def hi(n=10):
    F=[]
    for k in range(n):
        a=S(k/5); y=S(k/10); z=bear(hx_=-1+a*.8,hy=1,tilt=2+a,ears=(a,-a),e='happy' if k in(3,4) else 'open',m='big',front=((52,70,66+a*5,33-abs(a),72,60,True),)); text(z,'hi!',2+round(y),'h3',cx=12,size=1); F.append(z)
    return F
@st('love',90)
def love(n=10):
    F=[]
    for k in range(n):
        b=[0,2,3,1,0,1,2,1,0,0][k]; z=bear(hy=-b*.4,sq=b*.3,e='heart' if k<8 else 'happy',m='smile',tilt=S(k/10)*2)
        q=L(); x0,y0=39,64; r=13+b*.9; m=((XX-x0)/r); w=-((YY-y0)/r)*1.12; f=(m**2+w**2-.62)**3-m**2*np.where(w>0,w,0)**3*1.4-m**2*np.where(w<0,w,0)**3; q.m(f<=0,'t1'); m=((XX-x0+1)/(r-1)); w=-((YY-y0+1.4)/(r-1))*1.12; f2=(m**2+w**2-.62)**3-m**2*w**3*1.2; q.m((f2<=0)&(f<=0),'r'); q.el(x0-5,y0-5,3,2.4,'h4'); q.px(x0-7,y0-3,'w'); q.out(); z.over(q)
        z.over(arm(22,74,27-b*.3,66,17,68)); z.over(arm(57,74,52+b*.3,66,62,68))
        for i,(x,o) in enumerate(((4,0),(66,5),(10,7))): t=(k+o)%10; t<8 and heart(z,round(x+S(t/8)*2),round(34-t*3.4),0)
        F.append(z)
    return F
@st('sip',110)
def sip(n=12):
    F=[]
    for k in range(n):
        u=[0,0,0,1,2,3,3,3,2,1,0,0][k]; z=bear(hy=[0,0,0,0,-.6,-1,-1,-1,-.6,0,.6,.6][k],e=['open','open','half','shut','shut','shut','shut','shut','shut','happy','happy','happy'][k],m='smile' if u<2 else None,ears=(u*.3,u*.3)); y=68-u*3.2; mug(z,38,round(y),None); z.over(arm(20,76,29,y+2,15,72)); z.over(arm(59,76,50,y+2,64,72))
        if k>9: text(z,'ahh',1,'w',cx=68)
        F.append(z)
    return F
@st('vibe',80)
def vibe(n=16):
    F=[]
    for k in range(n):
        a=S(k/16); d=[0,1,2,1][k%4]; z=bear(hx_=a*2,hy=d,sq=d*.5,tilt=a*5,ears=(-d+1,-d+1),e='shut',m='open' if k%8<4 else 'cat',hair=-a*2,arms=(),bx=-a,front=((24,72,15,58+d*2,10,68),(55,72,64,60-d*2,69,68)))
        for i,(x,o,c) in enumerate(((3,0,'h3'),(67,5,'y'),(5,10,'u1'))): t=(k+o)%16; t<13 and note(z,round(x+S(t/6)*2),round(46-t*3.4),c,i==1)
        F.append(z)
    return F
@st('cry',75)
def cry(n=8):
    F=[]
    for k in range(n):
        a=S(k/4); z=bear(hx_=a*.7,hy=2,e='gt',m='cry',ears=(5,5),cheek=False,body=True)
        for s in(-1,1):
            q=L(); 
            for y in range(42,72): w=2.4+(y-38)*.06; x=39.5+s*(16+(y-38)*.16)+a*.7; q.rect(x-w,y,2*w+1,1,'u2' if (y-k*4)%12<4 else 'u1')
            q.a[:, :]=np.where((q.on)[...,None],q.a,0); z.over(q.out('2b5c8a'))
        q=L(); q.el(39.5,74.5,33+a,3.6,'u1'); q.el(36,73.8,25+a,2,'u2'); z.over(q.out('2b5c8a'))
        for i in range(4): t=(k*2+i*4)%8; z.el(39+(-1)**i*(24+t*1.4),70-t*2+t*t*.32,1.4,1.6,'u2')
        F.append(z)
    return F
@st('lol',70)
def lol(n=8):
    F=[]
    for k in range(n):
        d=[0,-2,-3,-2,0,1,2,1][k]; z=bear(hy=d+2,sq=[0,-.6,-1,0,.6,1,1,.6][k],tilt=[-3,-3,-2,-1,1,2,2,0][k],e='gt',m='big',ears=(-d*.6,-d*.6),fy=-1,by=d*.3,arms=(),front=((24,72,31,68+d*.4,18,72),(55,72,66,60+(k%4)*3,70,68)))
        for s in(-1,1): t=(k+(s>0)*3)%6; z.el(39.5+s*(25+t*1.6),36+t*2,1.6,2,'u2'); 
        text(z,'ha',[4,3,3,4][k%4],'y',cx=9); text(z,'ha',[13,14,15,14][k%4],'y',cx=71); F.append(z)
    return F
@st('night',130)
def night(n=12):
    F=[]
    for k in range(n):
        b=(1-math.cos(k/12*2*math.pi))/2; z=L(); q=L(); q.el(40,49,30,30,'y2'); q.el(39,48,29,29,'y'); q.el(37,45,26,25,'fff1c2',clip=(XX+YY)%2==0); q.a[(XX-44)**2+(YY-32)**2<=25.5**2]=0; q.out(); z.over(q)
        c=cookie(46,38-b*.8,19,'shut',m='tiny' if b<.5 else 'o',sq=b*1.1,ang=.3); z.over(c); 
        w=L(); w.line([(29,27-b),(38,14-b),(52,11),(61,22+b*2)],1,'h2'); 
        for j in range(12): t=j/11; w.el(46-13*(1-t)+t*0+0,24-b-t*13,12*(1-t)+2.4,2,('h3','h4')[j//3%2])
        w.line([(47,12-b),(56,13-b*.5),(62,20+b*2)],2,'h3'); w.out(); w.el(63,24+b*2,3.4,3.4,'w'); w.el(47,25.5-b,15.5,2.8,'w'); w.out(); z.over(w)
        for i in range(3): t=((k+i*4)%12)/12; t<.92 and zz(z,round(66+S(t)*2),round(40-t*34),4+round(t*4))
        for i,(x,y) in enumerate(((8,12),(22,5),(70,62),(6,38))): z.art(x-1,y-1,['.y.','yyy','.y.'] if (k//2+i)%3 else ['...','.y.','...'])
        text(z,'good night',64,'w'); F.append(z)
    return F
@st('rage',55)
def rage(n=8):
    F=[]
    for k in range(n):
        x=(-1,1,0,1,-1,0,1,-1)[k]; z=bear(hx_=x,hy=(k%2),e='mad',m='grit',ears=(3,3),cheek=False,front=((24,72,14+x,64-(k%2)*2,14,72),(55,72,65+x,64-(1-k%2)*2,65,72))); m=z.on; red=(YY<60)&(YY<44); 
        for a_,b_ in(('f1','a63d33'),('f2','c9503c'),('f3','dd6a4c'),('f4','ee8a66')): 
            for t in(0,): z.m((z.a[...,0]==RGB[a_][0])&(z.a[...,1]==RGB[a_][1])&(YY<34+((XX+YY)%2)*4),b_)
        for s in(-1,1):
            for j in range(3): t=(k+j*3)%8; z.el(39.5+s*(27+t*1.4),14-t*.9,2+t*.3,1.8+t*.3,'cr' if t<5 else 'cr3')
        z.art(60,2+(k%2),['r..r.','.rr.r','r....','.rr.r','r..r.']); F.append(z)
    return F
def conf(z,t,n=22,seed=4):
    random.seed(seed)
    for i in range(n): x=random.randrange(2,78); y=(random.randrange(84)+t*5)%84-2; z.rect(x+S((t+i)/7)*2,y,*((3,2) if (t+i)%2 else (2,3)),('r','y','u1','g','v')[i%5])
@st('gg',75)
def gg(n=12):
    F=[]
    for k in range(n):
        h=[0,0,5,9,11,9,5,0,0,0,0,0][k]; sq=[1,3,-1.4,-1,-.5,-1,-1.4,3,1.6,0,-.6,0][k]; q=L(); conf(q,k); z=L().over(q); z.over(cookie(39.5,33-h+max(0,sq),21,'happy' if h else 'open',m='big',sq=sq,ang=h*.02,legs=((-h*.4,-h*.8),(h*.4,-h*.8)),arms=((-6,-14-h*.3),(6,-14-h*.3)) if k<9 else ((-6,-12+(k%2)*3),(6,-9-(k%2)*3)))); text(z,'gg',48,'y',size=2,edge_='o'); F.append(z)
    return F
@st('bath',110)
def bath(n=12):
    F=[]
    for k in range(n):
        a=S(k/12); z=L(); z.over(cookie(39.5,35+a,22,'shut' if k%12<9 else 'half',m='smile',ang=.05*a,arms=None)); q=L(); q.rect(12,46,56,30,'u2'); q.a[(YY>70)&((XX<12+(YY-70)*1.2)|(XX>67-(YY-70)*1.2))]=0; q.out(); q.rect(14,50,52,24,'cr'); q.a[(YY>69)&((XX<15+(YY-70)*1.2)|(XX>64-(YY-70)*1.2))&(q.a[...,0]==RGB['cr'][0])]=(*RGB['u2'],255); q.rect(16,51,3,18,'w'); q.rect(58,53,5,17,'cr2')
        for x in range(13,67): y=48+round(1.2*math.sin(x*.32+k*math.pi/6)); q.rect(x,46,1,y-46,'u2'); q.rect(x,y,1,3,'w')
        f=z.copy(); z.over(q); up=L(); up.a=f.a.copy(); up.a[YY>47]=0; z.over(up)
        for s in(-1,1): p=L(); p.el(39.5+s*24,46.5+a*.4,4.2,3.8,'w'); p.el(39.5+s*24+.8,47.4+a*.4,2.8,2.4,'cr2'); p.el(39.5+s*24-.5,46+a*.4,3,2.6,'w'); z.over(p.out())
        for i,(x,o) in enumerate(((20,0),(34,4),(52,8))): 
            t=(k+o)%12; 
            if t<10: z.rect(x+S(t/5)*1.5,12-t,2,3,'cr'); z.rect(x+S(t/5+.3)*1.5,8-t if 8-t>0 else 0,2,2,'cr3')
        d=L(); d.el(56,45+S(k/12+.2),4.4,3.2,'y'); d.el(53,41+S(k/12+.2),3,3,'y'); d.rect(48.6,41+S(k/12+.2),2,2,'ff9a4a'); d.out(); d.px(52,40+S(k/12+.2),'n'); z.over(d); F.append(z)
    return F
@st('ow',[500,120,60,60,60,90,90,90,90,90,700])
def ow(n=11):
    F=[]; A=[(14,-17,8),(23,-8,8),(4,-24,6)]
    for k in range(n):
        b=k>=3; z=cookie(39.5+[0,0,0,-2,2,-1,1,0,0,0,0][k],41,24,'open' if k<2 else 'wide' if k<8 else 'sad',m='smile' if k<2 else 'o' if k<8 else 'wob',bites=A if b else (),ey=0,ex=-1 if b else 0,legs=((0,0),(0,0)),arms=((-5,5),(5,5)) if k<3 else ((-5,-6),(5,-4)))
        if b and k<9:
            for i in range(8): t=k-3; z.rect(60+math.cos(i)*(3+t*2.6),18+math.sin(i*1.7)*(3+t*2)+t*t*.7,3-(i%2),2,('k3','b','k2')[i%3])
        if k>2: text(z,'ow!' if k<9 else ':(',0,'r',cx=64)
        F.append(z)
    return F
@st('hug',100)
def hug(n=10):
    F=[]
    for k in range(n):
        a=S(k/10); q_=abs(a); z=bear(hx_=-9+a,hy=2,tilt=4+a*1.5,sq=q_*.4,e='happy',m='smile',phones=False,bx=-9); c=cookie(55-a,48+q_*.5,17,'happy',m='cat',ang=.1*a-.2,sq=-q_*.7,legs=((0,0),(0,0))); z.over(c); z.over(arm(40,74,62-a*.6,62,52,74,w=3.8)); 
        q=L(); q.el(41,56,3.4,3.4,'w'); q.el(41.5,56.6,2.2,2.2,'cr2'); z.over(q.out())
        for i,(x,o) in enumerate(((58,0),(68,4),(50,7))): t=(k+o)%10; t<8 and heart(z,round(x+S(t/8)*2),round(24-t*2.8),0)
        F.append(z)
    return F
@st('popcorn',95)
def popcorn(n=12):
    F=[]
    def pc(z,x,y): z.el(x,y,2.4,2.2,'y'); z.el(x-1,y-1,1.6,1.5,'cr'); z.el(x+1,y,1.4,1.3,'cr')
    for k in range(n):
        g=k%12; up=[0,0,1,2,3,3,2,1,0,0,0,0][g]; z=bear(e='wide' if g>7 else 'open',m='o' if up>1 else 'chew' if g%2 else 'flat',fx=0,hy=(g%2)*.6 if g>6 else 0)
        q=L(); 
        for i,(x,y) in enumerate(((27,55),(32,53),(38,52),(44,53),(49,55),(30,57),(36,56),(42,56),(47,58),(35,50),(41,49))): pc(q,x,y)
        q.out(); z.over(q); b=L()
        for y in range(57,80): w=14-(y-57)*.16; b.rect(38.5-w,y,2*w,1,'cr'); [b.rect(38.5-w+i*2*w/7,y,2*w/7,1,'r') for i in(0,2,4,6)]
        b.rect(24,56,29,2,'cr'); b.out(); z.over(b); z.over(arm(20,76,25,70,14,72)); hy=60-up*4.4; z.over(arm(60,76,50-up*1.6,hy,68,70)); up and pc(z,47-up*1.6,hy-5); F.append(z)
    return F
@st('party',80)
def party(n=12):
    F=[]
    for k in range(n):
        o=[0,1,2,3,4,4,4,3,2,1,0,0][k]; z=L(); q=L(); conf(q,k,20,9); z.over(q); b=bear(hy=4-[0,0,1,2,2,2,1,1,0,0,0,0][k],e='happy',m=None,phones=False,ears=(-o*.3,-o*.3)); z.over(b); h=L()
        for j in range(20): w=j*.55; h.rect(40-w,1+j,2*w+1,1,('r','y','u1')[(j//4)%3])
        h.out(); h.el(40,2,2.8,2.4,'w'); h.out(); z.over(h,0,3-[0,0,1,2,2,2,1,1,0,0,0,0][k]); p=L(); p.rect(39,49,4,5,'v'); [p.rect(42+i*4,49.5,4,4,('r','cr')[i%2]) for i in range(o*2)]; p.el(43+o*8,51.4,2.8,2.8,'r'); p.out(); z.over(p); F.append(z)
    return F
@st('nope',75)
def nope(n=10):
    F=[]
    for k in range(n):
        a=S(k/5); z=cookie(39.5+a*2,41,24,'half',m='flat',ex=a*7,legs=((0,0),(0,0)),arms=((-2,9),(2,9)),ang=a*.12); text(z,'nope',1,'cr',cx=40+a*2); F.append(z)
    return F
@st('pls',110)
def pls(n=10):
    F=[]
    for k in range(n):
        a=S(k/10); z=bear(hy=2+abs(a)*.6,tilt=a*1.5,e=None,m='tiny',ears=(3,3),front=((24,74,34,67+a*.6,26,76),(55,74,45,67+a*.6,53,76)))
        for s in(-1,1):
            x,y=39.5+s*15+a*.4,40+abs(a)*.6; q=L(); q.el(x,y,7,7.6,'n'); q.el(x,y+2.6,5,4,'5a2f3c'); q.el(x-2,y-2.8+(k%2)*.5,2.4,2.6,'w'); q.el(x+2.4,y+2.6,1.4+(k%4>1)*.5,1.4,'w'); q.px(x+2,y-3,'h4'); z.over(q)
        for i,(x,y) in enumerate(((4,12),(73,20),(8,58))): r=(k+i*3)%8; r<5 and z.art(x-2,y-2,['..y..','..y..','yywyy','..y..','..y..'] if r in(1,2,3) else ['.....','..y..','.yyy.','..y..','.....'])
        text(z,'pls',0,'h3',cx=68); F.append(z)
    return F
if __name__=='__main__':
    names=sys.argv[1:] or list(D)
    for n in names: f,ms=D[n]; fr=f(); save(n,fr,ms); np.save(f'/home/claude/cards/st/_{n}.npy',np.array([edge(x).a for x in fr]))
    P=[n for n in D if __import__('os').path.exists(f'/home/claude/cards/st/_{n}.npy')]; cols=4; W=Image.new('RGBA',(cols*3*164,((len(P)+cols-1)//cols)*170),(49,51,56,255))
    for i,n in enumerate(P):
        a=np.load(f'/home/claude/cards/st/_{n}.npy')
        for j,k in enumerate((0,len(a)*2//5,len(a)*4//5)): im=Image.fromarray(a[k].astype(np.uint8),'RGBA').resize((160,160),0); W.paste(im,(i%cols*492+j*164,i//cols*170),im)
    W.save('/home/claude/cards/st.png')
