# ADR 0226 — Cobre e ferro no Orvalis (v0.322.0, solo v8, Costa v114)

**Estado:** aceita (10/12/2026). Fase 1 dos minérios, aprovada pelo dono (ADR 0116): escopo **cobre e ferro**, cobre **com ferramentas de cobre**, quantidade **proporcional à área**. Sem mudança de protocolo; o servidor precisa do pacote novo (a Costa v114 roda lá).

## 1. Minecraft Wiki (Java)
- **Cobre:** Y −16 a 112, pico 48, 16 tentativas por chunk, veio até 16; pedra ou melhor; solta 2–5 cobre bruto; dureza 3.
- **Ferro:** lote baixo Y −24 a 56 (pico 16, 10 tentativas, veio até 13), lote uniforme Y −64 a 72 (10 tentativas, veio até 5) e lote alto Y 80–384 (90 tentativas, acima do terreno); pedra ou melhor; solta 1 ferro bruto; dureza 3; fundição 10 s.
- **Ferramentas:** nível de mineração madeira 0, pedra 1, **cobre 1**, ferro 2; durabilidade 59/131/190/250; velocidade 2/4/5/6; espada cobre 5 e ferro 6, machado 9, pá 3,5/4,5, picareta cobre 3 e ferro 4 (este último a confirmar).

## 2. Antes
Só carvão (ADR 0122). `Tier` era madeira/pedra/cobre (o cobre do Titã é de outro mundo, ids 1–41).

## 3. Decisão
- Blocos **489** (cobre) e **490** (ferro), itens **197–210** (cobre bruto, lingote, ferro bruto, lingote, e picareta/machado/pá/enxada/espada de cobre 201–205 e de ferro 206–210). Fonte: `voxel.ts`, `items.ts` (`TOOLS`, `TIER_LEVEL`), `breaking.ts` (dureza 3, `TOOL_SPEED`), `wear.ts`, `combat.ts`, `recipes.ts`. O minério solta o bruto (`ORVALIS_BLOCK_ITEMS`, one-way) por **`titan/oreDrops.ts`** (`ORE_DROPS`, `oreDropFor`, contagem por hash da célula); sem picareta do nível mínimo o bloco quebra e **não solta nada**.
- **Cobre tem nível 1 (`TIER_LEVEL.copper`)**, como a pedra: a picareta de cobre não alcança o ferro-nível-2 (futuro ouro/diamante).
- **Geração:** `ORVALIS_METAL_RULES` (3 regras) **anexadas depois do carvão** (o sorteio é por índice: o carvão não muda); `hasMetalOres(versão)` = solo ≥ 8, Costa ≥ 114. **Interpretação de "proporcional à área":** mesma densidade **por chunk** da Wiki, só com os lotes que cabem na altura do terreno (o lote alto do ferro fica de fora); o mapa de 64 chunks tem, portanto, poucos veios em número absoluto.
- Fundição na Fornalha (`lingote-cobre-orvalis`, `lingote-ferro`, 1 bruto → 1 lingote); ferramentas na Mesa de Carpintaria (3/3/1/2/2 lingotes + hastes).
- **Arte:** tiles por `make-orvalis-blocos16.py` (`minerio-cobre`, `minerio-ferro`), ícones por `make-orvalis-ferramentas16.py` (rampa `ferro`, 10 ferramentas) e `make-orvalis-itens16.py` (`bruto`, `lingote`); **atlas de itens 4 × 53 (212 células): item novo é o 211**.

## 4. Pendente
Fase 2 (ouro, lápis-lazúli, redstone) e 3 (diamante, esmeralda); blocos de metal/bruto; armadura; valores de ferro (picareta 4) a confirmar na Wiki; aceite visual no aparelho.
