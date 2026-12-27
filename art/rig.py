# the bear as a puppet: every part is drawn by itself, so ears, hair and headphones can lag behind the head
from kit import *
RGB.update({k:tuple(int(v[i:i+2],16) for i in(0,2,4)) for k,v in dict(F1='b9774c',F2='955839',F3='70402d',F4='d39a68',LN='33191a',LT='5b3028',MZ='f8dfb8',MZ2='dfb88c',IE='ee9bb0',IE2='c96f8c',HP='ff94bf',HP2='d95a8d',HP3='a93d6c',HPL='ffd6e6',NO='2a1416',CK='f58a92').items()})
for nm,t in dict(red=(235,50,60),blue=(110,175,255),green=(120,200,90)).items():
    for k in('F1','F2','F3','F4','MZ','MZ2','IE','IE2'): RGB[nm+k]=mixc(RGB[k],t,.5)
def outl(q):     # outline that is a bit lighter where the light comes from
    m=q.g!=''; L=[]
    for y in range(N):
        for x in range(N):
            if m[y,x]: continue
            nb=[(a,b) for a,b in((1,0),(-1,0),(0,1),(0,-1)) if 0<=x+a<N and 0<=y+b<N and m[y+b,x+a]]
            if nb: L.append((x,y,'LT' if (0,1) in nb and (0,-1) not in nb and x<26 else 'LN'))
    for x,y,c in L: q.g[y,x]=c
    return q
def oval(q,cx,cy,rx,ry,c,e=2.2,taper=0):
    for y in range(N):
        for x in range(N):
            v=(y-cy)/ry
            if abs(v)<=1 and abs((x-cx)/(rx*(1+taper*v)))**e+abs(v)**e<=1: q.g[y,x]=c
EY=dict(open=['.kkkk.','kwwkkk','kwwkkk','kkkkkk','kkkkwk','.kkkk.'],soft=['......','kkkkkk','kwwkkk','kwwkkk','kkkkkk','.kkkk.'],blink=['......','......','......','......','kkkkkk','......'],shut=['......','......','k....k','kk..kk','.kkkk.','......'],joy=['......','..kk..','.kkkk.','kk..kk','k....k','......'],gt=['kk....','.kkk..','...kkk','...kkk','.kkk..','kk....'],wide=['.wwww.','wwwwww','wwkkww','wwkkww','wwwwww','.wwww.'],wide2=['.www.','wkkww','wkkww','wwwww','.www.'],mad=['kk...','kkkk.','kwwkk','kkkkk','.kkk.'],sad=['.....','..kkk','kkkkk','kkwwk','.kkk.'],half=['.....','kkkkk','kkwkk','.kkk.','.....'],heart=['hh.hh','htthh','hhhhh','.hhh.','..h..'],star=['..y..','yyHyy','.yHy.','.y.y.','.....'],x=['k...k','.k.k.','..k..','.k.k.','k...k'],spiral=['.kkk.','k...k','k.k.k','k.kk.','.k...'],big=['.kkkk.','kwwkkk','kwwkkk','kkkkwk','kkkkkk','.kkkk.'],up=['.kwk.','kkwkk','kkkkk','kkkkk','.kkk.'],down=['.kkk.','kkkkk','kkkkk','kwwkk','.kkk.'],money=['..J..','.JJJJ','JJJ..','..JJJ','JJJJ.','..J..'])
EF={'gt','mad','sad'}
MO=dict(cat=['k..k..k','.kk.kk.'],smile=['k.....k','.kkkkk.'],flat=['kkkkk'],tiny=['kkk'],o=['.kk.','krrk','krrk','.kk.'],open=['kkkkkkk','krrrrrk','.krttk.','..kkk..'],big=['kkkkkkkkk','kwwrrrwwk','krrrrrrrk','.krtttrk.','..kkkkk..'],frown=['.kkkkk.','k.....k'],wob=['.kk..kk','k..kk..'],grit=['.kkkkkkk.','kwwkwkwwk','kkkkkkkkk','kwwkwkwwk','.kkkkkkk.'],scream=['.kkkkk.','krrrrrk','krrrrrk','krrrrrk','krtttrk','.kkkkk.'],tongue=['k..k..k','.kkkkk.','..ttk..','..tt...'],chewL=['.kk....','k..kkk.'],chewR=['....kk.','.kkk..k'],chewC=['.kkkk.'],smirk=['......k','kkkkkk.'],drool=['k.....k','.kkkkk.','....uu.','....uU.'],sing=['.kkkk.','krrrrk','krttrk','.kkkk.'],pout=['.kkk.','k...k'])
def eyes(q,k,x,y,flip): 
    R=EY[k]; w=len(R[0]); q.art(round(x)-w//2,round(y)-len(R)//2,R,flip)
PAWS={0:['.111.','11112','11112','1.1.2','.222.'],1:['.1.1.1.','1111111','111I112','1III112','11II122','.11122.'],2:['..11..','.1111.','111112','111112','.1122.']}
def clear(x,y):
    """short little arms: a paw at the side stays just under the ear cup and only moves a bit"""
    if 9<x<30: return max(y,24)
    return 30+max(0,min(24,y)-8)*.12 if y<24 else max(y,32)
def cups(q):
    """the ear cups come last, so nothing makes them look smaller"""
    for c in getattr(q,'_cups',()): q.over(c)
def paw_(q,x,y,back=False):
    """the paw grows out of the arm that ends here: one shape, one outline"""
    y=clear(x,y); z=G(); R=PAWS[1 if back else 0]; w=len(R[0]); x0,y0=round(x)-w//2,round(y)-len(R)//2
    for f,(ex,ey) in reversed(getattr(q,'_l',[])):
        if abs(ex-x)<2.6 and abs(ey-y)<2.6: z.over(f); break
    if back:
        for j,r in enumerate(R):
            for i,c in enumerate(r):
                if c!='.': z.put(x0+i,y0+j,'IE' if c=='I' else 'F'+c)
    else:
        a,b=round(x),round(y); [z.put(a+i,b+j,'F2' if j>1 or i>2 else 'F1') for j in range(-2,3) for i in range(-3,4) if abs(i)+abs(j)<5 and not(abs(i)==3 and abs(j)>1)]
        z.put(a-1,b+1,'F3'); z.put(a-1,b+2,'F3'); z.put(a+1,b+1,'F3'); z.put(a+1,b+2,'F3'); z.put(a-1,b-1,'F4')
    outl(z); q.over(z); cups(q)
def limb_(q,x0,y0,x1,y1,mx=None,my=None,w=2.2):
    y1=clear(x1,y1); z=G(); mx=(x0+x1)/2 if mx is None else mx; my=(y0+y1)/2 if my is None else my
    for k in range(26):
        t=k/25; X=(1-t)**2*x0+2*t*(1-t)*mx+t*t*x1; Y=(1-t)**2*y0+2*t*(1-t)*my+t*t*y1; z.ell(X,Y,w,w,'F1',2)
    g=z.g.copy()
    for y in range(N):
        for x in range(N):
            if g[y,x]!='' and (y+1>=N or g[min(39,y+1),x]==''): z.g[y,x]='F2'
    f=sh(z); q._l=getattr(q,'_l',[])[-3:]+[(f,(x1,y1))]; q.over(outl(z)); cups(q)
def rig(hx=0,hy=0,sq=0,fx=0,fy=0,e='open',er=None,m='cat',b=None,ear=(0,0),tf=0,cup=0,bx=0,by=0,bsq=0,arms=(),front=(),tn=None,to=99,ch=True,body=True,phones=True,back=False,lean_=0,hat=None,cheek='CK',tilt=0,feet=False):
    """hx hy: head · sq: + flat, - tall · fx fy: where the face looks · ear, tf, cup: parts that lag · arms: behind the head, front: before it"""
    hx=max(-1.5,min(1.5,hx*.5)); tilt=max(-2.4,min(2.4,tilt*.6)); q=G(); CU=[]; cx=19.5+hx; cy=22+hy*.8+sq*.5
    if body:
        z=G(); c=19.5+bx; top=35+by+bsq; ht=min(top,cy+12.9-sq*.5-1.5); st=max(0,top-ht); cb=40.5+by; oval(z,c,cb,9.6+bsq*.5-st*.25,cb-ht,'F2',2.5); oval(z,c-.7,cb,8.8+bsq*.5-st*.25,cb-ht-.7,'F1',2.5); st and [z.ell(c+hx*.5,ht+1+i,5,2.2,'F2') for i in range(int(st)+2)]; outl(z); 
        if not back: oval(z,c,41+by,4.6,6,'MZ2'); oval(z,c-.4,41+by,4,5.6,'MZ')
        else: oval(z,c,37+by,2,2,'MZ')
        for y in range(N):
            for x in range(N):
                if y<=36+by+max(0,hy) and z.g[y,x]=='F1': z.g[y,x]='F2'
        q.over(z)
    for a in arms: limb_(q,*a[:4],*(a[5:7] if len(a)>5 else ())); paw_(q,a[2],a[3],len(a)>4 and a[4]==1)
    rx,ry=14.1+max(-1,min(3,sq))*.4,12.9-sq*.5; H=G(); D=lambda y: round(tilt*(38-y)/30)   # each part moves as one piece when the head tilts
    def earp(s):
        z=G(); d=ear[0 if s<0 else 1]; x=cx+s*(rx-3.6)+D(cy-ry); y=cy-ry+1.2+d; oval(z,x,y,4.9,4.9,'F2'); oval(z,x-.5,y-.5,4.4,4.4,'F1'); oval(z,x+s*-.2,y+.6,2.9,3,'IE2'); oval(z,x+s*-.2+.3,y+1,2.4,2.3,'IE')
        if s>0:
            X,Y=round(x),round(y)
            for a,bb in((2,-3),(3,-3),(3,-2),(2,-4),(4,-2),(3,-4),(4,-3)): 
                if 0<=X+a<N and 0<=Y+bb<N: z.g[Y+bb,X+a]=''
        outl(z)
        for yy in range(N):
            for xx in range(N):
                if ((xx-cx-D(yy))/(rx-1.4))**2+((yy-cy)/(ry-1.4))**2<1: z.g[yy,xx]=''
        return z
    z=G(); oval(z,cx,cy,rx,ry,'F3',2.35,.05); oval(z,cx-.4,cy-.5,rx-.4,ry-.5,'F2',2.35,.05); oval(z,cx-1.1,cy-1.4,rx-1.2,ry-1.5,'F1',2.35,.05); outl(z); z=lean(z,tilt) if tilt else z
    X,Y=round(cx-.5),round(cy)
    for a,bb,l in((-10,-7,2),(-11,-6,1),(-9,-8,2),(-11,-5,1)): 
        for i in range(l): z.put(X+a+i+D(Y+bb),Y+bb,'F4')
    H.over(z)
    if not back:
        f=G(); fxx=cx+fx+D(cy+4); oval(f,fxx,cy+5.9+fy,6.6,4.8,'MZ2',2.2); oval(f,fxx-.3,cy+5.5+fy,6.2,4.4,'MZ',2.2)
        for y in range(N):
            for x in range(N):
                if f.g[y,x]!='' and z.g[y,x] in('','LN','LT'): f.g[y,x]=''
        H.over(f); fx0=round(fxx-.5); fy0=round(cy+2+fy)
        H.art(fx0-1,fy0,['kkkk','.kk.']); 
        if m: R=MO[m]; w=len(R[0]); H.art(round(fxx-w/2+.5),fy0+(3 if len(R)<5 else 2),R)
        ey=cy-.6+fy*1.2; fxx=cx+fx+D(cy-1); 
        if e: eyes(H,e,fxx-7.2,ey,False)
        if (er or e): eyes(H,er or e,fxx+7.2,ey,(er or e) in EF)
        fxx=cx+fx+D(cy+3)
        if ch:
            for s in(-1,1): xx=round(fxx+s*10.4-.5); H.art(xx-(1 if s<0 else 0),round(cy+4+fy),['xx','xx'] if 0 else []); [H.put(xx+i-(1 if s<0 else 0),round(cy+4+fy)+j,cheek) for i in range(3) for j in range(2) if not(j==1 and i==(0 if s<0 else 2))]
        fxx=cx+fx+D(cy-1)
        if b:
            bb=(b,b) if isinstance(b,str) else b; BR=dict(flat=['3333'],mad=['33..','.333'],sad=['..33','333.'],up=['.333','3...'])
            for s,k in((-1,bb[0]),(1,bb[1])):
                if k: 
                    for j,r in enumerate(BR[k]):
                        r=r[::-1] if s>0 else r
                        for i,c in enumerate(r):
                            if c=='3': H.put(round(fxx+s*6.6)-2+i,round(ey-5)+j,'F3')
    if phones:
        z=G()
        for t in range(-70,71,2):
            a=math.radians(t)
            for r,c in((0,'HP2'),(1,'HP'),(2,'HP'),(2.6,'HP')): z.put(round(cx+math.sin(a)*(rx-1.6+r)),round(cy-math.cos(a)*(ry-.6+r)+cup*.4),c)
        [z.put(round(cx-5+i),round(cy-ry-1.4+cup*.4)+(1 if i<1 else 0),'HPL') for i in range(4)]
        outl(z); z=lean(z,tilt) if tilt else z
        for y in range(N):
            for x in range(N):
                if y>cy-ry+4.2 : z.g[y,x]=''
        H.over(z); [H.over(o) for o in()]
        for s in(-1,1):
            c=G(); x=round(cx+s*(rx+.8)-(0 if s<0 else 1))+D(cy); y=round(cy-3.6+cup); x=min(36,x) if s>0 else max(3,x)    # whole, always
            
            for j,(l,r) in enumerate(((0,2),(-1,2),(-1,2),(-1,2),(-1,2),(-1,2),(-1,2),(-1,2),(0,2))):
                for i in range(l,r+1): c.put(x-(i-1)*(-s) if 0 else x+s*(1-i)*-1*-1 if 0 else x+s*(i*-1+1),y+j,'HP' if j<6 else 'HP2')
            c.put(x+(0 if s>0 else -1)+0,y+1,'HPL'); c.put(x+(0 if s>0 else -1),y+2,'HPL')
            outl(c); H.over(c); CU.append(c)
    H.over(earp(-1)); H.over(earp(1))
    X=round(cx-.5)+D(cy-ry); Y=round(cy-ry); z=G()
    for k,row in enumerate(['..1...','4.11.2','411112','.4112.'] ):
        sft=round(tf*(3-k)/3)
        for i,c in enumerate(row):
            if c!='.': z.put(X-2+i+sft,Y-3+k,'F'+c)
    outl(z)
    for yy in range(N):
        for xx in range(N):
            if yy>Y and z.g[yy,xx] in('LN','LT'): z.g[yy,xx]=''
    H.over(z); H.art(X-1,Y+1,['1111','.11.']) if 0 else [H.put(X-1+i,Y+1,'F1') for i in range(4)]
    if feet:
        for fx_ in(14.5,24.5): z=G(); z.ell(fx_+bx,40.5+by,3.4,2.6,'F1'); [z.put(round(fx_+bx)+i,41+by,'IE') for i in(-1,0,1)]; q.over(outl(z))
    if hat: H.over(hat,round(hx),round(hy+sq))
    if tn: tint(H,tn,to)
    q.over(H); q._cups=[] if tn else CU; cups(q)
    for a in front:
        if a[0] is not None: limb_(q,*a[:4],*(a[5:7] if len(a)>5 else ()))
        paw_(q,a[2],a[3],len(a)>4 and a[4]==1)
    return q
def side(d=1,e='joy',tf=0,hy=0):
    """seen from the side, d = where he looks"""
    q=G(); z=G(); oval(z,19.5,41,7.6,9.5,'F2',2.5); oval(z,19,41,6.8,8.7,'F1',2.5); outl(z); q.over(z); hy=hy+1.5
    H=G(); z=G(); oval(z,19.5,20.5+hy,12.9,12.9,'F3',2.3); oval(z,19.2,20+hy,12.5,12.4,'F2',2.3); oval(z,18.4,18.8+hy,11.4,11.2,'F1',2.3); oval(z,19.5+d*11.4,25.6+hy,5.4,4.4,'MZ2',2.2); oval(z,19.2+d*11.4,25.2+hy,5,4,'MZ',2.2); outl(z); H.over(z)
    x=19.5+d*15.4; [H.put(round(x-d*i),round(21.4+hy)+j,'NO') for i in range(4) for j in range(2) if not(i==3 and j==1)]; [H.put(round(19.5+d*(9+i)),round(27.4+hy)-(i in(0,)),'k') for i in range(5)]
    eyes(H,e,19.5+d*6,18.8+hy,d<0); [H.put(round(19.5+d*4)+i,round(24+hy)+j,'CK') for i in(-1,0,1) for j in(0,1) if not(i==0-d and j)]
    z=G(); oval(z,19.5-d*2,8+hy,4.9,5,'F2'); oval(z,19-d*2,7.6+hy,4.4,4.5,'F1'); oval(z,19.5-d*1.4,8.8+hy,2.5,2.8,'IE'); outl(z); H.over(z)
    z=G(); [z.put(18+i,y,'HP' if i<2 else 'HP2') for i in range(3) for y in range(9+int(hy),18+int(hy))]; outl(z); H.over(z)
    z=G(); oval(z,19.5-d*1.4,20.5+hy,4.2,5.6,'HP2'); oval(z,19-d*1.4,19.9+hy,3.6,4.8,'HP'); [z.put(round(17.4-d*1.4),round(17+hy)+i,'HPL') for i in range(3)]; outl(z); H.over(z)
    return q.over(H)
if __name__=='__main__':
    T=[rig(),rig(e='joy',m='big',sq=2,ear=(1,1)),rig(sq=-2,ear=(-1,-1),e='wide',m='o'),rig(fx=2,e='open',m='smile',tf=-2),rig(e='mad',m='grit',b='mad',ch=False),rig(e='shut',m='cat',hx=1,hy=2,tf=2),rig(arms=((28,36,34,24,1),),e='joy',m='open'),rig(front=((None,None,13,34),(None,None,26,34)),e='down',m='tiny'),rig(back=True)]
    im=Image.new('RGB',(3*330,3*330),(49,51,56))
    for i,q in enumerate(T): a=q.img(8); im.paste(a,(i%3*330+5,i//3*330+5),a); s=q.img(1).resize((40,40),0); 
    im.save('rig.png')
