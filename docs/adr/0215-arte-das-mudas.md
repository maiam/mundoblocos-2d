# ADR 0215 — Arte das mudas de árvore (v0.311.0, só arte; sem item, bloco nem regra)

**Estado:** aceita (09/12/2026); pedido do dono: "Vamos fazer as artes das mudas antes" (da maçã e dos drops das folhas, proposta ainda sem aprovação, ADR 0116).

## Decisão
1. Três ícones de 16 × 16 por `scripts/make-orvalis-itens16.py` (`muda(especie)`, `MUDAS`): `orvalis_muda_{carvalho,cerejeira,betula}_v2_16x16.png` em `assets-src/titan/arte16/` — broto fino com poucos tufos e vãos (não uma árvore pequena), folhagem e caule por espécie (carvalho verde-escuro, cerejeira rosa com flores claras, bétula verde-claro com caule claro). Mesma direção de arte (rampa de 4 tons, contorno de 1 px, luz de cima à esquerda). Nunca edite os PNGs à mão.
2. **Estoque:** ainda não há item nem bloco de muda, então os PNGs **não** entram em `arte16/itens.json` (entram quando o item existir, junto com a regra aprovada). O mesmo desenho serve de textura do modelo em cruz da muda plantada.
3. Dependências para usar: item de muda por espécie (atlas de itens 4 × 48 cheio: amplia), bloco/modelo de muda, plantio e crescimento em árvore, e a regra de drop das folhas (muda 1/20 pela Wiki) — tudo pendente de aprovação.
