"""Bento Barrodoce (NPC fazendeiro da Aldeia da Costa, ADR 0152): modelo em malha por juntas a partir do GLB do pacote do Drive e atlas de 512 × 512.

Entradas : assets-src/orvalis-voxel/mobs/bento/Bento_Voxel.glb (35 caixas, um nó por peça, só translação; frente +Z, 1 unidade = 1 bloco) e Bento_Atlas_UV.png
Saídas   : src/assets/orvalis-bento.webp (o atlas + o ícone da enxada de pedra, item 77, que o pacote não traz, no canto de baixo) e src/render/art/bento-modelos.json (`orvalis-mesh-parts/1`, 1/16 de bloco)
Escala   : a mesma altura do Grunho (pedido do dono, ADR 0152): 1 unidade do modelo = 11,2 voxels (2,31 → 25,9 voxels = 1,62 m); a primeira versão, em meia escala (8 voxels, 1,16 m), foi recusada. Gira 180° em Y (frente +Z → −Z do jogo). glTF tem a UV com origem no alto: v → 1 − v.
Juntas (as que `npcPose` move, mesmos ids do Grunho): `corpo` (raiz), `perna_e/d` (quadril), `braco_e/d` (ombro), `cabeca` (pescoço; leva barba, chapéu, orelhas, nariz); a enxada (ícone do item 77 extrudado em tempo de execução) prende na mão do braço direito.
O lado "e" é o −X do jogo (= os nós `_D` do GLB depois do giro). Uso: python3 scripts/make-orvalis-bento.py   (precisa do Pillow)
"""
import json
import struct

from PIL import Image

D = 'assets-src/orvalis-voxel/mobs/bento/'
OUT_TEX, OUT_MODEL = 'src/assets/orvalis-bento.webp', 'src/render/art/bento-modelos.json'
S = 11.2  # voxels por unidade do modelo: a mesma altura do Grunho Guardião (2,31 unidades → 25,9 voxels = 1,62 m)

glb = open(D + 'Bento_Voxel.glb', 'rb').read()
off, j, binchunk = 12, None, None
while off < len(glb):
    cl, ct = struct.unpack('<I4s', glb[off:off + 8]); ch = glb[off + 8:off + 8 + cl]; off += 8 + cl
    if ct.startswith(b'JSON'): j = json.loads(ch)
    elif ct.startswith(b'BIN'): binchunk = ch


def accessor(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    n, comps = a['count'], {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    fmt = {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']]
    base = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    size = struct.calcsize(fmt) * comps
    stride = bv.get('byteStride') or size
    return [struct.unpack_from('<' + fmt * comps, binchunk, base + k * stride) for k in range(n)]


parts = {}
for node in j['nodes']:
    prim = j['meshes'][node['mesh']]['primitives'][0]
    t = node.get('translation', [0, 0, 0])
    pos = [(p[0] + t[0], p[1] + t[1], p[2] + t[2]) for p in accessor(prim['attributes']['POSITION'])]
    uv = accessor(prim['attributes']['TEXCOORD_0']); idx = [i[0] for i in accessor(prim['indices'])]
    parts[node['name']] = {'pos': pos, 'uv': uv, 'idx': idx}


def bbox(names):
    ps = [p for n in names for p in parts[n]['pos']]
    return [min(p[i] for p in ps) for i in range(3)], [max(p[i] for p in ps) for i in range(3)]


def rot(p): return (-p[0], p[1], -p[2])  # frente +Z → −Z
def px(v): return v * S


def mesh(names, pivot):
    pos, uv, idx = [], [], []
    for n in names:
        p = parts[n]; base = len(pos) // 3
        for v, t in zip(p['pos'], p['uv']):
            r = rot(v)
            pos += [round(px(r[i] - pivot[i]), 4) for i in range(3)]; uv += [round(t[0], 6), round(1 - t[1], 6)]
        idx += [base + i for i in p['idx']]
    return {'pos': pos, 'uv': uv, 'idx': idx}


lr = lambda side: [n for n in parts if n.endswith('_' + side)]
LEG = lambda side: [n for n in lr(side) if n.split('_')[0] in ('Perna', 'Cano', 'Pe', 'Sola')]
ARM = lambda side: [n for n in lr(side) if n.split('_')[0] in ('Manga', 'Punho', 'Antebraco', 'Mao')]
HEAD = ['08_Cabeca', '09_Cabelo', '10_Barba', '11_Barba_Base', '12_Nariz', '13_Orelha_E', '14_Orelha_D', '15_Chapeu_Aba', '16_Chapeu_Dobra', '17_Chapeu_Faixa', '18_Chapeu_Copa', '19_Chapeu_Topo']
BODY = ['01_Tronco', '02_Quadril', '03_Peito_Jardineira', '04_Tiras_Frente_E', '05_Tiras_Frente_D', '06_Tiras_Costas_E', '07_Tiras_Costas_D']
assert len(HEAD) + len(BODY) + sum(len(LEG(s)) + len(ARM(s)) for s in 'ED') == len(parts), 'peça sem junta'

ROOT = (0.0, 0.875, 0.0)  # centro do tronco (unidades do modelo, já giradas: x → −x)
out = []


def add(id_, parent, pivot, names, parent_pivot, extra=None):
    out.append({'id': id_, 'parent': parent, 'pivotPx': [round(px(pivot[i] - parent_pivot[i]), 4) for i in range(3)] if parent else [round(px(v), 4) for v in pivot], 'restEulerRad': [0, 0, 0], **mesh(names, pivot), **(extra or {})})


add('corpo', None, ROOT, BODY, ROOT)
nlo = bbox(['08_Cabeca'])[0]
NECK = (0.0, nlo[1], 0.0)
add('cabeca', 'corpo', NECK, HEAD, ROOT)
# o lado do jogo −X (junta `_e`) é o `_D` do GLB (x positivo antes do giro)
for jid, side in (('e', 'D'), ('d', 'E')):
    lo, hi = bbox(LEG(side)); cx, cz = -(lo[0] + hi[0]) / 2, -(lo[2] + hi[2]) / 2
    add(f'perna_{jid}', 'corpo', (cx, hi[1], cz), LEG(side), ROOT)
    lo, hi = bbox(ARM(side)); cx, cz = -(lo[0] + hi[0]) / 2, -(lo[2] + hi[2]) / 2
    add(f'braco_{jid}', 'corpo', (cx, hi[1] - 0.0625, cz), ARM(side), ROOT)

# ---- enxada de pedra (item 77): o ícone de 32 px vai no canto de baixo do atlas e o `GrunhoView` o extruda na mão direita (ADR 0097) ----
atlas = Image.open(D + 'Bento_Atlas_UV.png').convert('RGBA'); W, H = atlas.size
HOE_RECT = [0, H - 32, 32, 32]
atlas.alpha_composite(Image.open('assets-src/orvalis-voxel/assets32/orvalis_enxada_pedra_32x32.png').convert('RGBA'), (HOE_RECT[0], HOE_RECT[1]))
arm_d = next(p for p in out if p['id'] == 'braco_d')
lo, hi = bbox(ARM('E')); hand = (-(lo[0] + hi[0]) / 2, lo[1] + 0.15, -(hi[2]) - 0.1)  # a mão: perto da base do braço, um passo à frente (frente = −Z)
sh = (-(lo[0] + hi[0]) / 2, hi[1] - 0.0625, -(lo[2] + hi[2]) / 2)
out.append({'id': 'enxada', 'parent': 'braco_d', 'pivotPx': [round(px(hand[i] - sh[i]), 4) for i in range(3)], 'restEulerRad': [0, 0, 0], 'pos': [], 'uv': [], 'idx': [], 'sprite': {'item': 77, 'rectPx': HOE_RECT, 'sizePx': 12, 'hand': True}})

# ---- objetos de mão (ADR 0160, Fase 5): sementes, colheita e a enxada aparecem conforme a ação do GOAP (`pose.held`); ícones de 32 px copiados do atlas de itens para a fileira de baixo ----
ITENS, HOE = Image.open('src/assets/titan-itens-32px.webp').convert('RGBA'), out[-1]
for k, item in enumerate([78, 79, 80, 81, 100, 101], start=1):
    cx, cy = ((item - 1) % 4) * 32, ((item - 1) // 4) * 32
    rect = [32 * k, H - 32, 32, 32]
    atlas.alpha_composite(ITENS.crop((cx, cy, cx + 32, cy + 32)), (rect[0], rect[1]))
    out.append({**{kk: HOE[kk] for kk in ('parent', 'pivotPx', 'restEulerRad')}, 'id': f'mao_{item}', 'pos': [], 'uv': [], 'idx': [], 'sprite': {'item': item, 'rectPx': rect, 'sizePx': 9, 'hand': True}})

json.dump({'schema': 'orvalis-mesh-parts/1', 'unitsPerBlock': 16, 'textureSize': [W, H], 'mobs': {'bento': {'parts': out}}}, open(OUT_MODEL, 'w'), ensure_ascii=False, separators=(',', ':'))
atlas.save(OUT_TEX, 'WEBP', lossless=True, method=6)
ys = [p[1] for pt in out if pt['pos'] for p in [pt['pos'][1::3]] for p in [p]]
print(OUT_TEX, atlas.size, '·', OUT_MODEL, len(out), 'peças')
