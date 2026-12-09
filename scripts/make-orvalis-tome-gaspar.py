"""Tomé e Gaspar Barrodoce (NPCs da Aldeia da Costa, ADR 0203): modelo em malha por juntas a partir dos GLB do pacote do Drive e atlas de 512 × 512.

Entradas : assets-src/orvalis-voxel/mobs/{tome,gaspar}/<Nome>_Voxel.glb (39 e 40 caixas, um nó por peça, só translação; frente +Z, 1 unidade = 1 bloco) e <Nome>_Atlas_UV.png
Saídas   : src/assets/orvalis-{tome,gaspar}.webp (o atlas) e src/render/art/{tome,gaspar}-modelos.json (`orvalis-mesh-parts/1`, 1/16 de bloco)
Escala   : a mesma do Bento, da Amélia e do Grunho: 1 unidade do modelo = 11,2 voxels (o Tomé, de 14 anos, sai com 1,49 m; o Gaspar, guardião, com 1,66 m). Gira 180° em Y (frente +Z → −Z do jogo); glTF tem a UV com origem no alto: v → 1 − v.
Juntas (as que `npcPose` move; mesmos ids dos outros NPCs): `corpo` (raiz: tronco, quadril, pescoço, colete/casaco, cinto, bolsos, golas), `cabeca` (rosto, cabelo, barba, gorro, orelhas), `perna_e/d`, `braco_e/d` (manga, punho, mão, ombreira). Como na Amélia, o lado `_e` do jogo (−X) sai dos nós `.E` (x positivo no GLB antes do giro).
Objeto na mão: o Gaspar leva a Espada de Pedra (item 175, ícone de 32 px do atlas de itens copiado na fileira de baixo do atlas dele), ligada por `pose.held`; o Tomé leva o Balde de Madeira (item 190, vazio; o 191, cheio, já fica no atlas para quando ele o encher; ADR 0205 e 0214).
Uso: python3 scripts/make-orvalis-tome-gaspar.py
"""
import json
import struct

from PIL import Image

S = 11.2
CFG = {
    'tome': {
        'dir': 'assets-src/orvalis-voxel/mobs/tome/', 'glb': 'Tome_Voxel.glb', 'atlas': 'Tome_Atlas_UV.png',
        'head': ('Rosto', 'Nuca', 'Nariz', 'Gorro_', 'Topete_', 'Orelha'),
        'arm': ('Braco', 'Punho', 'Antebraco', 'Mao'), 'leg': ('Coxa', 'Canela', 'Cano_Bota', 'Pe', 'Sola'),
        'neck': 'Rosto', 'items': [190, 191],
    },
    'gaspar': {
        'dir': 'assets-src/orvalis-voxel/mobs/gaspar/', 'glb': 'Gaspar_Voxel.glb', 'atlas': 'Gaspar_Atlas_UV.png',
        'head': ('Rosto', 'Barba', 'Nariz', 'Cabelo_', 'Topete', 'Orelha'),
        'arm': ('Ombreira', 'Braco', 'Punho', 'Antebraco', 'Mao'), 'leg': ('Coxa', 'Canela', 'Pe', 'Sola'),
        'neck': 'Rosto', 'items': [175],
    },
}


def read_glb(path):
    glb = open(path, 'rb').read()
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
        parts[node['name']] = {'pos': pos, 'uv': accessor(prim['attributes']['TEXCOORD_0']), 'idx': [i[0] for i in accessor(prim['indices'])]}
    return parts


def build(key):
    c = CFG[key]; parts = read_glb(c['dir'] + c['glb'])
    px = lambda v: v * S
    rot = lambda p: (-p[0], p[1], -p[2])  # frente +Z → −Z
    base = lambda n: n.split('.')[0]
    sd = lambda n: n[-1] if n.endswith(('.E', '.D')) else None

    def bbox(names):
        ps = [p for n in names for p in parts[n]['pos']]
        return [min(p[i] for p in ps) for i in range(3)], [max(p[i] for p in ps) for i in range(3)]

    def mesh(names, pivot):
        pos, uv, idx = [], [], []
        for n in names:
            p = parts[n]; b = len(pos) // 3
            for v, t in zip(p['pos'], p['uv']):
                r = rot(v); pos += [round(px(r[i] - pivot[i]), 4) for i in range(3)]; uv += [round(t[0], 6), round(1 - t[1], 6)]
            idx += [b + i for i in p['idx']]
        return {'pos': pos, 'uv': uv, 'idx': idx}

    def kind(n):
        b = base(n)
        if b in c['leg'] and sd(n): return 'leg'
        if b in c['arm'] and sd(n): return 'arm'
        if b.startswith(c['head']): return 'head'
        return 'body'
    groups = {'head': [], 'body': [], ('leg', 'E'): [], ('leg', 'D'): [], ('arm', 'E'): [], ('arm', 'D'): []}
    for n in parts:
        k = kind(n)
        groups[(k, sd(n)) if k in ('leg', 'arm') else k].append(n)
    ROOT = (0.0, 0.875, 0.0)
    out = []

    def add(id_, parent, pivot, names, parent_pivot):
        out.append({'id': id_, 'parent': parent, 'pivotPx': [round(px(pivot[i] - parent_pivot[i]), 4) for i in range(3)] if parent else [round(px(v), 4) for v in pivot], 'restEulerRad': [0, 0, 0], **mesh(names, pivot)})

    add('corpo', None, ROOT, groups['body'], ROOT)
    nlo = bbox([c['neck']])[0]
    add('cabeca', 'corpo', (0.0, nlo[1], 0.0), groups['head'], ROOT)
    for jid, s in (('e', 'E'), ('d', 'D')):
        lo, hi = bbox(groups[('leg', s)]); add(f'perna_{jid}', 'corpo', (-(lo[0] + hi[0]) / 2, hi[1], -(lo[2] + hi[2]) / 2), groups[('leg', s)], ROOT)
        lo, hi = bbox(groups[('arm', s)]); add(f'braco_{jid}', 'corpo', (-(lo[0] + hi[0]) / 2, hi[1] - 0.0625, -(lo[2] + hi[2]) / 2), groups[('arm', s)], ROOT)
    atlas = Image.open(c['dir'] + c['atlas']).convert('RGBA'); W, H = atlas.size
    lo, hi = bbox(groups[('arm', 'D')]); hand = (-(lo[0] + hi[0]) / 2, lo[1] + 0.15, -(hi[2]) - 0.1)
    sh = (-(lo[0] + hi[0]) / 2, hi[1] - 0.0625, -(lo[2] + hi[2]) / 2)
    ITENS = Image.open('src/assets/titan-itens-32px.webp').convert('RGBA')
    for k, item in enumerate(c['items']):
        cx, cy = ((item - 1) % 4) * 32, ((item - 1) // 4) * 32
        rect = [32 * k, H - 32, 32, 32]; atlas.alpha_composite(ITENS.crop((cx, cy, cx + 32, cy + 32)), (rect[0], rect[1]))
        out.append({'id': f'mao_{item}', 'parent': 'braco_d', 'pivotPx': [round(px(hand[i] - sh[i]), 4) for i in range(3)], 'restEulerRad': [0, 0, 0], 'pos': [], 'uv': [], 'idx': [], 'sprite': {'item': item, 'rectPx': rect, 'sizePx': 12, 'hand': True}})
    json.dump({'schema': 'orvalis-mesh-parts/1', 'unitsPerBlock': 16, 'textureSize': [W, H], 'mobs': {key: {'parts': out}}}, open(f'src/render/art/{key}-modelos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    atlas.save(f'src/assets/orvalis-{key}.webp', 'WEBP', lossless=True, method=6)
    print(key, atlas.size, len(out), 'peças', {str(k): len(v) for k, v in groups.items()})


for k in CFG: build(k)
