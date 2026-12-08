# ADR 0179 — Tábuas v2 de carvalho, cerejeira e bétula (v0.274.0)

**Estado:** aceita (08/12/2026). Pedido do dono: refazer as tábuas das três madeiras com menos ruído e geometria de faixas horizontais, 16 × 16; prévia aprovada antes de aplicar.

## Desenho
`scripts/make-orvalis-tabuas.py` (seeds fixas 51–53, repetível, `--out DIR`): **4 tábuas de 4 px** empilhadas; cada uma = linha de brilho + 2 de corpo + linha de junta; corpo médio nas tábuas 0/2 e escuro nas 1/3; **uma emenda vertical de 1 px por tábua, escalonada** (colunas 5, 12, 3, 10); 2 traços de veio de 3 px por tábua; **sem ruído por pixel**. Os 4 tons de cada madeira vêm da tábua anterior (carvalho `#7B5436 #A67143 #BC8850 #D3A368`; cerejeira `#8C534D #BB7664 #CE8A74 #E1A78E`; bétula `#A28B67 #C8B188 #D7C39D #ECD8B3`).

## Onde entra
- Bloco de tábuas (3 tiles) e a base da Mesa de Carpintaria: `tabua-<madeira>` no manifesto do pacote Krita (precedência no atlas).
- **Laje e degrau casam com o bloco** (duas lajes se fundem na tábua): `laje-<madeira>-topo` = a tábua; `laje-<madeira>-face` = as 8 linhas de baixo (16 × 8); no degrau, `make-orvalis-madeira-familia.py` deriva topo, espelho (metade de baixo) e perfil (o L: quadrante de cima à esquerda vazio) da tábua v2 por `plank_v2`/`from_plank`; a arte antiga do Drive continua no disco como reserva se o arquivo v2 faltar.
- Textura da Cerca e do Portão (`titan-cerca-madeira.webp`) lê a mesma tábua v2.
- **Fora do escopo (ficam como estão):** a arte própria da Mesa de Carpintaria (topo, lateral, frente), das portas e dos alçapões.

## Pipeline
`make-orvalis-tabuas.py` → manifesto Krita → `make-orvalis-madeira-familia.py` → `make-orvalis-voxel-arte.py` (ícones) → `make-titan-atlas32.py` → `make-titan-arte32.py`. Mudaram só os tiles de tábua/laje, os ícones `tabuas_de_*` e `laje_de_*`, `titan-degrau-madeira.webp`, `titan-cerca-madeira.webp` e as células correspondentes do atlas de itens; nenhum id, save ou protocolo.
