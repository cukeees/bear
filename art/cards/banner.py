from more import *
from big import text as _t
from PIL import ImageFont,ImageDraw
F=ImageFont.truetype('/home/claude/cards/f/node_modules/galmuri/dist/Galmuri11-Bold.ttf',12)
def word(c,s,x,y,col,glow=None,size=1):
    w=round(F.getlength(s)); im=Image.new('1',(w+4,18)); ImageDraw.Draw(im).text((1,1),s,font=F,fill=1); a=np.array(im).repeat(size,0).repeat(size,1); o=Cv(c.w,c.h)
    for j in range(a.shape[0]):
        for i in range(a.shape[1]):
            if a[j,i]: o.put(x+i-w*size//2,y+j,col)
    if glow: o.outline(glow)
    c.over(o)
BW,BH=240,135; NF=24
def scene(t,sign='brew music',lit=True,name=True,inside=True):
    c=Cv(BW,BH); c.grad(0,0,BW,112,'1d1a3f','7a4a86',8); random.seed(11)
    for i in range(70): x,y=random.randrange(BW),random.randrange(80); on=(t//2+i)%9; c.put(x,y,'fff1c2' if on else '6d5a9a'); (i%9==0 and on) and [c.put(x+a,y+b,'b98ae0') for a,b in((1,0),(-1,0),(0,1),(0,-1))]
    c.ell(212,20,10,10,'fff1c2'); c.ell(215,17,2,2,'f0dca0'); c.ell(208,23,2.6,2.2,'f0dca0'); c.ell(214,25,1.4,1.4,'f0dca0')
    for i,(x,w,h) in enumerate(((0,22,40),(20,18,54),(36,16,34),(192,20,46),(210,16,60),(224,20,38))):
        c.rect(x,112-h,w,h,'3a2a5e' if i%2 else '43306b'); random.seed(i)
        for a in range(x+3,x+w-3,5):
            for b in range(112-h+5,106,7): random.random()<.45 and c.rect(a,b,2,3,'ffd98a' if (a+b+t//12)%7 else '8a6ab0')
    c.rect(0,112,BW,23,'cfd3ee'); c.rect(0,112,BW,2,'ffffff'); 
    for x,y,l in((10,120,20),(60,126,30),(120,121,24),(180,128,40),(215,119,14),(90,131,20)): c.rect(x,y,l,1,'b3b6dd')
    # house
    h=Cv(BW,BH); h.rect(46,38,148,74,'a85f6c'); h.rect(42,33,156,7,'5b3028'); h.outline(); c.over(h); c.rect(42,33,156,2,'ffffff'); 
    for y in range(42,112,5):
        for x in range(46+(y//5%2)*5,194,10): c.rect(x,y,9 if x+9<194 else 194-x,4,'b56a76' if (x*7+y)%3 else '9c5562')
    c.rect(46,40,148,3,'7d4350')
    # the cup on the roof
    o=Cv(BW,BH); o.ell(146,21,7,7,'d95a8d'); o.ell(146,21,3.6,3.8,'33191a'); o.rect(112,10,32,20,'d95a8d'); o.rect(114,30,28,3,'d95a8d'); o.outline(); c.over(o); c.rect(112,10,27,19,'ff94bf'); c.rect(114,12,2,14,'ffd6e6'); c.rect(112,9,32,2,'fff8ee'); c.art(121,15,['.##.##.','#######','#######','.#####.','..###..','...#...'],{'#':'ffffff'}); 
    for i,x in enumerate((119,128,137)):
        for j in range(5): y=7-j*2-(t//2)%2; (j+i+t//2)%4 and c.rect(x+1.6*math.sin(j*.9+t*.5236+i),y,2,2,'fff8ee' if j<3 else 'a998c4')
    # window
    o=Cv(BW,BH); o.rect(56,60,92,40,'5b3028'); o.outline(); c.over(o); c.rect(58,62,88,36,'ffe0a0'); c.rect(58,62,88,8,'ffd083'); 
    for x in(64,120): 
        c.rect(x,78,20,1,'b9774c'); [c.rect(x+1+i*5,73,4,5,q) for i,q in enumerate(('f0568c','8fc9ee','9cc49f','b98ae0'))]
    for x in(80,103,126): c.rect(x,62,1,5,'5b3028'); c.rect(x-2,67,5,2,'d95a8d'); c.rect(x-1,69,3,1,'ffffff')
    k=Cv(BW,BH); inside and k.spr(vib(t%8),83,56); k.a[98:]=-1; k.a[:62]=-1; c.over(k); c.rect(58,91,88,7,'b9774c'); c.rect(58,90,88,2,'ffdbe6'); 
    for x in(66,72): c.rect(x,86,4,4,'fff8ee')
    c.rect(128,83,9,7,'dff1f7'); c.rect(129,81,7,2,'f0568c'); [c.rect(x,y,2,2,'d9954e') for x,y in((129,87),(132,86),(134,88),(131,84))]
    c.rect(56,100,92,2,'ffffff')
    # awning
    o=Cv(BW,BH)
    for x in range(52,152,8): 
        q='f0568c' if (x//8)%2 else 'fff1e2'
        for y in range(9): o.rect(x-(y//4),54+y,8,1,q)
        o.ell(x+2,63.5,3.6,2.6,q)
    o.outline(); c.over(o); c.rect(51,53,102,2,'ffffff')
    # door
    o=Cv(BW,BH); o.rect(160,64,26,48,'955839'); o.outline(); c.over(o); c.rect(162,66,22,46,'f0568c'); c.rect(162,66,22,1,'ff94bf'); c.rect(166,70,14,18,'33191a'); c.rect(167,71,12,16,'ffe0a0'); c.rect(172,71,1,16,'33191a'); c.rect(166,94,14,12,'d95a8d'); c.ell(181,92,1.4,1.4,'ffe3a6'); c.rect(158,111,30,3,'8d84a8'); c.rect(158,111,30,1,'ffffff')
    # sign
    on=t%NF not in(9,11) or not lit; o=Cv(BW,BH); o.rect(79,38,82,14,'2a1a26'); o.outline(); c.over(o); word(c,sign,120,38,'ff94bf' if on else '8a4a68','a93d6c' if on else None)
    # lamp and bench
    o=Cv(BW,BH); o.rect(26,58,3,56,'4a3a5e'); o.rect(23,112,9,3,'4a3a5e'); o.rect(22,48,11,11,'ffe9b0'); o.rect(21,46,13,3,'4a3a5e'); o.outline(); c.over(o); c.rect(22,45,11,1,'ffffff')
    for y in range(60,113):
        w=4+(y-60)*.3
        for x in range(round(27.5-w),round(27.5+w)+1):
            if 0<=x<BW and (x+y)%2==0 and not 25<=x<=30: v=c.a[y,x]; c.a[y,x]=np.minimum(255,v+[36,28,10])
    o=Cv(BW,BH); o.rect(196,100,40,3,'b9774c'); o.rect(196,90,40,3,'b9774c'); o.rect(200,92,2,22,'5b3028'); o.rect(230,92,2,22,'5b3028'); o.outline(); 
    ck1=ck('joy' if t%8<4 else 'rest','sing' if t%8<4 else 'cat',cy=20.5+[0,1,1,0][t%4],r=9.5,legs=((0,-6),(0,-6)),arms=((-2,3),(2,3))); ck2=ck('joy','cat',cy=21.5+[1,0,0,1][t%4],r=8.5,pal='dough',legs=((0,-6),(0,-6)),arms=((-2,3),(2,3))); c.over(o); c.spr(ck1,186,72); c.spr(ck2,205,72)
    # snow
    random.seed(21)
    for i in range(64):
        x0=random.randrange(BW); sp=(1,2)[i%2]; y=(random.randrange(144)+t*sp*6)%144-6; x=(x0+round(2*math.sin((t/NF+i/7)*6.283)))%BW; 
        if 58<=x<146 and 62<=y<98: continue
        c.rect(x,y,1+(i%5==0),1+(i%5==0),'ffffff')
    return c
if __name__=='__main__':
    f=[scene(t) for t in range(NF)]; f[0].img(8).save('splash.png'); im=[x.img(4) for x in f]; im[0].save('ban0.png')
    p=im[0].quantize(200,dither=0); q=[i.quantize(palette=p,dither=0) for i in im]; q[0].save('banner.gif',save_all=True,append_images=q[1:],duration=110,loop=0,optimize=False,disposal=1); print(os.path.getsize('banner.gif')//1024,'KB') if os.path.exists('banner.gif') else 0
