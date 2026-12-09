# ADR 0200 — Texturas de bloco originais de 16 px no Orvalis (v0.295.0)

**Estado:** aceita (09/12/2026); pedido do dono do produto ("refazer as texturas de bloco em 16 px originais"). Continua as ADRs 0195 e 0198 e **limita a preferência por 32 px da ADR 0143** (que passa a valer só para modelos, criaturas e o Titã): os tiles do terreno do Orvalis são de 16 px. Não é regra de mundo (só arte): sem ciclo da ADR 0116.

## Decisão
- `scripts/make-orvalis-blocos16.py` (procedural, sementes fixas, ladrilho que fecha; nunca edite os PNGs): **38 tiles novos** `krita-pixelart-16px/orvalis_<tile>_v2_16x16.png` (a lateral da laje de pedra, `_16x8`), registrados no `tiles.json` do pacote Krita (precedência no atlas e nos ícones; os PNGs antigos ficam no disco, sem uso).
- Refeitos: grama (topo e lateral), terra, areia; pedra lisa, tijolo de pedra, laje de pedra (topo e face); terra arada seca/úmida (topo e lateral), caminho (topo e lateral), terra infértil; bloco de argila, bloco de tijolos; fornalha (topo, lateral, frente apagada e acesa); minério e bloco de carvão; abóbora e melancia (topo e lateral); bloco de alga seca; 10 blocos de coral (5 tipos × vivo/morto).
- **Mantidos:** Pedra bruta v2 (arte do dono, também o fundo do minério de carvão), toras, tábuas, lajes de madeira, mesa, folhas e vidro (já originais, ADRs 0174, 0178–0181).
- Mesma direção das demais artes de 16 px: rampa de tons por material, luz de cima à esquerda, sem contorno. Atlas de terreno (`make-titan-atlas32.py`), ícones isométricos (`make-orvalis-voxel-arte.py`) e atlas de itens regenerados; layout, `tiles.json` do jogo e ids não mudam.

## Fora de escopo (continuam como estavam)
- Texturas do **Titã** (`texturas32/02-Texturas-PNG`, 32 px) — mundo à parte; decisão do dono.
- Degrau e mureta de pedra (tiras próprias de `make-orvalis-degrau.py`/`-mureta.py`, ainda com arte de 32 px do Drive): agora destoam um pouco da pedra lisa nova; candidatos ao próximo passo.
- Modelos 3D (cama, baú, cerca, porta), criaturas e NPCs.
