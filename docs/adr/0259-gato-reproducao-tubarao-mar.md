# ADR 0259 — Reprodução do gato e tubarão só no mar (v0.366.0)

**Estado:** aceita (11/12/2026), proposta aprovada pelo dono ("Os dois"). Sem mudança de protocolo (25); servidor com pacote novo.

## Gato (Wiki "Cat": dois gatos domesticados com peixe cru entram em amor e geram gatinho)
- `BREED_FOOD.gato` = [Salmão Cru]. Só cruzam gatos domesticados **do mesmo dono** (`tickBreeding`) a até `MATE_RANGE` (8 m); só o dono alimenta (`feedFaunaFromSlot`, `canPet`); com salmão cru na mão o toque no próprio gato **alimenta** em vez de sentar (jogo e sala).
- Tempos da fazenda (amor 30 s, descanso 300 s, `GROW_S`). O gatinho nasce domesticado, do mesmo dono, com metade da caixa e da vida; `stepCritter` agora conta amor, descanso e crescimento, e o gato em amor anda até o parceiro.
- Teto `CAT_MAX_PER_OWNER` = 4 gatos por dono (adultos e filhotes). O filhote vai ao save (`b`/`g`) e à rede (`b`) como os da fazenda.

## Tubarão só no mar
- Nasce só onde `isOpenSea` (`aquatic.ts`): água na mesma altura a `SHARK.seaRadius` (12 m) em pelo menos `SHARK.seaMin` (7) de 8 direções; lago pequeno não gera tubarão. Profundidade mínima segue `SHARK.spawnDepth` (4).
