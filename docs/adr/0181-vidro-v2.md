# ADR 0181 — Vidro v2 (v0.276.0)

**Estado:** aceita (08/12/2026). Pedido do dono: refazer o bloco de vidro; 3 versões mostradas, **a A foi a escolhida**.

## Desenho
`scripts/make-orvalis-vidro.py` (determinístico): tile de **16 × 16** com **moldura de 1 px** azul-acinzentada, **miolo totalmente transparente** (realce translúcido de 1 px junto à moldura em cima e à esquerda) e **dois reflexos diagonais**. A arte anterior (`orvalis_vidro_transparente_32x32.png`, do Drive) era um desenho de caixa de vidro, não uma face de bloco.

## Onde entra
- Tile `vidro` no manifesto do pacote Krita (precedência no atlas de terreno); o vidro segue na malha translúcida à parte (ADR 0150), então o alfa vale no jogo.
- Ícone do item 178: a lista de 32 px (`arte32/itens.json`) perdeu o 178 e `arte16/itens.json` ganhou `orvalis_vidro_16x16.png` (mesma arte, copiada pelo script; **um item nunca está nas duas listas**, ADR 0143); máscara de item regenerada (`itemMasks.json`).
- Pipeline: `make-orvalis-vidro.py` → `make-titan-atlas32.py` → `make-titan-arte32.py` → `make-titan-item-masks.py`. Nenhum id, save ou protocolo muda. As versões B (chanfrada) e C (4 painéis) ficaram só como prévia; fosco, tingidos e vidraças do Drive seguem sem uso.
