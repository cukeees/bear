from px import *
import os,math,glob
for f in glob.glob('out/*'): os.remove(f)
HEART=['.rr.rr.','rHHrrrr','rHrrrrR','.rrrrR.','..rrR..','...R...']; HS=['r.r','rrr','.r.']; NOTE=['..pp','..pP','..p.','.pp.','ppp.','.p..']; Z=['wwww','..w.','.w..','wwww']; ZS=['www','.w.','www']
COOKIE=['..cccc..','.cLcccC.','cLcDccCC','cccccDcC','cDccccCC','cccDccCC','.cccCDC.','..CCCC..']; BITE=['..cccc..','.cLcccC.','cLcDccCC','cccccDcC','cDcccCC.','cccDcC..','.ccCC...','..CC....']; BITE2=['..cc....','.cLcC...','cLcDC...','cccccC..','cDcccCC.','cccDcC..','.ccCC...','..CC....']
MUG=['ssssssss..','sttttttSss','sssssssS.S','sspssspS.S','sspppppSs.','sssppssS..','ssssspSS..','.SSSSSS...']
def face(e,m,ch=True,phones=True,mdy=0,**h):
    p=head(phones,**h); dx,dy=h.get('dx',0),h.get('dy',0); muzzle(p,dx,dy,m); 
    if ch: cheeks(p,dx,dy)
    eyes(p,e,dx,dy); return p
def item(rows,x,y):
    q=Px(); q.art(x,y,rows,P); q.outline(); return q
def pawpx(x,y,flip=False):
    q=Px(); paw(q,x,y,flip); q.outline(); return q
def fin(p,*tops):
    p.outline()
    for t in tops: p.over(t)
    return p
def save(n,p): p.img(4).save(f'out/{n}.png',optimize=True)
def gif(n,fr,ms):
    ms=ms if isinstance(ms,list) else [ms]*len(fr); cols=sorted({c for f in fr for c in set(f.g.flatten()) if c!=''}); pal=[0,0,0]+[v for c in cols for v in RGB[c]]; out=[]
    for f in fr:
        a=np.zeros((N,N),np.uint8)
        for i,c in enumerate(cols): a[f.g==c]=i+1
        im=Image.fromarray(np.kron(a,np.ones((4,4),np.uint8)),'P'); im.putpalette(pal+[0]*(768-len(pal))); out.append(im)
    out[0].save(f'out/{n}.gif',save_all=True,append_images=out[1:],duration=ms,loop=0,disposal=2,transparency=0,optimize=False)
# ---- still ----
save('bear_smile',fin(face('dot','cat')))
p=face('gt','big'); fin(p); 
for x,y in((4,19),(27,19)): p.over(item(['.i.','bib','bbB','.B.'],x-1,y-1))
save('bear_laugh',p)
save('bear_love',fin(face('heart','cat')))
save('bear_sad',fin(face('wet','sad',ear=1)))
save('bear_mad',fin(face('angry','teeth',False),item(['r.r','.R.','r.r'],24,1)))
save('bear_smug',fin(face('half','smirk')))
save('bear_shock',fin(face('wide','oh',ear=-1)))
p=face('dot','smirk'); p.art(8,14,['kkkkkkkkkkkkkkkk','kwkvkkkkkkwkvkkk','kkvkkkk..kkvkkkk','.kkkkk....kkkkk.'],P); save('bear_cool',fin(p))
save('bear_cookie',fin(face('happy','chew'),item(BITE,12,23),pawpx(6,25),pawpx(19,25,True)))
save('bear_sip',fin(face('closed',None),item(MUG,11,22),pawpx(5,25),pawpx(20,25,True)))
p=face('happy','cat'); G=['...pp.pp...','....ppp....','ssssspssssS','sssssPssssS','ZZZZZPZZZZZ','ssssspssssS','ssssspsssSS']; save('bear_gift',fin(p,item(G,10,23),pawpx(4,25),pawpx(21,25,True)))
p=face('dot','flat'); fin(p); p.over(pawpx(9,24)); q=item(['.vvv.','vV.Vv','...Vv','..vV.','..v..','.....','..v..'],25,0); p.over(q); save('bear_hmm',p)
p=face('happy','cat',dy=0); save('bear_hug',fin(p,pawpx(1,24),pawpx(24,24,True),item(HEART,12,24)))
# things
def big(rows,k): return [''.join(ch*k for ch in r) for r in rows for _ in range(k)]
def cook(b=0):
    q=Px(); q.ell(15.5,16.5,12.9,12.9,'c2'); q.ell(15.1,15.7,12,12,'c1'); 
    for x,y in((8,8),(9,7),(10,6),(7,9)): q.put(x,y,'fh')
    if b: 
        for cx,cy,r in((27,6,5),(22,3,4.2),(29,11,3.6)):
            for y in range(N):
                for x in range(N):
                    if (x-cx)**2+(y-cy)**2<=r*r: q.g[y,x]=''
    for x,y in((9,12),(16,9),(12,19),(20,17),(17,24),(8,20),(22,23)): q.art(x,y,['DDD','DDD','DDk'],P)
    q.outline(); return q
save('cookie',cook(1))
def cup(st=0):
    q=Px(); q.art(4,13,['ssssssssssssssssss....','ssttttttttttttttSS....','sssssssssssssssssSsss.','ssssssssssssssssSS..ss','ssspppsspppsssssSS...s','sspphpppppppsssSSS...s','ssppppppppPpsssSSS...s','sspppppppPPpsssSSS..ss','ssspppppPPpssssSSSsss.','sssspppPPpsssssSSS....','ssssspPPpssssssSSS....','sssssspssssssssSSS....','.ssssssssssssSSSS.....','..sssssssssSSSSS......'],P); q.outline()
    for k,x in enumerate((8,13,18)):
        for j in range(7):
            y=10-j; o=[0,1,1,0,-1,-1][(j+st+k*2)%6]
            if (j+st*1+k)%7!=6: q.put(x+(o>0)-(o<0)*0,y,'s2' if j>3 else 's1')
    return q
save('coffee',cup())
q=Px(); q.ell(15.5,20.5,8.3,6.9,'p2'); q.ell(15.1,19.9,7.5,6,'p1')
for x,y in((6.5,13.5),(12,7.5),(19.5,7.5),(25,13.5)): q.ell(x,y,3.2,3.9,'p2'); q.ell(x-.4,y-.5,2.5,3.1,'p1'); q.put(int(x-1),int(y-2),'ph')
q.put(11,17,'ph'); q.put(12,16,'ph'); q.outline(); save('paw',q)
# ---- moving ----
fr=[]                                                       # head bobbing to the music
for k in range(8):
    d=[0,1,2,1,0,1,2,1][k]; x=[0,0,1,0,0,0,-1,0][k]; f=fin(face('closed' if k%4!=2 else 'happy','cat',dy=d,dx=x,squash=1 if d==2 else 0,ear=1 if d==1 else 0)); n=[(0,8),(0,6),(1,4),(1,2),(26,8),(26,6),(25,4),(25,2)][k]; f.over(item(NOTE,n[0]+(0 if k<4 else 1),n[1]-2)); fr.append(f)
gif('bear_vibe',fr,95)
fr=[]                                                       # waving
for k in range(6):
    f=fin(face('happy' ,'open')); f.over(pawpx([23,25,26,26,25,23][k],[16,13,11,11,13,16][k],True)); fr.append(f)
gif('bear_wave',fr,[90,90,120,90,90,120])
fr=[]                                                       # crying
for k in range(8):
    f=fin(face('gt','wob',ear=1,dy=k%2))
    for sx in(7,22):
        for j in range(12):
            y=19+j+(k%2); c='bh' if (j-k)%4==0 else 'b1' if (j-k)%4<3 else 'b2'
            for w in range(3): f.put(sx+w,y,c if w<2 else 'b2')
        w=[0,1,2,1][k%4]; f.art(sx-1-w%2,29,['.bib.','bbbbB'],P)
    fr.append(f)
gif('bear_sob',fr,80)
fr=[]                                                       # eating a cookie
for k in range(10):
    b=COOKIE if k<3 else BITE if k<6 else BITE2; up=k in(2,5,8); f=fin(face('happy' if not up else 'closed','big' if k in(1,4,7) else 'chew' if k%2 else 'cat',squash=0)); y=23 if not up else 21; f.over(item(b,12,y)); f.over(pawpx(6,y+2)); f.over(pawpx(19,y+2,True))
    if k in(3,6,9,4,7): 
        for x,yy in((9,24+k%3),(23,23+k%2),(21,27)): f.put(x,yy,'c1')
    fr.append(f)
gif('bear_munch',fr,[200,120,120,110,120,120,110,120,120,200])
fr=[]                                                       # sleeping
for k in range(12):
    b=[0,0,0,1,1,1,1,1,1,0,0,0][k]; p=head(dy=b,squash=b); muzzle(p,0,b,'oh' if 3<=k<=8 else 'flat'); cheeks(p,0,b); eyes(p,'closed',0,b+1); f=fin(p); f.over(item(Z,24+(k//4),max(0,8-k*2//3))) 
    if k>4: f.over(item(ZS,28,max(1,9-(k-5))))
    fr.append(f)
gif('bear_sleep',fr,130)
fr=[]                                                       # hearts
for k in range(8):
    f=fin(face('heart','open' if k%4<2 else 'cat',squash=1 if k%4==0 else 0))
    for x,s in((0,0),(26,3),(13,5)):
        t=(k+s)%8; y=12-t*2 if x!=13 else 6-t
        if 0<=t<7: f.over(item(HS if t>3 else HEART[:6] if x!=13 else HS,min(x,24) if t<=3 else x+1,max(-3,y)))
    fr.append(f)
gif('bear_hearts',fr,100)
fr=[]                                                       # angry
for k in range(6):
    dx=[0,1,0,-1,0,1][k]; f=face('angry','teeth',False,dx=dx)
    for y in range(N):
        for x in range(N):
            c=f.g[y,x]
            if c in('f1','fh') and y<12+[0,1,2,3,2,1][k]: f.g[y,x]='ch'
            elif c=='f2' and y<12+[0,1,2,3,2,1][k]: f.g[y,x]='r'
    fin(f); f.over(item(['r.r','.R.','r.r'] if k%2 else ['rr.rr','r...r','..R..','r...r','rr.rr'],24-(k%2==0),0))
    for sx in(1,27): f.over(item([['.s.','sss','.sS'],['ss.','sssS','.SS.']][k%2],sx,3-k%3))
    fr.append(f)
gif('bear_rage',fr,70)
fr=[]                                                       # party
import random; random.seed(4); conf=[(random.randrange(1,31),random.randrange(0,32),random.choice(['p1','y','b1','g','v'])) for _ in range(20)]
for k in range(8):
    d=[0,1,1,0,-1,-1,0,0][k]; f=face('gt' if k%4<2 else 'happy','big',phones=False,dy=1+max(0,d),squash=1 if d==1 else 0); fin(f); f.over(item(['...yy...','...pp...','..ppPP..','..yyYY..','.pppPPP.','.ppppPP.','yyyyYYYY'],12,2+max(0,d)))
    for x,y,c in conf: yy=(y+k*4)%32; f.put(x+(k%2),yy,c); f.put(x+(k%2)+(0 if k%3 else 1),yy,c)
    fr.append(f)
gif('bear_party',fr,90)
fr=[]                                                       # peeking up from below
def cut(f,d):
    q=Px(); 
    for y in range(N):
        if y-d>=0: q.g[y]=f.g[y-d]
    return q
for d,e in((26,'dot'),(20,'dot'),(15,'dot'),(11,'dot'),(11,'blink'),(11,'dot'),(11,'dot'),(11,'blink'),(11,'dot'),(20,'dot'),(26,'dot'),(32,'dot')):
    q=cut(fin(face(e,'smile')),d); 
    if d<=15: q.over(pawpx(2,28)); q.over(pawpx(24,28,True))
    fr.append(q)
gif('bear_peek',fr,[80,80,80,500,90,300,500,90,300,80,80,500])
fr=[]                                                       # sipping coffee
for k in range(8):
    y=[23,23,22,21,21,21,22,23][k]; f=fin(face('closed' if 2<=k<=6 else 'happy','cat')); f.over(item(MUG,11,y)); f.over(pawpx(5,y+3)); f.over(pawpx(20,y+3,True))
    fr.append(f)
gif('bear_coffee',fr,130)
gif('coffee_hot',[cup(k) for k in range(6)],120)
