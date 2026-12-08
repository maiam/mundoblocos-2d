"""Personagens jogáveis do Orvalis (ADR 0183): 6 skins de 64 × 64 no layout clássico de boneco voxel (cabeça 8³, tronco 8×12×4, braços e pernas 4×12×4).

Saídas : assets-src/orvalis-voxel/personagens/<id>.png (uma skin cada, fonte) e src/assets/orvalis-personagens.webp (as 6 empilhadas: 64 × 384, WebP sem perdas; a ordem é a de `src/landing/personagens.ts`)
Layout : cabeça topo (8,0) base (16,0) dir (0,8) frente (8,8) esq (16,8) trás (24,8); tronco topo (20,16) base (28,16) dir (16,20) frente (20,20) esq (28,20) trás (32,20);
         perna dir (4,16 | 8,16 | 0,20 4,20 8,20 12,20) e braço dir (44,16 | 48,16 | 40,20 44,20 48,20 52,20); a perna e o braço esquerdos ficam em (20,48 …) e (36,48 …) com o mesmo desenho.
Determinístico (sem acaso). Nunca edite os PNGs à mão: mude este script e regenere. Uso: python3 scripts/make-orvalis-personagens.py   (precisa do Pillow)
"""
from PIL import Image

OUT_DIR, OUT_ATLAS = 'assets-src/orvalis-voxel/personagens/', 'src/assets/orvalis-personagens.webp'
WHITE, MOUTH = (246, 244, 238), (150, 70, 66)


def dk(c, k):  # escurece/clareia (k < 1 escurece)
    return tuple(max(0, min(255, int(v * k))) for v in c)


class Skin:
    def __init__(self):
        self.im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))

    def face(self, x0, y0, w, h, fn):
        for y in range(h):
            for x in range(w):
                c = fn(x, y)
                if c is not None:
                    self.im.putpixel((x0 + x, y0 + y), tuple(c) + (255,))


def hair_masks(style):
    """Máscaras de cabelo: frente(x,y), lado(x,y,col_frente) e trás(x,y); coordenadas de 0 a 7."""
    if style == 'short':
        return (lambda x, y: y <= 1 or (y == 2 and x in (0, 7)),
                lambda x, y, f: y <= 1 or (y <= 3 and abs(x - f) >= 4),
                lambda x, y: y <= 4)
    if style == 'fringe':
        return (lambda x, y: y <= 1 or (y == 2 and x in (0, 1, 3, 6, 7)),
                lambda x, y, f: y <= 1 or (y <= 3 and abs(x - f) >= 3),
                lambda x, y: y <= 4)
    if style == 'long':
        return (lambda x, y: y <= 1 or (y == 2 and x in (0, 1, 6, 7)) or (x in (0, 7) and y <= 6),
                lambda x, y, f: y <= 1 or (y <= 6 and abs(x - f) >= 2),
                lambda x, y: y <= 6)
    if style == 'ponytail':
        return (lambda x, y: y <= 1 or (y == 2 and x in (0, 1, 6, 7)),
                lambda x, y, f: y <= 1 or (y <= 3 and abs(x - f) >= 3) or (y <= 7 and abs(x - f) >= 6),
                lambda x, y: y <= 4 or (y <= 7 and 2 <= x <= 5))
    if style == 'cropped':
        return (lambda x, y: y == 0 or (y == 1 and x in (0, 1, 6, 7)),
                lambda x, y, f: y == 0 or (y <= 2 and abs(x - f) >= 5),
                lambda x, y: y <= 2)
    raise ValueError(style)


def build(p):
    s = Skin()
    skin, hair, eye = p['skin'], p['hair'], p['eye']
    hf, hs, hb = hair_masks(p['style'])
    cap = p.get('cap')  # (cor, faixa): boné de palha
    beard = p.get('beard')

    def head_front(x, y):
        if cap:
            if y <= 1: return cap[0]
            if y == 2: return cap[1]
            if p['style'] == 'long' and x in (0, 7) and y <= 6: return hair
        if hf(x, y): return hair
        if y == 4 and x in (1, 2, 5, 6): return WHITE if x in (1, 6) else eye
        if y == 5 and x in (2, 5) and p.get('lash'): return dk(skin, 0.8)
        if y == 6 and x in (3, 4): return MOUTH if not beard else dk(beard, 1.5)
        if beard and y >= 5 and 1 <= x <= 6: return beard
        if beard and y == 4 and x in (0, 7): return beard
        return skin

    def head_side(front_col):
        def f(x, y):
            if cap:
                if y <= 2: return cap[0]
                if p['style'] == 'long' and y <= 6 and abs(x - front_col) >= 2: return hair
            if hs(x, y, front_col): return hair
            if beard and y >= 4 and abs(x - front_col) <= 2: return beard
            return skin
        return f

    def head_back(x, y):
        if cap:
            if y <= 2: return cap[0]
            if p['style'] == 'long' and y <= 6: return hair
        return hair if hb(x, y) else skin

    s.face(8, 0, 8, 8, lambda x, y: (cap[0] if cap else hair) if not p.get('bald') else skin)
    s.face(16, 0, 8, 8, lambda x, y: skin)
    s.face(8, 8, 8, 8, head_front)
    s.face(0, 8, 8, 8, head_side(7)); s.face(16, 8, 8, 8, head_side(0))
    s.face(24, 8, 8, 8, head_back)

    shirt, shirt2, pants, shoes = p['shirt'], p.get('shirt2', p['shirt']), p['pants'], p['shoes']
    kind = p['top']

    def torso(back):
        def f(x, y):
            if y == 0 and x in (3, 4) and not back and kind != 'flannel': return skin  # gola
            if kind == 'stripes': return shirt2 if y % 3 == 2 else shirt
            if kind == 'flannel': return shirt if (x // 2 + y // 2) % 2 == 0 else shirt2
            if kind == 'vest':
                if x in (0, 1, 6, 7): return shirt2
                return shirt
            if kind == 'apron':
                if back: return shirt if not (y in (3, 4)) else shirt2  # tira do avental nas costas
                if y >= 3 and 1 <= x <= 6:
                    if y in (5, 6) and x in (2, 3): return dk(shirt2, 0.8)  # bolso
                    return shirt2
                return shirt
            if kind == 'dress':
                if y == 6: return p['belt']  # cinto
                if y >= 10: return dk(shirt, 1.18)  # barra clara
                return shirt
            if kind == 'straps':
                if x in (2, 5) and not back: return shirt2
                return shirt
            return shirt
        return f

    s.face(20, 16, 8, 4, lambda x, y: shirt); s.face(28, 16, 8, 4, lambda x, y: dk(shirt, 0.7))
    s.face(20, 20, 8, 12, torso(False)); s.face(32, 20, 8, 12, torso(True))
    s.face(16, 20, 4, 12, lambda x, y: dk(shirt, 0.88)); s.face(28, 20, 4, 12, lambda x, y: dk(shirt, 0.88))

    sleeve = p.get('sleeve', 4)  # linhas de manga (resto é pele)
    def arm(x, y):
        if y < sleeve: return shirt2 if kind in ('flannel', 'vest') and (y + x) % 2 and kind == 'flannel' else shirt
        if y >= 10 and p.get('gloves'): return p['gloves']
        return skin
    for (ox, oy) in ((40, 20), (32, 52)):  # dir / esq
        s.face(ox + 4 - 4 + 4, oy - 4, 4, 4, lambda x, y: shirt) if False else None
    for (tx, ty, bx, by, rx, ry) in ((44, 16, 48, 16, 40, 20), (36, 48, 40, 48, 32, 52)):
        s.face(tx, ty, 4, 4, lambda x, y: shirt); s.face(bx, by, 4, 4, lambda x, y: skin)
        for k in range(4): s.face(rx + k * 4, ry, 4, 12, arm)

    def leg(x, y):
        if kind == 'dress' and y < 5: return shirt
        if y >= 10: return shoes
        if kind == 'dress': return skin
        if y == 0: return dk(pants, 0.9)
        return pants
    for (tx, ty, bx, by, rx, ry) in ((4, 16, 8, 16, 0, 20), (20, 48, 24, 48, 16, 52)):
        s.face(tx, ty, 4, 4, lambda x, y: pants); s.face(bx, by, 4, 4, lambda x, y: shoes)
        for k in range(4): s.face(rx + k * 4, ry, 4, 12, leg)
    return s.im


# ordem = `src/landing/personagens.ts`
CHARS = [
    dict(id='marisol', skin=(233, 190, 150), hair=(96, 60, 38), eye=(66, 128, 84), style='long', lash=True, top='straps', shirt=(78, 142, 86), shirt2=(120, 78, 46), pants=(64, 82, 122), shoes=(70, 48, 36), sleeve=4),
    dict(id='iara', skin=(156, 108, 76), hair=(34, 28, 36), eye=(60, 40, 30), style='long', lash=True, cap=((226, 196, 118), (190, 70, 60)), top='stripes', shirt=(52, 138, 152), shirt2=(210, 232, 232), pants=(222, 206, 166), shoes=(86, 62, 44), sleeve=3),
    dict(id='aurora', skin=(248, 214, 192), hair=(178, 72, 40), eye=(70, 110, 190), style='ponytail', lash=True, top='dress', shirt=(132, 84, 156), belt=(214, 170, 70), pants=(0, 0, 0), shoes=(86, 56, 70), sleeve=4),
    dict(id='caio', skin=(224, 172, 132), hair=(30, 26, 26), eye=(70, 48, 34), style='short', top='flannel', shirt=(176, 52, 42), shirt2=(46, 34, 34), pants=(50, 62, 96), shoes=(92, 62, 40), sleeve=10, beard=(52, 38, 32)),
    dict(id='davi', skin=(242, 202, 162), hair=(224, 186, 96), eye=(72, 112, 192), style='fringe', top='vest', shirt=(236, 234, 222), shirt2=(150, 100, 56), pants=(98, 112, 62), shoes=(80, 56, 38), sleeve=10),
    dict(id='heitor', skin=(112, 74, 54), hair=(22, 20, 22), eye=(34, 26, 24), style='cropped', top='apron', shirt=(122, 126, 136), shirt2=(132, 88, 52), pants=(66, 54, 50), shoes=(40, 34, 32), sleeve=4, beard=(26, 22, 24), gloves=(70, 60, 56)),
]

if __name__ == '__main__':
    atlas = Image.new('RGBA', (64, 64 * len(CHARS)), (0, 0, 0, 0))
    for i, c in enumerate(CHARS):
        im = build(c)
        im.save(f"{OUT_DIR}{c['id']}.png")
        atlas.paste(im, (0, 64 * i))
    atlas.save(OUT_ATLAS, lossless=True, method=6)
    print('ok', len(CHARS))
