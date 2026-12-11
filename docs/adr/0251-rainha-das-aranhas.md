# ADR 0251 — Rainha das Aranhas (v0.355.0, Costa v122, protocolo 23)

**Estado:** aceita (10/12/2026). Entrega 4b de 4 da **grande caverna da sala 102** (ADR 0247), aprovada pelo ciclo da ADR 0116 (proposta da entrega 4: vida 100, dano 6, espólio, renasce em 10 min; "pode seguir").

## Wiki → Orvalis
A Wiki não tem esta criatura (Wither 300 e Warden 500 são brutais demais). Molde: o Grunho (`grunho.ts`: coleira, volta em 10 min) sobre o motor das aranhas (ADR 0249). Números adaptados.

## Decisão
- `FaunaKind` `rainha`, parte de `isSpider`/`isAmbient` (nunca vai ao save). `QUEEN` em `spider.ts`: vida 100, caixa 2,2 × 1,2 m, mordida 6 a cada 1,5 s (alcance 2,4), persegue a 3,6 m/s, **hostil mesmo no claro**, vê a 20 m, **coleira de 14 m** do centro da câmara (solta o jogador e volta). `stepSpider` serve às três espécies.
- **Nasce por `tickAmbient`** em `TerrainGen.queen` (novo, opcional; Costa v122 = centro da câmara do labirinto, Y −40): uma só, com jogador a ≤ 40 m e todos a > 12 m; abatida, `AmbientState.queenWait` = 600 s. Longe (56 m) some e volta inteira.
- Espólio garantido: Fio 6–10 e Olho de Aranha 2–4; 60 de XP, nível 8 (`KILL_XP`). **Sem baú** (decisão do dono). Barra de vida `.titan-boss` quando ela está a ≤ 20 m.
- Arte: `rainha` em `scripts/make-orvalis-aranhas.py` (roxa, olhos dourados) → `make-orvalis-fazenda.py` (`orvalis-fazenda-rainha.webp`). Nunca edite à mão.
- `COSTA_GENERATOR_VERSION` 122 (mapa igual à v121), **`TITAN_PROTOCOL_VERSION` 23** (`rainha` em `WireFauna.k` e `hurt.kind`): jogo e servidor juntos.

## Consequências / pendências
Sem investida (o Grunho tem); pode vir depois. Testes: `rainha.test.ts`. Verificado no navegador: v122 e barra de vida (o modelo foi conferido no atlas, não em jogo: a câmara fica longe da espiral).
