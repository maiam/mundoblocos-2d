# ADR 0207 — Passarinho azul/amarelo, sons dos voadores e revide no agressor exato (v0.302.0, sem protocolo novo)

**Estado:** aceita (09/12/2026); pedido do dono: "Passarinho azul e amarelo apenas por enquanto. Cria os sons… Revide aceita sua recomendação." (aprovado pelo ciclo da ADR 0116)

## Decisão
1. **Cor:** `birdVariant(id)` (`titan/flyers.ts`, hash estável do id) dá 0 (azul) ou 1 (amarelo); o desenho escolhe o atlas por `variant` (`FazendaKey` `passaroAmarelo` em `render/fazenda.ts`, mesmo modelo de caixas). Arte: `make-orvalis-voadores.py` gera `passaro-amarelo_uv_64x64.png` (canário: corpo amarelo, asas âmbar); `make-orvalis-fazenda.py` o converte em `orvalis-fazenda-passaro-amarelo.webp`. A cor é só visual e derivada do id: **não vai à rede nem ao save**.
2. **Sons** (sintetizados, `gameAudio.ts`: `playBirdChirp(gain, yellow)`, `playBatSqueak`, `playWingFlap`, `playFlyerHurt`): regras puras em `titan/sounds.ts` (`FLYER_SOUND`, `flyerCue`, `flapEdge`, `cueGain`; nunca valor solto). Passarinho pia de dia (pousado mais raro, dormindo nunca); morcego guincha baixinho voando e raramente pendurado; asas farfalham a cada batida só de perto; volume cai com o quadrado da distância. Disparo só no aparelho, no laço da fauna de `titanGame.ts`.
3. **Revide no agressor exato:** `Fauna.target` (id do jogador, só de execução); a sala grava o dono do golpe (`strikeFauna`) e o morcego persegue e morde **só ele** (`room.ts`); no jogo solo continua o jogador. Limpa ao fim da perseguição.

## Consequências
- Servidor: `room.ts` mudou → pacote novo (`build:net` + `sync-net`); protocolo segue 16.
- Pendentes: vermelho do passarinho (fora do pedido), gruta (ADR 0209) para haver morcegos.
