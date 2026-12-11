# ADR 0257 — Gato domesticável (v0.364.0, protocolo 25)

**Estado:** aceita (11/12/2026). Proposta aprovada pelo dono (ADR 0116: Wiki → estado atual → proposta).

## Wiki → estado atual → decisão
- **Wiki (Cat):** o gato sem dono foge; peixe cru na mão doma (1/3 de chance); o domesticado segue o dono e senta ao toque.
- **Antes:** gato passivo preso à vila, sem interação (ADR 0255).
- **Agora:** salmão cru (`TAME.fish`) no gato selvagem gasta o peixe e doma com `TAME.chance` 1/3 (`tryTame`, sorteio injetado). O domesticado (`Fauna.owner`) segue o dono (anda perto de 2,2 m, corre se está a mais de 5 m), sai do muro da vila, **não some** ao se afastar e não conta no limite de gatos selvagens. Tocar nele (`petCat`) senta ou levanta (`Fauna.sit`, pose rebaixada); **nunca é golpeado** (o de outro jogador responde "Esse gato tem dono"). Tudo em `critters.ts` (`TAME`, `canTame`, `canPet`, `tryTame`, `isTamed`); nunca valor solto.
- **Save (solo):** `header.fauna` grava o gato domesticado (`o: 1`, `s: 1`); `faunaFromData` só aceita ambiente se for gato com dono. A fauna ambiente selvagem segue fora do save.
- **Sala (protocolo 25):** o dono é o id do jogador; `WireFauna.o` (1 = seu, 2 = de outro) e `s` (sentado); a ação `feedFauna` doma ou senta (servidor decide). Se o dono sai da sala, o gato volta a ser selvagem. A sala não persiste fauna, então o domesticado vale enquanto o servidor roda.
- **Fora:** cama, presente, reprodução, teleporte ao dono (adaptação: se está a mais de 12 m, fica onde está) e fauna abrir portas (decisão do dono, ADR 0256).
