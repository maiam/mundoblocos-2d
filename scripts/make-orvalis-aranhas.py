#!/usr/bin/env python3
"""Aranha e Aranha-da-caverna do Orvalis (ADR 0249): modelos em caixas articuladas + textura 64 x 64, arte original.

Mesmo formato dos voadores e da cobra (`make-orvalis-voadores.py`, reaproveita `Atlas`/`mk`): fichas no padrão de `fazenda-uv.json` (frente = −Z, 16 unidades por bloco).
Aranha: 1,4 × 0,9 m (caixa da Wiki), marrom-escura com olhos vermelhos; Aranha-da-caverna: 0,7 × 0,5 m, azul-petróleo. Oito patas (`pata1`–`pata8`; esquerdas 1–4, direitas 5–8, da frente para trás).
Saídas : assets-src/orvalis-voxel/mobs/aranha-uv.json, aranha_uv_64x64.png e aranha-caverna_uv_64x64.png (entram no jogo por `make-orvalis-fazenda.py`)
Uso    : python3 scripts/make-orvalis-aranhas.py [--amostra pasta]     Nunca edite os arquivos gerados à mão: mude o script e rode de novo.
"""
import importlib.util
import json
import os
import sys

from PIL import Image

_spec = importlib.util.spec_from_file_location('voadores', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-orvalis-voadores.py'))
V = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(V)

# (corpo, topo mais escuro, olho, marca do abdômen); medidas em px (16 por bloco)
PAL = {
    'aranha': ((66, 48, 40), (44, 32, 28), (200, 24, 28), (120, 84, 60)),
    'aranhaCaverna': ((30, 74, 84), (20, 50, 62), (210, 40, 40), (70, 140, 150)),
    'rainha': ((38, 24, 44), (24, 14, 30), (240, 180, 40), (170, 40, 70)),  # roxo-escuro, olhos dourados, marca carmesim (ADR 0251)
}
# tamanhos: tórax, cabeça, abdômen, pata (largura × altura × profundidade), altura do tórax e recuo das patas
DIM = {
    'aranha': dict(torax=[8, 6, 8], cabeca=[6, 6, 6], abdomen=[9, 7, 9], pata=[16, 2, 2], y=5, px=3, off=8),
    'aranhaCaverna': dict(torax=[4, 3, 4], cabeca=[3, 3, 3], abdomen=[5, 4, 5], pata=[8, 1, 1], y=2.5, px=1.5, off=4),
    'rainha': dict(torax=[12, 8, 12], cabeca=[8, 8, 8], abdomen=[14, 10, 14], pata=[22, 3, 3], y=7, px=4.5, off=11),
}


def aranha(nome):
    base, escuro, olho, marca = PAL[nome]
    d = DIM[nome]
    a = V.Atlas()

    def cabeca_face(im, f, x, y, w, h):
        if f == '-Z':  # de frente: dois pares de olhos vermelhos
            V.put(im, x, y + h // 2 - 1, olho); V.put(im, x + w - 1, y + h // 2 - 1, olho)
            if w >= 5 and h >= 4: V.put(im, x + 1, y + h // 2, olho); V.put(im, x + w - 2, y + h // 2, olho)

    def dorso(im, f, x, y, w, h):
        if f == '+Y':  # faixa e mancha clara no centro do abdômen
            for j in range(h):
                V.put(im, x + w // 2, y + j, marca)
            if w >= 7:
                for j in range(h // 3, 2 * h // 3 + 1):
                    V.put(im, x + w // 2 - 1, y + j, marca); V.put(im, x + w // 2 + 1, y + j, marca)

    torax = a.part(d['torax'], base, top=escuro)
    cabeca = a.part(d['cabeca'], base, top=escuro, paint=cabeca_face)
    abdomen = a.part(d['abdomen'], base, top=escuro, paint=dorso)
    pata = a.part(d['pata'], escuro)  # a mesma textura nas oito patas
    parts = [V.mk('corpo', None, d['torax'], [0, d['y'], 0], [0, 0, 0], torax)]
    tz = d['torax'][2] / 2
    parts.append(V.mk('cabeca', 'corpo', d['cabeca'], [0, 0, -tz], [0, 0, -d['cabeca'][2] / 2], cabeca))
    parts.append(V.mk('abdomen', 'corpo', d['abdomen'], [0, 0, tz], [0, 0.5 if d['y'] > 3 else 0.25, d['abdomen'][2] / 2], abdomen))
    zs = [-0.375, -0.125, 0.125, 0.375]
    yaws = [0.55, 0.2, -0.2, -0.55]  # as patas abrem em leque: a da frente aponta adiante, a de trás, para trás
    for i in range(8):
        lado = -1 if i < 4 else 1  # esquerdas em −X
        k = i % 4
        parts.append(V.mk(f'pata{i + 1}', 'corpo', d['pata'], [lado * d['px'], 0, zs[k] * d['torax'][2]], [lado * d['off'], 0, 0], pata, rest=(0, -lado * yaws[k], lado * -0.5)))
    return a.im, {'name': {'aranha': 'Aranha', 'aranhaCaverna': 'Aranha-da-caverna', 'rainha': 'Rainha das Aranhas'}[nome], 'parts': parts}


def main():
    args = sys.argv[1:]
    ims = {n: aranha(n) for n in PAL}
    if args and args[0] == '--amostra':
        os.makedirs(args[1], exist_ok=True)
        z = 6
        sheet = Image.new('RGBA', (2 * 64 * z + 24, 64 * z + 16), (70, 90, 70, 255))
        for i, n in enumerate(PAL):
            sheet.alpha_composite(ims[n][0].resize((64 * z, 64 * z), Image.NEAREST), (8 + i * (64 * z + 8), 8))
        sheet.save(os.path.join(args[1], 'aranhas-atlas-amostra.png'))
        return
    ficha = {'schema': 'orvalis-uv-atlas/1', 'textureSize': [64, 64], 'unitsPerBlock': 16, 'axes': {'front': '-Z', 'up': '+Y'}, 'boxGeometryFaceOrder': V.FACES, 'mobs': {n: ims[n][1] for n in PAL}}
    ims['aranha'][0].save(V.OUT + 'aranha_uv_64x64.png')
    ims['aranhaCaverna'][0].save(V.OUT + 'aranha-caverna_uv_64x64.png')
    ims['rainha'][0].save(V.OUT + 'rainha_uv_64x64.png')
    with open(V.OUT + 'aranha-uv.json', 'w') as f:
        json.dump(ficha, f, ensure_ascii=False, separators=(',', ':'))
    print('ok')


if __name__ == '__main__':
    main()
