# ADR 0230 — Blocos de metal e de bruto no Orvalis (v0.326.0)

**Estado:** aceita (10/12/2026), pedido do dono ("pode seguir com os blocos de metal e de bruto"). Sem mudança de gerador, protocolo ou save; o servidor precisa do pacote novo (blocos e itens novos).

## Wiki (Java)
Ferro: dureza 5, picareta de pedra; ouro: 3, ferro; cobre: 3, pedra; diamante: 5, ferro; bruto de ferro e de cobre: 5, pedra; bruto de ouro: 5, ferro. Sem a picareta do nível o bloco não solta nada. Receita: 9 lingotes (ou diamantes, ou brutos) ↔ 1 bloco. Os blocos brutos não se fundem. A página do bloco de cobre não confirma o 9 na receita inversa (adotado, como nos demais).

## Decisão
- Blocos **493–499** (ferro, ouro, cobre, diamante, ferro bruto, ouro bruto, cobre bruto), itens **224–230** (ida e volta em `ORVALIS_ITEM_BLOCKS`); dureza em `breaking.ts`, som de rocha, nível mínimo em `BLOCK_NEEDS`/`metalBlockDrops` (`oreDrops.ts`), ligado em `breakOrCollectBlock`.
- Receitas na Mesa de Carpintaria (9 → 1) e no inventário (1 → 9). Sem geração natural.
- Arte por `make-orvalis-blocos16.py` (chapa biselada com rebites; bruto = pedra com pepitas) e ícones isométricos por `make-orvalis-voxel-arte.py`. **Atlas de itens 4 × 58 (232 células, ids até 230): item novo é o 231, cabe até o 232.**

## Pendente
Armadura; aceite no aparelho; blocos de lápis-lazúli e redstone dependem da decisão do dono (não entram).
