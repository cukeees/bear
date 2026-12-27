# the cards, second version: big bear, big cookie, thick lines, few things. 320 × 128, words and faces are put in sharp by the bot
import sys,os,math,random,gzip,json,struct
import big; from big import *
big.DITH=False
W,H=320,128; OUT=os.environ.get('CARDS','/home/claude/bear/bot/assets/cards/')
class V:
    def __init__(s,fill=None): s.a=np.zeros((H,W,4),int); fill and s.rect(0,0,W,H,fill)
    def copy(s): z=V(); z.a=s.a.copy(); return z
    def m(s,k,c): s.a[k]=(*(RGB[c] if c in RGB else hx(c)),255); return s
    def rect(s,x,y,w,h,c): x,y,w,h=map(round,(x,y,w,h)); s.a[max(0,y):max(0,y+h),max(0,x):max(0,x+w)]=(*(RGB[c] if c in RGB else hx(c)),255); return s
    def ell(s,cx,cy,rx,ry,c,e=2.,clip=None):
        if e==2. and rx>5: rx,ry=rx-(.45 if float(rx+cx).is_integer() else 0),ry-(.45 if float(ry+cy).is_integer() else 0)   # no spikes
        k=np.abs((X_-cx)/rx)**e+np.abs((Y_-cy)/ry)**e<=1; return s.m(k if clip is None else k&clip,c)
    def rr(s,x,y,w,h,r,c):  # round box
        dx=np.maximum(np.maximum(x+r-X_-.5,X_+.5-(x+w-r)),0); dy=np.maximum(np.maximum(y+r-Y_-.5,Y_+.5-(y+h-r)),0); return s.m((dx*dx+dy*dy<=r*r)&(X_>=x)&(X_<x+w)&(Y_>=y)&(Y_<y+h),c)
    def line(s,x0,y0,x1,y1,w,c):
        dx,dy=x1-x0,y1-y0; t=np.clip(((X_-x0)*dx+(Y_-y0)*dy)/max(1e-6,dx*dx+dy*dy),0,1); return s.m((X_-x0-t*dx)**2+(Y_-y0-t*dy)**2<=w*w,c)
    def out(s,c='o',n=2):
        for k in range(n):
            m=s.a[...,3]>0; e=np.zeros_like(m); e[1:]|=m[:-1]; e[:-1]|=m[1:]; e[:,1:]|=m[:,:-1]; e[:,:-1]|=m[:,1:]
            if k%2: e[1:,1:]|=m[:-1,:-1]; e[:-1,1:]|=m[1:,:-1]; e[1:,:-1]|=m[:-1,1:]; e[:-1,:-1]|=m[1:,1:]
            s.m(e&~m,c)
        return s
    def over(s,o): k=o.a[...,3]>0; s.a[k]=o.a[k]; return s
    def art(s,x,y,rows,m,z=1):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch in m: s.rect(x+i*z,y+j*z,z,z,m[ch])
        return s
    def put(s,l,x,y,thick=True):
        x,y=round(x),round(y); q=V(); x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+80),min(H,y+80)
        if x1<=x0 or y1<=y0: return s
        q.a[y0:y1,x0:x1]=l.a[y0-y:y1-y,x0-x:x1-x]; thick and q.out('o',1); return s.over(q)
Y_,X_=np.mgrid[0:H,0:W]
def bake(name,back,front,ms,slots):
    cols={}; 
    def idx(c):
        o=np.zeros((H,W),np.uint8); f=c.a[...,0]*65536+c.a[...,1]*256+c.a[...,2]; on=c.a[...,3]>0
        for v in np.unique(f[on]): cols.setdefault(int(v),len(cols)+1); o[(f==v)&on]=cols[int(v)]
        return o.tobytes()
    seen={}; data=[]
    def add(c):
        if c is None or not c.a.any(): return -1
        b=idx(c)
        if b not in seen: seen[b]=len(data); data.append(b)
        return seen[b]
    B=[add(c) for c in back]; F=[add(c) for c in front]; assert len(cols)<110,(name,len(cols))
    h=json.dumps(dict(w=W,h=H,ms=ms,colors=[[v>>16,v>>8&255,v&255] for v in cols],back=B,front=F,slots=slots)).encode(); z=gzip.compress(struct.pack('<I',len(h))+h+b''.join(data),9); open(OUT+name+'.gz','wb').write(z); print(name,len(B),'frames',sum(ms),'ms',len(cols),'colours',len(z)//1024,'KB')
class Film:
    def __init__(s): s.b=[];s.f=[];s.ms=[];s.a=[];s.c=[];s.t={}
    def add(s,b,f=None,ms=90,a=None,c=None,**t):
        n=len(s.b); s.b.append(b); s.f.append(f); s.ms.append(ms); s.a.append(a); s.c.append(c)
        for k,v in t.items(): s.t.setdefault(k,[None]*n)
        for k in s.t: s.t[k].append(t.get(k))
    def bake(s,name,text,face=None,**k):
        for t in text:
            if t['name'] in s.t: t['at']=s.t[t['name']]
        d=dict(text=text,**k)
        if any(s.a): d['face']=dict(at=s.a,**(face or {}))
        if any(s.c): d['face2']=dict(at=s.c)
        bake(name,s.b,s.f,s.ms,d)
def T(name,x,y,size,max,color='fff6ea',edge='33191a',align='center',least=34,bg=None): return dict(name=name,x=x,y=y,size=size,max=max,least=least,color=list(hx(color)),edge=list(hx(edge)) if edge else None,bg=list(hx(bg)) if bg else None,align=align)
# --- the newcomer: a cookie with a round hole for the picture ---
FR=22.4
def buddy(arms=((-5,8),(5,8)),legs=((0,0),(0,0)),dy=0):
    z=L(); cx,cy,r=39.5,33+dy,28; q=L()
    for s,(a,b) in zip((-1,1),legs): q.line([(cx+s*10,cy+r-5),(cx+s*10+a,69+b)],2.8,'k1'); q.el(cx+s*10+a+s*2,72.5+b,6.4,4,'h3'); q.el(cx+s*10+a+s*2-1,71+b,4,1.6,'h4')
    z.over(q.out()); q=L()
    for s,(a,b) in zip((-1,1),arms): x0,y0=cx+s*(r-4),cy+6; x1,y1=min(74.5,max(4.5,x0+s*3+a)),y0+b; q.line([(x0,y0),(x1,y1)],2.8,'k1'); q.el(x1,y1,4.7,4.7,'cr2'); q.el(x1-.5,y1-.7,4,3.9,'w')
    z.over(q.out()); q=L(); q.el(cx,cy,r,r,'k1'); q.el(cx-.6,cy-.8,r-1.2,r-1.4,'k2'); q.el(cx-1.6,cy-2,r-2.6,r-2.8,'k3')
    for a,w in((-2.5,2.6),(-1.15,2.3),(-.1,2.6),(.95,2.2),(2.15,2.6),(3.3,2)): x,y=cx+25.4*math.cos(a),cy+25.4*math.sin(a); on=q.on; q.el(x,y,w+.4,w+.3,'b2',clip=on); q.el(x-.3,y-.4,w-.4,w-.5,'b',clip=on)
    q.out(); q.el(cx,cy,FR+1.6,FR+1.6,'o'); return z.over(q),(cx+.5,cy+.5)
def walk(k): a=k%4; return dict(legs=(((-4,0),(4,0)),((0,-4),(0,0)),((4,0),(-4,0)),((0,0),(0,-4)))[a],arms=((-4,6),(4,10)) if a<2 else ((-4,10),(4,6)),dy=-(a%2)*1.5)
def place(b,x,y,**p): q,(cx,cy)=buddy(**p); b.put(q,x,y); return [x+cx,y+cy,FR]
WAVE=lambda k:((-5,8),(6,(-24,-20,-16,-20)[k%4])); WAVEL=lambda k:((-6,(-24,-20,-16,-20)[k%4]),(5,8)); UP=((-6,-24),(6,-24)); DOWN=((-5,8),(5,8))
def shade(b,cx,y,w): k=((X_-cx)/w)**2+((Y_-y)/3.2)**2<=1; b.a[k,:3]=(b.a[k,:3]*.8).astype(int)
HT=['.##..##.','########','########','########','.######.','..####..','...##...']
def heart(f,x,y,z=2,c='r'): q=V(); q.art(round(x),round(y),HT,{'#':c},z); q.rect(x+z,y+z,z,z,'h4'); return f.over(q.out('o',1))
def hearts(f,k,xs,y=44,z=2):
    for i,x in enumerate(xs):
        t=(k*3+i*13)%40
        if t<34: heart(f,x+3*math.sin(t*.3+i),y-t,z)
    return f
def paw(f,x,y,z=1,c='r'):
    for a,b_ in((-9,-5),(-3.4,-10),(3.4,-10),(9,-5)): f.ell(x+a*z,y+b_*z,2.9*z,3.5*z,c)
    return f.ell(x,y+2*z,7*z,5.8*z,c,2.3)
def bwave(k,**o): a=S(k/5); return bear(hx_=-1+a*.8,hy=1,tilt=2+a,ears=(a,-a),m='big',front=((52,70,66+a*5,33-abs(a),72,60,True),),**{'e':'happy' if k%9 in(6,7) else 'open',**o})
def cheer(k): h=[0,3,5,3][k%4]; y=[30,24,20,24][k%4]; return bear(hy=3-h,m='big',e='happy',front=((22,72,10,y+4,4,60),(57,72,69,y+4,75,60)))
def vibe(k): a=S(k/8); d=[0,1,2,1][k%4]; return bear(hx_=a*2,hy=d,sq=d*.5,tilt=a*5,ears=(1-d,1-d),e='shut',m='open' if k%8<4 else 'cat',hair=-a*2)
S=lambda t: math.sin(t*math.pi*2); wipe=lambda p:[0,0,max(0,min(1,p))]; ON=[0,0,1]
def confetti(f,t,n=26,seed=8,x0=0):
    random.seed(seed)
    for i in range(n):
        x=random.randrange(x0,W); y=(random.randrange(H+16)+t*(3+i%2))%(H+16)-8
        if x>132 and y<68: continue
        f.rect(x+3*S((t+i)/12),y,*((5,3) if (t+i)%4<2 else (3,5)),('r','y','u1','g','v','cr')[i%6])
    return f
# ---------- 1 latte art ----------
def latte():
    F=Film(); base=V('8a5638')
    for y in(0,64): base.rect(0,y,W,30,'96603f'); 
    for y in(31,63,95): base.rect(0,y,W,2,'6b3f29')
    q=V(); q.ell(64,68,61,59,'6b3f29'); base.over(q); q=V(); q.ell(64,64,60,59,'f3c3d2'); q.ell(63,62.6,57,56,'ffe3ec'); base.over(q.out()); q=V(); q.ell(20,98,12,12,'h3'); q.out(); q.ell(20,98,5.5,5.5,'o'); q.ell(20,98,4,4,'ffe3ec'); base.over(q)
    q=V(); q.ell(64,64,49,48.4,'h2'); q.ell(63,62.8,47,46.4,'h3'); base.over(q.out()); base.ell(64,64,43,42.6,'o'); base.ell(64,64,41.4,41,'7a4730')
    def fr(milk,show,paper,ms,nm=1,st=0,k=0):
        b=base.copy()
        if milk>0:
            for j,c in enumerate(('a86a40','d3995f','e9bd8c')): r=40*min(1,milk*1.25-j*.12); r>0 and b.ell(64+2*math.cos(milk*9+j),64+2*math.sin(milk*9+j),r,r*.98,c,clip=((X_-64)/41.4)**2+((Y_-64)/41)**2<=1)
        f=V()
        if paper<1:
            y=round(8+paper*122); q=V(); q.rr(142,y,166,140,8,'fff6ea'); f.over(q.out()); y<100 and f.rect(156,y+42,138,2,'efd3c4')
        if st: paw(f,225,104+(st>1)*0,1.15 if st==1 else 1.0)
        F.add(b,f,ms,[64,64,39,0,show] if show>0 else None,top=[0,round(paper*122),1] if paper<.9 else None,name=wipe(nm) if nm>0 and paper==0 else None)
    fr(1,1,0,3200,1,2)
    for i in range(3): fr(1,1,0,160,1,2)
    for i in range(6): fr(i/7,0,1-(i/6)**.5 if i else 1,80,0)
    fr(.9,0,.12,80,0); fr(1,0,0,80,0)
    for i in range(7): fr(1,(i+1)/7,0,80,(i+1)/7)
    fr(1,1,0,260,1,0); fr(1,1,0,90,1,1)
    for i in range(3): fr(1,1,0,200,1,2)
    F.bake('welcome_latte',[T('top',225,30,46,150,'b0567c',None,bg='fff6ea'),T('name',225,70,120,150,'5b2a20',None,bg='fff6ea')],dict(tint=[list(hx('5b3020')),list(hx('fff0d8'))]),frontLast=False)
# ---------- 2 café ----------
def window(c,t,kind,x=10,y=8,w=100,h=62):
    night=kind!='day'; q=V(); q.rr(x-5,y-5,w+10,h+10,4,'b9774c'); c.over(q.out()); inside=(X_>=x)&(X_<x+w)&(Y_>=y)&(Y_<y+h); v=V('3a2d66' if night else '9ed3f2'); v.rect(0,y+34,W,H,'59407f' if night else 'c9e8f7')
    v.ell(x+82,y+16,10,10,'fff1c2'); night and v.ell(x+78,y+13,8.6,8.6,'3a2d66'); v.ell(x+20,y+h+12,46,26,'7a5a9c' if night else 'a9d3a4'); v.ell(x+84,y+h+14,46,28,'6a4b8c' if night else '8fc194')
    if kind=='snow': v.ell(x+20,y+h+14,46,23,'dfe8f5'); v.ell(x+84,y+h+18,46,27,'eef3fb')
    random.seed(5)
    for i in range(0 if kind=='day' else 16): fx,fy=random.randrange(w),random.randrange(h); yy=(fy+t*(2 if kind=='snow' else 9))%h; v.rect(x+(fx+round(2*math.sin(t*.4+i)))%w,y+yy,*((3,3) if kind=='snow' else (2,6)),'ffffff' if kind=='snow' else 'b9d9f2')
    c.a[inside]=v.a[inside]; c.rect(x+w//2-2,y,4,h,'b9774c'); q=V(); q.rr(x-9,y+h+3,w+18,7,3,'d08d5c'); c.over(q.out())
def cafe(name,kind,sad=False):
    F=Film(); wall=V('fbd3dd')
    for x in range(0,W,32): wall.rect(x,0,16,90,'f7c5d2')
    wall.rect(0,88,W,3,'a8606a'); wall.rect(0,91,W,H,'ffe9dc'); q=V(); q.ell(60,121,56,8,'h2'); q.ell(60,121,50,6,'h3'); wall.over(q)
    def fr(t,x,p,bf,ms,nm,f=None,hi=1):
        b=wall.copy(); window(b,t,kind); q=V(); q.rect(140,0,4,22,'b9774c'); q.rect(202,0,4,22,'b9774c'); q.out(); q2=V(); q2.rr(119,18,110,62,8,'4a2f3c'); q.over(q2.out()); b.over(q); b.put(bf,238,8)
        q=V(); q.rect(228,90,100,50,'c9855a'); q.out(); q2=V(); q2.rr(222,80,110,12,5,'ffe3ec'); q.over(q2.out()); b.over(q); heart(b,268,99,3)
        a=None
        if x is not None: shade(b,x+40,122,24); a=place(b,x,48,**p)
        F.add(b,f,ms,a,hi=ON if hi else None,name=wipe(nm) if nm>0 else None)
    if not sad:
        idle=lambda k: bear(m='cat',e='blink' if 0 else 'open',hy=[0,1][k//2%2],fx=-2)
        fr(0,20,dict(arms=WAVE(0)),bwave(2),3200,1,hearts(V(),4,(100,)))
        for k in range(6): fr(k+1,20,dict(arms=WAVE(k+1)),bwave(k+3),110,1,hearts(V(),k+5,(100,)))
        for k in range(3): fr(k+7,None,{},idle(k),130,0)
        for k in range(9): fr(k+10,-76+round((k+1)*96/9),walk(k),bear(m='o',e='open',fx=-3,hy=-1) if k<3 else bwave(k-3),85,(k-3)/5)
        for k,h in enumerate((0,-7,-10,-7,0)): fr(k+19,20,dict(arms=UP if h else WAVE(0),legs=((0,h),(0,h)),dy=h),bwave(k+6),75,1)
        for k in range(6): fr(k+24,20,dict(arms=WAVE(k)),bwave(k+1),100,1,hearts(V(),k,(100,)))
    else:
        sb=lambda k: bear(hx_=S(k/8),hy=2,m='wob',e='sad',ears=(4,4),front=((52,70,66+S(k/5)*4,35,72,60,True),),fx=-2)
        fr(0,14,dict(arms=WAVE(0)),sb(0),3000,1)
        for k in range(6): fr(k+1,14,dict(arms=WAVE(k+1)),sb(k+1),120,1)
        for k in range(8): fr(k+7,14-round((k+1)*92/8),walk(k),sb(k+7),95,1)
        for k in range(7): fr(k+15,None,{},bear(hy=3+(k%4>1),m='wob',e='sad' if k!=4 else 'shut',ears=(5,5),fx=-3),170,1)
        for k in range(5): fr(k+22,-78+round((k+1)*92/5),walk(k),sb(k),85,1)
    F.bake(name,[T('hi',174,34,40,102,'ffb3d0',None,bg='4a2f3c'),T('name',174,60,96,102,'fff6ea',None,bg='4a2f3c')])
# ---------- 3 record ----------
def record():
    F=Film(); base=V('4a2d52'); base.rect(0,104,W,30,'9a6240'); base.rect(0,102,W,3,'o'); q=V(); q.rr(5,5,122,122,10,'c24a7c'); q.rr(5,3,122,119,10,'h3'); base.over(q.out()); base.ell(64,64,57,56,'o'); 
    def bars(b,k,on):
        for i in range(8):
            x=139+i*10 if i<4 else 273+(i-4)*10; h=8+on*(14+13*math.sin(k*.9+i*1.7)+7*math.sin(k*1.7+i)); h=max(7,round(h)); q=V(); q.rr(x,122-h,8,h+20,3,('h3','y','u1','v')[i%4]); b.over(q.out('o',1))
    def fr(k,ang,ne,bf,ms,face=1,nm=1,on=1):
        b=base.copy(); b.ell(64,64,55,54.4,'2a1a26')
        for r in(49,40): b.ell(64,64,r,r-.4,'3f2a3a'); b.ell(64,64,r-2,r-2.4,'2a1a26')
        th=np.arctan2(Y_-64,X_-64); d=np.hypot(X_-64,Y_-64); b.m((np.abs(np.sin(th+.75))<.2)&(d<54)&(d>29),'574055'); 
        for j in(0,1): b.ell(64+45*math.cos(ang+j*math.pi),64+45*math.sin(ang+j*math.pi),3,3,'8a6480')
        b.ell(64,64,31,31,'o'); b.ell(64,64,29.4,29.4,'h3')
        bars(b,k,on); b.put(bf,184,64)
        f=V(); q=V(); a=math.radians(88+ne*17); x0,y0=115,18; x1,y1=x0+66*math.cos(a),y0+66*math.sin(a); q.line(x0,y0,x1,y1,2.2,'cr'); q.line(x1,y1,x1-7,y1+8,4.4,'cr'); f.over(q.out()); q=V(); q.ell(x0,y0,9,9,'cr2'); f.over(q.out()); f.ell(x0,y0,4.4,4.4,'r'); f.ell(64,64,2.6,2.6,'o'); f.ell(64,64,1.6,1.6,'w')
        F.add(b,f,ms,[64,64,26.6,ang,face] if face>0 else None,top=ON,name=wipe(nm) if nm>0 else None)
    A=math.pi*2/16; fr(0,0,1,vibe(1),3200)
    for k in range(16): fr(k+1,A*(k+1),1,vibe(k+2),85)
    for ne in(.5,0): fr(0,0,ne,bear(m='cat',fx=-3),90,ne>0,0,0)
    for k in range(4): fr(0,0,0,bear(m='o',fx=-3,hy=-(k%2)),85,(k+1)/4,0,0)
    for ne in(.5,1): fr(0,0,ne,bear(m='smile',fx=-3),90,1,0,0)
    for k in range(16): fr(k,A*(k+1),1,vibe(k+1),85,1,(k+1)/6)
    F.bake('welcome_record',[T('top',224,17,42,168,'ffb3d0','33191a'),T('name',224,50,96,166)])
# ---------- 4 level up ----------
def level():
    F=Film(); base=V('43306b'); base.ell(280,-10,120,60,'4f3a7a')
    for x,y,r in((150,14,2),(306,24,2.4),(140,70,2),(312,74,2),(20,14,2.4),(118,30,2)): base.ell(x,y,r,r,'fff1c2')
    for x,h,c,d in((-2,22,'d9954e','b06f35'),(62,42,'h3','h2')): q=V(); q.rr(x,H-h,64,h+20,6,c); base.over(q.out()); base.rect(x,H-h+10,64,h,d); [base.rr(x+i*16,H-h+6,16,9+(i%2)*4,5,c) for i in range(4)]
    def fr(k,x,y,p,bf,ms,new,burst=0):
        b=base.copy(); b.put(bf,186,66); f=V()
        if burst: 
            for i in range(10): a=i/10*6.28+.3; r=22+burst*7; f.ell(x+40+r*1.2*math.cos(a),y+34+r*math.sin(a),2.6,2.6,('y','h3','cr')[i%3])
        a=place(b,x,y,**p); F.add(b,f,ms,a,level=ON if new else None,before=None if new else ON,name=ON)
    A,B=(-10,31),(54,11); fr(2,*B,dict(arms=UP),cheer(2),3000,1)
    for k in range(4): fr(k,*B,dict(arms=UP if k%2 else WAVE(k)),cheer(k),100,1)
    for k in range(3): fr(k,*A,dict(arms=DOWN),bear(m='cat',fx=-3,hy=k%2),130,0)
    fr(3,A[0],A[1]+2,dict(arms=((-5,12),(5,12))),bear(m='o',fx=-3),120,0)
    for k in range(1,6): p=k/6; fr(k,A[0]+64*p,A[1]-20*p-16*math.sin(p*math.pi),dict(arms=UP,legs=((-3,-5),(3,-5))),bear(m='o',fx=-3,hy=-1),65,0)
    for k in range(5): fr(k,B[0],B[1]+(k==0)*2,dict(arms=UP),cheer(k),75,1,k+1)
    for k in range(8): h=-[0,5,8,5][k%4]; fr(k,B[0],B[1],dict(arms=UP,dy=h,legs=((0,h),(0,h))),cheer(k),85,1)
    F.bake('level',[T('level',226,27,104,166,'ffd98a'),T('before',226,27,104,166,'cbb4e6'),T('name',226,60,66,166)])
# ---------- 5 boost ----------
SC=('r','y','u1','g','v','cr')
def boost():
    F=Film(); base=V('ffc9dd'); base.ell(250,40,130,90,'ffd6e6'); base.rect(0,112,W,20,'h3'); base.rect(0,110,W,3,'o'); random.seed(9); SP=[]
    while len(SP)<24:
        a,r=random.uniform(-math.pi,0),random.uniform(23.5,27.5); SP.append((r*math.cos(a),r*math.sin(a),SC[len(SP)%6],len(SP)%2))
    def fr(k,n,shake,ms,arms=UP,h=0):
        b=base.copy(); d=[0,-3][k%2]*shake; bf=bear(e='happy',m='big' if shake else 'smile',fx=-2,hy=d*.4,front=()); b.put(bf,94,33); shade(b,38,118,28); a=place(b,-2,43,arms=arms,dy=h,legs=((0,h),(0,h))); f=V()
        q=V(); q.rr(38,4+d,26,22,5,'dff1f7'); q.out(); q2=V(); q2.rr(36,24+d,30,7,3,'r'); q.over(q2.out()); random.seed(2); [q.rect(41+random.randrange(17),9+d+random.randrange(12),4,3,SC[i%6]) for i in range(14)]; f.over(q)
        q=V(); q.line(114,100,88,84,5,'f2'); q.line(88,84,67,20+d,5,'f2'); q.ell(66,18+d,7,6.6,'f2'); q.out(); q.ell(64.5,16+d,3.4,2.4,'f3'); f.over(q)
        for x,y,c,u in SP[:n]: f.rect(37.5+x-1,43+33+h+y-1,*((4,3) if u else (3,4)),c)
        if shake: 
            for i in range(8): f.rect(40+(i*7)%22,34+(i*9+k*6)%18,*((4,3) if (i+k)%2 else (3,4)),SC[(i+k)%6])
        F.add(b,f,ms,a,top=ON,name=ON)
    fr(0,24,0,3200)
    for k in range(3): fr(k,24,0,110,UP,[0,-5,-3][k])
    for k in range(2): fr(k,0,0,140,DOWN)
    for k in range(13): fr(k,k*2,1,80,UP if k%4<2 else ((-6,-18),(6,-18)))
    for k in range(8): fr(k,24,0,85,UP,-[0,5,8,5][k%4])
    F.bake('boost',[T('top',244,36,50,140,'c24a7c',None,bg='ffd6e6'),T('name',244,72,112,142,'5b2a20',None,bg='ffd6e6')])
# ---------- 6 birthday ----------
def birthday():
    F=Film(); base=V('7a4d96'); base.ell(230,20,150,90,'8b5ba6')
    def fr(k,lit,bf,ms,p=None,conf=True):
        b=base.copy(); conf and confetti(b,k); b.put(bf,184,68); a=place(b,24,17,**(p or dict(arms=UP))); f=V(); h=p.get('dy',0) if p else 0
        q=V(); m=(Y_>=2+h+0)&(Y_<24+h)&(np.abs(X_-63.5)<=(Y_-2-h)*.62); q.m(m,'u1'); q.m(m&((Y_-h)//6%2==0),'r'); q.out(); q.ell(63.5,3+h,4,3.6,'y'); f.over(q.out('o',1)); 
        q=V(); q.ell(64,124,64,9,'cr'); f.over(q.out()); q=V(); q.rr(8,90,112,34,7,'k3'); q.out(); q.rr(8,90,112,14,7,'h3'); [q.rr(8+i*14,98,14,9+(i*5)%7,6,'h3') for i in range(8)]; q.rect(8,114,112,4,'cr'); f.over(q)
        for i,x in enumerate((16,104)):
            q=V(); q.rr(x,66,8,26,2,'u1' if i else 'y'); q.out(); q.rect(x,73,8,4,'w'); q.rect(x,82,8,4,'w'); f.over(q)
            if lit: d=(k+i)%2; q=V(); q.ell(x+4,56-d,4,7+d,'ff9a4a'); q.out('o',1); q.ell(x+4,58,2.2,4,'fff1a6'); f.over(q)
            elif k%5<4: f.ell(x+4+(k%2),58-(k%5)*4,3,3,'dcc3d0')
        F.add(b,f,ms,a,top=ON,name=ON)
    J=lambda k:(lambda h:dict(arms=UP,dy=h,legs=((0,h),(0,h))))(-[0,3,5,3][k%4])
    fr(0,1,cheer(2),3200)
    for k in range(8): fr(k+1,1,cheer(k),95,J(k))
    for k in range(4): fr(k+9,1,bear(m='o',e='shut',fx=-3,hx_=[0,1,2,3][k]),110,dict(arms=DOWN))
    for k in range(5): fr(k+13,k<1,bear(m='o',e='shut',fx=-5,hx_=-3),95,dict(arms=DOWN))
    for k in range(8): fr(k+18,0,cheer(k),90,J(k))
    F.bake('birthday',[T('top',224,17,42,170,'ffd98a'),T('name',224,50,96,168)])
# ---------- 7 the door ----------
def verify():
    F=Film(); base=V('5a3f6e')
    for y in range(0,112,16): [base.rr(x,y,30,14,3,'654878') for x in range(-32+(y//16%2)*16,W,32)]
    base.rect(0,112,W,20,'cfd3ee'); base.rect(0,110,W,3,'o'); q=V(); q.rr(22,4,92,120,8,'b9774c'); q.a[112:]=0; base.over(q.out()); base.rr(29,11,78,120,6,'h2'); base.a[112:]=V('cfd3ee').a[112:]; base.rect(0,110,W,3,'o'); base.rr(29,11,78,10,6,'h3')
    q=V(); q.rr(134,22,180,68,10,'4a2f3c'); base.over(q.out()); 
    for k in range(20):
        b=base.copy(); f=V(); b.put(bwave(k) if k<8 else bear(m='cat',hy=[0,1][k//2%2],e='shut' if k==14 else 'open',front=()),28,38); q=V(); 
        for x in(10,118): q.rr(x-4,78,8,44,2,'y'); q.ell(x,76,6,6,'y'); q.rr(x-8,118,16,6,2,'y2')
        r=V(); n=[(14+i*100/20,86+13*math.sin(i/20*math.pi)) for i in range(21)]; [r.line(*n[i],*n[i+1],3,'r') for i in range(20)]; f.over(r.out()); f.over(q.out())
        random.seed(21)
        for i in range(22): x=random.randrange(W); y=(random.randrange(140)+k*7)%140-6; (x<128 or y>94) and b.rect(x+2*S((k+i)/10),y,3,3,'w')
        F.add(b,f,2600 if k==0 else 110,None,top=ON,sign=ON)
    F.bake('verify',[T('top',224,42,44,166,'ffb3d0',None,bg='4a2f3c'),T('sign',224,69,84,168,'fff6ea',None,bg='4a2f3c')],frontLast=True)
# ---------- 8 rank ----------
def rank():
    F=Film(); base=V('4a2836'); base.ell(40,130,110,90,'573042'); q=V(); q.rr(92,76,218,22,10,'241627'); base.over(q.out('1c0f18'))
    for k in range(20):
        b=base.copy(); h=-[0,2,3,2][k%4] if k else 0; shade(b,44,124,26); a=place(b,4,48,arms=WAVE(k),dy=h*.6); F.add(b,None,2600 if k==0 else 95,a)
    F.bake('rank',[T('name',94,27,96,146,align='left'),T('level',94,60,56,150,'ffb3d0',align='left'),T('place',310,28,96,66,'ffd98a',align='right'),T('xp',201,113,40,210,'e9c3b2')],bar=dict(x=94,y=78,w=214,h=18,color=list(RGB['r']),light=list(RGB['h3']),dark=list(RGB['t1']),at=[1 if k==0 or k>9 else k/10 for k in range(20)]))
# ---------- 9 two people ----------
def meadow(t):
    c=V('a6d8f2')
    for x,y in((40,44),(262,40)): X=x+round(4*S(t/40)); c.ell(X,y,18,9,'ffffff'); c.ell(X-14,y+3,12,7,'ffffff'); c.ell(X+14,y+3,13,7,'ffffff')
    c.ell(70,150,170,70,'a9d3a4'); c.ell(270,152,170,66,'94c497'); c.rect(0,116,W,20,'7fb585'); return c
LN=lambda:[T('line',160,20,66,300)]
YP=46
def two(F,t,xa,xb,pa,pb,ms=90,f=None,bg=None):
    b=(bg or meadow)(t); 
    if bg is None: shade(b,xa+40,120,24); shade(b,xb+40,120,24)
    y=YP if bg is None else 22; A=place(b,xa,y,**pa); B=place(b,xb,y,**pb); F.add(b,f,ms,A,B); return b
def hop(h,arms=DOWN): return dict(arms=arms,dy=-h,legs=((0,-h),(0,-h)))
OR,OL=((-5,8),(8,-2)),((-8,-2),(5,8))
def hug():
    F=Film(); two(F,0,90,150,dict(arms=OR),dict(arms=OL),2800,hearts(V(),4,(150,166),60))
    for k in range(4): two(F,k,20,220,dict(arms=WAVE(k)),dict(arms=WAVEL(k)),130)
    for k in range(1,7): p=(k/6)**1.4; two(F,k+4,20+70*p,220-70*p,{**walk(k),'arms':OR},{**walk(k),'arms':OL},70)
    for k in range(14): a=[0,1,2,1,0,-1][k%6]; two(F,k+11,90+a,150+a,dict(arms=OR),dict(arms=OL),100,hearts(V(),k,(150,166),60))
    F.bake('pair_hug',LN())
def limb(f,x0,y0,x1,y1): q=V(); q.line(x0,y0,x1,y1,3,'k1'); f.over(q.out()); q=V(); q.ell(x1,y1,6,6,'cr2'); q.ell(x1-.6,y1-.9,5,4.9,'w'); f.over(q.out())
def pat():
    F=Film()
    def fr(k,d,ms): f=V(); limb(f,132,84,180,48+d); hearts(f,k,(232,),66); two(F,k,70,150,dict(arms=DOWN),dict(arms=DOWN,dy=1 if d>-3 else 0),ms,f)
    fr(3,0,2600)
    for k in range(18): fr(k,[0,-6,-9,-5][k%4],85)
    F.bake('pair_pat',LN())
def boop():
    F=Film()
    def fr(k,p,ms,h=0):
        f=V()
        if p>0: limb(f,112,86,112+66*p,84)
        if p>=1: [f.line(x,y,x+dx,y+dy,1.6,'y') for x,y,dx,dy in((186,62,3,-7),(174,60,-2,-7),(166,68,-6,-4))]
        two(F,k,46,160,dict(arms=DOWN),hop(h,UP) if p>=1 else dict(arms=DOWN),ms,f)
    fr(0,1,2600)
    for k in range(4): fr(k,0,130)
    for k in range(4): fr(k,(k+1)/5,80)
    for k,h in enumerate((4,8,9,6,2,0,0,0)): fr(k,1,90,h)
    F.bake('pair_boop',LN())
def slap():
    F=Film()
    def pil(f,x,y,a):
        co,si=math.cos(a),math.sin(a); u=(X_-x)*co+(Y_-y)*si; v=(Y_-y)*co-(X_-x)*si; q=V(); q.m(np.abs(u/22)**3.4+np.abs(v/15)**3.4<=1,'ffc4d8'); q.m(np.abs((u+1)/20)**3.4+np.abs((v+2)/12.6)**3.4<=1,'ffe3ec'); f.over(q.out()); heart(f,x-8,y-8,2); return f
    def fea(f,k):
        random.seed(5)
        for i in range(12): a,b=random.uniform(-1,1),random.uniform(.3,1); x=186+a*(10+k*7); y=74-b*k*7+k*k*.8; y<118 and f.rect(x,y,*((6,3) if (i+k)%2 else (3,5)),'w')
        return f
    two(F,0,56,170,dict(arms=OR),dict(arms=UP),2600,fea(pil(V(),146,76,.3),3))
    for k in range(4): two(F,k,40,160,dict(arms=WAVEL(k)),dict(arms=DOWN),110,pil(V(),30,54+(k%2)*2,-.9))
    for k,(x,y,a) in enumerate(((58,36,-.4),(104,44,0),(138,66,.3))): two(F,k+4,44+k*5,160,dict(arms=UP),dict(arms=DOWN),50,pil(V(),x,y,a))
    for k in range(10): two(F,k+7,56,160+min(k,4)*4,dict(arms=OR),hop([4,9,10,7,3,0,0,0,0,0][k],UP if k<7 else DOWN),85,fea(pil(V(),146-min(k,4),76,.3),k))
    F.bake('pair_slap',LN())
def ship(good):
    F=Film(); at=[]
    def bg(t):
        c=V('5b3f86' if good else '5a6680'); 
        if good: c.ell(160,140,240,80,'7a4d96'); c.ell(160,48,44,44,'fff1c2'); c.ell(144,34,8,6,'f0dca0'); c.ell(178,60,9,7,'f0dca0')
        else:
            for x in(40,120,200,290): c.ell(x,0,60,18,'6f7c98')
            random.seed(8)
            for i in range(26): x=random.randrange(W); y=(random.randrange(H)+t*12)%H; c.rect(x,y,2,8,'93a6c6')
        c.rect(0,98,W,40,'33203a'); c.rect(0,96,W,3,'o'); q=V(); q.rr(40,104,240,20,9,'1c0f18'); c.over(q.out('150a12')); return c
    def fr(k,g,ms,pa,pb,fill,f=None): two(F,k,120-g,120+g,pa,pb,ms,f,bg); at.append(fill)
    if good:
        fr(0,30,3000,dict(arms=OR),dict(arms=OL),1,hearts(V(),4,(152,),30))
        for k in range(10): fr(k,82-k*5.2,95,{**walk(k),'arms':WAVE(k)},{**walk(k),'arms':WAVEL(k)},(k+1)/11)
        for k in range(12): h=[0,2,3,2][k%4]; fr(k+10,30,95,hop(h,OR),hop(h,OL),1,hearts(V(),k,(152,),30))
    else:
        def br():
            f=V()
            for s in(0,1):
                q=V(); q.art(142+(-5 if s==0 else 5),24+s*2,HT,{'#':'r'},4); cut=158+(-5 if s==0 else 5)+np.array([(0,4,-4,0,4,-4,0,0)[max(0,min(7,(yy-24-s*2)//4))] for yy in range(H)])[:,None]; q.a[(X_>=cut) if s==0 else (X_<cut)]=0; f.over(q.out())
            return f
        fr(0,84,3000,dict(arms=DOWN),dict(arms=DOWN),1,br())
        for k in range(10): fr(k,34+k*5,95,{**walk(k)},{**walk(k)},(k+1)/11)
        for k in range(12): fr(k+10,84,95,dict(arms=DOWN),dict(arms=DOWN),1,br())
    F.bake('pair_ship_good' if good else 'pair_ship_bad',[T('a',8,17,56,110,align='left'),T('b',312,17,56,110,align='right'),T('pct',160,114,50,120)],bar=dict(x=42,y=106,w=236,h=16,color=list(RGB['r'] if good else hx('8fa3c4')),light=list(RGB['h3'] if good else hx('b9c8e0')),dark=list(RGB['t1'] if good else hx('6d80a0')),at=at))
ALL=dict(latte=latte,snow=lambda:cafe('welcome_cafe_snow','snow'),day=lambda:cafe('welcome_cafe_day','day'),rain=lambda:cafe('welcome_cafe_rain','rain'),bye=lambda:cafe('goodbye','rain',True),record=record,level=level,boost=boost,birthday=birthday,verify=verify,rank=rank,hug=hug,pat=pat,boop=boop,slap=slap,good=lambda:ship(1),bad=lambda:ship(0))
if __name__=='__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
