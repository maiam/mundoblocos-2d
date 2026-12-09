# ADR 0220 — Céu do Orvalis: nuvens, astros com arte, estrelas e horas de transição (v0.316.0, só visual, sem mudança de save nem de protocolo)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 (Wiki "Daylight cycle", "Clouds", "Sun", "Moon", "Sky" → proposta → "Só Orvalis", "plano de blocos em Y 192", "Aprovo"). Os horários do ciclo (24 000 ticks, 12 000/13 800/22 200, luz 0,22–1) **não mudam**; muda a aparência.

## Decisão
- **Só o Orvalis** (`palette === 'orvalis'`); o Titã (cobre/âmbar, Saturno) fica como estava.
- **Nuvens** (`render/titanClouds.ts`, `CloudLayer`): um plano em `CLOUD_Y` = 192,33 (Wiki), máscara `orvalis-nuvens.webp` (64 × 64, 1 px = `CLOUD_CELL` 8 blocos, `Nearest`), amostrada em coordenadas do mundo (ficam paradas quando o jogador anda) com deriva para oeste (`CLOUD_DRIFT` 1,6 blocos/s; a Wiki não dá a velocidade). Cor e opacidade vêm de `skyAt(...).cloud` (claras de dia, alaranjadas no nascer/pôr do sol, azul-escuras à noite, cinza na chuva); somem ao longe (`FADE_*`) e na isométrica/mergulho. Sem volume (opção "Fancy" da Wiki fica como dívida).
- **Sol e lua com arte** (`orvalis-astros.webp`, 144 × 16: sol + 8 luas, pixelados): sol 40 m e lua 30 m a 270 m do olho (`ASTRO_SUN`, `ASTRO_MOON`), sol que esquenta e cresce perto do horizonte (`sunLook`). **Arco da Wiki só no Orvalis** (`wikiArc`): o Sol fica à vista de 22 300 a 13 702 (meio-dia em 6 000), então se vê o nascer e o pôr do sol de fato; o arco do Titã (nasce no 0, põe-se no 12 000) segue igual.
- **Estrelas ricas** (`uStarRich`): 3 camadas de brilho/tamanho, tom frio/quente, cintilação, **giro com o dia** (`Sky.starSky.rot`, nascem a leste); aparecem desde bem perto do horizonte. O Titã mantém as suas.
- **Horas de transição** (`ORVALIS_LOOKS`): `NASCER_O` (0), `MANHA_O` (2 400), `TARDE_O` (6 000–10 500), `DOURADA_O` (12 000), `ENTARDECER_O` (13 000), `NOITE_O` (13 800–22 200), `AMANHECER_O` (23 000); a curva de luz (`ambient`) fica praticamente a de antes. `?hora=entardecer|amanhecer` (12 500 / 23 200) para teste.
- Arte por `scripts/make-orvalis-ceu.py` (nunca edite os WebP); importada só em `render/art/titan.ts` (`orvalisAstrosUrl`, `orvalisNuvensUrl`); <1 KB; orçamento inalterado.

## Fora do escopo / dívida
Nuvens 3D com espessura; relâmpago; estrelas e céu na isométrica (sem cúpula lá); astros ainda sem ocultação por nuvens além da ordem de desenho; sombras de nuvem no terreno; arco do Sol da Wiki no Titã.
