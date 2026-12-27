from rig import *
import random
A={}
def a(n,fr): A['bear_'+n]=([f for _,f in fr],[ms for ms,_ in fr])
def add(q,*o):
    for i in o: q.over(i)
    return q
def pr(rows,x,y,fl=False):
    q=G(); q.art(round(x),round(y),rows,fl); return outl(q)
def px(q,pts,c):
    for x,y in pts: q.put(round(x),round(y),c)
    return q
S1,S2=(9.5,38),(29.5,38)                 # shoulders
L=lambda x,y,p=0,*m:(S1[0],S1[1],x,y,p,*m)
R=lambda x,y,p=0,*m:(S2[0],S2[1],x,y,p,*m)
# 1 vibe: the head swings in an eight, ears and hair come late
fr=[]; hx=[0,-1,-2,-1,0,1,2,1]; hy=[0,1,3,1,0,1,3,1]
for k in range(8):
    p=(k-1)%8; q=rig(hx=hx[k],hy=hy[k],sq=[0,1,2,0][k%4],tilt=hx[k]*.8,ear=([0,-1,1,0][k%4],[0,-1,1,0][k%4]),tf=-hx[p]*1.2,cup=[0,-1,1,0][k%4],bx=hx[p]*.5,bsq=[0,0,1,0][k%4],e='joy' if k in(2,6) else 'shut',m='smile' if k%4 else 'cat',fx=hx[k]*.4)
    t=k/8; q.over(pr(NOTE,1-math.sin(t*6.28),28-t*22)); q.over(pr(NOTE2,34+math.sin(t*6.28),30-((t+.5)%1)*24)); fr.append((85,q))
a('vibe',fr)
# 2 lol: throws the head back, then folds forward and slaps the floor
fr=[]
for k,(d,s_,t,ms) in enumerate(((-2,-2,-2,90),(-3,-2,-3,70),(1,1,0,50),(4,3,1,90),(2,1,0,60),(4,3,1,80),(1,1,0,60),(4,3,1,80))):
    q=rig(hy=d,sq=s_,tilt=t,ear=((1,1) if d<0 else (-1,-1) if d==1 else (0,0)),e='gt',m='big',tf=-t,fy=-1 if d<0 else 1,front=(L(14,34),R([31,33,32,31,32,31,32,31][k],[30,27,31,37,33,37,33,37][k],0,34,36)),bsq=1 if d>2 else 0)
    c=k%4; q.over(pr(TEAR,4-c,17+d+c)); q.over(pr(TEAR,31+c,17+d+(c*2)%5)); 
    if d>3: q=px(q,((36,34),(38,32),(25,35)),'w')
    fr.append((ms,q))
a('lol',fr)
# 3 wave: real arm, head leans into it, one blink
fr=[]
for k,(x,y,h) in enumerate(((34,18,1),(36,17,2),(36,19,2),(35,16,1),(33,14,0),(32,15,0),(34,14,1),(36,17,2),(36,19,2),(35,16,1),(33,14,0),(32,15,0))):
    fr.append((75,rig(hx=-2.4-h*.5,tilt=-h*.8,tf=h*.8,ear=(0,-(h>1)),e='open' if k not in(4,5,6) else 'blink' if k==5 else 'soft',m='open' if k<9 else 'smile',arms=(),front=(R(x,y,1,36,33),),fx=.6,bx=-.5 if h>1 else 0)))
a('wave',fr)
# 4 dance: hips one way, arms the other
fr=[]
for k in range(8):
    s_=[-1,-1.4,-1,0,1,1.4,1,0][k]; d=[0,2,1,0,0,2,1,0][k]; u=[0,1,2,1][k%4]
    fr.append((80,rig(hx=s_*2,hy=d,sq=[0,2,0,-1][k%4],tilt=-s_*1.6,tf=-s_*2.2,bx=-s_*1.6,bsq=[0,1,0,0][k%4],ear=([1,0,-1,0][k%4],[1,0,-1,0][k%4]),e='joy' if k%4<2 else 'shut',m='open' if k%4 in(0,1) else 'smile',front=(L(5-s_,[17,15,18,25,31,32,31,25][k],1,4,33),R(34-s_,[31,32,31,25,17,15,18,25][k],1,35,33)))))
a('dance',fr)
# 5 spin: six drawn views and a wobbly landing
def view(k): 
    f=[0,4,None,'b','b','b',None,-4][k]
    if f=='b': return rig(back=True,tf=[0,0,0,-2,0,2][min(5,k)],hx=[0,0,0,-1,0,1][k])
    if f is None: return side(1 if k==2 else -1,tf=-1 if k==2 else 1)
    return rig(fx=f,hx=f*.3,tf=-f*.7,e='joy',m='open')
a('spin',[(130,rig(hy=1,sq=2,e='joy',m='smile',fx=-2,tilt=-1))]+[(m,view(k)) for m,k in zip((50,50,45,45,45,50),(1,2,3,4,5,6))]+[(m,view(k)) for m,k in zip((45,40,40,40,40,45,45),(7,1,2,3,4,5,6))]+[(60,view(7)),(110,rig(hx=2,tilt=2,tf=3,e='spiral',m='wob')),(110,rig(hx=-2,tilt=-2,tf=-3,e='spiral',m='wob')),(110,rig(hx=1,tilt=1,tf=2,e='spiral',m='wob')),(350,rig(e='joy',m='open',hy=-1,sq=-1,ear=(-1,-1)))])
# 6 sob: head shakes, tears in two arcs, puddle grows
fr=[]
for k in range(8):
    j=k%2; q=rig(hx=[0,1,0,-1][k%4]*.6,hy=1+j,sq=j,e='shut',b='sad',m='scream' if k<5 else 'wob',ear=(2,2),tf=[1,0,-1,0][k%4],ch=False,fy=0)
    hx_=[0,1,0,-1][k%4]*.6
    for s in(-1,1):
        x0=round(19.5+hx_+s*6.6)-2
        for y in range(22+j,38):
            wob=[0,0,1,1,0,0,-1,-1][(y+k)%8]*(1 if y>27 else 0); wd=4 if y>24 else 3
            for w_ in range(wd): q.put(x0+w_+(wob if s>0 else -wob),y,'w' if (y-k)%6<2 and w_==1 else 'U' if w_==wd-1 else 'u')
    for i in range(4):
        t=((k+i*2)%8)/8
        for s in(-1,1): X=19.5+s*(9+t*9); Y=36-14*t*(1-t)*2.2; q=px(q,((X,Y),),'u')
    w=[0,1,2,3,3,3,2,1][k]; q.art(2-0,37,['..'+'u'*32+'..','.'+'u'*34+'.','U'*36]); [q.put((7*i+k*3)%36+2,38,'w') for i in range(5)]; fr.append((75,q))
a('sob',fr)
# 7 rage: swallows it, trembles, blows up
fr=[]
for k in range(16):
    if k<3: q=rig(e='half',m='flat',b='flat',ch=False,hy=[0,0,1][k]); ms=[300,200,150][k]
    elif k<8: j=(k%2)*2-1; q=rig(e='mad',m='grit' if k>5 else 'wob',b='mad',ch=False,hx=j*.6,hy=1,sq=k-3,ear=(1,1),tn='red',to=(k-2)*6); ms=80
    else:
        j=[1,-1][k%2]; up=[-2,-2,-1,0,0,-1,0,-1][k-8]; q=rig(e='wide',m='scream' if k%4<2 else 'grit',b='mad',hx=j,hy=up+2,sq=[-3,-2,0,0,0,0,0,0][k-8],ear=(-2,-2) if k<10 else (j*.5,-j*.5),ch=False,tn='red',front=(L(5,28+j),R(34,28-j)),tf=j*1.5)
        for i,x in enumerate((11,16,20,24,29)):
            H_=[4,8,6,9,5][(k*2+i)%5]; base=9+up+abs(x-20)//4
            for y in range(H_):
                ww=(H_-y)//3
                for w in range(-ww,ww+1): 
                    X=x+w+(1 if (y+k)%4==0 else 0); q.put(X,base-y,'H' if y<1 else 'y' if y<H_*.4 else 'Y' if y<H_*.7 else 'h')
        for s in(-1,1): t=(k%4); q.over(pr([['ww','ww'],['.ww.','wwww','.ww.'],['.ww.','wwww','.ww.'],['l.','.l']][t],19+s*(15+t)-(3 if s<0 else 0),14-t*3))
        ms=60
    fr.append((ms,q))
a('rage',fr)
# 8 love: heartbeat, hearts float up swaying
fr=[]
for k in range(10):
    be=[0,2,1,2,0,0,0,0,0,0][k]; q=rig(hy=0,sq=[0,-1,1,-1,1,0,0,0,0,0][k],e='heart',m='smile',ear=([0,-1,1,-1,0,0,0,0,0,0][k],)*2,cheek='h' if be else 'CK',front=((None,None,16,33),(None,None,23,33)),tilt=math.sin(k/10*6.28)*1.2,tf=-math.sin(k/10*6.28)*1.5)
    for x,o,big in((3,0,1),(36,.35,0),(33,.7,1),(6,.55,0)):
        t=(k/10+o)%1; X=x+2*math.sin(t*9); Y=24-t*26; q.over(pr(HE if big and .15<t<.8 else HS,X-(3 if big else 1),Y))
    fr.append((85,q))
a('love',fr)
# 9 munch: looks at it, opens wide, bites, cheeks go left and right, happy
def mun(ck_,y,**k): 
    q=rig(**k); 
    if ck_: q.over(pr(ck_,16,y))
    paw_(q,14,y+5); paw_(q,26,y+5); return q
cr=lambda q,k: px(q,((11+k%3,30+k%4),(28-k%2,29+(k*2)%5),(25,33+k%3)),'n')
fr=[(350,mun(CK0,31,e='down',m='tiny',fy=1)),(120,mun(CK0,31,e='star',m='open',ear=(-1,-1),hy=-1)),(120,mun(CK0,28,e='gt',m='big',hy=-1,sq=-2)),(60,cr(mun(CK,28,e='gt',m=None,hy=1,sq=2,ear=(1,1)),0))]
for k in range(6): fr.append((95,cr(mun(CK,31,e='shut',m=['chewL','chewC','chewR','chewC'][k%4],fx=[-1.4,0,1.4,0][k%4],hy=k%2,sq=k%2,tf=[1,-1][k%2]),k)))
fr+=[(110,mun(CK,28,e='gt',m='big',hy=-1,sq=-2)),(60,cr(mun(CK2,28,e='gt',m=None,hy=1,sq=2,ear=(1,1)),1))]
for k in range(6): fr.append((95,cr(mun(CK2,31,e='shut',m=['chewL','chewC','chewR','chewC'][k%4],fx=[-1.4,0,1.4,0][k%4],hy=k%2,sq=k%2,tf=[1,-1][k%2]),k)))
fr+=[(90,mun(None,30,e='gt',m='big',hy=-1,sq=-1))]+[(95,cr(mun(None,33,e='shut',m=['chewL','chewC','chewR','chewC'][k%4],fx=[-1.4,0,1.4,0][k%4],hy=k%2,sq=k%2),k)) for k in range(4)]+[(650,rig(e='joy',m='tongue',ear=(-1,-1)))]
a('munch',fr)
# 10 type: paws hammer in turn, eyes run along the line, then ENTER
fr=[]
for k in range(14):
    if k<11: q=rig(hy=k%2,e='down',m='tiny' if k%4 else 'flat',fx=[-1,-1,-.5,0,0,.5,1,1,1.5,1.5,1.5][k],b='flat',tf=k%2,ear=(0,-(k%2))); l,r_=(32,35) if k%2 else (35,32)
    elif k==11: q=rig(hy=-1,sq=-1,e='mad',m='flat',b='mad',ear=(-1,-1)); l,r_=35,25
    else: q=rig(hy=1,sq=1,e='gt',m='open',ear=(1,1),b='mad'); l,r_=35,34
    limb_(q,12,39,10,l,8,37); limb_(q,27,39,30,r_,32,37); paw_(q,10,l); paw_(q,30,r_); q.over(pr(LAP,12,33)); 
    if k>=12: q=px(q,((33,28),(35,30),(31,26)),'y')
    fr.append(([60]*11+[160,90,350])[k] and (([60]*11+[160,90,350])[k],q))
a('type',fr)
# 11 game: leans with the curve, then wins
fr=[]
for k in range(16):
    s_=[0,1,2,2.5,2,1,0,-1,-2,-2.5,-2,-1,0,0,0,0][k]
    if k<12: q=rig(hx=s_,tilt=s_*.8,tf=-s_,fx=s_*.25,e='open' if k not in(5,6) else 'wide',m='tongue' if k<6 else 'grit',b='mad',bx=s_*.6,hy=k%2*.6); q.over(pr(PAD,13+s_,33+(k%2)-abs(s_)*.3)); paw_(q,11+s_,35+k%2+s_*.4); paw_(q,29+s_,35+(k+1)%2-s_*.4); ms=70
    else:
        u=[2,-4,-2,-3][k-12]; q=rig(hy=u if u>0 else u+2,sq=[3,-3,0,-1][k-12],e='star',m='scream' if k>12 else 'grit',ear=(-1,-1) if k>12 else (1,1),front=() if k==12 else (L(5,13,0,3,28),R(34,13,0,36,28))); 
        q.over(pr(PAD,13,33)) if k==12 else q.over(pr(PAD,26,4-(k%2))); ms=[90,80,200,300][k-12]
    fr.append((ms,q))
a('game',fr)
# 12 sleep: slow breathing, head sinks, bubble pops, he startles and drops off again
fr=[]
for k in range(16):
    t=k/12; b=math.sin(t*6.28*2)
    if k<13:
        d=1+k*.3; q=rig(hy=d,hx=k*.12,tilt=k*.12,sq=.6*b+.6,bsq=b,e='shut',m='o' if b>0.2 else 'tiny',tf=k*.12,ear=(1,1)); r_=.8+k*.3; z=G(); z.ell(25+r_*.6,26+d-r_*.5,r_,r_,'u'); z.ell(24.6+r_*.6,25.4+d-r_*.5,r_*.4,r_*.4,'w'); q.over(z); ms=130
        q.over(pr(Z1,30+k*.35,12-k*.8)); (q.over(pr(Z2,27+(k-5)*.5,13-(k-5)*.9)) if k>5 else None)
    elif k==13: q=rig(hy=-2,sq=-2,e='wide',m='o',ear=(-2,-2),ch=False); px(q,((26,22),(31,20),(33,25),(28,29)),'u'); ms=140
    elif k==14: q=rig(hy=0,e='wide2',m='tiny',fx=-1); ms=350
    else: q=rig(hy=1,e='soft',m='tiny'); ms=300
    fr.append((ms,q))
a('sleep',fr)
# 13 peek: ears first, looks left and right, spots you, ducks
def pk(d,h=True,**k): 
    q=sh(rig(body=False,**k),0,d); 
    if h: paw_(q,8,37); paw_(q,31,37)
    return q
a('peek',[(300,pk(40,False)),(80,pk(27,False,ear=(1,1))),(500,pk(24,False,ear=(-1,0))),(70,pk(19)),(60,pk(13,ear=(1,1),sq=-1)),(420,pk(15,fx=-2,m='tiny')),(60,pk(15,e='blink')),(420,pk(15,fx=2,m='tiny')),(60,pk(15,e='blink')),(200,pk(15,e='open')),(90,pk(12,e='wide',ear=(-2,-2),sq=-1)),(500,pk(14,e='joy',ear=(0,0))),(60,pk(19,e='gt')),(60,pk(30,False))])
# 14 party: jumps under a blower
random.seed(3); CF=[(random.randrange(40),random.randrange(44),random.choice(['p','y','u','g','v','h'])) for _ in range(22)]; fr=[]
for k in range(12):
    d=[3,0,-2,-1,1,3][k%6]; q=rig(hy=d+1,sq=[3,-2,-1,0,1,2][k%6],ear=([1,1,0,-2,-1,0][k%6],)*2,tf=[0,1,2,0,-1,0][k%6]*(1 if k<6 else -1),tilt=[1,-1][k//6]*1.2,e='joy' if k<6 else 'gt',m='big' if k<6 else 'open',front=(L(5,[27,16,12,12,18,26][k%6],1,4,30),R(34,[27,16,12,12,18,26][k%6],1,35,30)),hat=pr(PARTY,15,0) if 0 else None)
    hh=sh(pr(PARTY[1:],15,3),round([1,-1][k//6]*2),round(d+[1,0,-2,-1,0,1][k%6])-1); q.over(hh)
    for i,(x,y,c) in enumerate(CF):
        Y=(y+k*(44/12))%44-2; X=x+math.sin(k/12*6.28*2+i); q=q if (0<=round(X)<N and 0<=round(Y)<N and q.g[round(Y),round(X)]!='' and i%6) else px(q,((X,Y),(X+1,Y)) if (k+i)%4<2 else ((X,Y),(X,Y+1)),c)
    fr.append((70,q))
a('party',fr)
# 15 bongo
fr=[]
for k in range(12):
    l=[24,37,33,33,33,33,24,37,33,37,33,33][k]; r_=[33,33,24,37,24,37,33,33,24,33,24,37][k]; hit=l==37 or r_==37; s_=-1 if l<30 or l==37 else 1
    q=rig(hx=s_*.8,hy=2 if hit else 0,sq=2 if hit else -.5,ear=(-1,-1) if hit else (1,1),tf=-s_*1.5,tilt=s_,e='gt' if k in(9,11) else 'joy',m='open' if hit else 'smile'); q.over(pr(BONGO,7,33)); q.over(pr(BONGO,21,33)); u1,u2=(4 if l<30 else 12),(35 if r_<30 else 27); l2,r2=(20 if l<30 else min(34,l)),(20 if r_<30 else min(34,r_)); limb_(q,11,38,u1,l2,3,34); paw_(q,u1,l2); limb_(q,28,38,u2,r2,36,34); paw_(q,u2,r2)
    if l==37: q=px(q,((5,31),(3,33),(8,29)),'y')
    if r_==37: q=px(q,((34,31),(36,33),(31,29)),'y')
    fr.append((70,q))
a('bongo',fr)
# 16 gloomy: rain runs off him, sighs
fr=[]
for k in range(12):
    b=math.sin(k/12*6.28); q=rig(hy=3+b*.7,sq=b*.7+.5,bsq=b,e='down' if k not in(8,) else 'blink',b='sad',m='frown',ear=(2,2),tf=1,ch=False); c=pr(['....LLLLL.....','..LLLlllLL.LL.','.LlllllllLLlLL','LLllllllllllLL','VLLLLLLLLLLLVV','.VVVVVVVVVVVV.'],12+round(math.sin(k/12*6.28)),0); q.over(c)
    for i in range(8): x=13+i*2; y=7+(k*3+i*7)%18; Y=y if y<13 else None; q=px(q,((x,Y),(x,Y+1)),'u') if Y else q
    for i in range(4): t=(k+i*3)%12; s=[-1,1][i%2]; q=px(q,((19.5+s*(9+t*.7),11+t*t*.17),),'u')
    if 3<k<7: q.over(pr(['.ww','www','ww.'],27+k-3,29))
    fr.append((85,q))
a('gloomy',fr)
# 17 gasp
a('gasp',[(500,rig(e='open',m='cat')),(70,rig(e='blink',m='cat',hy=2,sq=2,ear=(1,1))),(50,rig(e='wide',m='scream',hy=-2,sq=-3,ear=(-2,-2),ch=False,front=(L(5,25),R(34,25))))]+[(65,add(rig(e='wide',m='scream',hx=[1,-1][k%2]*.6,hy=[-2,-1,-2,-1,-1,-1,-1,-1][k],sq=-2,ear=(-1,-1),ch=False,front=((None,None,10,29),(None,None,29,29)),tf=[2,-2][k%2]),pr(EX,34+k%2,2),pr(EX,3-k%2,2))) for k in range(8)]+[(200,rig(e='wide2',m='o',ear=(0,0),ch=False,front=((None,None,10,31),(None,None,29,31))))])
# 18 faint
a('faint',[(250,rig(e='wide',m='o',ch=False,tn='blue',to=16)),(90,rig(e='spiral',m='wob',hx=-2,tilt=-2,tf=-2)),(90,rig(e='spiral',m='wob',hx=2,tilt=2,tf=2)),(90,rig(e='spiral',m='wob',hx=-3,tilt=-3,tf=-3)),(110,rig(e='shut',m='tiny',hx=3,tilt=4,tf=2,hy=1)),(50,sh(rig(e='shut',m='o',hx=4,tilt=6,hy=4),-6,4)),(45,sh(rig(e='x',m='o',tilt=8,hx=-3,hy=5,body=False),-1,7)),(60,px(sh(rig(e='x',m='tongue',body=False,sq=4,ear=(2,2)),0,11),((2,37),(4,35),(37,37),(35,35)),'l')),(80,sh(rig(e='x',m='tongue',body=False,sq=1,ear=(-1,-1)),0,7)),(90,sh(rig(e='x',m='tongue',body=False,sq=3),0,9))]+[(140,add(sh(rig(e='x',m='tongue',body=False,sq=2+(k%4>1)*.6),0,9),*[pr(SP2,18+13*math.cos(k*.8+i*2.1),7+3*math.sin(k*.8+i*2.1)) for i in range(3)])) for k in range(7)])
# 19 money rain: bills flutter
BL=[['GGGGGG','GJJJJG','GGGGGG'],['.GGGGG','GJJJG.','GGGG..'],['GGGG','GGGG'],['GGGG..','GJJJG.','.GGGGG']]; fr=[]
for k in range(12):
    d=[0,1,2,1][k%4]; q=G(); q0=rig(hy=d*.8,sq=[0,1,2,0][k%4],ear=([0,-1,0,1][k%4],)*2,e='money',m='big',tilt=[1,-1][k//6],tf=[-1,1][k//6],front=(L(4,24+d,1,3,34),R(35,24+d,1,36,34)))
    for i,x in enumerate((1,9,17,25,33,5,29)): 
        y=(i*19+k*4)%48-6; o=pr(BL[(k//2+i)%4],x-1+2*math.sin(k/12*6.28*2+i),y); (q if i<4 else q0).over(o)
    q.over(q0); fr.append((75,q))
a('money_rain',fr)
# 20 deal with it
def sg(y,**k): q=rig(e='half',m=k.pop('m','flat'),b='flat',ch=False,**k); q.over(pr(SHADE,9,y)) if y>-5 else 0; return q
a('deal_with_it',[(300,sg(-9)),(90,sg(-3,fy=-.6)),(90,sg(1,fy=-.6)),(90,sg(5,fy=-.6)),(90,sg(9)),(60,sg(14)),(70,sg(19,hy=2,sq=2,ear=(1,1))),(90,sg(17,hy=-1,sq=-1,ear=(-1,-1))),(300,sg(17)),(110,sg(17,m='smirk',fx=.6,tilt=-1,hx=-.5)),(80,px(sg(17,m='smirk',tilt=-1,hx=-.5),((13,18),(14,17)),'w')),(80,add(sg(17,m='smirk',tilt=-1,hx=-.5),pr(SP,29,12))),(80,add(sg(17,m='smirk',tilt=-1,hx=-.5),pr(SP2,30,13))),(700,sg(17,m='smirk',tilt=-1,hx=-.5))])
# 21 bonk
HM=lambda x,y: pr(HAM,x,y); HB=pr(['.....LLLL.','....LlllLL','BBBBLlllLL','BBBBLlllLL','....LlllLL','.....LLLL.'],2,6)
HT=lambda dx,dy: add(sh(pr(['LLLLLLLLL','LllllllLL','LllllllLL','LllllllLL','LLLLLLLLL'],14,2),dx,dy),sh(pr(['BB']*2,0,0) if 0 else G(),0,0))
def hm(st):   # a big squeaky toy hammer
    q=G(); HD=['.HHHHHHHH.','Hqppppppph','HqpwppwppP','HppppppppP','HppwppwppP','HPPPPPPPPP','.PPPPPPPP.']; HD=[r.replace('H','q').replace('h','P') for r in HD]
    if st==0: [q.put(x,y,'y' if x<35 else 'Y') for x in(34,35) for y in range(5,20)]; q.art(29,0,HD)
    if st==2:
        [q.put(x,y,'y' if y<5 else 'Y') for y in(4,5) for x in range(24,40)]; q.art(16,0,[''.join(HD[c][r] for c in range(6,-1,-1)) for r in range(10)])
    return outl(q)
a('bonk',[(350,rig(e='open',m='cat')),(180,add(rig(e='up',m='tiny',fx=.8),hm(0))),(150,add(rig(e='up',m='tiny',fx=.8),sh(hm(0),1,-1))),(40,add(rig(e='wide',m='o',hy=0),sh(hm(2),3,-3))),(50,px(add(rig(e='gt',m='grit',hy=6,sq=7,bsq=2,by=1,ear=(3,3),ch=False),sh(hm(2),0,10)),((6,8),(8,5),(33,7),(35,10),(4,12)),'y')),(60,add(rig(e='gt',m='grit',hy=5,sq=6,ear=(2,2),ch=False),sh(hm(2),0,9),pr(SP,3,4),pr(SP,33,16))),(70,add(rig(e='x',m='wob',hy=-1,sq=-3,ear=(-2,-2),ch=False),sh(hm(2),3,-6))),(70,rig(e='x',m='wob',hy=2,sq=2,ear=(1,1),ch=False))]+[(110,add(rig(e='spiral',m='wob',hx=math.sin(k*1.05),tilt=math.sin(k*1.05)*1.5,tf=-math.sin(k*1.05)*2,ch=False),pr(['.pppp.','pppppp','pppppp'],17,7) if 0 else G(),*[pr(SP2,18+13*math.cos(k*1.05+i*2.1),5+3*math.sin(k*1.05+i*2.1)) for i in range(3)])) for k in range(6)])
# 22 zoomies: winds up, gone, dust, comes back the other way
def ln(q,x0,d,n=5):
    for i in range(n):
        for j in range(5+i%3*3): q.put(x0-d*(j+i%2*4),9+i*6,'w' if j<4 else 'l')
    return q
def z_(x,k,d=1):
    b=sh(side(d,'gt',tf=-d*2,hy=k%2-1),0,-1); z=G(); p=[(-6,0,5,-2),(4,-2,-5,0)][k%2]
    for a,c in((p[0],p[1]),(p[2],p[3])): f=G(); f.ell(19.5+a,38+c,2.8,1.9,'F2'); [f.put(round(19.5+a*.5)+u,36+v,'F2') for u in(-1,0,1) for v in(0,1)]; z.over(outl(f))
    z.over(b); q=sh(z,x,0); return ln(q,x+(4 if d>0 else 35)-2*d,d)
dust=lambda t: pr([['.ww.','wwww','.ww.'],['..ww..','.wwww.','wwwwww','.wwww.'],['.w..w.','w.ww.w','..ww..'],['l...l','..l..']][t],2-t,30-t)
a('zoomies',[(200,rig(e='open',m='cat',hx=0)),(90,rig(e='mad',m='smile',hx=1,tilt=-3,hy=2,sq=2,tf=2,bx=-1)),(110,rig(e='mad',m='grit',hx=1,tilt=-4,hy=3,sq=3,tf=2,bx=-2)),(40,z_(2,0)),(35,z_(14,1)),(35,z_(28,0)),(60,dust(0)),(60,dust(1)),(80,dust(2)),(120,dust(3)),(35,z_(30,0,-1)),(40,z_(16,1,-1)),(40,z_(2,0,-1)),(40,z_(-12,1,-1)),(35,z_(-28,0,-1)),(120,G()),(35,z_(-30,0)),(35,z_(-16,1)),(40,z_(-3,0)),(60,rig(e='gt',m='grit',hx=3,tilt=-3,sq=-1,tf=4,bx=2)),(70,rig(e='gt',m='smile',hx=2,tilt=-2,tf=-2,hy=1,sq=2)),(300,rig(e='joy',m='tongue'))])
# 23 jump
def jp(o,**k):
    q=rig(**k); z=G()
    for y in range(N):
        if 0<=y+o<N: z.g[y+o]=q.g[y]
    if o<0:
        for s,x in((-1,14.5),(1,24.5)): f=G(); f.ell(x+s*.5,41+o,3.6,2.6,'F1'); [f.put(round(x+s*.5)+i,41+o,'IE') for i in(-1,0,1)]; z.over(outl(f))
    if o<-3:
        w=8+o; [z.put(19.5+i if 0 else 20+i,39,'z') for i in range(-w,w)]
    return z
up=lambda y,yy=30: (L(5,y,1,3,yy),R(34,y,1,36,yy))
a('jump',[(160,jp(0,e='joy',m='smile',hy=2)),(90,jp(0,hy=5,sq=4,bsq=2,e='gt',m='flat',ear=(1,1),front=(L(8,36),R(31,36)))),(60,jp(0,hy=6,sq=5,bsq=3,e='gt',m='flat',ear=(1,1),front=(L(9,37),R(30,37)))),(45,jp(-1,hy=0,sq=-3,e='joy',m='open',ear=(2,2),front=(L(7,32),R(32,32)))),(50,jp(-4,hy=1,sq=-2,e='joy',m='big',ear=(2,2),front=up(26))),(60,jp(-6,hy=2,sq=0,e='joy',m='big',ear=(1,1),front=up(21))),(90,jp(-7,hy=2,sq=0,e='joy',m='big',ear=(-1,-1),front=up(18))),(60,jp(-6,hy=1,sq=0,e='joy',m='big',ear=(-2,-2),front=up(16))),(50,jp(-4,hy=1,sq=-1,e='joy',m='open',ear=(-2,-2),front=up(16))),(40,jp(-1,hy=0,sq=-2,e='joy',m='open',ear=(-2,-2),front=up(18))),(80,px(jp(0,hy=6,sq=5,bsq=3,e='gt',m='smile',ear=(1,1),front=(L(7,36),R(32,36))),((1,38),(2,36),(38,38),(37,36),(0,35),(39,35)),'l')),(70,px(jp(0,hy=1,sq=-1,e='joy',m='open',ear=(-1,-1)),((0,36),(39,36)),'l')),(70,jp(0,hy=3,sq=1,e='joy',m='smile'))])
# 24 idea
dots=lambda n: [pr(['ww','ww'],29+i*4,6-i*2) for i in range(n)]
gl=lambda q,k: px(q,((13,3),(12,8),(26,3),(27,8),(14,0),(25,0)) if k%2 else ((11,5),(28,5),(12,1),(27,1)),'y')
a('idea',[(260,add(rig(e='up',m='flat',fx=1,b=('flat','up'),front=(L(15,32),)),*dots(k))) for k in(0,1,2,3)]+[(80,rig(e='up',m='tiny',hy=2,sq=2,front=(L(15,33),))),(60,gl(add(rig(e='star',m='open',hy=1,sq=-3,by=-1,ear=(-2,-2),hx=-2,front=(R(35,20,0,37,32),)),pr(BULB,17,-1)),1))]+[(90,gl(add(rig(e='star',m='big',hy=[3,4,3,4,3,4,3,4][k],sq=[0,1][k%2],hx=-2.4,ear=(-(k%2),)*2,front=(R(35,[13,14][k%2],0,37,30),)),pr(BULB,17,0)),k)) for k in range(8)])
# 25 bye: waves, sinks, the paw is last
def by(d,x,y,**k): q0=rig(hx=-2.4,**k); q=sh(q0,0,d); q._cups=[sh(c,0,d) for c in q0._cups]; limb_(q,29,38+d*.6,x,y,36,30+d*.5); paw_(q,x,y,True); return q
fr=[(80,by(0,35+[1,1,0,-1,-2,-1][k%6],17+[0,1,0,0,1,0][k%6],e='open' if k<8 else 'sad',m='smile',tilt=[-1,-1.5,-1,0,0,0][k%6])) for k in range(12)]
for k,(d,py) in enumerate(((3,17),(8,16),(14,14),(21,13),(28,13),(34,14),(40,15))): fr.append((70,by(d,35+[1,-1][k%2],py+d*.35,e='sad',m='tiny',b='sad')))
for k in range(5): q=G(); limb_(q,33,42,33+[2,-2][k%2],30); paw_(q,33+[2,-2][k%2],29,True); fr.append((90,q))
for k in range(3): q=G(); paw_(q,33,33+k*3,True); fr.append((70,q))
fr.append((500,G())); a('bye',fr)
assert len(A)==25
if __name__=='__main__':
    from PIL import ImageDraw,ImageFont
    F=ImageFont.truetype('/home/claude/x/brew/Brew-Project/brew/Windows/fonts/Figtree_600SemiBold.ttf',12)
    for p in range(3):
        L_=list(A.items())[p*9:p*9+9]; W=Image.new('RGB',(12*122,9*130),(49,51,56)); d=ImageDraw.Draw(W)
        for j,(n,(f,ms)) in enumerate(L_):
            c=min(12,len(f))
            for i in range(c): g=f[i*len(f)//c].img(3); W.paste(g,(i*122,j*130+10),g)
            d.text((2,j*130-1),f'{n} {len(f)} frames',fill=(255,170,200),font=F)
        W.save(f'm{p}.png')
