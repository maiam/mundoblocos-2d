"""Camas do Orvalis (ADR 0153): atlas do modelo e ícones de item, a partir da arte de 64 px do Drive (pacote `orvalis_cama_<cor>_{topo,frente,icone}_64x64.png`).

Entradas : assets-src/orvalis-voxel/camas/orvalis_cama_{palha,branca}_{topo,frente,icone}_64x64.png
Saídas   : src/assets/orvalis-camas.webp (64 × 64: coluna = cor [palha, branca], linha 0 = topo, linha 1 = frente; cada tile recorta o retângulo opaco do desenho e o leva a 32 × 32 por vizinho mais próximo, sem suavizar)
           assets-src/orvalis-voxel/assets32/orvalis_cama_{palha,branca}_icone_32x32.png (o ícone de 64 px reduzido 2:1 pela cor mais frequente de cada bloco de 2 × 2: mesma regra de `make-orvalis-espadas.py`)
O ícone de 32 px de palha que veio solto no pacote é outro desenho (barra vertical) e ficou de lado: os dois ícones saem do mesmo conjunto de 64 px, para ficarem iguais em estilo. Uso: python3 scripts/make-orvalis-camas.py   (precisa do Pillow)
"""
from collections import Counter

from PIL import Image

D = 'assets-src/orvalis-voxel/camas/'
A32 = 'assets-src/orvalis-voxel/assets32/'
COLORS = ['palha', 'branca']


def load(color: str, kind: str) -> Image.Image:
    return Image.open(f'{D}orvalis_cama_{color}_{kind}_64x64.png').convert('RGBA')


def crop32(im: Image.Image) -> Image.Image:
    box = im.getchannel('A').getbbox()
    return im.crop(box).resize((32, 32), Image.NEAREST)


def half(im: Image.Image) -> Image.Image:
    out = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    for y in range(32):
        for x in range(32):
            block = [im.getpixel((2 * x + i, 2 * y + j)) for i in (0, 1) for j in (0, 1)]
            solid = [p for p in block if p[3] > 0]
            out.putpixel((x, y), Counter(solid).most_common(1)[0][0] if len(solid) >= 2 else (0, 0, 0, 0))
    return out


atlas = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
for c, color in enumerate(COLORS):
    atlas.paste(crop32(load(color, 'topo')), (c * 32, 0))
    atlas.paste(crop32(load(color, 'frente')), (c * 32, 32))
    half(load(color, 'icone')).save(f'{A32}orvalis_cama_{color}_icone_32x32.png')
atlas.save('src/assets/orvalis-camas.webp', 'WEBP', lossless=True, method=6)
print('src/assets/orvalis-camas.webp', atlas.size, '·', len(COLORS), 'camas')
