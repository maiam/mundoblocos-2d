# ADR 0231 — Armadura do Orvalis, núcleo funcional (v0.327.0)

**Estado:** aceita (10/12/2026), pedido do dono ("pode seguir com a armadura"); escopo e forma de vestir escolhidos por ele: **núcleo funcional, sem visual no corpo**, e **4 espaços na bolsa com toque que veste**. Sem mudança de gerador; `TITAN_PROTOCOL_VERSION` segue 18 (só o intervalo de índices de `moveItem` e o campo opcional `armor` do inventário); o servidor precisa do pacote novo.

## Wiki (Java)
- Redução = `min(20, max(PA/5, PA − 4·dano/(min(robustez, 20) + 8))) / 25`, PA limitado a 30 (teto de 80 %). Pontos (capacete/peitoral/calças/botas): cobre 2/4/3/1 (a página traz 3 ou 5 nas calças; adotado 3), ferro 2/6/5/2, ouro 2/5/3/1, diamante 3/8/6/3 com robustez 2 por peça.
- Durabilidade = (11, 16, 15, 13) × material (cobre 11, ferro 15, ouro 7, diamante 33). Cada golpe desgasta cada peça vestida em `⌊dano/4⌋` (mín. 1), com o dano **antes** da redução. Queda, afogamento, fome, magia e vazio não são reduzidos. Receitas (conhecimento próprio, a página não as traz por peça): 5, 8, 7 e 4 lingotes (diamantes).

## Orvalis antes
Sem armadura: `hurt` do cliente ia direto aos vitais (`titan/vitals.ts`); `Inventory` com 36 + bancada.

## Decisão
- Itens **231–246** (4 peças × cobre, ferro, ouro, diamante; pilha 1); fonte única em `titan/armor.ts` (puro: `ARMOR`, `reducedDamage`, `applyArmor`, `ARMOR_DURABILITY`, entra em `MAX_DURABILITY`). Nunca valor solto nem id solto: pergunte `isArmor`/`armorSlotFor`.
- **Espaços 51–54 do `Inventory`** (`ARMOR_START`, depois da saída virtual da mesa, 50): `move` só aceita a peça certa; `equip`/`unequip`; `takeAll` (morte) os inclui; save com `armor` opcional em `toData`/`fromData` (sem subir `TITAN_SAVE_VERSION`).
- **Quem reduz:** jogo solo em `takeHit(…, armored = true)` (golpes de Farejador, Grunho e morcego; queda não); **na sala o servidor reduz ao mandar `hurt`** (`applyArmor` sobre o inventário do jogador, `room.ts`), o aparelho não reduz de novo. Escudo e invulnerabilidade seguem depois (`hurtVitals`).
- **Interface:** coluna de 4 espaços à esquerda da bolsa; tocar a peça na bolsa/barra a veste (troca com a vestida), tocar a vestida a tira para o primeiro espaço livre; na sala por `moveItem`.
- Receitas na Mesa de Carpintaria (16, `world: 'orvalis'`). Arte por `make-orvalis-ferramentas16.py` (máscaras `PECAS`), registrada em `arte16/itens.json`. **Atlas de itens 4 × 62 (248 células, ids até 246): item novo é o 247, cabe até o 248.**

## Pendente
Armadura desenhada no corpo (avatar e jogadores da sala exigem campo na rede + protocolo novo); encantamentos e netherite não existem; aceite no aparelho (toque, espaços na paisagem de ~360 px).
