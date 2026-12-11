# ADR 0255 — Fauna nova: Salmão, Esquilo, Gato, Hiena e Tubarão (entrega 1: Salmão, v0.359.0)

**Estado:** aceita (11/12/2026). Proposta pelo ciclo da ADR 0116 (Wiki → Orvalis atual → proposta) e aprovada pelo dono; entregas em ordem **Salmão → Esquilo e gato → Hiena → Tubarão**.

## Decisões do dono
- **Esquilo:** florestas, entra em casas e na vila, passivo, foge de quem chega, sem espólio. **Gato:** só na vila, passivo, sem espólio (a Wiki dá Fio; o dono não quis). **Hiena:** só caverna/labirinto, agressiva, **vida e dano da aranha comum** (16 / 2, mordida a cada 1 s), solta carne e XP. **Tubarão:** água funda do mar **e dos lagos**, agressivo, **vida e dano da Rainha** (100 / 6, a cada 1,5 s), solta carne e XP. **Salmão:** passivo, cardume de 1 a 5, vida 3 (Wiki), solta 1 Salmão Cru (que já é alimento, ADR 0133).
- Todos são **fauna ambiente** (como os voadores, ADR 0206): nascem em volta de quem joga (`tickAmbient`), somem ao se afastar e **nunca vão ao save nem ao gerador**; a sala simula, o aparelho espelha. Gato domesticado, cama, presente e reprodução ficam fora.

## Entrega 1 — Salmão (v0.359.0, **protocolo 24**)
- `titan/aquatic.ts` (puro): `FISH` (vida 3, caixa 0,6 × 0,5, nado 1,4 m/s, fuga 3,4 m/s a menos de 5 m, `dryS` 4 s fora d'água, cardume máx. 5, profundidade mínima 2), `stepFish` (nada em 3D só em células `isLiquidCell`, foge, ferido entra em pânico; fora d'água cai varrendo as células da queda e some sem espólio), `findWaterSpot` (superfície aberta com profundidade mínima). Nunca valor solto.
- `FaunaKind` ganha `salmao`; `isAmbient` inclui `isFish`; espólio 1 `Item.SALMAO_CRU` (filhote nenhum); `KILL_XP.salmao` 2/nível 1; pose por `pose.wave` (peças `cabeca`, `cauda1`, `cauda2`).
- `AMBIENT`: `fishCap` 8 por jogador, `fishTotal` 24, `fishChance` 0,5; nascem em cardume perto do ponto sorteado, fora da vila.
- Arte: `scripts/make-orvalis-fauna-nova.py` gera as fichas e os atlas 64 × 64 dos **cinco** mobs (`fauna-nova-uv.json`; `make-orvalis-fazenda.py` os junta); só o do salmão entra em `render/art/titan.ts`/`FazendaView` agora — os outros quatro entram com as entregas.
- Rede: `WireFauna.k` ganha `salmao`; as espécies seguintes entram na união nas entregas delas, **sem novo bump** (jogo e servidor sobem juntos).

## Entrega 2 — Esquilo e Gato (v0.360.0)
- `titan/critters.ts` (puro): `CRITTER` (esquilo vida 4, caixa 0,4 × 0,5, foge a 4 m; gato vida 10, caixa 0,6 × 0,7 da Wiki, foge a 7 m — a Wiki: gato sem dono foge a 7 blocos), `stepCritter` (passeia em volta de `home`, foge de quem chega, ferido foge 4 s do golpe; nunca morde; `stepBody` para andar), `findCritterSpot`. **O gato é preso à caixa do muro** (`TerrainGen.village`): destino e fuga são recortados nela. Sem espólio (decisão do dono), sem XP, fora do save, sem cruzar.
- `AMBIENT`: esquilo `squirrelCap` 4 por jogador / `squirrelTotal` 12 / `squirrelChance` 0,3, em chão de grama de floresta (luz do céu ≤ 14) **ou em qualquer chão da vila**; gato `catTotal` 3 / `catChance` 0,2, só dentro do muro com alguém a `catRange` m.
- Rede: `WireFauna.k` ganha `esquilo` e `gato` (protocolo segue 24). Arte: atlas dos dois entram em `render/art/titan.ts`.
- Casas: não abrem portas; entram pelas abertas (as dos NPCs). Testes: `esquiloGato.test.ts`.

## Entrega 3 — Hiena (v0.361.0)
- Reusa `stepSpider` (`spider.ts`) sem ser aranha: `isHyena`, `HYENA` (vida 16 e alcance 1,5 = `SPIDER.aranha`; caixa 0,9 × 1,1 do desenho), dano e mordida = `SPIDER.damage`/`biteGapS` (2 a cada 1 s); **agressiva também no claro** (`dark` sempre verdadeiro), vê a 16 m, revida (`rageS` da aranha). `findSpiderSpot` ganhou `lightMax` (a hiena nasce com qualquer luz).
- Nasce só onde há salão (`TerrainGen.inHall`: salão e labirinto da Costa): `AMBIENT.hyenaCap` 3 por jogador, `hyenaTotal` 8, `hyenaChance` 0,5. Fora do save; não conta como aranha (não solta Fio nem Olho).
- Espólio: 1–2 **Carne de Hiena** (item 254, crua, fome 3 / saturação 1,8 como as outras carnes cruas; sem receita de assar); XP = aranha comum (5, nível 3). Ícone 16 px por `make-orvalis-itens16.py` (a Carne de Tubarão, 255, já gerada, entra com o tubarão). Atlas de itens 4 × 64: cabe até o 256.
- Rede: `WireFauna.k` e `hurt.kind` ganham `hiena` (aviso "A hiena te mordeu."). Testes: `hiena.test.ts`.

## Entrega 4 — Tubarão (v0.362.0)
- `aquatic.ts`: `isShark`, `SHARK` (vida 100, dano 6, mordida a cada 1,5 s = `QUEEN`; caixa 1,2 × 1,0; nado 1,6 m/s, perseguição 3,6 m/s, vê a 20 m, solta a 30 m, mordida a 2,4 m, raiva ferido 30 s, profundidade mínima de nascimento 4). `stepFish` ganhou o ramo do tubarão: **agressivo** com quem estiver à vista, persegue em 3D **só dentro d'água** (quem está em terra fora de `biteRange` da margem fica a salvo), revida se ferido. Água funda do mar **e dos lagos** (decisão do dono).
- `AMBIENT`: `sharkCap` 1 por jogador, `sharkTotal` 3, `sharkChance` 0,15, nasce a ≥ 16 m de quem joga, nunca na vila; o cardume do salmão agora conta só `salmao`.
- Espólio: 1–3 **Carne de Tubarão** (item 255, crua, fome 3 / saturação 1,8; sem receita de assar) e XP 40 (nível 7; Rainha = 60/8 — abaixo por não ser chefe único e respawnar sem coleira). Atlas de itens 4 × 64 fica **cheio no 256**: o próximo item amplia.
- Rede: `WireFauna.k` e `hurt.kind` ganham `tubarao` ("O tubarão te mordeu."). Testes: `tubarao.test.ts`.
- **Programa concluído** (entregas 1–4).

## Pendências
Entregas 2–4. Limitação prevista para o esquilo e o gato: a fauna não abre portas, então só entram em casas por porta aberta (NPCs as abrem); abrir portas exigiria sincronizá-las como as dos NPCs (nova proposta se o dono quiser).
