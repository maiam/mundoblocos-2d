# ADR 0234 — Água: altura por passo do fluxo e secamento imediato (v0.333.0)

**Estado:** aceita (10/12/2026), pedido do dono, aprovado após o ciclo da ADR 0116. Continua a ADR 0218 (fluxo) e a 0219 (fonte infinita).

## Wiki × Orvalis
A Wiki (Water) desenha a altura pelo nível (fonte 8/9, −1/9 por nível; água com água em cima = cheia) e **não descreve** o secamento instantâneo; no jogo, o fluxo secava nível a nível (~11 s) e toda célula era um cubo cheio. **Regra do Orvalis (decisão do dono):** a fonte fica com 100 %, o 1º bloco de fluxo com 90 %, o 2º com 80 % … o 7º com 30 % (`FLOW_HEIGHT_STEP` 0,1); água caindo e água sob outra água = 100 %. Ao quebrar a fonte, **todo o fluxo que dependia só dela some na mesma hora**; o que ainda é alcançado por outra fonte fica (com o nível refeito a partir das fontes que restam).

## Como
- `water.ts`: `liquidHeight(v, x, y, z)` (pura, lê `flow`) e `purge`, chamada em `evaluate` quando uma célula de fluxo perde suprimento (`want < cur`): junta o fluxo ligado, recalcula os níveis só a partir das fontes existentes (queda = 8, lado = nível − 1) e remove o que ninguém alcança; nunca use os níveis guardados para isso (carregam o alcance da fonte que saiu).
- `mesher.ts`: `Builder.face(…, top, bot)`; o líquido sobe até `liquidHeight`; a lateral de uma célula mais alta ao lado de água mais baixa desenha só a faixa acima do vizinho; só vale quando `volume.flow` tem algo. Mudar só o nível refaz a malha (`TitanVolume.markSections`, agora público).
- Só desenho: física, luz, balde, botes e save iguais.

## Dependência (sala)
O secamento vale na sala (o servidor roda `tickWater`; o aparelho recebe as células removidas por `onSet`). A **altura reduzida só aparece no jogo solo**: o aparelho em sala não conhece `flow` (só recebe `set` de `T.LAKE`) e desenha tudo a 100 %. Para espelhar, o servidor precisaria mandar o nível de cada célula (campo novo → `TITAN_PROTOCOL_VERSION` 19, jogo e servidor juntos); registrado em `NEXT_STEPS`.
