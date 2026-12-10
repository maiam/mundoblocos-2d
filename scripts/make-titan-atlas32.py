"""Atlas de terreno do Titã e do Orvalis em voxel, em **32 px por face** (ADR 0143: arte de 32 px quando houver; a de 16 px é a alternativa padrão e vira 32 por dobra de pixels), mais as variantes de **16 px** (a anterior, ADR 0106) e de **8 px** (vista isométrica).

O nome do arquivo ficou (`…atlas32`) porque a **arte-fonte** dos tiles do Titã tem 32 px (ADR 0079); o mundo é renderizado a 16 px e a fonte pode ser maior (a do Orvalis tem até 2048 px).
Entradas : `src/titan/tiles.json` (ordem dos tiles, lida também por `voxel.ts`/`mesher.ts`; `tile`/`pad` do atlas de 16 px e `iso.tile`/`iso.pad` do de 8 px), `assets-src/titan/texturas32/02-Texturas-PNG/<bloco>/<papel>.png`
           (Titã; quadrado, a lateral da laje com a metade da altura) e `assets-src/orvalis-voxel/texturas32/orvalis/<tile>.png` (Orvalis; qualquer tamanho quadrado).
Saídas   : `src/assets/titan-atlas-32px.webp` (**padrão**), `titan-atlas-8px.webp` (isométrica): grade de 8 colunas, tile com borda duplicada (32 px + 4 de cada lado, passo 40; 16 px + 2, passo 20;
           8 px + 1, passo 10: **a mesma proporção**, então os UVs de `titan/mesher.ts` `tileUV` valem para os três), WebP SEM perdas, fundo transparente nas sobras. A fonte é reduzida por média de área (`BOX`; `LANCZOS` se a razão não for inteira) e a de tamanho menor é **ampliada por vizinho mais próximo** (16 → 32). **Arte de 32 px do pacote Assets32px do Drive** (`assets-src/orvalis-voxel/assets32/`, manifesto `tiles.json`: tile → arquivo) vale no lugar da fonte de 16 px do tile.
As fontes Krita de 16 px mantêm prioridade, salvo a escolha por tile com prefer32 no manifesto de 32 px.
A lateral da laje (largura × metade) vai na METADE DE CIMA do tile. Repetível. Uso: python3 scripts/make-titan-atlas32.py
"""
import json
import math

from PIL import Image

CFG = json.load(open('src/titan/tiles.json'))
SRC = 'assets-src/titan/texturas32/02-Texturas-PNG/'
SRC_ORV = 'assets-src/orvalis-voxel/texturas32/'  # tiles `orvalis/…` (ADR 0105; `make-orvalis-voxel-arte.py`)
COLS = CFG['cols']
A32 = 'assets-src/orvalis-voxel/assets32/'
M32 = json.load(open(A32 + 'tiles.json'))['tiles']  # tile do Orvalis -> arte de 32 px (ADR 0143)
KRITA = 'assets-src/orvalis-voxel/krita-pixelart-16px/'
KRITA_TILES = json.load(open(KRITA + 'tiles.json'))
NORMALS = 'src/assets/titan-normais-32px.webp'  # mesmo desenho do atlas de 32 px (os mesmos UVs servem à variante de 8 px da isométrica)
VARIANTS = [('src/assets/titan-atlas-32px.webp', CFG['tile'] * 2, CFG['pad'] * 2), ('src/assets/titan-atlas-8px.webp', CFG['iso']['tile'], CFG['iso']['pad'])]


def load(name: str) -> Image.Image:
    key = name[len('orvalis/'):] if name.startswith('orvalis/') else None
    entry = M32.get(key)
    prefer_32 = isinstance(entry, dict) and entry.get("prefer32") is True
    if key in KRITA_TILES and not prefer_32:
        return Image.open(KRITA + KRITA_TILES[key]).convert('RGBA')
    if key in M32:  # arte de 32 px do pacote (a lateral da laje: só a metade de baixo vale, vira 32 × 16)
        e = entry
        im = Image.open(f"{A32}{e['file'] if isinstance(e, dict) else e}_32x32.png").convert('RGBA')
        return im.crop((0, im.height // 2, im.width, im.height)) if isinstance(e, dict) and e.get('crop') == 'baixo' else im
    return Image.open(f"{SRC_ORV if name.startswith('orvalis/') else SRC}{name}.png").convert('RGBA')


def to_tile(im: Image.Image, name: str, tile: int) -> Image.Image:
    """Reduz a fonte para `tile` px de largura (a altura mantém a proporção: quadrado ou metade, para a lateral da laje)."""
    w, h = im.size
    assert h in (w, w // 2) and (w >= tile or tile % w == 0), (name, im.size)
    if w == tile:
        return im
    if w < tile:  # só 16 px: dobra de pixels, sem suavizar (a alternativa padrão do ADR 0143)
        return im.resize((tile, h * tile // w), Image.NEAREST)
    return im.resize((tile, h * tile // w), Image.BOX if w % tile == 0 else Image.LANCZOS)


NORMAL_STRENGTH = 1.5  # inclinação do relevo (ADR 0233); o shader aplica o mesmo clamp de ±0,32 da ADR 0156


def normal_tile(src: Image.Image, tile: int) -> Image.Image:
    """Mapa de normais (espaço da tangente, convenção OpenGL: +X = direita da textura, +Y = para cima) de um tile, pela altura = brilho × alfa.
    Calculado na resolução nativa (16 px) com Sobel e volta nas bordas (as faces se repetem), depois dobrado por vizinho mais próximo."""
    w, h = src.size
    nat_w = 16 if w >= 16 else w
    nat = src.resize((nat_w, max(1, h * nat_w // w)), Image.NEAREST).convert('RGBA')
    nw, nh = nat.size
    px = nat.load()
    hh = [[(0.299 * px[x, y][0] + 0.587 * px[x, y][1] + 0.114 * px[x, y][2]) / 255 * (px[x, y][3] / 255) for x in range(nw)] for y in range(nh)]
    g = lambda x, y: hh[y % nh][x % nw]
    out = Image.new('RGBA', (nw, nh))
    po = out.load()
    for y in range(nh):
        for x in range(nw):
            dx = (g(x + 1, y - 1) + 2 * g(x + 1, y) + g(x + 1, y + 1)) - (g(x - 1, y - 1) + 2 * g(x - 1, y) + g(x - 1, y + 1))
            dy = (g(x - 1, y + 1) + 2 * g(x, y + 1) + g(x + 1, y + 1)) - (g(x - 1, y - 1) + 2 * g(x, y - 1) + g(x + 1, y - 1))  # para baixo na imagem
            nx, ny, nz = -dx * NORMAL_STRENGTH / 4, dy * NORMAL_STRENGTH / 4, 1.0  # a textura tem +v para cima: ny = −∂h/∂v = +∂h/∂y_imagem
            n = math.sqrt(nx * nx + ny * ny + nz * nz)
            po[x, y] = tuple(int((c / n * 0.5 + 0.5) * 255 + 0.5) for c in (nx, ny, nz)) + (255,)
    return out.resize((tile, h), Image.NEAREST)


def put_tile(atlas: Image.Image, src: Image.Image, i: int, tile: int, pad: int, pitch: int) -> None:
    t = Image.new('RGBA', (tile, tile), (0, 0, 0, 0)); t.paste(src, (0, 0))
    x0, y0 = (i % COLS) * pitch + pad, (i // COLS) * pitch + pad
    atlas.paste(t, (x0, y0))
    h = src.size[1]
    for d in range(1, pad + 1):  # borda duplicada (evita costura no filtro): repete as bordas da arte útil
        for k in range(tile):
            atlas.putpixel((x0 - d, y0 + min(k, h - 1)), t.getpixel((0, min(k, h - 1)))); atlas.putpixel((x0 + tile - 1 + d, y0 + min(k, h - 1)), t.getpixel((tile - 1, min(k, h - 1))))
            atlas.putpixel((x0 + k, y0 - d), t.getpixel((k, 0))); atlas.putpixel((x0 + k, y0 + h - 1 + d), t.getpixel((k, h - 1)))


def build(out: str, tile: int, pad: int, normals_out: str | None = None) -> None:
    pitch = tile + 2 * pad
    rows = math.ceil(len(CFG['tiles']) / COLS)
    atlas = Image.new('RGBA', (COLS * pitch, rows * pitch), (0, 0, 0, 0))
    nat = Image.new('RGBA', (COLS * pitch, rows * pitch), (128, 128, 255, 255)) if normals_out else None  # fora da arte: normal plana
    for i, name in enumerate(CFG['tiles']):
        src = to_tile(load(name), name, tile)
        put_tile(atlas, src, i, tile, pad, pitch)
        if nat is not None:
            put_tile(nat, normal_tile(src, tile), i, tile, pad, pitch)
    atlas.save(out, 'WEBP', lossless=True, method=6)
    print(out, atlas.size, len(CFG['tiles']), 'tiles de', tile, 'px')
    if nat is not None:
        nat.save(normals_out, 'WEBP', lossless=True, method=6)
        print(normals_out, nat.size, 'mapa de normais (ADR 0233)')


def main() -> None:
    for out, tile, pad in VARIANTS:
        build(out, tile, pad, NORMALS if tile == CFG['tile'] * 2 else None)


if __name__ == '__main__':
    main()

