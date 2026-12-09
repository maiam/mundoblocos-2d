# ADR 0223 — Céu escuro na tempestade (v0.319.0, só visual, sem mudança de save nem de protocolo)

**Estado:** aceita (09/12/2026); continuação da ADR 0222 ("próximos passos"). Wiki: o Java não dá valores; o Bedrock escurece o céu para rgb 51 (75 %) e as nuvens para rgb 30 (95 %).

## Decisão
`skyAt(frac, palette, rain, days, storm)` ganha `storm` (0–1, só vale com chuva): as cores do céu (zênite, meio, horizonte, névoa, brilho) perdem `STORM_DIM` 0,45 de luminosidade e as nuvens vão ao cinza-chumbo (`STORM_CLOUD` 0,8, opacidade até 1). **A luz (`ambient`) não muda** (segue 12/15 da chuva, ADR 0118). O jogo suaviza `stormLevel` como a chuva (`smoothRain`, 10 s) e a passa a `view.setSky`; na sala vale `weather.thunder` espelhado pelo `time`. Números adaptados, em constantes.

## Fora do escopo — dependem de aprovação (ADR 0116)
Dano de 5 do raio, para-raios, raio em animais e aldeões, fogo (não existe no Orvalis).
