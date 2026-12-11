# ADR 0252 — Chuva sob teto, vila sem voadores e mais morcegos e aranhas (v0.356.0)

**Estado:** aceita (11/12/2026). Correção pedida pelo dono (relato de jogo na sala 102); ajuste de números adaptados, sem regra nova de mundo.

## Problemas e decisão
- **Chuva dentro da caverna:** a camada de chuva só olhava a água. Agora `TitanRenderer` lê `volume.skyLight` na célula do olho e escala a chuva por `RAIN_SHELTER_MIN` (6) a 15, suavizado (`skyOpen`); o som da chuva usa o mesmo fator. Só visual/som; a luz e o clima não mudam.
- **Animais "voando" sobre a cerca:** a fauna de fazenda foi simulada 4000 passos (cercados da Costa v122, com pânico): nenhum sai do cercado nem sobe mais que 0,12 m. O que sobrevoa a cerca são os **passarinhos** (voadores ambientes, ADR 0206): `tickAmbient` não os faz nascer e **remove os que entram na vila** (`TerrainGen.village` + `AMBIENT.villageMargin` 3 m). Voadores fora do muro seguem iguais.
- **Poucos morcegos e aranhas:** `AMBIENT` — morcego `batCap` 3→6 e `batChance` 0,35→0,7; aranha `spiderCap` 3→6, `spiderTotal` 8→16, `spiderChance` 0,3→0,7; `total` 24→32; sorteios de lugar `caveTries` 16 (salão e labirinto são estreitos perto de quem joga). Adaptações do Orvalis (a Wiki não dá densidade de aranha em câmara).

## Consequências
Sem mudança de gerador nem de protocolo (23); o servidor precisa do pacote novo (o `tickAmbient` roda na sala). Testes: `ambiente252.test.ts`.
