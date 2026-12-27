from PIL import Image,ImageDraw,ImageFont
import moves
F=ImageFont.truetype('/home/claude/x/brew/Brew-Project/brew/Windows/fonts/Figtree_600SemiBold.ttf',14); fr=[]; I={n:([f.img(3) for f in a],m) for n,(a,m) in moves.A.items()}
for t in range(0,6000,60):
    B=Image.new('RGB',(5*150+10,5*158+8),(49,51,56)); d=ImageDraw.Draw(B)
    for i,(n,(f,m)) in enumerate(I.items()):
        u=t%sum(m)
        for a,x in zip(f,m):
            if u<x: break
            u-=x
        X,Y=20+i%5*150,8+i//5*158; B.paste(a,(X,Y),a); d.text((X+60,Y+126),n[5:],fill=(210,211,216),font=F,anchor='ma')
    fr.append(B)
q=fr[20].quantize(200,dither=0); f=[x.quantize(palette=q,dither=0) for x in fr]; f[0].save('bear-gifs-preview.gif',save_all=True,append_images=f[1:],duration=60,loop=0)
