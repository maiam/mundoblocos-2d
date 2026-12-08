# ADR 0188 — Combate: carga, crítico, invulnerabilidade e recuo (v0.283.0)

**Estado:** aceita (08/12/2026). Pedido do dono: melhorar o combate; aprovados os blocos **A** (sensação) e **B** (carga e crítico) da proposta, com recuo e tempos adaptados. *Nota ADR 0116:* Wiki consultada (invulnerabilidade de 10 tiques, barra de ataque, crítico); os números de recuo em m/s e o meio tique de folga são **adaptações nossas** (a Wiki não os dá em m/s).

## Decisão
- **Carga do golpe (B):** `attackProgress(desdeOUltimoGolpe, pausa)` = (t + ½ tique)/pausa, limitado a 0..1; dano = arma × `chargeFactor(p)` = 0,2 + 0,8·p². A pausa por ferramenta (`attackCooldownOf`, ADR 0170) deixou de **bloquear** o golpe: só vale a pausa mínima `MIN_STRIKE_GAP_S` = 0,1 s; bater antes de a barra encher só enfraquece.
- **Crítico (B):** +50 % (`CRIT_MULT`) com `p ≥ CRIT_MIN_PROGRESS` 0,848 e jogador **caindo** (`isFallingStrike`: vy < 0, fora de chão, água e escada, sem correr). Na sala o servidor não vê sprint nem queda: o aparelho declara o crítico (`c: 1` no golpe) e a sala só o aceita com a barra quase cheia; a **carga a sala calcula** pelo próprio relógio (`strikeOpts`).
- **Invulnerabilidade (A):** `INVULN_S` 0,5 s para jogador e mobs (`titan/hit.ts`, `invulnDamage`): dentro da janela só vale a diferença para o maior dano; fora, tudo. Mobs usam o `hurt` (s desde o golpe) e `lastDmg` (só de execução); o jogador, `takeHit` em `titanGame.ts` (queda, Farejador, Grunho e sala passam por ele).
- **Recuo (A):** `Body.kx/kz` (decai por `KNOCK_DECAY` em `physics.stepOnce`, soma à caminhada), `knockFrom`/`knockMob` (`KNOCK_SPEED` 6 m/s, pulinho de 3,2 m/s no chão). Mobs recuam ao levar o golpe e o jogador ao ser acertado.
- `attackCreature/Fauna/Grunho(…, StrikeOpts)` devolvem `crit` e o dano **efetivo** (`dealt`); `hurtGrunho/Farejador/Fauna` devolvem `{dead, dealt}`.
- **Protocolo 13:** golpes ganham `c?: 1`; `hurt` ganha `fx`/`fz` (origem, para o recuo do jogador). Jogo e servidor juntos.

## Fora (não aprovado ainda)
Armadura de couro (C), escudo (D), arco (E), varredura da espada, Força/Fraqueza, encantos; **flash/som próprio do Grunho ferido** (hoje: recuo visual `hurt` já existente + recuo físico novo).

## Dependência
`npm run build:net` neste repositório + `npm run sync-net` no `orvalis-servidor` (o servidor antigo recusa o protocolo 13).
