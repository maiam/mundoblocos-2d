"""Arco de Madeira (item 188) e Flecha (item 189) do Orvalis (ADR 0190): ícones de 16 × 16 desenhados em código (determinístico, sem fonte externa).

Saídas : assets-src/titan/arte16/orvalis_arco_16x16.png e orvalis_flecha_16x16.png (registrados em arte16/itens.json).
Uso    : python3 -I scripts/make-orvalis-arco.py   Depois: make-titan-arte32.py e make-titan-item-masks.py (ADR 0097).
"""
from PIL import Image

OUT = 'assets-src/titan/arte16/'
W, D, S = (156, 108, 62, 255), (104, 70, 38, 255), (236, 230, 212, 255)
ARC = [(10, 1), (9, 2), (8, 3), (7, 4), (6, 5), (5, 6), (4, 7), (4, 8), (4, 9), (5, 10), (6, 11), (7, 12), (8, 13), (9, 14), (10, 14)]


def arco() -> Image.Image:
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for x, y in ARC:
        im.putpixel((x, y), W)
        if x + 1 < 16 and im.getpixel((x + 1, y))[3] == 0:
            im.putpixel((x + 1, y), D)  # a sombra de dentro da curva
    for y in range(2, 14):
        im.putpixel((11, y), S)  # a corda
    return im


def flecha() -> Image.Image:
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    haste, ponta, pena = (176, 128, 74, 255), (150, 156, 164, 255), (240, 240, 240, 255)
    for i in range(0, 9):
        im.putpixel((4 + i, 11 - i), haste)  # a haste, do canto de baixo à esquerda para o de cima à direita
    for x, y in [(12, 3), (13, 2), (12, 2), (13, 3), (14, 1)]:
        im.putpixel((x, y), ponta)
    for x, y in [(2, 13), (3, 12), (2, 11), (4, 13), (1, 12), (3, 14)]:
        im.putpixel((x, y), pena)  # as penas
    return im


if __name__ == '__main__':
    arco().save(OUT + 'orvalis_arco_16x16.png')
    flecha().save(OUT + 'orvalis_flecha_16x16.png')
