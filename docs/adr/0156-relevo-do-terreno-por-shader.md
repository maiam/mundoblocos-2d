# ADR 0156 — Relevo do terreno por shader, sem normal map (experimento; auditoria #58, v0.237.0)

**Estado:** aceita como **experimento desligado por padrão** (28/11/2026). Pedido do dono: "melhorar o visual com normal map". Ciclo da ADR 0116 feito no chat (abordagem A, alcance só terreno e blocos).

## Decisão
1. **Sem arte nova:** em vez de um atlas de normais, o shader do terreno (`opaqueMat`, `patchDayLight` com a opção `relief`, GLSL em `RELIEF_GLSL` de `render/titanRenderer.ts`) usa o **brilho do próprio texel como altura**. O gradiente entre os 4 texels vizinhos (amostragem `nearest`, nunca suavizada) inclina a normal da face; a base tangente vem das derivadas de tela (`dFdx`/`dFdy` de `vRelPos` e `vMapUv`), então nenhuma textura é girada e não há atributo novo no mesher.
2. **Luz:** direção do sol (ou da lua, à noite) vinda de `skyAt` (`reliefSun`); o fator na cor é a **diferença** entre a iluminação da normal inclinada e a da face plana (`clamp ±0,32`), então o sombreado fixo por face, a luz do céu e a de bloco seguem como estão (sem iluminação dupla). A força cai à noite (piso 0,3 da hora do sol) e some junto com a luz do dia.
3. **Alcance:** só o terreno opaco (o atlas de terreno). Vidro, líquido, modelos de bloco, mobs, NPCs, plantas e a mão **não** têm relevo; a luz de tocha também não tem direção.
4. **Ativação:** `?relevo=1` (`TitanRenderer.setRelief`); **desligado por padrão** até o dono aprovar o visual. Sem mudança de mapa, save, protocolo ou servidor.

## Consequências
Custo: 4 leituras de textura a mais por pixel de terreno (a medir em celular com `?fps=1`). Vazamento mínimo na borda de tile do atlas (o preenchimento de 2 px basta). **Pendentes:** decidir se vira padrão (e se ganha opção no menu), medir desempenho no celular, B (atlas de normais pintado/gerado) se a derivação por brilho não bastar, relevo em modelos de bloco (muda o atlas de cada material), luz de tocha com direção.
