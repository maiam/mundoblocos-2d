"""Folhas das árvores do Orvalis (ADR 0174): textura procedural de 16 × 16 px, ruído alto e exatamente 30 % de pixels transparentes.

Saídas : assets-src/orvalis-voxel/krita-pixelart-16px/orvalis_folhas_{carvalho,cerejeira,betula}_proc_16x16.png (o manifesto `tiles.json` do pacote aponta para elas; as de Krita antigas ficam no repositório, sem uso)
Regras : (1) ruído por pixel = 60 % ruído branco + 25 % ruído de valor em células de 2 px + 15 % em células de 4 px (as manchas ficam pequenas, nunca lisas); (2) os tons saem de 7 degraus da paleta de
         cada folha (a mesma das artes anteriores) pelos quantis 3/15/28/26/16/9/3 % dos pixels opacos, então a contagem de cada tom é fixa; (3) 77 de 256 pixels (30,1 %) são transparentes, escolhidos por
         sorteio com no máximo 1 vizinho (4 direções) já furado — furos espalhados, sem rasgos; os pixels furados guardam o RGB do tom médio (o filtro nunca mistura preto). A seed é fixa por árvore.
Repetível. Depois: python3 scripts/make-titan-atlas32.py (atlas), make-orvalis-voxel-arte.py (ícones) e make-titan-arte32.py. Uso: python3 scripts/make-orvalis-folhas.py
"""
import random

from PIL import Image

OUT = 'assets-src/orvalis-voxel/krita-pixelart-16px/'
HOLES = 77  # 30 % de 256
WEIGHTS = [3, 15, 28, 26, 16, 9, 3]  # % dos pixels opacos por degrau (do mais escuro ao mais claro)
PALETTES = {
    'carvalho': [(30, 59, 43), (41, 76, 50), (53, 93, 57), (66, 111, 63), (87, 131, 70), (108, 154, 80), (136, 173, 93)],
    'cerejeira': [(98, 57, 74), (125, 70, 91), (151, 85, 110), (174, 103, 128), (201, 125, 149), (223, 155, 173), (241, 184, 197)],
    'betula': [(52, 71, 44), (69, 88, 48), (88, 107, 52), (108, 130, 62), (131, 151, 72), (159, 176, 80), (186, 198, 93)],
}
SEEDS = {'carvalho': 31, 'cerejeira': 32, 'betula': 33}


def value_noise(rng: random.Random, cell: int) -> list:
    n = 16 // cell
    g = [[rng.random() for _ in range(n)] for _ in range(n)]
    return [[g[y // cell][x // cell] for x in range(16)] for y in range(16)]


def make(name: str) -> Image.Image:
    rng = random.Random(SEEDS[name])
    v2, v4 = value_noise(rng, 2), value_noise(rng, 4)
    noise = {(x, y): 0.10 * rng.random() + 0.25 * v2[y][x] + 0.15 * v4[y][x] for y in range(16) for x in range(16)}
    for _ in range(80):  # pinceladas (ADR 0233): riscos de 2–4 px com um valor só, então o mesmo tom forma manchas em traço (a contagem de cada tom segue fixa pelos quantis)
        x, y = rng.randrange(16), rng.randrange(16)
        dx, dy = rng.choice(((1, 0), (1, 0), (1, -1), (0, 1)))
        v = rng.random() * 0.6
        for i in range(rng.choice((2, 3, 4))):
            noise[((x + dx * i) % 16, (y + dy * i) % 16)] += v
    # furos: ordem sorteada, no máximo 1 vizinho já furado; se não chegar a 77, completa sem a regra
    order = list(noise)
    rng.shuffle(order)
    holes: set = set()
    for pass_max in (1, 4):
        for (x, y) in order:
            if len(holes) == HOLES:
                break
            if (x, y) in holes:
                continue
            if sum((x + dx, y + dy) in holes for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) <= (1 if pass_max == 1 else 4):
                holes.add((x, y))
    assert len(holes) == HOLES
    opaque = sorted((p for p in noise if p not in holes), key=lambda p: noise[p])
    pal = PALETTES[name]
    tone, total, acc, k = {}, len(opaque), 0.0, 0
    for step, w in enumerate(WEIGHTS):
        acc += w
        upto = round(total * acc / 100) if step < len(WEIGHTS) - 1 else total
        while k < upto:
            tone[opaque[k]] = pal[step]
            k += 1
    im = Image.new('RGBA', (16, 16))
    px = im.load()
    for (x, y) in noise:
        px[x, y] = (*tone[(x, y)], 255) if (x, y) not in holes else (*pal[3], 0)
    return im


if __name__ == '__main__':
    for name in PALETTES:
        im = make(name)
        im.save(f'{OUT}orvalis_folhas_{name}_proc_16x16.png')
        a = im.getchannel('A')
        print(name, 'transparentes:', sum(1 for v in a.get_flattened_data() if v == 0) if hasattr(a, 'get_flattened_data') else sum(1 for v in a.getdata() if v == 0), 'de 256')
