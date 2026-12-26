import pix; from pix import *
C2=dict(h='ea4a63',Y='f0a030',O='ff8a3c',l='d5d0e0',L='948dab',z='3a3346',G='4f8a4a',H='fff3b0',B='7a4a30',j='ffc48a',J='8fe0b0')
RGB.update({k:tuple(int(v[i:i+2],16) for i in(0,2,4)) for k,v in C2.items()})
def mixc(c,t,a): return tuple(int(x*(1-a)+y*a) for x,y in zip(c,t))
for nm,t in dict(red=(235,50,60),blue=(110,175,255),green=(120,200,90)).items():
    for k in 'abcdmMixs': RGB[nm+k]=mixc(RGB[k],t,.5)
_h={}
def headc():
    if 'h' not in _h: _h['h']=pix.head(0,0); _h['b']=pix.body()
    return _h['h'],_h['b']
def sh(q,dx=0,dy=0): z=G(); z.over(q,int(dx),int(dy)); return z
def flip(q): z=G(); z.g=q.g[:,::-1].copy(); return z
def tint(q,nm,to=99,frm=0):
    for y in range(max(0,frm),min(N,int(to))):
        for x in range(N):
            if nm+q.g[y,x] in RGB: q.g[y,x]=nm+q.g[y,x]
    return q
def squash(q,n):          # n rows flatter, feet stay
    z=G(); src=[y for y in range(N)]; drop={int(8+i*22/n) for i in range(n)} if n else set(); keep=[y for y in src if y not in drop]
    for i,y in enumerate(keep): z.g[i+n]=q.g[y]
    return z
def lean(q,k):
    z=G()
    for y in range(N):
        d=round(k*(38-y)/30)
        for x in range(N):
            if 0<=x-d<N: z.g[y,x]=q.g[y,x-d]
    return z
E_=dict(bead=['.kkk.','kwwkk','kwwkk','kkkkk','kkkwk','.eee.'],rest=['k...k','kk.kk','.kkk.'],joy=['.kkk.','kk.kk','k...k'],gt=['kk...','.kkk.','...kk','.kkk.','kk...'],half=['ddddd','kkkkk','kkwwk','kkwwk','.eee.'],halfl=['ddddd','kkkkk','kwwkk','kwwkk','.eee.'],
 heart=['hh.hh','htthh','hhhhh','.hhh.','..h..'],star=['..y..','.yHy.','yHHyy','.yyy.','.y.y.'],x=['k...k','.k.k.','..k..','.k.k.','k...k'],wide=['.www.','wwwww','wwkww','wwwww','.www.'],line=['kkkkk'],big=['.kkkk.','kwwkkk','kwwkkk','kkkkkk','kkkwwk','keewek','.kkkk.'],mad=['kk...','kkkk.','kwwkk','kkwkk','.kkk.'],spiral=['.kkk.','k...k','k.k.k','k.kk.','.k...'],up=['.kwwk','kkwwk','kkkkk','kkkkk','.eee.'],down=['.kkk.','kkkkk','kkkkk','kwwkk','.wwe.'],money=['.GGG.','GG...','.GGG.','...GG','.GGG.'],closedsad=['.....','kk...','.kkk.','...kk'],blank=['.kk.','.kk.'],shine=['.kkk.','kwwkk','kwkkw','kkkww','kkwkk','.ppp.'],dash=['kkkkk','.kkk.'])
FLIP={'gt','mad','closedsad'}
M_={'cat':(16,26,['k..kk..k','kk.kk.kk','.kk..kk.']),'sing':(16,26,['kkkkkkkk','kwrrrrrk','.krttrk.','..kkkk..']),'chew':(17,27,['.kk.k.','k..k.k']),'flat':(17,27,['kkkkkk']),'tongue':(16,26,['kkkkkkkk','...kttk.','...kttk.','....kk..']),'big':(15,26,['kkkkkkkkkk','kwrrrrrrwk','krrttttrrk','.krttttrk.','..kkkkkk..']),
 'o':(18,26,['.kk.','krrk','krrk','.kk.']),'frown':(16,27,['..kkkk..','.k....k.','k......k']),'smirk':(17,26,['......k','.....kk','kkkkkk.','....w..']),'kiss':(19,26,['kk.','..k','kk.','..k','kk.']),'drool':(17,26,['k....k','.kkkk.','...uu.','...uU.','....u.']),'pout':(17,27,['.kkkk.','k....k','.tttt.']),'grit':(15,26,['kkkkkkkkkk','kwwkwwkwwk','kkkkkkkkkk','kwwkwwkwwk','.kkkkkkkk.']),'scream':(16,25,['.kkkkkk.','krrrrrrk','krrrrrrk','krttttrk','krttttrk','.kkkkkk.']),'wob':(16,27,['.kk..kk.','k..kk..k']),'tiny':(18,27,['kkk']),'fang':(16,26,['kkkkkkkk','.kwk.kwk','..k...k.']),'sick':(16,26,['kkkkkkkk','.JJJJJJ.','..JJJJJ.','..JJ.JJ.','.....J..'])}
B_={'flat':['dddd'],'mad':['dd..','.ddd'],'up':['.ddd','d...'],'sad':['..dd','ddd.'],'high':['.ddd','d..d']}
def bear(e='bead',m='cat',b=None,dx=0,dy=0,ch=True,tn=None,to=99,body=True,bdy=0,edx=0,edy=0,er=None,hat=None):
    H,Bo=headc(); q=sh(Bo,0,bdy) if body else G(); hd=sh(H,0,0)
    if ch:
        for x in(9,10,11,28,29,30): hd.put(x,25,'x')
        for x in(10,29): hd.put(x,26,'x')
    r=G(); r.ell(19.5,26,6.4,4.6,'M',2.2); r.ell(19.2,25.5,6,4.1,'m',2.2)
    if m: r.art(*M_[m][:2],M_[m][2])
    r.art(17,22,['kkkkkk','kwkkkk','.kkkk.','..kk..']); hd.over(r)
    for s,k in((-1,e),(1,er or e)):
        if not k: continue
        a=E_[k]; w=len(a[0]); hd.art(12-w//2+edx+(0 if s<0 else 15),20-len(a)//2+edy,a,flip=(s>0 and k in FLIP) )
    if b:
        bb=(b,b) if isinstance(b,str) else b
        for s,k,x in((-1,bb[0],10),(1,bb[1],26)):
            if k: hd.art(x,14,B_[k],s>0)
    if tn: tint(hd,tn,to); (tint(q,tn) if to>30 else 0)
    if hat: hd.over(hat)
    return q.over(hd,dx,dy)
HAND=['.bccb.','bbbbbb','abbbba','adbdba','.aaaa.']
def hand(x,y): return it(HAND,int(x),int(y))
PALM=['.b.b.b.','bcbcbcb','bbbbbbb','biiiiab','bbiiabb','.bbbbb.']
def palm(x,y): return it(PALM,int(x),int(y))
def arm(x0,y0,x1,y1,w=2.4,c='b'):
    z=G()
    for k in range(20): t=k/19; z.ell(x0+(x1-x0)*t,y0+(y1-y0)*t,w,w,c,2)
    return z.out()
def add(q,*o):
    for i in o: q.over(i)
    return q
# ---- things ----
HE=['.hh.hh.','htthhhh','hthhhhr','.hhhhr.','..hhr..','...r...']; HS=['h.h','hhh','.h.']; NOTE=['..pp','..pP','..p.','.pp.','ppp.','.p..']; NOTE2=['.pppp','.p..p','.p..p','pp.pp','pp.pp']
Z1=['wwww','..w.','.w..','wwww']; Z2=['www','.w.','www']; TEAR=['..u..','.uwu.','uwuuU','.uUU.']; SW=['.u.','uwu','uuU','.U.']; SP=['..y..','..H..','yHHHy','..H..','..y..']; SP2=['.y.','yHy','.y.']; VEIN=['.h..h.','hh..hh','......','hh..hh','.h..h.']; Q=['.ppp.','pp.pp','...pp','..pp.','..p..','.....','..p..']; EX=['hh','hh','hh','hh','..','hh']
CK=['..nnn...','.nnnnn..','nnfnn...','nnnnnfn.','nfnnnnnN','nnnfnnNN','.NnnnfN.','..NNNN..']; CK0=['..nnnn..','.nnnfnn.','nnfnnnnN','nnnnnfnN','nfnnnnnN','nnnfnnNN','.NnnnfN.','..NNNN..']; CK2=['........','.nn.....','nnfn....','nnnn....','nfnnn.nN','nnnfnnNN','.NnnnfN.','..NNNN..']
MUG=['sssssssss..','sspppppssss','spppppppS.s','sspppppsS.s','sssppppsSss','ssssppsSS..','.SSSSSSS...']; MUG[1]='ssppsppssss'
PAD=['.vvv......vvv.','vvvvvvvvvvvvvv','vvwvvvvvvvpvvv','vwwwvvvvvyvuvV','vvwvvvvvvvgvVV','vvvvVVVVVVvvVV','vVV........VVV']
LAP=['pppppppppppppppp','pqqpppppppppppPP','pqppppppppppppPP','pppppppwpwppppPP','pppppppwwwppppPP','ppppppppwpppppPP','pppppppppppppPPP','LLLLLLLLLLLLLLLL']
POP=['wpwpwpwpwp','wpwpwpwpwp','wpwpwpwpwp','.pwpwpwpw.','.pwpwpwpw.']; CORN=['..HH.HHs..','.HsHHsHHH.','HHHsHHHsHH']
SHADE=['zzzzzzzzzzzzzzzzzzzzzz','.zwvvzzzz....zwvvzzzz.','.zzwvvzzz....zzwvvzzz.','..zzvzzz......zzvzzz..','...zzzz........zzzz...']; GLASS=['.zzzzzzz....zzzzzzz.','z.......zzzz.......z','z.......z..z.......z','z.......z..z.......z','z.......z..z.......z','z.......z..z.......z','.zzzzzzz....zzzzzzz.']
PARTY=['....yy....','....pp....','...pppp...','...yyyy...','..uuuuuu..','..pppppp..','.yyyyyyyy.','.pppppppP.']; CROWN=['y....y....y','yy..yyy..yy','yyyyyyyyyyY','yhyyyuyyyhY','yyyyyyyyyYY']; COWB=['.....NN...NN.....','....NnnNNNnnN....','....NnnnnnnnN....','....NffffffffN...','NN..NnnnnnnnnN.NN','.NNNNNNNNNNNNNNN.']; CHEF=['..www..www..','.wwwwwwwwwl.','.wwwwwwwwwl.','..wwwwwwwl..','..wlwwlwwl..','..wwwwwwwl..']; HALO=['..yyyyyyyy..','.yHHHHHHHHy.','yy........yy','.yyyyyyyyyy.']; HORN=['r..','hr.','hhr','.hh']; BEANIE=['....wwww....','....wwll....','..PPPPPPPP..','.PPpPPpPPpP.','PPpPPpPPpPPP','wwwwwwwwwwww','wllwllwllwll']; 
TROPH=['yyyyyyyyyy','y.yHyyyY.y','y.yHyyyY.y','.yyHyyyYy.','...yyyY...','....yY....','..vvvvvv..']; GIFT=['..hh.hh..','...hhh...','ppphhhppP','qpphhhppP','ppphhhppP','ppphhhppP']; CAKE=['....y....','....h....','.wwwwwww.','wpwwpwwpw','ppppppppP','wwwwwwwwl','ppppppppP']; MIC=['.LLL.','LlLLL','LLLLL','.LLL.','.zzz.','..z..','..z..','..z..']
BOOK=['uuuuuuUuuuuuu','uwwwwwUwwwwwu','uwllwwUwllwwu','uwwwwwUwwwwwu','uwllwwUwllwwu','uuuuuuUuuuuuu']; BOWL=['.y.HyHy.y.','hhhhhhhhhh','hwwhwwhwwr','.hhhhhhhr.','..hhhhrr..']; PIZ=['OOOOOOOOO','yyhyyyhyy','.yyyhyyy.','.yhyyyyy.','..yyyhy..','...yyy...','....y....']; CASH=['GGGGGGGGGG','GJJJGGJJJG','GJGJGGJGJG','GJJJGGJJJG','GGGGGGGGGG']; ICE=['..pqpp..','.pqpppP.','.pppppP.','.wwwwwl.','.wwwwwl.','..nNnN..','..NnNn..','...nN...','...n....']; MAG=['.LLLLL.','LuwuuuL','LwuuuuL','LuuuuuL','LuuuuuL','.LLLLL.','.....BB','......B']; BULB=['.yyyy.','yHHyyy','yHyyyy','yyyyyy','.yyyy.','..ll..','..LL..']; HAM=['LLLLLLLL','LlllllLL','LlllllLL','LLLLLLLL','...BB...','...BB...','...BB...','...BB...']; CLOUD=['....llll......','..llwwwll.ll..','.lwwwwwwllwll.','lwwwwwwwwwwwll','LllllllllllllL']; UMB=['........pp........','.....pppqqppp.....','...ppppqqqpppPP...','..ppppqqqqppppPP..','.pppppqqqqpppppPP.','pp.ppp.pp.pp.PP.PP']; GUIT=['...........BB','..........BB.','.........BB..','..nnn...BB...','.nnnnn.BB....','nnnzznBB.....','nnzzzBnn.....','.nnzznnnn....','..nnnnnNN....','...nnnNN.....']; BONGO=['wwwwwwwwwwww','hhhhhhhhhhhh','yhyhyhyhyhyh','rrrrrrrrrrrr']; BUB=['.wwwwwwwwwww.','wwwwwwwwwwwww','wwwwwwwwwwwww','wwwwwwwwwwwww','.wwwwwwwwwww.','...www.......','...w.........']
def sign(t):
    F=dict(W=['h...h','h...h','h.h.h','hh.hh','h...h'],L=['v..','v..','v..','v..','vvv'],Y=['G.G','G.G','.G.','.G.','.G.'],E=['GGG','G..','GG.','G..','GGG'],S=['GGG','G..','GGG','..G','GGG'],N=['h..h','hh.h','h.hh','h..h','h..h'],O=['hhh','h.h','h.h','h.h','hhh'],B=['PP.','P.P','PP.','P.P','PP.'],R=['PP.','P.P','PP.','P.P','P.P'])
    w=sum(len(F[c][0])+1 for c in t)-1; W=w+10; q=G(); x0=20-W//2; q.art(x0,29,['s'*W]*9); q.art(x0,37,['S'*W]); q.out(); x=20-w//2
    for c in t: q.art(x,31,F[c]); x+=len(F[c][0])+1
    q.over(hand(x0-3,34)); q.over(hand(x0+W-3,34)); return q
