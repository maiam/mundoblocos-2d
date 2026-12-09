# ADR 0213 — Falas dos moradores e encontro de quatro (v0.309.0, Costa v112, sem mudança de protocolo)

**Estado:** aceita (09/12/2026); proposta de falas aprovada pelo dono ("Implementa tudo de uma vez").

## Decisão
1. **Encontro do meio-dia de quatro (Costa v112):** Tomé (x 4,5) e Gaspar (x 10,5) ganham `NpcSpec.meet` na rua (z 16,5), em fila com Bento (6,5) e Amélia (8,5); cada ponta olha o vizinho. `meetChatter` passou a revezar entre **todos os presentes com `chatter`** (ordem do id, `round` = volta), nunca divide por zero; `npcChatLine` usa `round` (par = escrita, ímpar = relatório do GOAP). `chatter` de Tomé e Gaspar: 3 falas cada.
2. **Falas pelo que fazem** (`DEED_LINES`/`deedLine` em `titan/villa.ts`, `Room.sayDeed`, mensagem `say` existente, jogadores a ≤ 16 m): Tomé ao desfazer obra (`undo`) e ao fabricar (`craft`); Gaspar ao ir repor a espada (`craft`) e ao ir dormir (`night`, transição de modo por `npcModes`).
3. **Aviso firme:** `VillageWatch.strikes`/`firm` (a partir de `VILLA.firmFromWarning` = 3 avisos ao mesmo jogador) escolhe `FIRM_WARN_LINES` (uma por NPC).
4. Sem protocolo novo (17); servidor com pacote novo; arquivos 102–111 migram para a 112.
