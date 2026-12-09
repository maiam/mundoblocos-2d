# ADR 0208 — Leite da vaca com o Balde de Madeira (v0.303.0, sem protocolo novo)

**Estado:** aceita (09/12/2026); pedido do dono: "Leite da vaca agora pode pegar com balde de madeira, faz a arte e inclui no mundo." (aprovado pelo ciclo da ADR 0116: "como na Wiki")

## Decisão
1. **Wiki ("Cow"/"Milk Bucket"):** balde vazio em vaca **adulta** → Balde com Leite, sem limite de vezes; filhote não dá leite; beber leva ~1,6 s e limpa efeitos. **Orvalis atual:** vaca só golpeia/alimenta; sem efeitos de estado.
2. **Item 192 `BALDE_MADEIRA_LEITE`** ("Balde de Madeira com Leite"; pilha 1; 32 usos em `MAX_DURABILITY`; ícone 16 px `make-orvalis-itens16.py`, `arte16/itens.json`). Pergunte `isMilkBucket`: **não** é `isBucket` (não é líquido do mundo, nunca despeja nem mira a água). Cabe na última célula do atlas de itens 4 × 48 (id 192 = célula 191); **item novo é o 193 e amplia**.
3. **Ordenha:** `milkFaunaFromSlot` (`titan/faunaFeed.ts`), pela mesma ação `feedFauna` (solo em `titanGame.ts`; sala em `room.ts` `feedFauna`): balde de madeira vazio na vaca adulta troca por `BALDE_MADEIRA_LEITE` (`Inventory.replace` preserva o desgaste) e gasta 1 uso; bezerro: "O bezerro não dá leite".
4. **Beber:** `eatFromSlot` devolve o balde vazio (toque, tecla Q ou toque no espaço da hotbar), com a mensagem "Você bebeu o leite". **Revisão (v0.306.0):** leva `DRINK_S` = 1,6 s como na Wiki (o gole começa ao tocar e termina no quadro se o balde segue na mão; trocar de espaço cancela). Na v0.303.0 era instantâneo.
5. **Sons** sintetizados: `playMilk` (esguichos) e `playDrink` (três goles).

## Consequências
- Servidor: `room.ts` mudou (importa `Item`, ordenha na ação existente) → pacote novo; protocolo segue 16.
- Pendentes: receitas com leite (bolo etc.) quando houver ovo/açúcar.
