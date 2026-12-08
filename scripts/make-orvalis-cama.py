"""Camas do Orvalis v2 (ADR 0185): atlas do modelo, ícones de item e prévia, desenhados em código (nenhuma arte externa).

Saídas : src/assets/orvalis-camas.webp  64 × 144, WebP sem perdas: coluna = cor do colchão (0 palha, 1 branca; 32 px cada), linha = madeira do estrado (0 carvalho, 1 cerejeira, 2 bétula; 48 px cada).
         Cada célula de 32 × 48: topo (0,0,16,32: travesseiro na cabeceira, em cima), lado (0,32,32,8), cabeceira (0,40,16,8), pé (16,40,16,8).
         assets-src/orvalis-voxel/assets32/orvalis_cama_{palha,branca}_icone_32x32.png  (ícone isométrico, estrado de carvalho; lidos por `arte32/itens.json`, itens 179 e 180) e os de cerejeira e bétula
Desenho: o topo é todo colchão (a madeira só aparece nas laterais, na paleta das tábuas v2: ADR 0179); palha = lençol liso (estilo A), branca = colcha acolchoada de lã (estilo B).
         Cerejeira e bétula (ADR 0187) têm bloco e item próprios: ícones `orvalis_cama_{cor}_{madeira}_icone_32x32.png` (itens 182–185).
Determinístico. Nunca edite os PNGs/WebP à mão: mude este script e regenere.  Uso: python3 scripts/make-orvalis-cama.py [--previa DIR]   (precisa do Pillow)
"""
import sys
from collections import Counter

from PIL import Image

A32 = 'assets-src/orvalis-voxel/assets32/'
WOODS = {  # escuro → claro, como as tábuas v2
    'carvalho': [(123, 84, 54), (166, 113, 67), (188, 136, 80), (211, 163, 104)],
    'cerejeira': [(140, 83, 77), (187, 118, 100), (206, 138, 116), (225, 167, 142)],
    'betula': [(162, 139, 103), (200, 177, 136), (215, 195, 157), (236, 216, 179)],
}
WOOD_ORDER = ['carvalho', 'cerejeira', 'betula']
COLORS = {  # (cor, estilo): d escuro, m médio, l claro, h brilho
    'palha': ('A', dict(d=(142, 100, 42), m=(205, 160, 70), l=(234, 196, 102), h=(250, 228, 150))),
    'branca': ('B', dict(d=(146, 148, 162), m=(206, 206, 214), l=(236, 236, 242), h=(252, 252, 254))),
}
COLOR_ORDER = ['palha', 'branca']
BED_HEIGHT = 0.4527  # a mesma colisão da Cama de Junco (`BED_HEIGHT` em titan/voxel.ts)


def grid(w, h):
    return [[None] * w for _ in range(h)]


def to_img(g):
    im = Image.new('RGBA', (len(g[0]), len(g)), (0, 0, 0, 0))
    for y, row in enumerate(g):
        for x, c in enumerate(row):
            if c:
                im.putpixel((x, y), c + (255,))
    return im


def topo(style, P):
    g = grid(16, 32)
    for y in range(32):
        for x in range(16):
            g[y][x] = P['d'] if (x in (0, 15) or y in (0, 31)) else P['m']
    for y in range(2, 10):  # travesseiro
        for x in range(2, 14):
            if x in (2, 13) and y in (2, 9):
                continue
            c = P['l']
            if y == 2: c = P['h']
            elif y == 9: c = P['d']
            elif x in (2, 13): c = P['m']
            g[y][x] = c
    if style == 'B':
        for x in range(4, 12): g[5][x] = P['m']  # pesponto do travesseiro
    for y in range(11, 31):  # manta
        for x in range(1, 15):
            c = P['m']
            if y in (11, 12): c = P['l']
            if y == 11: c = P['h']
            if y == 13: c = P['d']
            if y > 13:
                if style == 'A':
                    if y % 4 == 0: c = P['l']
                else:
                    if (x + y) % 6 == 0 or (x - y) % 6 == 0: c = P['d']
                    elif (x + y) % 6 == 3 and (x - y) % 6 == 3: c = P['h']
            g[y][x] = c
    return g


def side(style, P, W, w):
    g = grid(w, 8)
    for x in range(w):
        for y in range(8):
            if y <= 3:
                c = P['m']
                if y == 0: c = P['l']
                if y == 3: c = P['d']
                if style == 'B' and y == 2 and x % 2 == 0: c = P['d']
                g[y][x] = c
            else:
                g[y][x] = [W[3], W[2], W[1], W[0]][y - 4]
        if x % 8 == 5:
            g[5][x] = W[0]; g[6][x] = W[0]
    return g


def head(style, W):
    g = grid(16, 8)
    for x in range(16):
        for y in range(8):
            g[y][x] = [W[3], W[2], W[2], W[1], W[1], W[1], W[1], W[0]][y]
            if x in (0, 15): g[y][x] = W[0]
        if x % 5 == 2 and style == 'B':
            for y in range(2, 7): g[y][x] = W[0]
    for x in range(2, 14):
        g[3][x] = W[0] if style == 'A' else W[3]
    return g


def cell(color, wood):
    style, P = COLORS[color]
    W = WOODS[wood]
    return dict(topo=to_img(topo(style, P)), lado=to_img(side(style, P, W, 32)), pe=to_img(side(style, P, W, 16)), cab=to_img(head(style, W)))


def build_atlas():
    atlas = Image.new('RGBA', (64, 48 * len(WOOD_ORDER)), (0, 0, 0, 0))
    for r, wood in enumerate(WOOD_ORDER):
        for c, color in enumerate(COLOR_ORDER):
            t = cell(color, wood)
            ox, oy = c * 32, r * 48
            atlas.paste(t['topo'], (ox, oy)); atlas.paste(t['lado'], (ox, oy + 32))
            atlas.paste(t['cab'], (ox, oy + 40)); atlas.paste(t['pe'], (ox + 16, oy + 40))
    return atlas


def affine(tex, O, A, B, size, scale):
    w, h = tex.size
    det = A[0] * B[1] - A[1] * B[0]
    a0, a1, a2 = B[1] / det, -B[0] / det, -(B[1] * O[0] - B[0] * O[1]) / det
    b0, b1, b2 = -A[1] / det, A[0] / det, (A[1] * O[0] - A[0] * O[1]) / det
    big = tex.resize((w * scale, h * scale), Image.NEAREST)
    return big.transform(size, Image.AFFINE, (a0 * w * scale, a1 * w * scale, a2 * w * scale, b0 * h * scale, b1 * h * scale, b2 * h * scale), Image.NEAREST)


def iso(t, size, k, cx, cy, scale=8):
    """Cama em vista isométrica 2:1 (câmera em +X, +Z, +Y): lado +X, cabeceira (+Z) e topo."""
    pr = lambda x, y, z: (cx + (x - z) * k, cy + (x + z) * k / 2 - y * k * 0.98)
    can = Image.new('RGBA', size, (0, 0, 0, 0))
    x0, x1, z1, y1 = -0.5, 0.5, 1.5, BED_HEIGHT

    def face(tex, o3, a3, b3):
        O = pr(*o3)
        pa, pb = pr(*[o3[i] + a3[i] for i in range(3)]), pr(*[o3[i] + b3[i] for i in range(3)])
        can.alpha_composite(affine(tex, O, (pa[0] - O[0], pa[1] - O[1]), (pb[0] - O[0], pb[1] - O[1]), size, scale))

    face(t['lado'], (x1, y1, z1), (0, 0, -2), (0, -y1, 0))
    face(t['cab'], (x0, y1, z1), (1, 0, 0), (0, -y1, 0))
    face(t['topo'], (x0, y1, z1), (1, 0, 0), (0, 0, -2))
    return can


def icon(t):
    """Ícone de 32 × 32: renderiza a 4× e reduz pela cor mais frequente de cada bloco 4 × 4 (como `make-orvalis-voxel-arte.py`)."""
    big = iso(t, (128, 128), 40, 64, 40, 4)
    out = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for y in range(32):
        for x in range(32):
            px = [big.getpixel((4 * x + i, 4 * y + j)) for i in range(4) for j in range(4)]
            solid = [p for p in px if p[3] > 128]
            if len(solid) >= 8:
                out.putpixel((x, y), Counter(solid).most_common(1)[0][0][:3] + (255,))
    return out


def previa(dirp):
    W = Image.new('RGBA', (2 * 330, 3 * 215), (96, 140, 190, 255))
    for r, wood in enumerate(WOOD_ORDER):
        for c, color in enumerate(COLOR_ORDER):
            W.alpha_composite(iso(cell(color, wood), (330, 215), 80, 165, 60, 6), (c * 330, r * 215))
    W.save(f'{dirp}/camas_previa.png')


if __name__ == '__main__':
    build_atlas().save('src/assets/orvalis-camas.webp', 'WEBP', lossless=True, method=6)
    for color in COLOR_ORDER:
        for wood in WOOD_ORDER:  # carvalho = itens 179–180; cerejeira e bétula = itens 182–185 (ADR 0187)
            icon(cell(color, wood)).save(f'{A32}orvalis_cama_{color}{"" if wood == "carvalho" else "_" + wood}_icone_32x32.png')
    if '--previa' in sys.argv:
        previa(sys.argv[sys.argv.index('--previa') + 1])
    print('ok')
