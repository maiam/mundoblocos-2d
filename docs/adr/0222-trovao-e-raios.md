# ADR 0222 — Trovão e raios no Orvalis (v0.318.0, protocolo 18, só visual e som)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 (Wiki "Thunderstorm"/"Weather" → proposta → "Só visual e som"; sombra de nuvem: **não fazer**, a Wiki não tem).

## Wiki
Trovão liga 3 600–15 600 ticks e desliga 12 000–180 000; tempestade = chuva e trovão juntos; dormir a pula; raio 1/100 000 por chunk por tick no bloco mais alto da coluna; clarão acima do dia pleno; trovão ouvido no mundo todo. Dano, fogo e transformações de mobs: **fora desta entrega**.

## Decisão
- `titan/weather.ts`: `Weather` ganha `thunder`/`thunderTimer` (`THUNDER_ON_S`, `THUNDER_OFF_S`, `isStormy`); `clearWeather` também desliga o trovão; `header.weather` ganha `thunder`/`thunderTimer` opcionais (dado antigo = trovão desligado; sem mudar `TITAN_SAVE_VERSION`).
- `titan/lightning.ts` (puro, `LIGHTNING`, nunca valor solto): adaptação de mundo pequeno — intervalo exponencial (média 25 s, piso 6 s) com a coluna sorteada a 12–80 m de um jogador (`stepLightning`, `columnTop`); atraso do trovão pela distância (`thunderDelay`, 200 m/s, máx. 5 s), volume (`thunderGain`) e força do clarão (`flashStrength`) por aparelho; `flashLevel` (dois estouros, 0,35 s); `boltPath` determinístico.
- Jogo solo: `stepLightning` em `titanGame.ts`; sala: o servidor sorteia e manda **`bolt`** a todos, `time` leva `thunder` (**`TITAN_PROTOCOL_VERSION` 18**, jogo e servidor juntos); o aparelho só desenha (`TitanRenderer.strike`: varetas do zigue-zague, `uFlash` no céu e nas nuvens, ambiente do terreno +70 %) e toca `gameAudio.playThunder`.
- Teste: `?trovao=1` (chuva + raios, só visual). Sem dano, sem fogo, sem sombra de nuvem.

## Dívida
Dano (5) e fogo do raio (quando houver fogo), para-raios, raio em animais/aldeões, cor do céu em tempestade (a Wiki Java não dá valores), trovão posicional (estéreo).
