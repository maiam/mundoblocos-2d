# ADR 0216 — Folhas soltam maçã e graveto; Maçã (v0.312.0, sem mudança de mapa nem de protocolo)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 (Wiki → atual → proposta) com "Pode seguir com sua recomendação".

## Wiki (Leaves, Java, sem Fortune)
Maçã 1/200 (só carvalho e carvalho escuro), graveto 1/50 (1–2), muda 1/20; o bloco da folha só cai com tesoura ou Toque Suave; a folha que decai solta os mesmos itens.

## Decisão (A, B, C aprovadas pela recomendação)
1. **A:** quebrar folha **não solta mais o bloco**; sorteia `leafLoot` (`titan/leaves.ts`, `LEAF_DROP` 1/200 e 1/50, determinístico por seed + célula): Maçã só em `LEAVES_OAK`, Haste de Madeira (item 55) em todas, 1 ou 2. Itens soltos por `dropLeafLoot` (`actions.ts`), no lugar da folha. Sem tesoura no jogo, o bloco de folha fica sem como ser coletado (as já na mochila continuam colocáveis).
2. **Decaimento:** `tickLeaves(…, onDecay)` avisa cada folha que some e os dois chamadores (jogo solo e sala) soltam os mesmos itens.
3. **B:** chances da Wiki, sem ajuste.
4. **C:** Maçã = item 193 (`Item.MACA`), 4 de fome e 2,4 de saciedade (Wiki); **não** é alimento de animais. Ícone de 16 px por `make-orvalis-itens16.py` (`maca()`, `arte16/itens.json`); **atlas de itens ampliado para 4 × 49** (`ITEM_ROWS`, CSS, `make-titan-arte32.py`): item novo é o 194 (cabe até o 196).
5. **Adiado:** a muda (1/20) — a arte existe (ADR 0215), faltam o item por espécie, o plantio e o crescimento em árvore.
6. Sem versão nova do gerador nem protocolo (17); servidor com pacote novo (o sorteio roda nele).
