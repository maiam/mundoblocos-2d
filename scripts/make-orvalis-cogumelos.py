#!/usr/bin/env python3
"""Cogumelos vermelho e azul do Orvalis: planta no mundo (16 x 16, sem contorno, 3 cogumelos de tamanhos diferentes), arte pedida pelo dono (v0.339.0).

Mesma rampa de 4 tons dos ícones (`make-orvalis-itens16.py`, que gera os ícones do item); o desenho do mundo é um tufo de 3 cogumelos para os planos cruzados do renderer (como o junco e a flora marinha).
Saídas : assets-src/orvalis-voxel/cogumelos/orvalis_cogumelo_{vermelho,azul}_planta_16x16.png   (estoque de arte documentado em cogumelos/LEIAME.md; usada no jogo desde o ADR 0237)
Uso    : python3 scripts/make-orvalis-cogumelos.py [--amostra pasta]     Nunca edite os PNGs à mão: mude o script e rode de novo.
"""
import importlib.util
import os
import sys

from PIL import Image

_spec = importlib.util.spec_from_file_location('itens16', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-orvalis-itens16.py'))
I = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(I)
OUT = 'assets-src/orvalis-voxel/cogumelos/'
OUT16 = 'assets-src/titan/arte16/'  # as células 249 e 250 do atlas de itens são só a textura da planta no mundo (não são itens; ADR 0237)


def planta(cor):
    c = I.C()
    I.cogumelo_em(c, cor, 4, 15, 6, 3, 3, [(0, 1)])
    I.cogumelo_em(c, cor, 8, 15, 9, 4, 4, [(-2, 0), (1, 2), (2, 0)])
    I.cogumelo_em(c, cor, 12, 15, 5, 3, 2, [(0, 0)])
    im = c.render()
    px = im.load()
    for y in range(16):
        for x in range(16):
            if px[x, y][:3] == I.F.OUTLINE[:3]:
                px[x, y] = (0, 0, 0, 0)  # a planta do mundo não leva contorno (o chão e a luz dão o recorte)
    return im


def main():
    args = sys.argv[1:]
    imgs = {f'orvalis_cogumelo_{cor}_planta_16x16.png': planta(cor) for cor in ('vermelho', 'azul')}
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z = 12
        sheet = Image.new('RGBA', (len(imgs) * (16 * z + 12) + 12, 16 * z + 24), (70, 110, 60, 255))
        for i, im in enumerate(imgs.values()):
            sheet.alpha_composite(im.resize((16 * z, 16 * z), Image.NEAREST), (12 + i * (16 * z + 12), 12))
        sheet.save(os.path.join(args[1], 'cogumelos-amostra.png'))
        return
    os.makedirs(OUT, exist_ok=True)
    for name, im in imgs.items():
        im.save(OUT + name)
        im.save(OUT16 + name)  # a mesma planta vai ao atlas de itens (`itens.json` 249 e 250), de onde o renderer a lê


if __name__ == '__main__':
    main()
