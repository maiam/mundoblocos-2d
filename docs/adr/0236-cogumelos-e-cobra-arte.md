# ADR 0236 — Cogumelos vermelho e azul e cobra pequena: só a arte (v0.339.0)

**Estado:** aceita (10/12/2026), pedido do dono ("cogumelos vermelhos e azuis comestíveis como alimento no mapa e cobras pequenas como animais da floresta que atacam apenas revidando. Faz as artes"; escopo: **só as artes agora**, cores vermelho e azul). **Não há regra de mundo nesta entrega.**

## Entregue
- **Cogumelos:** planta no mundo (tufo de 3, 16 × 16, sem contorno) por `make-orvalis-cogumelos.py` → `assets-src/orvalis-voxel/cogumelos/`; ícones de item de 16 px (`orvalis_cogumelo_{vermelho,azul}_v2_16x16.png` em `arte16`, por `make-orvalis-itens16.py`, fora de `itens.json` até o item existir, como as mudas, ADR 0215). Mesma direção de arte dos ícones (rampa de 4 tons, contorno de 1 px, luz de cima à esquerda).
- **Cobra:** `make-orvalis-cobra.py` → `mobs/cobra-uv.json` + `cobra_uv_64x64.png`: 7 peças em cadeia (ondula no renderer), verde-musgo com losangos, barriga creme, olhos amarelos, língua vermelha; ~1 bloco de comprimento e 2/16 de altura. Fora de `make-orvalis-fazenda.py` e do orçamento de assets do jogo.

## Pendente (ADR 0116: Wiki → estado atual → proposta → aprovação do dono)
Comida (valor de fome e se o azul tem efeito), onde e como nascem (luz, bioma, densidade, espalhamento), coleta, item novo (atlas de itens: o próximo id livre), cobra (`FaunaKind` ambiente ou de floresta, vida, caixa, só revida como o morcego `BAT_RAGE_S`, dano e se envenena, espólio, nascimento na floresta) e rede (protocolo). A Wiki não tem cobra nem cogumelo azul; o vermelho e o marrom existem como alimento/estufado, não comestíveis crus.
