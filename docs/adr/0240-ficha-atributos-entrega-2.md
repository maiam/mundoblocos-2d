# ADR 0240 — Ficha do personagem e atributos: entrega 2 (v0.344.0)

**Estado:** aceita (10/12/2026). Continuação do ADR 0239 (proposta ADR 0116 aprovada pelo dono: pontos de atributo, profissões depois, nível 30; "Pode seguir com a entrega 2"). Regra original do Orvalis, sem equivalente na Wiki.

## Entregue
- **Ficha** (tela dentro do painel da bolsa, ao lado de Inventário e Receitas): botão **Ficha** no cabeçalho e tecla **P** (a **C** já é a esquiva, ADR 0189). Três colunas: personagem (nome e ofício da skin escolhida na landing, nível, barra de XP, próximo marco, pontos livres) | atributos com botão "+" | estatísticas (abates, minérios, colheitas, peixes, receitas feitas) e equipamento (as 4 peças de armadura e a defesa total). Reaproveita `toggleBag`/`bagOpen` (gestos e ponteiro seguem o painel); no braseiro, na fornalha e no baú a ficha não abre.
- **Pontos:** 1 por nível e **+1 no marco** (níveis 5, 10 … 30; `MILESTONE_POINTS`, `pointsAt`, `pointsEarned`): 35 no total. **Teto de 10 por atributo** (`ATTR_CAP`), então não dá para maximizar os três: é a escolha da ficha.
- **Atributos (`ATTR_BONUS` em `progress.ts`, único lugar dos números):** **Vigor** +1 de vida máxima por ponto (até 30); **Força** +2 % de dano corpo a corpo (flecha não) e +2 % de velocidade de quebra por ponto; **Destreza** +1 % de velocidade (andar e correr) e −5 % de recarga da esquiva por ponto. Bônus lidos por `bonusOf(hero)`; nunca valor solto.
- **Onde entram:** `combat.ts` (`meleeStrike`: golpe do jogador = `strikeDamage` × Força), `titanGame.ts` (tempo de quebra ÷ `breakMult`; `MoveInput.speedMult` novo e opcional em `physics.ts`; `startDash(…, cooldownMult)`), vida máxima por `applyHeroBonuses` (abrir o save, gastar ponto e renascer em `dieAndRespawn`, que enche até a vida máxima).
- **Vida em 2 fileiras:** até 15 marcas (30 de vida); passando de 10, a segunda fileira sobe e os avisos acima (escudo, XP, ar) sobem uma marca por `--hrow`.
- **XP da primeira fabricação** (`CRAFT_XP` 5, nível 3): `craftFor`/`takeBenchFor` (`recipes.ts`) substituem `craft`/`takeBenchResult` no jogo e na sala; `Hero.crafted` (ids das receitas) vai ao save em `header.hero.cr`; `stats.crafts` é a 5ª posição de `st` (arquivos da entrega 1 abrem com 0).

## Fora desta entrega
- **Sala:** ficha só de leitura e sem bônus (o `hero` da visão de cada jogador é descartável); XP, atributos e `hero` no snapshot são a entrega 3 (protocolo 20 + servidor).
- Armadura e escudo não têm atributo; profissões e títulos são a entrega 4.
- Números (bônus por ponto, teto, marco) são adaptação do Orvalis a balancear em aparelho real: só `ATTR_BONUS`/`ATTR_CAP`/`MILESTONE_*` mudam.
