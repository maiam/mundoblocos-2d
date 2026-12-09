# ADR 0209 — Grutas na geração do Orvalis e na Aldeia da Costa (v0.304.0; solo v7, Costa v110)

**Estado:** aceita (09/12/2026); pedido do dono: "Inclui uma gruta na geração dos mundos e na sala." (aprovado pelo ciclo da ADR 0116: "Câmara + túnel de entrada")

## Decisão
1. **Wiki ("Cave"):** cavernas com cavernas-fenda, minérios, água e lava, abertas por ruído 3D. **Orvalis:** só relevo por ruído e veios de carvão; sem cavidade. **Adaptação de mundo pequeno:** gruta simples e legível, sem lava, água nem minério novo.
2. **Forma** (`OrvalisGenerator.grutas`, `GRUTA` em `titan/orvalis/generator.ts`; nunca valor solto): câmara oval de raio 5–8 e altura 3–4 sobre piso plano (`gy` = topo − 9, entre 65 e 74), dentro de colina/penhasco (topo ≥ 75, teto de pedra ≥ 4 blocos em volta), ligada à superfície por um túnel de **3 × 3** que sobe 1 bloco a cada 2 (jogável com o pulo), em direção sorteada entre 8. A célula carvada devolve `T.AIR` em `blockAt` antes de superfície/subsolo/minério. Função pura da seed (`hash2`), lazy e em cache.
3. **Solo:** `ORVALIS_GENERATOR_VERSION` **7** (até 1 gruta por quadrante, no máximo 4; arquivos v1–v6 seguem sem gruta). **Sala 102:** `COSTA_GENERATOR_VERSION` **110** com **uma** gruta na montanha ao norte (quadrantes 0/1), fora da caixa do muro + 8 m, longe dos acampamentos; `isCostaVersion` (100 e 101–atual) substitui a lista de versões em `orvalisGeneratorFor`; a sala migra arquivos 102–109 para a 110 mantendo as edições e segue recusando 100/101.
4. **Escuridão:** nada especial — a luz do céu do ADR 0123 já escurece câmara e túnel; é o que faz o morcego (ADR 0206) se abrigar ali (`isBatRoost`). Testado.

## Consequências
- Servidor: pacote novo (`build:net` + `sync-net`), `generatorVersion` do teste 109 → 110; protocolo segue 16.
- Mudou o relevo de partidas novas (mapa de todas as seeds na v7 ganha cavidades); partidas salvas continuam na versão delas.
- Pendentes: minérios e fauna própria da gruta; mais de uma por quadrante; luz de bloco/tochas guiando a entrada.
