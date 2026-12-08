# ADR 0194 — Recuo maior na investida do Grunho (v0.289.0)

**Estado:** aceita (08/12/2026); o recuo maior fazia parte da proposta aprovada da ADR 0193 e ficou para esta entrega. Adaptação do Orvalis (a Wiki não tem).

## Decisão
- `GRUNHO.lungeKnock` 1,8: o acerto da investida empurra o jogador 1,8× o recuo comum (`KNOCK_SPEED` 6). `GrunhoHit.knock` (ausente = 1) vai na mensagem `hurt` como `kn` **opcional** (só quando ≠ 1); o aparelho aplica `KNOCK_SPEED × kn` em `takeHit`. **Protocolo segue 15** (campo opcional).
- Ficam de fora: clarão no Farejador (rig GLB) e dourado no crítico (exige estado de crítico por mob).

## Dependência
`build:net` + `sync-net` no `orvalis-servidor` (a sala envia o `kn`).
