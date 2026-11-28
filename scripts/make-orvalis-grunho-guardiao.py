"""Grunho Casca-Rachada — corpo **Guardião** do pacote do Drive (ADR 0151): modelo de peças em malha (13 do pacote + clava) e atlas de 256 × 512.

Entradas : assets-src/orvalis-voxel/mobs/grunho-guardiao/03_Guardiao.obj + Grunho_Atlas_UV.png (o pacote `Grunho_Voxel_UV.zip` inteiro está na pasta: Aventureiro, Chibi e o rig `.blend`, sem uso)
Saídas   : src/assets/orvalis-grunho.webp (o atlas do pacote + as faces da clava, que o pacote não traz) e src/render/art/grunho-modelos.json (peças com `pos`/`uv`/`idx`, em 1/16 de bloco)
O OBJ tem a frente em +Z; o jogo, em −Z: gira 180° em Y (x → −x, z → −z). Cada face do pacote é um quadrilátero com o próprio retângulo de UV (24 × 24 texels): as UVs vão como vieram.
Juntas (as que `grunhoPose` move): `perna_e/d` (no quadril), `braco_e/d` (no ombro), `cabeca` (no pescoço); orelhas, pontas e mecha são rígidas na cabeça; a clava (cabo e cabeça) prende no braço direito.
O lado "e" é o −X do jogo (a esquerda de quem olha para −Z). Uso: python3 scripts/make-orvalis-grunho-guardiao.py   (precisa do Pillow)
"""
import json
from PIL import Image

D = 'assets-src/orvalis-voxel/mobs/grunho-guardiao/'
OUT_TEX, OUT_MODEL = 'src/assets/orvalis-grunho.webp', 'src/render/art/grunho-modelos.json'
ATLAS = Image.open(D + 'Grunho_Atlas_UV.png').convert('RGBA')
assert ATLAS.size == (256, 512), ATLAS.size
W, H = ATLAS.size

# ---- OBJ: um objeto por peça, 6 quadriláteros com UV própria ----
parts, cur = {}, None
for line in open(D + '03_Guardiao.obj'):
    t = line.split()
    if not t: continue
    if t[0] == 'o': cur = t[1]; parts[cur] = {'v': [], 'vt': [], 'f': []}
    elif t[0] == 'v': parts[cur]['v'].append((float(t[1]), float(t[2]), float(t[3])))
    elif t[0] == 'vt': parts[cur]['vt'].append((float(t[1]), float(t[2])))
    elif t[0] == 'f': parts[cur]['f'].append([tuple(int(i) - 1 for i in c.split('/')) for c in t[1:]])
# os índices do OBJ são globais: reconstroi por contagem
allv = [v for p in parts.values() for v in p['v']]; allt = [v for p in parts.values() for v in p['vt']]


def rot(p):  # frente +Z do pacote -> −Z do jogo
    return (-p[0], p[1], -p[2])


def quads(name):
    """Quadriláteros da peça: [(posições giradas), (uvs)] na ordem do OBJ."""
    out = []
    for f in parts[name]['f']:
        out.append(([rot(allv[vi]) for vi, _ in f], [allt[ti] for _, ti in f]))
    return out


def bbox(name):
    ps = [p for q, _ in quads(name) for p in q]  # quads() já vem girado
    return [min(p[i] for p in ps) for i in range(3)], [max(p[i] for p in ps) for i in range(3)]


def center(name):
    lo, hi = bbox(name); return [(lo[i] + hi[i]) / 2 for i in range(3)]


def mesh(quadlist, pivot):
    pos, uv, idx = [], [], []
    center_ = [sum(p[i] for q, _ in quadlist for p in q) / (4 * len(quadlist)) for i in range(3)]
    for q, t in quadlist:
        # normal do quadrilátero para fora do centro da peça: se apontar para dentro, inverte o enrolamento
        a, b, c = q[0], q[1], q[2]
        n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]
        mid = [sum(p[i] for p in q) / 4 - center_[i] for i in range(3)]
        order = [0, 1, 2, 3] if sum(n[i] * mid[i] for i in range(3)) >= 0 else [0, 3, 2, 1]
        base = len(pos) // 3
        for k in order:
            pos += [round(q[k][i] - pivot[i], 4) for i in range(3)]; uv += [round(t[k][0], 6), round(t[k][1], 6)]
        idx += [base, base + 1, base + 2, base, base + 2, base + 3]
    return {'pos': pos, 'uv': uv, 'idx': idx}


def sub(a, b): return [round(a[i] - b[i], 4) for i in range(3)]


# ---- peças do pacote: a esquerda do jogo (−X) é o `armR_7`/`legR_8` do OBJ (a frente gira 180°) ----
ROOT = [0.0, 13.0, 0.0]  # corpo (centro)
HEAD = [0.0, 18.0, 0.0]  # pescoço
SH_E, SH_D = [center('armR_7')[0], 17.0, 0.0], [center('armL_2')[0], 17.0, 0.0]  # ombros (1 abaixo do topo do braço)
hip = lambda n: [center(n)[0], 8.0, center(n)[2]]
HIP_E, HIP_D = hip('legR_8'), hip('legL_3')
out = []
add = lambda id_, parent, piv, parent_piv, q, extra=None: out.append({'id': id_, 'parent': parent, 'pivotPx': sub(piv, parent_piv) if parent else [round(v, 4) for v in piv], 'restEulerRad': [0, 0, 0], **mesh(q, piv), **(extra or {})})
add('corpo', None, ROOT, ROOT, quads('body_1'))
add('perna_e', 'corpo', HIP_E, ROOT, quads('legR_8'))
add('perna_d', 'corpo', HIP_D, ROOT, quads('legL_3'))
add('braco_e', 'corpo', SH_E, ROOT, quads('armR_7'))
add('braco_d', 'corpo', SH_D, ROOT, quads('armL_2'))
add('cabeca', 'corpo', HEAD, ROOT, quads('head_0'))
for side, names in (('e', ('ear_9', 'earTip_10', 'earTip_11')), ('d', ('ear_4', 'earTip_5', 'earTip_6'))):  # orelha_e = −X do jogo = ear_9 (+X do OBJ)
    prev, prev_piv = 'cabeca', HEAD
    for k, n in enumerate(names):
        piv = center(n); id_ = f'orelha_{side}' if k == 0 else f'orelha_{side}_ponta{k}'
        add(id_, prev, piv, prev_piv, quads(n)); prev, prev_piv = id_, piv
add('mecha', 'cabeca', center('tuft_12'), HEAD, quads('tuft_12'))

# ---- clava (o pacote não traz): cabo 2 × 10 × 2 e cabeça 4 × 5 × 4 no braço direito, com faces de carvalho pintadas no espaço livre do atlas ----
TILE, COLS = 8, 6
WOOD = {'d': (74, 48, 26, 255), 'm': (128, 86, 44, 255), 'l': (170, 120, 62, 255)}
tiles = Image.new('RGBA', (TILE * COLS, TILE * 2), (0, 0, 0, 0))
for row in range(2):
    for col in range(COLS):
        for y in range(TILE):
            for x in range(TILE):
                v = (x * 7 + y * 3 + col * 5 + row * 11) % 8
                c = WOOD['l'] if v == 0 else WOOD['d'] if (x + col) % 4 == 3 and y % 3 != 1 else WOOD['m']
                tiles.putpixel((col * TILE + x, row * TILE + y), c)
CLUB_Y = 320
ATLAS.alpha_composite(tiles, (0, CLUB_Y))


def box(size, row):
    """Caixa centrada na origem com uma face de 8 × 8 texels por lado da linha `row` de `tiles`."""
    sx, sy, sz = (s / 2 for s in size); ql = []
    faces = [((sx, -sy, sz), (sx, -sy, -sz), (sx, sy, -sz), (sx, sy, sz)), ((-sx, -sy, -sz), (-sx, -sy, sz), (-sx, sy, sz), (-sx, sy, -sz)), ((-sx, sy, sz), (sx, sy, sz), (sx, sy, -sz), (-sx, sy, -sz)),
             ((-sx, -sy, -sz), (sx, -sy, -sz), (sx, -sy, sz), (-sx, -sy, sz)), ((-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)), ((sx, -sy, -sz), (-sx, -sy, -sz), (-sx, sy, -sz), (sx, sy, -sz))]
    for fi, f in enumerate(faces):
        x0, y0 = fi * TILE + 0.5, CLUB_Y + row * TILE + 0.5
        x1, y1 = x0 + TILE - 1, y0 + TILE - 1
        t = [(x0 / W, 1 - y1 / H), (x1 / W, 1 - y1 / H), (x1 / W, 1 - y0 / H), (x0 / W, 1 - y0 / H)]
        ql.append((list(f), t))
    return ql


HAND = [SH_D[0], 10.0, -3.5]  # a mão: 2 acima da base do braço, um passo à frente (frente = −Z)
at = lambda ql, c: [([[pt[i] + c[i] for i in range(3)] for pt in q], t) for q, t in ql]  # posições absolutas: a caixa (centrada na origem) vai para o centro `c`
add('clava_cabo', 'braco_d', HAND, SH_D, at(box((2, 10, 2), 0), [HAND[0], HAND[1] + 3, HAND[2]]))
HEADC = [HAND[0], HAND[1] + 10.5, HAND[2]]
add('clava_cabeca', 'clava_cabo', HEADC, HAND, at(box((4, 5, 4), 1), HEADC))
# a malha do cabo foi deslocada +3 em y em relação ao pivô (como a ficha de caixas anterior: `meshOffsetPx` [0, 3, 0]); a cabeça fica no pivô

json.dump({'schema': 'orvalis-mesh-parts/1', 'unitsPerBlock': 16, 'textureSize': [W, H], 'mobs': {'grunho': {'parts': out}}}, open(OUT_MODEL, 'w'), ensure_ascii=False, separators=(',', ':'))
ATLAS.save(OUT_TEX, 'WEBP', lossless=True, method=6)
print(OUT_TEX, ATLAS.size, '·', OUT_MODEL, len(out), 'peças')
