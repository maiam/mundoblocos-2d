# ADR 0241 — Herói na sala: XP, nível e atributos online (entrega 3, v0.345.0, protocolo 20)

**Estado:** aceita (10/12/2026). Continuação dos ADR 0239 e 0240 ("Segue próximos passos"). Regra original do Orvalis; sem equivalente na Wiki.

## Decisão
- **O servidor é a fonte:** cada jogador da sala tem `view.hero` próprio (`playerView` herda do mundo, por isso `hero` entra em `own`); as ações compartilhadas (`attack*`, `breakOrCollectBlock`, `collectCrop`, `reelIn`, `craftFor`) já concedem XP em `awardXp`, então a sala só repassa o resultado. O aparelho nunca concede XP em sala.
- **Protocolo 20:** mensagem `hero` (servidor → cliente, `HeroData` + `fx` opcional com os avisos de XP/nível; enviada quando `heroSignature` muda ou há avisos pendentes), ação `spend` (`vigor`/`forca`/`destreza`; o servidor valida e aplica `spendPoint` + `applyHeroBonuses`), `lv` em `TitanPlayerInfo` (rótulo "Nv N · nome" sobre o jogador), `hero` em `welcome.you`.
- **Save da sala:** `SavedPlayer.hero` opcional (sem mudar `TITAN_SNAPSHOT_VERSION`; ausente = herói novo).
- **Cliente:** `client.ts` troca `s.hero` ao receber `hero`, reaplica `applyHeroBonuses` e enfileira `heroEventsFromWire(fx)` (validado, ≤ 16) em `heroFx` (limite 32).
- **Correção:** `vitalsFromData` usa `MAX_HEALTH_CAP` (30) em vez de 20; antes, vida acima de 20 voltava a 20 ao reabrir o save.
- **Servidor `orvalis-servidor`:** precisa do pacote novo (`build:net` + `sync-net`); sem ele o jogo novo recusa a sala por versão.

## Pendente
Entrega 4: profissões (Mineração/Colheita/Pesca/Combate), títulos, nível nos mobs.
