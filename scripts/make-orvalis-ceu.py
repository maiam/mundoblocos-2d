#!/usr/bin/env python3
"""Arte do céu do Orvalis (ADR 0220): sol, 8 fases da lua e máscara de nuvens, tudo em 16 px / pixelado (sem suavizar).

Saídas (sem perdas, nunca edite à mão; mude este script e rode de novo):
  src/assets/orvalis-astros.webp   144 × 16: sol 16 × 16 em (0,0) + 8 luas de 16 × 16 em (16 + 16·fase, 0)
                                   (fase = `moonPhaseOf`: 0 cheia … 4 nova … 7 crescente gibosa; luz à direita = crescente, à esquerda = minguante)
  src/assets/orvalis-nuvens.webp   64 × 64 (repete): R = brilho (base mais escura embaixo), A = 255 onde há nuvem; 1 px = 1 célula de nuvem
O layout é lido por `src/render/titanClouds.ts` e `titanRenderer.ts`: mexeu aqui, mexa lá.
"""
import math
import random

from PIL import Image

SUN = [(255, 250, 214), (255, 232, 150), (255, 206, 92), (240, 160, 52)]  # núcleo, luz, base, borda
MOON_LIT = [(246, 248, 255), (222, 228, 244), (190, 198, 224)]  # claro, base, cratera
MOON_DARK = (44, 52, 84)


def sol() -> Image.Image:
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5
            m = max(abs(dx), abs(dy))  # disco quadrado (combina com os voxels) com cantos cortados
            if m > 6.5 or (abs(dx) > 5 and abs(dy) > 5):
                continue
            r = 0 if m < 3 else 1 if m < 5 else 2 if m < 6 else 3
            px[x, y] = SUN[r] + (255,)
    return im


def lua(fase: int) -> Image.Image:
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    c = math.cos(2 * math.pi * fase / 8)
    lado = 1 if fase >= 5 else -1  # crescente: luz à direita; minguante: à esquerda
    rnd = random.Random(7)
    crateras = {(rnd.randrange(3, 13), rnd.randrange(3, 13)) for _ in range(7)}
    for y in range(16):
        for x in range(16):
            u, v = (x + 0.5) / 8 - 1, 1 - (y + 0.5) / 8
            if u * u + v * v > 0.86:
                continue
            aceso = fase == 0 or (fase != 4 and lado * u > -c * math.sqrt(max(0.0, 1 - v * v)))
            if aceso:
                tom = MOON_LIT[2] if (x, y) in crateras else MOON_LIT[1] if (u + v * 0.6) < 0.2 else MOON_LIT[0]
                px[x, y] = tom + (255,)
            else:
                px[x, y] = MOON_DARK + (120,)
    return im


def astros() -> Image.Image:
    im = Image.new('RGBA', (16 + 16 * 8, 16), (0, 0, 0, 0))
    im.paste(sol(), (0, 0))
    for f in range(8):
        im.paste(lua(f), (16 + 16 * f, 0))
    return im


def nuvens() -> Image.Image:
    """Manchas de células com borda de 1 px mais clara em cima e mais escura embaixo; periódico (sem emenda)."""
    n = 64
    rnd = random.Random(2026)
    grid = [[0] * n for _ in range(n)]
    for _ in range(8):  # blobs retangulares (nuvens de Minecraft), com ruído nas pontas
        cx, cy = rnd.randrange(n), rnd.randrange(n)
        w, h = rnd.randrange(5, 13), rnd.randrange(3, 7)
        for y in range(-h, h + 1):
            for x in range(-w, w + 1):
                if abs(x) > w - 2 and abs(y) > h - 1 and rnd.random() < 0.6:
                    continue
                grid[(cy + y) % n][(cx + x) % n] = 1
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    px = im.load()
    for y in range(n):
        for x in range(n):
            if not grid[y][x]:
                continue
            topo = not grid[(y - 1) % n][x]
            base = not grid[(y + 1) % n][x]
            b = 255 if topo else 226 if not base else 208  # quase branco no topo, cinza-azulado embaixo
            px[x, y] = (b, b, b, 255)
    return im


if __name__ == '__main__':
    astros().save('src/assets/orvalis-astros.webp', lossless=True)
    nuvens().save('src/assets/orvalis-nuvens.webp', lossless=True)
    print('ok')
