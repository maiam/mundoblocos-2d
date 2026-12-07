# ADR 0176 — Limpeza de assets e scripts sem uso (v0.270.0)

**Estado:** aceita (07/12/2026). Pedido do dono: análise minuciosa dos assets sem uso e limpeza do repositório.

## Método
Os 55 scripts de `scripts/` rodaram numa cópia descartável com `open`/`listdir`/`glob` instrumentados; o resultado foi cruzado com `src/render/art/titan.ts`, `index.html`, `docs/` e os scripts. De 1.320 arquivos em `assets-src/` (83 MB), 510 são lidos por algum script; 810 (14,4 MB) não.

## Removido (63 arquivos de `assets-src/`, 13,6 MB; 7 scripts; 1 asset)
- `assets-src/titan/`: `balde` (GLBs, ADR 0097 aboliu GLB na mão), `conceito`, `farejador` (1), `junco` (1), `lanterna` (2), `margem` (2), `fabricacao` (2), `cultivo` (2) — pastas e arquivos sem leitura por script nem uso.
- `assets-src/orvalis-voxel/`: `mobs` (27 ilustrações `_128x128` sem `_uv`, que não são atlas), `fogueira` (variações descartadas), `extras`, `cenarios` (arquivos sem leitura).
- `assets-src/materiais/_mascaras`.
- Scripts quebrados: `make-titan-ambar/braseiro/veins/veio-cobre/fabricacao.py` (exigiam o atlas antigo 160 × 280 ou arquivos que não existem mais) e `make-orvalis-fazenda-prancha.py` (`IndexError`).
- `src/assets/titan-atlas-16px.webp`: nenhum código o importava; `make-titan-atlas32.py` deixa de gerá-lo (só 32 px e 8 px).

## Mantido de propósito
- Pacotes de arte documentados "sem uso no jogo" (`iluminacao`, `catalogo`, `mar`, `cultivos`, `vidro`, `alimentos`, `cozinha`, `carvao`): estoque de arte, < 0,3 MB.
- `materiais/*` (arte-fonte descrita em `CONTRATO.md`), `titan/arte16`/`arte32`, `texturas32`, `agua`.
- Scripts `extract-titan-*` (precisam do Blender; rota de regeneração dos modelos).

## Notas
- O histórico git (`.git` ≈ 843 MB) não encolhe com a remoção; reescrevê-lo seria decisão à parte. Os arquivos continuam recuperáveis pelo histórico.
- Dívida: `make-titan-arte32.py` cita o `titan-hotbar-sprites-16px.webp` (cápsula legada), que não existe mais; `make-orvalis-grunho-ficha.py` e `-prancha-provisoria.py` (já em desuso, ADR 0151) citam a prancha removida.
