# ADR 0167 — Decaimento das folhas e enxada como ferramenta delas (v0.261.0)

**Estado:** aceita (07/12/2026). Ciclo do ADR 0116: análise da Wiki ("Leaves") e do código apresentada ao dono; ele aprovou implementar o decaimento e a enxada (a versão enxuta da proposta: só folhas geradas decaem, sem bit de persistência).

## Wiki → Orvalis
- Wiki: folha some quando não há tora a até 6 blocos (táxi, passando por folhas), no random tick (~68 s por bloco); folha posta pelo jogador não decai; dureza 0,2, ferramenta certa = enxada (0,15 s madeira, 0,1 s pedra); decaindo solta muda 5 %, graveto 2 %, maçã 0,5 % (carvalho).
- Antes: folha nunca decaía (copa flutuando após cortar o tronco); sem ferramenta certa.

## Decisão
- **`titan/leaves.ts` (puro):** `leafDistance` (busca até `LEAF_RANGE` 6, só por folhas), `seedLeaves` (vigia as folhas geradas ao redor de uma tora/folha retirada), `tickLeaves(volume, dt, rng)` (sorteio por folha com média `LEAF_TICK_MEAN_S` = 4096/3/20 ≈ 68,3 s; se ainda há tora, firma; senão `volume.remove`).
- **Só folha gerada decai** (`isGeneratedLeaf`: célula sem edição). Folha posta pelo jogador é edição e nunca decai — sem bit novo, **sem mudança de save**.
- **Estado no `TitanVolume`** (só de execução): `leafWatch`, fila `takeLeafPending` (alimentada em `set` quando tora ou folha sai) e `leafSeedsFromEdits` (ao reabrir, vigia onde toras da base já foram cortadas). Chamado no jogo (`!client`) e na sala (servidor); o aparelho em sala só espelha as edições pelo `onSet`. **Protocolo e save iguais.**
- **Enxada:** `blockToolOf(folha)` = `'hoe'` (tempo da Wiki pela fórmula de `breaking.ts`: 0,3 s mão, 0,15 s enxada de madeira, 0,1 s de pedra; desgaste −1).

## Fica de fora
Drops do decaimento (muda, graveto, maçã: os itens não existem) — a folha quebrada pelo jogador continua soltando o próprio bloco; tesoura/Toque Suave; folha persistente por bloco (se o dono quiser que a folha posta na posição da gerada nunca decaia, exigirá bit por célula); fogo e pistão; waterlog.
