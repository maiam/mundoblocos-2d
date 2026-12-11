#!/usr/bin/env python3
"""Teia de aranha do Orvalis: planta do mundo (16 x 16, fios de 1 px, sem contorno) para os planos cruzados do renderer, (sem item: destruir a teia não solta nada, decisão do dono). Arte pedida pelo dono.

Desenho: oito raios a partir de um nó um pouco fora do centro, dois anéis octogonais de fios e fios soltos nas pontas; rampa de 3 tons (luz de cima à esquerda: fio claro nos raios, médio nos anéis, sombra nas pontas).
Saídas : assets-src/orvalis-voxel/teia/orvalis_teia_planta_16x16.png (estoque de arte documentado em teia/LEIAME.md; ainda sem uso no jogo até a regra ser aprovada)
Uso    : python3 scripts/make-orvalis-teia.py [--amostra pasta]     Nunca edite os PNGs à mão: mude o script e rode de novo.
"""
import math
import os
import sys

from PIL import Image

OUT = 'assets-src/orvalis-voxel/teia/'
CLARO, MEDIO, SOMBRA = (240, 242, 246, 255), (196, 200, 210, 255), (150, 154, 168, 255)
CX, CY = 7.5, 7.5
DIRS = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]


def linha(px, x0, y0, x1, y1, cor):
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    for i in range(n + 1):
        t = i / n
        x, y = round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t)
        if 0 <= x < 16 and 0 <= y < 16:
            px[x, y] = cor


def planta():
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = im.load()
    pts = lambda r, k: (CX + DIRS[k][0] * r * (0.72 if DIRS[k][0] and DIRS[k][1] else 1), CY + DIRS[k][1] * r * (0.72 if DIRS[k][0] and DIRS[k][1] else 1))
    for r, cor in ((5.0, MEDIO), (2.6, MEDIO)):  # anéis octogonais (fios entre raios vizinhos, levemente frouxos)
        for k in range(8):
            a, b = pts(r, k), pts(r, (k + 1) % 8)
            linha(px, a[0], a[1], b[0], b[1], cor if (k % 3) else SOMBRA)
    for k, (dx, dy) in enumerate(DIRS):  # raios do centro às pontas
        r = 7.6 if (dx == 0 or dy == 0) else 7.2
        linha(px, CX, CY, CX + dx * r * (0.72 if dx and dy else 1), CY + dy * r * (0.72 if dx and dy else 1), CLARO if dx + dy <= 0 else MEDIO)
    for (x, y) in ((7, 7), (8, 8), (7, 8), (8, 7)):
        px[x, y] = CLARO
    for (x, y) in ((0, 0), (15, 15), (0, 15), (15, 0), (0, 7), (15, 8), (7, 0), (8, 15)):  # pontas coladas nas bordas
        px[x, y] = SOMBRA
    return im


def main():
    args = sys.argv[1:]
    w = planta()
    imgs = {'orvalis_teia_planta_16x16.png': w}
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z = 12
        sheet = Image.new('RGBA', (len(imgs) * (16 * z + 12) + 12, 16 * z + 24), (60, 70, 80, 255))
        for i, im in enumerate(imgs.values()):
            sheet.alpha_composite(im.resize((16 * z, 16 * z), Image.NEAREST), (12 + i * (16 * z + 12), 12))
        sheet.save(os.path.join(args[1], 'teia-amostra.png'))
        return
    os.makedirs(OUT, exist_ok=True)
    for name, im in imgs.items():
        im.save(OUT + name)


if __name__ == '__main__':
    main()
