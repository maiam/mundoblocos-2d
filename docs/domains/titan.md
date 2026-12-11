# Domínio: Titã (mundo voxel solo, ADR 0039)

**Fonte de verdade:** `src/titan/` (`TitanVolume` = base + edições; `TitanGenerator` = base pura da seed). Briefing e especificações do dono do produto: pasta `mundoblocos-2d/titan` no Drive.

| Tema | Regra | Arquivo |
|---|---|---|
| Entrada | `?mundo=titan` (+ `&seed=42` de referência); sem `seed`: última partida salva ou sorteio na primeira visita | `main.ts`, `titan/session.ts` |
| Unidades | 1 bloco = 1 m; Y de −64 a 319 (24 seções de 16³); região por versão do gerador: x/z em [−32, 32) (4 × 4 chunks) na v1–v5 e [−64, 64) (8 × 8 chunks, 128 × 128) na v6 — `regionFor`/`gen.region` | `titan/voxel.ts` |
| Lago | última célula líquida Y = 63, superfície em 64; areia da chegada em Y = 64, pés em 65 | `titan/generator.ts` |
| Blocos | Areia ocre, Areia úmida, Rocha escura, Gelo fosco (colocáveis); Lago escuro (líquido), Rocha-mãe; **Lanterna** (id 7, objeto não sólido que emite luz) | `titan/voxel.ts` (`T`) |
| Relógio e céu | dia de **20 min = 24 000 ticks** no ritmo do Minecraft (dia 10 min, pôr do sol 1 min 30 s, noite 7 min, nascer do sol 1 min 30 s; `DAY_SECONDS` = 1 200), hora = fração do dia em `session.time`, avança com o jogo ativo e para na tela de início e com a aba oculta; partidas novas e saves sem hora começam de manhã (tick 0, ADR 0118); lua oposta ao Sol com 8 fases (`days % 8`); **clima só no Orvalis** (`titan/weather.ts`: chuva 10–20 min ligada, 10 min–2,5 h desligada, começa limpa; luz 12/15, céu cinza, faixas e som; hidrata a terra arada a céu aberto; dormir limpa; cama 12 542–23 460, na chuva 12 010–23 992 por `canSleep`); no save (`header.time`, ~10 s); manhã pêssego → tarde cobre/âmbar → noite carvão-violeta com cobre no horizonte; sol em ponto quando alto; névoa segue o horizonte; luz do dia = uniform do shader (mudar a hora refaz 0 seções) | `titan/sky.ts`, `render/titanRenderer.ts` (`setSky`, `patchDayLight`), `titan/titanGame.ts` |
| Hora de teste | `?hora=manha\|tarde\|crepusculo\|noite` (ticks 720, 9 000, 12 900 e 18 000) congela só a visualização; `?chuva=1` força só a visão e o som da chuva; `?saturno=1` força o Saturno raro à vista; a hora do jogo segue correndo e é a gravada; sem o parâmetro volta a do save | `titan/sky.ts` (`parseHora`) |
| Itens | 13 ids = índice no atlas da hotbar (64 × 64) + 1: 1–4 blocos, 5–6 fragmentos, **7 cápsula (legada, id reservado)**, 8 lanterna, 9 Mesa de Trabalho, 10 Lente de Gelo, 11 Brasa de âmbar, 12 Junco de vidro, 13 Laje de rocha; pilhas de 64 (blocos, fragmentos, lente, brasa) e 1 (cápsula, lanterna, mesa) | `titan/items.ts` |
| Inventário | hotbar **9** + bolsa **27** (3 × 9; E ou ☰) + grade 3 × 3 única (ADR 0050); começa **vazio** (v4); sem descarte; "Mochila cheia" preserva lasca e bloco | `titan/inventory.ts`, `titan/actions.ts` |
| Fragmentos | 3 lascas de rocha e 3 de gelo sobre as formações (ids `rock:0`…), recolhidas à mão (segurar 0,35 s), 1 lasca = 1 fragmento; ids recolhidos vão no save | `titan/generator.ts` (`surfaceItems`), `titan/session.ts` |
| Lanterna | **2 fragmentos de rocha + lente de gelo + brasa de âmbar, na Mesa de Trabalho** (ADR 0045); colocada no chão/parede, luz 15 −1 por célula, bloqueada por sólidos; recuperável; estado = posição (edição de chunk) | `titan/light.ts`, `titan/volume.ts`, `titan/mesher.ts` |
| Edição | **clique/toque curto (< 200 ms) coloca** na face apontada, **segurar quebra** com rachaduras (dureza por bloco da Minecraft Wiki, ADR 0117: terra 0,75 s, rocha 7,5 s na mão e 0,6 s com picareta de pedra; lanterna e lasca 0,35 s com anel), arrastar gira a câmera; só uma ação por pressão (soltar e pressionar de novo); o clique direito e os botões Colocar/Quebrar não existem mais; líquido é deslocado e volta ao remover o sólido; rocha-mãe e fora da região não editam | `titan/volume.ts`, `titan/gesture.ts` (gesto), `titan/breaking.ts` (tempos e estágios), `render/titanRenderer.ts` (`setCrack`) |
| Física | caixa 0,6 × 1,8 × 0,6; pulo de 1 bloco (não 2); líquido freia e flutua | `titan/physics.ts` |
| Save | IndexedDB `orvalis-titan` (`TITAN_SAVE_VERSION` 2): `games` (cabeçalho, jogador, **`inventory` = mochila + grade + fragmentos recolhidos**) + `chunks` (deltas, inclusive lanternas); uma transação; autosave 0,7 s após editar e 5 s de posição; **revisão por chunk e do inventário**: só a revisão confirmada fica limpa, o que muda durante a gravação continua pendente | `titan/save.ts`, `titan/session.ts` |
| Malha/visual | seção 16³, faces expostas, atlas `render/art/titan.ts` (WebP sem perdas), sombreado fixo por face (`col`) e brilho de lanterna (`glow`); a luz do dia é um uniform do shader | `titan/mesher.ts`, `titan/sections.ts` (fila inicial: relevo + seções editadas), `render/titanRenderer.ts` |

**Gerador:** `GENERATOR_VERSION` 2 (formações só em terreno plano); a v1 segue disponível e idêntica para saves antigos. **Teste de luz:** `?hora=noite` congela a visualização na noite (só para ver a lanterna).

**Verificações da entrega:** `titan/*.test.ts` (endereçamento nas bordas, determinismo, 20 seeds com chegada seca/clareira/percurso até lago e formações, bacia × praia, divisa de chunks, física,
mira, save/retomada/posição segura/falha de gravação/versão desconhecida, malha). **Perf:** não medida em celular real.

## Medição e roteiro de aceite da entrega 2 (v0.95.1)
**Como medir:** ver `OPERATIONS.md` § "Medir o Titã em aparelho real" (`?fps=1`, `?cena=lanternas`). Código: `titan/perf.ts` (`TitanPerf`), `titan/scene.ts` (cena e "editar sem parar"), `dev/perfHud.ts` (painel).

**Primeira medição (Chromium emulando celular em paisagem, GL por software, `cena=lanternas` com "editar sem parar"; não substitui o aparelho real):**

| Lanternas | CPU | `buildFrame` médio (malha de um quadro de edição) | `luz` médio | seções refeitas por edição | `draw` |
|---|---|---|---|---|---|
| 1 | 1× | 28 ms | 1,5 ms | ~28 | 0,25 ms |
| 1 | 4× mais lenta | 113 ms | 6,3 ms | ~28 | ~1,5 ms |
| 4 | 1× | 40 ms | 3,4 ms | ~37 | – |
| 12 | 1× | 45 ms | 5,4 ms | ~37 | 0,25 ms |
| 12 | 4× mais lenta | 204 ms | 27 ms | ~37 | 1,5 ms |

**Leitura (antes da v0.95.2):** o desenho e o envio à GPU são baratos (`draw` < 2 ms; `geo` < 1 ms). O custo está em **refazer malhas**: cada edição perto de uma lanterna invalida a caixa de ±15 blocos em volta dela (`TitanVolume.touchBox`), que atravessa ~27 a 37 seções (3 × 3 chunks × 3–4 camadas) a ~1 ms cada, **mesmo que a luz mude em poucas células**. A luz (BFS com `Map`) é a segunda parcela e cresce com o número de lanternas. Mover isso para worker tiraria o trabalho da thread principal, mas **não reduziria o trabalho**; o primeiro ganho é invalidar só as seções cuja luz (ou bloco) realmente mudou, comparando o mapa de luz antes e depois.

**Depois da luz incremental (v0.95.2, mesma cena e mesmo método):**

| Lanternas | CPU | `buildFrame` médio | `luz` médio | seções refeitas por edição | FPS estável (5% piores) |
|---|---|---|---|---|---|
| 1 | 1× | 3,4 ms (era 28) | 0,5 ms (era 1,5) | ~4 (era ~28) | 60 (60; era 53 e 29) |
| 1 | 4× mais lenta | 9,4 ms (era 113) | 2,0 ms (era 6,3) | ~4 | 53 (30; era 12 e 6) |
| 12 | 1× | 3,3 ms (era 45) | 0,3 ms (era 5,4) | ~3 | 60 (60; era 45 e 20) |
| 12 | 4× mais lenta | 12,3 ms (era 204) | 1,4 ms (era 27) | ~3 | 52 (28; era 5 e 4) |

(`buildFrame.max` de 150–600 ms é a geração inicial da região, nos primeiros quadros; o regime estável é o da tabela.) Nada disso substitui o aparelho real: confirmar com `?fps=1` no celular.

**Luz incremental** (`titan/light.ts`, ADR 0040 revisão; **só o cubo opaco bloqueia a luz de bloco, ADR 0119** — folhas, baú, cama, porta, laje, degrau, braseiro e Painel deixam passar): a luz é mantida entre as edições (`LightEngine`, 4 bits por célula em `LightStore`, 2 KB por seção) com **fila de remoção + fila de adição** (tirar uma lanterna perto de outra devolve a luz da outra), e **só as seções cuja luz realmente mudou** refazem a malha (mais as vizinhas quando a célula está na borda). A seção editada continua sendo refeita no mesmo quadro (`takeTouched`); as que só mudaram de luz vão para a fila com orçamento de tempo (`takeLightTouched` → `pending` do renderer). Teste de equivalência: depois de 400 edições aleatórias (blocos e lanternas) o mapa incremental é idêntico ao calculado do zero.

**Roteiro de aceite em celular real (paisagem), seed 42:**
1. Abrir `?mundo=titan&seed=42&fps=1`. Andar, mirar, editar blocos: anotar FPS e quadros lentos.
2. Coletar as lascas de rocha e gelo (segurar 0,35 s sobre cada uma), abrir a mochila por toque, **Receita da lanterna**, pegar a lanterna, movê-la para a hotbar.
3. Colocar a lanterna (toque curto) e **editar blocos perto dela** (colocar com toque curto, quebrar segurando): observar engasgos e ler `luz`/`malha`/`quadro+malha` no painel.
4. Esperar "salvo ✓", recarregar `?mundo=titan` sem `?seed=` e conferir inventário, lanterna e fragmentos já recolhidos; recuperar a lanterna.
5. Deixar o dia correr (20 min; o pôr do sol vem 2 min 30 s depois de começar) e comparar a luz da lanterna na tarde e na noite; `&hora=manha|tarde|noite` congela a visualização.
6. Repetir 3 com `?mundo=titan&cena=lanternas&n=12&fps=1` + "Editar sem parar" (pior caso). Andar uns 30 s e **tocar no painel pequeno do canto superior esquerdo**: o relatório abre na tela para **tirar print** (Atualizar, Copiar JSON, Fechar).

## Medições registradas
- **Emulador** (Chromium emulando celular em paisagem, CPU 4× mais lenta, cena de 12 lanternas com edição contínua): refazer malhas por edição **204 ms → 12,3 ms** com a luz incremental (v0.95.2); com o ciclo de céu rodando (v0.96.0) **12,9 ms**, 54 FPS estáveis.
- **iPhone real** (Safari, 932×320, seed 42, 19/11/2026): partida normal, 151 s: **60 FPS** estáveis, 5% piores 47,2, pior quadro 36 ms, 0,4% de quadros acima de 33 ms, 0% acima de 50 ms, malha de uma seção 0,7 ms. **Cena de 12 lanternas com "Editar sem parar", 62 s: 59,9 FPS**, 5% piores 37,7, **malha do quadro 3,0 ms** (validação em aparelho real da luz incremental), luz 0,13 ms, ~3 seções por quadro com malha. O Safari arredonda os tempos para 1 ms (p95 e máx ficam em 1) e não expõe a memória do JS.
- **Pico de 135 ms** (pior quadro da cena no iPhone, coerente com `buildFrame` máx 132 ms): 0% dos quadros acima de 50 ms, ou seja, um ou poucos quadros. **Causa em aberto** (geração inicial, toque no painel ou outro): registrar se aparecer de novo ao jogar.
- **Worker de malha: em espera.** Android de gama média ainda não testado.

## Gesto, rachaduras e verificação (v0.97.0, ADR 0042)
Máquina de estados em `titan/gesture.ts` (testes em `gesture.test.ts`: fronteira de 199/200 ms, quadro atrasado, arrasto, troca de alvo e de face, pressão mantida, falha por mochila cheia, segundo ponteiro, cancelamento externo). **Verificado em navegador** (Chromium emulando celular em paisagem com toque via CDP; mouse com ponteiro capturado e eventos sintéticos): toque curto de 80 ms coloca uma unidade; arrasto de 48 px gira a câmera sem agir; segurar areia mostra estágio 0 aos 200 ms, estágio 5 aos ~370 ms e conclui aos 600 ms com **uma** ação (areia +1); manter a pressão 1,5 s depois não quebra o bloco de baixo; soltar aos 380 ms cancela sem rachadura; **thread presa 320 ms entre o toque e a soltura não coloca**, e com 120 ms coloca; lanterna recolhida com o anel e sem rachaduras em 0,35 s; mochila cheia deixa a lanterna acesa com "Mochila cheia"; abrir a mochila no meio da quebra cancela; botão direito não quebra; um segundo dedo no botão Pular não afeta o gesto do primeiro.

## Lanterna 3D e mira (v0.98.0, ADR 0043)
- **Modelo:** pacote em `assets-src/titan/lanterna/` → `scripts/extract-titan-lantern.py` → `src/assets/titan-lantern.json` + `titan-lantern-atlas.webp` (sem perdas) → `render/art/titan.ts` (`titanLanternModel`, `titanLanternAtlasUrl`). 26 cuboides, 312 triângulos, 0,375 × 0,625 × 0,375 m, pivô no centro da base. Dois `InstancedMesh` (estrutura 300 tri, núcleo âmbar 12 tri): 2 chamadas para N lanternas; instâncias refeitas só quando `TitanVolume.lanternVersion` muda.
- **Luz:** mesmo shader do terreno; núcleo com `color = 0` e `glow` fixo (emite de dia e de noite), estrutura com sombreado por face. A lanterna **não está mais na malha do terreno** (`mesher.ts` a ignora).
- **Mira** (`titan/lantern.ts`, puro): raio × caixa do objeto; folga mouse 4 cm / toque 14 cm; fora da caixa o raio passa; contorno com o tamanho da caixa (`Hit.box`). Testes: `lantern.test.ts`.
- **Medição (emulador, cena 12 lanternas, antes → depois):** triângulos 12 938 → 16 538, chamadas 26 → 27, JS do desenho p95 1,2 → 1,2 ms. **Aparelho real: pendente.**

## Veios, drops e gerador v3 (v0.99.0, ADR 0044)

- **Salas do servidor (v0.163.0–0.165.0, ADR 0104, fatias A, B e C):** `src/net/titan/` (`protocol.ts`, `room.ts`, `loopback.ts`, `client.ts`, `socket.ts`), `?sala=`/`&loopback=1` em `titanGame.ts`, `TitanRenderer.setRemotePlayers`, `TitanVolume.onSet`, `resume` exportado; domínio em `multiplayer.md`.
- **Auto-step (v0.162.0, ADR 0103):** `STEP_HEIGHT` 0,6, `autoStepUp` em `physics.ts`, `Body.stepSmooth` lido só pela câmera.
- **Porta de Junco (v0.162.0, ADR 0102):** item 41, blocos 58–89 com o estado no id (`doorId`/`isDoor`/`isDoorUpper`/`isDoorOpen`/`isDoorHingeRight`/`doorTurn`/`doorToggled`/`doorRight` em `voxel.ts`), `placeDoor`/`breakDoor`/`useDoor`/`doorHingeFor` em `actions.ts`, modelo `porta` (só a metade de baixo), pose pura em `titan/doorPose.ts`, abertura visual em `doorAmt` no renderer, `playDoor`; atlas de itens 4 × 11; `scripts/make-titan-porta.py`.
- **Família do Junco (v0.161.0, ADR 0100/0101):** blocos 47–57 (`REED_BLOCK`, `REED_SLAB`/`_TOP`, `REED_STAIR` 50–53, `REED_CHAIR` 54–57), itens 37–40; `isSlabBottom`/`slabPartner` e `resolveSlabPlacement(…, laje)`; `blockBoxes`/`CellBox`/`isStair`/`isChair` em `voxel.ts`, `TitanVolume.bodyBoxes`, caixas em `collides`/`landingY`/`ceilingY`/`raycast`; modelos `degrau`/`cadeira`; `scripts/make-titan-junco.py` e `make-titan-junco-modelos.py`.
- **Água: pulo de saída e enchente (v0.160.0, ADR 0099):** `physics.waterLedge`/`LEDGE_REACH`/`Body.hop` (pulo de saída em `stepOnce`) e `TitanVolume.remove` (sólido ao lado de líquido no mesmo nível vira líquido).
- **Gravidade e deslocamento dos itens soltos (v0.159.0, ADR 0098):** `titan/drops.ts` (`stepDrops`, `settleDrops`, `restY`, `planDisplace`, `applyDisplace`); `session.dropFx` com `fy`/`vy`; `visibleItems` com a altura real; `setItems` do renderer acompanha queda e célula; `placeFromSlot`/`placeBed` deslocam em vez de recusar.
- **Regra visual de itens (v0.158.0, ADR 0097):** `titan/extrude.ts` (`itemMask` lê `small` de 16 × 16 e depois os 32 × 32), `scripts/make-titan-sprites16.py` → `assets-src/titan/arte16/` + `itens.json`, `make-titan-arte32.py` e `make-titan-item-masks.py`; sem `HELD_MODELS`/`HELD_MESHES` nem GLB na mão (a categoria `model` é reserva do tridente e da besta).
- **Sons da tampa e do sono (v0.157.0, ADR 0096):** `gameAudio.playChestOpen`/`playChestClose`/`playSleepDown`/`playWake`; transições puras `lidSound` (`lid.ts`) e `sleepCue`/`SLEEP_WAKE_MS` (`sleep.ts`), com `lidWasOpen` e `sleepPrevMs` em `titanGame.ts`.
- **Balde 3D na mão e som de água (v0.156.0, ADR 0095):** `HELD_MESHES` e `buildHeldMesh` no renderer (itens 35/36, malhas JSON + atlas, `HandKind` `bucket` em `heldPose.ts`); `gameAudio.playWaterScoop`/`playWaterPour`; `scripts/extract-titan-balde.py`.
- **Luz do braseiro aceso (v0.155.0, ADR 0094):** `lightLevelOf`/`BRAZIER_LIGHT` em `voxel.ts` (lanterna 15, braseiro aceso 13); `light.ts` com `LightSource` `[x, y, z, nível?]` e `sourceAdded(…, nível)`; `TitanVolume.emitters` (ao lado de `lanterns`) e a ordem emissor-sai → sólido → emissor-entra em `updateLight`.
- **Tampa do baú e véu do sono (v0.154.0, ADR 0093):** `titan/lid.ts` (`stepLid`, `LID_OPEN_ANGLE`) e `titan/sleep.ts` (`sleepVeil`, `SLEEP_APPLY_MS`) puros; `ModelKind` `bauTampa` no renderer (mesmas células do baú), `setOpenChest`/`animateLids`; véu `.titan-sleep` e `sleeping` em `titanGame.ts`.
- **Braseiro 3D (v0.153.0, ADR 0092):** `modelOf(T.BRAZIER/BRAZIER_LIT)` = `braseiro`/`braseiroAceso` (`ModelKindName` em `voxel.ts`); `BRAZIER_HEIGHT` 0,774 em `blockSpan`, fora de `isFull`; `modelBox`/`raycast` com `isBrazier`; `EMBER_GLOW` do renderer; `scripts/extract-titan-braseiro.py`.
- **Balde de Cobre (v0.152.0, ADR 0091):** `Item.BALDE` (35) e `Item.BALDE_CHEIO` (36), `isBucket` em `items.ts`; `raycast(…, liquid)` mira `T.LAKE` com balde na mão; `actions.useBucket` (recolhe a célula de cima da coluna → ar; despeja em ar livre com Y ≤ `LAKE_LAST_Y` → `T.LAKE`); `Inventory.replace`; sem fluxo de líquido.
- **Cama de Junco (v0.151.0, ADR 0090):** `T.BED`…`BED_HEAD_270` (39–46, pé e cabeceira) e `Item.CAMA` (34); `isBed`/`isBedFoot`/`isBedHead`/`bedPartnerOffset`/`bedTurnFacing`/`BED_HEIGHT` em `voxel.ts`; `actions.placeBed`/`breakBed`/`useBed`/`bedSpawn` (e `dieAndRespawn`); `session.spawn` + `header.spawn`; `sky.isNightTime`/`WAKE_TICKS`; modelo `cama` instanciado só no pé.
- **Baú de Rocha e Junco (v0.150.0, ADR 0089):** `T.CHEST`…`CHEST_270` (35–38) e `Item.BAU` (33); `isChest`/`CHEST_HEIGHT`/`chestTurnFacing` em `voxel.ts`; `titan/chest.ts` (18 espaços, puro); `session.chests` + `header.chests`; `actions.chestAt`/`chestMoveIn`/`chestTakeOut`/`spillChest`; painel em `titanGame.ts` (`chestBox`, `tapChest`, `paintChest`); modelo `bau` instanciado; atlas de itens 4 × 10.
- **Escada de Junco (v0.149.0, ADR 0088):** `T.LADDER`…`LADDER_270` (31–34) e `Item.ESCADA` (32); `isLadder`/`ladderFacing`/`ladderTurnOf` em `voxel.ts`; `modelBox` (placa fina) em `models.ts`; `physics.ladderUnder` + `CLIMB_UP`/`CLIMB_SLIDE` e `Body.onLadder`; `actions.placeFromSlot` (lateral de cubo inteiro) e `releaseLadders`; modelo `escada` instanciado no renderer.
- **Gerador v13 (v0.147.0, ADR 0086):** `dryReedsFor` devolve só as 2 hastes avulsas mais próximas da chegada; `creatureSpecs` deixa a planta de noz mais próxima da chegada sem Farejador (`free`); v1–v12 inalteradas.
- **Esteira de Junco (v0.146.0, ADR 0085):** `T.MAT` (30)/`Item.ESTEIRA` (31), `isMat`/`MAT_HEIGHT` em `voxel.ts` (não sólida, alvo, ocupa, não bloqueia luz), malha com `half = 3` no mesher, ramo próprio no `raycast`, `actions.matSupported`/`releaseMat`, receita `esteira`.
- **Noz plantada e Noz Torrada (v0.145.0, ADR 0084):** `Crop.species`, `plantableSoil`/`maxAgeOf`/`harvestOf`/`seedOf`/`nutLook` em `titan/crops.ts`, `actions.canPlantNut`/`plantCrop`, `standingNuts` junta silvestres e plantadas; item 30 + receita `noz-torrada` + `FOOD`.
- **Cultivo do Junco (v0.144.0, ADR 0083):** `titan/crops.ts` (regras puras: fases, pontos, aglomeração, chance, colheita), `session.crops`/`tickCrops`/`standingCrops`/`cropLight`, `actions.plantReed`/`collectCrop`/`releaseCrop`, `header.crops` opcional, atlas `titan-cultivo-32px.webp` e `TitanRenderer.setCrops`. Alvo da mira = `crop:x,y,z`.
- **Arte de cultivo (v0.143.0):** `assets-src/titan/cultivo/` guarda os sprites 32 × 32 do Junco de Vidro (muda, crescendo, adulto com duas mudas, ressecado) e as texturas da Esteira de Junco, **sem uso no jogo**; regras propostas em `NEXT_STEPS`. A Laje de Rocha Escura revisada já está no atlas.


- **Bloco quebrado cai no chão (v0.141.0, ADR 0082):** `spillBlock` (id `b:x,y,z:n`), `session.dropFx` (atraso 0,45 s e idade, só de execução), `collectNearby(..., dt)` com raio 1,45 m, sumiço em 300 s só dos `b:`; lanterna direta para a mochila; quebrar não falha por mochila cheia. Salto/voo em `titanRenderer.setItems`. Testes que quebram e conferem a mochila usam `dropTestUtil.sweep`.

- **Veios:** `T.VEIN_ROCK` (8) e `T.VEIN_FROST` (9), tiles 8 e 9 do atlas 4 × 3 (`scripts/make-titan-veins.py`). Gerador v3: 3 veios por formação (centro + 2 vizinhos), sem lascas pré-posicionadas; v1/v2 inalteradas. Alcance a pé por BFS (`walkableFromArrival`) e afloramento de reserva (`outcropSpot`, `outcropFallback`): 9 em 1.000 seeds.
- **Quebra:** devolve o bloco inteiro e solta uma lasca (`actions.breakOrCollect` → `Drop` id `v:x,y,z`); mochila cheia = nada muda. Recolocar rocha/gelo põe o bloco comum, sem lasca.
- **Drops:** `TitanSession.drops`/`dropsRev`; `collectNearby` (1,25 m, uma a uma, "Mochila cheia" uma vez por aproximação); `visibleItems` = lascas legadas + drops (desenho); `TitanHeader.drops` (save v3) na mesma transação do inventário e dos chunks.
- **Seleção de texto:** `body.titan` com `user-select: none`, `-webkit-touch-callout: none` e `selectstart` cancelado (o jogo não tem campos de texto).
- Testes: `veins.test.ts`.

## Fabricação, Mesa de Trabalho, brasa e junco (v0.100.0, ADR 0045)
- **Catálogo** `titan/recipes.ts` (puro): mesa (4 rochas, mochila 2 × 2), lente (1 fragmento de gelo, mesa), lanterna (2 fragmentos de rocha + lente + brasa, mesa). `craft` valida estação, ingredientes e capacidade **depois do débito** e aplica tudo numa operação (`Inventory.tryCraft`); motivos `station | missing | full`. A grade 2 × 2 usa `matchGrid` (só receitas pessoais). A grade 3 × 3 da mesa não existe ainda (cartões diretos).
- **Mesa de Trabalho:** bloco `T.WORKBENCH` (10), modelo 3D em `InstancedMesh` (`render/titanRenderer.ts`, `syncWorkbenches`), `TitanVolume.workbenchCells()`. **Usar** (botão no toque, F no teclado) a ≤ 5 m; painel fecha se a mesa some ou sai do alcance. Receitas descobertas por estado (`discoverRecipes`; `header.recipes`).
- **Brasa e junco (gerador v4):** `T.EMBER` (11) no topo de uma coluna de areia úmida alcançável (`planEmber`); rende só a brasa (drop 11, `v:x,y,z`), não se recria. Juncos (`reedsFor`, `standingReeds`) são decoração fora do volume, instanciada e com balanço no shader. 1.000 seeds: sempre há depósito e juncos.
- **Migração (save v4):** cápsula → 1 brasa uma única vez (mochila e grade); partida de gerador antigo sem brasa ganha `grants.ember` (adição localizada em coluna intacta). Detalhes na ADR 0045 e testes em `fabricacao.test.ts`.
- **Medição:** só emulador e desktop; aparelho real pendente (cartões e área de toque do Usar em paisagem, brilho da brasa de dia, lanterna à noite).
- **Junco recolhível (v0.100.1):** alvo da mira como as lascas (`session.items.at` devolve `reed:x,y,z`), `collectItem` rende o item 12 sem quebrar o bloco de baixo; quebrar o apoio solta o item 12 como drop (`releaseReed`); o id vai em `collected` (não renasce).

## Laje de Rocha (v0.101.0, ADR 0046)
- `T.SLAB` (12) / item 13: meia altura (`blockHeight` 0,5), só de fundo; receita `laje` (3 rochas → 6 lajes, mesa). Quebra 1,0 s.
- **Física:** colisão por altura, pouso no topo (`landingY`), degrau automático de 0,5 m no chão (`STEP`); cubo inteiro a partir do piso barra; passa por baixo de lajes a ≥ 1,8 m. **Mira:** raio × caixa de meia altura (raio por cima segue). **Malha:** topo a y + 0,5, lateral 16 × 8 px do tile da rocha escura, `isFull` no culling.
- Testes: `slab.test.ts`. Medição: emulador/desktop; **aparelho real pendente**.

## Bolsa e livro de receitas (v0.102.0, ADR 0047)
- **Inventário:** 9 + 27 + grade 2 × 2 (36–39) + saída (40); `Inventory.fromData` migra `v: 1` (7 + 24) por seção; `TITAN_SAVE_VERSION` 5. Seleção até 8 (`HOTBAR - 1`).
- **Tela cheia (ADR 0162, v0.253.0, substitui o cartão "tela única" descrito a seguir):** Inventário 6 × 6 (hotbar nos 9 primeiros) à esquerda e o bloco em uso (bancada 3 × 3, Braseiro, Fornalha, Baú em 6 colunas) à direita; livro de receitas = segunda tela (botão Receitas, `bookOpen`); espaço e escala inteira do ícone por `layoutPanel` (`--ps`, `--pic`). O que segue abaixo vale para as regras (receitas, grade, retirada); a disposição antiga: grupos (a Bolsa por último) | grade de receitas (busca, Só fabricáveis) | grade de fabricação com ingredientes (tenho / preciso; 2 × 2 na bolsa, 3 × 3 na mesa) e o item final, que se toca para fabricar; no grupo Bolsa: os 27 espaços e a grade 2 × 2 de verdade. A mesa (Usar/F) abre a mesma tela com a estação ativa. `Recipe.group` define o grupo. Com a tela aberta o toque do mundo some (`titan-bag-open`).
- Testes: `inventory.test.ts` (migração por seção) e `fabricacao.test.ts` (save v4 → v5). Medição: emulador/desktop; **aparelho real pendente** (360 px de altura, rolagem da lista, teclado virtual na busca).

## Céu: bruma direcional, estrelas e Saturno (v0.103.0, ADR 0048)
- `titan/sky.ts` (puro) devolve, além das cores, a claridade direcional (`glowDir`/`glow`/`glowK`), o lado frio (`cool`/`coolK`), `haze`, `stars` e `tint` da luz ambiente; `horizonAt` dá a cor da bruma baixa por direção (a névoa e o fundo a seguem a cada giro); `saturnVisibility(day, frac, seed)` decide o Saturno raro (~12% dos dias, janela de ~10 s de dia).
- `render/titanSkyDome.ts`: shader da cúpula (degradê, halo, bruma, estrelas, Saturno); `TitanRenderer.setSky/setSaturn`. `session.days` no save (`header.days?`). Testes: `sky.test.ts`. Teste visual: mesma câmera, `?hora=manha|tarde|crepusculo|noite` olhando leste e oeste; `?saturno=1`.

## Bancada 3 × 3 e painéis de basalto (v0.104.0, ADR 0049)
- **Grade da mesa** (`inventory.ts`): `BENCH_START` 41–49, saída `BENCH_OUT` 50, separada da pessoal; `matchBench` (quantidades exatas, qualquer disposição), `takeBenchResult` (atômica), `returnBench` (devolve ao fechar; o que não couber fica na grade e no save). Inventário gravado `v: 3` com `bench`.
- **Marco de Margem e Painel de Junco** (ADR 0058): itens 14/15; blocos 18–21 (Marco, giro no id, atravessável) e 22–23 (Painel, eixo no id, sólido até 0,944 m, não bloqueia luz); modelos 3D instanciados (`TitanVolume.modelCells`), recolhimento curto; sempre `modelOf`/`isMarco`/`isPanel`, nunca ids soltos.
- **Vida, ar e fome** (ADR 0059): `vitals.ts` é a fonte de verdade (vida 0–20, ar 15 s, afogamento 2 pts/s, queda `⌈h−3⌉`); fome ligada desde a ADR 0060; morte = pilhas no ponto + renascer na chegada (`dieAndRespawn`); `header.vitals` opcional; HUD no atlas `titan-hud-32px.webp`.
- **Noz de Duna e fome ligada** (ADR 0060): gerador v5 (`nutPlants`, 6 por seed); item 16 (`FOOD`: +4 fome); colher = 4 nozes, planta rebrota em 300 s de jogo (`session.regrow`, `header.regrow`); comer por toque no espaço, Q ou toque no mundo; `HUNGER_ENABLED = true` com `EXHAUSTION` provisória e inanição que para em 1 ponto.
- **Farejadores de Duna** (ADR 0061): `den` no gerador v5; um grande (1,3×, dano 4) e um pequeno (½, dano 2) por toca (`KINDS`); `creature.ts` (fases `wander`/`charge`/`stunned`/`return`: investem ao avistar, ao bater caem de costas e ficam 2 s atordoados); estado só de execução (`session.creatures`), fora do save; com **rig** (ADR 0064: GLB leve de uma malha skinada de 18 ossos, textura 1024², carga em segundo plano; `render/farejadorRig.ts` gira os ossos pela `farejadorPose`; as 7 partes com pivô ficam de reserva); modelo voltado para −X.
- **Fauna de fazenda do Orvalis (ADR 0124, v0.193.0):** `titan/fauna.ts` (puro): `FAUNA_KINDS` (porco, vaca, ovelha, galinha: vida 10/10/8/4, caixa de acerto da Wiki em largura × altura, passeio, pânico), `faunaSpecs` (grupos de 4 em grama por chunk, pesos 12/10/10/8, `GROUP_CHANCE` 0,4; só `ORVALIS_GENERATOR_VERSION` ≥ 3), `stepFauna` (passeia em volta de casa; ferido, foge 5 s no sentido oposto ao golpe), `faunaAim` (raio × caixa da Wiki), `faunaLoot` (sorteio por `hash2`), `faunaPose`; `session.fauna` só de execução, fora do save; `combat.attackFauna` (mesma arma e desgaste do Farejador, espólio no chão, não volta na sessão); itens 89–99 (couro, lã, pena, carnes crua e assada; `foodOf` da Wiki; receitas `assar-*` na estação `furnace`); render em `render/fazenda.ts` (caixas articuladas do pacote Mobs64px, `fazenda-modelos.json`, atlas UV por animal (128 × 128 desde a v0.217.0, ADR 0143; UVs em fração de 64 × 64)). **Regra de caixa da Wiki para mobs:** a caixa de acerto é a da Wiki (Java), o desenho é livre.
- **Reprodução da fauna (ADR 0125, v0.194.0):** `fauna.ts` (`BREED_FOOD`: vaca/ovelha trigo, porco cenoura e batata, galinha semente de trigo; `feedFauna`: adulto → amor `LOVE_S` 30 s, filhote → corta 10 % do `grow`; `tickBreeding`: pares da mesma espécie em amor a ≤ `MATE_RANGE` 8 m se encontram e nasce `newBaby`, pais descansam `BREED_COOLDOWN_S` 300 s; filhote a `BABY_SCALE` ½ da caixa e da vida, sem espólio, `GROW_S` 1200 s, segue o adulto; teto `MAX_FAUNA` 200), `faunaFeed.ts` (inventário), `titanGame.ts` (toque com comida alimenta). Vai ao save pela ADR 0126.
- **Beterraba (ADR 0127, v0.196.0):** `crops.ts` (`beterraba` em `GARDEN_SPECIES`, `BEET_MAX_AGE` 3, `BEET_SKIP` 1/3 no `randomTick`, `BEET_SEEDS` 1–4, `harvestOf(…).extra`, `gardenFrame` 16–19, `wildSeedAt` 1 de 24); `actions.collectCrop` entrega a beterraba e as sementes (sem lugar caem como `seed:…`); itens 100–101 (atlas 4 × 26); `BREED_FOOD.porco` inclui a beterraba.
- **Abóbora e melancia (ADR 0128, v0.197.0):** `crops.ts` (`isStem`, `STEM_MAX_AGE` 7, `STEM_DIRS`, `FRUIT_BLOCK`, `fruitGround`, `stemFruitTick`, `Crop.dir`, `gardenFrame(…, dir)`, `GARDEN_FRAMES` 34 / `GARDEN_MESHES` 42); `session.tickCrops` gera o fruto e limpa a direção quando o fruto some; `actions` (`collectCrop` recusa o caule, `releaseCrop` solta 0–3 sementes, melancia solta 3–7 fatias); blocos 152–153 (`voxel.ts`, tiles `orvalis/abobora-*` e `melancia-*`), itens 102–105, receitas `semente-abobora`/`semente-melancia`; render por `attachedStemGeometry` (placa dupla face girada para o fruto).
- **8 idades da horta (ADR 0129, v0.198.0):** `crops.ts` (`EIGHT_AGE_SPECIES`/`isEightAge`: trigo, cenoura e batata, idades 0 a 7; `harvestOf` com `countMax` e `extra`: trigo 1 + 1–4 sementes, cenoura e batata 2–5; `GARDEN_LAYOUT` com a coluna inicial e as idades de cada espécie no atlas de 49 colunas); `session.validCrops(…, saveVersion)` migra as idades antigas (`TITAN_SAVE_VERSION` 7); `actions.collectCrop` sorteia a quantidade por `hash2`; o tomate segue com 3 fases.
- **Região 8 × 8 (gerador v6, ADR 0062):** `gen.region`/`gen.inRegion` são a fonte (volume, luz, seções iniciais, drops e buscas do gerador); relevo da v6 gradual e limitado (Y ≈ 53–84); partidas v1–v5 seguem 64 × 64. Levantamentos de teste: 200 seeds.
- **Cobre, hastes secas e picareta (gerador v7, ADR 0063):** `T.VEIN_COPPER` (24) em 2 afloramentos (3 veios cada) fora do território do Farejador; só picareta (`isPick`) quebra e solta 2 Fragmentos de Cobre no chão; hastes secas `dry:x,y,z` no chão perto dos juncos; itens 17–20 (atlas de itens 4 × 8); receita da Picareta de Rocha (3 fragmentos + 2 hastes, mesa, grupo Ferramentas); ferramentas por `TOOLS`.
- **Golpe em sequência (ADR 0080, v0.139.0):** `InteractionGesture` tem o estado `ATTACKING` (segurar no animal) e compara animal por índice (`sameCell`); a pausa entre golpes continua no `strike` (`ATTACK_COOLDOWN_S`).
- **Atlas de terreno de 32 px (ADR 0079, v0.138.0):** `titan-atlas-32px.webp` (8 colunas, passo 36) montado por `scripts/make-titan-atlas32.py` a partir de `assets-src/titan/texturas32/`; a ordem dos tiles é `titan/tiles.json`; `tileFor(id, face)` e `tileIndex(nome)` em `voxel.ts`; `tileUV` em `mesher.ts` lê o mesmo JSON. Bloco novo = tiles novos no JSON (no fim) + entrada em `BLOCK_TILES`.
- **Item na mão por categoria (v0.148.0, ADR 0087):** `titan/heldKinds.ts` (`heldCategory`, `heldBlockOf`), `titan/extrude.ts` + `itemMasks.json` (extrusão sem canvas), `render/heldPose.ts` (`STYLES` por categoria, `EquipAnim`), `TitanRenderer.setHeld`/`ensureHeld`/`buildArm`/`buildBlock`/`buildFlat`.
- **Picareta na mão (ADR 0078, v0.137.0):** `HELD_MODELS` (item → GLB, estilo e escala) e `STYLES` (`dagger`/`pick`) em `heldPose.ts`; `scripts/export-titan-picareta.py`.
- **Tela cheia no toque (ADR 0077, v0.136.0):** `--edge` 36 px nas bordas (`titan.css`), `contextmenu` cancelado, `ScreenMode` pede a tela cheia de volta ao sair com toque recente (`shouldReenter`).
- **Modo de mira e corrida (ADR 0076, v0.135.0):** `aimMode` (`dedo`/`central`, `orvalis-titan-mira`) e `fingerMode()` em `titanGame.ts`; corrida por ▲ ≥ 0,2 s (`SPRINT_HOLD_MS`, `MoveInput.sprint`, `SPRINT_FACTOR`, `view.setSprint`/`view.fov`, `EXHAUSTION.sprintPerBlock`).
- **Controles de toque (ADR 0075, v0.134.0):** joystick analógico `.titan-stick` (ADR 0081; as setas da v0.134.0 foram retiradas; alimenta `input.stickX/Y`, corrida = todo à frente por 0,2 s), ação no ponto do dedo (`titan/aim.ts` `rayThrough`, `computeAim`/`fingerNdc` em `titanGame.ts`), anel `.titan-touchring` com o progresso, sem mira central no toque, tocar na estação a abre.
- **Bioma e animais por planta (gerador v12, ADR 0074):** `titan/biomes.ts` (`MARGEM_SILENCIOSA`, `biomeAt`: `nutRate` 0,01, `nutSpacing` 4, 1 pequeno por planta, 1 grande a cada 5); `nutsFor` (só `T.SAND`, alvo por proporção); `creatureSpecs`/`newFromSpec` em `creature.ts` (ids `g0`, `p3`…; v ≤ 11 = `grande`/`pequeno`); `session.respawn` por id; `SIM_RADIUS`/`SHOW_RADIUS`/`SHOW_MAX` no `titanGame`.
- **Âmbar comum (gerador v11, ADR 0073):** `gen.emberSites` (4 depósitos, `emberSitesFor`/`reedsForSites`), `T.EMBER_VEIN` (28, só picareta, `amberYield` 1–2) e `T.EMBER_BLOCK`/`Item.EMBER_BLOCK` (29; 9 brasas ↔ 1 bloco), `ORE_RULES` + `veinSizeMax`, `amberGuaranteed` (veio perto da chegada); braseiro: `FUEL_TIME_S` 40 s/360 s, carga só gasta processando (`isWorking`, `prepsLeft`); `scripts/make-titan-ambar.py` (atlas 80 × 100).
- **Painel do braseiro (v0.130.0):** `titan-fgrid` (entrada/chama/combustível à esquerda, seta e resultado 2× à direita) em `titanGame.ts` + `titan.css`; `.titan-bagtop.furn` alarga a coluna direita para 232 px.
- **Fragmentos à vista (gerador v10, ADR 0072):** `fragmentAt` em `generator.ts` (rocha escura Y ≥ 72 = 12 %, abaixo 6 %, gelo 6 %, fora de formações/abrigos/cobre; `PURPOSE.fragmentos`); `veinCells()` continua só com os das formações.
- **Item na mão (ADR 0071, v0.128.0; golpe procedural v0.132.0):** `render/heldItem.ts` (carrega o GLB e prepara o material), `render/heldPose.ts` (`swingCurves`, `handPose`, `bobOffset`, `HandAnim`: golpe de 0,3 s repetido ao segurar, balanço ao andar), `TitanRenderer.setHeld/swingHand` (cena e câmera da mão, desenhada por cima do mundo) e `art/titan.ts` (`titanAdagaRochaUrl`); só a Adaga de Rocha (id 22) tem modelo; `scripts/export-titan-adaga.py` gera o GLB de 338 KB do pacote do Drive.
- **Veios subterrâneos (gerador v9, ADR 0070):** `titan/ores.ts` (puro: `OreRule`, `sampleTriangleY`, `veinCells`) e `ORE_RULES`/`genOreChunk`/`oreAt` em `generator.ts` (cobre, rocha e gelo abaixo de `top − 3`; descarte por exposição ao ar; 3 × 3 chunks gerados sob demanda, prioridade fixa = independe da ordem); v1–v8 mantêm os gelos soltos de Y −32..0.
- **Fogo em 3D (ADR 0199, v0.294.0):** tocha/tocha de parede/fogueira = `render/fogoModel.ts` (caixas, medidas em px de 16 por bloco; layout do atlas = o de `make-orvalis-fogo.py`, mexeu em um mexa no outro); a chama anima no shader por `u ≥ FIRE_U0` (nunca remalhe por causa da animação); efeitos em `titan/fireFx.ts` (`FIRE_FX`, `crackleGain`) e `gameAudio.playCrackle`; ferramenta de fogo novo = entrada em `FIRE_FX` e na lista `kinds` de `emitFire`; nada vai ao save nem à rede.
- **Assinatura das ferramentas (ADR 0196, v0.291.0):** ferramenta nova = entrada em `TOOL_FX` e `TOOL_SOUND` (+ estilo em `STYLES` se o gesto for próprio); o jogo só pergunta `fxOf(item)`.
- **Ícones de 16 px (ADR 0195, v0.290.0):** `make-orvalis-ferramentas16.py` (classes `Canvas`, `MAT`, uma função por forma); ferramenta nova = função + entrada em `todos()` + id em `arte16/itens.json`.
- **Recuo da investida (ADR 0194, v0.289.0):** `lungeKnock` em `grunho.ts`, `kn` em `hurt`, `KNOCK_SPEED × kn` em `takeHit`.
- **Investida do Grunho (ADR 0193, v0.288.0):** `stepGrunho` (aviso, impulso `kx/kz`, um acerto por salto) e `grunhoPose`; `lu` na rede.
- **Polimento do combate (ADR 0192, v0.287.0):** grude em `aim.ts` + `titanGame.ts` (bloco de mira de mob), clarão em `fazenda.ts`/`grunhoView.ts`, `dropArrow` em `actions.ts` chamado por `tickArrows`.
- **Escudo regenerável (ADR 0191, v0.286.0):** `SHIELD_MAX/DELAY/REGEN` e `hurt` (devolve o absorvido) em `vitals.ts`; HUD `shieldBar` e flash azul em `titanGame.ts`; troca em `heldPose.ts`.
- **Arco e flechas (ADR 0190, v0.285.0):** `titan/arrow.ts` (`stepArrow`, `bowPower`), `shootBow`/`tickArrows`, itens 188/189, `Player.shotAt` na sala, `setArrows` no renderer, `bowBar` em `titanGame.ts`.
- **Combate rápido (ADR 0189, v0.284.0):** ritmo em `attackCooldownOf`, `comboStep`, `titan/dash.ts`, Grunho 1 s; retorno em `titanGame.ts` (`showHit`, `takeHit` com direção) e `TitanRenderer.shake`; protocolo 14.
- **Combate A+B (ADR 0188, v0.283.0):** carga/crítico em `combat.ts` (`strikeDamage`, `attackProgress`, `isFallingStrike`), invulnerabilidade e recuo em `titan/hit.ts` + `Body.kx/kz`; a sala calcula a carga (`strikeOpts` em `room.ts`) e aceita o crítico declarado (`c`); `hurt` leva `fx`/`fz`; protocolo 13.
- **Combate e carne (ADR 0069, v0.126.0):** `titan/combat.ts` (dano por arma, `attackCreature`, espólio `LOOT`, `tickRespawn`); Farejador com `hp`/`aggro`/`hurt` (`hurtFarejador`, `creatureAim`, `hitSphere` em `creature.ts`); alvo `kind: 'creature'` no gesto (só toque curto, `strike` no `titanGame`, pausa 0,6 s); `session.respawn`/`header.respawn` (600 s de jogo ativo); itens 27 Carne Crua e 28 Carne Assada (receita `carne-assada` no braseiro).
- **Braseiro de Rocha e ferramentas de cobre (ADR 0065, 0068):** blocos 25 (apagado) e 26 (aceso), agora **fornalha com estado** (`session.furnaces`/`header.furnaces`: entrada, combustível e saída; cozimento 10 s; Brasa de Âmbar = 80 s; corre com a tela fechada, só com o jogo ativo; quebrar cospe o conteúdo); estação `brazier` além da Mesa (`stationMet`); Lingote (2 fragmentos, braseiro aceso), Picareta de Cobre (40 % do tempo na rocha), Adaga de Rocha e de Cobre (sem efeito até o combate); itens 21–24; atlas de terreno (então 80 × 80; hoje 32 px por face, ADR 0079) (tiles 12–14).
- **Fornalha do Orvalis e Carvão Vegetal (v0.187.0, ADR 0120):** `T.FURNACE`…`FURNACE_LIT_270` (137–144, giro no id; `isFurnace`/`isFurnaceLit`/`furnaceId`/`furnaceTurn`), itens 83 e 84; o motor é o do braseiro (`titan/furnace.ts`) com `FurnaceRules` por bloco (`rulesOf`): fornalha = estação `furnace` e queima contínua (Wiki), braseiro = estação `brazier` e carga só ao processar. Combustíveis em `FUEL_TIME_S` (carvão vegetal 80 s, tora/tábuas/Mesa 15 s, haste 5 s); receitas `carvao-*` (tora → carvão), `pedra-lisa` e `tijolo` na fornalha; luz 13 acesa em `lightLevelOf`. Detalhes e dívidas: ADR 0120.
- **Abrigos e carapaça (gerador v8, ADR 0066):** 2 vãos entre pilares de rocha com uma Placa de Carapaça (`plate:x,y,z`, item 25) no chão, fora do território do Farejador; Revestimento de Carapaça = item 26 / bloco 27 (tile 15), 1 placa + 1 rocha escura → 2 na Mesa.
- **Durabilidade (ADR 0067):** `Stack.wear` (pontos usados) em ferramentas; máximos 131 (rocha) e 190 (cobre) em `wear.ts`; picareta −1 no bloco / −2 no golpe, adaga −2 no bloco / −1 no golpe, recolhimento instantâneo 0; quebra some e toca estilhaço; barra verde→vermelha só depois do primeiro desgaste; vai no save (`[item, count, wear]`) e na pilha da morte.
- **Lago V2 e visual submerso** (ADR 0057): atlas do líquido de 32 px (`titan-lago-32px.webp`); olhos em `T.LAKE` abaixo de Y = 64 → névoa carvão-violeta, luz ambiente por profundidade, véu; só uniforms/cores (nunca remalhe ao mergulhar); `Body.inLiquid` continua sendo os pés, para a física.
- **Lajes superior e dupla** (ADR 0056): ids 12/16/17 (inferior, superior, dupla); colocação por face e altura (`slabs.ts`, `Hit.hy`), fusão em dupla (devolve 2); física pela faixa da célula (`blockSpan`); nunca trate a laje como metade fixa de baixo.
- **Salto automático e quebra contínua** (ADR 0055): contra degrau de 1 bloco o corpo pula sozinho (`physics.ts`); segurando, a quebra segue no próximo bloco ao trocar de alvo ou ao arrastar depois de quebrar (`gesture.ts`, tempo cheio por bloco, sem quebra em série sem arrasto).
- **Som** (ADR 0054): Web Audio sintetizada (`titan/gameAudio.ts`; regras puras em `titan/sounds.ts`): quebra por material (rocha, areia, gelo), colocar, lanterna, coleta e passos (a cada 2,4 blocos no chão); `unlock()` no primeiro gesto (iOS); botão de mudo no menu (`localStorage` `orvalis-titan-som`).
- **Arte de 32 px** (ADR 0053): atlas de itens 128 × 128 (`titan-itens-32px.webp`; ids 5, 6 e 8 em 32 px, o resto 2× da arte de 16 px) e junco de 128 × 32; interface em escala inteira (`--ic` 64/32 px, `--icm` 32 px), nunca 1,5×.
- **Mesa de Trabalho** (ADR 0052): 4 ids (10, 13–15 = giro 0–3), frente voltada para o jogador ao colocar; sempre `isWorkbench(id)`, nunca `=== T.WORKBENCH`.
- **Junco de Vidro** (ADR 0051): 3 silhuetas (`titan/reeds.ts`, atlas 48 × 16), uma `InstancedMesh` por silhueta; célula lógica inalterada.
- **Interface** (`titanGame.ts`): grade 3 × 3 no grupo Bolsa (ADR 0050, sem exigir a Mesa; receita da Mesa sem a Mesa bloqueia a saída), `takeBench` revalida mesa e alcance a cada toque; prévia 3 × 3 com `previewCells`. Basalto por `--basalt` (`render/art/titan.ts` → `titanBasaltUrl`).
- Testes: `bench.test.ts`. Medição: emulador (740 × 360); **aparelho real pendente**.

## Referência de arte: legibilidade de pixel art em 16 × 16 (registrada em 19/11/2026)
Nota do dono do produto, **referência**, não decisão. Serve de critério ao avaliar ícones, itens e blocos novos (ícones 3D do piloto, lascas, lanterna, ferramentas futuras).
- **Borrão** = filtro bilinear ou escala não inteira. Hoje já está certo: a interface recorta o atlas com `image-rendering: pixelated` e escalas inteiras (`--s` = 3 ou 2, `--s2` = 1, `--s3` = 2, ver `titan.css`) e o 3D usa `NearestFilter`, sem mipmaps. Qualquer tamanho novo de ícone deve ser **múltiplo inteiro** da textura (16 → 32, 48, 64 px); 16 em 50 px faz pixels de 3 e 4 px (cintilação).
- **Resolução:** 16 × 16 é a unidade do mundo (1 bloco = 1 m = 16 px). Para itens detalhados (lascas de cristal, lanterna, ferramentas) **32 × 32 é o ponto doce**: mesma estética, 4× os pixels (1.024 contra 256), bordas chanfradas, brilho e curvas. Se a leitura em 16 × 16 limitar, a saída proposta é a prancha de itens em 32 × 32 exibida em 64 × 64 px, mantendo `pixelated`/`Nearest`. **Não adotado**: mudaria atlas, `ItemId − 1` por célula e cálculos de recorte em `titanGame.ts`/`titan.css`.
- **Técnicas de arte em 16 × 16 ou 32 × 32:** (1) contorno colorido (versão bem escura da cor do material), nunca preto puro, que engole 2 px; (2) sub-pixeling: 1 px de cor intermediária na quina interna de diagonais e curvas; (3) realce de 1 px nas quinas superiores esquerdas (luz de cima/esquerda); (4) aproveitar a diagonal (≈ 22,6 px contra 16): lascas, gravetos e ferramentas desenhados a 45°.
- **Consistência com o projeto:** a luz fixa dos ícones de bloco é 100% topo, 80% esquerda e 60% direita (doc 03 do Drive); a produção dos ícones é offline (sem `toDataURL`, regra do `CLAUDE.md`).

## Referência: aparência submersa do Minecraft (nota do dono do produto, 20/11/2026)
**Referência**, não decisão; a aparência do Titã já está na ADR 0057 (`titan/underwater.ts`, `TitanRenderer.applyUnderwater`). Comparação:
- **Trocar a névoa ao cruzar `eyeY` para dentro d'água, mais curta e colorida, com adaptação visual:** o Titã já faz (olhos em `T.LAKE` abaixo de Y = 64; `near` 1 e `far` de 8 a 14 blocos em 2 s). O Minecraft adapta em ~15 s (de 15–20 para 40–60 blocos). Se a leitura do fundo pedir, é só aumentar `UNDERWATER_ADAPT_SECONDS` e `UNDERWATER_FAR_ADAPTED`.
- **Cor:** o Minecraft tinge pelo bioma (azul). O Lago Escuro é um mar de metano e etano: **carvão-violeta** (`#2B2742`), por decisão de arte (docs 03 e 08), não o azul `#1A4D7C` do exemplo.
- **Overlay 2D:** mesma ideia (véu de tela, vinheta nas bordas, transição curta); o Titã usa um gradiente radial carvão-violeta (`.titan-veil`).
- **Como aplicar:** o exemplo recria `scene.fog` e `scene.background` a cada quadro (`new FogExp2`). No Titã isso fica proibido: altera-se `color`/`near`/`far` da névoa existente (sem recriar objetos nem trocar o shader) e nada remalha ao entrar e sair.
- **Luz:** o Minecraft propaga a luz do céu **por coluna** (−1 por bloco de água sobre cada ponto: o fundo raso fica claro mesmo visto do fundo fundo). O Titã atenua a luz ambiente pela **profundidade da câmera** (`max(0,18, exp(−0,18 d))`), uma simplificação; a atenuação por coluna (luz de céu por voxel) é melhoria futura, anotada no doc 04 do Drive.
- **Superfície por baixo e faces internas:** já feito (a malha do líquido não desenha faces entre voxels líquidos; a face de cima é dupla).


## Orvalis em voxel (ADR 0105, v0.169.0)
**Regra (ADR 0114): os itens do Titã e os do Orvalis em voxel são diferentes e só servem no próprio mundo (ids 1–41 Titã, 42+ Orvalis; blocos do Orvalis a partir do 90; receitas e bancadas separadas); nada é compartilhado.**
O mesmo motor roda um segundo mundo: `?mundo=orvalis3d` (perfil `orvalis3d`) → `startTitan(…, 'orvalis')`. **Fonte de verdade:** `TitanVolume` sobre `OrvalisGenerator` (`titan/orvalis/generator.ts`, `ORVALIS_GENERATOR_VERSION` 1), via o contrato `TerrainGen` (`titan/terrain.ts`).
| Tema | Regra | Arquivo |
|---|---|---|
| Região e mar | 128 × 128 (`REGION_V6`), faixa de 20 blocos de mar nas bordas (costa ondulada); líquido = `T.LAKE`, superfície em Y = 64 | `orvalis/generator.ts` (`rawTop`) |
| Relevo | base 69 ± colinas; montanhas onde o ruído passa de 0,05; baías onde o ruído de mar é baixo; rios = faixas finas cavadas até 61 (não cortam picos) | `rawTop` |
| Superfície | topo ≤ 65 = Areia da Praia; topo ≥ 86 ou encosta ≥ 4 = Pedra; o resto Terra com Grama sobre 3 de Terra e Pedra abaixo; sem cavernas nem minérios ainda | `computeColumn`, `blockAt` |
| Árvores | uma raiz por célula de 5 × 5 (jitter por seed); grama com topo ≥ 66, fora da clareira e a 4 da borda; Sakura 50 % (80 % cerejeira), Campos 20 % (carvalho 55 %, bétula 35 %, cerejeira 10 %) mais manchas de mata; tronco 4–7 de tora, copa por camadas (cerejeira mais larga) com borda irregular; calculadas em `blockAt`, nunca gravadas | `treeIn`, `treeBlock` |
| Chegada | clareira de grama 6 × 6, nivelada, em terreno plano (67–78) a ≥ 26 da borda, sem árvores a 4; olhar para a água mais próxima | `findArrival` |
| Blocos e itens | ids 90–99 (`T.GRASS … T.LEAVES_BIRCH`) ↔ itens 42–51; tempos pela dureza da Wiki (ADR 0117): terra 0,75 s, tora 3 s, folha 0,3 s, pedra 7,5 s (0,6 s com picareta de pedra) | `voxel.ts`, `items.ts`, `breaking.ts` |
| Arte | Materiais V2 → 32 px (`make-orvalis-voxel-arte.py`); folhas provisórias; água `orvalis-agua-32px.webp`; céu azul (`skyAt(frac, 'orvalis')`), sem Saturno | `render/art/titan.ts`, `sky.ts` |
| Save | `header.world = 'orvalis'`, banco IndexedDB `orvalis-voxel` (o do Titã segue `orvalis-titan`); retomada pela mesma versão do gerador | `save.ts`, `session.ts` |
Testes: `titan/orvalis/generator.test.ts` e `mundo.test.ts`. Pendências e próximas fatias: `NEXT_STEPS.md`.

**Cena de texturas (v0.170.0, só no dev):** `?cena=texturas` abre uma vitrine plana (`titan/texturas.ts`: `TexturesGen` + `texturesSession`) com cada bloco em cubo, massa 3 × 3 × 3 e parede 3 × 3, mais uma piscina; bloco novo de terreno entra nas listas `ORVALIS_ROW`/`TITAN_ROW` para aparecer nela. Memória, hora fixa à tarde. Uso e ciclo em `OPERATIONS.md`.

## 16 px e vista isométrica (ADR 0106, v0.172.0)
**Fonte de verdade:** `titan/iso.ts` (câmera e raios) e `render/titanRenderer.ts` (`setViewMode`). O terreno e a água são renderizados a **16 px por face** (a tabela de arte acima que cita 32 px é histórica); na isométrica o atlas é o de 8 px.
| Tema | Regra | Arquivo |
|---|---|---|
| Atlas | `tiles.json`: `tile` 16 / `pad` 2 e `iso.tile` 8 / `iso.pad` 1 (mesma proporção: os mesmos UVs); fonte reduzida por média | `scripts/make-titan-atlas32.py`, `render/art/titan.ts` |
| Câmera | ortográfica, elevação 30° (topo 2:1), `ISO_PX_PER_BLOCK` = 16/√2 (topo 16 × 8 px, aresta ~8 px), 4 vistas de 90° a partir de 45°, presa à grade de pixels | `titan/iso.ts` |
| Buffer | 1 px por px CSS, `image-rendering: pixelated`; sem céu, sol, névoa, mergulho nem mão | `TitanRenderer.setViewMode` |
| Entrada | `Visão` no menu / V; ⟲ ⟳ / Z X; cursor livre; ação no ponto do mouse ou do dedo; alcance `ISO_REACH` = 6 | `titanGame.ts` (`setIso`, `computeAim`) |
| Boneco | caixas provisórias + silhueta azul `GreaterDepth` atrás do terreno | `TitanRenderer.buildAvatar` |

## Pesca do Orvalis (ADR 0133, v0.202.0)
Vara de Pesca (106, 64 usos), boia (113, textura), peixes 107–112. `titan/fishing.ts` (puro): `newBobber`, `tickBobber`, `stepFishing`, `rollFish`, `FISH_TABLE` (60/25/13/2 %), espera 5–30 s, janela 1–2 s, `FISH_MAX_DISTANCE` 33. `actions.ts`: `useRod`/`reelIn`. Estado só em `session.fishing`. Linha (114) = 1 Lã → 4 (ADR 0134); vara = 3 Hastes + 2 Linhas (Mesa de Carpintaria).

## Corais do Orvalis (ADR 0136, v0.205.0)
Blocos 160–189 e itens 123–152 (coral, gorgônia, bloco; vivos e mortos; 5 famílias). Coral e gorgônia = plantas aquáticas (`isWaterPlant`); bloco de coral vivo sem água morre em 3 a 6 s (`titan/coral.ts`). Recifes: `reefInfo`/`reefBlock`, gerador v6, ruído `REEF.threshold` 0,3, profundidade 3–10. Quebrar solta o próprio item.

## Famílias das madeiras do Orvalis (ADR 0139, v0.210.0)

Lajes (190–195) e degraus (196–207) de carvalho, cerejeira e bétula; itens 156–161; funde na tábua da mesma madeira; degrau com 3 modelos numa tira de 9 tiles; mesher em `Uint16Array`. Detalhes e fila (W2 cerca e portão, W3 porta e alçapão): `docs/adr/0139-familia-das-madeiras-lajes-e-degraus-minecraft-wiki.md`.

## Aldeia da Costa (ADR 0142, v0.213.0)

Sala 102 = mapa feito à mão (`CostaGenerator`, versão 100); dados em `titan/orvalis/costaData.ts` (gerado). Detalhes e pendências: `docs/adr/0142-aldeia-da-costa-sala-1-minecraft-wiki.md`.

## Porta e Alçapão de madeira do Orvalis (ADR 0141, v0.212.0)

Portas 280–375 (sistema da Porta de Junco em três famílias) e alçapões 376–423; itens 168–173; `useTrapdoor`/`useDoor` em `actions.ts`. Detalhes: `docs/adr/0141-porta-e-alcapao-de-madeira-minecraft-wiki.md`.

## Cerca e Portão de madeira do Orvalis (ADR 0140, v0.211.0)

Cercas 208–255 e portões 256–279; itens 162–167; colisão a 1,5 m (`bodyBoxes` + `tallBoxes`), mira em 1 m; portão aberto sem colisão; `useGate` em `actions.ts`. Detalhes: `docs/adr/0140-cerca-e-portao-de-madeira-minecraft-wiki.md`.

## Botes do Orvalis (ADR 0137, v0.206.0)
Itens 153–155; `titan/boat.ts` (puro) com `stepBoat` (8 m/s, só água, para na margem), `boatFits`, `boatAim`; ações em `actions.ts`; save em `header.boats` (`TITAN_SAVE_VERSION` 8); a bordo o corpo segue o assento e W/S/A/D pilotam, pular desembarca; modelos GLB em `render/boatView.ts`.

## Orvalis em sala (ADR 0138, v0.207.0, entrega A)
Sala 102 "Orvalis 1" (seed 20261127) além da 101 do Titã; `TITAN_ROOMS[].world`, `titanRoomsOf`; `TitanRoom(id, nome, seed, rand, kind)`; o cliente abre o `welcome` pelo gerador de `header.world`; fauna, pesca e botes seguem só no aparelho até as entregas B e C.

### Entrega B (ADR 0138, v0.208.0)
Protocolo 4: fauna de fazenda na sala. `TitanRoom` simula (`TITAN_FAUNA_SIM_RADIUS` 48), manda `fauna` (40 mais próximos a 64 m, 0,2 s) e trata `strikeFauna`/`feedFauna`; `TitanClient.mirrorFauna` espelha por id. Snapshot com `fauna: 1`.

### Entrega C (ADR 0138, v0.209.0)
Protocolo 5: pesca e botes na sala. `fishing`/`boatRide` por jogador (`playerView`); `bobber` só ao dono; `boats` a todos; o piloto manda `boat` e a sala confere (casco na água, velocidade). Ações `mountBoat`/`dismountBoat`; recolher por `break` com `bt:<id>`.

## Experiência e nível (ADR 0239, v0.343.0)
Regra original do Orvalis (sem equivalente na Wiki), nível 1–30 em `titan/progress.ts` (fonte única: `xpToNext`, `KILL_XP`, `ORE_XP`, `CROP_XP`, `FISH_XP`, `scaledXp`, `awardXp`). XP concedido dentro das ações compartilhadas por jogo solo e sala (`attackFauna`/`attackGrunho`/`attackCreature`, `breakOrCollectBlock`, `collectCrop`, `reelIn`); filhote não rende; minério só com a picareta que o solta. Sessão: `hero` + `heroFx` (avisos de interface, só de execução). Save: `header.hero` opcional, `TITAN_SAVE_VERSION` 10. Interface: barra de XP, "+N XP", aviso e som de nível (`paintHero`/`drainHero` em `titanGame.ts`). Na sala ainda não há XP (entrega 3). Atributos e ficha: entrega 2.

**Bônus de profissão (ADR 0243, v0.347.0):** `PROF_BONUS` em `progress.ts`, lido por `bonusOf`; nunca valor solto.

**Profissões e títulos (ADR 0242, v0.346.0):** tabela `PROFESSIONS` em `progress.ts`, título derivado do contador (nunca guardado); evento `title`; só prestígio.

**Fauna nova (ADR 0255, v0.359.0, entrega 1 — Salmão):** `titan/aquatic.ts` (`FISH`, `isFish`, `stepFish`, `findWaterSpot`; peixe ambiente: nada só em `isLiquidCell`, foge de quem chega, fora d'água cai e some em `dryS` s sem espólio), `AMBIENT.fishCap/fishTotal/fishChance` em `ambient.ts` (cardume de 1 a 5, fora da vila), espólio `Item.SALMAO_CRU`, `KILL_XP.salmao`; arte dos cinco mobs novos por `scripts/make-orvalis-fauna-nova.py`; protocolo 24. Esquilo, gato, hiena e tubarão: ver `NEXT_STEPS`.

**Gato cruza e tubarão no mar (ADR 0259, v0.366.0):** `BREED_FOOD.gato`, `CAT_MAX_PER_OWNER`, `isOpenSea`.
**Flores (ADR 0260, v0.367.0):** `T.FLOWER_*` 503–506, itens 258–261, `isFlower`/`flowerSoil`, modelos `florDenteDeLeao`/`florPapoula`/`florOrquidea`/`florMargarida` em `floraModel` (células 258–261 do atlas = o próprio ícone); `FLOWER_GEN` (manchas por chunk, cor dominante + 25 % de minoria) só na Costa ≥ v124, fora do muro e da chegada.

**Gato (ADR 0258, v0.365.0):** teleporte (`stepCritter`), `catGifts`/`CAT_GIFT` em `actions.ts`/`critters.ts`, dono por nome na sala (`FaunaData.o` string), sempre simulado.

**Gato domesticável (ADR 0257, v0.364.0, protocolo 25):** `critters.ts` (`TAME`, `canTame`, `canPet`, `tryTame`), `faunaFeed.petCat`; dono em `Fauna.owner` (`'eu'` no aparelho, id do jogador na sala), `sit`; save solo `o`/`s`; sala `WireFauna.o`/`s`.

**Carnes assadas (ADR 0256, v0.363.0):** `assar-hiena`/`assar-tubarao` em `recipes.ts` (Fornalha, Orvalis), itens 256/257 em `FOOD`; atlas de itens 4 × 65; fauna não abre portas.

**Tubarão (ADR 0255, v0.362.0, entrega 4):** `SHARK`/`isShark` em `titan/aquatic.ts` (ramo do tubarão em `stepFish`: agressivo, só na água, vida/dano da Rainha), `AMBIENT.shark*`, espólio `Item.CARNE_TUBARAO` (255), `KILL_XP.tubarao` 40/7; atlas de itens 4 × 64 cheio no 256.

**Hiena (ADR 0255, v0.361.0, entrega 3):** `isHyena`/`HYENA` em `titan/spider.ts` (reusa `stepSpider`; sempre agressiva; vida/dano/mordida da aranha comum), `AMBIENT.hyena*` (só onde há `inHall`), espólio `Item.CARNE_HIENA` (254, `foodOf` 3/1,8), `KILL_XP.hiena`.

**Esquilo e gato (ADR 0255, v0.360.0, entrega 2):** `titan/critters.ts` (`CRITTER`, `isCritter`, `stepCritter`, `findCritterSpot`): ambiente terrestre passivo, foge de quem chega, sem espólio; gato limitado a `TerrainGen.village`; `AMBIENT.squirrel*`/`cat*`.

**Veneno (ADR 0254, v0.358.0):** `titan/vitals.ts` (`POISON`, `applyPoison`, `PlayerVitals.poison`); comida venenosa só por `FOOD_POISON_S`/`poisonOf` + `eatFromSlot`; Olho de Aranha em `FOOD`; receita `linha-fio`.

**Teia (ADR 0253, v0.357.0):** `T.COBWEB` 502, `isCobweb`; `COBWEB_SLOW`/`inCobweb` em `physics.ts`; dureza 4 + `blockToolOf` = espada; `breakOrCollectBlock` remove sem item; gerada por `CAVE.web`/`MAZE.web` (Costa ≥ v123); modelo `teia` em `floraModel` (célula 253 do atlas de itens 4 × 64).

**Ambiente (ADR 0252, v0.356.0):** chuva atenuada por `skyLight` do olho (`RAIN_SHELTER_MIN`, `skyOpen`); `tickAmbient` tira voadores da vila (`inVillage`, `villageMargin`); densidades só em `AMBIENT` (nunca valor solto).

**Rainha das Aranhas (ADR 0251, v0.355.0, Costa v122, protocolo 23):** `FaunaKind` `rainha` (parte de `isSpider`), `QUEEN` em `titan/spider.ts` (nunca valor solto), nasce em `TerrainGen.queen` por `tickAmbient` (`AmbientState.queenWait`), `.titan-boss` mostra a vida; arte por `make-orvalis-aranhas.py`.

**Labirinto das Aranhas (ADR 0250, v0.354.0, Costa v121):** `titan/orvalis/labirinto.ts` (puro; `MAZE`, `buildMaze`: nós 4 × 4, growing tree, salão redondo, câmara da Rainha 11 × 11 com uma passagem; nunca valor solto); espiral continua por `buildCave(…, deep)`; `inHall` inclui `maze.spawnable`. Mexeu nele → versão nova da Costa.

**Aranhas (ADR 0249, v0.353.0, Costa v120, protocolo 22):** `titan/spider.ts` (`SPIDER`, `isSpider`, `stepSpider`, `findSpiderSpot`; puro) — fauna ambiente `aranha`/`aranhaCaverna`, hostil com luz ≤ `darkMax`, nasce só onde `TerrainGen.inHall` (salão da Costa v119+) por `tickAmbient`; espólio em `faunaLoot` (Fio 251, Olho de Aranha 252); poças em `CAVE.pool` (só v120); nunca valor solto.

**Grande caverna da Costa (ADR 0248, v0.352.0, Costa v119):** `titan/orvalis/caverna.ts` (`CAVE`, `buildCave`; puro) escava o salão por mapa de altura (piso/teto por ruído, lagos em Y ≤ `water`, pilares) e a escada em espiral numa torre de rocha ligada à antecâmara; `CostaGenerator.blockAt` consulta `cave.blockAt` (−1 = terreno) e `lights` soma as tochas; nunca valor solto; mexeu nela → versão nova da Costa.

**Mina da Costa (ADR 0247, v0.351.0, Costa v118):** `titan/orvalis/mina.ts` (`MINE`, `buildMine`) descreve trilha, portal, túnel e antecâmara; `CostaGenerator` aplica em `blockAt` (escavação, portal, piso, tochas), `computeColumn` (trilha), `treesNear` (sem árvore) e `grutaAllowed` (sem gruta); `lights` junta as tochas da mina às das casas.

**Nível dos mobs (ADR 0246, v0.350.0):** `mobLevelOf`/`mobTier` em `progress.ts` alimentam o rótulo da mira (`titanGame.ts`, `data-tier` em `.titan-label`); só informativo.

**Skin e água na sala (ADR 0244, v0.348.0, protocolo 21):** `hello.skin` (0–`TITAN_MAX_SKIN`) vira `Player.skin` e `sk` nas infos; o renderer desenha remotos por `buildSkinBody`. A água em fluxo é espelhada pela mensagem `flow` (`s`/`d`, `TITAN_FLOW_EVERY` 0,5 s, welcome completo) e aplicada por `TitanClient.applyFlow`; o `flow` segue as edições do tique porque `TitanVolume.set` zera o nível.

**Herói na sala (ADR 0241, v0.345.0, protocolo 20):** o servidor é a fonte do XP e dos atributos de cada jogador (`view.hero`); mensagem `hero` (+ `fx`), ação `spend`, `lv` em `TitanPlayerInfo`, `SavedPlayer.hero`; o aparelho só espelha (`client.ts`, `heroEventsFromWire`).

**Ficha e atributos (ADR 0240, v0.344.0):** tela Ficha (tecla P) no painel da bolsa; 35 pontos (1 por nível + 1 por marco), teto 10; `ATTR_BONUS`: Vigor +1 vida máxima, Força +2 % de dano corpo a corpo e quebra, Destreza +1 % de velocidade e −5 % de recarga da esquiva; primeira fabricação rende XP (`craftFor`/`takeBenchFor`). Na sala a ficha é só leitura.
