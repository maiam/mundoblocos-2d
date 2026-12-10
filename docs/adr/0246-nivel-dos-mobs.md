# ADR 0246 — Nível dos mobs, só informativo (v0.350.0)

**Estado:** aceita (10/12/2026). Proposta A aprovada pelo dono pelo ciclo do ADR 0116. Regra original do Orvalis: na Wiki mobs não têm nível (só dificuldade regional).

## Decisão
O nível do mob é o `level` já existente em `KILL_XP` (`mobLevelOf`, `progress.ts`; Grunho 5, Farejador 3, cobra 3, morcego 2, demais 1). Aparece no rótulo da mira ("Nv 5 · Grunho Casca-Rachada · 20/20"), com a cor pela diferença para o herói (`mobTier`, `MOB_TIER_DIFF`): ≤ −3 cinza, −2…+1 branco, +2…+3 amarelo, ≥ +4 vermelho (`data-tier` em `.titan-label`). Filhote, NPC e bote não mostram nível.
**Vida e dano não escalam** (alternativa B recusada). Sem save, protocolo ou servidor novos: o rótulo é do aparelho, e na sala o `level` do herói já vem do servidor.
