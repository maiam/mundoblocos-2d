# ADR 0248 — A grande caverna da Costa (v0.352.0, Costa v119)

**Estado:** aceita (10/12/2026). Entrega 2 de 4 da **grande caverna da sala 102** (roteiro na ADR 0247; o dono respondeu "Pode seguir" à proposta). Só a Costa. Sem lava e sem minério novo (entrega 3).

## Decisão
`titan/orvalis/caverna.ts` (puro; `CAVE`, `buildCave(seed, topAt)`): um **mapa de altura** de 128 × 128 dá, para cada coluna sob a ilha, um **piso** e um **teto** vindos de ruído (`Noise` da seed), numa elipse (centro x 0, z −22; raios 44 × 34) com borda irregular. Só se escava onde o chão natural, erodido em 5 blocos, está em Y ≥ 70 e sobram 8 blocos de rocha sobre o teto (nunca fura a superfície nem a costa). O piso oscila entre Y −6 e 16; onde fica ≤ `water` (2) o ar vira **lago** (`T.LAKE`); **pilares** por ruído mantêm colunas de pé. Sem lava.
A **escada em espiral** liga a antecâmara da mina (ADR 0247, piso Y 67) ao salão (piso ~Y 10): é esculpida numa **torre de rocha** (raio 9, centro 7,5 / −35,5; o salão a contorna), rampa de 1:2 com 3,5 blocos de largura, 4 de altura livre, uma tocha de parede a cada 1/5 de volta (`wallTorchId` virado para o eixo, acesas por `TerrainGen.lights`) e uma porta no pé que dá para o piso. A torre se mistura ao relevo do salão num raio de calma de 22 blocos.
Integração: `CostaGenerator.blockAt` consulta a tocha da mina, depois `cave.blockAt` (−1 = não é da caverna), depois o resto da mina; `lights` soma as tochas da caverna (v ≥ 119). Tudo é função pura da seed e do chão natural; nada é sorteado em execução.
- `COSTA_GENERATOR_VERSION` 119 (`isCostaVersion` aceita 101–119); `restore` migra arquivos antigos mantendo as edições. **O servidor precisa do pacote novo**; protocolo 21 intacto.

## Consequências
A antecâmara deixa de ser beco sem saída. O salão não tem luz do céu (escuro; luz só das tochas) — base para morcegos e aranhas (entrega 3). Testes em `caverna.test.ts` (determinismo, teto abaixo da superfície, lagos, tochas em células válidas, **BFS de caminhada** da antecâmara até o piso do salão em 3 seeds); `mina.test.ts` comparam com v117/v118. Nota de teste: o piso da antecâmara perto da torre é cortado pela espiral na v119.
