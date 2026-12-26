from b import *
def gif(n,fr,ms):
    ms=ms if isinstance(ms,list) else [ms]*len(fr); cols=sorted({c for f in fr for c in set(f.g.flatten()) if c!=''}); pal=[0,0,0]+[v for c in cols for v in RGB[c]]; out=[]
    for f in fr:
        a=np.zeros((N,N),np.uint8)
        for i,c in enumerate(cols): a[f.g==c]=i+1
        im=Image.fromarray(np.kron(a,np.ones((4,4),np.uint8)),'P'); im.putpalette(pal+[0]*(768-len(pal))); out.append(im)
    out[0].save(f'out/{n}.gif',save_all=True,append_images=out[1:],duration=ms,loop=0,disposal=2,transparency=0,optimize=False)
