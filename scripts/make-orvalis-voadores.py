#!/usr/bin/env python3
"""Passarinho e Morcego do Orvalis (ADR 0206): modelos em caixas articuladas + textura 64 x 64 de cada um, desenhadas aqui (arte original).

Saídas : assets-src/orvalis-voxel/mobs/voadores-uv.json   (fichas no mesmo formato de `fazenda-uv.json`: caixas, pivôs e UV; frente = −Z, 16 unidades por bloco)
         assets-src/orvalis-voxel/mobs/{passaro,morcego}_uv_64x64.png
Depois : python3 scripts/make-orvalis-fazenda.py (copia os PNG para src/assets/orvalis-fazenda-*.webp e junta as fichas em fazenda-modelos.json).
Nunca edite os PNG nem o JSON à mão: mude este script e rode de novo (Pillow). Uso: python3 -I scripts/make-orvalis-voadores.py
"""
import json
import os

from PIL import Image

OUT = 'assets-src/orvalis-voxel/mobs/'
FACES = ['+X', '-X', '+Y', '-Y', '+Z', '-Z']


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c) + (255,)


class Atlas:
    """Empacota os 6 retângulos de cada caixa em prateleiras de 64 × 64 e pinta cada face."""

    def __init__(self):
        self.im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        self.x = self.y = self.row = 0

    def alloc(self, w, h):
        w, h = int(w), int(h)
        if self.x + w > 64:
            self.x, self.y, self.row = 0, self.y + self.row, 0
        assert self.y + h <= 64, 'atlas cheio'
        r = (self.x, self.y, w, h)
        self.x += w
        self.row = max(self.row, h)
        return r

    def part(self, size, base, top=None, bottom=None, paint=None):
        """Caixa [largura, altura, profundidade] em px; devolve o `uvPx` e pinta as faces com tons do `base`."""
        w, h, d = size
        dims = {'+X': (d, h), '-X': (d, h), '+Y': (w, d), '-Y': (w, d), '+Z': (w, h), '-Z': (w, h)}
        uv = {}
        for f in FACES:
            fw, fh = dims[f]
            x0, y0, rw, rh = self.alloc(fw, fh)
            uv[f] = [x0, y0, rw, rh]
            k = {'+Y': 1.12, '-Y': 0.72}.get(f, 1.0 if f in ('+Z', '-Z') else 0.9)
            col = (top if f == '+Y' and top else bottom if f == '-Y' and bottom else base)
            for yy in range(rh):
                for xx in range(rw):
                    t = 0.95 + 0.1 * (((xx * 7 + yy * 13 + x0 * 3 + y0) % 5) / 4)  # textura leve, sem suavização
                    self.im.putpixel((x0 + xx, y0 + yy), shade(col, k * t))
            if paint:
                paint(self.im, f, x0, y0, rw, rh)
        return uv


def put(im, x, y, c):
    if 0 <= x < 64 and 0 <= y < 64:
        im.putpixel((x, y), c + (255,) if len(c) == 3 else c)


def mk(id_, parent, size, pivot, offset, uv, rest=(0, 0, 0)):
    return {'id': id_, 'parent': parent, 'sizePx': list(size), 'pivotPx': list(pivot), 'meshOffsetPx': list(offset), 'restEulerRad': list(rest), 'uvPx': uv}


# ── Passarinho: azul nas costas, barriga creme, bico laranja ──────────────────────────────────────────────────────────
BLUE, DEEP, CREAM, ORANGE, INK = (62, 112, 178), (36, 70, 130), (240, 230, 200), (232, 144, 44), (24, 24, 32)
# canário (ADR 0207): amarelo vivo, asas e cauda em âmbar escuro, barriga clara, bico alaranjado
YELLOW, AMBER, PALE = (240, 196, 48), (176, 120, 32), (250, 236, 170)


def passaro(corpo_cor=BLUE, asa_cor=DEEP, barriga=CREAM, nome='Passarinho'):
    BLUE, DEEP, CREAM = corpo_cor, asa_cor, barriga
    a = Atlas()
    belly = lambda im, f, x, y, w, h: [put(im, x + i, y + j, tuple(int(v * 0.96) for v in CREAM)) for i in range(w) for j in range(h)] if f == '-Y' else None
    corpo = a.part([4, 4, 6], BLUE, top=BLUE, bottom=CREAM, paint=belly)
    def face(im, f, x, y, w, h):
        if f == '-Z':
            put(im, x, y + 1, INK); put(im, x + w - 1, y + 1, INK)  # olhos
            for i in range(w): put(im, x + i, y + h - 1, CREAM)  # papo creme
        if f in ('+X', '-X'): put(im, x + 1, y + 1, INK)
    cabeca = a.part([3, 3, 3], BLUE, paint=face)
    bico = a.part([1, 1, 2], ORANGE, bottom=(200, 110, 30))
    cauda = a.part([3, 1, 4], DEEP)
    asa_e = a.part([1, 4, 4], DEEP, bottom=BLUE)
    asa_d = a.part([1, 4, 4], DEEP, bottom=BLUE)
    perna_e = a.part([1, 2, 1], ORANGE)
    perna_d = a.part([1, 2, 1], ORANGE)
    parts = [
        mk('corpo', None, [4, 4, 6], [0, 4, 0], [0, 0, 0], corpo),
        mk('cabeca', 'corpo', [3, 3, 3], [0, 1.5, -3], [0, 1, -0.5], cabeca),
        mk('bico', 'cabeca', [1, 1, 2], [0, 0.5, -1.5], [0, 0, -1], bico),
        mk('cauda', 'corpo', [3, 1, 4], [0, 0.5, 3], [0, 0, 2], cauda, (0.3, 0, 0)),
        mk('asa_e', 'corpo', [1, 4, 4], [-2, 1.5, 0], [-0.5, -2, 0], asa_e),
        mk('asa_d', 'corpo', [1, 4, 4], [2, 1.5, 0], [0.5, -2, 0], asa_d),
        mk('perna_e', 'corpo', [1, 2, 1], [-1, -2, 0.5], [0, -1, 0], perna_e),
        mk('perna_d', 'corpo', [1, 2, 1], [1, -2, 0.5], [0, -1, 0], perna_d),
    ]
    return a.im, {'name': nome, 'parts': parts}


# ── Morcego: pelo marrom-arroxeado, membranas escuras, orelhas rosadas ────────────────────────────────────────────────
FUR, FUR2, MEMB, VEIN, PINK, EYE = (88, 66, 82), (60, 46, 62), (44, 34, 52), (82, 66, 92), (190, 120, 140), (230, 190, 70)


def morcego():
    a = Atlas()
    def vein(im, f, x, y, w, h):
        if f in ('+X', '-X'):
            for j in range(0, h, 2):
                for i in range(w): put(im, x + i, y + j, VEIN)  # nervuras da membrana
    asa = lambda: a.part([1, 8, 6], MEMB, bottom=FUR2, paint=vein)
    def face(im, f, x, y, w, h):
        if f == '-Z':
            put(im, x, y + 1, EYE); put(im, x + w - 1, y + 1, EYE)  # olhos
            put(im, x + w // 2, y + 2, PINK); put(im, x + w // 2 - 1, y + h - 1, (240, 236, 230)); put(im, x + w // 2 + 1, y + h - 1, (240, 236, 230))  # focinho e presas
    corpo = a.part([5, 7, 3], FUR, bottom=FUR2)
    cabeca = a.part([4, 3, 3], FUR, paint=face)
    orelha_e = a.part([1, 2, 1], PINK, bottom=FUR2)
    orelha_d = a.part([1, 2, 1], PINK, bottom=FUR2)
    asa_e, asa_d = asa(), asa()
    perna_e = a.part([1, 2, 1], FUR2)
    perna_d = a.part([1, 2, 1], FUR2)
    parts = [
        mk('corpo', None, [5, 7, 3], [0, 5.5, 0], [0, 0, 0], corpo),
        mk('cabeca', 'corpo', [4, 3, 3], [0, 3.5, -0.5], [0, 1.5, 0], cabeca),
        mk('orelha_e', 'cabeca', [1, 2, 1], [-1.5, 3, 0], [0, 1, 0], orelha_e),
        mk('orelha_d', 'cabeca', [1, 2, 1], [1.5, 3, 0], [0, 1, 0], orelha_d),
        mk('asa_e', 'corpo', [1, 8, 6], [-2.5, 3, 0], [-0.5, -4, 0], asa_e),
        mk('asa_d', 'corpo', [1, 8, 6], [2.5, 3, 0], [0.5, -4, 0], asa_d),
        mk('perna_e', 'corpo', [1, 2, 1], [-1.2, -3.5, 0], [0, -1, 0], perna_e),
        mk('perna_d', 'corpo', [1, 2, 1], [1.2, -3.5, 0], [0, -1, 0], perna_d),
    ]
    return a.im, {'name': 'Morcego', 'parts': parts}


def main():
    ficha = {'schema': 'orvalis-uv-atlas/1', 'textureSize': [64, 64], 'unitsPerBlock': 16, 'axes': {'front': '-Z', 'up': '+Y'}, 'boxGeometryFaceOrder': FACES, 'mobs': {}}
    for nome, fn in (('passaro', passaro), ('morcego', morcego)):
        im, mob = fn()
        im.save(f'{OUT}{nome}_uv_64x64.png')
        ficha['mobs'][nome] = mob
    passaro(YELLOW, AMBER, PALE, 'Passarinho amarelo')[0].save(f'{OUT}passaro-amarelo_uv_64x64.png')  # mesma ficha, outro atlas (`variant` 1 no desenho)
    with open(OUT + 'voadores-uv.json', 'w') as f:
        json.dump(ficha, f, ensure_ascii=False, separators=(',', ':'))
    print('ok')


if __name__ == '__main__':
    main()
