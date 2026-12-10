#!/usr/bin/env python3
"""Cobra pequena da floresta do Orvalis: modelo em caixas articuladas em cadeia + textura 64 x 64, desenhados aqui (arte original, pedida pelo dono, v0.339.0).

Mesmo formato dos voadores (`make-orvalis-voadores.py`, reaproveita `Atlas`/`mk`): fichas no padrão de `fazenda-uv.json` (caixas, pivôs e UV; frente = −Z, 16 unidades por bloco).
Corpo verde-musgo com losangos escuros nas costas, barriga creme, olhos amarelos de pupila vertical e língua vermelha; cadeia de 7 peças (língua, cabeça, pescoço, corpo, cauda 1, cauda 2, ponta) para ondular no renderer.
Saídas : assets-src/orvalis-voxel/mobs/cobra-uv.json e cobra_uv_64x64.png   (estoque de arte documentado em mobs/LEIAME.md; fora de `make-orvalis-fazenda.py` e do jogo até a regra ser aprovada, ADR 0116)
Uso    : python3 scripts/make-orvalis-cobra.py [--amostra pasta]     Nunca edite os arquivos gerados à mão: mude o script e rode de novo.
"""
import importlib.util
import json
import os
import sys

from PIL import Image

_spec = importlib.util.spec_from_file_location('voadores', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-orvalis-voadores.py'))
V = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(V)

VERDE, ESCURO, BARRIGA, OLHO, PUPILA, LINGUA = (84, 128, 62), (48, 84, 46), (216, 202, 150), (236, 200, 52), (20, 20, 24), (200, 40, 48)


def cobra():
    a = V.Atlas()

    def costas(im, f, x, y, w, h):
        if f == '+Y':  # losangos escuros em fileiras alternadas
            for j in range(h):
                for i in range(w):
                    if (j % 4 == 1 and i == w // 2) or (j % 4 == 2 and i != w // 2) or (j % 4 == 3 and i == w // 2):
                        V.put(im, x + i, y + j, ESCURO)
        if f in ('+X', '-X'):
            for j in range(h):
                for i in range(w):
                    if (i + j) % 4 == 0 and j == 0: V.put(im, x + i, y + j, ESCURO)

    def cabeca_face(im, f, x, y, w, h):
        if f == '-Z':  # de frente: dois olhos amarelos com pupila vertical
            V.put(im, x, y, OLHO); V.put(im, x + w - 1, y, OLHO)
            V.put(im, x, y + 1, PUPILA); V.put(im, x + w - 1, y + 1, PUPILA)
        if f in ('+X', '-X'): V.put(im, x + 1, y, OLHO)
        if f == '+Y':
            V.put(im, x, y + 1, OLHO); V.put(im, x + w - 1, y + 1, OLHO)

    corpo = a.part([3, 2, 3], VERDE, bottom=BARRIGA, paint=costas)
    pescoco = a.part([3, 2, 3], VERDE, bottom=BARRIGA, paint=costas)
    cabeca = a.part([3, 2, 4], VERDE, bottom=BARRIGA, paint=cabeca_face)
    lingua = a.part([1, 1, 2], LINGUA)
    cauda1 = a.part([3, 2, 3], VERDE, bottom=BARRIGA, paint=costas)
    cauda2 = a.part([2, 1, 3], VERDE, bottom=BARRIGA, paint=costas)
    ponta = a.part([1, 1, 3], ESCURO, bottom=BARRIGA)
    parts = [
        V.mk('corpo', None, [3, 2, 3], [0, 1, 0], [0, 0, 0], corpo),
        V.mk('pescoco', 'corpo', [3, 2, 3], [0, 0, -1.5], [0, 0, -1.5], pescoco),
        V.mk('cabeca', 'pescoco', [3, 2, 4], [0, 0, -1.5], [0, 0, -2], cabeca),
        V.mk('lingua', 'cabeca', [1, 1, 2], [0, -0.3, -2], [0, 0, -1], lingua),
        V.mk('cauda1', 'corpo', [3, 2, 3], [0, 0, 1.5], [0, 0, 1.5], cauda1),
        V.mk('cauda2', 'cauda1', [2, 1, 3], [0, -0.5, 1.5], [0, 0, 1.5], cauda2),
        V.mk('ponta', 'cauda2', [1, 1, 3], [0, 0, 1.5], [0, 0, 1.5], ponta),
    ]
    return a.im, {'name': 'Cobra', 'parts': parts}


def main():
    args = sys.argv[1:]
    im, mob = cobra()
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z = 8
        sheet = Image.new('RGBA', (64 * z + 16, 64 * z + 16), (70, 110, 60, 255))
        sheet.alpha_composite(im.resize((64 * z, 64 * z), Image.NEAREST), (8, 8))
        sheet.save(os.path.join(args[1], 'cobra-atlas-amostra.png'))
        return
    ficha = {'schema': 'orvalis-uv-atlas/1', 'textureSize': [64, 64], 'unitsPerBlock': 16, 'axes': {'front': '-Z', 'up': '+Y'}, 'boxGeometryFaceOrder': V.FACES, 'mobs': {'cobra': mob}}
    im.save(V.OUT + 'cobra_uv_64x64.png')
    with open(V.OUT + 'cobra-uv.json', 'w') as f:
        json.dump(ficha, f, ensure_ascii=False, separators=(',', ':'))
    print('ok')


if __name__ == '__main__':
    main()
