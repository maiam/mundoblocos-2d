# ADR 0202 — Ícones e brilho da Tocha e da Fogueira na mão (v0.297.0)

**Estado:** aceita (09/12/2026); pedido do dono: ícones novos para combinar com o 3D e, na mão, só **brilho** (sem animação nem iluminação).

## Wiki x Orvalis
- Wiki (Torch/Light, leitura parcial): tocha colocada = luz 14; **nada** diz que item segurado emite luz nem que o ícone tem chama animada. O Orvalis já segue a luz dos blocos (14/15).
- Decisão do dono: sem luz dinâmica e sem animação na mão — a tocha e a fogueira só **brilham** (cor cheia, como no Minecraft).

## Decisão
- `fogueira()` (item 176) e `tocha()` (item 85) em `make-orvalis-itens16.py` refeitos como par do modelo 3D (cinzas + toras em "#" + chama; graveto fino + ponta em brasa + chama); continuam em `arte16`.
- `glowsInHand(item)` (`titan/heldKinds.ts`) + material `heldGlowMat` (`TitanRenderer.buildFlat`): sem `handAmbient`, não escurece com a noite/caverna. Só visual, fora do save e da rede (protocolo 15 intacto).
- Não criado: luz de item na mão, emissor dinâmico, animação da chama na mão.
