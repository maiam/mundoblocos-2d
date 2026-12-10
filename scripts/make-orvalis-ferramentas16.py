#!/usr/bin/env python3
"""Ícones originais de 16 x 16 das ferramentas, armas e do arco (ADR 0195).

Estilo único, desenhado por regra (nada copiado de outro jogo):
- diagonal de 45 graus, cabeça no canto superior direito, cabo no canto inferior esquerdo;
- cada material tem uma rampa de 4 tons (sombra, base, luz, brilho); luz vinda de cima à esquerda;
- o tom de cada pixel vem da vizinhança (borda de cima/esquerda = luz, de baixo/direita = sombra);
- contorno escuro de 1 px em volta da forma; o cabo de madeira é o mesmo em todas as ferramentas.

Uso: python3 scripts/make-orvalis-ferramentas16.py [pasta-de-saida]   (padrão: assets-src/titan/arte16)
     python3 scripts/make-orvalis-ferramentas16.py --amostra pasta     (folha ampliada para conferir)
Nunca edite os PNGs gerados à mão: mude este script e rode de novo.
"""
import math
import os
import sys

from PIL import Image

N = 16
OUTLINE = (38, 27, 22, 255)

# rampa por material: (sombra, base, luz, brilho)
MAT = {
    'madeira': [(88, 56, 30), (125, 82, 43), (163, 112, 62), (198, 150, 92)],
    'pedra': [(70, 76, 90), (107, 114, 128), (146, 154, 168), (190, 197, 208)],
    'cobre': [(120, 56, 30), (176, 88, 44), (222, 132, 68), (250, 190, 120)],
    'ferro': [(86, 92, 104), (140, 148, 160), (190, 198, 208), (232, 238, 244)],
    'ouro': [(150, 100, 16), (214, 164, 30), (250, 214, 70), (255, 244, 160)],
    'diamante': [(30, 120, 140), (70, 190, 205), (130, 235, 240), (220, 255, 255)],
    'tabua': [(140, 100, 58), (186, 140, 84), (218, 176, 112), (240, 208, 150)],
    'corda': [(170, 160, 135), (214, 205, 176), (240, 234, 212), (255, 252, 240)],
    'pena': [(150, 60, 56), (196, 82, 76), (228, 120, 110), (248, 170, 160)],
}


class Canvas:
    def __init__(self):
        self.cells = {}  # (x, y) -> (material, tom fixo ou None)

    def put(self, x, y, mat, tone=None):
        if 0 <= x < N and 0 <= y < N:
            self.cells[(x, y)] = (mat, tone)

    def line(self, x0, y0, x1, y1, mat, thick=1, tone=None):
        steps = max(abs(x1 - x0), abs(y1 - y0))
        for i in range(steps + 1):
            t = i / steps if steps else 0
            x = round(x0 + (x1 - x0) * t)
            y = round(y0 + (y1 - y0) * t)
            self.put(x, y, mat, tone)
            if thick == 2:
                self.put(x + 1, y, mat, tone)

    def render(self):
        img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
        px = img.load()
        filled = set(self.cells)
        for (x, y), (mat, tone) in self.cells.items():
            if tone is None:
                up = (x, y - 1) not in filled or self.cells[(x, y - 1)][0] != mat
                left = (x - 1, y) not in filled or self.cells[(x - 1, y)][0] != mat
                down = (x, y + 1) not in filled or self.cells[(x, y + 1)][0] != mat
                right = (x + 1, y) not in filled or self.cells[(x + 1, y)][0] != mat
                tone = 1
                if (up or left) and not (down or right):
                    tone = 2
                elif (down or right) and not (up or left):
                    tone = 0
            px[x, y] = MAT[mat][tone] + (255,)
        for x in range(N):
            for y in range(N):
                if (x, y) in filled:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if (x + dx, y + dy) in filled:
                        px[x, y] = OUTLINE
                        break
        return img


def cabo(c, x0=2, y0=13, x1=9, y1=6):
    """Cabo de madeira comum a todas as ferramentas (2 px de largura na diagonal)."""
    c.line(x0, y0, x1, y1, 'madeira', thick=2)


def arco_cabeca(c, mat, cx=9.0, cy=7.0, half=6.0, bow=2.6):
    """Crescente da picareta: perpendicular ao cabo, curvado para o canto superior direito."""
    k = math.sqrt(0.5)
    for i in range(0, 241):
        t = -half + 2 * half * i / 240
        w = 1 - (t / half) ** 2
        x = cx + t * k + bow * w * k
        y = cy + t * k - bow * w * k
        c.put(round(x), round(y), mat)
        c.put(round(x) + 1, round(y), mat)
        if abs(t) < half * 0.55:
            c.put(round(x), round(y) + 1, mat)


def picareta(mat):
    c = Canvas()
    cabo(c, 2, 14, 9, 7)
    arco_cabeca(c, mat)
    return c.render()


def espada(mat):
    c = Canvas()
    # lâmina larga (3 px), do punho até a ponta em (14, 1)
    for i in range(0, 8):
        x, y = 6 + i, 9 - i
        c.put(x, y, mat)
        c.put(x + 1, y, mat)
        if i < 7:
            c.put(x - 1, y, mat) if i > 0 else None
            c.put(x, y + 1, mat) if i > 0 else None
    c.put(14, 1, mat)
    # guarda cruzada escura
    c.line(3, 8, 8, 13, 'madeira', thick=1, tone=1)
    c.line(4, 8, 8, 12, 'madeira', thick=1, tone=0)
    # empunhadura e pomo
    c.line(3, 12, 6, 9, 'madeira', thick=1, tone=0)
    c.put(2, 13, 'madeira', 1)
    c.put(1, 14, 'madeira', 2)
    return c.render()


def arco():
    c = Canvas()
    cx, cy, r = 12.0, 12.0, 10.0
    for y in range(N):
        for x in range(N):
            d = math.hypot(x - cx, y - cy)
            ang = math.degrees(math.atan2(y - cy, x - cx))
            if abs(d - r) <= 0.75 and -178 <= ang <= -92:
                c.put(x, y, 'madeira')
    c.line(2, 12, 12, 2, 'corda', thick=1, tone=1)
    return c.render()


def flecha():
    c = Canvas()
    c.line(2, 13, 12, 3, 'madeira', thick=1, tone=1)
    for p in ((12, 3), (13, 2), (14, 1), (13, 3), (12, 2), (14, 2), (13, 1)):
        c.put(p[0], p[1], 'pedra')
    # penas na cauda
    for p in ((1, 12), (2, 12), (1, 13), (3, 14), (3, 13), (2, 14)):
        c.put(p[0], p[1], 'pena')
    return c.render()


def gume(c, mat, rows, borda=None):
    """Preenche linhas {y: (x0, x1)}; `borda` ('esq'/'dir') deixa o fio com o tom de brilho."""
    for y, (x0, x1) in rows.items():
        for x in range(x0, x1 + 1):
            tone = 3 if (borda == 'esq' and x == x0) or (borda == 'dir' and x == x1) else None
            c.put(x, y, mat, tone)


def machado(mat):
    c = Canvas()
    cabo(c, 2, 14, 10, 6)
    gume(c, mat, {2: (9, 12), 3: (7, 13), 4: (6, 13), 5: (6, 12), 6: (6, 9), 7: (7, 8)}, 'esq')
    return c.render()


def pa(mat):
    c = Canvas()
    cabo(c, 2, 14, 9, 7)
    ax, ay, bx, by = 8.5, 7.5, 14.0, 2.0
    L = math.hypot(bx - ax, by - ay)
    for y in range(N):
        for x in range(N):
            s_ = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L)
            d = abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / L
            if 0.05 <= s_ <= 1.0 and d <= 2.7 * math.sqrt(max(0.0, 1 - ((s_ - 0.55) / 0.5) ** 2)):
                c.put(x, y, mat)
    return c.render()


def enxada(mat):
    c = Canvas()
    cabo(c, 2, 14, 11, 5)
    gume(c, mat, {2: (7, 13), 3: (7, 13), 4: (7, 9), 5: (7, 8), 6: (7, 8)}, 'esq')
    return c.render()


def clava():
    c = Canvas()
    cabo(c, 2, 14, 8, 8)
    cx, cy = 11.0, 4.5
    for y in range(N):
        for x in range(N):
            u = ((x - cx) + (y - cy) * -1) / math.sqrt(2)  # ao longo do cabo
            v = ((x - cx) + (y - cy)) / math.sqrt(2)  # de través
            if (u / 5.0) ** 2 + (v / 3.4) ** 2 <= 1.0:
                c.put(x, y, 'tabua')
    for p_ in ((10, 4), (12, 3), (11, 6), (13, 5)):
        c.put(p_[0], p_[1], 'madeira', 0)  # nós da madeira
    return c.render()


# Armaduras (ADR 0231): silhuetas em máscara de 16 x 16 ('#' = metal, '+' = detalhe mais claro, '-' = detalhe mais escuro), no mesmo estilo dos demais ícones.
PECAS = {
    'capacete': [
        '................', '................', '................', '....########....', '...##########...', '..############..',
        '..############..', '..############..', '..##++####++##..', '..##--####--##..', '..##........##..', '..##........##..',
        '................', '................', '................', '................'],
    'peitoral': [
        '................', '..###......###..', '.####......####.', '.#####....#####.', '.##############.', '..############..',
        '..###++++++###..', '..############..', '..############..', '..############..', '..####------##..', '..############..',
        '..############..', '..############..', '................', '................'],
    'calcas': [
        '................', '................', '..############..', '..############..', '..####++++####..', '..####....####..',
        '..####....####..', '..####....####..', '..####....####..', '..####....####..', '..####....####..', '..####....####..',
        '..####....####..', '..####....####..', '................', '................'],
    'botas': [
        '................', '................', '................', '................', '................', '...####..####...',
        '...####..####...', '...####..####...', '...####..####...', '...####..####...', '..#####..#####..', '.######..######.',
        '.######..######.', '................', '................', '................'],
}


def peca(nome, mat):
    c = Canvas()
    for y, row in enumerate(PECAS[nome]):
        for x, ch in enumerate(row):
            if ch == '#':
                c.put(x, y, mat)
            elif ch == '+':
                c.put(x, y, mat, 3)
            elif ch == '-':
                c.put(x, y, mat, 0)
    return c.render()


def todos():
    """nome do arquivo (sem `orvalis_` e `_v2_16x16.png`) -> imagem."""
    d = {}
    for nome, f in (('picareta', picareta), ('machado', machado), ('pa', pa), ('enxada', enxada)):
        d[f'{nome}_madeira'] = f('tabua')
        d[f'{nome}_pedra'] = f('pedra')
    for nome, f in (('picareta', picareta), ('machado', machado), ('pa', pa), ('enxada', enxada)):
        d[f'{nome}_cobre'] = f('cobre')
        d[f'{nome}_ferro'] = f('ferro')
    for nome, fn in (('picareta', picareta), ('machado', machado), ('pa', pa), ('enxada', enxada)):
        d[f'{nome}_ouro'] = fn('ouro')
        d[f'{nome}_diamante'] = fn('diamante')
    d['espada_ouro'] = espada('ouro')
    d['espada_diamante'] = espada('diamante')
    d['espada_cobre'] = espada('cobre')
    d['espada_ferro'] = espada('ferro')
    d['espada_madeira'] = espada('tabua')
    d['espada_pedra'] = espada('pedra')
    d['clava_madeira'] = clava()
    for mat in ('cobre', 'ferro', 'ouro', 'diamante'):
        for nome in PECAS:
            d[f'{nome}_{mat}'] = peca(nome, mat)
    d['arco'] = arco()
    d['flecha'] = flecha()
    return d


def main():
    args = sys.argv[1:]
    if args and args[0] == '--amostra':
        out = args[1]
        os.makedirs(out, exist_ok=True)
        icons = todos()
        z = 10
        cols = 7
        rows = (len(icons) + cols - 1) // cols
        sheet = Image.new('RGBA', (cols * (N * z + 16), rows * (N * z + 16)), (80, 105, 80, 255))
        for i, im in enumerate(icons.values()):
            sheet.alpha_composite(im.resize((N * z, N * z), Image.NEAREST), ((i % cols) * (N * z + 16) + 8, (i // cols) * (N * z + 16) + 8))
        sheet.save(os.path.join(out, 'amostra.png'))
        return
    out = args[0] if args else 'assets-src/titan/arte16'
    for name, im in todos().items():
        im.save(os.path.join(out, f'orvalis_{name}_v2_16x16.png'))


if __name__ == '__main__':
    main()
