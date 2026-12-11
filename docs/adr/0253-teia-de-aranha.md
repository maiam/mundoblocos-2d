# ADR 0253 — Teia de aranha na caverna e no labirinto (v0.357.0, Costa v123)

**Estado:** aceita (11/12/2026). Regra de mundo nova proposta pelo ciclo da ADR 0116 (Wiki → Orvalis atual → proposta) e aprovada pelo dono; "destruir teia não deixa nada" foi decisão do dono.

## Decisão
- **Bloco `T.COBWEB` (502, `T_MAX`; só do Orvalis)**, pergunte `isCobweb`: não sólido, não bloqueia luz, entra na mira (caixa da célula inteira em `modelBox`), modelo `teia` de dois planos cruzados (`floraModel`, textura na célula **253** do atlas de itens, que não é item; o atlas passa a **4 × 64**, `ITEM_ROWS`, CSS e `make-titan-arte32.py`). Arte por `scripts/make-orvalis-teia.py` (nunca edite o PNG; `arte16/itens.json` "253").
- **Lentidão:** `COBWEB_SLOW` 0,25 (`physics.ts`, fonte única; Wiki: ¼) em `stepOnce` quando pés ou cintura estão na célula (`inCobweb`); queda e subida também; vale para o jogador (`stepBody`). As aranhas não são freadas (como na Wiki).
- **Quebra:** dureza 4 (Wiki) em `HARDNESS`, ferramenta certa = espada (`blockToolOf`; mão nua 6 s); **não solta nada** (`breakOrCollectBlock` remove a célula e não passa por `itemOfBlock`); não há item, receita, spawner nem aranha que a fabrique.
- **Geração (Costa ≥ v123; v122 igual):** `CAVE.web` (teto do salão, 1,2 % por coluna, 12 % nos cantos; nunca sobre a água nem junto da escada) e `MAZE.web` (teto dos corredores, 2,5 % / 18 % nos cantos; nunca no salão redondo, na câmara da Rainha nem sobre tocha). A teia é ar escavado trocado por `T.COBWEB`: `carved`/`inHall`/alcance não mudam.

## Consequências
`COSTA_GENERATOR_VERSION` 123 (arquivos da v122 continuam abrindo, sem teias); protocolo segue 23, servidor com pacote novo. Testes: `orvalis/teia.test.ts`. Pendência: sem tesoura/item de teia (decisão do dono: nada cai); sons próprios da teia ainda não existem.
