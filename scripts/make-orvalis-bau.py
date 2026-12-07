"""Baú de Carvalho do Orvalis, versão de duas caixas (ADR 0173): desenha a arte de 16 px e grava o atlas do modelo.

Desenho : corpo = 70 % da altura (11 linhas de 16) e tampa = 30 % (5 linhas), frente e lado de 16 × 16 com a divisão no mesmo lugar; cintas e fecho em carvalho escuro (sem metal).
Saídas  : assets-src/orvalis-voxel/bau/orvalis_bau_16px_v03.png (64 × 16: tile 0 frente, 1 lado, 2 topo da tampa, 3 fundo; v = 0 no alto)
          assets-src/titan/arte16/orvalis_bau_carvalho.png (16 × 16: a frente, o ícone do item 181 em `arte16/itens.json`; o atlas de itens a dobra 2×)
          src/assets/orvalis-bau.webp (o mesmo atlas, sem perdas)
Seed fixa: o desenho é sempre o mesmo. Depois: python3 scripts/make-titan-arte32.py e scripts/make-titan-item-masks.py (ícone do item).
"""
from PIL import Image
import random
random.seed(7)
# paleta (carvalho + ferro)
W1=(176,128,72);W2=(150,104,56);W3=(122,82,44);W4=(92,60,32);W5=(64,40,22)
I1=(128,86,46);I2=(100,64,34);I3=(58,36,20);G1=(150,104,56);G2=(122,82,44)
def planks(im,x0,y0,x1,y1,horizontal=True,seed=0):
    r=random.Random(seed); d=im.load()
    n=0
    if horizontal:
        for y in range(y0,y1):
            tone=[W1,W2,W1,W2][((y-y0)//3)%4] if False else (W2 if ((y-y0)//4)%2 else W1)
            for x in range(x0,x1):
                c=tone
                if (y-y0)%4==3: c=W3                     # junta entre tábuas
                elif r.random()<0.12: c=W3 if tone==W2 else W2  # veio
                d[x,y]=c
def band(im,x0,y0,x1,y1):
    d=im.load()
    for y in range(y0,y1):
        for x in range(x0,x1):
            d[x,y]=I2
        # brilho no topo, sombra embaixo
    for x in range(x0,x1): d[x,y0]=I1; d[x,y1-1]=I3
def frame(im,x0,y0,x1,y1):
    d=im.load()
    for x in range(x0,x1): d[x,y0]=W4 if y0>=0 else W4; d[x,y1-1]=W5
    for y in range(y0,y1): d[x0,y]=W4; d[x1-1,y]=W5
def rect(im,x0,y0,x1,y1,c):
    d=im.load()
    for y in range(y0,y1):
        for x in range(x0,x1): d[x,y]=c
H_LID=5; H_BODY=11  # 30% / 70% de 16 px (4,8 / 11,2)
atlas=Image.new('RGBA',(64,16),(0,0,0,0))
def tile(i):
    return Image.new('RGBA',(16,16),(0,0,0,255))
# --- frente: tampa (linhas 0-4) + corpo (5-15)
f=tile(0); planks(f,0,0,16,16,True,1)
frame(f,0,0,16,H_LID); frame(f,0,H_LID,16,16)
band(f,0,1,16,2); band(f,0,H_LID+1,16,H_LID+2)           # cintas horizontais
for x in (1,14):                                          # cintas verticais nos cantos
    for y in range(0,16):
        f.putpixel((x,y),I2); f.putpixel((x+0 if x==14 else x,y),I2)
    f.putpixel((x,0),I1); f.putpixel((x,15),I3)
# fechadura (parte de cima na tampa, parte de baixo no corpo)
rect(f,6,3,10,H_LID,I3); rect(f,7,4,9,H_LID,G1)
rect(f,6,H_LID,10,H_LID+4,I3); rect(f,7,H_LID,9,H_LID+3,G1); f.putpixel((7,H_LID+1),G2); f.putpixel((8,H_LID+1),G2)
f.putpixel((7,H_LID+2),W5); f.putpixel((8,H_LID+2),W5)
atlas.paste(f,(0,0))
# --- lado: tampa + corpo
s=tile(1); planks(s,0,0,16,16,True,2)
frame(s,0,0,16,H_LID); frame(s,0,H_LID,16,16)
band(s,0,1,16,2); band(s,0,H_LID+1,16,H_LID+2)
for x in (1,14):
    for y in range(16): s.putpixel((x,y),I2)
    s.putpixel((x,0),I1); s.putpixel((x,15),I3)
atlas.paste(s,(16,0))
# --- topo da tampa: tábuas no sentido da largura + cintas
t=tile(2); planks(t,0,0,16,16,True,3)
frame(t,0,0,16,16)
for x in (2,3,12,13):
    for y in range(16): t.putpixel((x,y),I2)
for y in range(16): t.putpixel((2,y),I1); t.putpixel((13,y),I3)
atlas.paste(t,(32,0))
# --- fundo
b=tile(3); planks(b,0,0,16,16,True,4); frame(b,0,0,16,16)
for y in range(16):
    for x in range(16): b.putpixel((x,y),tuple(int(v*0.8) for v in b.getpixel((x,y))[:3])+(255,))
atlas.paste(b,(48,0))

D = 'assets-src/orvalis-voxel/bau/'
atlas.save(D + 'orvalis_bau_16px_v03.png')
atlas.crop((0, 0, 16, 16)).save('assets-src/titan/arte16/orvalis_bau_carvalho.png')
atlas.save('src/assets/orvalis-bau.webp', 'WEBP', lossless=True, method=6)
print('src/assets/orvalis-bau.webp', atlas.size)
