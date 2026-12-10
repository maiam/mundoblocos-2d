# ADR 0250 — Labirinto das Aranhas (v0.354.0, Costa v121, sem mudança de protocolo)

**Estado:** aceita (10/12/2026). Entrega 4a de 4 da **grande caverna da sala 102** (roteiro na ADR 0247), aprovada pelo ciclo da ADR 0116: o dono respondeu "sem teia, sem baú de recompensa, em duas partes (4a labirinto e rampa; 4b Rainha)".

## Wiki → Orvalis
- A Wiki não tem labirinto; a referência é o Covil das Aranhas do Orvalis 2D arquivado (`docs/archive/2d/dungeon.md`): *growing tree* (75 % o nó mais recente, 25 % um qualquer), circuitos ~9 %, câmaras de 2 × 2 nós e câmara final de 3 × 3 nós com uma única passagem. Corredores de 3 × 3 da Mina da Wiki, aqui 3 de largura × 4 de altura. **Sem teia, sem spawner, sem baú.**

## Decisão
- `titan/orvalis/labirinto.ts` (puro, função da seed; `MAZE`, `buildMaze`): grade de 16 × 12 nós de 4 × 4 blocos (3 abertos + 1 de parede) em x −24…40, z −60…−12, piso Y −40; árvore geradora a partir de um nó encostado no **salão redondo** (raio 12 em volta da torre, pilar central), bifurcações, becos sem saída, circuitos, 3 câmaras de 2 × 2 nós e a **câmara da Rainha** (11 × 11, altura 6) no canto mais distante, com **uma única passagem** para o nó mais fundo da árvore (vazia nesta entrega; a Rainha é a 4b).
- **A escada em espiral continua** da porta do salão (Y 10) até o piso do labirinto (`buildCave(…, deep)`, `CAVE.deepBottom` −40); v119/v120 ficam idênticas.
- Tochas: 8 no salão redondo e ~10 % dos nós (`wallTorchId`, por `TerrainGen.lights`). As aranhas passam a nascer no labirinto (`inHall` = salão ou `maze.spawnable`, o resto da ADR 0249).
- `COSTA_GENERATOR_VERSION` 121 (`isCostaVersion` 101–121). Sem mudança de protocolo (22); servidor com pacote novo.

## Consequências / pendências
Testes: `labirinto.test.ts` (determinismo, três seeds com BFS de caminhada: tudo alcançável, câmara com uma passagem, tochas, v120 sem labirinto). Verificado no navegador (descida pela espiral até o piso, corredor com tocha). Próximo: 4b, a Rainha das Aranhas (propor/seguir a ADR 0116 já aprovada: vida 100, dano 6, espólio, renasce em 10 min).
