# ADR 0173 — Baú de Carvalho do Orvalis em duas caixas (v0.267.0)

**Estado:** aceita (07/12/2026). Pedido do dono: um baú novo, de **duas caixas voxel** — o corpo com **70 %** do cubo e a tampa com **30 %** —, textura de **16 × 16 px**, **substituindo o baú do mundo** (o Baú de Carvalho, ADR 0158). Arte aprovada no chat (v3: sem metal cinza, sem amarelo, sem fecho no topo da tampa).

## Decisão
1. **Modelo:** `render/bauOrvalisModel.ts` gera duas caixas de base 1 × 1 (o cubo inteiro): corpo de 0 a 0,7 e tampa de 0,7 a 1,0, com a dobradiça atrás (`bauOrvalisPivot`). A tampa segue como a malha `bauOTampa` girada pelo renderer (ADR 0093).
2. **Medidas:** `ORVALIS_CHEST_WIDTH` = 1, `ORVALIS_CHEST_HEIGHT` = 1 e `ORVALIS_CHEST_BODY` = 0,7 em `titan/voxel.ts` (antes 0,875 × 0,875, as medidas 14/16 da Wiki). **A caixa de colisão e de mira passa a ser o cubo inteiro** (`blockSpan`, `modelBox`); não é `isFull` e não bloqueia luz, como antes. Desvio da Wiki, **decisão do dono**: para voltar às 14/16 basta mudar as duas constantes (o modelo se ajusta; a divisão 70/30 vem de `ORVALIS_CHEST_BODY`).
3. **Textura:** atlas `orvalis-bau.webp` de **64 × 16** (era 64 × 32), 4 tiles de 16 × 16 — frente, lado, topo da tampa, fundo. Na frente e no lado a tampa ocupa as 5 linhas de cima (5/16 ≈ 30 %) e o corpo as 11 de baixo (≈ 70 %). Cintas e fecho em carvalho escuro, sem metal. A arte vem de `scripts/make-orvalis-bau.py` (seed fixa); a fonte fica em `assets-src/orvalis-voxel/bau/orvalis_bau_16px_v03.png`.
4. **Ícone do item 181:** passa da lista de 32 px para a de 16 px (`arte16/itens.json` → `orvalis_bau_carvalho.png`, a frente; o atlas de itens a dobra 2×, `itemMasks.json` só mudou no 181). A arte antiga de 32 px (v02) fica no repositório, sem uso.
5. **Sem mudança** de ids (442–445, item 181), de 27 espaços, de receita, de save, de protocolo nem de gerador.

## Consequências
Os baús das casas da Costa (v105+) passam a ocupar o bloco inteiro: nada no mapa depende da largura antiga. **Pendentes:** frente aberta e som próprio do baú; os demais baús (Titã) e variantes (duplo, armadilha) seguem como estão; aceite em aparelho (leitura da tampa a 16 px, mira no baú de 1 m). Teste: `bauOrvalis.test.ts` (medidas 1 / 0,7 / 0,3, UV dentro do atlas).
