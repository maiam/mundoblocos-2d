#!/usr/bin/env python3
"""Ícones originais de 16 x 16 dos itens que ainda vinham em 32 px (ADR 0198): haste, argila, tijolo, plantas, botes,
cercas, portões, portas, alçapões, fogueira, camas e baús. Mesma direção de arte de `make-orvalis-ferramentas16.py`
(rampa de 4 tons por material, luz de cima à esquerda, contorno de 1 px, nada copiado de outro jogo); usa o `Canvas` dele.

Uso: python3 scripts/make-orvalis-itens16.py [pasta-de-saida]   (padrão: assets-src/titan/arte16)
     python3 scripts/make-orvalis-itens16.py --amostra pasta     (folha ampliada para conferir)
Nunca edite os PNGs gerados à mão: mude este script e rode de novo.
"""
import importlib.util
import math
import os
import sys

from PIL import Image

_spec = importlib.util.spec_from_file_location('ferr16', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-orvalis-ferramentas16.py'))
F = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(F)
N = F.N

F.MAT.update({
    'diamante': [(30, 120, 140), (70, 190, 205), (130, 235, 240), (220, 255, 255)],
    'cere': [(150, 84, 84), (196, 118, 112), (224, 152, 144), (244, 190, 182)],
    'cereE': [(100, 52, 56), (140, 76, 76), (172, 104, 100), (204, 140, 134)],
    'betu': [(170, 160, 138), (214, 204, 178), (238, 230, 208), (252, 248, 236)],
    'betuE': [(120, 108, 88), (158, 146, 122), (190, 178, 152), (220, 210, 186)],
    'argila': [(62, 72, 92), (92, 106, 128), (124, 140, 162), (160, 176, 196)],
    'tijolo': [(110, 48, 40), (160, 74, 58), (196, 104, 84), (226, 140, 116)],
    'massa': [(120, 116, 110), (164, 160, 152), (196, 192, 184), (224, 220, 212)],
    'trigo': [(150, 110, 40), (206, 160, 60), (240, 204, 96), (255, 232, 150)],
    'folha': [(46, 90, 40), (72, 138, 56), (110, 176, 80), (160, 210, 120)],
    'cenoura': [(170, 70, 24), (224, 112, 40), (250, 150, 64), (255, 190, 110)],
    'batata': [(120, 84, 48), (170, 126, 76), (204, 160, 104), (228, 194, 140)],
    'tomate': [(140, 30, 30), (204, 52, 44), (232, 90, 76), (250, 140, 126)],
    'la': [(170, 176, 190), (214, 220, 232), (240, 244, 250), (255, 255, 255)],
    'agua': [(30, 80, 150), (50, 120, 200), (86, 160, 230), (150, 200, 245)],
    'leite': [(200, 204, 214), (230, 232, 238), (248, 248, 250), (255, 255, 255)],
    'folhaC': [(166, 78, 112), (214, 120, 152), (240, 162, 190), (255, 206, 222)],
    'folhaB': [(88, 124, 44), (130, 170, 62), (172, 206, 96), (214, 232, 142)],
    'maca': [(120, 24, 28), (186, 40, 40), (226, 72, 62), (248, 132, 116)],
    'fio': [(150, 150, 156), (196, 196, 204), (226, 226, 232), (250, 250, 252)],
    'olhoA': [(70, 10, 24), (130, 18, 40), (176, 36, 56), (224, 90, 100)],
    'carneH': [(104, 52, 44), (150, 78, 64), (192, 108, 88), (228, 150, 128)],
    'carneT': [(120, 84, 92), (170, 124, 132), (206, 160, 166), (236, 196, 200)],
    'carneHA': [(70, 34, 24), (110, 56, 38), (150, 86, 54), (196, 128, 84)],
    'carneTA': [(84, 56, 52), (128, 88, 78), (170, 122, 104), (210, 164, 140)],
    'fogo': [(180, 50, 20), (236, 110, 30), (255, 170, 50), (255, 235, 130)],
})

# madeira (claro, escuro) de cada espécie: o carvalho usa a tábua e a madeira do cabo das ferramentas
WOODS = {'carvalho': ('tabua', 'madeira'), 'cerejeira': ('cere', 'cereE'), 'betula': ('betu', 'betuE')}


class C(F.Canvas):
    def rect(self, x0, y0, x1, y1, mat, tone=None):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, mat, tone)

    def ellipse(self, cx, cy, rx, ry, mat, tone=None):
        for y in range(N):
            for x in range(N):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.put(x, y, mat, tone)

    def rows(self, table, mat, tone=None):
        """Linhas {y: (x0, x1)}."""
        for y, (x0, x1) in table.items():
            self.rect(x0, y, x1, y, mat, tone)

    def taper(self, x0, y0, x1, y1, r0, r1, mat, tone=None):
        """Linha grossa que muda de raio (r0 em (x0, y0), r1 em (x1, y1))."""
        steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 2)
        for i in range(steps + 1):
            t = i / steps
            x, y, r = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t
            for yy in range(N):
                for xx in range(N):
                    if math.hypot(xx - x, yy - y) <= r:
                        self.put(xx, yy, mat, tone)


def haste():
    c = C()
    c.line(2, 14, 13, 3, 'madeira', thick=2)
    c.put(7, 9, 'madeira', 0)
    c.put(10, 6, 'madeira', 3)
    return c.render()


# cogumelos (arte pedida pelo dono; sem regra no jogo ainda): vermelho e azul; chapéu em meia-elipse, pé creme, pintas claras; usados também por `make-orvalis-cogumelos.py` (planta no mundo)
F.MAT.update({
    'cogV': [(104, 16, 28), (170, 32, 40), (220, 58, 54), (248, 116, 100)],
    'cogA': [(22, 44, 112), (44, 92, 192), (86, 148, 236), (168, 206, 255)],
    'cogPe': [(150, 130, 100), (206, 186, 148), (236, 222, 190), (252, 244, 222)],
    'cogPV': [(210, 204, 200), (240, 236, 232), (252, 250, 248), (255, 255, 255)],
    'cogPA': [(150, 200, 226), (196, 232, 250), (226, 246, 255), (255, 255, 255)],
})


def cogumelo_em(c, cor, cx, base, larg, alto, pe_h, pintas):
    """Um cogumelo: pé de 2 px (3 se largo), chapéu em meia-elipse de `larg` × `alto` px; `pintas` = deslocamentos (dx, dy) do centro do chapéu."""
    chapeu, pinta = ('cogV', 'cogPV') if cor == 'vermelho' else ('cogA', 'cogPA')
    topo = base - pe_h
    pw = 3 if larg >= 8 else 2
    c.rect(cx - pw // 2, topo, cx - pw // 2 + pw - 1, base, 'cogPe')
    for y in range(N):
        for x in range(N):
            if y <= topo and ((x - cx) / (larg / 2)) ** 2 + ((y - topo) / alto) ** 2 <= 1.0:
                c.put(x, y, chapeu)
    for dx, dy in pintas:
        c.put(cx + dx, topo - 1 - dy, pinta, 2)


def cogumelo(cor):
    """Ícone do item: dois cogumelos, o grande à esquerda e o pequeno à direita."""
    c = C()
    cogumelo_em(c, cor, 6, 14, 10, 5, 4, [(-2, 0), (1, 2), (3, 0)])
    cogumelo_em(c, cor, 12, 14, 6, 3, 3, [(0, 1)])
    return c.render()


# muda de árvore (ADR 0215): haste fina com copa; folhagem e caule por espécie (carvalho verde-escuro, cerejeira rosa, bétula verde-claro e tronco claro)
MUDAS = {'carvalho': ('folha', 'madeira'), 'cerejeira': ('folhaC', 'cereE'), 'betula': ('folhaB', 'betu')}


def muda(especie):
    """Broto fino: caule fino e poucos tufos de folhas com vãos entre eles (não uma árvore pequena)."""
    leaf, stem = MUDAS[especie]
    c = C()
    c.line(8, 15, 8, 6, stem, tone=1)  # caule
    c.put(7, 15, stem, 0); c.put(9, 15, stem, 0)  # pé
    if especie == 'betula':  # tufos pequenos e altos, caule claro com marcas
        c.put(8, 12, 'madeira', 0); c.put(8, 9, 'madeira', 0)
        c.ellipse(8, 3.6, 2.0, 2.6, leaf)
        c.ellipse(5, 7, 1.7, 1.3, leaf); c.ellipse(11, 9, 1.7, 1.3, leaf)
        c.put(8, 2, leaf, 3); c.put(5, 6, leaf, 3)
    elif especie == 'cerejeira':  # tufos rosados, com flores claras
        c.ellipse(8, 4.2, 2.8, 2.0, leaf)
        c.ellipse(5, 7.6, 2.4, 1.6, leaf); c.ellipse(11, 8.6, 2.4, 1.6, leaf)
        for p_ in ((7, 3), (10, 5), (4, 7), (12, 8)):
            c.put(p_[0], p_[1], leaf, 3)
    else:  # carvalho: folhas largas de verde-escuro
        c.ellipse(8, 4.4, 2.6, 2.4, leaf)
        c.ellipse(4.4, 8, 2.2, 1.6, leaf); c.ellipse(11.6, 9, 2.2, 1.6, leaf)
        c.line(8, 10, 6, 8, stem, tone=1); c.line(8, 11, 10, 9, stem, tone=1)
        c.put(7, 3, leaf, 3); c.put(4, 7, leaf, 3); c.put(8, 5, leaf, 0)
    return c.render()


def maca():
    c = C()
    c.ellipse(5.4, 9, 3.4, 4.6, 'maca'); c.ellipse(10.6, 9, 3.4, 4.6, 'maca')  # duas metades arredondadas
    c.rect(5, 6, 10, 12, 'maca')
    c.line(8, 5, 9, 2, 'madeira', tone=1)  # cabo
    c.ellipse(11, 3, 2.2, 1.2, 'folha'); c.put(10, 3, 'folha', 3)
    for p_ in ((5, 8), (5, 9), (6, 7)):
        c.put(p_[0], p_[1], 'maca', 3)  # brilho
    return c.render()


def fio():
    """Fio (espólio das aranhas, ADR 0249): um novelo frouxo de fio claro, laços e pontas soltas."""
    c = C()
    c.ellipse(8, 8.5, 4.6, 3.6, 'fio', 1)
    c.ellipse(8, 8.5, 3.2, 2.2, 'fio', 0)
    c.line(3, 5, 6, 8, 'fio', tone=2); c.line(6, 8, 10, 6, 'fio', tone=2); c.line(10, 6, 13, 10, 'fio', tone=2)
    c.line(4, 11, 8, 8, 'fio', tone=3); c.line(8, 8, 12, 12, 'fio', tone=1)
    c.line(12, 12, 14, 14, 'fio', tone=1); c.line(3, 5, 2, 3, 'fio', tone=1)
    for p_ in ((6, 6), (7, 6), (9, 7)):
        c.put(p_[0], p_[1], 'fio', 3)  # brilho
    return c.render()


def carne(pal):
    """Pedaço de carne crua (ADR 0255): bife irregular com veio mais claro e um osso saindo pelo canto de cima à direita."""
    c = C()
    c.ellipse(7.5, 9, 5.2, 4.0, pal, 1)
    c.ellipse(7.5, 9, 3.8, 2.8, pal, 2)
    c.line(4, 8, 9, 11, pal, tone=3); c.line(5, 10, 8, 12, pal, tone=0)
    c.put(6, 7, pal, 3); c.put(7, 7, pal, 3)
    c.line(10, 6, 13, 3, 'fio', tone=2); c.put(13, 2, 'fio', 3); c.put(14, 3, 'fio', 3); c.put(12, 4, 'fio', 1)
    return c.render()


def olho_aranha():
    """Olho de Aranha (ADR 0249): globo vermelho-escuro com pupila e brilho, um fiapo de nervo."""
    c = C()
    c.ellipse(8, 8, 4.8, 4.8, 'olhoA', 1)
    c.ellipse(8, 8, 3.6, 3.6, 'olhoA', 2)
    c.ellipse(8, 8.5, 1.8, 1.8, 'olhoA', 0)
    c.put(6, 6, 'olhoA', 3); c.put(7, 6, 'olhoA', 3); c.put(6, 7, 'olhoA', 3)
    c.line(12, 12, 14, 14, 'olhoA', tone=0); c.put(14, 14, 'olhoA', 0)
    return c.render()


def bola_argila():
    c = C()
    c.ellipse(8, 8.5, 5.5, 4.6, 'argila')
    for p in ((5, 6), (6, 6), (5, 7), (6, 5)):
        c.put(p[0], p[1], 'argila', 3)
    return c.render()


def tijolo():
    c = C()
    c.rows({4: (5, 14), 5: (4, 13)}, 'tijolo', 3)  # topo
    c.rect(2, 6, 12, 11, 'tijolo')  # frente
    c.rect(13, 5, 14, 10, 'tijolo', 0)  # lateral
    c.put(14, 4, 'tijolo', 2)
    c.rect(3, 8, 11, 8, 'massa', 1)  # junta
    return c.render()


def trigo():
    c = C()
    for x0, x1, top in ((4, 5, 5), (8, 8, 3), (12, 10, 5)):
        c.line(x0, 14, x1, top + 3, 'folha', tone=1)
        c.rect(x1 - 1, top - 1, x1, top + 3, 'trigo')  # espiga
        c.put(x1 - 1, top - 2, 'trigo', 3); c.put(x1, top - 2, 'trigo', 2)
    c.line(3, 12, 13, 12, 'madeira', tone=1)  # amarrilho
    return c.render()


def cenoura():
    c = C()
    c.taper(2.5, 13.5, 10, 6.5, 0.4, 2.6, 'cenoura')
    c.taper(11, 5, 14, 1.5, 0.5, 0.6, 'folha', 1)
    c.taper(11, 5, 12, 1, 0.5, 0.6, 'folha', 2)
    c.taper(11, 5, 15, 3, 0.5, 0.6, 'folha', 1)
    for p in ((6, 10), (8, 9)):
        c.put(p[0], p[1], 'cenoura', 0)
    return c.render()


def batata():
    c = C()
    c.ellipse(8, 9, 5.8, 4.2, 'batata')
    for p in ((6, 8), (10, 10), (8, 11)):
        c.put(p[0], p[1], 'batata', 0)
    for p in ((5, 7), (6, 7)):
        c.put(p[0], p[1], 'batata', 3)
    return c.render()


def tomate():
    c = C()
    c.ellipse(8, 9.2, 5.4, 4.7, 'tomate')
    for p in ((7, 4), (8, 4), (9, 4), (8, 3), (6, 5), (10, 5), (8, 5)):
        c.put(p[0], p[1], 'folha')
    for p in ((5, 8), (5, 9), (6, 8)):
        c.put(p[0], p[1], 'tomate', 3)
    return c.render()


def balde_madeira(agua, leite=False):
    """Balde de Madeira (ADR 0205): aduelas de tábua com dois aros escuros e alça; cheio, mostra a água na boca."""
    c = C()
    c.line(4, 5, 4, 3, 'madeira', tone=0); c.line(11, 5, 11, 3, 'madeira', tone=0); c.rect(5, 2, 10, 2, 'madeira', 0); c.put(4, 2, 'madeira', 0); c.put(11, 2, 'madeira', 0)  # alça
    c.rows({5: (3, 12), 6: (3, 12), 7: (3, 12), 8: (4, 11), 9: (4, 11), 10: (4, 11), 11: (4, 11), 12: (5, 10), 13: (5, 10)}, 'tabua')
    for y in range(6, 14):  # aduelas: faixa clara à esquerda, sombra à direita
        x0, x1 = (3, 12) if y < 8 else ((4, 11) if y < 12 else (5, 10))
        c.put(x0, y, 'tabua', 3); c.put(x1, y, 'tabua', 0)
        for x in range(x0 + 2, x1, 2): c.put(x, y, 'tabua', 1)
    c.rect(3, 5, 12, 5, 'madeira', 1)  # boca
    c.rect(4, 8, 11, 8, 'madeira', 1); c.rect(4, 12, 11, 12, 'madeira', 1)  # aros
    if agua:
        c.rect(4, 5, 11, 5, 'agua', 2); c.put(5, 5, 'agua', 3); c.put(8, 5, 'agua', 3)
    if leite:  # leite (ADR 0208): branco-cremoso na boca
        c.rect(4, 5, 11, 5, 'leite', 1); c.put(5, 5, 'leite', 3); c.put(8, 5, 'leite', 2)
    return c.render()


def bote(w):
    lo, esc = WOODS[w]
    c = C()
    c.rows({8: (1, 14), 9: (2, 13), 10: (3, 12), 11: (5, 10)}, lo)
    c.rect(1, 7, 14, 7, esc, 1)  # borda
    c.rect(1, 5, 2, 6, esc, 1); c.rect(13, 5, 14, 6, esc, 1)  # proa e popa levantadas
    c.rect(6, 5, 9, 6, esc, 1)  # banco
    c.line(13, 3, 9, 8, 'madeira', tone=0)  # remo
    return c.render()


def cerca(w):
    lo, esc = WOODS[w]
    c = C()
    c.rect(2, 2, 3, 13, esc); c.rect(12, 2, 13, 13, esc)
    c.rect(2, 1, 3, 1, lo, 3); c.rect(12, 1, 13, 1, lo, 3)
    c.rect(4, 4, 11, 5, lo); c.rect(4, 9, 11, 10, lo)
    return c.render()


def portao(w):
    lo, esc = WOODS[w]
    c = C()
    c.rect(1, 2, 2, 13, esc); c.rect(13, 2, 14, 13, esc)
    c.rect(1, 1, 2, 1, lo, 3); c.rect(13, 1, 14, 1, lo, 3)
    c.rect(3, 4, 12, 5, lo); c.rect(3, 10, 12, 11, lo)
    c.rect(3, 6, 4, 9, lo); c.rect(11, 6, 12, 9, lo)
    c.line(5, 9, 10, 6, esc, tone=1)
    return c.render()


def porta(w):
    lo, esc = WOODS[w]
    c = C()
    c.rect(3, 1, 12, 14, esc)
    c.rect(4, 2, 11, 13, lo)
    c.rect(5, 3, 10, 6, esc, 1); c.rect(5, 8, 10, 12, esc, 1)
    c.rect(5, 3, 10, 3, esc, 0); c.rect(5, 8, 10, 8, esc, 0)
    c.put(10, 7, 'cobre', 2)
    return c.render()


def alcapao(w):
    lo, esc = WOODS[w]
    c = C()
    c.rect(2, 2, 13, 13, esc)
    for i, x in enumerate((4, 6, 8, 10)):
        c.rect(x, 4, x + 1, 11, lo, 2 if i % 2 == 0 else 1)
    c.put(3, 4, 'cobre', 2); c.put(3, 11, 'cobre', 2)
    c.put(12, 7, 'cobre', 2); c.put(12, 8, 'cobre', 2)
    return c.render()


def fogueira():
    """Fogueira (item 176; ADR 0202, par do modelo 3D): cama de cinzas, pilha de toras em "#" e a chama da mesma rampa."""
    c = C()
    c.rect(1, 13, 14, 14, 'massa', 1); c.rect(2, 13, 13, 13, 'massa', 2)  # cinzas
    c.rect(1, 11, 14, 12, 'madeira'); c.rect(1, 11, 14, 11, 'madeira', 2)  # toras da frente
    c.rect(3, 9, 4, 10, 'madeira', 1); c.rect(11, 9, 12, 10, 'madeira', 1)  # toras cruzadas por cima (pontas)
    c.rect(1, 12, 2, 12, 'madeira', 0); c.rect(13, 12, 14, 12, 'madeira', 0)
    c.rows({2: (8, 8), 3: (7, 8), 4: (7, 9), 5: (6, 9), 6: (5, 10), 7: (5, 10), 8: (5, 10), 9: (6, 9)}, 'fogo', 1)
    c.rows({5: (7, 8), 6: (7, 9), 7: (6, 9), 8: (6, 9)}, 'fogo', 2)
    c.rows({7: (7, 8), 8: (7, 8)}, 'fogo', 3)
    return c.render()


def tocha():
    """Tocha em pé (item 85; ADR 0202, par do modelo 3D): graveto fino com a ponta em brasa e a chama da mesma rampa da fogueira."""
    c = C()
    c.rect(7, 8, 8, 14, 'madeira'); c.rect(7, 8, 7, 14, 'madeira', 2)  # graveto, luz à esquerda
    c.rect(7, 7, 8, 8, 'fogo', 0)  # ponta em brasa
    c.rows({1: (7, 8), 2: (7, 8), 3: (6, 9), 4: (6, 9), 5: (6, 9), 6: (6, 9)}, 'fogo', 1)
    c.rows({2: (7, 8), 3: (7, 8), 4: (7, 8), 5: (7, 8)}, 'fogo', 2)
    c.rows({4: (7, 8), 5: (7, 8)}, 'fogo', 3)
    return c.render()


def cama(w, cor):
    lo, esc = WOODS[w]
    c = C()
    c.rect(1, 9, 14, 12, lo)  # base
    c.rect(1, 4, 3, 12, esc)  # cabeceira
    c.rect(4, 6, 14, 9, cor)  # colchão
    c.rect(4, 5, 7, 7, 'la', 3)  # travesseiro
    c.rect(14, 8, 14, 12, esc)  # peseira
    return c.render()


def bau(w):
    lo, esc = WOODS[w]
    c = C()
    c.rect(2, 7, 13, 13, lo)  # corpo
    c.rect(2, 3, 13, 7, esc if w == 'carvalho' else lo, 2 if w != 'carvalho' else None)  # tampa
    c.rect(2, 7, 13, 7, esc, 0)
    c.rect(3, 3, 3, 13, esc, 0); c.rect(12, 3, 12, 13, esc, 0)  # cintas
    c.rect(7, 6, 8, 9, 'cobre')  # fecho
    return c.render()


def bruto(mat):
    """Pepita de metal bruto: pedra cinza com veios do metal."""
    c = C()
    c.ellipse(8, 8.5, 5.6, 4.6, 'pedra')
    for p in ((5, 6), (6, 6), (5, 7)):
        c.put(p[0], p[1], 'pedra', 3)
    for p in ((7, 8), (8, 8), (9, 8), (8, 9), (10, 10), (6, 10), (9, 6)):
        c.put(p[0], p[1], mat, 2)
    for p in ((8, 8), (10, 10)):
        c.put(p[0], p[1], mat, 3)
    return c.render()


def lingote(mat):
    c = C()
    c.rows({5: (5, 14), 6: (4, 13)}, mat, 3)  # topo
    c.rect(2, 7, 12, 11, mat)  # frente
    c.rect(13, 6, 14, 10, mat, 0)  # lateral
    c.put(14, 5, mat, 2)
    c.rect(3, 7, 11, 7, mat, 3)  # brilho do topo da frente
    c.rect(3, 11, 12, 11, mat, 0)  # sombra da base
    return c.render()


def diamante():
    c = C()
    c.rows({3: (6, 9), 4: (4, 11), 5: (3, 12)}, 'diamante', 2)  # coroa
    c.rows({6: (3, 12), 7: (4, 11), 8: (5, 10), 9: (6, 9), 10: (7, 8)}, 'diamante')
    for p in ((5, 4), (6, 4), (4, 5), (5, 5), (5, 6)):
        c.put(p[0], p[1], 'diamante', 3)
    for p in ((10, 7), (9, 8), (8, 9), (9, 6)):
        c.put(p[0], p[1], 'diamante', 0)
    return c.render()


# flores (ADR 0260): dente-de-leão amarelo, papoula vermelha, orquídea-azul e margarida branca; a mesma arte vale como ícone e como planta no mundo (modelo de planos cruzados, `floraModel`); desenhadas nas linhas 3–15 (o alto fica vazio)
F.MAT.update({
    'flAm': [(160, 112, 0), (226, 176, 16), (252, 216, 50), (255, 242, 130)],
    'flVm': [(110, 16, 24), (176, 28, 36), (224, 56, 52), (250, 120, 104)],
    'flAz': [(24, 60, 150), (40, 110, 214), (90, 170, 246), (170, 214, 255)],
    'flBr': [(170, 176, 190), (214, 220, 232), (240, 244, 250), (255, 255, 255)],
    'flPreto': [(20, 20, 24), (40, 36, 44), (64, 60, 70), (90, 86, 96)],
})


def flor_haste(c):
    c.line(8, 15, 8, 8, 'folha', tone=1)  # caule
    c.line(8, 13, 5, 11, 'folha'); c.line(8, 12, 11, 10, 'folha')  # duas folhas
    c.put(5, 11, 'folha', 3); c.put(11, 10, 'folha', 3)


def flor(especie):
    c = C()
    flor_haste(c)
    if especie == 'dente_de_leao':  # cabeça redonda e franjada, miolo mais claro
        c.ellipse(8, 5.6, 3.6, 3.0, 'flAm')
        for p_ in ((5, 2), (8, 2), (11, 2), (4, 5), (12, 5), (5, 8), (11, 8)):
            c.put(p_[0], p_[1], 'flAm', 2)  # franja das pétalas, colada à cabeça
        c.ellipse(7.4, 4.8, 1.6, 1.2, 'flAm', 3)
        c.put(8, 6, 'flAm', 0); c.put(9, 6, 'flAm', 0)
    elif especie == 'papoula':  # quatro pétalas redondas e miolo escuro
        c.ellipse(5.6, 5.6, 2.4, 2.6, 'flVm'); c.ellipse(10.4, 5.6, 2.4, 2.6, 'flVm')
        c.ellipse(8, 3.8, 2.6, 1.8, 'flVm'); c.ellipse(8, 7.6, 2.6, 1.6, 'flVm')
        c.ellipse(8, 5.6, 1.5, 1.5, 'flPreto')
        c.put(5, 4, 'flVm', 3); c.put(7, 3, 'flVm', 3); c.put(11, 5, 'flVm', 0)
    elif especie == 'orquidea_azul':  # pétalas pontudas para cima e para os lados, labelo claro
        c.ellipse(8, 5.4, 3.4, 2.2, 'flAz')
        c.line(5, 4, 4, 2, 'flAz'); c.line(11, 4, 12, 2, 'flAz'); c.line(8, 3, 8, 2, 'flAz')
        c.ellipse(8, 7.2, 1.8, 1.2, 'flAz', 3)
        c.put(7, 5, 'flAz', 3); c.put(9, 5, 'flAz', 2)
    else:  # margarida: pétalas brancas em raios e miolo amarelo
        for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            c.line(8, 6, 8 + dx * 3, 6 + dy * 3, 'flBr', thick=2 if dy == 0 else 1, tone=2 if dy <= 0 else 1)  # oito raios de pétala
        c.ellipse(8, 6, 2.2, 2.2, 'flBr', 3)
        c.rect(7, 5, 9, 7, 'flAm')
        c.put(7, 5, 'flAm', 3)
    return c.render()


def todos():
    d = {'diamante': diamante(), 'cobre_bruto': bruto('cobre'), 'ferro_bruto': bruto('ferro'), 'lingote_cobre': lingote('cobre'), 'lingote_ferro': lingote('ferro'), 'ouro_bruto': bruto('ouro'), 'lingote_ouro': lingote('ouro'), 'maca': maca(), 'haste_madeira': haste(), 'bola_argila': bola_argila(), 'tijolo': tijolo(), 'trigo': trigo(), 'cenoura': cenoura(), 'batata': batata(), 'tomate': tomate(), 'fogueira': fogueira(), 'tocha': tocha(), 'balde_madeira': balde_madeira(False), 'balde_madeira_agua': balde_madeira(True), 'balde_madeira_leite': balde_madeira(False, True)}
    d['fio'] = fio(); d['olho_aranha'] = olho_aranha(); d['carne_hiena'] = carne('carneH'); d['carne_tubarao'] = carne('carneT'); d['carne_hiena_assada'] = carne('carneHA'); d['carne_tubarao_assada'] = carne('carneTA')
    for e in MUDAS:
        d[f'muda_{e}'] = muda(e)
    for e in ('dente_de_leao', 'papoula', 'orquidea_azul', 'margarida'):
        d[f'flor_{e}'] = flor(e)  # ADR 0260
    d['cogumelo_vermelho'] = cogumelo('vermelho'); d['cogumelo_azul'] = cogumelo('azul')  # ainda fora de `itens.json`: entram com o item
    for w in WOODS:
        d[f'bote_{w}'] = bote(w); d[f'cerca_{w}'] = cerca(w); d[f'portao_{w}'] = portao(w); d[f'porta_{w}'] = porta(w); d[f'alcapao_{w}'] = alcapao(w)
        d[f'cama_palha_{w}'] = cama(w, 'trigo'); d[f'cama_branca_{w}'] = cama(w, 'la'); d[f'bau_{w}'] = bau(w)
    return d


def main():
    args = sys.argv[1:]
    icons = todos()
    if args and args[0] == '--amostra':
        out = args[1]
        os.makedirs(out, exist_ok=True)
        z, cols = 8, 8
        rows = (len(icons) + cols - 1) // cols
        sheet = Image.new('RGBA', (cols * (N * z + 12), rows * (N * z + 12)), (80, 105, 80, 255))
        for i, im in enumerate(icons.values()):
            sheet.alpha_composite(im.resize((N * z, N * z), Image.NEAREST), ((i % cols) * (N * z + 12) + 6, (i // cols) * (N * z + 12) + 6))
        sheet.save(os.path.join(out, 'amostra-itens.png'))
        return
    out = args[0] if args else 'assets-src/titan/arte16'
    for name, im in icons.items():
        im.save(os.path.join(out, f'orvalis_{name}_v2_16x16.png'))


if __name__ == '__main__':
    main()
