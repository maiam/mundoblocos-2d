#!/usr/bin/env python3
"""Atlas do fogo do Orvalis (ADR 0199): textura original das tochas e da fogueira em 3D, 128 × 32 px.

Mesma direção de arte dos ícones de 16 px (rampa de tons por material, luz de cima à esquerda, nada copiado de outro jogo).
Layout (px; **o mesmo de `src/render/fogoModel.ts` — mexeu aqui, mexa lá**):
  linha 0 (y 0–15)  estático:  tocha lado 2 × 10 em (0,0) · topo 2 × 2 em (3,0) · base 2 × 2 em (6,0) · tronco lado 16 × 3 em (16,0)
                               · tronco ponta 3 × 3 em (16,4) · cinzas topo 12 × 12 em (32,0) · cinzas borda 12 × 1 em (32,13)
  x 64–127          chama: 4 quadros de 16 px lado a lado (o shader desloca a UV de 16 px por quadro);
                    linha 0 = chama da tocha (recorte 6 × 8 em (5,3)), linha 1 = chama da fogueira (recorte 12 × 14 em (2,17))
Saída: src/assets/orvalis-fogo.webp (sem perdas); prévia ampliada: --amostra pasta.
Nunca edite o WebP à mão: mude este script e rode de novo. Depois: python3 scripts/optimize-assets.py não é necessário (sem perdas).
"""
import math
import os
import random
import sys

from PIL import Image

W, H = 128, 32
OUT = 'src/assets/orvalis-fogo.webp'

# rampas (sombra, base, luz, brilho)
MADEIRA = [(70, 44, 24), (104, 68, 36), (140, 94, 52), (176, 128, 76)]
CARVAO = [(26, 20, 18), (44, 34, 30), (66, 52, 44), (92, 72, 60)]
CINZA = [(54, 52, 54), (82, 80, 82), (112, 110, 112), (144, 142, 142)]
BRASA = [(150, 40, 18), (214, 84, 24), (250, 140, 40), (255, 205, 96)]
CHAMA = [(176, 44, 18), (232, 100, 28), (255, 162, 44), (255, 226, 120), (255, 248, 200)]  # vermelho, laranja, amarelo, creme, núcleo


def put(px, x, y, c):
    if 0 <= x < W and 0 <= y < H:
        px[x, y] = c + (255,)


def tocha_lado(px):
    """2 × 10: cabo de madeira (luz à esquerda), a ponta de cima chamuscada com brasa."""
    r = random.Random(11)
    for y in range(10):
        for x in range(2):
            if y == 0:
                c = BRASA[2] if x == 0 else BRASA[1]
            elif y == 1:
                c = BRASA[1] if x == 0 else BRASA[0]
            elif y <= 3:
                c = CARVAO[2] if x == 0 else CARVAO[1]
            else:
                tone = 2 if x == 0 else 1
                if r.random() < 0.25:
                    tone -= 1
                if y == 9:
                    tone = 0
                c = MADEIRA[max(0, tone)]
            put(px, x, y, c)


def tocha_topo(px):
    for y in range(2):
        for x in range(2):
            put(px, 3 + x, y, BRASA[3] if (x, y) == (0, 0) else BRASA[2] if (x + y) == 1 else BRASA[1])


def tocha_base(px):
    for y in range(2):
        for x in range(2):
            put(px, 6 + x, y, MADEIRA[0])


def tronco_lado(px):
    """16 × 3 de casca: três fios com juntas, mais claro em cima."""
    r = random.Random(23)
    for y in range(3):
        base = (2, 1, 0)[y]
        for x in range(16):
            tone = base
            if r.random() < 0.18:
                tone = max(0, tone - 1)
            if x % 5 == 3 and y == 1:
                tone = 0
            put(px, 16 + x, y, MADEIRA[tone])
    # chamuscado nas pontas (calor do fogo)
    for y in range(3):
        put(px, 16, y, CARVAO[2 - y // 2]); put(px, 31, y, CARVAO[1])
        if y != 0:
            put(px, 17, y, MADEIRA[0])


def tronco_ponta(px):
    anel = [[0, 1, 0], [1, 3, 1], [0, 1, 0]]
    for y in range(3):
        for x in range(3):
            t = anel[y][x]
            put(px, 16 + x, 4 + y, MADEIRA[t] if t != 3 else (200, 156, 96))


def cinzas(px):
    """12 × 12 de leito de brasa: cinza com pontos de brasa acesa; borda 12 × 1 mais escura."""
    r = random.Random(37)
    for y in range(12):
        for x in range(12):
            v = r.random()
            if v < 0.14:
                c = BRASA[1 + (r.random() < 0.4)]
            elif v < 0.30:
                c = CARVAO[2]
            else:
                c = CINZA[(1 if r.random() < 0.6 else 0) + (1 if (x + y) % 4 == 0 else 0)]
            put(px, 32 + x, y, c)
    for x in range(12):
        put(px, 32 + x, 13, CARVAO[1 + (x % 3 == 0)])


def chama(px, ox, oy, w, h, wx, wy, frame, seed):
    """Uma chama de `w × h` px com a base em (wx + ox.., wy + h − 1): perfil largo embaixo e fino em cima, balanço por quadro, núcleo claro."""
    r = random.Random(seed * 100 + frame)
    cx = (w - 1) / 2
    top = h - (1 if frame % 2 else 0) - (1 if frame == 3 else 0)  # a ponta oscila de altura
    for row in range(top):  # row 0 = base
        t = row / max(1, top - 1)
        half = (w / 2) * (1 - t ** 1.7) * (0.92 + 0.08 * math.sin(frame * 1.7 + row))
        sway = math.sin(frame * math.pi / 2 + row * 0.55) * 1.1 * t
        if row > top * 0.55 and frame % 2:
            sway += 0.6
        for x in range(w):
            d = abs((x - cx) - sway)
            if d > half + (0.35 if row < 2 else 0.0):
                continue
            k = d / max(0.6, half)  # 0 no eixo, 1 na borda
            if k < 0.25 and t < 0.55:
                c = CHAMA[4]
            elif k < 0.5 and t < 0.75:
                c = CHAMA[3]
            elif k < 0.78:
                c = CHAMA[2]
            else:
                c = CHAMA[1] if t < 0.7 else CHAMA[0]
            if t < 0.15 and k > 0.85:
                c = CHAMA[0]
            if k > 0.7 and t > 0.5 and r.random() < 0.12:
                continue  # furinho na ponta: a chama não é uma lâmina lisa
            put(px, ox + wx + x, oy + wy + (h - 1 - row), c)


def montar():
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    tocha_lado(px); tocha_topo(px); tocha_base(px)
    tronco_lado(px); tronco_ponta(px); cinzas(px)
    for f in range(4):
        chama(px, 64 + 16 * f, 0, 6, 8, 5, 3, f, 1)   # tocha: recorte 6 × 8 em (5,3) do quadro
        chama(px, 64 + 16 * f, 16, 12, 14, 2, 1, f, 2)  # fogueira: recorte 12 × 14 em (2,1) da linha de baixo
    return img


def main():
    args = sys.argv[1:]
    img = montar()
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        big = Image.new('RGBA', (W * 6, H * 6), (60, 90, 120, 255))
        big.alpha_composite(img.resize((W * 6, H * 6), Image.NEAREST))
        big.save(os.path.join(args[1], 'fogo-amostra.png'))
        return
    img.save(OUT, lossless=True)
    print('gravado', OUT, img.size)


if __name__ == '__main__':
    main()
