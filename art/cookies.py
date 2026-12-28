from cook import *
S={}; A={}
def s(n,q,*o): S['cookie_'+n]=add(q,*o)
def a(n,f,c,ms=90): A['cookie_'+n]=([f(k) for k in range(c)],ms if isinstance(ms,list) else [ms]*c)
s('smile',ck()); s('grin',ck('joy','big',arms=((-3,-6),(3,-6)))); s('heart_eyes',ck('heart','drool',arms=((3,5),(-3,5))),it(HE,17,30)); s('cool',ck(None,'smirk',b=None),sh(it(SHADE,9,17),0,-4))
s('smug',ck('halfl','smirk','flat',arms=((5,3),(-5,3)))); s('mad',ck('mad','frown','mad',arms=((5,4),(-5,4)),ch=False),it(VEIN,32,1)); s('cry',ck('closedsad','wob','sad',arms=((-1,6),(1,6))),it(TEAR,7,17),it(TEAR,28,19))
# in two halves
q=ck('x','tongue',legs=None,arms=None,cy=20,ch=False); z=G()
for y in range(N):
    cut=19+[0,1,2,1,0,-1,-2,-1][y//2%8]
    for x in range(N):
        if q.g[y,x]!='': z.put(x-(3 if x<=cut else -3),y+(0 if x<=cut else 2),q.g[y,x])
for y in range(4,38):
    for x in range(1,39):
        if z.g[y,x] in('n1','n2','n3','f','B') and (z.g[y,x-1]=='' or z.g[y,x+1]==''): z.g[y,x]='o'
s('broken',z,it(['nn','nN'],18,36),it(['n'],22,34))
q=G(); q.ell(19.5,36,16,6,'n3'); q.ell(19,35.5,15,5.5,'n2'); q.ell(16,34.5,10,4,'n1')
for x,y in((8,33),(28,35),(22,32),(13,36)): q.art(x,y,['ff','ff'])
for x,y in((3,29),(33,28),(11,26),(27,25)): q.art(x,y,['nn','nN'])
q.out(); q.art(13,30,E_['bead']); q.art(22,30,E_['bead']); q.art(18,36,['kkk']); s('crumbs',q)
q=ck('joy','cat',cy=14,r=11.5,legs=None,arms=None); s('milk',q,glass(22),it(['ww.','www','wwl'],8,20),it(['ww.','www','wwl'],29,20))
s('burnt',ck('half','frown','sad',pal='burnt',ch=False),*[shape(['.l','l.','.l','l.'],x,0,False) for x in(12,19,27)])
q=ck('shine','big'); 
for y in range(N):
    for x in range(N):
        if y<14+[0,1,3,3,1,0,2,4,3,1][x%10]-abs(x-19)//5 and q.g[y,x] in('n1','n2','n3','nh','f','B'): q.g[y,x]='p' if q.g[y,x]!='n3' else 'P'
for i,(x,y) in enumerate(((13,8),(18,6),(24,8),(28,12),(10,12),(20,10))): q.put(x,y,'yuwg'[i%4]); q.put(x+1,y+(i%2),'yuwg'[i%4])
s('iced',face(q,19.5,17.5,'shine','big'))
def poly(fn,pal='cookie'):
    a_,b_,c_,h_=PAL[pal]; q=G()
    for y in range(N):
        for x in range(N):
            if fn(x,y): q.g[y,x]=a_ if fn(x+3,y+3) else b_ if fn(x+1,y+1) else c_
    return q
hf=lambda x,y:(lambda X,Y:(X*X+Y*Y-1)**3-X*X*Y**3<=0)((x-19.5)/13.5,(18-y)/13.5)
q=poly(hf); [q.art(x,y,['fff','fff','ff.']) for x,y in((9,9),(27,8),(17,25),(24,20))]; q.out(); s('heart',face(q,19.5,17.5,'bead','cat'))
st=lambda x,y:(lambda t,d:d<=13.2+5*math.cos(5*t))(math.atan2(x-19.5,21-y),math.hypot(x-19.5,y-21))
q=poly(st); [q.put(x,y,c) for x,y,c in((19,6,'p'),(20,8,'u'),(8,17,'y'),(31,17,'p'),(12,31,'u'),(27,31,'y'))]; q.out(); s('star',face(q,19.5,21.5,'star','cat',ch=True))
q=G(); a_,b_,c_,h_=PAL['ginger']
for col,o in((c_,0),(b_,.6),(a_,1.5)):
    q.ell(19.5-o*.5,13-o*.5,11-o,10-o,col); q.ell(19.5-o*.5,28-o*.5,7.5-o,8-o,col)
    for x,y,rx,ry in((9,26,6,3.4),(30,26,6,3.4),(14.5,35,3.8,4.5),(24.5,35,3.8,4.5)): q.ell(x-o*.5,y-o*.5,rx-o*.8,ry-o*.8,col)
q.out(); [q.art(x,y,R) for x,y,R in((5,24,['w','w','w','w']),(33,24,['w','w','w','w']),(12,35,['wwwww']),(22,35,['wwwww']),(18,25,['hh','hh']),(18,29,['GG','GG']),(9,5,['.w.w.w.w.w.w.w.w.w.w.w'[0:21]]))]; s('gingerbread',face(q,19.5,14.5,'bead','cat'))
q=G(); 
for y0,p1 in((26,0),(6,0)): q.art(5,y0,['.'+'z'*28+'.']+['z'*30]*6+['.'+'z'*28+'.'])
RGB['z2']=(78,66,82); [q.put(x,y,'z2') for y0 in(26,6) for y in(y0+1,y0+4) for x in range(8,33,3)]
q.art(6,14,['w'*28]*11+['l'*28]); q.out(); z=G(); z.over(q); z.art(12,17,['kkk','wkk','kkk']); z.art(25,17,['kkk','wkk','kkk']); z.art(17,19,['k....k','.kkkk.']); [z.put(x,21,'x') for x in(9,10,29,30)]; s('sandwich',z)
q=G(); q.ell(19.5,14,14.5,9,'P'); q.ell(19,13.3,13.8,8.2,'p'); q.ell(14,9.5,6,2.5,'q'); q.ell(19.5,29,14.5,7,'P'); q.ell(19,28,13.8,6.2,'p'); q.art(5,18,['p'*29,'P.PP.PPP.P.PP.PP.PPP.P.PP.PP'.replace('.','p'),'w'*29,'w'*29,'s'*29,'P.PP.PPP.P.PP.PP.PPP.P.PP.PP'.replace('.','p')]); q.out(); q.art(11,10,E_['joy']); q.art(24,10,E_['joy']); q.art(16,13,M_['cat'][2]); [q.put(x,15,'h') for x in(9,10,29,30)]; s('macaron',q)
q=G()
for y in range(N):
    for x in range(N):
        d=math.hypot((x-19.5)/15,(y-24)/14)
        if d<=1 and not math.hypot((x-19.5)/6,(y-39)/9)<=1: q.g[y,x]='d3' if d>.93 else 'n1' if x<23 else 'n2'
q.art(19,11,['.N','N.','N.','.N']); q.art(27,6,['wwwwwwwwwww','whhwhwhhwhl','wwwwwwwwwwl']) ; q.out(); s('fortune',face(q,18.5,24,'rest','cat'))
def stackd(o=(0,0,0),e=('joy','bead','half')):
    z=G()
    for i,y in enumerate((31,20,9)):
        q=G(); x=19.5+o[i]; q.ell(x,y,14-i*1.5,6.6,'n3',3); q.ell(x-.4,y-.6,13.4-i*1.5,6,'n2',3); q.ell(x-1,y-1.2,12-i*1.5,4.8,'n1',3)
        for dx,dy in((-11+i,-2),(9-i,1),(0,-5)): q.art(round(x+dx),round(y+dy),['ff','ff'])
        q.out(); q.art(round(x-7),y-3,[r.replace('d','n') for r in E_[e[i]]]); q.art(round(x+3),y-3,[r.replace('d','n') for r in E_[e[i]]]); q.art(round(x-1),y+2,['k.k','.k.'] if i else ['kkk','.k.']); z.over(q)
    return z
s('stack',stackd())
def jar(k=0,lid=True,inner=None):
    z=G()
    if inner: z.over(inner)
    q=G()
    for y in range(14,39):
        for x in range(5,35):
            if not((x in(5,34)) and y in(14,38)):
                if z.g[y,x]=='' : q.g[y,x]='gl' if (x-y)%17==0 else ''
        q.g[y,5]='gl'; q.g[y,34]='gl2'
        z.put(4,y,'o'); z.put(35,y,'o')
    for x in range(5,35): z.put(x,39,'o'); q.g[38,x]='gl2'
    z.over(q); z.over(shape(['.p'+'p'*28+'p.','P'*32],4,14) if not lid else shape(['...'+'.'*9+'pppp'+'.'*9+'...','.'+'p'*26+'.','q'+'p'*27,'P'*28],6,9)); return z
inn=G(); 
for x,y in((12,33),(27,33),(19,23)): d=disc(x,y,6.5); d.out(); d.art(x-4,y-2,['kk','wk','kk']); d.art(x+2,y-2,['kk','wk','kk']); d.art(x-1,y+2,['kkk']); inn.over(d)
s('jar',jar(inner=inn))
q=G(); q.ell(19.5,27,16,11,'d3',2.3); q.ell(18.8,26.3,15.2,10.2,'d2',2.3); q.ell(17.5,25,13.5,8.6,'d1',2.3); q.ell(21,16,7,5,'d2'); q.ell(20,15.4,5.8,4,'d1'); [q.art(x,y,['ff','ff']) for x,y in((8,25),(29,28),(21,13),(17,34))]; q.out(); s('dough',face(q,19.5,28.5,'rest','o'))
s('thumbsup',ck('bead','cat',er='joy',arms=((-3,4),(None,None))),it(['..ww...','.www...','.www...','wwwwwww','wwwwwll','wwwwwwl','wwwwwll','.wwwwl.'],30,18)); s('king',ck('halfl','smirk',cy=20,r=12,legs=((0,0),(0,0)),top=it(CROWN,14,3)))
q=ck(None,None,arms=((-3,-5),(3,5))); 
for y in range(5,31):
    for x in range(N):
        if q.g[y,x] in('n1','n2','n3','nh','f','B','x') and not 14<=y<=20: q.g[y,x]='z'
q.over(shape(['zz..','zzzz','..zz'],32,9)); q.art(11,15,['kk...','kkkk.','kwwkk','kkwkk']); q.art(24,15,['kk...','kkkk.','kwwkk','kkwkk'],True); q.art(1,3,['l','l','l','l','l','l','B','B']); s('ninja',q)
s('sus',ck('half','flat',ch=False,bites=((12,-11,6.5),(5,-14,4)),arms=((4,2),(-3,3)),ex=1))
# ------------ moving ------------
c4=lambda k:[0,1,2,1][k%4]
def bnc(k): d=[0,-3,-6,-7,-5,-2][k]; return ck('joy','big',cy=18+d,sq=[2.5,0,-1,-.5,-.5,0][k],legs=((0,min(0,d+1)),(0,min(0,d+1))),arms=((-3,[4,0,-5,-6,-3,2][k]),(3,[4,0,-5,-6,-3,2][k])))
a('bounce',bnc,6,[80,60,60,80,60,60])
def run(k):
    t=k*math.pi/4; q=ck('wide','scream','sad',cx=21,cy=19+abs(math.sin(t))*-4,r=12,ang=t,legs=((round(6*math.cos(t)),-round(4*max(0,math.sin(t)))),(round(-6*math.cos(t)),-round(4*max(0,-math.sin(t))))),arms=((-3,-8+k%2*2),(3,-6-k%2*2)),ch=False)
    for x,y in((6-k%4,34),(2+k%3,37),(5-k%3,30)): q.art(x,y,['ll'])
    return add(lean(q,4),it(SW,35,2+k))
a('run',run,8,55)
a('dance',lambda k: lean(add(ck('joy','big' if k%4<2 else 'cat',cy=17.5+k%2,arms=((-3,-7 if k<4 else 4),(3,4 if k<4 else -7)),legs=((0,-2 if k in(1,2) else 0),(0,-2 if k in(5,6) else 0))),it(NOTE,0,8-k%4*2) if k<4 else it(NOTE2,34,8-k%4*2)),[-2,-3,-2,0,2,3,2,0][k]),8,85)
def roll(k):
    x=-14+k*6.2; an=k*math.pi/4; q=disc(x,24,12.5,ang=an); q.out(); cx,cy=x+5*math.cos(an-1.57)*.0,24
    if k%4==0: face(q,x,24,'x','wob',ch=False)
    else:
        for s0 in(-1,1): ux=x+math.cos(an)*6*s0-math.sin(an)*-2; uy=24+math.sin(an)*6*s0-math.cos(an)*2; q.art(round(ux)-1,round(uy)-1,['kwk','kkk','kkk'])
        q.art(round(x-math.sin(an)*5)-1,round(24+math.cos(an)*5),['kkk'])
    [q.put(int(x)-16-j,30+j%3*3,'l') for j in range(5)]; return q
a('roll',roll,9,70)
def dunk(k):
    y=[4,4,10,18,20,18,8,4][k]; q=ck('bead' if k<2 else 'gt' if k<6 else 'joy','wob' if k<2 else 'grit' if k<6 else 'big',cy=y+7,r=10.5,legs=None,arms=None,cx=19.5); z=add(q,glass(23))
    if k>5: [z.put(x,yy,'mk') for x,yy in((12,17),(13,20),(26,18),(19,21))]
    if k==3: [z.put(x,yy,'mk') for x,yy in((3,10),(5,14),(34,9),(36,14),(8,6),(31,5))]
    return z
a('dunk',dunk,8,[350,200,70,90,300,90,90,350])
BT=[(),((12,-10,6),),((12,-10,7),(14,0,6)),((12,-10,8),(13,2,8),(2,-13,6)),((12,-10,9),(12,3,10),(1,-13,9),(6,12,7))]
a('eaten',lambda k: ck(['bead','wide','wide','x','x'][k],['cat','o','scream','frown','flat'][k],ch=k<1,bites=BT[k],arms=((-3,4),(3,4) if k<2 else (None,None))) if k<5 else (add(G(),*[it(['nn','nN'],x,y) for x,y in((12,33),(20,35),(26,32),(17,30))]) if k==5 else ck('joy','big',arms=((-3,-6),(3,-6)))),7,[500,250,250,300,350,500,500])
def bake(k):
    q=G(); q.art(1,3,['z'*38]*33); q.art(4,9,['Y' *32 if (k//2)%2 else 'O'*32]*22); q.out(); q.art(4,5,['LL','LL']); q.art(9,5,['LL','LL']); q.art(30,5,['hhh'] if k<8 else ['ggg']); [q.put(x,29,'LL'[0]) for x in range(4,36)]
    t=k/8; r=7+min(3,t*3); p='dough' if k<4 else 'cookie'; d=disc(19.5,29-r*.9,r+(0 if k>3 else 1.5),p,sq=0 if k>3 else 1.5); d.out(); q.over(d); y=round(27-r); q.art(15,y,['kk','wk','kk'] if k!=5 else ['kkk']); q.art(23,y,['kk','wk','kk'] if k!=5 else ['kkk']); q.art(18,y+4,['kkkk'] if k<6 else ['k..k','.kk.']); 
    if k>7: q.over(it(SP2,5,11)); q.over(it(SP2,31,12))
    return q
a('bake',bake,10,[220]*8+[250,600])
def crumble(k):   # it breaks into round-ish pieces, each with its own outline, and they land in a heap
    base=ck('wide' if k<2 else 'x','o' if k<2 else 'wob',legs=None,arms=None,cy=19.5+(k==1),r=14)
    if k<2:
        if k==1:
            for x,y in((19,6),(20,7),(19,8),(18,9),(19,10),(20,11),(11,28),(12,27),(13,28),(28,27),(27,26),(28,25)): base.put(x,y,'o')
        return base
    C=[(13,12),(23,10),(29,18),(10,21),(20,20),(28,28),(15,29),(22,31)]; H=[(8,33),(17,28),(29,33),(3,35),(21,34),(34,35),(13,35),(25,30)]; t=min(1,(k-1)/5); z=G(); owner=[[min(range(8),key=lambda c:(x-C[c][0])**2+(y-C[c][1])**2) for x in range(N)] for y in range(N)]
    for c in(1,4,7,0,2,3,5,6):
        q=G(); cx,cy=C[c]; hx_,hy=H[c]; dx=round((hx_-cx)*t); dy=round((hy-cy)*t*t-5*math.sin(t*math.pi)*(1-t))
        for y in range(N):
            for x in range(N):
                g=base.g[y,x]
                if g not in('','o') and owner[y][x]==c and (x-cx)**2+(y-cy)**2<=(7-2.2*t)**2 and 0<=x+dx<N and 1<=y+dy<N-1: q.g[y+dy,x+dx]='n2' if g in('w','k','r','t','c') else g
        q.out(); z.over(q)
    return z
a('crumble',crumble,8,[500,250,90,90,90,90,90,600])
a('wave',lambda k: add(lean(ck('joy','big',ang=.12*[0,1,0,-1][k%4]),[0,4,0,-4][k%4]),it(['.ppppppp.','ppwpwpwpp','ppwpwpppp','ppwwwpwpp','ppwpwpwpp','ppwpwpwpp','.ppppppp.','.pp......'],30,1+k%2)),4,130)
def csob(k):
    q=ck('closedsad','scream','sad',cy=18+k%2,ch=False,arms=((2,-3),(-2,-3)))
    for i in range(4):
        t=(k+i*2)%8; 
        for s0 in(-1,1): q.put(round(19.5+s0*(9+t*1.4)),round(15-4*math.sin(t/8*3.14)+t*t*.35),'u'); q.put(round(19.5+s0*(9+t*1.4)),round(16-4*math.sin(t/8*3.14)+t*t*.35),'U')
    q.art(4,37,['.uuuuuuuuuuuuuuuuuuuuuuuuuuuuuu.','uUuuuwuuuuuUuuuuuwuuuuUuuuuuwuUu'[k:]+'u'*k,'U'*32]); return q
a('sob',csob,8,70)
def crage(k):
    q=ck('mad','grit' if k%4<2 else 'scream','mad',cx=19.5+(k%2*2-1),cy=19,r=12,pal='burnt' if k%2 else 'cookie',ch=False,arms=((-3,-7+k%2*3),(3,-4-k%2*3)))
    for i in range(7):
        H=[4,7,5,8][(k+i)%4]; x=6+i*4.5
        for j in range(H):
            for w in range(-((H-j)//3),(H-j)//3+1): X,Y=round(x+w),10-j+abs(i-3)*2; (q.put(X,Y,'H' if j<H-6 else 'Y' if j<H-3 else 'h') if 0<=X<N and 0<=Y<N and (q.g[Y,X]=='' or j<2) else None)
    return q
a('rage',crage,8,65)
def clove(k):
    q=ck('heart','cat',cy=18,sq=[0,.8,0,-.6][k%4],arms=((-3,-3),(3,-3)))
    for i in range(6): t=(k+i*1.33)%8; an=i*1.05; q.over(it(HS,round(18+(8+t*1.5)*math.cos(an)),round(14+(8+t*1.5)*math.sin(an)))) if t>3 else None
    return q
a('love',clove,8,95)
def csleep(k):
    b=[0,0,.5,1,1,.5,0,0][k]; q=G(); d=disc(19.5,27-b*.5,11.5,sq=2+b,ang=.4); d.out(); face(d,19.5,28,'rest','o' if 2<k<5 else 'tiny'); q.over(d); q.over(shape(['.'+'p'*32+'.']+['p'*34]*2+['q'*34]*2+['P'*34],3,33)); r=[1,1.5,2,3,3.6,3.6,2,1][k]; z=G(); z.ell(28,22-r,r,r,'u'); z.put(27,round(21-r),'w'); return add(q,z,it(Z1,31,max(0,8-k)),it(Z2,26,max(0,5-k//2)) if k>3 else G())
a('sleep',csleep,8,160)
random.seed(8); CF=[(random.randrange(40),random.randrange(40),random.choice('pyguhv')) for _ in range(28)]
def cparty(k):
    q=ck('joy','big',cy=20+k%2,r=12,arms=((-3,-8+k%2*2),(3,-8+k%2*2)),top=it(PARTY,15,1+k%2)); [ (q.put(x,(y+k*5)%40,c),q.put(x+1,(y+k*5)%40,c)) for x,y,c in CF]; return q
a('party',cparty,8,85)
def jam(k):
    q=ck('rest','cat',cy=19+c4(k)*.6,r=12,arms=((2,-4),(-2,-4))); y=round(19+c4(k)*.6)
    b=G(); [b.put(round(19.5+math.sin(math.radians(t))*(13+r)),round(y-math.cos(math.radians(t))*(13.5+r)),'p' if r else 'P') for t in range(-85,86,3) for r in(0,1)]; b.out(); 
    for x in range(N):
        for yy in range(y-2,N): b.g[yy,x]=''
    q.over(b); [q.over(it(['.qpp','qqpp','qppp','pppP','ppPP','.PPP'],x,y-4)) for x in(4,31)]; q.over(it(NOTE,0,8-k%8)); q.over(it(NOTE2,34,2+k%4)); return lean(q,[-1,0,1,0][k//2%4])
a('jam',jam,8,95)
def cjar(k):
    y=[30,30,22,15,13,13,13,22][k]; q=ck('bead' if k<6 else 'joy','cat',cy=y,r=10.5,legs=None,arms=None,ex=[0,0,0,0,-1,1,0,0][k]); lid=it(['...pppp...','.'+'p'*22,'P'*24],8,max(0,y-15)) if k>1 else None
    z=jar(inner=q,lid=False); return add(z,lid) if lid else jar(inner=q)
a('jar_peek',cjar,8,[500,150,70,70,350,350,400,70])
a('wobble',lambda k: stackd([(0,0,0),(0,1,2),(0,2,4),(0,1,2),(0,0,0),(0,-1,-2),(0,-2,-4),(0,-1,-2)][k],('gt','wide','joy') if k in(2,6) else ('bead','bead','joy')),8,100)
def clol(k): 
    an=math.sin(k*math.pi/2)*.25; q=disc(19.5,24-(k%2),13,ang=an); q.out(); face(q,19.5,24-(k%2),'gt','big'); z=G(); 
    for s0,h_ in((-1,[24,30][k%2]),(1,[30,24][k%2])): limb(z,19.5+s0*12,26,19.5+s0*17,h_); pass
    z.out(); return add(z.over(q),it(TEAR,2,12+k%2*2),it(TEAR,33,13-k%2*2))
a('lol',clol,4,80)
a('sparkle',lambda k: add(ck('shine','cat',cy=18,arms=((4,5),(-4,5))),*[it(SP if (k+i)%5==1 else SP2,x,y) for i,(x,y) in enumerate(((1,3),(33,2),(34,24),(0,25),(17,0))) if (k+i)%5<3]),5,120)
def skate(k):
    d=[0,0,-5,-9,-9,-5,0,0][k]; an=[0,0,0,.0,0,0,0,0][k]; q=ck('halfl','smirk',cx=19.5,cy=20+d*.9,r=10.6,legs=((-3,-4+d),(3,-4+d)),arms=((-4,-2),(4,-2)))
    b=shape(['p'*26,'.'+'P'*24+'.'],7,34+d); [b.over(shape(['ww','ww'],x,36+d)) for x in(10,27)]; [q.put(3+((k*7+j*9)%34),39,'l') for j in range(4)]
    return add(q,b)
a('skate',skate,8,75)
def punch(k):
    q=ck('mad','grit' if k in(1,2,4,5) else 'flat','mad',cx=15.5,cy=18,r=12,ch=False,arms=None); g_=['.hhhh.','hthhhh','hhhhhr','hhhhhr','.wwww.']
    L=[2,1,0,2,8,9][k]; R=[22,31,33,24,22,22][k]
    if R>28: z=G(); limb(z,24,20,R+1,20); q.over(z.out())
    q.over(it(g_,R,17)); q.over(it(g_,L+2,21)); 
    if k in(1,2): q.over(it(SP,35,10+k))
    return q
a('punch',punch,6,[120,60,140,120,60,140])
def crain(k):
    z=G()
    for i in range(7): y=(i*17+k*4)%56-8; x=[1,14,27,8,21,33,2][i]; d=disc(x+4,y+4,4.6,ang=k*.3+i); d.out(); d.art(x+2,y+3,['k']) ; d.art(x+5,y+3,['k']); d.art(x+3,y+5,['kk']); z.over(d)
    return z
a('rain',crain,14,70)
def swim(k):
    b=[0,1,1,0,-1,-1][k]; q=ck('joy','cat',cy=17+b,r=11,legs=None,arms=None,ang=.1*b); q.over(shape(['.'+'phhpphhpphhpphhpphhpphhp'+'.','PhhPPhhPPhhPPhhPPhhPPhhPPh'],7,25+b)); z=G()
    for x in range(N):
        t=29+round(1.2*math.sin((x+k*2.1)*.55))
        for y in range(t,N): z.g[y,x]='gl2' if y==t else 'mk' if (x+y)%9 else 'mk2'
    return add(q,z)
a('milk_swim',swim,6,110)
def rocket(k):
    y=[21,20,21,14,3,-12,-28,-28][k]; x=[0,1,-1,0,0,0,0,0][k]; q=ck('star' if k>2 else 'bead','big' if k>2 else 'cat',cx=19.5+x,cy=y,r=10.5,legs=None,arms=((-2,6),(2,6)) if k<3 else ((-2,9),(2,9))); 
    for sx in(13,24):
        H=0 if k==0 else [0,3,5,9,12,12,0,0][k]
        for j in range(H): [q.put(sx+x+w,y+11+j,'H' if j<H/3 else 'Y' if j<H*.66 else 'h') for w in range(-1+(j>H*.7),3-(j>H*.7))]
    if k in(3,4,5,6): [q.ell(19.5+dx*(k-2)*.7,37,4,2.4,'l') for dx in(-10,0,10)]
    return q
a('rocket',rocket,8,[400,120,120,70,70,70,100,300])
def flipc(k):
    w=[1,.7,.25,.7,1,.7,.25,.7][k]; q=ck('joy','cat',legs=None,arms=None,cy=19.5+[0,-1,-2,-1][k%4],r=14); z=G(); 
    if 2<k<6: q=disc(19.5,19.5,14,ang=2.2); q.out()
    for x in range(N):
        sx=19.5+(x-19.5)/w
        if 0<=sx<N: z.g[:,x]=q.g[:,int(sx)]
    if w<.5: 
        z=G()   # seen from the side: a thin cookie with round ends
        for y in range(5,34): e=2 if y in(5,33) else 1 if y in(6,32) else 0; z.g[y,15+e:24-e]='o'
        for y in range(6,33): e=1 if y in(6,32) else 0; z.g[y,16+e:23-e]='n2'; z.g[y,16+e:18]='n1'; z.g[y,21:23-e]='n3'
        for y in(11,18,25): z.g[y:y+2,18:20]='f'
    return z
a('spin',flipc,8,75)
assert len(S)==25 and len(A)==25,(len(S),len(A))
