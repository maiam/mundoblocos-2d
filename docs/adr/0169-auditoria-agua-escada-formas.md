# ADR 0169 — Auditoria da Wiki: água, escada e formas especiais (v0.263.0)

**Estado:** aceita (07/12/2026), escolha e aprovação delegadas pelo dono. Fonte: Minecraft Wiki ("Water", "Swimming", "Ladder", "Door", "Fence", "Fence Gate", "Trapdoor", "Slab", "Stairs"); partes longas das páginas só vieram resumidas (ver "a confirmar").

## #14 Água e natação (alterada)
| | Wiki | Antes | Agora |
|---|---|---|---|
| Nadar/andar na água | 2,20 m/s | 0,6 × 4,3 = 2,58 | `SWIM_FACTOR` = 2,2 / 4,317 |
| Correr nadando | 3,918 m/s | 1,0 | `SWIM_SPRINT_FACTOR` = 0,9 (≈ 3,885) |
| Ar | 15 s; afogando 2 de vida por segundo | igual (`MAX_AIR` 15) | — |
| Queda na água | sem dano em qualquer profundidade | igual (a água amortece) | — |
| Fluxo e fonte infinita | 7 blocos, 5 ticks, duas fontes | **não existe** | dívida (ADR 0099/0132) |
Taxa de recuperação do ar e velocidades de subir/afundar não estão nas páginas lidas: mantidas.

## #19 Formas especiais
- **Escada:** subir 2,35 m/s (era 2,3) e descer a **3 m/s** (era 1,2: a Wiki dá "cerca de 3 blocos por segundo"). `CLIMB_UP`/`CLIMB_SLIDE`.
- **Conforme, mantido:** porta de 3/16 de espessura e 2 blocos de altura, cerca e portão fechado com colisão de 1,5 bloco, portão aberto sem colisão e abrindo para longe de quem usa, alçapão de 3/16, durezas da cama 0,2, porta/alçapão de madeira 3 e portão 2.
- **A confirmar (não estavam nas páginas lidas):** caixas de laje e degrau, encaixe de duas lajes, hardness de laje/degrau/cerca/alçapão, hitbox exata da cerca.

## Consequências
Sem mudança de save, rede ou protocolo. Teste `auditoriaWiki.test.ts`; `nadarCorrendo.test.ts` ajustado.
