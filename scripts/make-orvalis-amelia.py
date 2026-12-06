"""Amélia Barrodoce (NPC pomareira da Aldeia da Costa, ADR 0154): modelo em malha por juntas a partir do GLB do pacote do Drive e atlas de 512 × 512.

Entradas : assets-src/orvalis-voxel/mobs/amelia/Amelia_Voxel.glb (46 caixas, um nó por peça, só translação; frente +Z, 1 unidade = 1 bloco) e Amelia_Atlas_UV.png
Saídas   : src/assets/orvalis-amelia.webp (o atlas) e src/render/art/amelia-modelos.json (`orvalis-mesh-parts/1`, 1/16 de bloco)
Escala   : a mesma do Bento e do Grunho (pedido do dono): 1 unidade do modelo = 11,2 voxels (2,31 → 25,9 voxels = 1,62 m). Gira 180° em Y (frente +Z → −Z do jogo). glTF tem a UV com origem no alto: v → 1 − v.
Juntas (as que `npcPose` move; mesmos ids do Grunho e do Bento): `corpo` (raiz: tronco, quadril, pescoço, avental, alças e a trança), `cabeca` (lenço, franja, nuca, orelhas, brincos), `perna_e/d`, `braco_e/d`. Sem objeto na mão (o cesto de maçãs da ficha não vem no modelo).
Atenção ao lado: aqui os nós `.E` estão em x positivo (no Bento, `_D` é que está); o lado "e" do jogo (−X) é o x positivo do GLB antes do giro, então sai de `.E`. Uso: python3 scripts/make-orvalis-amelia.py   (precisa do Pillow)
"""
import json
import struct

from PIL import Image

D = 'assets-src/orvalis-voxel/mobs/amelia/'
OUT_TEX, OUT_MODEL = 'src/assets/orvalis-amelia.webp', 'src/render/art/amelia-modelos.json'
S = 11.2  # voxels por unidade do modelo: a mesma altura do Grunho Guardião (2,31 unidades → 25,9 voxels = 1,62 m)

glb = open(D + 'Amelia_Voxel.glb', 'rb').read()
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


def side(n): return n[-1]  # 'E' ou 'D' (nome termina em .E ou .D)
LEG = lambda sd: [n for n in parts if n.split('.')[0] in ('Perna', 'Cano_Bota', 'Pe_Bota', 'Sola') and n.endswith('.' + sd)]
ARM = lambda sd: [n for n in parts if n.split('.')[0] in ('Manga', 'Punho', 'Antebraco', 'Mao') and n.endswith('.' + sd)]
HEAD = ['Cabeca', 'Cabelo_Nuca', 'Franja_E', 'Franja_D', 'Lenco', 'Lenco_Topo', 'Lenco_No', 'Lenco_Ponta', 'Orelha.E', 'Orelha.D', 'Brinco.E', 'Brinco.D']
BODY = [n for n in parts if n.split('.')[0] in ('Tronco', 'Quadril', 'Pescoco') or n.startswith(('Tranca_', 'Avental_', 'Alca_'))]
assert len(HEAD) + len(BODY) + sum(len(LEG(sd)) + len(ARM(sd)) for sd in 'ED') == len(parts), 'peça sem junta'

ROOT = (0.0, 0.875, 0.0)  # centro do tronco (unidades do modelo, já giradas: x → −x)
out = []


def add(id_, parent, pivot, names, parent_pivot, extra=None):
    out.append({'id': id_, 'parent': parent, 'pivotPx': [round(px(pivot[i] - parent_pivot[i]), 4) for i in range(3)] if parent else [round(px(v), 4) for v in pivot], 'restEulerRad': [0, 0, 0], **mesh(names, pivot), **(extra or {})})


add('corpo', None, ROOT, BODY, ROOT)
nlo = bbox(['Cabeca'])[0]
NECK = (0.0, nlo[1], 0.0)
add('cabeca', 'corpo', NECK, HEAD, ROOT)
# o lado do jogo −X (junta `_e`) é o `_D` do GLB (x positivo antes do giro)
for jid, sd in (('e', 'E'), ('d', 'D')):  # o −X do jogo é o x positivo do GLB: `.E`
    lo, hi = bbox(LEG(sd)); cx, cz = -(lo[0] + hi[0]) / 2, -(lo[2] + hi[2]) / 2
    add(f'perna_{jid}', 'corpo', (cx, hi[1], cz), LEG(sd), ROOT)
    lo, hi = bbox(ARM(sd)); cx, cz = -(lo[0] + hi[0]) / 2, -(lo[2] + hi[2]) / 2
    add(f'braco_{jid}', 'corpo', (cx, hi[1] - 0.0625, cz), ARM(sd), ROOT)

atlas = Image.open(D + 'Amelia_Atlas_UV.png').convert('RGBA'); W, H = atlas.size

# ---- objetos de mão (ADR 0160, Fase 5): a comida que ela joga aos animais aparece na mão direita conforme a ação do GOAP (`pose.held`); ícones de 32 px copiados do atlas de itens para a fileira de baixo (mão = perto da base do braço, um passo à frente; `.D` do GLB é o `braco_d`) ----
lo, hi = bbox(ARM('D')); hand = (-(lo[0] + hi[0]) / 2, lo[1] + 0.15, -(hi[2]) - 0.1)
sh = (-(lo[0] + hi[0]) / 2, hi[1] - 0.0625, -(lo[2] + hi[2]) / 2)
ITENS = Image.open('src/assets/titan-itens-32px.webp').convert('RGBA')
for k, item in enumerate([78, 79, 80, 81, 100, 101, 102, 103]):
    cx, cy = ((item - 1) % 4) * 32, ((item - 1) // 4) * 32
    rect = [32 * k, H - 32, 32, 32]
    atlas.alpha_composite(ITENS.crop((cx, cy, cx + 32, cy + 32)), (rect[0], rect[1]))
    out.append({'id': f'mao_{item}', 'parent': 'braco_d', 'pivotPx': [round(px(hand[i] - sh[i]), 4) for i in range(3)], 'restEulerRad': [0, 0, 0], 'pos': [], 'uv': [], 'idx': [], 'sprite': {'item': item, 'rectPx': rect, 'sizePx': 9, 'hand': True}})

json.dump({'schema': 'orvalis-mesh-parts/1', 'unitsPerBlock': 16, 'textureSize': [W, H], 'mobs': {'amelia': {'parts': out}}}, open(OUT_MODEL, 'w'), ensure_ascii=False, separators=(',', ':'))
atlas.save(OUT_TEX, 'WEBP', lossless=True, method=6)
print(OUT_TEX, atlas.size, '·', OUT_MODEL, len(out), 'peças')
