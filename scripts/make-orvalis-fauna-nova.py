#!/usr/bin/env python3
"""Salmão, Esquilo, Gato, Hiena e Tubarão do Orvalis (ADR 0255): modelos em caixas articuladas + textura 64 x 64 de cada um, arte original.

Mesmo formato dos voadores, da cobra e das aranhas (reaproveita `Atlas`/`mk` de `make-orvalis-voadores.py`): fichas no padrão de `fazenda-uv.json` (frente = −Z, 16 unidades por bloco).
Peixes (salmão e tubarão) ondulam por `pose.wave` (peças `cabeca`, `cauda1`, `cauda2`); quadrúpedes (esquilo, gato, hiena) usam as pernas `pata_frente_e/d` e `pata_tras_e/d` e a `cabeca`.
Saídas : assets-src/orvalis-voxel/mobs/fauna-nova-uv.json e {salmao,esquilo,gato,hiena,tubarao}_uv_64x64.png (entram no jogo por `make-orvalis-fazenda.py`)
Uso    : python3 scripts/make-orvalis-fauna-nova.py [--amostra pasta]     Nunca edite os arquivos gerados à mão: mude o script e rode de novo.
"""
import importlib.util
import json
import os
import sys

from PIL import Image

_spec = importlib.util.spec_from_file_location('voadores', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-orvalis-voadores.py'))
V = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(V)

TINTA = (24, 24, 30)


def peixe_olhos(cor):
    def paint(im, f, x, y, w, h):
        if f in ('+X', '-X'):
            V.put(im, x + 1, y + h // 2 - 1, cor)
    return paint


def salmao():
    a = V.Atlas()
    rosa, dorso, barriga, nadadeira = (214, 120, 100), (112, 128, 134), (240, 196, 176), (176, 90, 78)

    def corpo_paint(im, f, x, y, w, h):
        if f in ('+X', '-X'):  # listra clara do flanco
            for i in range(w):
                V.put(im, x + i, y + h // 2, (236, 150, 130))

    corpo = a.part([3, 4, 5], rosa, top=dorso, bottom=barriga, paint=corpo_paint)
    cabeca = a.part([3, 3, 3], dorso, bottom=barriga, paint=peixe_olhos(TINTA))
    cauda1 = a.part([2, 3, 3], rosa, top=dorso, bottom=barriga)
    cauda2 = a.part([1, 4, 2], nadadeira)
    parts = [
        V.mk('corpo', None, [3, 4, 5], [0, 3, 0], [0, 0, 0], corpo),
        V.mk('cabeca', 'corpo', [3, 3, 3], [0, 0, -2.5], [0, 0, -1.5], cabeca),
        V.mk('cauda1', 'corpo', [2, 3, 3], [0, 0, 2.5], [0, 0, 1.5], cauda1),
        V.mk('cauda2', 'cauda1', [1, 4, 2], [0, 0, 3], [0, 0, 1], cauda2),
    ]
    return a.im, {'name': 'Salmão', 'parts': parts}


def tubarao():
    a = V.Atlas()
    cinza, dorso, barriga, nadadeira = (96, 114, 134), (70, 86, 106), (226, 232, 238), (60, 74, 92)

    def boca(im, f, x, y, w, h):
        if f == '-Z':  # boca escura com dentes brancos no meio da face
            for i in range(1, w - 1):
                V.put(im, x + i, y + h - 3, TINTA)
                if i % 2: V.put(im, x + i, y + h - 4, (250, 250, 250))
        if f in ('+X', '-X'):
            V.put(im, x + 2, y + 2, TINTA)

    corpo = a.part([10, 10, 18], cinza, top=dorso, bottom=barriga)
    cabeca = a.part([9, 8, 8], cinza, top=dorso, bottom=barriga, paint=boca)
    cauda1 = a.part([6, 7, 10], cinza, top=dorso, bottom=barriga)
    cauda2 = a.part([2, 10, 6], nadadeira)
    dorsal = a.part([1, 6, 5], nadadeira)
    peit = a.part([1, 2, 6], nadadeira)
    parts = [
        V.mk('corpo', None, [10, 10, 18], [0, 8, 0], [0, 0, 0], corpo),
        V.mk('cabeca', 'corpo', [9, 8, 8], [0, 0, -9], [0, 0, -4], cabeca),
        V.mk('cauda1', 'corpo', [6, 7, 10], [0, 0, 9], [0, 0, 5], cauda1),
        V.mk('cauda2', 'cauda1', [2, 10, 6], [0, 0, 10], [0, 0, 3], cauda2),
        V.mk('dorsal', 'corpo', [1, 6, 5], [0, 5, 0], [0, 3, 0], dorsal),
        V.mk('peitoral_e', 'corpo', [1, 2, 6], [-5, -3, -4], [-0.5, 0, 3], peit, rest=(0, 0, 0.5)),
        V.mk('peitoral_d', 'corpo', [1, 2, 6], [5, -3, -4], [0.5, 0, 3], peit, rest=(0, 0, -0.5)),
    ]
    return a.im, {'name': 'Tubarão', 'parts': parts}


def quadrupede(nome, base, escuro, barriga, olho, d, extra=None, orelha=None, focinho=None, cauda=None):
    """d: corpo [w,h,p], perna [w,h,p], cabeça [w,h,p], altura do centro do corpo `y` (px)."""
    a = V.Atlas()

    def cab(im, f, x, y, w, h):
        if f == '-Z':
            V.put(im, x + 1, y + h // 2 - 1, olho); V.put(im, x + w - 2, y + h // 2 - 1, olho)
            V.put(im, x + w // 2, y + h - 2, TINTA)  # nariz
        if f in ('+X', '-X'):
            V.put(im, x + w - 2, y + h // 2 - 1, olho)

    def dorso(im, f, x, y, w, h):
        if extra: extra(im, f, x, y, w, h)

    cw, ch, cp = d['corpo']
    lw, lh, lp = d['perna']
    hw, hh, hp = d['cabeca']
    corpo = a.part(d['corpo'], base, top=escuro, bottom=barriga, paint=dorso)
    perna = a.part(d['perna'], escuro)
    cabeca = a.part(d['cabeca'], base, bottom=barriga, paint=cab)
    y = d['y']
    zs = cp / 2 - lp / 2 - 0.5
    xs = cw / 2 - lw / 2
    parts = [V.mk('corpo', None, d['corpo'], [0, y, 0], [0, 0, 0], corpo)]
    for pid, sx, sz in (('pata_frente_e', -1, -1), ('pata_tras_e', -1, 1), ('pata_frente_d', 1, -1), ('pata_tras_d', 1, 1)):
        parts.append(V.mk(pid, 'corpo', d['perna'], [sx * xs, -ch / 2, sz * zs], [0, -lh / 2 + 0.0, 0], perna))
    parts.append(V.mk('cabeca', 'corpo', d['cabeca'], [0, ch / 2 - hh / 2 + d.get('cy', 0), -cp / 2 - 0.5], [0, 0, -hp / 2 + 0.5], cabeca))
    if focinho:
        fw, fh, fp, fcor = focinho
        foc = a.part([fw, fh, fp], fcor)
        parts.append(V.mk('focinho', 'cabeca', [fw, fh, fp], [0, -hh / 2 + fh / 2 + 0.5, -hp / 2 + 0.5], [0, 0, -fp / 2], foc))
    if orelha:
        ow, oh, op, ocor = orelha
        o = a.part([ow, oh, op], ocor)
        for sx, nome_o in ((-1, 'orelha_e'), (1, 'orelha_d')):
            parts.append(V.mk(nome_o, 'cabeca', [ow, oh, op], [sx * (hw / 2 - ow / 2 - 0.5), hh / 2, hp / 2 - 1.5], [0, oh / 2, 0], o))
    if cauda:
        tw, th, tp, tcor, piv, off, rest = cauda
        t = a.part([tw, th, tp], tcor)
        parts.append(V.mk('cauda', 'corpo', [tw, th, tp], piv, off, t, rest=rest))
    return a.im, {'name': nome, 'parts': parts}


def esquilo():
    marrom, escuro, creme = (176, 98, 52), (132, 70, 38), (238, 218, 178)
    d = dict(corpo=[4, 4, 6], perna=[1, 3, 1], cabeca=[4, 4, 4], y=5, cy=0)
    return quadrupede('Esquilo', marrom, escuro, creme, TINTA, d, orelha=(1, 2, 1, escuro), focinho=(2, 1, 1, creme),
                      cauda=(3, 6, 3, (196, 118, 62), [0, 1.5, 3], [0, 3, 1.2], (-0.35, 0, 0)))


def gato():
    laranja, listra, creme = (214, 140, 64), (160, 92, 36), (246, 226, 190)

    def listras(im, f, x, y, w, h):
        if f == '+Y':
            for j in range(0, h, 3):
                for i in range(w): V.put(im, x + i, y + j, listra)
        if f in ('+X', '-X'):
            for i in range(1, w, 3):
                V.put(im, x + i, y, listra); V.put(im, x + i, y + 1, listra)

    d = dict(corpo=[5, 5, 10], perna=[2, 6, 2], cabeca=[5, 5, 5], y=8.5, cy=0.5)
    return quadrupede('Gato', laranja, listra, creme, (96, 200, 90), d, extra=listras, orelha=(1, 2, 1, listra), focinho=(3, 2, 1, creme),
                      cauda=(1, 1, 9, listra, [0, 1.5, 5], [0, 0, 4], (-0.7, 0, 0)))


def hiena():
    pelo, mancha, juba, barriga = (176, 148, 98), (98, 72, 46), (70, 52, 38), (214, 196, 156)

    def manchas(im, f, x, y, w, h):
        if f in ('+Y', '+X', '-X'):
            for j in range(1, h, 3):
                for i in range(1 + (j // 3) % 2, w, 3): V.put(im, x + i, y + j, mancha)

    d = dict(corpo=[7, 8, 14], perna=[3, 8, 3], cabeca=[6, 6, 6], y=12, cy=0.5)
    return quadrupede('Hiena', pelo, juba, barriga, (232, 188, 48), d, extra=manchas, orelha=(2, 2, 1, juba), focinho=(4, 3, 3, mancha),
                      cauda=(2, 2, 5, juba, [0, 3, 7], [0, 0, 2.5], (0.5, 0, 0)))


MOBS = {'salmao': salmao, 'esquilo': esquilo, 'gato': gato, 'hiena': hiena, 'tubarao': tubarao}


def main():
    args = sys.argv[1:]
    ims = {n: f() for n, f in MOBS.items()}
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z = 5
        sheet = Image.new('RGBA', (len(MOBS) * (64 * z + 8) + 8, 64 * z + 16), (70, 90, 110, 255))
        for i, n in enumerate(MOBS):
            sheet.alpha_composite(ims[n][0].resize((64 * z, 64 * z), Image.NEAREST), (8 + i * (64 * z + 8), 8))
        sheet.save(os.path.join(args[1], 'fauna-nova-atlas-amostra.png'))
        return
    ficha = {'schema': 'orvalis-uv-atlas/1', 'textureSize': [64, 64], 'unitsPerBlock': 16, 'axes': {'front': '-Z', 'up': '+Y'}, 'boxGeometryFaceOrder': V.FACES, 'mobs': {n: ims[n][1] for n in MOBS}}
    for n in MOBS:
        ims[n][0].save(V.OUT + f'{n}_uv_64x64.png')
    with open(V.OUT + 'fauna-nova-uv.json', 'w') as f:
        json.dump(ficha, f, ensure_ascii=False, separators=(',', ':'))
    print('ok')


if __name__ == '__main__':
    main()
