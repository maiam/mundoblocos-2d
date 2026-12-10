# ADR 0237 — Cogumelos vermelho e azul no mapa: entrega A (v0.340.0)

**Estado:** aceita (10/12/2026). Proposta ADR 0116 (Wiki × Orvalis atual × proposta) **aprovada pelo dono** ("Pode seguir com a proposta"); o dono já tinha decidido: "Cogumelo azul por enquanto alimenta igual vermelho".

## Wiki (Red/Brown Mushroom)
Nasce com luz ≤ 12 (vermelho 1/8, marrom 1/4 de chance de mancha por chunk; sob árvores, em taiga/pântano e em grutas); espalha 4 % por random tick se houver < 5 do mesmo tipo em 9 × 9 × 3; qualquer ferramenta ou a mão quebra (dureza 0) e solta o próprio cogumelo; quebra se perde o apoio. **O cogumelo cru não alimenta** (só o ensopado); o valor do ensopado não consta na leitura. Sem caixa de colisão registrada (modelo de planos cruzados).

## Entregue
- **Bloco/item:** blocos 500 (vermelho) e 501 (azul; invenção do Orvalis), `T_MAX` 501; itens 247 e 248 (`Item.COGUMELO_*`); **atlas de itens 4 × 63** (252 células: 249 e 250 são só a textura da planta, não itens; `isItem` vai até 248; `ITEM_ROWS`, CSS e `make-titan-arte32.py`). Ícones (`arte16`) e planta (`make-orvalis-cogumelos.py` grava também em `arte16`) entram em `itens.json`.
- **Regras de bloco:** planta pequena — `isMushroom`/`isSmallPlant` (`voxel.ts`; **a muda de árvore também é `isSmallPlant`**, o crescimento e o solo próprio ficam em `isSapling`/`saplingSoil`): não sólida, alvo da mira, coletável sem ferramenta, a água a leva, quebra solta o item (`releaseSapling` agora cobre `isSmallPlant`), caixa `models.ts` 0,4 × 0,4 × 0,4. Apoio = `mushroomSoil` (qualquer cubo opaco inteiro; **a Wiki recente removeu a exigência de luz para plantar, então plantar não confere a luz**).
- **Comida:** `MUSHROOM_FOOD` = fome 2, saturação 2,4 (= tomate; número do Orvalis, a Wiki não dá valor ao cru). **O azul vale o mesmo, "por enquanto"** (decisão do dono). O toque no mundo planta quando `canPlantHeld` (célula livre com apoio) e **senão come** (`eatFromSlot`), como a cenoura.
- **Geração (v11 solo, Costa v117):** `MUSHROOM_GEN` (`chunkChance` 1/8 para cada cor, mancha de raio 4 com 30 % das colunas), só sobre grama/terra **sob copa de árvore** (luz baixa) e no **chão das grutas**; função pura da seed (`mushroomPatch`); fora da clareira da chegada. v10 e Costa ≤ 116 não mudam.
- **Visual:** modelo de planos cruzados pequeno (`floraModel`: `HALF`/`RISE`, 0,71 m de diagonal e 0,39 m de altura, texel quadrado), atlas de itens células 249/250; `iSky` pelo caminho comum dos modelos.

## Entrega B — espalhamento (v0.341.0)
`titan/mushrooms.ts`: a cada random tick (`CROP_TICK_MEAN_S`) o cogumelo tem `MUSHROOM.spread` 4 % de pôr uma cópia numa célula vizinha (±1 em cada eixo), se houver menos de `MUSHROOM.cap` 5 do mesmo tipo na caixa de 9 × 9 × 3; o alvo precisa de ar, apoio firme e **luz ≤ 12** (a maior entre `skyLight` e `light`; a Wiki isenta podzol/micélio, que o Orvalis não tem). Sem estado novo: usa `TitanVolume.modelCells` (as plantas geradas e as postas, nas seções malhadas); a cópia é uma edição comum, só perto do viajante (`CROP_SIM_RADIUS`). Jogo solo (`titanGame.ts`) e sala (`room.ts`) chamam; o aparelho em sala espelha pelo `onSet`. **Dívida:** a geração usa "há copa acima" como atalho da luz baixa (função pura da seed); o espalhamento usa a luz real, então um cogumelo sob copa rala pode nascer mas não espalhar.

## Entrega C
A cobra é o ADR 0238.

## (histórico) Fora da entrega A
**C — cobra** (`FaunaKind` ambiente, dano do morcego, só revida; protocolo 19 junto com o servidor). Servidor: o pacote da sala precisa ser sincronizado (Costa v117).
