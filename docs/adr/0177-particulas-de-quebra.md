# ADR 0177 — Partículas de quebra de bloco (v0.271.0)

**Estado:** aceita (07/12/2026). Pedido do dono: incluir o efeito/animação de quebrar. Aprovada a proposta A + B (rajada final e golpes ao minerar).

## Wiki (ADR 0116)
Breaking: rachaduras progressivas sobre o bloco; o progresso zera ao trocar de alvo ou soltar o controle. Particles: a partícula `block` é produzida ao quebrar, usa a textura do bloco quebrado (pedaço aleatório do tile; transparência dá formas diferentes), é um sprite de frente para a câmera, colide com sólidos e some após uma animação curta. **A Wiki não traz contagem, tamanho, vida, gravidade nem taxa ao minerar** — os números abaixo são adaptações do Orvalis, a confirmar no aparelho.

## Antes
Rachaduras (10 estágios, `setCrack`) e sons de golpe/quebra já existiam; o bloco sumia sem efeito.

## Agora
- `titan/particles.ts` (puro, `rng` injetável, sem THREE): `burstBreak` = `BREAK_COUNT` pedaços sorteados dentro do bloco (64 na v0.271.0; ver "Ajuste"), `burstMine` = `MINE_COUNT` pedaços (3 na v0.271.0) na face apontada a cada golpe (no ritmo de `playHit`); tamanho `PARTICLE_SIZE` 0,12 m, vida 0,5–1 s, gravidade `PARTICLE_GRAVITY` 20 m/s², quique 0,3, teto `MAX_PARTICLES` 400; colisão por eixo contra `isSolid`; encolhe nos últimos 30 %. Recorte = 1 de 4 × 4 partes do tile (`TEXTURE_SUB`), **sempre na direção desenhada** (sem girar/espelhar).
- `TitanRenderer`: `emitBreak(cell, bloco)` / `emitMine(cell, normal, bloco)` e `updateParticles` — uma malha dinâmica (quadrados voltados para a câmera), material próprio (`partMat`: atlas de terreno, `alphaTest` 0,5 para folhas/vidro) com `patchDayLight` sem `sky`: **cor = luz do céu da célula (curva do terreno, piso 5 %), `glow` = `warm(luz de bloco)`**, o dia/chuva continua no uniform; troca de atlas na isométrica junto do `opaqueMat`.
- `titanGame.ts`: `complete` dispara `emitBreak` (solo e na sala, depois do `applied`); `effect` dispara `emitMine` junto do golpe sonoro.
- Só no cliente: **sem mudança de protocolo, save ou servidor**.

## Ajuste (v0.272.0, 08/12/2026)
A pedido do dono ("ficou bom, mas tem muito"): reduzido duas vezes no mesmo dia: a conclusão da quebra passou de 64 para **14 pedaços** (`BREAK_COUNT`, pontos sorteados dentro do bloco no lugar da grade 4 × 4 × 4) e `MINE_COUNT` de 3 para 2. Demais números inalterados; seguem "a confirmar" no aparelho.

## Limites
Quem vê só as quebras do próprio jogador: a quebra de **outro jogador** na sala não gera partículas (a mensagem de edição não diz o bloco antigo ao aparelho); fica em `NEXT_STEPS`. Sem partículas de líquido nem plantas aquáticas.
