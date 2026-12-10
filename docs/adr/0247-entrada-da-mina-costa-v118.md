# ADR 0247 — Entrada da mina na montanha da Costa (v0.351.0, Costa v118)

**Estado:** aceita (10/12/2026). Entrega 1 de 4 da **grande caverna da sala 102**, aprovada pelo dono pelo ciclo do ADR 0116 (decisões: 3 entregas; só a Costa/sala 102; com água; aranhas e morcegos; labirinto com Boss no fundo da caverna; aranhas pela Wiki, Rainha original, renasce em 10 min).

## Roteiro (aprovado)
1. **Entrada da mina** (esta ADR): portal, túnel e antecâmara na montanha ao norte da vila.
2. **Grande caverna** por mapa de altura (piso e teto por coluna, salões e pilares, com água subterrânea) sob a montanha, ligada à antecâmara; só a Costa (`CostaGenerator`).
3. **Vida e perigo:** minérios por altura, aquífero, morcegos (já existem) e **aranhas** (Aranha 16/2 e Aranha-da-caverna 12/2 pela Wiki, sem veneno); nasce hostil só no escuro; sem lava.
4. **Labirinto com a Rainha das Aranhas** no fundo da caverna (como o Covil do Orvalis 2D, `docs/archive/2d/dungeon.md`): regra original, vida ~100 e dano 6, espólio, renasce em 10 min como o Grunho. Cada entrega pede a proposta ADR 0116 do que for regra nova (aranhas, Rainha, labirinto).

## Decisão (entrega 1)
`titan/orvalis/mina.ts` (puro, `MINE`, `buildMine`): do **Portão norte** (eixo X = 7) uma trilha de terra batida de 8 blocos leva à boca (Z = −10); **portal** de tijolo de pedra (pilares e verga em Z −15…−14), **túnel de 5 × 4** com piso de terra batida que desce 1 bloco a cada 2 até Z = −30, e a **antecâmara** de 11 × 11 × 6 (piso de pedra lisa) em Z −41…−31. Tochas de parede a cada 5 blocos, alternando os lados, e 4 na antecâmara (`TerrainGen.lights`, junto das tochas das casas). `CostaGenerator` v118 aplica a escavação em `blockAt`, tira as árvores da área (`inArea`, folga `MINE.clear` 4), põe a trilha em `computeColumn` e não deixa a gruta (ADR 0209) invadir a mina: a **gruta da sala 102 fica no mesmo lugar**, só o túnel dela contorna a mina. A altura da boca vem do mapa (`COSTA_H`).
- Mudou o mapa → `COSTA_GENERATOR_VERSION` 118 (`isCostaVersion` aceita 101–118); `restore` migra arquivos antigos mantendo as edições. **O servidor precisa do pacote novo**; sem mudança de protocolo (continua 21).

## Consequências
A antecâmara é um beco sem saída até a entrega 2 abrir o piso dela. Testes em `mina.test.ts` (túnel percorrível, portal, tochas, v117 intacta, mapa distante igual, árvores e gruta fora da área). Verificação visual: `?mundo=orvalis3d&sala=102&loopback=1`.
