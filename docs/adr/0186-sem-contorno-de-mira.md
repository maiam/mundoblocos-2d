# ADR 0186 — Sem contorno no bloco apontado (v0.281.0)

**Estado:** aceita (08/12/2026). Pedido do dono: com a mira já indicando o alvo, o contorno de linhas no bloco apontado é desnecessário e deve sair.

## Decisão
- Removido o `LineSegments` de contorno do `TitanRenderer` (criado na cena e posicionado a cada quadro sobre a célula ou caixa apontada). `render(…, _target, …)` mantém a assinatura; o alvo continua calculado por `computeAim`/`raycast` e **vale para colocar, quebrar e usar** — só deixou de ser desenhado.
- Vale nos dois mundos voxel e nas duas vistas (primeira pessoa e isométrica). Sem mudança de save, regra ou protocolo.

## Limite
Na isométrica e no toque (ação no ponto do dedo) o contorno também ajudava a ver qual célula seria afetada; se a falta fizer diferença no aparelho, reavaliar um indicador discreto só nessas vistas (`NEXT_STEPS`).
