# ADR 0189 — Combate rápido: ritmo, combo, esquiva e retorno de acerto (v0.284.0)

**Estado:** aceita (08/12/2026). Pedido do dono: combate mais rápido e dinâmico, no espírito de um jogo de tiro em primeira pessoa (Fortnite); aprovados F1 e F2. *Nota ADR 0116:* decisão do dono de **afastar-se da Wiki** de propósito; a Wiki (ADR 0170) continua a base e os números abaixo são **adaptações do Orvalis**, centralizadas para ajuste.

## Decisão
- **Ritmo (F1):** pausa por ferramenta em `attackCooldownOf`: punho 0,2 s; espada, adaga e clava 0,35 s; picareta 0,5 s; pá e enxada de madeira 0,6 s; enxada de pedra 0,35 s; machado 0,8 s. Dano por golpe igual (o DPS sobe ~1,7×).
- **Combo:** golpes seguidos em até `COMBO_WINDOW_S` 1,2 s; o 3º recua `COMBO_KNOCK` 1,6× e zera (`comboStep`; o servidor guarda `Player.combo`).
- **Esquiva:** `titan/dash.ts` (puro): tecla C ou Shift direito, botão ⇢ no toque; impulso `DASH_KNOCK_SPEED` 20 m/s por `Body.kx/kz` (~3 m), invulnerável `DASH_INVULN_S` 0,3 s (`takeHit` devolve falso), recarga 2 s. Só do aparelho (a vida do jogador já é local).
- **Grunho mais agressivo:** intervalo 1 s (era 1,5), gesto 0,4 s com acerto em 0,22 s (era 0,5/0,3).
- **Retorno (F2):** marcador de acerto em X (branco; dourado no crítico; vermelho no abate), número de dano flutuante, som (`playHitMark`), tremor curto de câmera ao acertar (leve) e ao ser acertado (forte), indicador direcional do golpe levado (`titan-hurtdir`, usa `fx`/`fz` do `hurt`). Só na 1ª pessoa.
- **Protocolo 14:** `applied` leva `hit` (`d` dano efetivo, `c` crítico, `k` abate) para a sala também mostrar o marcador.

## Fora desta entrega
Grude de mira em alvo próximo, variação de golpe do Grunho (investida, golpe duplo), flash colorido do mob ferido; **F3 (arco, projéteis na sala) e F4 (escudo regenerável, troca instantânea de arma)** com ADR próprio.

## Dependência
`npm run build:net` + `sync-net` no `orvalis-servidor` (servidor antigo recusa o protocolo 14).
