# ADR 0217 — Muda de árvore: item, plantio, crescimento e folhas crescidas (v0.313.0, `TITAN_SAVE_VERSION` 9)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 com "Aprovado" na proposta (Wiki "Sapling").

## Wiki
Muda posta em grama, terra, terra grossa, podzol ou terra arada (bloco de cima com luz ≥ 9); a cada random tick avança um estágio com chance 1/7 e, no segundo, vira a árvore (precisa de espaço). A folha que cresce decai como a gerada. Folhas soltam a muda da espécie com 1/20.

## Decisão
1. **Itens 194–196 e blocos 486–488** (`T.SAPLING_OAK/CHERRY/BIRCH`, `T_MAX` 488): não sólidos, alvo da mira e coletáveis sem ferramenta (`isSapling`, `isTarget`, `isCollectBlock`); modelo em cruz do ícone (`FLORA_CELLS`, células 194–196; o atlas de itens 4 × 49 fica cheio, **item novo é o 197 e amplia**); caixa de mira estreita em `modelBox`.
2. **Solo** só grama e terra (`saplingSoil`; sem terra arada nem caminho, adaptação do Orvalis); o plantio recusa outro solo e a quebra do solo derruba a muda como item (`releaseSapling`).
3. **Crescimento** em `titan/saplings.ts`: random tick (`CROP_TICK_MEAN_S`), luz ≥ `SAPLING.light` 9 (`cropLight`), e **um sorteio só `SAPLING.grow` = 1/14** (a média dos dois estágios de 1/7 da Wiki, ≈ 16 min; a muda não guarda estágio, é só um bloco editado). Troque o número só ali.
4. **Forma** = a da árvore do gerador: `titan/orvalis/trees.ts` (`treeBlockOf`, `CROWN`, extraído sem mudar nenhum resultado; **gerador e versão intactos**). Tronco de 4–6 (+1 bétula) por seed + célula; tronco precisa de ar/folha, a copa só ocupa ar.
5. **Folhas crescidas** entram em `volume.grownLeaves` (vai em `header.grown`, campo opcional, `TITAN_SAVE_VERSION` 9) e `isGeneratedLeaf` as aceita: decaem como as geradas; a posta pelo jogador segue sem decair (desvio da ideia "marcar a do jogador": marcar a crescida não faz edições antigas decaírem).
6. **Drop**: `leafLoot` ganha a muda da própria espécie 1/20 (`LEAF_DROP.sapling`).
7. Mudas ficam ao ar livre no jogo solo e na sala (`tickSaplings` no jogo e em `room.ts`); ao reabrir, vêm das edições (`saplingsFromEdits`). Protocolo e Costa não mudam (a sala só repassa as células por `onSet`); servidor precisa do pacote novo para crescer e gravar `grown`.

## Pendências
Muda em terra arada/caminho e farinha de osso (a Wiki acelera); árvore de 4 mudas (carvalho escuro); aceite visual em aparelho.
