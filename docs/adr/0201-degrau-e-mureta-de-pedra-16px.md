# ADR 0201 — Degrau e Mureta de Pedra em 16 px originais (v0.296.0)

**Estado:** aceita (09/12/2026); pedido do dono do produto ("refaz o degrau e a mureta de pedra no mesmo estilo"). Fecha a pendência da ADR 0200 (eles destoavam da pedra lisa nova). Só arte: sem regra, modelo, save ou rede.

## Decisão
- `scripts/make-orvalis-blocos16.py` ganha `pedra_obra()`: fontes de 16 px `texturas32/degrau-pedra/{topo,frente,perfil}_v2.png` (topo = pedra lisa; frente = metade de baixo; perfil = L, patamar baixo inteiro + quarto de cima à direita) e `texturas32/mureta-pedra/{topo,face}_v2.png` (topo nas linhas 4–11, face nas 4–15; pedras irregulares de junta escura). Mesma pedra e mesma luz (aresta clara em cima, escura embaixo) dos tiles da ADR 0200.
- `make-orvalis-degrau.py`, `make-orvalis-mureta.py` e os ícones isométricos (`make-orvalis-voxel-arte.py`) leem **só** os `_v2`; a arte de 32 px do Drive (`assets32/orvalis_degrau_pedra_*`, `orvalis_mureta_pedra_*`) deixa de ser lida (fica no disco, sem uso — candidata à limpeza da ADR 0176). Tiras `titan-degrau-pedra.webp`, `titan-mureta-pedra.webp`, ícones 60 e 61 regenerados; modelo, UVs e caixas não mudam.
- Continua como estava: degrau/cerca/porta de **madeira** (já derivados da tábua v2 e do perfil do pacote), Titã, modelos 3D de cama/baú e criaturas.
