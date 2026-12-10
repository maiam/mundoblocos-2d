# ADR 0229 — Ferramentas de ouro e de diamante no Orvalis (v0.325.0)

**Estado:** aceita (10/12/2026) ("pode seguir"; lápis-lazúli e redstone ficam para decisão futura, não entram). Sem mudança de gerador, de protocolo nem de save; o pacote do servidor não muda de comportamento (a sala usa os dados de itens do pacote, então vale sincronizar).

## Wiki (Java, Tiers e páginas das ferramentas)
- **Diamante:** nível 3, durabilidade 1561, velocidade 8; espada 7, machado 9, pá 5,5, picareta 5; receitas 3 diamantes + 2 hastes (picareta, machado), 1 + 2 (pá), 2 + 1 (espada).
- **Ouro:** nível 0 (como a madeira), durabilidade 32, velocidade 12; espada 4, machado 7, picareta 2; mesmas receitas com lingotes.
- Enxada: dano 1 em todos os materiais (como as já feitas); receita 2 + 2. **Pá de ouro 2,5 é inferida** (padrão madeira/pedra); não lida na Wiki.

## Decisão
Itens **214–218** (ouro: picareta, machado, pá, enxada, espada) e **219–223** (diamante), `Tier` `gold`/`diamond` (`TIER_LEVEL` 0 e 3, `TOOL_SPEED` 12 e 8), durabilidade em `MAX_DURABILITY`, dano em `WEAPON_DAMAGE`, receitas na Mesa de Carpintaria. Ícones por `make-orvalis-ferramentas16.py` (rampas `ouro` e `diamante`). **Atlas de itens 4 × 56 (224 células, ids até 223): item novo é o 224 e cabe até o 224.**

## Pendente
Blocos de metal e de bruto, armadura; conferir a pá de ouro; aceite no aparelho.
