"""Tábuas de carvalho, cerejeira e bétula do Orvalis (16 × 16 px): faixas horizontais, pouco ruído.

Regras  : 4 tábuas de 4 px de altura empilhadas; cada tábua = 1 linha de brilho (tom claro), 2 linhas de corpo e 1 linha de junta (tom mais escuro). As tábuas
          1 e 3 usam o corpo escuro, as 0 e 2 o corpo médio (variação sutil entre faixas). Uma emenda vertical de 1 px por tábua (colunas 5, 12, 3 e 10, escalonadas)
          e 4 riscos de pincelada de 2–5 px por tábua (ADR 0233) (tom 1 degrau acima ou abaixo do corpo, posições fixas por seed). Sem ruído por pixel. Repetível.
Saídas  : `--out DIR` (padrão: assets-src/orvalis-voxel/krita-pixelart-16px/) com orvalis_tabua_{carvalho,cerejeira,betula}_v2_16x16.png e, derivados da mesma tábua para a laje
          casar com o bloco, orvalis_laje_<madeira>_topo_v2_16x16.png (= a tábua) e orvalis_laje_<madeira>_face_v2_16x8.png (as 8 linhas de baixo da tábua).
Depois  : registrar no manifesto `tiles.json` do pacote e rodar make-titan-atlas32.py, make-orvalis-voxel-arte.py, make-orvalis-madeira-familia.py e make-titan-arte32.py.
"""
import argparse
import os
import random

from PIL import Image

# (junta, corpo escuro, corpo médio, brilho): os 4 tons mais usados da tábua atual de cada madeira.
PALETTES = {
    'carvalho': [(123, 84, 54), (166, 113, 67), (188, 136, 80), (211, 163, 104)],
    'cerejeira': [(140, 83, 77), (187, 118, 100), (206, 138, 116), (225, 167, 142)],
    'betula': [(162, 139, 103), (200, 177, 136), (215, 195, 157), (236, 216, 179)],
}
SEEDS = {'carvalho': 51, 'cerejeira': 52, 'betula': 53}
SEAMS = [5, 12, 3, 10]  # coluna da emenda de cada tábua


def make(name: str) -> Image.Image:
    rng = random.Random(SEEDS[name])
    pal = PALETTES[name]
    im = Image.new('RGBA', (16, 16))
    for b in range(4):
        body = 1 if b % 2 else 2
        for r in range(4):
            y = b * 4 + r
            t = 3 if r == 0 else 0 if r == 3 else body
            for x in range(16): im.putpixel((x, y), pal[t] + (255,))
        for r in range(3): im.putpixel((SEAMS[b], b * 4 + r), pal[0] + (255,))  # emenda vertical (brilho incluso)
        for _ in range(4):  # pincelada (ADR 0233): riscos de 2–5 px no corpo da tábua, um degrau para o outro lado do corpo
            r, ln = rng.choice((1, 2)), rng.choice((2, 3, 3, 4, 5))
            x = rng.randrange(0, 16 - ln)
            if x <= SEAMS[b] < x + ln: continue
            tone = pal[1] if body == 2 else pal[2]
            for dx in range(ln): im.putpixel((x + dx, b * 4 + r), tone + (255,))
    return im


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument('--out', default='assets-src/orvalis-voxel/krita-pixelart-16px/')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    for name in PALETTES:
        im = make(name)
        im.save(f'{a.out}orvalis_tabua_{name}_v2_16x16.png')
        im.save(f'{a.out}orvalis_laje_{name}_topo_v2_16x16.png')
        im.crop((0, 8, 16, 16)).save(f'{a.out}orvalis_laje_{name}_face_v2_16x8.png')


if __name__ == '__main__':
    main()
