# ADR 0245 — Luz do céu nas entidades (v0.349.0)

**Estado:** aceita (10/12/2026). Só visual (quita a dívida do ADR 0123); não é regra de mundo, sem save nem rede.

## Decisão
Animais (`FazendaView`), NPCs e Grunho (`GrunhoView`), jogadores remotos da sala, itens soltos e a mão passam a escurecer pelo **nível de céu da célula** (`TitanVolume.skyLight`, 0–15). Fonte única: `render/entityLight.ts` (`skyFactor` = `céu^1,4` com piso `ENTITY_SKY_FLOOR` 0,18; `tintMeshes`): como essas malhas não têm o atributo `sky` do terreno, o fator multiplica o atributo `color` (cada malha ganha uma cópia da geometria na primeira vez e guarda as cores originais; só regrava ao mudar o nível). Itens soltos: material de sprite próprio, `color = itemDim × fator`. Mão: `handAmbient` usa `a × fator` antes do piso `HAND_MIN_LIGHT`. Remotos: também escurecem com o dia (`dim` = `ambient.y`, mínimo 0,35), pois o material da skin não lê `uAmbient`.

## Limites
Nível lido uma vez por entidade e por quadro (leitura de array). O Farejador do Titã (rig/GLB) fica de fora. O piso é maior que o 5 % do terreno porque o fator multiplica a luz do dia, não é absoluto.
