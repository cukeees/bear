# Galmuri (OFL) as one small file: for every character its size, place and pixels
import struct,gzip,sys
def bdf(p):
    G={}; cp=None
    for l in open(p,encoding='utf-8',errors='ignore'):
        w=l.split()
        if not w: continue
        if w[0]=='ENCODING': cp=int(w[1])
        elif w[0]=='DWIDTH': adv=int(w[1])
        elif w[0]=='BBX': bw,bh,bx,by=map(int,w[1:5])
        elif w[0]=='BITMAP': rows=[]; on=True; continue
        elif w[0]=='ENDCHAR':
            if cp and cp>31 and 0<=adv<32 and bw<32 and bh<32: G[cp]=(adv,bw,bh,bx,by,rows)
            on=False
        elif 'on' in dir() and on: rows.append(int(w[0],16)<<0 if False else (int(w[0],16),len(w[0])*4))
    return G
D='f/node_modules/galmuri/dist/'; out=b''; 
for name,ranges in(('Galmuri11-Bold',None),('Galmuri11',None),('Galmuri7',(32,0x250))):
    G=bdf(D+name+'.bdf'); 
    if ranges: G={k:v for k,v in G.items() if ranges[0]<=k<ranges[1]}
    b=b''
    for cp,(adv,w,h,x,y,rows) in sorted(G.items()):
        if cp>0xffff or 0xe000<=cp<0xf900: continue
        bits=''.join(format(v,f'0{n}b')[:w].ljust(w,'0') for v,n in rows); bits+='0'*(-len(bits)%8); d=bytes(int(bits[i:i+8],2) for i in range(0,len(bits),8))
        b+=struct.pack('<HBBBbb',cp,adv,w,h,x,y)+d
    out+=struct.pack('<I',len(b))+b; print(name,len(G),len(b))
z=gzip.compress(out,9); open(sys.argv[1],'wb').write(z); print(len(z)//1024,'KB')
