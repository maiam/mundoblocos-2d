# ADR 0218 — Fluxo da água (v0.314.0, sem mudança de save nem de protocolo)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 com "Aprovo recomendado" (opção 1: fluxo + balde + destruição, jogo solo e servidor; fonte infinita na entrega seguinte). Fonte: Minecraft Wiki "Water" (leitura parcial: o início literal e o resto resumido).

## Wiki
Fonte espalha 7 blocos na horizontal a 1 bloco por 5 ticks (4 blocos/s); a água desce até apoio e, ao pousar, espalha de novo; leva tochas, plantas e esteiras (item solto); o balde só recolhe fonte; a fonte infinita (2 fontes + apoio) fica para depois.

## Decisão
1. **`titan/water.ts`** (puro sobre o volume): `FLOW_RANGE` 7, `FLOW_STEP_S` 0,25, `FLOW_MAX_PER_STEP` 24. Nível em `TitanVolume.flow` (8 caindo, 7…1 alcance); fonte = `T.LAKE` fora de `flow`. Reavaliação só onde algo mexeu (`TitanVolume.set` enfileira a célula e as vizinhas quando há água por perto); secar cai por níveis quando a fonte some.
2. **Cada célula de fluxo é `T.LAKE` cheio** (desenho, física, luz, hidratação e botes seguem iguais; sem superfície inclinada — adaptação) e **não vai ao save** (`dirtyChunks` a filtra, também no snapshot da sala); ao reabrir, as fontes editadas refazem o fluxo (`waterSeedsFromEdits`).
3. **Balde:** recolhe só fonte (`flow.has` recusa); some a regra "só a superfície do lago"; despeja em qualquer altura (some `LAKE_LAST_Y` do despejo) e despejar numa célula de fluxo a torna fonte (`makeSource`).
4. **Lavar:** tocha, esteira e muda viram item; planta cultivada é arrancada por `releaseCrop` (`stepWater` em `actions.ts`).
5. Jogo solo (`titanGame.ts`) e sala (`room.ts`) chamam `stepWater`; o aparelho em sala só espelha as edições (`onSet`). Os dois mundos usam as mesmas regras.

## Fora do escopo (pendências)
Fonte infinita (A2); corrente que empurra o corpo e os itens; superfície inclinada por nível; obsidiana/pedregulho (sem lava); a água que cai de altura não amortece/mede por nível; `eyeDepth`/mergulho acima de Y = 64 usa a superfície do lago.
