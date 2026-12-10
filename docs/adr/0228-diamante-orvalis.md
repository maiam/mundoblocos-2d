# ADR 0228 — Diamante no Orvalis (v0.324.0, solo v10, Costa v116)

**Estado:** aceita (10/12/2026), continuação do plano de minérios ("pode seguir"). Só o minério e o item; ferramentas, bloco de diamante e esmeralda ficam pendentes. Servidor precisa do pacote novo.

## Wiki (Java, Diamond Ore)
Quatro lotes em Y −63 a 16: 7 veios de 1–5 (descarte de 50 % dos blocos ao ar), 1/9 por chunk de veio de 1–23 (70 %), 4 de 1–10 (100 %) e 2 de 1–10 em Y −63 a −4 (50 %). Picareta de ferro ou melhor; dureza 3; solta 1 diamante (Fortune aumenta); fundição rende 1 diamante. A página lida **não traz** as receitas e números das ferramentas de diamante: não implementadas.

## Decisão
- Bloco **492**, item **213** (Diamante), `ORE_DROPS` nível 2; veios em `ORVALIS_DIAMOND_RULES` (os 4 lotes, uniformes), depois do ouro (sorteio por índice); `hasDiamondOre`: solo ≥ 10, Costa ≥ 116. Sem Fortune.
- **Esmeralda não entra:** na Wiki ela só gera em biomas de montanha, que o Orvalis não tem.
- Arte por scripts (tile `minerio-diamante`, ícone `diamante`); **atlas de itens 4 × 54 (216 células, ids até 213): item novo é o 214 e cabe até o 216**.

## Pendente
Receitas e números de ferramentas, bloco e armadura de diamante (consultar `Diamond`/páginas das ferramentas), aceite no aparelho; lápis-lazúli e redstone aguardam o dono.
