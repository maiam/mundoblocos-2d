# ADR 0174 — Folhas procedurais de 16 × 16 com 30 % de furos (v0.268.0)

**Estado:** aceita (07/12/2026). Pedido do dono: refazer a textura das folhas das árvores — **16 × 16 px, procedural, ruído alto e 30 % de pixels transparentes**. Mudança visual (não é regra de mundo): o ciclo da ADR 0116 não se aplica; a luz já tratava a folha como transparente (`blocksLight`, ADR 0119).

## Decisão
1. **Arte:** `scripts/make-orvalis-folhas.py` gera as três folhas (carvalho, cerejeira, bétula), seed fixa: ruído por pixel = 60 % branco + 25 % de valor em células de 2 px + 15 % em células de 4 px; 7 degraus da paleta anterior de cada folha pelos quantis 3/15/28/26/16/9/3 %; **77 de 256 pixels (30,1 %) transparentes**, espalhados (no máximo 1 vizinho já furado) e com o RGB do tom médio (nunca preto). Arquivos `orvalis_folhas_*_proc_16x16.png` em `krita-pixelart-16px/`; o `tiles.json` do pacote aponta para eles (as artes antigas ficam, sem uso). O atlas de 32 px dobra os pixels sem suavizar (ADR 0143).
2. **Recorte de verdade:** o `opaqueMat` do terreno ganhou `alphaTest: 0.5`. Antes os furos (as artes antigas já tinham ~32 %) saíam como manchas escuras. Os demais tiles do atlas são opacos na área usada; vidro tem malha própria.
3. **Malha:** com furos, a copa precisa de profundidade. `meshSection` desenha a face entre **folha e folha** e a face do cubo comum voltada para uma folha (`isLeaves(nb)` junto de `!isFull`/`isGlass`; vale também para laje e esteira). Custo medido em 16 seções × 2 seeds do Orvalis: 61 087 → 84 796 quadrados (+39 % na região com árvores).
4. **Ícones:** os 3 ícones de bloco de folha foram refeitos pelo script de arte (`make-orvalis-voxel-arte.py`) e entraram no atlas de itens.

## Consequências
Sem mudança de ids, save, protocolo nem gerador. **Pendentes:** aceite em aparelho (desempenho com copas grandes: o +39 % de quadrados e o `discard` no shader; se pesar, folha-folha só nas faces de cima e de baixo ou LOD das folhas distantes); folhas que caem/partículas; textura de folha para as outras árvores. Testes: `folhasMalha.test.ts`.
