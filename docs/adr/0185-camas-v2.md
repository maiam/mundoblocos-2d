# ADR 0185 — Camas do Orvalis v2 (v0.280.0)

**Estado:** aceita (08/12/2026). Pedido do dono: a cama "não ficou boa", manter 2 células (meia altura) e trocar a textura; aprovou os dois estilos de prévia e pediu manter só a branca (lã) por enquanto, mais variações de estrado em cerejeira e bétula.

## Decisão
- **Arte em código:** `scripts/make-orvalis-cama.py` (substitui `make-orvalis-camas.py`, que reduzia a arte do Drive; nunca edite os PNG/WebP à mão). Cada face tem retângulo próprio, sem esticar ilustração em proporção diferente: topo 16 × 32 (travesseiro na cabeceira), lado 32 × 8, cabeceira 16 × 8, pé 16 × 8. O topo é todo colchão; a madeira só aparece nas laterais, na paleta das tábuas v2 (ADR 0179).
- **Estilos:** palha = lençol liso (estilo A); branca (lã) = colcha acolchoada com pesponto (estilo B).
- **Atlas** `orvalis-camas.webp` de 64 × 144, sem perdas: coluna = cor (32 px), linha = madeira do estrado (48 px: carvalho, cerejeira, bétula). `camaOrvalisModel(color, wood = 0)` lê os retângulos por `AW/AH/CW/CH`; `BED_WOODS` = 3.
- **Ícones** 179/180 (isométricos, 32 px, estrado de carvalho) saem do mesmo script para `assets32/` e entram pelo `make-titan-arte32.py` + `make-titan-item-masks.py`.
- **Mantido:** footprint 1 × 2, altura `BED_HEIGHT` 0,4527 m (colisão igual), blocos 426–441, itens 179–180, receitas, regras de sono. Sem mudança de save, id ou protocolo.

## Pendente de aprovação (ADR 0116)
Cerejeira e bétula **existem só como arte no atlas e como parâmetro `wood` do modelo**; não há bloco, item nem receita (a Wiki só varia a cama pela cor da lã; estrado de outra madeira seria regra original do Orvalis). Proposta enviada ao dono: novos blocos (≥ 446, madeira no id), itens 182–184 (cabe no atlas de itens de 184 células) e receitas com tábua da madeira + lã/trigo.
