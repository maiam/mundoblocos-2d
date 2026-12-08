# ADR 0178 — Toras v2 de cerejeira e de bétula (v0.273.0)

**Estado:** aceita (08/12/2026). Pedido do dono: refazer a textura das toras de cerejeira e de bétula (topo e lateral, 16 × 16) usando a nova tora de carvalho como referência; prévia aprovada antes de aplicar (laterais na 1ª prévia, topos com anéis quadrados regulares na 2ª).

## Regras do desenho
- **Topo:** anéis quadrados concêntricos regulares (distância de Chebyshev à borda: casca, escuro, médio, escuro, médio, escuro, médio, miolo claro); o ruído só troca o tom **dentro** do anel (falhas raras no escuro, pontos claros no médio), nunca desloca pixels de anel. 3 tons.
- **Lateral:** casca em manchas verticais (colunas alternam escuro/médio com 18 % de inversões, pontos do tom mais escuro e do mais claro); a bétula ganha marcas escuras horizontais de 2 px. 4 tons.
- **Paletas** (escuro → claro; o topo usa só os três últimos): cerejeira `#422B35 #704450 #9F6265 #CE8872`; bétula `#716052 #A69379 #D5C8AD #F2E7D0`.
- Gerado por `scripts/make-orvalis-toras.py` (seeds fixas 41/43, repetível; `--out DIR`); os PNGs `*_v2_16x16.png` entram no pacote `krita-pixelart-16px` e no `tiles.json` do pacote (que tem precedência no atlas). Os PNGs de 16 px antigos ficam no disco, sem uso.

## Pipeline
`make-orvalis-voxel-arte.py` (ícones `icones32/tora_de_{cerejeira,betula}.png`) → `make-titan-atlas32.py` (atlas de 32 px e de 8 px) → `make-titan-arte32.py` (atlas de itens). Só mudaram os tiles das toras, os dois ícones e as células dos itens correspondentes; nenhum id, save ou protocolo.
