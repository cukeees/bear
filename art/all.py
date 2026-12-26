from kit import *
import cook
import random,os,glob,math
S={}; A={}
h2=lambda y=33: (hand(10,y),hand(24,y))
def s(n,q,*o): S[n]=add(q,*o)
s('bear_smile',bear()); s('bear_happy',bear('joy','big')); s('bear_wink',bear('bead','tongue',er='joy')); s('bear_heart_eyes',bear('heart','drool')); s('bear_starstruck',bear('star','big'))
s('bear_cool',bear(None,'smirk'),it(SHADE,9,17)); s('bear_smug',bear('halfl','smirk',('flat','high'))); s('bear_sus',bear('half','flat',('flat','high'),ch=False)); s('bear_side_eye',bear('halfl','tiny',ch=False,edx=0)); 
q=bear('halfl','flat','mad',ch=False); q.over(it(['.bbbbbbbb.....','bbbbbbbbbbbb..','aaaaaaabbbbbb.'],8,33)); q.over(it(['....bbbbbbbb.','..bbbbbbbbbbb','.bbbbbbbbaaaa'],17,35)); q.over(it(['ccb','bbbb','ada'],16,35)); S['bear_nope']=q
FACEP=['..cbbb..','.cbbbbb.','cbbbbbba','bbbbbbba','bbdbdbba','abdbdbaa','.aaaaaa.']
s('bear_facepalm',bear('rest','flat',ch=False),arm(34,41,30,26,2.8),it(FACEP,24,17)); s('bear_angry',bear('mad','frown','mad',ch=False),it(VEIN,35,1)); s('bear_pout',bear('bead','pout','mad'))
s('bear_sad',bear('down','frown','sad')); s('bear_please',bear('big','tiny','sad'),hand(14,32),hand(20,32)); s('bear_tear',bear('bead','wob','sad'),it(SW,8,24)); s('bear_shock',bear('wide','o','high',ch=False)); s('bear_scared',bear('wide','scream','sad',ch=False,tn='blue',to=19),hand(6,25),hand(28,25))
s('bear_dead',bear('x','tongue',ch=False)); s('bear_dizzy',bear('spiral','wob')); s('bear_sick',bear('half','sick','sad',ch=False,tn='green',to=30)); s('bear_cold',bear('gt','grit',ch=False,tn='blue',to=26,hat=it(BEANIE,14,2)))
s('bear_hot',bear('rest','tongue','sad',tn='red',to=26),it(SW,8,12),it(SW,30,16)); s('bear_tired',bear('half','drool',ch=False)); s('bear_hmm',bear('up','flat',('flat','high')),hand(13,30),it(Q,34,0))
s('bear_shrug',bear('halfl','flat','high'),palm(1,29),palm(32,29)); s('bear_thumbsup',bear('joy','cat'),it(['..bb...','.bbb...','.bbb...','bbbbbbb','bbbbdda','bbbbbba','bbbbdda','.bbbba.'],27,28)); s('bear_peace',bear('bead','cat',er='joy'),it(['bb....bb','cbb..bbb','.cb..bb.','.cbbbbb.','.bbdbda.','.bbbbba.','..bbba..'],30,24))
s('bear_salute',bear('bead','flat','flat'),arm(37,34,33,20,2),it(['cbbb..','bbbbbb','.aabbb'],28,14)); s('bear_hug',bear('joy','cat'),it(HE,17,31),hand(9,33),hand(25,33))
F=lambda c: ['.%s.%s.'%(c,c),'%sy%s'%(c*2,c*2),'.yyy.','%sy%s'%(c*2,c*2),'.%s.%s.'%(c,c)]
s('bear_flowers',bear('bead','cat','up'),it(F('w'),12,31),it(F('q'),23,31),it(F('p'),17,31),hand(11,35),hand(23,35)); s('bear_cookie',bear('joy','chew'),it(CK,16,31),*h2()); s('bear_coffee',bear('half',None,'flat'),it(MUG,15,28),*h2(32)); s('bear_pizza',bear('shine','drool'),it(PIZ,16,31),*h2())
s('bear_ramen',bear('joy','cat'),it(BOWL,15,32),hand(9,34),hand(25,34)); s('bear_cake',bear('shine','big'),it(CAKE,15,31),hand(9,34),hand(24,34)); s('bear_icecream',bear('joy','tongue'),it(ICE,24,24),hand(25,33)); s('bear_gift',bear('bead','cat','up'),it(GIFT,15,32),hand(9,34),hand(24,34)); s('bear_read',bear('down','flat'),it(BOOK,13,31),hand(8,33),hand(26,33))
s('bear_nerd',bear('bead','fang'),it(GLASS,10,17) if 0 else (lambda z:(z.art(8,17,GLASS[:1]) or z))(G())); g=S['bear_nerd']; g.over(bear('bead','fang')); 
for s0 in(0,15): 
    for x in range(8,17):
        for y in range(16,25):
            if (x in(8,16))!=(y in(16,24)) : g.put(x+s0,y,'z')
for x in range(17,23): g.put(x,19,'z')
s('bear_crown',bear('halfl','smirk','flat',hat=it(CROWN,14,4))); s('bear_cowboy',bear('half','smirk',hat=it(COWB,11,4))); s('bear_chef',bear('joy','cat',hat=it(CHEF,14,2)),); s('bear_angel',bear('rest','cat',hat=it(HALO,14,0))); s('bear_devil',bear('mad','fang','mad',ch=False),it(HORN,11,3),it(HORN,26,3,True))
s('bear_rich',bear('money','big'),it(CASH,15,33),*h2()); s('bear_detective',bear('halfl','flat',('high','flat')),it(MAG,23,17),hand(29,24))
cl=bear('wide','big','high',ch=False); 
for x,y in((4,14),(3,17),(5,11),(33,14),(34,17),(32,11)): cl.over(it(['.hh.','hhhO','hhOO','.OO.'],x,y))
cl.over(it(['hhhh','htth','hhhh','.hh.'],18,21)); S['bear_clown']=cl
s('bear_trophy',bear('joy','big'),it(TROPH,15,32),hand(9,34),hand(25,34)); s('bear_w',bear('joy','cat'),sign('W')); s('bear_l',bear('halfl','frown',ch=False),sign('L')); s('bear_yes',bear('joy','cat'),sign('YES')); s('bear_no',bear('half','flat','mad'),sign('NO')); s('bear_brb',bear('bead','cat'),sign('BRB'))
gh=G(); gh.ell(19.5,21,13,14,'w',2.4); gh.art(6,22,['w'*27]*14); gh.art(6,36,['www.wwww.wwww.wwww.wwww.www']); gh.ell(26,27,6,8,'l',2); gh.ell(24,26,6.5,9,'w',2); gh.out(); gh.art(12,18,['kkkk','kwkk','kkkk','kkkk','.kk.']); gh.art(23,18,['kkkk','kwkk','kkkk','kkkk','.kk.']); gh.art(18,26,['kkk']); gh.art(9,24,['xxx']); gh.art(28,24,['xxx']); S['bear_ghost']=gh
# ---------------- moving ----------------
def a(n,f,c,ms=90): A[n]=([f(k) for k in range(c)],ms if isinstance(ms,list) else [ms]*c)
sn=lambda k,n,p=0: math.sin(2*math.pi*k/n+p)
def vibe(k): d=[0,1,2,1][k%4]; return add(lean(bear('joy' if k%4==2 else 'rest','sing' if k%4<2 else 'cat',dy=d),[-1,-2,-1,0,1,2,1,0][k]),it(NOTE,0,30-k*2%8),it(NOTE2,34,24+k*2%8))
a('bear_vibe',vibe,8)
a('bear_lol',lambda k: add(bear('gt','big',dy=k%2),it(TEAR,5,20+k%2+k//2),it(TEAR,30,21-k%2+k//2)),4,80)
a('bear_wave',lambda k: add(bear('joy','big'),arm(33,38,34+[0,1,2,1][k%4],28),palm([30,31,32,31][k%4],[20,19,20,19][k%4])),4,110)
a('bear_dance',lambda k: add(lean(bear('joy','cat',dy=k%2),[-3,-2,0,2,3,2,0,-2][k]),palm(1,[17,20,24,28,30,28,24,20][k]),palm(32,[30,28,24,20,17,20,24,28][k])),8,85)
a('bear_jump',lambda k: sh(squash(bear('joy','big'),[4,1,0,0,0,1][k]),0,[0,-3,-7,-8,-6,-2][k]),6,[90,60,60,80,60,60])
def spin(k):
    q=bear('joy','cat'); w=[1,.6,.15,.6,1,.6,.15,.6][k]; z=G()
    if 2<k<6: 
        H,Bo=headc(); q=add(sh(Bo),sh(H)); 
        for y in range(33,40):
            for x in range(N):
                if q.g[y,x] in('m','M'): q.g[y,x]='b'
    for x in range(N):
        sx=19.5+(x-19.5)/w
        if 0<=sx<N: z.g[:,x]=q.g[:,int(sx)]
    return z
a('bear_spin',spin,8,70)
def sob(k):
    q=bear('gt','scream','sad',dy=k%2,ch=False)
    for x0 in(9,25):
        for y in range(22,40):
            for w in range(5): q.put(x0+w,y,'U' if w==4 else 'w' if (y-k)%5==0 and w<2 else 'u')
    q.art(0,38,['u.uuuuuuuwuuuuuuuuuuuuwuuuuuuuuuuu.u.uuu'[k%4:]+'uuuu','U'*40]); return q
a('bear_sob',sob,4,80)
def rage(k):
    hot=k>=5; q=bear('mad' if not hot else 'wide',['flat','flat','frown','frown','wob'][k] if not hot else 'grit','mad',dx=(k%2*2-1) if hot else 0,ch=False,tn='red',to=min(4+k*6,40) if k else 1)
    if hot:
        for i,x in enumerate((9,16,23,30)):
            H=[3,6,4,5][(k+i)%4]
            for j in range(H):
                for w in range(-((H-j)//2),(H-j)//2+1): q.put(x+w,8-j-(2 if i in(1,2) else 0),'H' if j<H-4 else 'Y' if j<H-2 else 'h')
    return q
a('bear_rage',rage,11,[200,120,120,120,120]+[60]*6)
def hearts(k):
    q=bear('heart','cat',dy=k%2)
    for x,p,b in((0,0,1),(33,4,1),(15,2,0),(27,6,0)): t=(k+p)%8; q.over(it(HE if b and t<5 else HS,x,14-t*2 if b else 8-t))
    return q
a('bear_love',hearts,8,100)
a('bear_kiss',lambda k: add(bear('rest' if k<3 else 'bead','kiss',er='joy' if k>2 else None),it(HS if k<4 else HE,20+min(k,6)*2,26-k*3)) if k>1 else bear('rest','kiss'),9,100)
a('bear_munch',lambda k: add(bear('joy' if k%2 else 'shine' if k==0 else 'joy',['big','chew','wob','big','chew','wob','big','chew','wob','cat'][k],dy=k%3==1),*( [it([CK0,CK,CK,CK2][min(3,(k+2)//3)],16,31-(k%3==0)*2)] if k<7 else []),*(h2(33-(k%3==0)*2) if k<7 else ()),*[it(['n'],x,30+(k+x)%4) for x in((13,26) if k%3 else ())]),10,[350,120,120,140,120,120,140,120,120,500])
def sip(k):
    y=[29,29,28,26,26,26,28,29][k]; q=add(bear('half' if k in(0,1,7) else 'rest',None,'flat' if k in(0,1,7) else None),it(MUG,15,y),*h2(y+4))
    if k in(0,1,7,6): [q.put(18+j*3+(k+j)%2,y-3-j%2,'w') for j in range(3)]
    return q
a('bear_sip',sip,8,[300,250,80,200,200,200,80,250])
a('bear_popcorn',lambda k: add(bear('bead' if k<3 else 'shine','chew' if k%2 else 'o',edx=[0,0,0,0,0,0][k]),it(CORN,15,29),it(POP,15,32),hand(9,34),*( [it(['Hs','sH'],19,[30,27,25,99,99,99][k])] if k<3 else []),hand(20 if k<3 else 24,[31,28,26,28,31,33][k])),6,130)
a('bear_type',lambda k: add(bear('down','tiny','flat',dy=k%2),hand(9,31+k%2*2),hand(25,33-k%2*2),it(LAP,12,32)),4,70)
a('bear_game',lambda k: lean(add(bear('bead',['tongue','grit'][k//4],'mad',dy=k%2),it(PAD,13,32+k%2),hand(8,34+k%2),hand(26,34+(k+1)%2)),[-1,0,1,0][k//2]),8,80)
def slp(k):
    b=[0,0,1,1,1,1,0,0][k]; q=bear('rest','drool',dy=b); return add(q,it(Z1,31+k//4,max(0,11-k*2)),it(Z2,36,max(0,6-k)) if k>3 else G())
a('bear_sleep',slp,8,170)
a('bear_peek',lambda k: add(sh(bear('bead' if k not in(4,) else 'joy','cat',body=False,edx=[0,0,0,-1,0,1,0,0][k]),0,[32,24,17,15,15,15,24,34][k]),*( (hand(5,35),hand(29,35)) if 1<k<6 else ())),8,[300,70,70,500,300,500,70,400])
a('bear_hide',lambda k: add(sh(bear('wide','wob','sad',body=False,ch=False),[1,-1][k%2] if k<4 else 0,[6,6,6,6,12,20,30,38,38,20,6][k]),*((hand(5,35),hand(29,35)) if k<5 or k>9 else ())),11,[80]*4+[70]*4+[500,80,80])
a('bear_nod',lambda k: bear('joy','cat',dy=[0,2,4,2][k]),4,90)
a('bear_shake_no',lambda k: bear('rest','flat','mad',dx=[-2,0,2,0][k],ch=False),4,80)
a('bear_blink',lambda k: bear('bead' if k in(0,2,4) else 'line','cat',edx=0),5,[900,90,120,90,600])
random.seed(5); CF=[(random.randrange(0,40),random.randrange(40),random.choice('pyguhv')) for _ in range(26)]
def party(k):
    q=lean(bear('joy','big',dy=k%2,hat=it(PARTY,15,0)),[-1,0,1,0][k%4])
    for x,y,c in CF: yy=(y+k*5)%40; q.put(x,yy,c); q.put(x+1-k%2,yy+k%2,c)
    return q
a('bear_party',party,8)
a('bear_clap',lambda k: add(bear('joy','big',dy=k%2),hand([8,13][k%2],31),hand([26,21][k%2],31),*([it(['y'],12,28),it(['y'],27,28),it(['y'],19,28)] if k%2 else [])),2,130)
a('bear_bongo',lambda k: add(bear('joy' if k%4<2 else 'gt','cat',dy=k%2),it(BONGO,7,35),it(BONGO,21,35),hand(10,[28,32][k%2]),hand(24,[32,28][k%2])),4,85)
a('bear_sing',lambda k: add(lean(bear('rest','big' if k%4<2 else 'sing',dy=k%2),[-1,0,1,0][k//2]),it(MIC,25,27),hand(24,33),it(NOTE,1,12-k),it(NOTE2,34,4+k%4)),8)
a('bear_guitar',lambda k: add(lean(bear('gt' if k%4<2 else 'rest','sing','mad',dy=k%2),[-1,1][k//2%2]),it(GUIT,13,28),hand(25,29),hand(15,32+k%2*2)),4,90)
def rain(k):
    q=add(bear('down','frown','sad',dy=2),it(CLOUD,13,0))
    for i,x in enumerate((13,17,21,25)): y=6+(k*3+i*5)%14; q.put(x,y,'u'); q.put(x,y+1,'U')
    return q
a('bear_gloomy',rain,6,90)
def umb(k):
    q=bear('bead','cat'); q=sh(q,0,3)
    for i in range(14): x=(i*7+k)%40; y=(i*11+k*5)%40; q.put(x,y,'u') if y<8 or x<4 or x>35 else None; q.put(x,y+1,'U') if y<8 or x<4 or x>35 else None
    z=G(); z.art(32,8,['LL']*28); z.out(); return add(q,z,it(UMB,11,1) if 0 else it(UMB,20,1),hand(29,32))
a('bear_umbrella',umb,8,80)
def snow(k):
    q=bear('up','cat',hat=it(BEANIE,14,2))
    for i in range(16): x=(i*11+[0,1,1,0][(k//2+i)%4])%40; y=(i*13+k*2)%40; q.put(x,y,'w'); (q.put(x+1,y,'w'),q.put(x,y+1,'w'),q.put(x+1,y+1,'l')) if i%3==0 else 0
    return q
a('bear_snow',snow,20,90)
a('bear_shiver',lambda k: bear('gt','grit',dx=k%2*2-1,ch=False,tn='blue',to=26),2,50)
a('bear_nervous',lambda k: add(bear('bead','wob','sad',edx=[-1,-1,1,1][k//2]),it(SW,7,10+k%8),it(SW,31,7+(k+3)%8)),8,100)
def think(k):
    q=add(bear('up','flat',('flat','high')),hand(13,30+k%2)); 
    for i in range(3):
        if k//2>i: q.over(it(['ww','ww'],[33,35,37][i]-1,[12,7,2][i]))
    return q
a('bear_think',think,8,160)
def load(k):
    q=bear('blank','flat',ch=False); 
    for i in range(8): t=i*math.pi/4; q.over(it(['ww','ww'] if i==k else ['ll','ll'] if (k-i)%8<3 else ['LL','LL'],round(33+4.5*math.sin(t)),round(6-4.5*math.cos(t))))
    return q
a('bear_loading',load,8,100)
a('bear_idea',lambda k: bear('up','flat') if k<3 else add(bear('shine','big',dy=[-2,0,0,0,0][k-3]),it(BULB,17,0),*( [it(['y'],13,2),it(['y'],25,2),it(['y'],13,7),it(['y'],25,7)] if k%2 else [])),8,[250,250,250,90,150,150,150,400])
a('bear_gasp',lambda k: bear('bead','cat') if k==0 else add(bear('wide','scream',dy=[0,-3,-2,0,0,0][k],ch=False),it(EX,34,2-k%2),it(EX,37,2-k%2)),6,[500,60,60,150,150,400])
def diz(k):
    q=lean(bear('spiral','wob'),round(1.6*sn(k,8))); 
    for i in range(3): t=2*math.pi*(k/8+i/3); q.over(it(SP2,round(18+13*math.cos(t)),round(5+3*math.sin(t))))
    return q
a('bear_dizzy',diz,8,90)
a('bear_faint',lambda k: bear('wide','o',ch=False) if k<1 else sh(lean(bear('x' if k>1 else 'rest','tongue' if k>1 else 'o',ch=False),[0,3,7,12,12,12][k]),0,[0,0,3,9,8,9][k]),6,[400,90,70,70,70,900])
def mrain(k):
    q=bear('money','big',dy=k%2)
    for i,x in enumerate((0,9,20,31)): q.over(it(['GGGGGG','GJJJJG','GGGGGG'],x+k%2,(i*17+k*5)%46-5))
    return q
a('bear_money_rain',mrain,9,80)
a('bear_sparkle',lambda k: add(bear('shine','cat'),*[it(SP if (k+i)%4==1 else SP2,x,y) for i,(x,y) in enumerate(((0,10),(34,6),(33,27),(2,28))) if (k+i)%4<3]),4,130)
a('bear_deal_with_it',lambda k: add(bear('halfl','flat' if k<6 else 'smirk'),it(SHADE,9,[-6,-1,4,9,13,17,17,17][k])),8,[80]*6+[700,500])
a('bear_boop',lambda k: add(bear('bead' if k<2 else 'gt','cat' if k<2 else 'wob',dy=1 if k==2 else 0),arm(38,38,[34,30,25,30][k],[32,29,26,29][k],2.2),it(['cbbb','bbbb','abba'],[31,27,21,27][k],[29,26,23,26][k])),4,[250,80,250,120])
a('bear_bonk',lambda k: add(squash(bear('bead' if k<2 else 'x','cat' if k<2 else 'wob',ch=k<2),[0,0,6,4,2,0][k]),it(HAM,[27,24,15,18,24,27][k],[0,-2,2,-1,-2,0][k]),*([it(SP2,8,4),it(SP2,29,6)] if k in(2,3) else [])),6,[300,60,120,120,120,250])
def zoom(k):
    x=[-40,-26,-12,2,16,30,42,42][k]; q=sh(lean(bear('gt','big'),3),x,-(k%2)*2)
    for i,y in enumerate((14,22,30,36)): 
        for j in range(8): q.put(x-3-j-i%2*3,y,'w' if j<4 else 'l')
    return q
a('bear_zoomies',zoom,8,[60]*7+[250])
a('bear_squeeze',lambda k: add(squash(bear('joy' if k<2 else 'gt','cat'),[0,1,3,1][k]),it(CK0,16,31),hand([8,10,12,10][k],33),hand([26,24,22,24][k],33)),4,130)
def rave(k):
    q=vibe(k%8); col=['p','u','g','y','v','h'][k%6]
    for y in range(0,40):
        for x in range(40):
            if q.g[y,x]=='' and ((x+y)//4+k)%6==0 and (y<9 or x<4 or x>35): q.g[y,x]=col
    return add(q,it(SHADE,9,17+[0,1,2,1][k%4]))
a('bear_rave',rave,24,80)
def bub(k):
    q=add(sh(bear('bead','cat'),0,0),it(BUB,26,0) if 0 else it(BUB,27,0)); 
    for i in range(3): q.art(29+i*4,2-(1 if k%4==i else 0),['LL','LL'] if k%4!=i else ['pp','pp'])
    return q
a('bear_typing',bub,4,180)
a('bear_run',lambda k: add(lean(bear('wide','scream','sad',dx=0,dy=-(k%2)*2,ch=False),-2),palm([1,3][k%2],[12,16][k%2]),palm([32,30][k%2],[16,12][k%2]),it(SW,36,6+k*2)),4,70)
a('bear_surprise_gift',lambda k: add(bear('up' if k>3 else 'bead','cat' if k<4 else 'big','high' if k<4 else None),it(GIFT if k<4 else GIFT[2:],15+(k%2*2-1 if 1<k<4 else 0),32 if k<4 else 34),hand(9,34),hand(24,34),*([it(CK0 if 1 else 0,16,[0,0,0,0,29,24,22,24,22,24][k])] if k>3 else [])),10,[300,200,80,80,70,70,150,150,150,400])
a('bear_flip_table',lambda k: add(bear(['mad','mad','gt','gt','half','half'][k],['frown','grit','scream','scream','flat','flat'][k],'mad',ch=False,dy=-1 if k in(2,3) else 0),*( [it(['nnnnnnnnnnnnnnnnnnnnnnnnnn','NNNNNNNNNNNNNNNNNNNNNNNNNN','.NN....................NN.'],7,35),hand(9,32),hand(25,32)] if k<2 else [palm(3,24),palm(30,24)] if k<4 else []),*([it(['nN..','nN..','nNNN','nN..','nN..','nN..','nN..','nNNN','nN..'],[0,0,28,36,0,0][k],[0,0,14,2,0,0][k])] if k in(2,3) else [])),6,[300,250,80,100,350,300])
def ear(k):
    q=bear('bead','cat'); d=[0,1,0,1,0,0][k]; 
    if d:
        q2=G(); q2.g=q.g.copy(); q2.g[5:15,28:38]=''; e=sh(q,1,-1); 
        for y in range(4,14):
            for x in range(29,39): q2.g[y,x]=e.g[y,x] if e.g[y,x]!='' else q2.g[y,x]
        q=q2
    return q
a('bear_glitch',lambda k: (lambda q: ([q.g.__setitem__(slice(y,y+4),np.roll(q.g[y:y+4],s,1)) for y,s in ([(8,4),(20,-5),(30,3)] if k==1 else [(4,-3),(16,5),(26,-4)] if k==3 else [])],q)[1])(bear('bead' if k in(0,2) else 'x','cat' if k in(0,2) else 'grit',tn='green' if k==3 else None)),4,[600,70,120,70])
a('bear_drink_dance',lambda k: add(lean(bear('joy','big',dy=k%2),[-2,0,2,0][k%4]),it(MUG,24,20+k%2*2),hand(24,27+k%2*2)),4,100)
a('bear_cookie_rain',lambda k: add(bear('star','big',dy=k%2),*[it(CK0,x,(i*15+k*5)%50-8) for i,x in enumerate((-1,31,15))]),10,80)
a('bear_bye',lambda k: add(sh(bear('bead','cat','sad'),0,[0,0,0,0,8,18,30,40][k]),palm(31,([18,16,18,16,10,8,14,24][k]))),8,[130]*4+[90,90,90,500])
a('bear_hype',lambda k: add(sh(bear('star','scream'),0,[0,-3][k%2]+2),palm(1,[14,8][k%2]),palm(32,[14,8][k%2]),*([it(SP2,8,1),it(SP2,29,1)] if k%2 else [])),2,100)
# ---- other views of him, so they don't all look alike ----
q=G(); b0=bear('wide','flat',ch=False,body=False).g; 
for y in range(N):
    for x in range(N): q.g[y,x]=b0[13+y*17//40,9+x*21//40]
S['bear_stare']=q
q=G(); q.ell(37,25,2.4,2.4,'a'); q.ell(21,30,17,10.5,'d',2.6); q.ell(20.5,29.3,16.4,9.8,'a',2.6); q.ell(19,27.5,14.5,7.6,'b',2.4); q.out(); hd=sh(bear('rest','cat',body=False),-6,1); z=G(); z.over(q); 
_H=bear('rest','cat',body=False).g; small=G()
for y in range(N):
    for x in range(N):
        sy,sx=round(y*1.35-8),round(x*1.35-1)
        if 0<=sy<N and 0<=sx<N: small.g[y,x]=bear('rest','cat',body=False).g[sy,sx] if 0 else _H[sy,sx]
S['bear_loaf']=add(z,sh(small,-1,3),hand(6,35),hand(16,35),it(['.bbbb.','abbbba','.aaaa.'],29,36))
H,Bo=headc(); q=add(sh(Bo),sh(H))
for y in range(33,40):
    for x in range(N):
        if q.g[y,x] in('m','M'): q.g[y,x]='b'
q.over(it(['.mm.','mmmm','mmmM','.MM.'],18,35)); S['bear_hmph']=q
q=bear('rest','drool',body=False,dy=-2); w=G(); w.ell(19.5,34,16,9,'P',2.6); w.ell(19,33.6,15.3,8.4,'p',2.6); w.ell(17,31,10,4,'q',2.2); w.out(); [w.put(x,28+(x-8)//3,'P') for x in range(8,33)]; [w.art(x,y,['ww','ww']) for x,y in((9,34),(16,36),(27,32),(29,37),(22,37))]; S['bear_burrito']=add(q,w)
q=bear('joy','cat',body=False,dy=-3); w=G(); w.art(3,30,['w'*34,'w'*34]+['l'+'w'*32+'l']*4+['.'+'l'*32+'.','..'+'l'*30+'..']); w.out()
for x,y,r in((8,28,4),(14,27,3.4),(20,28,4),(26,27,3.4),(32,28,4)): w.ell(x,y,r,r,'mk'); w.ell(x+1,y+1,r-1.6,r-1.6,'w')
S['bear_bath']=add(q,w,it(['.yy..','yykO.','.yyy.','yyyyy','.yyy.'],27,20),it(['uu','uw'],3,12),it(['u'],35,6))
q=bear('bead','cat',body=False,dy=2); w=G(); w.art(4,27,['n'*32]+['n'*32]*10+['N'*32]); w.out(); w.over(it(['n'*9,'NNNNNNNNN'],0,25)); w.over(it(['n'*9,'NNNNNNNNN'],31,25)); w.over(it(HE,17,31)); S['bear_box']=add(q,w,hand(8,24),hand(26,24))
KS='smile heart_eyes cool smug nope facepalm angry please scared sick shrug thumbsup hug coffee nerd crown devil clown ghost stare loaf hmph burrito bath box'.split(); KA='vibe lol wave dance spin sob rage love munch type game sleep peek party bongo gloomy gasp faint money_rain deal_with_it bonk zoomies jump idea bye'.split()
S={'bear_'+k:S['bear_'+k] for k in KS}; A={'bear_'+k:A['bear_'+k] for k in KA}
import cookies; S.update(cookies.S); A.update(cookies.A)
assert len(S)==len(A)==50 and not set(S)&set(A)
if __name__=='__main__':
    for f in glob.glob('out/*'): os.remove(f)
    os.makedirs('out',exist_ok=True)
    def big(q): im=Image.new('RGBA',(128,128)); im.paste(q.img(3),(4,4)); return im
    for n,q in S.items(): big(q).save(f'out/{n}.png')
    for n,(fr,ms) in A.items():
        cols=sorted({c for f in fr for c in set(f.g.flatten()) if c!=''}); u=sorted({RGB[c] for c in cols}); pal=[0,0,0]+[v for c in u for v in c]; o=[]
        for f in fr:
            z=np.zeros((N,N),np.uint8)
            for c in cols: z[f.g==c]=u.index(RGB[c])+1
            im=Image.fromarray(np.pad(np.kron(z,np.ones((3,3),np.uint8)),4),'P'); im.putpalette(pal+[0]*(768-len(pal))); o.append(im)
        o[0].save(f'out/{n}.gif',save_all=True,append_images=o[1:],duration=ms,loop=0,disposal=2,transparency=0,optimize=False)
    print(len(S),'still',len(A),'moving',max(os.path.getsize(f) for f in glob.glob('out/*'))//1024,'KB max', set(S)&set(A))
    from PIL import ImageDraw,ImageFont
    F=ImageFont.truetype('/home/claude/x/brew/Brew-Project/brew/Windows/fonts/Figtree_600SemiBold.ttf',12); W=Image.new('RGB',(10*140,-(-len(S)//10)*156),(49,51,56)); d=ImageDraw.Draw(W)
    for i,(n,q) in enumerate(S.items()): b=big(q); x,y=i%10*140,i//10*156; W.paste(b,(x+6,y+4),b); d.text((x+70,y+136),n,fill=(215,216,220),font=F,anchor='ma')
    W.save('st.png')
    for part in(0,1):
        L=list(A.items())[part*25:part*25+25]; W=Image.new('RGB',(2*8*82+30,13*88),(49,51,56)); d=ImageDraw.Draw(W)
        for i,(n,(fr,ms)) in enumerate(L):
            for j in range(min(8,len(fr))): f=fr[j*len(fr)//min(8,len(fr))].img(2); W.paste(f,(i%2*670+j*82,i//2*88+6),f)
            d.text((i%2*670+2,i//2*88-2),n,fill=(255,170,200),font=F)
        W.save(f'an{part}.png')
