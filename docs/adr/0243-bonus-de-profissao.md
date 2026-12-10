# ADR 0243 — Bônus de profissão (v0.347.0)

**Estado:** aceita (10/12/2026). Proposta aprovada pelo dono pela ADR 0116 ("Só bônus de profissão pequenos"); regra original do Orvalis, sem equivalente na Wiki. Amplia o ADR 0242 (que era só prestígio). Nível dos mobs não foi aprovado e fica de fora.

## Decisão
Cada posição de título (0–4) soma um bônus leve, único lugar dos números em `PROF_BONUS` (`progress.ts`), lido por `bonusOf`:
- **Mineração:** −2 % por posição no tempo de quebra **só de minério** (`oreBreakMult`, `titanGame.ts`; teto −8 %).
- **Colheita:** 5 % por posição de chance de **1 item a mais** na colheita madura (`cropExtraChance`, `collectCrop`; teto 20 %, sorteio por `hash2`, determinístico).
- **Pesca:** −3 % por posição na espera da boia (`fishWaitMult`, `newBobber(…, waitMult)`; teto −12 %).
- **Combate:** +1 % por posição de dano (`damageMult`, `meleeStrike`; teto +4 %); soma-se multiplicando ao da Força.
Sem save nem protocolo novos: tudo derivado dos contadores. Na sala o servidor aplica (colheita, pesca e dano); a quebra é decidida no aparelho (já era assim para a Força).
