# ADR 0199 — Fogueira e Tochas em 3D com chama animada, fagulhas, fumaça e crepitar (v0.294.0)

**Estado:** aceita (09/12/2026); pedido do dono do produto ("olha na wiki como foram feitas pra saber porque a nossa ficou ruim", depois "pode fazer tudo"). Ciclo da ADR 0116 cumprido: Wiki → atual → proposta → aprovação. Substitui o visual das ADRs 0121 (tocha) e 0146 (fogueira); **nenhuma regra muda** (luz 14/15, apoio, colisão, receitas, caixa de mira).

## Wiki x Orvalis
- Wiki: tocha e fogueira são **modelos 3D** (não sprites); a de parede é bloco à parte; a fogueira tem textura animada, fagulhas/brasas/fumaça (sobe ~10 blocos) e `block.campfire.crackle` sorteado enquanto acesa (alcance 16). A Wiki **não** traz medidas em px, quadros nem tremular de luz: esses números são adaptações nossas.
- Orvalis antes: sprite 16 × 16 extrudado — tocha = 2 planos cruzados, parede = 1 plano, fogueira = 1 plano girado para a câmera a cada quadro; chama parada, sem partículas, som nem tremular. Daí parecer "papelão" de lado e de cima.

## Decisão
- **Modelo em caixas** (`render/fogoModel.ts`, sem arquivo): tocha = cabo de 2 × 10 × 2 px + chama de planos cruzados; tocha de parede = o mesmo conjunto inclinado 22,5° com o pé colado à parede (z local −0,5; giro pela instância); fogueira = leito de brasa 12 × 1 × 12, quatro troncos 3 × 3 em "#" (dois ao longo de X, dois de Z) e chama cruzada. Some o `faceCampfires` (a fogueira deixa de girar para a câmera) e o `tochaModel.ts`.
- **Arte original** `scripts/make-orvalis-fogo.py` → `src/assets/orvalis-fogo.webp` (128 × 32; nunca edite à mão): estático em x 0–63 e **4 quadros de chama** de 16 px em x ≥ 64 (linha 0 = tocha, linha 1 = fogueira). Importado só em `render/art/titan.ts` (`orvalisFogoUrl`), carregado só no Orvalis (`extra.fogo`; ~0,5 KB, não pesa no orçamento).
- **Chama animada no shader** (`patchDayLight`, opção `fire`): nos vértices com `u ≥ FIRE_U0` a UV soma `quadro × FIRE_FRAME_U` (9 quadros/s, defasagem por instância) e o brilho da instância tremula ±8 % — sem refazer malha nem estado. **A luz de bloco do terreno continua firme** (ela é gravada nos vértices; tremular o entorno exigiria remalhar): o tremular é só da chama e dos modelos do fogo.
- **Partículas** (`titan/fireFx.ts`, puro; `FIRE_FX`): fagulhas quentes (tint de `SPARK_TINT`) e fumaça cinza que sobe devagar e dura mais (fogueira 7 fagulhas/s e 2,4 fumaças/s; tocha 1,4 e 0,9); emitem a até 22 m da câmera e só com ≤ 300 partículas vivas (a quebra de bloco tem prioridade); reaproveitam o `Particle` de `particles.ts`.
- **Som**: `gameAudio.playCrackle(gain)` — 2–4 estalos de ruído filtrado + abafado grave; sorteado a cada 0,5–2,4 s (`crackleGap`) com a fogueira mais próxima ≤ 16 m, volume por `crackleGain(dist)`.
- **Ícone da Tocha** (item 85) refeito em 16 px (`make-orvalis-itens16.py`, `orvalis_tocha_v2_16x16.png`); a célula 86 do atlas (textura da tocha de parede) fica vazia — o modelo não usa mais o atlas de itens. O ícone da Fogueira (176) não muda.
- **Só do aparelho**: efeitos fora do save e da rede (protocolo segue 15); cada jogador na sala vê as suas partículas e ouve o seu som.

## Consequências / pendências
- Chama da tocha de parede nasce do centro da célula (a partícula não desloca para a parede): diferença pequena, anotada.
- A luz do entorno não tremula (ver acima); se o dono quiser, é trabalho à parte (uniform de luz de bloco por vértice).
- Cozinhar na fogueira, dano e fogueira das almas seguem fora de escopo (ADR 0146).
