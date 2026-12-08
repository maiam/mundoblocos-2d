# ADR 0193 — Investida do Grunho (v0.288.0)

**Estado:** aceita (08/12/2026), aprovada pelo dono (dano 4, salto de ~2,5 m, aviso de 0,3 s). *Nota ADR 0116:* a Wiki não tem variação de golpe no mob hostil comum; é adaptação do Orvalis (combate dinâmico).

## Decisão
- **Regra (`titan/grunho.ts`, só em `GRUNHO`):** a cada `lungeEvery` 3 o ataque é uma **investida**: aviso `lungeWindupS` 0,3 s (parado, olhando o alvo, braços para o alto), salto por impulso `Body.kx/kz` de `lungeSpeed` 11 m/s por `lungeS` 0,25 s (~2,4 m), dano `lungeDamage` 4 se chega a `lungeHitReach` 1,4 m (um acerto por salto). Começa a até `lungeTrigger` 3,5 m do alvo, com a pausa de ataque pronta. Dois golpes comuns (3) e o terceiro é a investida (4).
- **Esquiva:** o dano chega como `hurt` na hora do acerto, então o dash do jogador (invulnerável 0,3 s, ADR 0189) desvia; sair do caminho também.
- **Pose:** os dois braços sobem e o corpo se inclina durante o aviso (`grunhoPose`).
- **Rede:** a sala simula (`stepGrunho`); `WireGrunho.lu` **opcional** (segundos da investida) para o aparelho mostrar o aviso; sem mudança de forma das mensagens, **protocolo segue 15**. O recuo do jogador é o de sempre (`knockFrom`).

## Fora desta entrega
Recuo maior na investida (exigiria campo no `hurt`), variações para outros mobs.

## Dependência
`npm run build:net` + `sync-net` no `orvalis-servidor` (o servidor simula a investida; sem o pacote novo ela não existe na sala).
