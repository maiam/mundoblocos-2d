# ADR 0164 — Zoom da vista isométrica (v0.255.0)

**Estado:** aceita (07/12/2026), pedido do dono ("falta zoom na visão isométrica"). Interface/câmera; não muda regra de mundo.

## Decisão
- `ISO_ZOOMS = [1, 2, 3, 4]` em `titan/iso.ts`; `isoCamera(…, snap, zoom)` divide o volume visível por `zoom` e prende a câmera à grade de pixels **do zoom** (`k = ISO_PX_PER_BLOCK × zoom`). **Só passos inteiros**: a textura de 8 px (ADR 0106) segue com cada texel em 1, 2, 3 ou 4 pixels, nunca em fração.
- O renderer (`setIsoZoom`) e a mira (`computeAim`, mesma `isoCamera` com o zoom) usam o mesmo valor, então o clique continua caindo no bloco que se vê. Alcance (`ISO_REACH`) e raio não mudam.
- Controles: botões **−** e **+** ao lado de ⟲ ⟳ (só na isométrica; desabilitados nos extremos) e teclas **+ / −** (incluindo o teclado numérico). O zoom fica em `localStorage` (`orvalis-titan-zoom`) e o padrão é 1× (a vista de antes). A roda do mouse segue trocando o item da hotbar.
- Fora: zoom para menos de 1× (blocos < 16 px, textura em fração) e pinça no toque (o `ScreenMode` bloqueia pinça por causa do zoom do navegador).

## Verificação
`iso.test.ts` (zoom inteiro, volume por 1/zoom, grade de pixels, raio central igual) e captura de tela a 1× e 3×.
