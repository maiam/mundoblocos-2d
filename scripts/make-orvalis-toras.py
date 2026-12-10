"""Toras de cerejeira e de bétula do Orvalis (16 × 16 px, topo e lateral), no estilo da nova tora de carvalho (v2).

Entrada : nenhuma (a referência do carvalho é só o desenho: 3 tons no topo, 4 na lateral).
Regras  : TOPO = anéis quadrados concêntricos regulares (distância de Chebyshev à borda: casca, escuro, médio, escuro, médio, escuro, médio, miolo claro),
          sem deslocar pixels de anel; o ruído só troca o tom dentro do anel (falhas raras no escuro, pontos claros no médio) e a casca de 1 px (médio/claro) por fora; 3 tons. LATERAL = casca em manchas verticais: colunas alternam o tom escuro
          e o médio, com 18 % de inversões, pontos do tom mais escuro (≈ 14 %) e do mais claro (≈ 14 %); 4 tons. Seeds fixas, repetível.
Saídas  : `--out DIR` (padrão: assets-src/orvalis-voxel/krita-pixelart-16px/) com orvalis_tora_{cerejeira,betula}_{topo,lateral}_v2_16x16.png.
Depois  : atualizar o manifesto `tiles.json` do pacote, rodar make-titan-atlas32.py (atlas), make-orvalis-voxel-arte.py (ícones) e make-titan-arte32.py.
"""
import argparse
import os
import random

from PIL import Image

# (mais escuro, escuro, médio, claro): o topo usa só os três últimos; o carvalho é (72,46,39) (116,80,58) (161,116,78) (198,155,105).
PALETTES = {
    'cerejeira': [(66, 43, 53), (112, 68, 80), (159, 98, 101), (206, 136, 114)],
    'carvalho': [(72, 46, 39), (116, 80, 58), (161, 116, 78), (198, 155, 105)],  # só a lateral é refeita aqui (ADR 0233); o topo do carvalho segue a arte original
    'betula': [(113, 96, 82), (166, 147, 121), (213, 200, 173), (242, 231, 208)],
}
SEEDS = {'cerejeira': 41, 'betula': 43, 'carvalho': 47}


def topo(name: str) -> Image.Image:
    rng = random.Random(SEEDS[name] * 7 + 1)
    pal = PALETTES[name][1:]
    im = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            r = min(x, y, 15 - x, 15 - y)  # anel quadrado: 0 = borda, 7 = miolo 2 × 2 (geometria regular, sem deslocar pixels)
            if r == 0: t = 2 if rng.random() < 0.5 else 1  # casca: médio/claro
            elif r in (1, 3, 5): t = 0 if rng.random() < 0.94 else 1  # anel escuro contínuo, raras falhas
            elif r in (2, 4, 6): t = 1 if rng.random() < 0.6 else 2  # anel médio com pontos claros
            else: t = 2 if rng.random() < 0.7 else 1  # miolo claro
            im.putpixel((x, y), pal[t] + (255,))
    return im


def lateral(name: str) -> Image.Image:
    """Pincelada (ADR 0233): colunas alternadas de tom médio/claro e riscos verticais de 3–6 px, mais escuros e mais claros, no sentido da fibra."""
    rng = random.Random(SEEDS[name] * 7 + 2)
    pal = PALETTES[name]
    im = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            im.putpixel((x, y), pal[1 if x % 2 == 0 else 2] + (255,))
    dark_n, light_n = (7, 8) if name == 'betula' else (9, 8)
    for n, tone in ((dark_n, 0), (light_n, 3)):
        for _ in range(n):
            x, y, ln = rng.randrange(16), rng.randrange(16), rng.choice((3, 4, 4, 5, 6))
            for i in range(ln): im.putpixel((x, (y + i) % 16), pal[tone] + (255,))
    if name == 'betula':  # marcas horizontais de 2 px, típicas da casca de bétula
        for _ in range(6):
            x, y = rng.randrange(0, 14), rng.randrange(0, 16)
            for dx in (0, 1): im.putpixel((x + dx, y), pal[0] + (255,))
    return im


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='assets-src/orvalis-voxel/krita-pixelart-16px/')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    for name in PALETTES:
        if name == 'carvalho':  # a lateral mantém o nome do arquivo do manifesto; o topo é a arte original
            lateral(name).save(f'{a.out}orvalis_tora_carvalho_v2_16x16.png')
            continue
        topo(name).save(f'{a.out}orvalis_tora_{name}_topo_v2_16x16.png')
        lateral(name).save(f'{a.out}orvalis_tora_{name}_lateral_v2_16x16.png')


if __name__ == '__main__':
    main()
