from gif import *
import os,glob,random,math; os.makedirs('out',exist_ok=True)
for f in glob.glob('out/*'): os.remove(f)
def save(n,p): p.img(4).save(f'out/{n}.png')
HEART=['.rr.rr.','rHHrrrr','rHrrrrR','.rrrrR.','..rrR..','...R...']; HS=['r.r','rrr','.r.']; NOTE=['..pp','..pP','..p.','.pp.','ppp.','.p..']; Z=['wwww','..w.','.w..','wwww']; ZS=['www','.w.','www']; VEIN=['r.r','.R.','r.r']
MUG=['ssssssss..','sttttttSss','sssssssS.S','sspssspS.S','sspppppSs.','sssppssS..','ssssspSS..','.SSSSSS...']
o=dict
# ---- bear, still ----
save('bear_smile',fin(mk(o(pup=4,px=.5))))
save('bear_grin',fin(mk(o(pup=2,r=3.6),mouth='grin',brows='mad')))
save('bear_sus',fin(mk(o(px=1.6,lid=3),mouth='flat',brows=('flat','high'))))
save('bear_laugh',fin(mk(o(kind='gt'),mouth='laugh'),item(['.i.','bib','bbB','.B.'],0,19),item(['.i.','bib','bbB','.B.'],28,19)))
save('bear_derp',fin(mk(o(px=-1.4,py=-1.2),o(px=1.4,py=1.2),mouth='derp',tuft=1)))
save('bear_jaw',fin(mk(o(pup=1,r=4.1,oy=-1),mouth='jaw',sq=-1)))
save('bear_please',fin(mk(o(pup=5,r=4,py=.6),mouth='pout',brows='sad',ear=1)))
save('bear_love',fin(mk(o(kind='heart'),mouth='drool')))
save('bear_smug',fin(mk(o(px=-1.4,lid=3),mouth='smirk',brows=('flat','high'))))
save('bear_dead',fin(mk(o(kind='x'),mouth='derp',bl=False)))
save('bear_star',fin(mk(o(kind='star'),mouth='laugh')))
save('bear_side',fin(mk(o(px=2,pup=3),mouth='flat')))
save('bear_wink',fin(mk(o(pup=4),o(kind='line'),mouth='smirk',brows=('high','flat'))))
p=mk(o(kind='line'),mouth='smirk'); p.art(5,14,['kkkkkkkkkkkkkkkkkkkkk','kwkvvkkkk..kwkvvkkkkk','kkwkvkkkk..kkwkvkkkk.','.kkkkkkk....kkkkkkk..','..kkkkk......kkkkk...'],P); save('bear_cool',fin(p))
save('bear_kiss',fin(mk(o(kind='shut'),o(pup=4),mouth='kiss'),item(HS,24,21),item(HEART,24,1)))
p=mk(o(px=1,py=-1.4),mouth='flat',brows=('flat','high')); save('bear_hmm',fin(p,paw(6,27),item(['.vvv.','vV.Vv','...Vv','..vV.','..v..','.....','..v..'],26,0)))
save('bear_hug',fin(mk(o(kind='happy'),mouth='smile'),item(HEART,12,25),paw(5,27),paw(20,27,True)))
G=['...pp.pp...','....ppp....','ssssspssssS','sssssPssssS','ZZZZZPZZZZZ','ssssspssssS']; save('bear_gift',fin(mk(o(pup=5,r=4,py=.8),mouth='o',dy=-2),item(G,10,25),paw(4,27),paw(21,27,True)))
# ---- bear, moving ----
def phones(p):
    cx,cy,b,h=p.c; cx=int(cx)
    q=Px()
    for x in range(-9,11): 
        y=int(round(b-h*2-1+(abs(x-.5)/9)**3*3)); q.put(cx+x,y,'p1' if x<3 else 'p2'); q.put(cx+x,y+1,'p2' if x<3 else 'p3')
    for s in(-1,1):
        X=cx+(-14 if s<0 else 12)
        for y in range(8):
            for k in range(4):
                if y in(0,7) and k==(0 if s<0 else 3): continue
                q.put(X+k,int(b-15)+y,('ph' if y in(1,2) and k==1 else 'p1') if k<2 else 'p2')
    q.outline(); p.over(q); return p
fr=[]
for k in range(8):
    d=[0,1,2,1][k%4]; x=[-1,-1,0,1,1,1,0,-1][k]; f=phones(fin(mk(o(kind='shut' if k%4!=2 else 'happy'),mouth='smile' if k%4 else 'o',dy=min(d,1),sq=1 if d==2 else 0,flop=d%2))); f=tilt(f,x*2)
    n=[(0,9),(0,6),(1,3),(1,0),(27,9),(27,6),(26,3),(26,0)][k]; f.over(item(NOTE,*n)); fr.append(f)
gif('bear_vibe',fr,95)
fr=[]
for k in range(6):
    f=fin(mk(o(kind='happy'),mouth='laugh',dx=-2,dy=1))
    X,Y=[(22,4),(23,3),(24,3),(24,4),(24,3),(23,3)][k]; f.over(palm(X,Y)); fr.append(f)
gif('bear_wave',fr,[80,80,120,80,80,120])
fr=[]
for k in range(8):
    f=fin(mk(o(kind='gt'),mouth='sob',brows=None,ear=1,flop=1,sq=k%2)); 
    for s,x0 in((-1,7),(1,21)):
        for j in range(12):
            y=18+j; c='bh' if (j-k)%4==0 else 'b1'
            for w in range(4): f.put(x0+w,y,'b2' if w==3 else c)
    for x,s in((3,-1),(26,1)):
        t=k%4; f.put(x+s*t//2,24+[0,-2,-1,1][t],'b1'); f.put(x+2-s*t//2,26-[0,2,2,0][t],'bh')
    f.art(0,29,['.bbib..bbbbbbbbbbbbbbbibb.','bbbbbbibbbbbbbbbbbbibbbbbbbbbbbb','BbbBBbbbBBbbbbBBbbbbbBBbbbBBbbbB'],P); fr.append(f)
gif('bear_sob',fr,80)
fr=[]                                                        # rage: builds up, then explodes
for k in range(14):
    lv=min(k*2.6,16); hot=k>=7; dx=0 if not hot else [1,-1][k%2]
    f=mk(o(pup=3 if k<4 else 2,lid=1 if k<4 else 2,r=3.5) if not hot else o(pup=1,r=4),mouth='flat' if k<4 else 'wob' if k<7 else 'rage',brows='flat' if k<4 else 'mad',red=lv,bl=False,dx=dx,sq=-1 if hot and k%2 else 0); fin(f)
    if hot:
        for i,x in enumerate((6,14,22)):
            hh=[3,5,4,6][(k+i)%4]
            for j in range(hh):
                for w in range(-(hh-j)//2,(hh-j)//2+1): f.put(x+w+dx,7-j if i!=1 else 5-j,'y' if j<hh-3 else 'r' if j else 'r2')
        for s in(0,27): f.over(item([['.s.','sss','.sS'],['ss.','sssS','.SS.']][k%2],s,7-k%4))
    elif k>2: f.over(item(VEIN if k%2 else ['rr.rr','r...r','..R..','r...r','rr.rr'],24,2))
    fr.append(f)
gif('bear_rage',fr,[250,120,110,110,100,100,100]+[60]*7)
ck=lambda n: shift(cookie(cx=15.5,cy=15.5,r=5.6,eyes=n[0],mouth=n[1],bites=n[2]),0,0)
fr=[]                                                        # the cookie knows what's coming
seq=[('drool',0,'smile',()),('drool',0,'smile',()),('laugh',-1,'scream',()),('laugh',-3,'scream',()),('chew1',0,'x',((21,10,4),)),('chew2',0,'x',((21,10,4),)),('chew1',0,'x',((21,10,4),)),('laugh',-3,'x',((21,10,4),)),('chew1',0,'x',((21,10,4),(11,10,4))),('chew2',0,'x',((21,10,4),(11,10,4))),('chew1',0,'x',((21,10,4),(11,10,4))),('laugh',-3,'x',((21,10,4),(11,10,4))),('chew1',9,None,()),('chew2',9,None,()),('chew1',9,None,()),('smile',9,None,())]
for k,(m,dy,e,b) in enumerate(seq):
    f=fin(mk(o(pup=4,py=1) if m in('drool','laugh') else o(kind='happy'),mouth=m,dy=-1,sq=1 if m=='chew1' else 0))
    if dy<9:
        c=cookie(cx=15.5,cy=26+dy,r=5.4,eyes={'smile':'open','scream':'scared','x':'x'}[e],mouth={'smile':'ts','scream':'o','x':'ts'}[e],bites=[(x,y+10.5+dy,r) for x,y,r in b]); f.over(c); f.over(paw(5,25+dy)); f.over(paw(21,25+dy,True))
    if m.startswith('chew'):
        for x,y in((8,25+k%3),(23,24+k%2),(20,28)): f.put(x,y,'ck1'); f.put(x+1,y,'ck3')
    fr.append(f)
gif('bear_munch',fr,[350,250,100,140,120,120,120,110,120,120,120,110,120,120,120,500])
fr=[]                                                        # asleep, with the classic bubble
for k in range(14):
    b=0 if k<4 or k>11 else 1; f=mk(o(kind='shut',oy=b),mouth='drool',sq=b,dy=0,flop=b); fin(f)
    r=[0,.8,1.4,2,2.7,3.4,4,4,3.4,2.7,2,1.4,.8,0][k]
    if r>.7:
        q=Px(); cx,cy=19.5+r*.8,18.5-r*.4; q.ell(cx,cy,r+.3,r+.3,'b1'); q.ell(cx,cy,r-.6,r-.6,'bh') if r>1.3 else None; q.put(int(cx-r*.4),int(cy-r*.4),'w'); f.over(q)
    f.over(item(Z,26,max(0,9-k*2//3)) if k<11 else Px()); 
    if k>4: f.over(item(ZS,22,max(0,8-(k-4))))
    fr.append(f)
gif('bear_sleep',fr,130)
random.seed(4); conf=[(random.randrange(1,31),random.randrange(0,32),random.choice(['p1','y','b1','g','v'])) for _ in range(18)]; fr=[]
for k in range(8):
    x=[-1,-2,-1,0,1,2,1,0][k]; d=[0,1,0,1][k%4]; f=tilt(fin(mk(o(kind='gt' if k%4<2 else 'happy'),mouth='laugh',sq=d,dy=1)),x)
    f.over(item(['...yy...','...pp...','..ppPP..','..yyYY..','.pppPPP.','yyyyYYYY'],12+x*2,3+d)); hy=[0,2,4,2][k%4]
    f.over(paw(0,18-hy)); f.over(paw(26,14+hy,True))
    for a,y,c in conf: yy=(y+k*4)%32; f.put(a+k%2,yy,c); f.put(a+k%2+(0 if k%3 else 1),yy,c)
    fr.append(f)
gif('bear_party',fr,90)
base_=lambda **e: fin(mk(o(pup=3,**e),mouth='smile'))
fr=[]
for d,px in((26,0),(18,0),(13,0),(11,0),(11,-1.6),(11,-1.6),(11,1.6),(11,1.6),(11,0),(18,0),(26,0),(32,0)):
    q=shift(base_(px=px),0,d)
    if d<=13: q.over(paw(2,28)); q.over(paw(25,28,True))
    fr.append(q)
gif('bear_peek',fr,[80,80,80,350,300,250,300,250,400,70,70,500])
fr=[]
for k in range(10):
    y=[24,24,23,22,22,22,22,23,24,24][k]; sip=2<=k<=6; f=fin(mk(o(kind='shut') if sip else o(px=1.6,lid=2),mouth='smile',dy=-1,brows=None if sip else ('flat','high'))); f.over(item(MUG,11,y)); f.over(paw(5,y+2)); f.over(paw(21,y+2,True)); fr.append(f)
gif('bear_sip',fr,[300,300,80,80,250,250,80,80,300,300])
fr=[]                                                        # no thoughts, spinning
for k in range(12):
    a=k*math.pi/6; f=mk(o(px=1.8*math.cos(a),py=1.8*math.sin(a),r=3.9,pup=2),o(px=1.8*math.cos(-a+2),py=1.8*math.sin(-a+2),r=3.9,pup=2),mouth='wob',flop=k%6//3); fr.append(tilt(fin(f),[0,1,1,2,1,1,0,-1,-1,-2,-1,-1][k]))
gif('bear_dizzy',fr,80)
fr=[]                                                        # vibrating with excitement
for k in range(6):
    f=fin(mk(o(kind='heart' ),mouth='laugh',dx=[0,1,0,-1,1,-1][k],sq=k%2))
    for x,s in((0,0),(26,3)): 
        t=(k+s)%6; f.over(item(HS if t>2 else HEART,x if t<=2 else x+2,max(-2,11-t*2)))
    fr.append(f)
gif('bear_simp',fr,75)
# ---- cookie ----
save('cookie',cookie(r=12.4,cy=16,mouth='smile',px=.5))
save('cookie_side',cookie(r=12.4,cy=16,eyes='half',mouth='flat',px=1))
save('cookie_dead',cookie(r=12.4,cy=16,eyes='x',mouth='tongue',bites=((28,5,7),(21,2,4))))
save('cookie_happy',cookie(r=12.4,cy=16,eyes='happy',mouth='big'))
save('cookie_mad',cookie(r=11,cy=15,eyes='open',mouth='flat',brows='mad',legs=((0,-1),(0,-1)),arms=((3,3),(-3,3))))
fr=[]
for k in range(8):                                           # running for its life
    a=k*math.pi/4; b=[0,-1,-2,-1][k%4]; s=[0,1]
    f=cookie(cx=16.5,cy=13+b,r=9.3,eyes='scared',mouth='scream',brows='worry',px=-.8,legs=((round(4*math.cos(a)),round(-1.5*max(0,math.sin(a)))-b),(round(-4*math.cos(a)),round(-1.5*max(0,-math.sin(a)))-b)),arms=((-3,-5-(k%2)*2),(3,-7+(k%2)*2)))
    for x,y in((2,28-k%3),(5-k%4,30)): f.put(x,y,'s1'); f.put(x+1,y,'s2')
    f.art(29-k%2,4+k%4,['b','i','b'],P); fr.append(f)
gif('cookie_run',fr,60)
fr=[]
for k in range(8):                                           # a little dance
    x=[-1,-2,-1,0,1,2,1,0][k]; d=k%2; up=k<4
    f=cookie(cx=15.5+x,cy=14+d,r=9.3,sq=d,eyes='happy',mouth='big' if k%4<2 else 'smile',legs=((-x,-d-(2 if k in(1,2) else 0)),(-x,-d-(2 if k in(5,6) else 0))),arms=((-3,-6 if up else 3),(3,3 if up else -6))); f.over(item(NOTE,[0,27][k//4],[8,6,4,2][k%4]-1)); fr.append(f)
gif('cookie_dance',fr,90)
for n in('coffee.png','coffee_hot.gif','paw.png'): open('out/'+n,'wb').write(open('things/'+n,'rb').read())
