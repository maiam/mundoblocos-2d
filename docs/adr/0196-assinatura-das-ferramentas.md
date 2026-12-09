# ADR 0196 — Assinatura de efeito de cada ferramenta: gesto, rastro, som e partículas (v0.291.0)

**Estado:** aceita (09/12/2026); proposta aprovada pelo dono do produto (7 ferramentas, sem tremor de câmera, efeito só local). Não é regra de mundo (nenhum número de dano, tempo ou alcance muda), então não passou pelo ciclo da ADR 0116; os números são adaptações do Orvalis, a confirmar no aparelho.

## Contexto
Todas as ferramentas compartilhavam o mesmo gesto de golpe (só o repouso mudava), o mesmo som (`playStrike` no ar, `playHit` pelo material do bloco) e as mesmas partículas de quebra (ADR 0177).

## Decisão
- **`titan/toolFx.ts` é a única fonte (puro, sem THREE/DOM/`Math.random()`):** `fxOf(item)` (= `ToolKind` do item, `null` sem ferramenta), `TOOL_FX` (rastro e sabor de partículas por ferramenta), `TOOL_SOUND` (camadas de som sintetizado: sopro, impacto, camada sobre o golpe do bloco por material), `burstFxOf`, `sparksOn`, `crescent`/`trailAlpha`/`trailReach`. Nunca valor solto no jogo, no renderer ou no som.
- **Gesto** (`render/heldPose.ts`): estilos `pickaxe`, `axe`, `shovel`, `hoe`, `sword`, `club` sobre o repouso de `tool`; `ant` (fração do golpe gasta em preparação) + `wRx`/`wY`/`wRz` fazem a mão recuar antes de golpear (picareta, machado, pá, enxada, clava); a pá gira ao contrário (concha para cima), a enxada puxa para o corpo, a espada corta de lado. Adaga usa o gesto da espada; arco e demais seguem em `tool`.
- **Rastro:** crescente translúcido na cena da mão (`TitanRenderer.updateTrail`), riscado conforme o golpe avança e apagado em seguida; dourado no golpe crítico (`swingHand(crit)`). Só com ferramenta na mão.
- **Som** (`gameAudio.ts`, Web Audio, sem arquivos): `playSwish(fx)` no começo de cada golpe (o renderer avisa por `takeSwing()`, o jogo toca depois do `view.render`); `playToolHit(fx, material)` como camada sobre o golpe seco do bloco (picareta: "tink" na rocha/gelo e abafado na areia; machado: "thunk"; pá: raspão; enxada: baque macio); `playStrike(fx)` troca o impacto genérico por "shing" (espada/adaga) e baque grave (clava). O arco mantém o estalo do disparo (`playBowShot`), sem sopro.
- **Partículas** (`titan/particles.ts`): `Particle` ganha `size`/`grav`/`bounce`/`tint` opcionais; sabores por ferramenta (machado: lascas maiores e mais numerosas; pá: torrões sem quique; enxada: poeira miúda; clava: pedaços maiores) e **faíscas** laranja da picareta só sobre rocha e gelo (`sparksOn`). Sem `fx`, o resultado é idêntico ao de antes (ADR 0177).
- **Escopo:** efeito só do próprio jogador (como a ADR 0177); fora do save e da rede, protocolo segue 15.

## Fora de escopo / pendências
Tremor de câmera (recusado); outros jogadores da sala verem e ouvirem o golpe (exige campo na rede e `TITAN_PROTOCOL_VERSION`); ranger da corda ao esticar o arco (não há evento de "esticar", a carga é o tempo desde o último disparo); conferir no aparelho a leitura do rastro e das faíscas.
