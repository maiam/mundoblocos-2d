"""Mesa de Carpintaria v2 (ADR 0180): topo, lateral e frente em 16 x 16, paleta da tábua v2 de carvalho + cinza-metal.
Saída: orvalis_mesa_carpintaria_{topo,lateral,frente}_v2_16x16.png em --out (padrão: pacote Krita, que tem precedência no atlas).
Determinístico (seed fixa); nunca edite os PNGs à mão: mude este script e regenere.
Depois: make-orvalis-voxel-arte.py (ícone), make-titan-atlas32.py, make-titan-arte32.py."""
import sys, random
from PIL import Image
W0,W1,W2,W3=(123,84,54),(166,113,67),(188,136,80),(211,163,104)
M0,M1,M2,M3=(64,68,78),(112,118,130),(168,174,186),(222,226,232)
R=(160,58,48); G=(70,110,64); K=(88,60,40)
def new(): return [[None]*16 for _ in range(16)]
def P(g,x,y,c):
    if 0<=x<16 and 0<=y<16: g[y][x]=c
def rect(g,x,y,w,h,c):
    for j in range(h):
        for i in range(w): P(g,x+i,y+j,c)
def img(g):
    im=Image.new('RGBA',(16,16),(0,0,0,0))
    for y in range(16):
        for x in range(16):
            if g[y][x]: im.putpixel((x,y),g[y][x]+(255,))
    return im
def top_base(seed,seams=(5,12,3,10)):
    g=new(); r=random.Random(seed)
    for b in range(4):
        y=b*4; body=W1 if b%2==0 else W2
        rect(g,0,y,16,1,W3); rect(g,0,y+1,16,2,body); rect(g,0,y+3,16,1,W0)
        P(g,seams[b],y+1,W0);P(g,seams[b],y+2,W0)
        x=r.randint(0,10); rect(g,x,y+1+r.randint(0,1),3,1,W3 if body==W1 else W1)
    riscar(g,seed+7,(0,0,16,16),6)
    return g
def riscar(g,seed,box,n=10):
    # pincelada (ADR 0233): riscos de 2-5 px, um degrau acima/abaixo do tom do pixel, só sobre o corpo de madeira (W1/W2)
    r=random.Random(seed); x0,y0,x1,y1=box
    for _ in range(n):
        x,y,ln=r.randint(x0,x1-1),r.randint(y0,y1-1),r.choice((2,3,3,4,5))
        base=g[y][x]
        if base not in (W1,W2): continue
        t=W2 if base==W1 else W1
        for i in range(ln):
            if x+i<x1 and g[y][x+i]==base: g[y][x+i]=t
def rim(g):
    for i in range(16):
        for (x,y) in((i,0),(i,15),(0,i),(15,i)): P(g,x,y,W0)
    for i in range(1,15):
        for (x,y) in((i,1),(1,i)): P(g,x,y,W3)
        for (x,y) in((i,14),(14,i)): P(g,x,y,W1)
def body_side(g,mid):
    # tampo (3 linhas) + corpo com pernas
    rect(g,0,0,16,1,W3); rect(g,0,1,16,2,W2); rect(g,0,3,16,1,W0)
    rect(g,0,4,16,12,W1)
    rect(g,0,4,16,1,W0)  # sombra do tampo
    riscar(g,91,(0,5,16,16),10)
    for lx in(0,13):
        rect(g,lx,4,3,12,W2); rect(g,lx,4,1,12,W3) if lx==0 else None
        rect(g,lx+2 if lx==0 else lx,4,1,12,W0)
    mid(g)
# Mesa de Carpintaria (ADR 0180): morsa de metal e régua gravada no topo; painel de ferramentas nos lados
def topoC():
    g=top_base(33); rim(g)
    # morsa metalica no canto sup. direito
    rect(g,9,2,5,5,M0); rect(g,10,3,3,3,M1); rect(g,10,3,3,1,M3); rect(g,9,2,5,1,M2)
    rect(g,14,4,1,1,M1)   # manopla
    rect(g,13,7,1,3,M1);rect(g,12,9,3,1,M2)
    # regua gravada na borda inferior
    for x in range(2,14,2): rect(g,x,12,1,2 if x%4==2 else 1,W0)
    rect(g,2,14,12,1,W0) if False else None
    # lapis
    rect(g,3,5,5,1,W3); P(g,2,5,R); P(g,8,5,K)
    return g
def sideC(face):
    g=new()
    def mid(g):
        rect(g,3,5,10,10,W2)
        # painel de ferramentas (pegboard) com buracos e ferramentas
        rect(g,3,5,10,1,W0); rect(g,3,5,1,10,W0); rect(g,12,5,1,10,W0); rect(g,3,14,10,1,W0)
        for y in(7,10,12):
            for x in(5,7,9,11): P(g,x,y,W0)
        if face=='front':
            rect(g,5,6,1,5,M1); rect(g,5,6,1,1,M3)               # chave
            rect(g,7,7,3,1,M1); rect(g,8,8,1,4,K)                # martelo T
            rect(g,10,6,1,6,K); rect(g,10,6,2,1,M2)              # pa/plaina
        else:
            rect(g,5,7,6,1,M1); rect(g,5,7,1,1,M3)               # serra
            for x in range(5,11,2): P(g,x,8,M0)
            rect(g,6,10,4,3,W1); rect(g,6,10,4,1,W3); rect(g,6,12,4,1,W0)  # caixinha
    body_side(g,mid); return g

def main():
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'assets-src/orvalis-voxel/krita-pixelart-16px'
    img(topoC()).save(f'{out}/orvalis_mesa_carpintaria_topo_v2_16x16.png')
    img(sideC('side')).save(f'{out}/orvalis_mesa_carpintaria_lateral_v2_16x16.png')
    img(sideC('front')).save(f'{out}/orvalis_mesa_carpintaria_frente_v2_16x16.png')

if __name__ == '__main__':
    main()
