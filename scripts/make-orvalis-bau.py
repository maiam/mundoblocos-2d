"""Baú de Carvalho do Orvalis, versão de duas caixas (ADR 0173): desenha a arte de 16 px e grava o atlas do modelo.

Desenho : corpo = 70 % da altura (11 linhas de 16) e tampa = 30 % (5 linhas), frente e lado de 16 × 16 com a divisão no mesmo lugar; cintas e fecho em carvalho escuro (sem metal).
Saídas  : assets-src/orvalis-voxel/bau/orvalis_bau_16px_v03.png (80 × 16, só o carvalho; o atlas do jogo tem 80 × 48 com cerejeira e bétula, ADR 0187: tile 0 frente, 1 lado, 2 topo da tampa, 3 fundo, 4 interior; v = 0 no alto)
          assets-src/orvalis-voxel/assets32/orvalis_bau_carvalho_icone_32x32_v03.png (o baú isométrico 2:1 de 32 × 32: o ícone do item 181, `arte32/itens.json`)
          assets-src/orvalis-voxel/assets32/orvalis_bau_{cerejeira,betula}_icone_32x32.png (itens 186 e 187)
          src/assets/orvalis-bau.webp (80 × 48: 3 linhas de 16 px, carvalho/cerejeira/bétula; sem perdas)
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
            run=0
            for x in range(x0,x1):
                c=tone
                if (y-y0)%4==3: c=W3                     # junta entre tábuas
                else:
                    if run==0 and r.random()<0.05: run=r.choice((2,3,3,4,5))  # pincelada (ADR 0233/0235): riscos de 2–5 px, não ruído por pixel
                    if run>0: c=W3 if tone==W2 else W2; run-=1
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
# Madeiras (ADR 0187): o desenho do carvalho acima é a referência; cerejeira e bétula trocam cada cor da paleta pela correspondente da madeira (as mesmas das tábuas v2, ADR 0179)
OAK_PAL = [W1, W2, W3, W4, W5, I1, I2, I3]
def _mix(a, b, t): return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3))
def _dark(c, k): return tuple(int(v * k) for v in c)
WOOD_PAL = {  # tons do mais claro (W1) ao mais escuro (W5), depois cintas I1, I2, I3
    'carvalho': OAK_PAL,
    'cerejeira': [(225, 167, 142), (206, 138, 116), (187, 118, 100), (140, 83, 77), _dark((140, 83, 77), 0.62)],
    'betula': [(236, 216, 179), (215, 195, 157), (200, 177, 136), (162, 139, 103), _dark((162, 139, 103), 0.62)],
}
for _w in ('cerejeira', 'betula'):
    _p = WOOD_PAL[_w]; WOOD_PAL[_w] = _p + [_mix(_p[2], _p[3], 0.5), _mix(_p[3], _p[4], 0.35), _dark(_p[4], 0.8)]
WOODS = ['carvalho', 'cerejeira', 'betula']

def build_atlas(wood):
    global W1, W2, W3, W4, W5, I1, I2, I3, G1, G2
    W1, W2, W3, W4, W5, I1, I2, I3 = WOOD_PAL[wood]; G1 = W2; G2 = W3
    H_LID=5; H_BODY=11  # 30% / 70% de 16 px (4,8 / 11,2)
    atlas=Image.new('RGBA',(80,16),(0,0,0,0))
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
    # --- interior (ADR 0175): o piso do corpo e a face de baixo da tampa, vistos com o baú aberto; tábuas escuras
    n=tile(4); planks(n,0,0,16,16,True,5); frame(n,0,0,16,16)
    for y in range(16):
        for x in range(16): n.putpixel((x,y),tuple(int(v*0.55) for v in n.getpixel((x,y))[:3])+(255,))
    atlas.paste(n,(64,0))
    return atlas



# --- ícone do item 181: o baú isométrico 2:1 de 32 × 32 (luz 100/80/72 %, a mesma dos cubos de `make-orvalis-voxel-arte.py`): topo = tampa, esquerda = frente, direita = lado
def _shade(im, k):
    out = im.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b_, a = px[x, y]; px[x, y] = (int(r * k), int(g * k), int(b_ * k), a)
    return out
def _face(tl, origin, u_vec, v_vec, size):
    (ux, uy), (vx, vy) = u_vec, v_vec; det = ux * vy - vx * uy
    a, b_, c, d = vy / det, -vx / det, -uy / det, ux / det; w, h = tl.size; ox, oy = origin
    return tl.transform((size, size), Image.AFFINE, (a * w, b_ * w, -(a * ox + b_ * oy) * w, c * h, d * h, -(c * ox + d * oy) * h), Image.NEAREST)
def cube_icon(top, side, left):
    k = 4; n_ = 32 * k; t = (16 * k, k // 2); r = (30 * k, 7 * k + k // 2); bb = (16 * k, 14 * k + k // 2); l = (2 * k, 7 * k + k // 2); drop = (0, 17 * k)
    big = Image.new('RGBA', (n_, n_), (0, 0, 0, 0)); R = lambda im: im.resize((n_, n_), Image.NEAREST)
    big.alpha_composite(_face(_shade(R(left), 0.80), l, (bb[0] - l[0], bb[1] - l[1]), drop, n_))
    big.alpha_composite(_face(_shade(R(side), 0.72), bb, (r[0] - bb[0], r[1] - bb[1]), drop, n_))
    big.alpha_composite(_face(R(top), t, (r[0] - t[0], r[1] - t[1]), (l[0] - t[0], l[1] - t[1]), n_))
    return big.resize((32, 32), Image.BOX)

D = 'assets-src/orvalis-voxel/bau/'
A32 = 'assets-src/orvalis-voxel/assets32/'
atlases = {w: build_atlas(w) for w in WOODS}
atlases['carvalho'].save(D + 'orvalis_bau_16px_v03.png')  # a referência: só o carvalho (80 × 16)
full = Image.new('RGBA', (80, 48), (0, 0, 0, 0))  # linhas: carvalho, cerejeira, bétula (ADR 0187)
for r, w in enumerate(WOODS):
    full.paste(atlases[w], (0, r * 16))
    icon = cube_icon(atlases[w].crop((32, 0, 48, 16)), atlases[w].crop((16, 0, 32, 16)), atlases[w].crop((0, 0, 16, 16)))
    icon.save(A32 + ('orvalis_bau_carvalho_icone_32x32_v03.png' if w == 'carvalho' else f'orvalis_bau_{w}_icone_32x32.png'))
full.save('src/assets/orvalis-bau.webp', 'WEBP', lossless=True, method=6)
print('src/assets/orvalis-bau.webp', full.size)
