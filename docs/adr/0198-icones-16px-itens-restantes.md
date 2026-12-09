# ADR 0198 — Ícones originais de 16 px para os itens que ainda vinham em 32 px (v0.293.0)

**Estado:** aceita (09/12/2026); pedido do dono do produto ("alterar as demais artes que não estão em 16 px por originais seguindo a direção de arte das que fizemos"). Continua a ADR 0195 e, como ela, substitui a preferência por 32 px da ADR 0143 para estes ícones.

## Decisão
- `scripts/make-orvalis-itens16.py` (usa o `Canvas` de `make-orvalis-ferramentas16.py`; nunca edite os PNGs): 32 ícones novos `arte16/orvalis_<nome>_v2_16x16.png` na mesma direção de arte (rampa de 4 tons por material, luz de cima à esquerda, contorno de 1 px). Materiais novos no script: `cere`/`cereE` e `betu`/`betuE` (madeiras), `argila`, `tijolo`, `massa`, `trigo`, `folha`, `cenoura`, `batata`, `tomate`, `la`, `fogo`; o carvalho reaproveita `tabua`/`madeira`.
- Itens: 55 (haste), 68 (bola de argila), 69 (tijolo), 79–82 (trigo, cenoura, batata, tomate), 153–155 (botes), 162–164 (cercas), 165–167 (portões), 168–170 (portas), 171–173 (alçapões), 176 (fogueira), 179–180 e 182–185 (camas de palha e branca × 3 madeiras), 181/186/187 (baús). Todos saem de `arte32/itens.json` (agora vazio) e entram em `arte16/itens.json`; a arte de 32 px antiga fica só como estoque em `orvalis-voxel/assets32/`.
- A fogueira em jogo é o ícone extrudado (ADR 0146): passa a ser o novo de 16 px. Atlas de itens e máscaras regenerados (`make-titan-arte32.py`, `make-titan-item-masks.py`); ordem e tamanho do atlas não mudam.

## Fora de escopo (continuam acima de 16 px)
Texturas de bloco de 32 px do Orvalis (`assets32/tiles.json`, atlas de terreno, modelos de camas/baú/cerca/porta em 3D), criaturas e NPCs (atlas UV de 128 px ou mais), horta/cultivo em 32 px e os ícones de 32 px do **Titã** (`arte32/*_32px.png`, tabela `NEW` de `make-titan-arte32.py`; outro mundo, ADR 0114). Cada um tem regras próprias (repetição de textura, UV, escala dos modelos) e pede decisão separada.
