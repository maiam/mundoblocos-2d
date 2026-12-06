# ADR 0160 — GOAP dos NPCs: o Bento mantém a horta, a Amélia mantém os cercados (auditoria #62)

**Estado:** aceita (06/12/2026). Pedido do dono: "GOAP do Bento: deixar a plantação de trigo, cenoura, batata e beterraba sempre ativa, em quantidades iguais ou próximas; ele e a Amélia passam a ter bolsa como os jogadores; GOAP da Amélia: alimentar frangos, porcos, vacas e ovelhas para que se reproduzam nos cercados; 6 de cada passa a ser um número a alcançar". Ciclo da ADR 0116 cumprido: Wiki → estado atual → proposta → o dono aprovou as 4 recomendações.

## Wiki (relatório lido em 06/12/2026; partes do fazendeiro vieram de resumo, a confirmar)
- Comida de reprodução: vaca e ovelha trigo; porco cenoura, batata ou beterraba; galinha sementes (trigo, abóbora, melancia, beterraba). Amor 30 s, descanso 5 min, filhote adulto em 20 min — **iguais ao código** (`LOVE_S`, `BREED_COOLDOWN_S`, `GROW_S`).
- Aldeões fazendeiros colhem trigo, cenoura, batata e beterraba maduros e repartem comida para os outros se reproduzirem; replantio não confirmado.

## Decisão
1. **Meta "6 de cada" = plantas e animais:** 6 plantas de cada cultura (trigo, cenoura, batata, beterraba) nos talhões (Bento) e 6 animais de cada espécie (galinha, porco, vaca, ovelha) nos cercados (Amélia). Alcançada, para de plantar ou alimentar. Acima de 6, nada é abatido.
2. **Motor GOAP puro** (`titan/goap.ts`, Fase 1, esta entrega): fatos numéricos, ações com pré-condições, efeitos e custo, metas com prioridade, A* determinístico (`plan`, `chooseGoal`, `Mind`). Não toca o mundo. Metas de contagem entram em passos de +1.
3. **Domínios por NPC** (fases seguintes): `goapBento` (sentir: plantas por cultura, maduras, sementes e itens na bolsa, terra livre, itens soltos; ações: andar até, colher, recolher, plantar, guardar no baú) e `goapAmelia` (sentir: animais por espécie, adultos elegíveis, comida na bolsa; ações: pegar comida do baú, andar até o cercado, alimentar). A execução usa as mesmas regras do jogador (`collectCrop`, plantio, `feedFauna`), nunca regra própria.
4. **Bolsa dos NPCs:** a mesma `Inventory` do jogador (9 + 27), **salva no arquivo da sala** (campo opcional novo; versão nova do arquivo). Só o servidor a conhece; o aparelho continua espelhando posição e fase.
5. **Estoque comum:** o **Baú de Carvalho da Casa 2** (ADR 0158): o Bento guarda o excedente; a Amélia pega a comida de lá. O jogador também pode abastecer o baú.
6. **Rebanho inicial:** Costa v106 com **2 de cada espécie** (hoje 3 galinhas, 1 porco, 2 vacas e 2 ovelhas; o porco não se reproduz sozinho). A sala abre os arquivos da v105.
7. **Galinha:** a tabela de comida ganha as sementes de beterraba, abóbora e melancia (Wiki).
8. **Roteiro do dia (ADR 0155):** o GOAP substitui o trabalho da rota fixa; dormir, o encontro do meio-dia e a pausa para o jogador continuam como estão.

## Fases (um PR cada)
1. **GOAP puro** (`titan/goap.ts` e testes) — **esta entrega, v0.242.0**.
2. **Bolsa dos NPCs** e arquivo da sala com a bolsa (`TITAN_SAVE`/arquivo da sala, ida e volta testada).
3. **Bento:** fatos, ações e execução (plantar, colher, recolher, guardar), animações de plantar e colher.
4. **Amélia:** fatos, ações e execução (comida do baú, alimentar), Costa v106 com 2 de cada e sementes da galinha.
5. **Acabamento:** objeto na mão, depuração (`?goap=1`), calibragem e aceite no navegador.

## Adendo — Fase 2 (06/12/2026, v0.243.0): a bolsa dos NPCs
- `Npc.bag` é uma `Inventory` (9 + 27 espaços, a do jogador), criada com o **`kit`** da `NpcDef` (provisório, a calibrar): o Bento nasce com 6 sementes de trigo, 6 cenouras, 6 batatas e 6 sementes de beterraba; a Amélia (kit calibrado na v0.251.0: 12 trigos, 4 cenouras, 4 batatas e 8 sementes de trigo; antes) com 4 trigos, 2 cenouras, 2 batatas e 4 sementes de trigo.
- **Arquivo da sala:** `TitanRoomSnapshot.npcBags` (`id` do NPC → `InventoryData`), campo **opcional** (`npcBagsToData`/`npcBagsFromData` em `titan/npc.ts`); `restore` aplica depois de `resume`. Arquivo antigo, sem o campo, devolve o kit; id desconhecido é ignorado e o conteúdo passa pela validação de `Inventory.fromData`. **Sem versão nova do arquivo** (o campo opcional basta, como manda o CLAUDE.md; corrige o item 4 acima). O servidor grava o arquivo como a sala o entrega, mas **precisa do pacote novo** para gravar o campo.
- **Rede:** nada muda (protocolo 11; a bolsa não vai nas mensagens `npcs`). Nada no jogo muda para o jogador: ninguém usa a bolsa ainda (Fases 3 e 4).
- A partida individual não tem NPCs (só a sala 102): sem save local.

## Adendo — Fase 3 (06/12/2026, v0.245.0): o Bento cuida da horta
- `titan/goapFarm.ts`: fatos por cultura (`p_` plantadas, `m_` maduras, `s_` sementes/itens de plantio na bolsa, `g_` no chão), `f` terra livre, `x` excedente; metas `recolher` (200) > `plantar` (100 + falta × 10, a menos plantada primeiro) > `colher` (50) > `guardar` (30, a partir de `FARM_SURPLUS_TRIP` = 6). Reserva de plantio na bolsa: 6 de cada semente/cenoura/batata. Executa pelas regras do jogador (`plantGardenAt`, `collectCrop`, `collectItem`, `chestPut`); sem meta devolve `null` e a rota de trabalho antiga segue.
- **Injeção:** `NpcCtx.farm` (a sala liga `stepFarm`); `npc.ts` não importa `actions.ts` (evita ciclo). Só simula perto de jogador (48 m), como o resto.
- **Costa v106:** `BENTO_FARM`, nó `Bau` e aresta `Din–Bau`; criação com ≥ 2 de cada espécie (base da Fase 4). Arquivos v102–v105 seguem abrindo (sem lavoura).
- **Limites conhecidos:** sem retirada de sementes do baú se a bolsa esvaziar (cai na rota); talhões são terra seca (crescimento depende da hidratação); jogador com o baú aberto vê a lista antiga até reabrir.

## Adendo — Fase 4 (06/12/2026, v0.246.0): a Amélia cuida dos cercados
- `titan/goapFeed.ts`: fatos por espécie (`n_` nos cercados, `e_` adultos livres ao alcance de algum ponto de arremesso, `l_` em amor, `b_` comida na bolsa, `c_` no baú); ações `alimentar` (gasta 1 comida, +1 em amor) e `pegar` (até 6 do baú); meta por espécie abaixo de 6 (a menos numerosa primeiro), só com 2+ animais e menos de 2 já em amor — o nascimento é da sala. Sem plano (sem comida, nenhum animal ao alcance) devolve `null` e a rota segue.
- **Pontos de arremesso** (`FeedSpec.stands`, alcance 4,5 m): ao norte de cada cercado e no corredor x 19,5 entre os dois, cada um com o nó das trilhas por onde chegar; **nós novos `Cm`/`Cn`/`Co`** (Costa v107). Os animais mais ao fundo esperam chegar perto da cerca.
- **Wiki (ADR 0116):** galinha = sementes de trigo, beterraba, abóbora e melancia (`BREED_FOOD`); vaca/ovelha trigo; porco cenoura/batata/beterraba. A sobra das sementes da lavoura do Bento chega à galinha pelo baú.
- **Limites:** o rebanho de partida do mapa (galinhas 3, porcos 2, vacas 2, ovelhas 2) chega a 6 só se houver comida no baú e o Bento estiver produzindo; sem retirada de sementes para o Bento (fica para a Fase 5); a comida do trigo é disputada por vaca e ovelha.

## Adendo — Fase 5 (06/12/2026, v0.247.0): acabamento
- **Bento pega do baú:** com a cultura abaixo da meta, sem item de plantio na bolsa e com ele no baú, a meta `pegar:<cultura>` (prioridade 90 + falta × 10) leva até 6 para a bolsa (`takeSeeds`) e o plantio segue; sem item no baú não há viagem.
- **Calibragem:** cada ação dura um gesto (enxadada 1,6 s; punhado 2,2 s) e zera `n.t` ao começar, para a pose (`npcPose`) bater com o gesto.
- **Depuração:** `?goap=1` mostra um painel (`titan-goap`); em sala, o campo opcional `WireNpc.g` leva `kind:espécie (fase)`.
- **Pendentes:** objeto na mão (precisa de modelo/arte), aceite no navegador com a sala viva, falas que leiam o estado do GOAP.

## Adendo — objeto na mão (06/12/2026, v0.248.0)
- **Modelo:** peças `mao_<item>` (sprite do ícone de 32 px extrudado, ADR 0097) na mão direita, com `sprite.hand = true`; ícones copiados de `titan-itens-32px.webp` para a fileira de baixo do atlas de cada NPC (Bento: enxada 77 + 78, 79, 80, 81, 100, 101; Amélia: 78, 79, 80, 81, 100–103). Geradores: `make-orvalis-bento.py` e `make-orvalis-amelia.py` (nunca edite o JSON ou o `.webp`).
- **Regra:** `npcPose` põe `held` (`Npc.held` ← `WireNpc.h` na sala; `undefined` = padrão da definição: a enxada do Bento; dormindo, nada). Quem decide é puro: `farmHeld` (plantar = semente, colher = enxada, recolher = produto, guardar = maior sobra, pegar = semente na volta) e `feedHeld` (comida da espécie na bolsa). Item novo na mão = sprite no modelo + entrada no conjunto de mãos do NPC.
- **Conferido no navegador** com uma vitrine temporária (cada objeto aparece sozinho, na mão certa; removida).
- **Pendente:** aceite com a sala viva; o Bento carrega o objeto até depois de largar? (hoje volta à enxada ao fim da ação).

## Adendo — plantio como regra original (06/12/2026, v0.248.1)
- **Wiki:** o dono do produto confirmou que o aldeão fazendeiro **não replanta**. **Orvalis:** o Bento planta e replanta (`plantGardenAt`, ADR 0160 Fase 3) para manter a meta de 6 por cultura. **Decisão do dono:** manter, como regra **original** do projeto, sem espelho na Wiki. Nada muda no código; só o registro.
- **Consequência:** a auditoria #62 deixa de depender de "confirmar o replantio na Wiki"; o que segue em aberto são as metas e quantidades (6 de cada), que são do projeto.

## Adendo — falas que leem o GOAP (06/12/2026, v0.249.0)
- `titan/npcSpeech.ts` (puro): `senseSpeech` lê a ação (`fm.act` no servidor, `Npc.goal` espelhado de `WireNpc.g` no aparelho) e as contagens por espécie via `senseFarm` e `senseFeed` (plantas e animais que o aparelho já espelha); `goapLine` escolhe a fala por NPC (Bento: plantar/colher/recolher/guardar/pegar, depois a cultura mais atrasada ou "6 de cada"; Amélia: alimentar com plural, pegar, depois a espécie que falta ou "6 de cada"); determinística por `hash2(seed, npc, k)`.
- **Regra do toque** (`npcTalkLine`): fala do GOAP nas conversas pares ou no meio de uma ação; as demais seguem o `npcLine` de sempre — as falas escritas continuam existindo.
- **Limites:** os números só são exatos para o que o aparelho espelha perto (plantas e animais da vizinhança); (superado na v0.250.0: saudação e conversa do meio-dia agora leem o GOAP); tom e texto das falas são do projeto, a revisar com o dono.

## Adendo — saudação e conversa do meio-dia leem o GOAP (06/12/2026, v0.250.0)
- **Saudação** (`npcGreetLine`): o "Bom dia/Boa tarde/Boa noite" de sempre (`npcGreeting`) + `goapBrief` (a ação do momento ou, parado, a espécie mais atrasada / "completa").
- **Conversa do meio-dia** (`npcChatLine` sobre `meetChatter`): nas rodadas pares vale a fala escrita (`chatter`); nas ímpares o falante **relata ao outro** as contagens de cada espécie e a meta (`meetReport`, chamando-o pelo primeiro nome); sem o outro no encontro, volta à escrita.
- Só leitura e só no aparelho (mesmos sensores `senseFarm`/`senseFeed`): sem estado novo, rede, save, mapa ou servidor. Os textos são meus e seguem sujeitos à revisão de tom do dono.

## Adendo — migração do arquivo da sala 102 (06/12/2026, v0.250.1)
- **Achado no aceite:** o servidor tinha o arquivo da sala 102 na Costa **v102** (conferido pela mensagem `welcome`, `generatorVersion` 102); `restore` mantém a versão do arquivo, então a sala nunca recebeu as versões 103–107: o Bento só mostrava a enxada (padrão sem `h`), a Amélia nada, e não havia semente, plantio nem ração por GOAP.
- **Decisão (dono do produto):** migrar mantendo as edições. `TitanRoom.restore` sobe todo arquivo da Costa mais velho que `COSTA_GENERATOR_VERSION` para a versão atual (as edições são diferenças sobre o gerador e ficam; móveis, luzes, trilhas e GOAP passam a valer) e `topUpPens` completa cada cercado até 2 animais por espécie quando a fauna gravada tem menos. O próximo salvamento já grava a versão nova. **Efeito colateral aceito:** edição do jogador em cima de bloco que a versão nova também põe prevalece (a edição ganha do gerador).
- Mudança no pacote da sala → o servidor precisa do pacote novo.

## Adendo — calibração dos kits (06/12/2026, v0.251.0)
- **Método:** simulação da sala 102 inteira (`TitanRoom`, jogador na horta, 3 dias de jogo = 1 h) medindo plantas, animais, bolsas e baú a cada 5 min. Os números dos kits seguem sendo originais do Orvalis (não vêm da Wiki).
- **Achados:** (1) **Bento:** os kits de 6 sementes de trigo e 6 de beterraba bastam (plantadas no 1º dia); cenoura/batata de kit ficam de reserva (a horta já nasce com 30 de cada); o trigo da horta seca leva ~2 dias para dar a 1ª colheita. A cenoura e a batata do baú sobram (50+ em 3 dias). (2) **Amélia:** com o kit antigo (4 trigos, 4 sementes) ela esgotava a comida no 1º dia e vacas e galinhas travavam em 3–4 até o trigo do Bento chegar.
- **Decisão:** kit da Amélia = **12 trigos, 4 cenouras, 4 batatas, 8 sementes de trigo** (era 4/2/2/4); o do Bento fica. Com o kit novo as vacas e galinhas passam a crescer logo, mas **16/10 não mudou nada além de 12/8** — o limite deixou de ser comida.
- **Achado em aberto:** por nascimento a Amélia gasta bem mais comida que o mínimo (2 por filhote) e as vacas ainda ficam em 4 e as galinhas em 5 em 3 dias; a causa provável é a dinâmica de amor/descanso/ninhada em `tickBreeding` (regra de fauna, a auditar à parte com a Wiki, ADR 0116). A sobra de cenoura/batata no baú também não tem uso.
- **Só vale para NPC sem bolsa gravada:** `npcBags` do arquivo da sala vence o `kit`; para a sala 102 já gravada, a bolsa da Amélia só muda se o arquivo for limpo.

## Adendo — auditoria da reprodução e o par da Amélia (06/12/2026, v0.252.0)
- **Wiki (Breeding) × `fauna.ts`:** amor 30 s (Wiki: sai do amor 30 s após ser alimentado) = `LOVE_S` 30; descanso dos pais 5 min = `BREED_COOLDOWN_S` 300; filhote adulto em 20 min = `GROW_S` 1200 e alimentar o filhote acelera (a Wiki traz 10% só em resumo não verificado; o Orvalis usa `GROW_FEED` 0,1); parceiro a até 8 blocos = `MATE_RANGE` 8; 1 alimento para cada pai e 1 filhote por par = bate; comidas por espécie batem (porco: cenoura, batata, beterraba; galinha: sementes de trigo, beterraba, abóbora, melancia). **A regra de mundo está de acordo com a Wiki; nada de mundo foi mudado** (ADR 0116 não se aplica). Diferenças já registradas: sem XP e teto `MAX_FAUNA` 200; galinha só por semente (sem ovos).
- **A perda era do planejamento da Amélia, não da regra:** medido em 18 min, 28 alimentações viravam só 6 filhotes; 16 pais perdiam o amor sem parceiro (nenhum outro em amor em 15 dos 16 casos). O outro animal quase nunca estava ao alcance de um ponto de arremesso (4,5 m da cerca) a tempo.
- **Correção (só NPC):** `senseFeed` só conta como pronto quem forma par em 30 s — com um animal já em amor, o que está a até `MATE_RANGE − 1` dele; sem nenhum, o que tem parceiro pronto perto (senão não há alvo e ela passa à outra espécie); `pairOrder` escolhe primeiro o par próximo; meta com um já em amor ganha `PAIR_BONUS` (500). Efeito medido: nascimentos 6 → 10 e amores perdidos 16 → 6 no mesmo tempo; a comida do kit rende o dobro.
- Nota: o contador de "comida" de simulações antigas contava o trigo duas vezes (vaca e ovelha), por isso parecia haver 40 alimentações (eram 28).

## Consequências
Fase 1 não muda mapa, save, protocolo nem servidor. **Decidido (06/12/2026, dono do produto):** na Wiki o aldeão fazendeiro **não replanta**; o Orvalis **inclui o plantio como regra original** (ADR 0116: desvio registrado) — o Bento mantém 6 plantas de cada cultura plantando e replantando. **Pendentes:** decidir o que fazer com o excedente além do baú (venda, compostagem); o comércio segue fora de escopo.
