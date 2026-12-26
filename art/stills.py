from moves import *
import cook
S={}
def s(n,q,*o): S['bear_'+n]=add(q,*o)
F_=lambda x,y: (None,None,x,y)
s('smile',rig(m='cat')); s('heart_eyes',rig(e='heart',m='drool',ear=(-1,-1),cheek='h'),pr(HS,1,4),pr(HS,35,8)); s('cool',rig(e=None,m='smirk',tilt=-1,ch=False,front=(R(31,33),)),pr(SHADE,9,17)); s('smug',rig(e='half',m='smirk',b=('flat','up'),fx=-1.5,tilt=1))
q=rig(e='half',m='flat',b='mad',ch=False); limb_(q,11,37,25,36,18,34); limb_(q,28,37,14,38,21,40); paw_(q,25,36); S['bear_nope']=q
s('facepalm',rig(e='shut',m='flat',hy=2,sq=1,ear=(1,1),ch=False,front=(R(25,21,0,38,32),))); s('angry',rig(e='mad',m='frown',b='mad',sq=1,ear=(1,1),ch=False,hy=1),pr(VEIN,32,2)); s('please',rig(e='big',m='tiny',b='sad',fy=1,ear=(1,1),front=(F_(16,34),F_(23,34))))
s('scared',rig(e='wide',m='scream',b='sad',ch=False,tn='blue',to=17,sq=-2,front=(F_(9,27),F_(30,27)))); s('sick',rig(e='half',m='wob',b='sad',tn='green',to=40,hy=1,ear=(2,2),front=(L(14,34),)),pr(['J.','.J','J.'],3,8),pr(['J.','.J','J.'],35,12))
s('shrug',rig(e='half',m='flat',b='up',tilt=1,front=(L(4,28,1,4,35),R(35,28,1,35,35)))); q=rig(e='open',er='joy',m='open',tilt=-1); limb_(q,27,38,33,32,34,38); q.over(pr(['..11..','.111..','.111..','111112','111112','111112','.1112.'],30,23) if 0 else G()); t=G(); [t.put(30+i,22+j,'F'+c) for j,r in enumerate(['..41..','..11..','..11..','4111112','1111332','1111112','1111332','.11122.']) for i,c in enumerate(r) if c!='.']; S['bear_thumbsup']=q.over(outl(t))
s('hug',rig(e='shut',m='smile',tilt=1,cheek='h',front=()),pr(['.hhh.hhh.','htthhhhhh','hthhhhhhr','hhhhhhhhr','.hhhhhhr.','..hhhhr..','...hhr...','....r....'],15,30)); paw_(S['bear_hug'],13,34); paw_(S['bear_hug'],26,34)
s('coffee',rig(e='half',m=None,b=('flat','up'),fx=1),pr(MUG,15,29),*[]); paw_(S['bear_coffee'],14,34); [S['bear_coffee'].put(x,y,'w') for x,y in((18,27),(19,26),(22,27),(21,25))]
q=rig(e='open',m='grit'); 
for x0 in(8,22):
    for x in range(9):
        for y in range(8):
            if (x in(0,8))!=(y in(0,7)): q.put(x0+x,16+y,'z')
q.art(17,19,['zzzzz']); S['bear_nerd']=q
s('crown',rig(e='half',m='smirk',tilt=-1,fy=-1,b='flat'),pr(CROWN,15,1)); s('devil',rig(e='mad',m='grit',b='mad',ch=False),pr(['r..','hr.','hhr','.hh'],14,3),pr(['r..','hr.','hhr','.hh'],23,3,True),pr(['..h..','.hhh.','..h..','..h.h','...h.'],34,26))
cl=rig(e='wide2',m='big',b='up',ch=False); 
for x,y in((4,9),(2,13),(4,17),(31,9),(33,13),(31,17)): cl.over(pr(['.hh.','hhhO','hhOO','.OO.'],x,y))
cl.over(pr(['.hh.','htth','hhhr','.hr.'],18,21)); S['bear_clown']=cl
g=G(); oval(g,19.5,20,12.5,14,'l',2.5); oval(g,18.8,19.3,11.8,13.3,'w',2.5); [g.art(7,y,['w'*22+'lll']) for y in range(20,35)]; g.art(7,35,['wwww.wwwwww.wwwwww.wllll','.ww...wwww...wwww...ll..']); 
for s0 in(10.5,28.5): oval(g,s0,8,3.6,3.6,'w')
outl(g); [eyes(g,'open',x,19,False) for x in(13,26)]; g.art(18,24,['kkk']); [g.art(x,22,['xxx']) for x in(9,27)]; g.over(pr(['.ww','www'],4,26)); g.over(pr(['ww.','wwl'],32,23)); S['bear_ghost']=g
b0=rig(e='wide',m='flat',ch=False,b=None).g; g=G()
for y in range(N):
    for x in range(N): g.g[y,x]=b0[12+y*18//40,8+x*24//40]
S['bear_stare']=g
g=G(); g.ell(37,25,2.4,2.4,'F1'); oval(g,22,31,16.5,9.5,'F3',2.6); oval(g,21.6,30.2,16,8.8,'F2',2.6); oval(g,20.5,28.8,14.8,7.3,'F1',2.4); outl(g); hd=rig(e='shut',m='cat',body=False,hx=-6,hy=6,sq=2,ear=(1,1)); g.over(hd); [paw_(g,x,38) for x in(8,18,31)]; S['bear_loaf']=g
s('hmph',rig(back=True,tilt=1,ear=(1,1)),pr(['.ll','lll','ll.'],35,9)); 
w=G(); oval(w,19.5,35,16,8,'HP3',2.6); oval(w,19,34.4,15.4,7.4,'HP2',2.6); oval(w,18,33.4,14,6,'HP',2.4); outl(w); [w.put(9+i,29+i//3,'HP2') for i in range(20)]; [w.art(x,y,['ww','ww']) for x,y in((9,34),(16,36),(27,33),(22,35),(31,36))]; q=rig(e='shut',m='drool',body=False,hy=-1); w.over(G()); q.over(w); S['bear_burrito']=q
w=G(); w.art(3,31,['w'*34]*2+['l'+'w'*30+'lll']*3+['.'+'l'*32+'.','..'+'l'*30+'..','...LL....................LL...']); outl(w); f=G(); [f.ell(x,y,r,r,'mk') for x,y,r in((7,30,4),(13,28,3.6),(19,30,4),(25,29,3.4),(32,30,4))]; outl(f); [f.ell(x-.6,y-.6,r-1,r-1,'w') for x,y,r in((7,30,4),(13,28,3.6),(19,30,4),(25,29,3.4),(32,30,4))]; q=rig(e='joy',m='open',body=False,hy=-1); q.over(f); q.over(w); q.over(pr(['.yy..','yykO.','.yyy.','yyyyy','.yyy.'],28,22)); q=add(q,pr(['uu','uw'],2,14),pr(['uu','uw'],35,5)); S['bear_bath']=q
q=rig(e='open',m='cat',body=False,hy=3,ear=(-1,-1)); w=G(); w.art(5,29,['n1'] if 0 else []); [w.put(x,y,'n1' if y<38 else 'n3') for x in range(5,35) for y in range(29,40)]; [w.put(x,y,'n2') for x in range(28,35) for y in range(29,38)]; outl(w); w.over(pr(['nnnnnnn','NNNNNNN'],0,27)); w.over(pr(['nnnnnnn','NNNNNNN'],33,27)); w.over(pr(HE,17,31)); q.over(w); paw_(q,10,29); paw_(q,29,29); S['bear_box']=q
import cook,cookies
KS='smile heart_eyes cool smug nope facepalm angry please scared sick shrug thumbsup hug coffee nerd crown devil clown ghost stare loaf hmph burrito bath box'.split(); S={'bear_'+k:S['bear_'+k] for k in KS}
if __name__=='__main__':
    W=Image.new('RGB',(9*166,3*166),(49,51,56))
    for i,q in enumerate(S.values()): g=q.img(4); W.paste(g,(i%9*166+3,i//9*166+3),g)
    W.save('st2.png')
