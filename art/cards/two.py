from banner import *
def rank():
    back=[];front=[];ms=[];fa=[];ba=[];TXc=lambda s:list(hx(s))
    NN=20
    for k in range(NN):
        b=Cv(W,H); b.grad(0,0,W,H,'5b3340','2f1c2a',4); 
        for y in range(0,H,16):
            for x in range((y//16%2)*12,W,24): b.art(x,y+5,['.#.#.','#####','.###.','..#..'],{'#':'6b3d4b'})
        b.rect(0,84,W,12,'b9774c'); b.rect(0,83,W,1,'33191a'); b.rect(0,84,W,1,'d08d5c')
        d=[0,1,2,1][k%4] if k else 0; q,cy=cooky(0,False,((-3,3),(3,(-9,-11)[k//2%2])),0); shadow(b,30,86,11); b.spr(q,10,49-d//2); fa.append([29.5,49-d//2+cy,11.6]); 
        b.spr(rig(m='cat' if k%10<5 else 'smile',e='blink' if k==7 else 'open',fx=-2.4,hy=[0,.6,1,.6][k//2%4]),196,45)
        o=Cv(W,H); o.rect(56,52,136,15,'3a2230'); o.outline(); b.over(o); b.rect(57,53,134,13,'241627'); 
        f=Cv(W,H)
        for x in range(57+22,191,22): f.rect(x,53,1,13,'33191a')
        sx=(k*14)%200+50
        for y in range(53,65): 
            if 57<=sx-y//3<190: f.put(sx-y//3,y,'ffd6e6') if k>9 and False else 0
        back.append(b); front.append(f); ms.append(2600 if k==0 else 90); ba.append(1 if k==0 or k>=9 else k/9)
    bake('rank',back,front,ms,dict(frontLast=True,face=dict(at=fa),bar=dict(x=58,y=54,w=132,h=11,color=TXc('f0568c'),light=TXc('ff94bf'),dark=TXc('c24a7c'),at=ba),text=[TX('name',56,30,'fff1e2','bold',130,True,align='left',edge=TXc('33191a')),TX('level',56,46,'ffb3d0','bold',100,align='left',edge=TXc('33191a')),TX('place',232,24,'ffd98a','bold',60,True,align='right',edge=TXc('33191a')),TX('xp',124,79,'e0b9a8','small',134)]))
def verify():
    back=[];front=[];ms=[]
    for k in range(24):
        b=scene(k,sign='',name=False,inside=False); z=Cv(W,H); z.a=b.a[28:124,0:240].copy()
        # bear stands outside, before the door, behind a rope
        o=Cv(W,H)
        for x in(147,197): o.rect(x,72,3,18,'e0a94a'); o.rect(x-2,89,7,3,'e0a94a'); o.ell(x+1,71,2.6,2.6,'ffd98a')
        o.outline(); w=WV[k//2%6]; bf=rig(m='smile' if k%24<14 else 'open',e='blink' if k==9 else 'open',front=(R(*w[:2],1,36,33),),tilt=-w[2]*.5,hx=-w[2]*.4) if k>=12 else rig(m='cat',e='blink' if k==5 else 'open',hy=[0,.6,1,.6][k//2%4])
        z.spr(bf,153,46); z.rect(163,88,20,1,'b3b6dd'); 
        rp=Cv(W,H); 
        for i in range(48): rp.rect(149+i,75+round(6*math.sin(i/47*math.pi)),1,3,'f0568c')
        rp.outline(); z.over(rp); z.over(o); back.append(z); front.append(None); ms.append(1400 if k==0 else 110)
    bake('verify',back,front,ms,dict(text=[TX('sign',120,20,'ff94bf','bold',78,edge=list(hx('a93d6c')))]))
if __name__=='__main__': rank(); verify()
