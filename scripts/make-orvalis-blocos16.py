#!/usr/bin/env python3
"""Texturas de bloco originais de 16 x 16 do Orvalis (ADR 0200): terreno, pedra de obra, solo de cultivo, argila, fornalha, carvão, abóbora, melancia, alga seca e corais.

Tudo procedural e repetível (sementes fixas), sem copiar de outro jogo; as faces que se repetem em volta do bloco fecham em ladrilho (ruído com volta). Mesma direção das demais
artes de 16 px do projeto: rampa de tons por material, luz de cima à esquerda, sem contorno (contorno é de item, não de bloco). Não refaz a pedregulho v2 (arte do dono) nem a madeira,
as folhas e o vidro (já originais: make-orvalis-toras/tabuas/folhas/mesa/vidro.py); a minério de carvão usa a pedregulho do dono como fundo.

Saídas: texturas32/degrau-pedra/{topo,frente,perfil}_v2.png e texturas32/mureta-pedra/{topo,face}_v2.png (fontes de 16 px lidas por make-orvalis-degrau.py/-mureta.py e pelos ícones);
        assets-src/orvalis-voxel/krita-pixelart-16px/orvalis_<tile>_v2_16x16.png (a laje de pedra, de lado: _16x8) e as entradas novas em krita-pixelart-16px/tiles.json
(o manifesto Krita tem precedência no atlas e nos ícones; os PNGs antigos ficam no disco, sem uso). Nunca edite os PNGs à mão: mude este script e rode de novo.
Uso: python3 scripts/make-orvalis-blocos16.py [--amostra pasta]   Depois: make-orvalis-voxel-arte.py, make-titan-atlas32.py, make-titan-arte32.py, make-titan-item-masks.py, optimize-assets.py.
"""
import json
import math
import os
import random
import sys

from PIL import Image

W = 16
DEST = 'assets-src/orvalis-voxel/krita-pixelart-16px/'
PEDRA_BRUTA = 'assets-src/orvalis-voxel/assets32/orvalis_pedra_bruta_v2_32x32.png'


# ---------- ferramentas ----------
def field(seed, sx=1, sy=1, w=W, h=W):
    """Ruído de células de `sx × sy` px que fecha em ladrilho."""
    r = random.Random(seed)
    nx, ny = max(1, w // sx), max(1, h // sy)
    g = [[r.random() for _ in range(nx)] for _ in range(ny)]
    return [[g[(y // sy) % ny][(x // sx) % nx] for x in range(w)] for y in range(h)]


def smooth(seed, cell, w=W, h=W):
    """Ruído suave (interpolação bilinear com volta) de grade `cell` px."""
    r = random.Random(seed)
    n = w // cell
    g = [[r.random() for _ in range(n)] for _ in range(n)]
    out = [[0.0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            fx, fy = x / cell, y / cell
            x0, y0 = int(fx) % n, int(fy) % n
            tx, ty = fx - int(fx), fy - int(fy)
            tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
            a = g[y0][x0] * (1 - tx) + g[y0][(x0 + 1) % n] * tx
            b = g[(y0 + 1) % n][x0] * (1 - tx) + g[(y0 + 1) % n][(x0 + 1) % n] * tx
            out[y][x] = a * (1 - ty) + b * ty
    return out


def mix(parts, w=W, h=W):
    out = [[0.0] * w for _ in range(h)]
    tot = sum(k for _, k in parts)
    for f, k in parts:
        for y in range(h):
            for x in range(w):
                out[y][x] += f[y][x] * k / tot
    return out


def quant(f, shares):
    """Índice de rampa por quantil: `shares` = fatia de cada tom (soma 1), do mais escuro ao mais claro."""
    h, w = len(f), len(f[0])
    order = sorted((f[y][x], y, x) for y in range(h) for x in range(w))
    idx = [[0] * w for _ in range(h)]
    n, acc, k = len(order), 0.0, 0
    for i, (_, y, x) in enumerate(order):
        while k < len(shares) - 1 and i >= (acc + shares[k]) * n:
            acc += shares[k]; k += 1
        idx[y][x] = k
    return idx


def painted(idx, ramp, h=W, w=W):
    im = Image.new('RGBA', (w, h))
    px = im.load()
    for y in range(h):
        for x in range(w):
            px[x, y] = ramp[idx[y][x]] + (255,)
    return im


DIRS_H = [(1, 0), (1, 0), (1, 0), (1, -1), (1, 1)]  # pinceladas: horizontais, com diagonais ocasionais (ADR 0233 e 0234)


def brush_idx(seed, shares, h=W, w=W, dirs=None, lens=(2, 3, 3, 4), density=0.10):
    """Índices de rampa em pinceladas: fundo liso no tom mais frequente e riscos curtos dos demais tons (sorteados pela fatia de cada um), com volta nas bordas."""
    r = random.Random(seed)
    dirs = dirs or DIRS_H
    base = max(range(len(shares)), key=lambda k: shares[k])
    idx = [[base] * w for _ in range(h)]
    others = [k for k in range(len(shares)) if k != base]
    weights = [shares[k] for k in others]
    for _ in range(max(3, int(w * h * density))):
        x, y = r.randrange(w), r.randrange(h)
        dx, dy = r.choice(dirs); n = r.choice(lens); t = r.choices(others, weights)[0]
        for i in range(n):
            idx[(y + dy * i) % h][(x + dx * i) % w] = t
    return idx


def brush(seed, ramp, shares, h=W, w=W, dirs=None, lens=(2, 3, 3, 4), density=0.10):
    return painted(brush_idx(seed, shares, h, w, dirs, lens, density), ramp, h, w)


def noisy(seed, ramp, shares, h=W, w=W, sx=(1, 2, 4), wt=(5, 3, 2)):
    """Preenchimento de material: agora em pinceladas (ADR 0234); `sx`/`wt` ficaram só por compatibilidade."""
    return brush(seed, ramp, shares, h, w, density=0.12 if h * w > 64 else 0.08)


def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), tuple(c) + (255,))


def scale(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def ramp_of(base, ks=(0.66, 0.84, 1.0, 1.16, 1.34)):
    return [scale(base, k) for k in ks]


def voronoi(seed, cell=4, w=W, h=W):
    """Mapa de células irregulares que fecha em ladrilho: (id da célula, margem entre as duas mais próximas)."""
    r = random.Random(seed)
    n = w // cell
    pts = [(gx * cell + r.random() * cell, gy * cell + r.random() * cell) for gy in range(n) for gx in range(n)]
    ids = [[0] * w for _ in range(h)]
    gap = [[0.0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            ds = []
            for i, (px, py) in enumerate(pts):
                dx = min(abs(x + 0.5 - px), w - abs(x + 0.5 - px)); dy = min(abs(y + 0.5 - py), h - abs(y + 0.5 - py))
                ds.append((math.hypot(dx, dy), i))
            ds.sort()
            ids[y][x] = ds[0][1]; gap[y][x] = ds[1][0] - ds[0][0]
    return ids, gap


# ---------- paletas ----------
GRAMA = [(52, 92, 38), (68, 114, 46), (86, 138, 54), (110, 164, 68), (142, 192, 90)]
TERRA = [(78, 52, 34), (102, 70, 44), (126, 88, 56), (148, 106, 68), (170, 128, 84)]
AREIA = [(196, 170, 116), (214, 190, 136), (230, 210, 158), (242, 226, 184)]
PEDRA = [(88, 92, 102), (112, 116, 126), (136, 140, 150), (160, 164, 172), (184, 188, 194)]
ARGILA = [(92, 106, 128), (112, 128, 150), (132, 148, 170), (154, 170, 190)]
TIJOLO = [(110, 48, 40), (150, 68, 54), (184, 92, 74), (212, 120, 98)]
MASSA = [(120, 116, 110), (156, 152, 144), (188, 184, 176)]
CARVAO = [(20, 20, 24), (36, 36, 42), (54, 54, 64), (82, 82, 96)]
BRASA = [(150, 40, 18), (214, 84, 24), (250, 140, 40), (255, 205, 96)]
ABOBORA = [(150, 70, 14), (190, 98, 20), (222, 128, 30), (244, 160, 52)]
MELANCIA = [(34, 82, 38), (50, 112, 52), (76, 146, 66), (122, 180, 92)]
ALGA = [(46, 52, 32), (64, 72, 40), (84, 92, 52), (108, 116, 68)]


# ---------- tiles ----------
def pincel(seed, ramp, base, n, lens, dirs, tones, w=W, h=W):
    """Textura pincelada (ADR 0233): fundo liso na cor-base e riscos curtos (2–4 px) numa direção dominante, com volta nas bordas (fecha em ladrilho)."""
    r = random.Random(seed)
    im = Image.new('RGBA', (w, h), tuple(ramp[base]) + (255,))
    for _ in range(n):
        x, y = r.randrange(w), r.randrange(h)
        dx, dy = r.choice(dirs); n_px = r.choice(lens); t = r.choice(tones)
        for i in range(n_px):
            im.putpixel(((x + dx * i) % w, (y + dy * i) % h), tuple(ramp[t]) + (255,))
    return im


def grama_topo():
    return pincel(1, GRAMA, 2, 26, [2, 3, 3, 4], [(1, -1), (1, -1), (1, 0), (0, -1)], [1, 3, 3, 4, 0])


def terra_pincel():
    im = pincel(2, TERRA, 2, 22, [2, 3, 3], [(1, 0), (1, 0), (1, -1)], [1, 1, 3, 0, 3])
    r = random.Random(5)
    for _ in range(3):  # pedrinhas: 2 px claros
        x, y = r.randrange(W - 1), r.randrange(W - 1)
        put(im, x, y, TERRA[4]); put(im, x + 1, y, TERRA[3])
    return im


def terra_pix(seed, ramp=TERRA, rocks=6, w=W, h=W):
    im = noisy(seed, ramp, [0.14, 0.26, 0.28, 0.20, 0.12], h, w)
    r = random.Random(seed)
    for _ in range(rocks):  # pedrinhas: 2 px mais claros com sombra embaixo
        x, y = r.randrange(w - 1), r.randrange(h - 1)
        put(im, x, y, scale(ramp[4], 1.08)); put(im, x + 1, y, ramp[3]); put(im, x, y + 1, ramp[0])
    return im


def grama_lateral():
    im = terra_pincel()
    r = random.Random(11)
    for x in range(W):  # a borda da grama pinga em comprimentos irregulares (2–5 px), tons da rampa de cima para baixo
        n = 3 + r.choice([0, 1, 1, 2])
        for y in range(n):
            tone = 3 if y == 0 else (2 if y < n - 1 else 1)
            put(im, x, y, GRAMA[tone + (1 if (x + y) % 3 == 0 else 0)] if tone < 4 else GRAMA[3])
        put(im, x, n, scale(TERRA[0], 0.9))  # sombra da grama sobre a terra
    return im


def areia():
    im = noisy(131, AREIA, [0.16, 0.34, 0.32, 0.18], sx=(1, 2, 8), wt=(7, 2, 1))
    r = random.Random(13)
    for _ in range(8):
        put(im, r.randrange(W), r.randrange(W), scale(AREIA[0], 0.9))
    for _ in range(4):
        put(im, r.randrange(W), r.randrange(W), (252, 240, 206))
    return im


def pedra_lisa():
    f = mix([(field(141, 2, 2), 3), (field(142, 4, 4), 3), (field(143, 1, 1), 1)])
    im = brush(141, PEDRA, [0.12, 0.38, 0.32, 0.14, 0.04])
    r = random.Random(17)
    for _ in range(2):  # uma rachadura curta, só um traço
        x, y = r.randrange(2, W - 6), r.randrange(2, W - 3)
        for k in range(4):
            put(im, x + k, y + (k // 2), PEDRA[0])
    return im


def riscos(im, rng, ramp, box, n, lens=(2, 3, 3), tom=(-1, 1)):
    """Pinceladas (ADR 0233): `n` riscos horizontais de 2–3 px dentro de `box` (x0, y0, x1, y1 exclusivos) trocam o tom de um pixel da rampa pelo vizinho (±1), sem sair da caixa nem tocar o que não é da rampa."""
    x0, y0, x1, y1 = box
    for _ in range(n):
        x, y = rng.randrange(x0, x1), rng.randrange(y0, y1)
        c = im.getpixel((x % W, y % W))[:3]
        if c not in ramp:
            continue
        t = max(0, min(len(ramp) - 1, ramp.index(c) + rng.choice(tom)))
        for i in range(rng.choice(lens)):
            if x + i < x1 and im.getpixel(((x + i) % W, y % W))[:3] == c:
                put(im, (x + i) % W, y % W, ramp[t])


def brick_wall(face, mortar, bw, bh, seed, tone_shift=0):
    """Fiadas de `bh` px com junta de 1 px; tijolos de `bw` px, defasados meio tijolo a cada fiada."""
    im = Image.new('RGBA', (W, W))
    r = random.Random(seed)
    for row in range(W // bh):
        y0 = row * bh
        off = (bw // 2) if row % 2 else 0
        for bx in range(-1, W // bw + 1):
            x0 = bx * bw + off
            t = r.choice([1, 1, 2, 2, 3, 0])
            for y in range(bh - 1):
                for x in range(bw - 1):
                    c = face[max(0, min(len(face) - 1, t + tone_shift))]
                    if y == 0:
                        c = face[min(len(face) - 1, t + 1 + tone_shift)]  # a luz bate na aresta de cima
                    if x == 0 and y > 0:
                        c = face[min(len(face) - 1, t + 1 + tone_shift)] if (x + y) % 2 == 0 else c
                    put(im, (x0 + x) % W, y0 + y, c)
            riscos(im, r, face, (x0, y0 + 1, x0 + bw - 1, y0 + bh - 1), 3)  # pincelada dentro do tijolo
            for x in range(bw):  # junta de baixo
                put(im, (x0 + x) % W, y0 + bh - 1, mortar[0 if x % 3 else 1])
            for y in range(bh):  # junta da direita
                put(im, (x0 + bw - 1) % W, y0 + y, mortar[0 if y % 3 else 1])
    return im


def tijolo_pedra():
    return brick_wall(PEDRA[1:], [PEDRA[0], scale(PEDRA[0], 0.85)], 8, 4, 151, 0)


def bloco_tijolos():
    return brick_wall(TIJOLO, MASSA[1:], 8, 4, 153, 0)


def laje_topo():
    f = mix([(field(145, 2, 2), 3), (field(146, 4, 4), 3), (field(147, 1, 1), 1)])
    im = brush(145, PEDRA, [0.10, 0.36, 0.32, 0.16, 0.06])
    for i in range(W):  # moldura de 1 px: a laje é uma peça lavrada
        put(im, i, 0, PEDRA[3]); put(im, 0, i, PEDRA[3]); put(im, i, W - 1, PEDRA[1]); put(im, W - 1, i, PEDRA[1])
    return im


def laje_face():
    im = noisy(148, PEDRA, [0.14, 0.40, 0.30, 0.12, 0.04], h=8, w=W, sx=(2, 4), wt=(3, 2))
    for x in range(W):
        put(im, x, 0, PEDRA[4]); put(im, x, 1, PEDRA[3]); put(im, x, 7, PEDRA[0]); put(im, x, 6, PEDRA[1])
    return im


def arada(seco):
    ramp = [(92, 60, 36), (118, 80, 48), (142, 98, 60), (166, 120, 76)] if seco else [(48, 32, 22), (66, 44, 30), (86, 58, 40), (108, 74, 50)]
    fz = mix([(field(161 if seco else 163, 1, 1), 3), (field(162, 4, 2), 2)])
    idx = quant(fz, [0.2, 0.36, 0.30, 0.14])
    im = painted(idx, ramp)
    for y in range(W):  # sulcos de 1 px a cada 4 linhas (sombra) com a crista iluminada logo acima
        for x in range(W):
            if y % 4 == 3:
                put(im, x, y, ramp[0] if (x + y) % 5 else ramp[1])
            elif y % 4 == 2 and (x * 7 + y) % 3 == 0:
                put(im, x, y, ramp[1])
            elif y % 4 == 0 and (x * 5 + y) % 4 != 0:
                put(im, x, y, ramp[3] if idx[y][x] > 1 else ramp[2])
    if not seco:  # molhada: reflexo azulado nos sulcos
        for x in range(1, W, 8):
            for y in (3, 7, 11, 15):
                put(im, (x + y) % W, y, (62, 82, 112))
    return im


def arada_lateral(seco):
    ramp = TERRA if seco else [scale(c, 0.62) for c in TERRA]
    im = terra_pix(165 if seco else 167, ramp, rocks=3)
    for x in range(W):
        put(im, x, 0, scale(ramp[1], 0.9)); put(im, x, 1, ramp[1])
    return im


def caminho_topo():
    ramp = [(122, 92, 58), (148, 114, 72), (170, 136, 88), (192, 158, 108), (212, 180, 128)]
    im = noisy(171, ramp, [0.14, 0.30, 0.30, 0.18, 0.08], sx=(1, 2, 8), wt=(5, 3, 2))
    r = random.Random(19)
    for _ in range(6):
        x, y = r.randrange(W - 1), r.randrange(W - 1)
        put(im, x, y, (214, 202, 180)); put(im, x + 1, y, (176, 164, 144)); put(im, x, y + 1, (96, 76, 52))
    return im


def caminho_lateral():
    im = terra_pix(173, rocks=4)
    ramp = [(122, 92, 58), (148, 114, 72), (170, 136, 88), (192, 158, 108)]
    for x in range(W):
        put(im, x, 0, ramp[3]); put(im, x, 1, ramp[2 if x % 3 else 1]); put(im, x, 2, scale(TERRA[0], 0.9))
    return im


def terra_infertil():
    ramp = [(70, 52, 38), (92, 70, 50), (116, 90, 64), (140, 112, 82)]
    im = noisy(181, ramp, [0.22, 0.30, 0.28, 0.20], sx=(1, 2, 2), wt=(4, 3, 3))
    r = random.Random(23)
    for _ in range(9):  # cascalho cinzento
        x, y = r.randrange(W - 1), r.randrange(W - 1)
        put(im, x, y, (164, 158, 148)); put(im, x + 1, y, (132, 128, 120)); put(im, x, y + 1, (84, 80, 76))
    return im


def bloco_argila():
    f = mix([(field(191, 1, 4), 3), (field(192, 4, 2), 2), (field(193, 1, 1), 1)])
    return brush(191, ARGILA, [0.14, 0.36, 0.34, 0.16], dirs=[(1, 0), (1, 0), (1, -1)], lens=(3, 4, 4, 5))


PEDREGULHO = [(64, 71, 83), (96, 109, 121), (136, 150, 157), (189, 198, 199)]  # os 4 tons da arte do dono (ADR 0200)


def pedregulho():
    """Pedregulho pincelado (ADR 0233): mesma rampa da arte do dono, fundo liso e riscos curtos; os minérios o usam de fundo."""
    return brush(92, PEDREGULHO, [0.08, 0.44, 0.40, 0.08], density=0.16)


def cobble(seed, ramp, mortar):
    ids, gap = voronoi(seed, 4)
    r = random.Random(seed)
    tone = [r.choice([1, 1, 2, 2, 3]) for _ in range(16)]
    im = Image.new('RGBA', (W, W))
    for y in range(W):
        for x in range(W):
            if gap[y][x] < 0.9:
                put(im, x, y, mortar)
            else:
                t = tone[ids[y][x]]
                put(im, x, y, ramp[min(len(ramp) - 1, t + (1 if gap[y][x] > 2.4 else 0))])
    rr = random.Random(seed + 1)
    for _ in range(34):  # pincelada: riscos dentro de uma mesma pedra (mesmo id), nunca na junta
        x, y = rr.randrange(W), rr.randrange(W)
        if gap[y][x] < 0.9: continue
        c = im.getpixel((x, y))[:3]
        if c not in ramp: continue
        t = max(0, min(len(ramp) - 1, ramp.index(c) + rr.choice((-1, 1))))
        for i in range(rr.choice((2, 3))):
            xx = (x + i) % W
            if ids[y][xx] == ids[y][x] and gap[y][xx] >= 0.9 and im.getpixel((xx, y))[:3] == c:
                put(im, xx, y, ramp[t])
    return im


def fornalha_base(seed):
    ramp = [scale(c, 0.9) for c in PEDRA[:4]]
    im = cobble(seed, ramp, scale(PEDRA[0], 0.7))
    for i in range(W):
        put(im, i, 0, PEDRA[3]); put(im, 0, i, PEDRA[3]); put(im, i, W - 1, PEDRA[0]); put(im, W - 1, i, PEDRA[0])
    return im


def fornalha_frente(acesa):
    im = fornalha_base(203)
    for y in range(6, 13):  # a boca da fornalha: um arco escuro
        for x in range(3, 13):
            if y == 6 and x in (3, 12):
                continue
            put(im, x, y, (22, 18, 18))
    for x in range(3, 13):
        put(im, x, 5, (60, 60, 68)); put(im, x, 13, (60, 60, 68))
    if acesa:
        for y in range(8, 13):
            for x in range(4, 12):
                d = abs(x - 7.5) + (12 - y) * 0.7
                if d < 5.4:
                    put(im, x, y, BRASA[3] if d < 1.6 else BRASA[2] if d < 3.0 else BRASA[1] if d < 4.4 else BRASA[0])
    else:
        for x in range(4, 12):  # grelha e cinzas
            put(im, x, 10, (44, 40, 40)) if x % 2 == 0 else None
            put(im, x, 12, (70, 66, 64))
    return im


def minerio_carvao():
    base = pedregulho()
    im = base.copy()
    for cx, cy in ((3, 4), (10, 3), (6, 10), (12, 11)):
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (0, -1)):
            if (dx, dy) == (-1, 0) and cx == 10:
                continue
            put(im, (cx + dx) % W, (cy + dy) % W, CARVAO[1])
        put(im, cx, cy, CARVAO[0]); put(im, (cx + 1) % W, cy, CARVAO[2] if cy % 2 else CARVAO[1])
        put(im, cx, (cy + 1) % W, CARVAO[2])  # brilho de veio
    return im


COBRE_MINERIO = [(120, 62, 40), (176, 96, 58), (214, 134, 84), (110, 190, 150)]  # sombra, miolo, luz, patina
DIAMANTE_MINERIO = [(40, 150, 170), (90, 220, 230), (200, 250, 252)]
OURO_MINERIO = [(170, 120, 20), (232, 186, 40), (255, 236, 120)]  # sombra, miolo, luz
FERRO_MINERIO = [(150, 112, 92), (200, 158, 130), (232, 196, 170)]  # manchas cor de ferrugem/rosado


def minerio_metal(cores, pontos):
    im = pedregulho()
    for cx, cy in pontos:
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (0, -1)):
            put(im, (cx + dx) % W, (cy + dy) % W, cores[1])
        put(im, cx, cy, cores[0]); put(im, (cx + 1) % W, cy, cores[2])
        put(im, cx, (cy + 1) % W, cores[2 if len(cores) < 4 else 3] if cy % 2 else cores[0])
    return im


def minerio_cobre():
    return minerio_metal(COBRE_MINERIO, ((3, 3), (11, 5), (6, 10), (13, 12)))


def minerio_ouro():
    return minerio_metal(OURO_MINERIO, ((4, 3), (11, 4), (5, 10), (12, 11)))


def minerio_diamante():
    return minerio_metal(DIAMANTE_MINERIO, ((3, 4), (10, 3), (6, 11), (12, 10)))


def minerio_ferro():
    return minerio_metal(FERRO_MINERIO, ((4, 4), (10, 2), (5, 11), (12, 10)))


RAMPA_BLOCO = {  # sombra, miolo, luz, brilho
    'ferro': [(120, 126, 138), (186, 192, 202), (222, 227, 234), (248, 250, 252)],
    'ferro_bruto': [(150, 112, 92), (200, 158, 130), (232, 196, 170), (250, 226, 208)],
    'ouro': [(176, 120, 18), (240, 190, 40), (255, 228, 96), (255, 250, 190)],
    'cobre': [(120, 56, 30), (190, 100, 56), (232, 142, 88), (250, 190, 140)],
    'diamante': [(30, 130, 150), (70, 200, 214), (140, 240, 244), (225, 255, 255)],
}


def bloco_metal(m):
    """Chapa de metal: borda biselada (luz em cima e à esquerda), miolo liso com um rebite em cada canto e um brilho diagonal."""
    c = RAMPA_BLOCO[m]
    im = Image.new('RGBA', (W, W))
    for y in range(W):
        for x in range(W):
            t = 1
            if x in (0, W - 1) or y in (0, W - 1):
                t = 2 if (x == 0 or y == 0) and not (x == W - 1 or y == W - 1) else 0
            put(im, x, y, c[t])
    rr = random.Random(sum(c[0]))  # miolo pincelado (ADR 0233): riscos de 2–4 px entre o tom médio e o escuro/claro
    for _ in range(14):
        x, y, ln = rr.randrange(1, 14), rr.randrange(1, 15), rr.choice((2, 3, 4))
        t = rr.choice((0, 2))
        for i in range(ln):
            if x + i < 15 and im.getpixel((x + i, y))[:3] == c[1]: put(im, x + i, y, c[t])
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        put(im, x, y, c[0]); put(im, x - 1 if x > 8 else x + 1, y - 1 if y > 8 else y + 1, c[2])
    for k in range(4, 12):
        put(im, k, 15 - k, c[2] if k % 2 == 0 else c[3])
    return im


def bloco_bruto(m):
    """pedregulho com grandes pepitas do metal (mais cheia que o minério)."""
    c = RAMPA_BLOCO[m]
    im = pedregulho()
    for cx, cy in ((3, 3), (9, 2), (13, 7), (5, 9), (11, 12), (2, 13)):
        for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1), (-1, 0), (0, -1), (2, 1), (1, 2)):
            put(im, (cx + dx) % W, (cy + dy) % W, c[1])
        put(im, cx, cy, c[2]); put(im, (cx + 1) % W, cy, c[3]); put(im, (cx + 2) % W, (cy + 1) % W, c[0]); put(im, (cx + 1) % W, (cy + 2) % W, c[0])
    return im


def bloco_carvao():
    f = mix([(field(211, 2, 2), 3), (field(212, 1, 1), 2), (field(213, 4, 4), 2)])
    im = brush(211, CARVAO, [0.22, 0.44, 0.26, 0.08])
    r = random.Random(29)
    for _ in range(5):
        put(im, r.randrange(W), r.randrange(W), (112, 114, 132))
    return im


def stroke_field(seed, dirs, lens=(3, 4, 5), n=22, w=W, h=W):
    """Campo de pinceladas (ADR 0233): 0,5 em geral e, nos riscos, 0,0 (tom mais escuro) ou 1,0 (mais claro); no lugar do `field` por pixel."""
    r = random.Random(seed)
    f = [[0.5] * w for _ in range(h)]
    for _ in range(n):
        x, y = r.randrange(w), r.randrange(h)
        dx, dy = r.choice(dirs); v = r.choice((0.0, 1.0, 1.0)); ln = r.choice(lens)
        for i in range(ln):
            f[(y + dy * i) % h][(x + dx * i) % w] = v
    return f


def abobora_lateral():
    im = Image.new('RGBA', (W, W))
    fz = stroke_field(221, [(0, 1)], (3, 4, 6))
    for y in range(W):
        for x in range(W):
            col = x % 4  # quatro gomos: sulco, sombra, miolo, luz
            t = {3: 0, 0: 1, 1: 3, 2: 2}[col]
            t = max(0, min(3, t + (1 if fz[y][x] > 0.86 else 0) - (1 if fz[y][x] < 0.1 else 0)))
            put(im, x, y, ABOBORA[t])
    return im


def abobora_topo():
    im = abobora_lateral()
    for y in range(6, 10):  # o cabinho
        for x in range(6, 10):
            put(im, x, y, (92, 108, 44) if (x + y) % 2 else (70, 86, 34))
    put(im, 6, 6, (124, 140, 64)); put(im, 9, 9, (50, 62, 26))
    for i in range(W):
        put(im, i, 0, ABOBORA[3]); put(im, 0, i, ABOBORA[3]); put(im, i, W - 1, ABOBORA[0]); put(im, W - 1, i, ABOBORA[0])
    return im


def melancia_lateral():
    im = Image.new('RGBA', (W, W))
    fz = stroke_field(231, [(0, 1), (0, 1), (1, 1)], (3, 4, 5))
    for y in range(W):
        for x in range(W):
            wob = int(round(math.sin(y * 0.6) * 0.8))
            band = ((x + wob) % 6)  # listras escuras e claras, levemente onduladas
            t = {0: 0, 1: 1, 2: 2, 3: 3, 4: 2, 5: 1}[band]
            t = max(0, min(3, t + (1 if fz[y][x] > 0.88 else 0) - (1 if fz[y][x] < 0.1 else 0)))
            put(im, x, y, MELANCIA[t])
    return im


def melancia_topo():
    im = melancia_lateral()
    for y in range(7, 9):
        for x in range(7, 9):
            put(im, x, y, (110, 120, 52))
    put(im, 7, 7, (146, 150, 76))
    for i in range(W):
        put(im, i, 0, MELANCIA[3]); put(im, 0, i, MELANCIA[3]); put(im, i, W - 1, MELANCIA[0]); put(im, W - 1, i, MELANCIA[0])
    return im


def alga_seca():
    f = mix([(field(241, 8, 1), 4), (field(242, 2, 1), 3), (field(243, 1, 1), 2)])
    im = brush(241, ALGA, [0.2, 0.36, 0.28, 0.16], dirs=[(1, 0), (1, 0), (1, 1)], lens=(3, 4, 5))
    for y in (3, 11):  # duas cintas de fibra trançada
        for x in range(W):
            put(im, x, y, scale(ALGA[0], 0.85) if x % 2 else ALGA[1])
            put(im, x, y + 1, ALGA[2] if x % 2 else ALGA[3])
    return im


CORAL_VIVO = {'tubo': (52, 96, 212), 'cerebro': (214, 98, 156), 'bolha': (164, 66, 178), 'fogo': (206, 48, 54), 'chifre': (232, 202, 66)}
CORAL_MORTO = (118, 114, 108)


def coral(tipo, vivo):
    base = CORAL_VIVO[tipo] if vivo else CORAL_MORTO
    ramp = ramp_of(base, (0.52, 0.74, 1.0, 1.22, 1.45) if vivo else (0.56, 0.78, 1.0, 1.2, 1.38))
    im = Image.new('RGBA', (W, W))
    if tipo == 'tubo':  # bocas de tubo em grade, cada uma com um miolo fundo e luz no aro
        for y in range(W):
            for x in range(W):
                cx, cy = x % 4, y % 4
                if (cx, cy) in ((1, 1), (2, 1), (1, 2), (2, 2)):
                    t = 0 if (cx, cy) != (1, 1) else 1
                else:
                    t = 4 if (cx, cy) in ((0, 0), (1, 0), (0, 1)) else 2 if (cx, cy) != (3, 3) else 1
                put(im, x, y, ramp[t])
    elif tipo == 'cerebro':  # sulcos sinuosos: curvas de nível de um ruído suave
        f = mix([(smooth(251, 8), 4), (smooth(252, 4), 2)])
        for y in range(W):
            for x in range(W):
                b = (f[y][x] * 5.0) % 1.0
                put(im, x, y, ramp[0 if b < 0.2 else 1 if b < 0.34 else 3 if b < 0.62 else 4 if b < 0.74 else 2])
    elif tipo == 'bolha':  # bolhas de 4–5 px, luz no alto à esquerda e aro escuro
        r = random.Random(253)
        im.paste(brush(257, ramp[:3], [0.12, 0.70, 0.18], density=0.14))  # fundo pincelado (ADR 0233)
        for cx, cy, rad in ((3, 3, 3), (11, 2, 2.5), (8, 8, 3.2), (2, 11, 2.4), (13, 12, 3), (6, 14, 2)):
            for y in range(-5, 6):
                for x in range(-5, 6):
                    d = math.hypot(x, y)
                    if d <= rad:
                        t = 0 if d > rad - 0.9 else (4 if (x, y) in ((-1, -1), (-1, 0)) else 3 if x + y < 0 else 2)
                        put(im, (cx + x) % W, (cy + y) % W, ramp[t])
    elif tipo == 'fogo':  # línguas verticais onduladas, mais claras nas pontas
        fz = stroke_field(254, [(0, 1)], (2, 3, 4), 26)
        for y in range(W):
            for x in range(W):
                s = (x + int(round(math.sin(y * 0.55 + (x // 5)) * 1.2))) % 5
                t = {0: 0, 1: 2, 2: 3, 3: 2, 4: 1}[s]
                t = max(0, min(4, t + (1 if (y % 8) < 2 else 0) + (1 if fz[y][x] > 0.9 else 0) - (1 if fz[y][x] < 0.08 else 0)))
                put(im, x, y, ramp[t])
    else:  # chifre: anéis horizontais com nós
        fz = stroke_field(255, [(1, 0)], (2, 3, 4), 24)
        for y in range(W):
            for x in range(W):
                s = y % 4
                t = {0: 4, 1: 3, 2: 2, 3: 0}[s]
                t = max(0, min(4, t + (1 if fz[y][x] > 0.8 else 0) - (1 if fz[y][x] < 0.15 else 0)))
                put(im, x, y, ramp[t])
    return im


def todos():
    d = {
        'grama-topo': grama_topo(), 'grama-lateral': grama_lateral(), 'terra': terra_pincel(), 'areia': areia(),
        'pedra-lateral': pedregulho(), 'pedra-topo': pedregulho(), 'pedra-lisa': pedra_lisa(), 'tijolo-pedra': tijolo_pedra(), 'laje-topo': laje_topo(), 'laje-face': laje_face(),
        'terra-arada-seca-topo': arada(True), 'terra-arada-seca-lateral': arada_lateral(True),
        'terra-arada-umida-topo': arada(False), 'terra-arada-umida-lateral': arada_lateral(False),
        'caminho-topo': caminho_topo(), 'caminho-lateral': caminho_lateral(), 'terra-infertil': terra_infertil(),
        'bloco-argila': bloco_argila(), 'bloco-tijolos': bloco_tijolos(),
        'fornalha-topo': fornalha_base(201), 'fornalha-lateral': fornalha_base(202),
        'fornalha-frente-apagada': fornalha_frente(False), 'fornalha-frente-acesa': fornalha_frente(True),
        'minerio-carvao': minerio_carvao(), 'minerio-cobre': minerio_cobre(), 'minerio-ferro': minerio_ferro(), 'minerio-ouro': minerio_ouro(), 'minerio-diamante': minerio_diamante(), 'bloco-ferro': bloco_metal('ferro'), 'bloco-ouro': bloco_metal('ouro'), 'bloco-cobre': bloco_metal('cobre'), 'bloco-diamante': bloco_metal('diamante'), 'bloco-ferro-bruto': bloco_bruto('ferro_bruto'), 'bloco-ouro-bruto': bloco_bruto('ouro'), 'bloco-cobre-bruto': bloco_bruto('cobre'), 'bloco-carvao': bloco_carvao(),
        'abobora-topo': abobora_topo(), 'abobora-lateral': abobora_lateral(), 'melancia-topo': melancia_topo(), 'melancia-lateral': melancia_lateral(),
        'alga-seca': alga_seca(),
    }
    for t in CORAL_VIVO:
        d[f'coral-bloco-{t}-vivo'] = coral(t, True)
        d[f'coral-bloco-{t}-morto'] = coral(t, False)
    return d


DEGRAU = 'assets-src/orvalis-voxel/texturas32/degrau-pedra/'
MURETA = 'assets-src/orvalis-voxel/texturas32/mureta-pedra/'


def sobre(base, caixa, borda_cima=True):
    """Uma imagem 16 × 16 transparente com a pedra de `base` só dentro de `caixa` (x0, y0, x1, y1 inclusivos): aresta de cima clara e a de baixo escura."""
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    x0, y0, x1, y1 = caixa
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            c = base.getpixel((x, y))
            if borda_cima and y == y0:
                c = PEDRA[4] + (255,)
            elif y == y1:
                c = PEDRA[0] + (255,)
            im.putpixel((x, y), c)
    return im


def pedra_obra():
    """Fontes de 16 px do Degrau e da Mureta de Pedra (ADR 0200): o degrau lê topo | frente (metade de baixo) | perfil em L; a mureta lê topo (linhas 4–11) e face (linhas 4–15)."""
    lisa = pedra_lisa()
    pedras = cobble(301, [PEDRA[1], PEDRA[2], PEDRA[3], PEDRA[3]], scale(PEDRA[0], 0.8))
    degrau = {'topo': lisa, 'frente': sobre(lisa, (0, 8, 15, 15)), 'perfil': Image.new('RGBA', (W, W), (0, 0, 0, 0))}
    perfil = degrau['perfil']
    perfil.alpha_composite(sobre(lisa, (0, 8, 15, 15), False)); perfil.alpha_composite(sobre(lisa, (8, 0, 15, 7)))
    mureta = {'topo': sobre(pedras, (0, 4, 15, 11)), 'face': sobre(pedras, (0, 4, 15, 15))}
    out = {}
    for n, im in degrau.items():
        out[DEGRAU + n + '_v2.png'] = im
    for n, im in mureta.items():
        out[MURETA + n + '_v2.png'] = im
    return out


def filename(tile, im):
    return f"orvalis_{tile.replace('-', '_')}_v2_{im.width}x{im.height}.png"


def main():
    args = sys.argv[1:]
    tiles = todos()
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z, cols = 6, 10
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new('RGBA', (cols * (W * z + 8) + 8, rows * (W * z + 8) + 8), (34, 34, 38, 255))
        for i, im in enumerate(tiles.values()):
            sheet.alpha_composite(im.resize((im.width * z, im.height * z), Image.NEAREST), (8 + (i % cols) * (W * z + 8), 8 + (i // cols) * (W * z + 8)))
        po = pedra_obra()
        sh2 = Image.new('RGBA', (len(po) * (W * z + 8) + 8, W * z + 16), (34, 34, 38, 255))
        for i, im in enumerate(po.values()):
            sh2.alpha_composite(im.resize((W * z, W * z), Image.NEAREST), (8 + i * (W * z + 8), 8))
        sh2.save(os.path.join(args[1], 'pedra-obra-amostra.png'))
        sheet.save(os.path.join(args[1], 'blocos16-amostra.png'))
        return
    for caminho, im in pedra_obra().items():
        im.save(caminho)
    manifest = json.load(open(DEST + 'tiles.json'))
    for tile, im in tiles.items():
        name = filename(tile, im)
        im.save(DEST + name)
        manifest[tile] = name
    with open(DEST + 'tiles.json', 'w') as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print(len(tiles), 'tiles gravados em', DEST)


if __name__ == '__main__':
    main()
