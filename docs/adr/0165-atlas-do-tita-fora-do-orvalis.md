# ADR 0165 — Atlas de modelos só do Titã não baixam no Orvalis (v0.257.0)

**Estado:** aceita (07/12/2026). Continuação do ADR 0163 (pedido do dono: seguir reduzindo o tamanho de início). Não muda regra de mundo.

## Medição (navegador, `vite preview`, Orvalis `?seed=42`)
Imagens baixadas no início: **503 kB**. Dessas, ~300 kB são atlas de modelos que só o Titã desenha (os modelos já saíram no ADR 0163 e chegam vazios no Orvalis): Cama de Junco 87 kB, Escada 81 kB, Baú do Titã 75 kB, Braseiro 58 kB.

## Decisão
- Em `startTitan`, no Orvalis, `onlyTita(url)` troca a URL desses 4 atlas por um PNG transparente de 1 × 1 (`BLANK_PX`, embutido). O renderer recebe as mesmas opções de antes; nada muda no Titã.
- Atlas novo de modelo **só do Titã** passa por `onlyTita`.

## Resultado
Imagens de início 503 → **202 kB**; início do Orvalis ≈ **1,5 MB** (JS 1,29 MB + CSS + imagens). Os dois mundos abrem sem erro no navegador.

## Fica de fora
Repartir `titanGame.js` (Three.js à parte) não reduz o primeiro download — só ajudaria o cache entre versões —, então fica como ideia. Restam no Orvalis, por ainda serem lidos pelo renderer, `titan-junco-tile` (8 kB) e `titan-porta` (14 kB).
