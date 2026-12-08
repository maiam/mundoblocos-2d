# ADR 0182 — Landing com botão Jogar (v0.277.0)

**Estado:** aceita (08/12/2026). Pedido do dono: uma landing page com um botão **Jogar**, em pixel art, com a arte que o jogo já tem; o botão leva ao mundo do Orvalis.

## Relação com a ADR 0115
A ADR 0115 removeu a landing do **Orvalis 2D/2.5D** e manteve a raiz abrindo o Orvalis 3D direto. Esta é uma landing **nova e independente**, só do voxel: não recria nada do 2D (`World`, `Game`, cidade…), vive em `src/landing/` e não importa o motor.

## Decisão
- **Quando aparece** (`landing/gate.ts`, puro): só na **raiz limpa** do site (sem parâmetros) e fora de build de mundo fixo (`VITE_WORLD`, artefato). `?seed=`, `?mundo=`, `?sala=` etc. vão direto ao jogo, como antes; o botão leva a `?mundo=orvalis3d` (`PLAY_URL`), então a página seguinte já não mostra a landing.
- **Navegação normal, sem carregar o motor:** o botão é um link; o jogo (≈1,1 MB de JS) só baixa depois do clique. A landing pesa ≈5 KB de JS + 2 KB de CSS e reaproveita o chunk de `render/art/titan.ts` só para a URL do atlas (o mesmo que o jogo usa em seguida).
- **Arte do jogo:** a cena (`landing/scene.ts`) é desenhada num canvas de baixa resolução com **os tiles do atlas de terreno** (grama, terra, pedra, areia, toras e folhas de carvalho e cerejeira), escalada por **fator inteiro** (`sceneScale` ≈ 180 linhas) sem suavizar; céu em faixas, sol, nuvens, colinas e lago animados (sem movimento com `prefers-reduced-motion`); nunca lê o canvas. Título "ORVALIS" e rótulo "JOGAR" saem de uma fonte de bitmap 5 × 7 própria (`landing/pixelFont.ts`), com contorno e sombra, em escala inteira; o botão tem topo de grama e corpo de terra.
- **Layout:** paisagem a partir de ~360 px de altura, safe-area respeitada; link acessível (`aria-label`).
- **PWA:** `start_url` do manifesto passou a `./?mundo=orvalis3d`, para quem instalou o jogo entrar direto, sem passar pela landing.

## Limites
Sem lógica de jogo, sem backend, sem nova fonte de verdade. Tela inicial do jogo ("Começar") continua existindo depois do clique (ela libera ponteiro e áudio, que exigem gesto no próprio jogo).
