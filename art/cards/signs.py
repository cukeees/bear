# channel signs (960 x 240, points of 4) and server icons (512 x 512). python3 signs.py  → bot/assets/kit/signs, bot/assets/kit/server
from cv import *
from PIL import ImageFont,ImageDraw
from moves import SHADE as _SH, pr as _pr
KIT='/home/claude/bear/bot/assets/kit/'; FT='/home/claude/bear/bot/assets/cards/Fredoka_700Bold.ttf'
s1=lambda t,n,a=1,o=0: a*math.sin((t/n+o)*2*math.pi)
_w={}
def _word(t,size,line,col,edge,up=4):   # one line of letters with smooth edges; the middles of o, a, e, d… are open, with a thin line inside
    k=(t,size,line,col,edge)
    if k in _w: return _w[k]
    import cv2
    F=ImageFont.truetype(FT,size*up); w=round(F.getlength(t)/up)+line*2+8; h=round(size*1.5)+line*2; m=Image.new('L',(w*up,h*up)); ImageDraw.Draw(m).text((w*up/2,h*up/2),t,font=F,anchor='mm',fill=255); f=(np.array(m)>127).astype(np.uint8)
    n,lab=cv2.connectedComponents(1-f,connectivity=4); hole=(f==0)&(lab!=lab[0,0]); d=cv2.distanceTransform(1-f,cv2.DIST_L2,5); rim=max(1.4,size*.035)*up; e=((d<=line*up)&~(hole&(d>rim))).astype(np.uint8)
    a=lambda q: cv2.resize(q.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA); E,Fi=a(e),a(f); hx3=lambda c: np.array([int(c.lstrip('#')[i:i+2],16) for i in(0,2,4)],np.float32); rgb=hx3(edge)*(1-Fi[...,None])+hx3(col)*Fi[...,None]
    _w[k]=Image.fromarray(np.dstack([rgb,np.maximum(E,Fi)*255]).round().astype(np.uint8),'RGBA'); return _w[k]
def words(im,big,small,x,col,edge):
    for t,y,z,l in((big,98,82,11),(small,168,31,6)): q=_word(t,z,l,col,edge); im.paste(q,(round(x-q.width/2),round(y-q.height/2)),q)
def gif(path,ims,ms,cols=128):
    q=Image.new('RGB',(ims[0].width,ims[0].height*min(4,len(ims)))); [q.paste(ims[k*len(ims)//min(4,len(ims))],(0,ims[0].height*k)) for k in range(min(4,len(ims)))]; p=q.quantize(cols,dither=0); g=[i.quantize(palette=p,dither=0) for i in ims]; g[0].save(path,save_all=True,append_images=g[1:],duration=ms,loop=0,optimize=False,disposal=1); print(path.split('/')[-1],os.path.getsize(path)//1024,'KB')
W,H=240,60
def ground(c,y,a,b): c.rect(0,y,W,H-y,a); c.rect(0,y,W,1,b)
def start(t):
    c=Cv(W,H); c.grad(0,0,W,H,'241f4c','6d4a86',5); random.seed(5)
    for i in range(26): x,y=random.randrange(W),random.randrange(40); (t+i)%6 and c.put(x,y,'fff1c2')
    ground(c,50,'dfe2f6','ffffff')
    for i in range(30): x=(random.randrange(W)+round(s1(t,12,2,i/7)))%W; y=(random.randrange(64)+t*[1,2][i%2]*64//12//[2,1][i%2]*1)%64-2; c.rect(x,y,1+(i%4==0),1+(i%4==0),'ffffff')
    o=Cv(W,H); o.rect(8,10,30,42,'955839'); o.outline(); c.over(o); c.rect(10,12,26,40,'f0568c'); c.rect(14,16,18,14,'33191a'); c.rect(15,17,16,12,'ffe0a0'); c.rect(22,17,2,12,'33191a'); c.rect(14,35,18,10,'d95a8d'); c.rect(31,32,3,3,'ffe3a6')
    k=t%6; c.spr(rig(hx=s1(t,12),tilt=s1(t,12,2),e='joy' if t in(3,4) else 'open',m='big',ear=(s1(t,6),-s1(t,6))),194,20); return c
def roles(t):
    c=Cv(W,H); c.grad(0,0,W,H,'ffd6e6','ffb3d1',4); random.seed(9); P=['f0568c','ffcc5c','8fc9ee','9cc49f','b98ae0','fff8ee']
    for i in range(46): x=random.randrange(W); y=(random.randrange(72)+t*6)%72-6; v=i%2; c.rect(x,y,3 if v else 1,1 if v else 3,P[i%6])
    ground(c,52,'f58bb4','ffffff')
    for i,p in enumerate(('caramel','dough','choc')):
        try: q=ck(['joy','bead','rest'][i],'cat',cy=22,r=11.5,pal=p)
        except Exception: q=ck(['joy','bead','rest'][i],'cat',cy=22,r=11.5)
        c.spr(q,[-2,18,200][i],[17,21,17][i]-(2 if (t//2+i)%3==0 else 0))
    c.spr(rig(hy=[0,1,1,0][t%4],e='joy',m='smile'),206,20) if 0 else None; return c
def music(t):
    c=Cv(W,H); c.grad(0,0,W,H,'1f1638','4a2a5e',4); random.seed(3)
    for i in range(48):
        a=random.random(); h=5+30*abs(math.sin((t/12+a)*math.pi*2)*.6+math.sin((t/12*2+a*3)*math.pi*2)*.4)*(.5+.5*math.sin(i/47*math.pi)); q='f0568c' if i%2 else 'b98ae0'; c.rect(i*5+1,H-h,4,h,mix(hx(q),(40,24,60),.45)); c.rect(i*5+1,H-h,4,1,q)
    o=Cv(W,H); o.ell(26,31,23,23,'1a1114'); o.outline('0c0708'); c.over(o)
    for r in(20,17,14): 
        for a in range(0,360,3): 
            x,y=26+r*math.cos(math.radians(a)),31+r*math.sin(math.radians(a)); c.put(x,y,'4a3a3e' if (a+t*30)%180<40 else '2c2023')
    c.ell(26,31,9,9,'ff94bf'); c.ell(26,31,1.6,1.6,'33191a'); A=t*30; [c.rect(26+6*math.cos(math.radians(A+b))-1,31+6*math.sin(math.radians(A+b))-1,2,2,'fff8ee') for b in(0,180)]
    k=t%8; c.spr(rig(hx=s1(t,12,2),hy=[0,1,2,1][t%4],tilt=s1(t,12,4),e='shut',m='cat'),194,20); return c
def help_(t):
    c=Cv(W,H); c.grad(0,0,W,H,'bfe6f2','8fc9ee',4); ground(c,51,'b9774c','ffdbe6'); random.seed(2)
    for x,y in((60,10),(168,14),(96,44)): c.rect(x,y,14,3,'e6f6fb'); c.rect(x+3,y-2,7,2,'e6f6fb')
    y=30+[0,-1,-2,-3,-3,-2,-1,0,0,0,0,0][t]; o=Cv(W,H); o.rect(12,y-10,34,22,'fff8ee'); o.outline(); c.over(o); [c.rect(12+i,y-10+i*10//17,1,1,'d9a9a0') or c.rect(45-i,y-10+i*10//17,1,1,'d9a9a0') for i in range(17)]; c.art(26,y-2,['.#.#.','#####','#####','.###.','..#..'],{'#':'f0568c'})
    c.spr(rig(hy=[0,0,1,1][t//3],e='open' if t not in(5,) else 'joy',m='smile'),194,20); return c
def cmds(t):
    c=Cv(W,H); c.grad(0,0,W,H,'4a2a24','2e1a18',4); random.seed(4)
    for i in range(60): c.put(random.randrange(W),random.randrange(H),'5e382e')
    for i,(x,q,l) in enumerate(((8,'f0568c','/'),(30,'ffcc5c','n'),(8,'8fc9ee','p'),(30,'9cc49f','!'))):
        y=8 if i<2 else 32; d=2 if t//3==i else 0; o=Cv(W,H); o.rect(x,y+d,18,18-d,q); o.outline(); c.over(o); c.rect(x,y+d,18,2,'fff8ee'); G={'/':['...#','...#','..#.','..#.','.#..','.#..','#...'],'n':['....','....','###.','#..#','#..#','#..#','#..#'],'p':['....','###.','#..#','#..#','###.','#...','#...'],'!':['.##.','.##.','.##.','.##.','....','.##.','.##.']}[l]
        for j,r in enumerate(G):
            for a,b in enumerate(r): b=='#' and c.rect(x+5+a*2,y+d+2+j*2,2,2,'33191a')
    c.spr(rig(hy=t%2,e='open',m='cat',fx=-1),194,20); return c
def photos(t):
    c=Cv(W,H); f=t in(5,6); c.grad(0,0,W,H,'ffe9c7','ffc9a0',4); ground(c,52,'e59a6a','fff8ee')
    for i,(x,y,q) in enumerate(((8,12,'8fc9ee'),(28,18,'f58bb4'))): o=Cv(W,H); o.rect(x,y,20,24,'fff8ee'); o.outline(); c.over(o); c.rect(x+2,y+2,16,15,q); c.ell(x+13,y+6,2,2,'fff1c2'); c.rect(x+2,y+12,16,5,'9cc49f'); c.rect(x+5,y+10,6,3,'9cc49f')
    c.spr(rig(e='open' if not f else 'joy',m='smile'),190,20); o=Cv(W,H); o.rect(200,45,20,13,'4a3a5e'); o.rect(205,42,8,3,'4a3a5e'); o.outline(); c.over(o); c.ell(210,51.5,4.6,4.6,'cfd3ee'); c.ell(210,51.5,2.8,2.8,'33191a'); c.rect(208,49,2,2,'ffffff'); c.rect(216,47,2,2,'ff94bf')
    if f:
        for a in range(0,360,30): r=8 if t==5 else 12; c.line(207+3*math.cos(math.radians(a)),40+3*math.sin(math.radians(a)),207+r*math.cos(math.radians(a)),40+r*math.sin(math.radians(a)),'ffffff')
    return c
def gifts(t):
    c=Cv(W,H); c.grad(0,0,W,H,'ffc2d9','f58bb4',4); random.seed(11); P=['fff8ee','ffcc5c','8fc9ee','fff1c2']
    for i in range(30): x=random.randrange(W); y=(random.randrange(66)+t*66//12)%66-4; c.rect(x,y,2,2,P[i%4])
    ground(c,51,'b0506f','ffdbe6'); up=[0,0,0,-1,-4,-7,-8,-8,-6,-3,0,1][t]
    def box(x,y,w,h,a,b,lid):
        o=Cv(W,H); o.rect(x,y,w,h,a); o.outline(); c.over(o); c.rect(x+w//2-2,y,4,h,b)
        o=Cv(W,H); o.rect(x-2,y-6+lid,w+4,6,a); o.outline(); c.over(o); c.rect(x+w//2-2,y-6+lid,4,6,b); c.rect(x-2,y-6+lid,w+4,1,'fff8ee')
        o=Cv(W,H); o.rect(x+w//2-6,y-10+lid,5,4,b); o.rect(x+w//2+1,y-10+lid,5,4,b); o.rect(x+w//2-1,y-9+lid,2,3,b); o.outline(); c.over(o)
    if up<-3:
        for i in range(5): a=math.radians(200+i*35); c.rect(20+(10-up/2)*math.cos(a),30+(8-up)*math.sin(a)*.8,2,2,P[i%4])
    box(8,28,26,25,'8fc9ee','fff8ee',up); box(38,37,16,16,'ffcc5c','f0568c',0)
    c.spr(rig(hy=[0,0,0,1,2,2,1,0,0,0,0,0][t],e='joy' if 3<t<10 else 'open',m='big' if 3<t<10 else 'smile'),194,20); return c
SG=dict(gifts=(gifts,'gifts','giveaways land here','fff6ea','8f2f5a'),start=(start,'start here','press verify and come on in','fff6ea','3a1c2e'),roles=(roles,'pick your roles','press one to get it, again to lose it','fff6ea','a93d6c'),music=(music,'music corner','what are you listening to?','fff6ea','2a1234'),help=(help_,'need a hand?','open a ticket, we don\'t bite','fff6ea','2f5d86'),commands=(cmds,'commands','try these ones','fff6ea','2a1410'),photos=(photos,'photos','show us something nice','fff6ea','a2552f'))
def signs():
    for n,(fn,a,b,col,e) in SG.items():
        F=[]
        for t in range(12): im=fn(t).img(4); words(im,a,b,478 if n!='roles' else 510,'#'+col,'#'+e); F.append(im)
        F[0].save(f'/tmp/sg_{n}.png'); gif(KIT+f'signs/{n}.gif',F,110,160)
# ---- server icons: a circle is cut out of them, so everything important sits in the middle
Q=52
def rays(c,a,b,t,n=12):
    for y in range(Q):
        for x in range(Q): c.put(x,y,a if int((math.degrees(math.atan2(y-26,x-25.5))+t*360/n/12*1)%(720/n)//(360/n))==0 else b)
def put(c,q,y=13): 
    c.spr(q,6,y); 
    if y+40<Q: pass
def ic_cafe(t): c=Cv(Q,Q); rays(c,'ff9cc4','ffb3d1',t); put(c,rig(hx=s1(t,12,3),hy=[2,0,-1,0][t%4],sq=[2,0,-1,0][t%4],tilt=s1(t,12,4),ear=([1,-1,-2,0][t%4],)*2,e='joy' if 4<t<9 else 'open',m='big')); return c
def ic_winter(t):
    c=Cv(Q,Q); c.grad(0,0,Q,Q,'2b3f7a','7fa8dd',5); random.seed(1); put(c,rig(hx=s1(t,12,2),hy=[1,0,-1,0][t%4],sq=[1.6,0,-1,0][t%4],tilt=s1(t,12,3),e='joy' if t in(4,5,6,7) else 'open',m='big',ear=(s1(t,6,1.5),-s1(t,6,1.5))))
    for i in range(26): x=(random.randrange(Q)+round(s1(t,12,1.5,i/9)))%Q; y=(random.randrange(54)+t*54//12*(1+i%2))%54-1; not(14<x<38 and 24<y<44) and c.rect(x,y,1+(i%3==0),1+(i%3==0),'ffffff')
    return c
def ic_vinyl(t):
    c=Cv(Q,Q,'7a3f8f'); c.ell(25.5,25.5,25,25,'1a1114')
    for r in(24,21,18): 
        for a in range(0,360,2): c.put(25.5+r*math.cos(math.radians(a)),25.5+r*math.sin(math.radians(a)),'5a464c' if (a+t*15)%180<34 else '30242a')
    put(c,rig(hx=s1(t,12,3),hy=[0,1,3,1][t%4],sq=[0,.8,2,.8][t%4],tilt=s1(t,12,4),ear=([1,0,-1,0][t%4],)*2,e='shut',m='open' if t%4==2 else 'cat')); return c
def ic_cookie(t): c=Cv(Q,Q); rays(c,'8a4f38','7a4230',t); c.spr(ck('joy' if t%12<7 else 'bead','sing' if t%12<7 else 'cat',r=18.5,cy=20+[1,0,-1,0][t%4],sq=[1.5,0,-1,0][t%4],cx=19.5+s1(t,12,1),ang=s1(t,12,16)),6,6); return c
def ic_night(t):
    c=Cv(Q,Q); c.grad(0,0,Q,Q,'1d1a3f','5a3f8a',5); random.seed(8); [((t//2+i)%5) and c.put(random.randrange(Q),random.randrange(30),'fff1c2') for i in range(22)]; c.ell(39,10,6,6,'fff1c2'); c.ell(42,8.5,5,5,'2b2550'); put(c,rig(hy=s1(t,12,1),e='shut',m='cat')); 
    for i in range(2): z=(t+i*6)%12; c.art(38+z//4,24-z,['###','.#.','###'],{'#':'fff8ee'}) if z<9 else 0
    return c
HRT=['.##.##.','#######','#######','.#####.','..###..','...#...']
def ic_love(t):
    c=Cv(Q,Q); c.grad(0,0,Q,Q,'ffc2d9','f77fae',4); random.seed(4)
    for i in range(7): x=[2,42,9,36,24,45,0][i]; y=52-((t*5+i*9)%60); c.art(x,y,HRT,{'#':'fff8ee' if i%2 else 'e8336f'})
    put(c,rig(e='heart',m='big',sq=[0,2,3,1][t%4],hy=[0,1,1,0][t%4],tilt=s1(t,12,3))); return c
def ic_spring(t):
    c=Cv(Q,Q); c.grad(0,0,Q,Q,'bfe8c8','8fd0a8',4); random.seed(6); put(c,rig(e='joy' if t%12>6 else 'open',m='smile',hx=s1(t,12,2),hy=[1,0,-1,0][t%4],sq=[1.5,0,-1,0][t%4],tilt=s1(t,12,4)))
    for x,y in((13,13),(18,10)): c.art(x,y,['.#.','#o#','.#.'],{'#':'ffffff','o':'ffcc5c'})
    for i in range(12): x=(random.randrange(Q)+t*2)%Q; y=(random.randrange(56)+t*56//12)%56-2; not(14<x<38 and 24<y<44) and c.rect(x,y,2,1,'ff94bf' if i%2 else 'ffd6e6')
    return c
def ic_summer(t): c=Cv(Q,Q); rays(c,'ffd76a','ffc53d',t); put(c,_sg(s1(t,12))); return c
def _sg(h): q=rig(e='half',m='smirk',ch=True,hx=h*2,tilt=h*0); q.over(_pr(_SH,9+round(max(-1.5,min(1.5,h))),18)); return q
def ic_spooky(t):
    c=Cv(Q,Q); c.grad(0,0,Q,Q,'3a1c4e','f08a3c',5); c.ell(38,12,8,8,'ffe9b0'); 
    for i in range(3): x=(i*19+t*52//12)%58-6; y=8+i*5+round(s1(t,6,1.5,i/3)); c.art(x,y,['#.....#','##.#.##','.#####.','..#.#..'] if (t+i)%2 else ['...#...','.#####.','##.#.##','#.....#'],{'#':'1d1030'})
    put(c,rig(e='wide' if t%12<6 else 'open',m='scream' if t%12<6 else 'open',hx=[0,1,0,-1][t%4]*2 if t%12<6 else 0,hy=-1 if t%12<6 else 1)); return c
IC=dict(cafe=ic_cafe,winter=ic_winter,vinyl=ic_vinyl,cookie=ic_cookie,night=ic_night,love=ic_love,spring=ic_spring,summer=ic_summer,spooky=ic_spooky)
def icons():
    os.makedirs(KIT+'server',exist_ok=True)
    for n,fn in IC.items(): oy=4 if n=='cookie' else 10; F=[fn(t).img(12,(0,0,0)).crop((54,oy*12-6,566,oy*12+506)) for t in range(12)]; gif(KIT+f'server/{n}.gif',F,85,64); F[0].save(KIT+f'server/{n}.png',optimize=True)
    S=Image.new('RGB',(5*250+20,2*290+10),(49,51,56)); d=ImageDraw.Draw(S); f=ImageFont.truetype(FT,30)
    for i,n in enumerate(IC): im=Image.open(KIT+f'server/{n}.png').convert('RGB').resize((220,220),Image.LANCZOS); m=Image.new('L',(880,880)); ImageDraw.Draw(m).ellipse((0,0,879,879),fill=255); S.paste(im,(25+i%5*250,15+i//5*290),m.resize((220,220),Image.LANCZOS)); d.text((135+i%5*250,258+i//5*290),f'{i+1} · {n}',font=f,anchor='mm',fill='#fff6ea')
    S.save(KIT+'server.png')
if __name__=='__main__':
    if sys.argv[1:]: SG={k:SG[k] for k in sys.argv[1:]}; signs()
    else: signs(); icons()
