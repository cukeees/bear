from cv import *
W,H=240,96
def room():
    c=Cv(W,H); c.rect(0,0,W,66,'f6c9d2')
    for x in range(0,W,12): c.rect(x,0,6,66,'f9d5dc')
    c.rect(0,50,W,16,'c98a78'); c.rect(0,49,W,2,'8a4a48'); c.rect(0,51,W,1,'e0a596')
    for x in range(4,W,20): c.rect(x,54,14,9,'b87768'); c.rect(x+1,55,13,8,'d59a88')
    c.rect(0,66,W,1,'5d3030')
    for y in range(67,H):                                        # floor: tiles that get bigger to the front
        row=sum(y>=e for e in(70,74,79,86,94)); ww=(y-44)*.62
        for x in range(W): c.put(x,y,'fff1e6' if (math.floor((x-120.5)/ww)+row)%2 else 'f3bcc7')
    c.rect(0,67,W,1,'c98a93')
    return c
def snow_window(c,t,night,x=78,y=7,w=52,h=36,kind='snow'):
    o=Cv(W,H); o.rect(x-3,y-3,w+6,h+6,'955839'); o.rect(x-2,y-2,w+4,h+3,'b9774c'); o.outline(); c.over(o)
    if night: c.grad(x,y,w,h,'2b2350','6d4a86',4); 
    else: c.grad(x,y,w,h,'8fc9ee','ffe3d0',4)
    if night: c.ell(x+40,y+9,5,5,'fff1c2'); c.ell(x+38,y+8,4.4,4.4,'2b2350')
    else: c.ell(x+40,y+9,5,5,'fff1c2')
    a='4a3468' if night else '7fae8a'; b='5d3f7c' if night else '9cc49f'
    c2=Cv(W,H); c2.ell(x+12,y+h+4,22,13,b); c2.ell(x+42,y+h+5,22,14,a); 
    for i,(hx_,hh) in enumerate(((6,9),(16,13),(27,8))): 
        c2.rect(x+hx_,y+h-hh-3,8,hh+3,a if i%2 else b)
        c2.put(x+hx_+2,y+h-hh,'ffd98a'); c2.put(x+hx_+5,y+h-hh+3,'ffd98a')
    if kind=='snow': c2.rect(x,y+h-3,w,3,'dfe8f5' if night else 'ffffff'); c2.ell(x+14,y+h-2,9,2.5,'dfe8f5' if night else 'ffffff')
    for yy in range(y,y+h):
        for xx in range(x,x+w):
            if c2.a[yy,xx,0]>=0: c.a[yy,xx]=c2.a[yy,xx]
    random.seed(5)
    for i in range(22 if kind!='sun' else 0):
        fx=random.randrange(w); fy=random.randrange(h); 
        if kind=='snow': xx=(fx+round(1.5*math.sin(t*.45+i)))%w; yy=(fy+t*(1 if i%3 else 2))%h; c.put(x+xx,y+yy,'ffffff'); (c.put(x+(xx+1)%w,y+yy,'ffffff'),) if i%5==0 else 0
        else: yy=(fy+t*5)%h; c.rect(x+fx,y+yy,1,min(3,h-yy),'b9d9f2')
    c.rect(x+w//2-1,y,2,h,'955839'); c.rect(x,y+h//2,w,2,'955839'); s=Cv(W,H); s.rect(x-6,y+h+2,w+12,4,'d08d5c'); s.outline(); c.over(s)
    for i in(0,1):                                                # little curtains
        o=Cv(W,H); xx=x-4 if i==0 else x+w-7
        for k in range(11): o.rect(xx+k,y-3,1,20+ (3 if k%4<2 else 1)-(k if i==0 else 10-k)//2,'ff94bf' if k%4<2 else 'f0568c')
        o.outline(); c.over(o)
def door(c,op=0,night=1,kind='snow'):
    o=Cv(W,H); o.rect(5,8,37,59,'955839'); o.rect(8,11,31,56,'33191a'); o.outline(); c.over(o)
    if op: 
        c.grad(9,12,29,55,*(('2b2350','6d4a86') if night else ('8fc9ee','ffe3d0')),4); c.rect(9,60,29,7,'dfe8f5' if kind=='snow' else '9cc49f' if kind=='sun' else '4a3468'); c.rect(9,12,6,55,'d95a8d'); c.rect(14,12,1,55,'a93d6c')
    else:
        c.rect(9,12,29,55,'f0568c'); c.rect(9,12,29,2,'ff94bf'); c.rect(9,12,2,55,'ff94bf'); c.rect(14,17,19,20,'33191a'); c.rect(15,18,17,18,'ffe3a6'); c.rect(23,18,1,18,'33191a'); c.rect(15,26,17,1,'33191a'); c.rect(14,42,19,19,'d95a8d'); c.rect(15,43,18,18,'ff7fb0'); c.ell(34,41,1.6,1.6,'ffe3a6')
def shelf(c):
    for y in(19,): 
        o=Cv(W,H); o.rect(150,y+18,84,3,'b9774c'); o.outline(); c.over(o); c.rect(150,y+18,84,1,'d08d5c')
        x=152
        for col,w,h in(('f0568c',9,12),('8fc9ee',8,10),('ffd98a',10,13),('b98ae0',8,11),('9cc49f',9,12)):
            o=Cv(W,H); o.rect(x,y+18-h,w,h,'f3e3dc'); o.rect(x+1,y+20-h+3,w-2,h-6,col); o.rect(x,y+16-h,w,3,'b9774c'); o.outline(); c.over(o); c.put(x+1,y+19-h,'ffffff'); x+=w+7
def machine(c,x=196,y=26): pass
def counter(c):
    o=Cv(W,H); o.rect(146,58,94,40,'b9774c'); o.rect(143,54,97,6,'ffdbe6'); o.outline(); c.over(o); c.rect(143,58,97,2,'e9b9c8'); c.rect(146,61,94,2,'8a4a34')
    for x in(152,182,212): c.rect(x,67,24,24,'955839'); c.rect(x+1,68,23,23,'c9855a')
def lights(c,t):
    for x in range(0,W): c.put(x,round(1+3.2*abs(math.sin(x/W*math.pi*4))),'5d3030')
    for i,x in enumerate(range(8,W,15)): y=round(3+3.2*abs(math.sin(x/W*math.pi*4))); col=('ffd98a','ff94bf','8fc9ee','fff1c2')[i%4]; on=(i+t//3)%3; c.rect(x-1,y,3,3,col if on else '9c6b6b'); c.put(x,y+3,col if on else '9c6b6b')
def sign(c,t):
    o=Cv(W,H); o.rect(149,6,68,0,'33191a')
def bearman(c,x,y,wave=None,e='open',m='smile',by=0,bl='pink'):
    f=rig(sq=0,e=e,m=m,by=by,arms='none'); 
    if wave is not None:
        g=G(); a=wave; hx_,hy_=30.5+4.2*math.sin(a),16-1.6*math.cos(a)*1; 
    c.spr(f,x,y); return f
def R(x,y,b=0,mx=None,my=None): return (30.5,34.5,x,y,b)+((mx,my) if mx is not None else ())
WV=((34,18,1),(36,17,2),(36,19,2),(35,16,1),(33,14,0),(32,15,0))
def waver(k,m='open'):
    x,y,h=WV[k%6]; return rig(hx=-2.4-h*.5,tilt=-h*.8,tf=h*.8,ear=(0,-(h>1)),e='open' if k%12 not in(5,) else 'blink',m=m,front=(R(x,y,1,36,33),),fx=-.6,bx=-.5 if h>1 else 0)
def cooky(k,walk=True,arm=None,hop=0):   # the newcomer: legs, arms and the rim; the face is put in later
    a=k%4; lg=(((-3,0),(3,0)),((0,-2),(0,0)),((3,0),(-3,0)),((0,0),(0,-2)))[a] if walk else ((0,-hop),(0,-hop)); 
    ar=arm or (((-3,3),(3,5)) if a<2 else ((-3,5),(3,3)))
    q=ck(None,None,cy=17.5-(1 if walk and a%2 else 0)-hop,r=14.4,legs=lg,arms=ar,ch=False,chips=False); [q.art(round(19.5+13.2*math.cos(w))-1,round(17.5-(1 if walk and a%2 else 0)-hop+13.2*math.sin(w))-1,['ff','fB']) for w in(-2.5,-1.2,-.2,.9,2.2)]; return q,17.5-(1 if walk and a%2 else 0)-hop
def heart(c,x,y,s=1):
    c.art(x,y,['.##.##.','#o####.'+'','#######','.#####.','..###..','...#...'] if s else ['#.#','###','.#.'],{'#':'f0568c','o':'ffd6e6'})
def shadow(c,x,y,w): 
    for i in range(-w,w+1):
        for j in(-1,0,1):
            if (i/w)**2+(j/1.6)**2<=1 and 0<=x+i<c.w: v=c.a[y+j,round(x+i)]; c.a[y+j,round(x+i)]=(v*.78).astype(int)
def board(c):    # chalk board on the counter, the name goes on it
    o=Cv(W,H); o.rect(147,63,90,31,'b9774c'); o.rect(149,65,86,27,'3a2a35'); o.outline(); c.over(o); c.rect(147,63,90,1,'d08d5c'); c.rect(149,65,86,1,'2a1d27')
    for x,y in((152,69),(230,69),(152,88),(230,88)): c.put(x,y,'ff94bf'); c.put(x+1,y+1,'ff94bf'); c.put(x+1,y,'ffd6e6'); c.put(x,y+1,'ffd6e6')
def ctop(c,t):   # things on the counter
    o=Cv(W,H); o.rect(200,37,18,17,'dff1f7'); o.rect(203,33,12,3,'f0568c'); o.outline(); c.over(o); 
    for i,(x,y) in enumerate(((202,48),(209,49),(205,43),(211,43),(207,39))): c.ell(x+2,y+2,3.2,3,'b06f35'); c.ell(x+1.8,y+1.8,2.5,2.3,'f0b46c'); c.put(x+1,y+2,'6a3b25'); c.put(x+3,y+1,'6a3b25')
    c.rect(202,39,1,12,'ffffff')
    o=Cv(W,H); o.rect(223,43,11,11,'fff8ee'); o.rect(234,45,3,1,'fff8ee'); o.rect(236,46,1,4,'fff8ee'); o.rect(234,50,3,1,'fff8ee'); o.outline(); c.over(o); c.rect(225,47,2,2,'f0568c'); c.rect(228,47,2,2,'f0568c'); c.rect(226,49,3,1,'f0568c'); c.rect(227,50,1,1,'f0568c')
    for j in range(6): (j+t)%4 and c.rect(227+round(1.6*math.sin(j*.9+t*.7)),39-j*2,2,2,'fff8ee')
def small_shelf(c):
    o=Cv(W,H); o.rect(194,25,44,3,'b9774c'); o.outline(); c.over(o); c.rect(194,25,44,1,'d08d5c'); x=197
    for col,w,h in(('8fc9ee',9,11),('ffd98a',10,12),('9cc49f',9,10)):
        o=Cv(W,H); o.rect(x,24-h,w,h+1,'f3e3dc'); o.rect(x+1,24-h+3,w-2,h-4,col); o.rect(x,22-h,w,2,'b9774c'); o.outline(); c.over(o); x+=w+4
def rug(c):
    o=Cv(W,H); o.ell(98,85,40,8.5,'d95a8d'); o.outline('8a2f56'); o.ell(98,85,36,7,'ff94bf'); o.ell(98,85,31,5.6,'d95a8d'); o.ell(98,85,28,4.8,'f7a8c6'); c.over(o)
def cafe(name,night,kind,words):
    base=room(); door(base,0); small_shelf(base); rug(base); opened=room(); door(opened,1,night,kind); small_shelf(opened); rug(opened)
    back=[];front=[];ms=[];face=[];tn=[];th=[]; t=[0]
    def fr(x,k,walk,op,bear_,m=90,arm=None,hop=0,hearts=(),nm=True,bub=None,excl=False):
        T=t[0]; t[0]+=1; b=(opened if op else base).copy(); snow_window(b,T,night,x=72,y=8,w=52,h=32,kind=kind); lights(b,T)
        b.spr(bear_,150,14); counter(b); ctop(b,T); board(b)
        if x is not None:
            q,cy=cooky(k,walk,arm,hop); top=51; shadow(b,x,top+38,11); b.spr(q,x-20,top)
            if x<44 and op:                                       # still behind the door frame
                keep=(room(),); 
            face.append([x-.5,top+cy,11.6])
        else: face.append(None)
        f=Cv(W,H); 
        for hx_,hy,s in hearts: heart(f,hx_,hy,s)
        if excl: f.art(168,3,['##','##','##','..','##'],{'#':'f0568c'})
        back.append(b); front.append(f if (f.a[...,0]>=0).any() else None); ms.append(m); tn.append([0,0] if nm else None); th.append([0,0] if nm else None)
    idle=lambda k: rig(m='cat',e='blink' if k==2 else 'open',fx=-2,hy=(0,1)[k%4>1])
    AR=lambda k: ((-3,4),(3,(-9,-11)[k%2]))
    fr(98,0,False,0,waver(2),3400,arm=AR(0),hearts=((122,52,1),(133,44,0)))
    for k in range(5): fr(98,0,False,0,waver(3+k),110,arm=AR(k//2),hearts=((122,52-k*2,1),(133,44-k*2,0)))
    for k in range(3): fr(None,0,False,0,idle(k),120,nm=False)
    fr(None,0,False,1,rig(m='cat',fx=-2),120,nm=False)
    fr(24,0,True,1,rig(m='o',e='wide' if 0 else 'big',fx=-2,hy=-2,ear=(-1,-1)),110,nm=False,excl=True)
    for k in range(9): fr(24+round((k+1)*7.4),k+1,True,k<4,rig(m='open' if k>2 else 'o',fx=-2.4+k*.08,hy=(0,-1)[k%2],ear=((0,0),(1,1))[k%2]) if k<4 else waver(k-4),85,nm=k>3)
    for k,h in enumerate((0,4,6,4,0)): fr(98,0,False,0,waver(k),75,arm=((-3,-8),(3,-8)) if h else AR(0),hop=h)
    for k in range(6): fr(98,0,False,0,waver(5+k),100,arm=AR(k//2),hearts=((122,56-k,1),)+(((133,50-k,0),) if k>2 else ()))
    # the name is written letter by letter once he is in
    n0=next(i for i,v in enumerate(tn) if v is None); on=[i for i in range(n0,len(tn)) if tn[i]]; 
    for j,i in enumerate(on): tn[i]=[0,0,min(1,(j-1)/7)] if j<9 else [0,0]
    T=lambda name,x,y,color,font='normal',max=72,big=False,at=None,**k: dict(name=name,x=x,y=y,color=list(hx(color)),font=font,align='center',max=max,big=big,at=at,**k)
    bake(name,back,front,ms,dict(frontLast=True,face=dict(at=face),text=[T('hi',192,75,'ffb3d0','small',70,at=th),T('name',192,88,'fff1e2','bold',82,True,at=tn)]))
if __name__=='__main__':
    for n,ni,kd in(('welcome_cafe_snow',1,'snow'),('welcome_cafe_day',0,'sun'),('welcome_cafe_rain',1,'rain')): cafe(n,ni,kd,None)
