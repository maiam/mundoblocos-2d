"""Porta e Alçapão de madeira do Orvalis em voxel (ADR 0141, arte refeita em 16 px pela ADR 0225): textura e modelos 3D de carvalho, cerejeira e bétula, **desenhados aqui** (sem arquivo de entrada).

A porta é **16 × 32 px** (1 × 2 m, a mesma densidade de 16 px por metro dos blocos); o alçapão, 16 × 16. As cores são as das tábuas v2 (`make-orvalis-tabuas.py`): junta, corpo escuro, corpo médio e brilho.
Saídas  : src/assets/titan-porta-madeira.webp   192 × 32 (por madeira, 4 tiles de 16 × 32: frente | verso | borda (3 px úteis) | alçapão (face 16 × 16 em cima, moldura 16 × 3 embaixo)
          src/assets/titan-porta-madeira.json   {portas: {carvalho, cerejeira, betula}, alcapoes: {<madeira>: {baixo, cima, aberto}}} no formato dos instanciados (`pos`, `nrm`, `uv`, `idx`, `size`)
A porta tem a geometria de `doorModelData` do renderer (1 × 2 × 3/16 m, pivô no centro da base, frente em +Z, dobradiça à esquerda; o mesmo código gira e espelha); o alçapão tem 3 tipos (fechado embaixo, fechado em cima e
aberto de pé rente à borda −Z no giro 0). Nunca edite o `.webp` à mão: mude este script e regenere. Os ícones dos itens (168–173) são de `arte16` (ADR 0198).
Uso: python3 scripts/make-orvalis-porta-madeira.py [--preview arquivo.png]   (precisa do Pillow)
"""
import argparse
import json
import random

from PIL import Image

OUT_TEX, OUT_MODEL = 'src/assets/titan-porta-madeira.webp', 'src/assets/titan-porta-madeira.json'
WOODS = ('carvalho', 'cerejeira', 'betula')
TW, TH = 16, 32  # um tile: 16 px de largura e 32 de altura
TILES, W = 4, 4 * 3 * 16  # tiles por madeira; largura da tira
THICK, H = 3 / 16, 2.0
# (junta, corpo escuro, corpo médio, brilho): os mesmos tons das tábuas v2
PALETTES = {
    'carvalho': [(123, 84, 54), (166, 113, 67), (188, 136, 80), (211, 163, 104)],
    'cerejeira': [(140, 83, 77), (187, 118, 100), (206, 138, 116), (225, 167, 142)],
    'betula': [(162, 139, 103), (200, 177, 136), (215, 195, 157), (236, 216, 179)],
}
IRON = [(92, 92, 100), (150, 150, 158), (205, 205, 212)]  # ferragem: sombra, corpo, brilho


def rect(im, x0, y0, x1, y1, c) -> None:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): im.putpixel((x, y), c + (255,))


def bevel(im, x0, y0, x1, y1, light, dark, fill=None) -> None:
    """Moldura em relevo (luz de cima à esquerda) ou, trocando `light` e `dark`, em baixo-relevo."""
    if fill is not None: rect(im, x0, y0, x1, y1, fill)
    rect(im, x0, y0, x1, y0, light); rect(im, x0, y0, x0, y1, light)
    rect(im, x0, y1, x1, y1, dark); rect(im, x1, y0, x1, y1, dark)
    im.putpixel((x1, y0), dark + (255,)); im.putpixel((x0, y1), dark + (255,))


def riscar(im, pal, seed, box, n, vertical, lens=(2, 3, 3, 4, 5)) -> None:
    """Pincelada (ADR 0233/0235): `n` riscos de 2–5 px (na vertical nas folhas, na horizontal nas tábuas do alçapão) que trocam o tom médio pelo escuro (ou o contrário) só sobre o preenchimento liso, dentro de `box`."""
    rng = random.Random(seed); x0, y0, x1, y1 = box
    for _ in range(n):
        x, y = rng.randrange(x0, x1 + 1), rng.randrange(y0, y1 + 1)
        c = im.getpixel((x, y))[:3]
        if c not in (pal[1], pal[2]): continue
        t = pal[1] if c == pal[2] else pal[2]
        for i in range(rng.choice(lens)):
            xx, yy = (x, y + i) if vertical else (x + i, y)
            if xx <= x1 and yy <= y1 and im.getpixel((xx, yy))[:3] == c: im.putpixel((xx, yy), t + (255,))


def door_face(pal) -> Image.Image:
    """Folha 16 × 32: contorno, moldura em relevo, um painel afundado em cima (2 tábuas) e um embaixo (3 tábuas), maçaneta de ferro do lado da folha."""
    im = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    rect(im, 0, 0, 15, 31, pal[0])
    bevel(im, 1, 1, 14, 30, pal[3], pal[1], pal[2])
    for (y0, y1) in ((3, 13), (18, 28)):  # painéis afundados: sombra em cima e à esquerda, brilho embaixo e à direita
        bevel(im, 3, y0, 12, y1, pal[1], pal[3], pal[1])
        for x in (7,) if y0 == 3 else (6, 9): rect(im, x, y0 + 1, x, y1 - 1, pal[0])  # juntas das tábuas
    rect(im, 3, 15, 12, 16, pal[2]); rect(im, 3, 14, 12, 14, pal[1]); rect(im, 3, 17, 12, 17, pal[1])  # travessa do meio
    riscar(im, pal, 61, (3, 3, 12, 28), 22, True)  # pincelada nos painéis e na travessa (a maçaneta vem depois)
    rect(im, 11, 15, 12, 16, IRON[1]); im.putpixel((11, 15), IRON[2] + (255,)); rect(im, 12, 16, 12, 16, IRON[0])  # maçaneta
    return im


def door_edge(pal) -> Image.Image:
    """Borda da folha (3 px úteis, colunas 0–2): miolo claro entre duas faixas escuras; juntas a cada 8 linhas e dobradiças de ferro."""
    im = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    for y in range(TH):
        im.putpixel((0, y), pal[1] + (255,)); im.putpixel((1, y), pal[2] + (255,)); im.putpixel((2, y), pal[1] + (255,))
        if y % 8 == 7: rect(im, 0, y, 2, y, pal[0])
    for y in (3, 4, 27, 28): rect(im, 0, y, 2, y, IRON[1]); im.putpixel((0, y), IRON[0] + (255,))
    return im


def trap_face(pal) -> Image.Image:
    """Alçapão: face 16 × 16 em cima do tile (contorno, moldura, 4 tábuas horizontais, duas travessas e dobradiças de ferro) e, embaixo (linhas 16–18), a moldura fina 16 × 3 das laterais."""
    im = Image.new('RGBA', (TW, TH), (0, 0, 0, 0))
    rect(im, 0, 0, 15, 15, pal[0])
    bevel(im, 1, 1, 14, 14, pal[3], pal[1], pal[2])
    for y in (5, 9): rect(im, 2, y, 13, y, pal[1])  # juntas das tábuas
    for x in (3, 12): bevel(im, x - 1, 2, x, 13, pal[3], pal[0], pal[2])  # travessas verticais
    for x in (3, 12): rect(im, x - 1, 2, x, 3, IRON[1]); rect(im, x - 1, 3, x - 1, 3, IRON[0])  # dobradiças de ferro (lado de cima)
    riscar(im, pal, 62, (2, 2, 13, 13), 14, False)  # pincelada nas tábuas
    rect(im, 7, 12, 8, 13, IRON[1]); rect(im, 7, 13, 8, 13, IRON[0]); im.putpixel((7, 12), IRON[2] + (255,))  # argola
    for y, c in zip((16, 17, 18), (pal[3], pal[2], pal[1])): rect(im, 0, y, 15, y, c)
    return im


def tile_boxes() -> dict:
    return {'frente': (0, 0, 16, 32), 'verso': (0, 0, 16, 32), 'borda': (0, 0, 3, 32), 'alcapao': (0, 0, 16, 16), 'alc_borda': (0, 16, 16, 19)}


class Quads:
    def __init__(self) -> None:
        self.pos, self.nrm, self.uv, self.idx = [], [], [], []

    def quad(self, p, n, t) -> None:
        b = len(self.pos) // 3
        for (x, y, z), (u, v) in zip(p, t):
            self.pos += [round(x, 4), round(y, 4), round(z, 4)]
            self.nrm += list(n)
            self.uv += [round(u, 5), round(v, 5)]
        self.idx += [b, b + 1, b + 2, b, b + 2, b + 3]

    def out(self, size) -> dict:
        return {'size': size, 'pos': self.pos, 'nrm': self.nrm, 'uv': self.uv, 'idx': self.idx}


def tex(wi: int, tile: int, u: float, v: float, box=(0, 0, TW, TH)) -> tuple:
    """(u, v) 0–1 dentro da caixa útil `box` (px) do tile `tile` da madeira `wi`, levado à tira inteira; recuo de 1/100 de texel."""
    x0, y0, x1, y1 = box
    px, py = x0 + (x1 - x0) * min(max(u, 0), 1), y0 + (y1 - y0) * min(max(v, 0), 1)
    px = min(max(px, x0 + 0.01), x1 - 0.01)
    py = min(max(py, y0 + 0.01), y1 - 0.01)
    return ((wi * TILES + tile) * TW + px) / W, py / TH


def door(wi: int, w: str) -> dict:
    h, d = 0.5, THICK / 2
    bx = tile_boxes(); fb, sb, bb = bx['frente'], bx['verso'], bx['borda']
    q = Quads()
    P = lambda tile, u, v, box: tex(wi, tile, u, v, box)
    q.quad([(-h, 0, d), (h, 0, d), (h, H, d), (-h, H, d)], (0, 0, 1), [P(0, 0, 1, fb), P(0, 1, 1, fb), P(0, 1, 0, fb), P(0, 0, 0, fb)])  # frente
    q.quad([(h, 0, -d), (-h, 0, -d), (-h, H, -d), (h, H, -d)], (0, 0, -1), [P(1, 1, 1, sb), P(1, 0, 1, sb), P(1, 0, 0, sb), P(1, 1, 0, sb)])  # verso
    q.quad([(-h, 0, -d), (-h, 0, d), (-h, H, d), (-h, H, -d)], (-1, 0, 0), [P(2, 0, 1, bb), P(2, 1, 1, bb), P(2, 1, 0, bb), P(2, 0, 0, bb)])  # lados: a borda de 3 px
    q.quad([(h, 0, d), (h, 0, -d), (h, H, -d), (h, H, d)], (1, 0, 0), [P(2, 0, 1, bb), P(2, 1, 1, bb), P(2, 1, 0, bb), P(2, 0, 0, bb)])
    q.quad([(-h, H, d), (h, H, d), (h, H, -d), (-h, H, -d)], (0, 1, 0), [P(2, 0, 0.02, bb), P(2, 1, 0.02, bb), P(2, 1, 0.06, bb), P(2, 0, 0.06, bb)])  # topo e base: um trecho da borda
    q.quad([(-h, 0, -d), (h, 0, -d), (h, 0, d), (-h, 0, d)], (0, -1, 0), [P(2, 0, 0.02, bb), P(2, 1, 0.02, bb), P(2, 1, 0.06, bb), P(2, 0, 0.06, bb)])
    return q.out([1, H, THICK])


def plate(wi: int, y0: float, y1: float, z0: float, z1: float) -> dict:
    """Placa do alçapão (x de −0,5 a 0,5): faces grandes com o tile inteiro e as finas com a faixa da moldura (3 px)."""
    x0, x1 = -0.5, 0.5
    q = Quads()
    Q = lambda u, v, box=tile_boxes()['alcapao']: tex(wi, 3, u, v, box)
    edge = tile_boxes()['alc_borda']
    big_y = (y1 - y0) < (z1 - z0)  # placa deitada: as faces grandes são o topo e a base
    if big_y:
        q.quad([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], (0, 1, 0), [Q(0, 1), Q(1, 1), Q(1, 0), Q(0, 0)])
        q.quad([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), [Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)])
    else:
        q.quad([(x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)], (0, 1, 0), [Q(0, 0, edge), Q(1, 0, edge), Q(1, 1, edge), Q(0, 1, edge)])
        q.quad([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), [Q(0, 0, edge), Q(1, 0, edge), Q(1, 1, edge), Q(0, 1, edge)])
    if big_y:
        for p, n in (([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)), ([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1)), ([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0)), ([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0))):
            q.quad(p, n, [Q(0, 1, edge), Q(1, 1, edge), Q(1, 0, edge), Q(0, 0, edge)])
    else:
        q.quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), [Q(0, 1), Q(1, 1), Q(1, 0), Q(0, 0)])
        q.quad([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1), [Q(0, 1), Q(1, 1), Q(1, 0), Q(0, 0)])
        for p, n in (([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0)), ([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0))):
            q.quad(p, n, [Q(0, 1, edge), Q(1, 1, edge), Q(1, 0, edge), Q(0, 0, edge)])
    return q.out([1, y1 - y0, z1 - z0])


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument('--preview', default=None)
    a = ap.parse_args()
    strip = Image.new('RGBA', (W, TH), (0, 0, 0, 0))
    for wi, w in enumerate(WOODS):
        pal = PALETTES[w]; face = door_face(pal)
        for ti, im in enumerate((face, face, door_edge(pal), trap_face(pal))): strip.paste(im, ((wi * TILES + ti) * TW, 0))
    strip.save(OUT_TEX, lossless=True, quality=100, method=6)
    models = {'portas': {w: door(i, w) for i, w in enumerate(WOODS)}, 'alcapoes': {}}
    for i, w in enumerate(WOODS):
        models['alcapoes'][w] = {'baixo': plate(i, 0, THICK, -0.5, 0.5), 'cima': plate(i, 1 - THICK, 1, -0.5, 0.5), 'aberto': plate(i, 0, 1, -0.5, -0.5 + THICK)}
    json.dump(models, open(OUT_MODEL, 'w'), separators=(',', ':'))
    if a.preview:
        pv = strip.resize((W * 6, TH * 6), Image.NEAREST); bg = Image.new('RGBA', pv.size, (60, 60, 60, 255)); bg.alpha_composite(pv); bg.save(a.preview)
    print(OUT_TEX, OUT_MODEL)


if __name__ == '__main__':
    main()
