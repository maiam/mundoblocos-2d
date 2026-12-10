# ADR 0239 — Experiência, nível e ficha do personagem: entrega 1 (v0.343.0)

**Estado:** aceita (10/12/2026). Proposta ADR 0116 **aprovada pelo dono** ("Pontos de atributo, profissões depois, nível 30, pode começar").

## Wiki
A Minecraft Wiki só tem orbes de XP que viram encantamento; **não há nível de personagem nem atributos**. É **regra original do Orvalis**, no espírito de um RPG simples (WoW): nível 1–30, XP por fazer coisas, pontos de atributo a gastar, ficha. (Como o replantio do Bento, ADR 0160: não "corrija" para a Wiki.)

## Plano completo (4 entregas)
1. **(esta)** núcleo + solo: `progress.ts`, XP de abate, minério, colheita e pesca, save, barra de XP e aviso de nível.
2. Ficha (tecla C): atributos (Vigor = vida, Força = dano/quebra, Destreza = corrida/esquiva) gastos com os pontos, bônus aplicados por tabela, armadura e estatísticas; marcos a cada 5 níveis.
3. Sala: XP e atributos no servidor (protocolo 20), nível visível sobre os jogadores, `hero` no `TitanRoomSnapshot`.
4. Depois: profissões (Mineração, Colheita, Pesca, Combate), títulos, nível nos mobs.

## Entregue (entrega 1)
- **`titan/progress.ts`** (puro, fonte única): `MAX_LEVEL` 30, `xpToNext(n)` = 40 + 20·n (1 → 60 … 29 → 620; total 9 860), `POINTS_PER_LEVEL` 1, `MILESTONE_EVERY` 5, tabelas `KILL_XP` (Grunho 24, Farejador 12, cobra 8, morcego 6, passaro 2, porco/vaca/ovelha 3, galinha 2), `ORE_XP` (carvão 3, cobre 6, ferro 9, ouro 14, diamante 24), `CROP_XP` 3, `FISH_XP` 4; **queda por nível** (`scaledXp`: cheio até `level + GRACE_LEVELS` 2, depois −15 % por nível, piso 10 %, nunca 0) contra farmar o que ficou fácil; `gainXp` (vários níveis de uma vez, para no 30), `awardXp`/`awardKill`/`awardOre`/`awardCrop`/`awardFish`; `heroToData`/`heroFromData` validados (pontos e atributos nunca acima do ganho).
- **Ganchos nos pontos únicos que jogo e sala já compartilham:** `attackFauna` (filhote **não** rende), `attackGrunho`, `attackCreature`, `breakOrCollectBlock` (minério **só se a picareta o faz soltar**), `collectCrop` (só planta madura) e `reelIn` (peixe fisgado). Nunca a interface.
- **Sessão:** `TitanSession.hero` e `heroFx` (fila de avisos só de execução). **Save:** `header.hero` opcional (só quando há progresso), `TITAN_SAVE_VERSION` 10; sem o campo = nível 1.
- **Interface (`titanGame.ts`/`titan.css`):** barra fina de XP acima da vida com "Nv N · pts", ganho que flutua ("+9 XP · Minério de Ferro"), aviso "Nível N!" + som sintetizado (`gameAudio.playLevelUp`) + brilho da barra; `playerDirty` salva o ganho.
- **Sala:** a visão de cada jogador (e de cada NPC) recebe um `hero` próprio descartável — o XP **ainda não** é enviado, gravado nem mostrado na sala (entrega 3).

## Fora desta entrega (dependências e pendências)
- Gastar pontos, bônus de atributo e a ficha: entrega 2 (`points` já acumulam).
- Fabricar pela primeira vez ("descoberta") fica de fora: `craft` não conhece a sessão; entra com a ficha, junto ao registro de receitas feitas.
- Sala: protocolo 20 + servidor (entrega 3).
- Números (curva, recompensas, queda) são adaptação do Orvalis a balancear em aparelho real; só as tabelas de `progress.ts` mudam.
