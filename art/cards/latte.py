from cv import *
W,H=240,96
def table():
    c=Cv(W,H); random.seed(4)
    for i,(y,a,b) in enumerate(((0,'8a5638','7c4b31'),(24,'94603f','845236'),(48,'8a5638','7b4a30'),(72,'935e3d','825035'))):
        c.rect(0,y,W,24,a); c.rect(0,y+23,W,1,'5d3524'); c.rect(0,y,W,1,'a8714c')
        for k in range(9): x=random.randrange(-20,W); l=random.randrange(14,50); yy=y+random.randrange(3,21); c.rect(x,yy,l,1,b); c.rect(x+5,yy+1,max(3,l-14),1,b) if k%3==0 else 0
        for x in((70,190) if i%2 else (130,10)): c.rect(x,y,1,23,'5d3524')
    return c
def cup(c,cx=52,cy=49):
    c.ell(cx+2,cy+4,45,44,'5f3725'); c.ell(cx,cy,45,43.5,'33191a'); c.ell(cx,cy,44,42.5,'e9b9c8'); c.ell(cx-1,cy-1,42.5,41,'ffdbe6'); c.ell(cx,cy,37,35.6,'f3c3d2'); c.ell(cx+1,cy+2,35.5,34.5,'d58ea6')
    h=Cv(W,H); h.ell(cx-36,cy+23,8.5,8.5,'ff94bf'); h.ell(cx-36,cy+23,4,4,'ffdbe6'); h.outline(); c.over(h)
    c.ell(cx,cy,33.6,33,'33191a'); c.ell(cx,cy,32.6,32,'d95a8d'); c.ell(cx-.6,cy-.8,31.8,31,'ff94bf'); c.ell(cx,cy,29.6,29,'a93d6c'); c.ell(cx+.4,cy+.8,28.8,28,'5b3020'); 
    for a in range(200,262,3): c.put(round(cx+31*math.cos(math.radians(a))),round(cy+30.4*math.sin(math.radians(a))),'ffd6e6')
    return c
def coffee(c,k,cx=52,cy=49):   # k 0..1 how much milk is in
    c.ell(cx,cy+.3,28,27.3,'6d3b24'); c.ell(cx,cy,27.2,26.6,'8a5030')
    if k>0:
        r=26*min(1,k*1.3); col=['a86a40','c98d5c','e2b182']
        for i in range(260):
            t=i/260; a=t*11+k*7; rr=r*t
            for j in range(3): c.ell(cx+rr*math.cos(a+j*2.09),cy+rr*math.sin(a+j*2.09)*.98,1.5+1.6*k,1.5+1.6*k,col[(i//34+j)%3])
    return c
def receipt(top,n=99):
    c=Cv(W,H); x,y,w=112,top,86
    c.rect(x,y,w,98-y,'fff8ee'); c.rect(x+w-3,y,3,98-y,'efdfd0'); 
    for i in range(0,w,4): c.art(x+i,y-2,['.##.','####'],{'#':'fff8ee'})
    return c
def stamp(c,x,y,col='f0568c',l='ff94bf'):
    c.art(x,y,['....###...###....','...#####.#####...','...#####.#####...','.##.###...###.##.','####..........###','####..#####...###','.##..#######..##.','....#########....','...###########...','...###########...','....####.####....'],{'#':col}); return c
def paw(c,x,y):
    p=Cv(W,H); p.rect(x+10,y+26,26,96,'955839'); p.rect(x+11,y+26,22,96,'b9774c'); p.ell(x+23,y+20,21,17,'955839'); p.ell(x+22,y+19,19.5,15.5,'b9774c'); 
    for a,b in((7,6),(18,0),(29,0),(39,7)): p.ell(x+a,y+b,6.4,6.4,'955839'); p.ell(x+a-.6,y+b-.6,5.4,5.4,'b9774c')
    p.outline(); 
    for a,b in((7,6),(18,0),(29,0),(39,7)): p.ell(x+a,y+b,3.2,3.2,'ee9bb0')
    p.ell(x+23,y+20,10,8,'ee9bb0'); p.ell(x+22,y+18,7,4,'ffc4d4'); return c.over(p)
def deco(c):
    k=disc(11,11,9.5,ang=.6); 
    for (x,y) in((205,8),(214,30)): s=G(); s.over(disc(19.5,19.5,11 if y<20 else 9,ang=y/9)); outl(s); c.spr(s,x-8,y-8)
    for x,y in((104,8),(101,20),(106,84),(203,62),(232,58),(99,70)): c.ell(x,y,2.6,2,'33191a'); c.ell(x-.2,y-.2,1.8,1.3,'6d3b24'); c.put(x,y,'3f2015')
    for x,y in((200,46),(228,48),(212,52),(222,24)): c.rect(x,y,2,1,'e0a45c'); c.put(x+1,y+1,'b06f35')
    return c
T0=deco(cup(table()))
def steam(c,t):
    for i,x0 in enumerate((40,53,65)):
        for j in range(9):
            y=26-j*2.6-(t%4); x=x0+2.4*math.sin(j*.9+t*.8+i*2); 
            if y>1 and (j+i+t)%3: c.rect(x,y,2,2,'fff3ea' if j<4 else 'dcc3b4')
    return c
N=30; back=[];front=[];ms=[];face=[]; tx={k:[] for k in('shop','date','name','order','l1','l2','bye')}
def frame(milk,show,rows,st=False,pw=None,m=80,t=0,rt=3):
    b=coffee(T0.copy(),milk); 
    if milk>=1: b.ell(52,49,26.4,25.8,'e2b182'); b.ell(52,49,25,24.4,'c98d5c')
    b.over(receipt(rt)); back.append(b); f=steam(Cv(W,H),t)
    r2=lambda y:y
    for y in(16,56): f.rect(118,y+rt-3,72,1,'d9c4b2') if rows>1 else 0
    if rows>=7:
        random.seed(7); x=120
        while x<164: w=random.choice((1,1,2,3)); f.rect(x,88,w,8,'4a2a22'); x+=w+random.choice((1,2))
    if st: stamp(f,170,77)
    if pw is not None: paw(f,*pw)
    front.append(f); ms.append(m); face.append([52,49,24.6,0,show] if show>0 else None)
    for i,k in enumerate(('shop','date','name','order','l1','l2','bye')): p=max(0,min(1,rows-i)); tx[k].append([0,rt-3,p] if p>0 else None)
frame(1,1,7,True,None,3600,0)
for i in range(3): frame(1,1,7,True,None,220,i+1)
for i in range(7): frame(i/7,0,0,m=70,t=i,rt=[90,70,50,32,16,6,3][i])
for i in range(8): frame(.99 if i<7 else 1,(i+1)/8,(i+1)*.55,m=80,t=7+i)
for i in range(5): frame(1,1,4.4+(i+1)*.55,m=80,t=15+i)
for p,m in(((168,70),50),((166,44),40),((163,44),130),((166,58),50),((172,96),70)): frame(1,1,7,p[1]<90 and m!=50 or m in(130,) or p[1] in(58,96),p,m,20)
for i in range(3): frame(1,1,7,True,None,200,i)
text=lambda name,x,y,color,font='normal',align='left',max=72,big=False,**k: dict(name=name,x=x,y=y,color=list(hx(color)),font=font,align=align,max=max,big=big,at=tx[name],**k)
bake('welcome_latte',back,front,ms,dict(frontLast=True,face=dict(at=face,tint=[list(hx('6d3b24')),list(hx('fff0d8'))]),text=[
 text('shop',154,14,'d95a8d','normal','center',80),text('date',154,25,'a08474','small','center'),text('name',154,43,'33191a','bold','center',74,True),text('order',154,53,'8a5638','small','center'),
 text('l1',119,67,'5b3028','small'),text('l2',119,76,'5b3028','small'),text('bye',119,85,'d95a8d','small',max=54)]))
