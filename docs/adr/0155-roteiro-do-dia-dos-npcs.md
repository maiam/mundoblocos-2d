# ADR 0155 — Roteiro do dia dos NPCs (auditoria #57, v0.236.0)

**Estado:** aceita (28/11/2026). Pedido do dono: "um roteiro mais fluido para os NPCs". Escolhas aprovadas: **dia e noite completos, com casa e cama**; **encontro ao meio-dia no cruzamento das trilhas**, com conversa visível; **quem chega perto é olhado e o trabalho pausa**; **andar pelas trilhas da aldeia**. Horários, falas e pontos são minha escolha, a confirmar.

## Decisão
1. **Relógio** (`NPC_SCHEDULE` em `titan/npc.ts`, ticks do dia de 24000; `npcBlock(frac)`): dorme até 500; trabalha até 8000; **encontro** 8000–10000; trabalha até 12000; dorme depois. Sem casa (Costa ≤ v102) o bloco de sono vira trabalho.
2. **Trilhas:** `NpcGraph` (nós, arestas, portas) por `TerrainGen.npcs`; `graphPath` (BFS) leva o NPC de onde está ao alvo do modo (trabalho = `workVia`, encontro = `meet.via`, casa = `home.via`); a rota de trabalho segue circular. Preso de verdade (sem andar por `STUCK_S` = 6 s) pula o ponto; **só conta como preso se a velocidade é ~0**, não por tempo.
3. **Casa e cama:** a Costa **v103** põe duas camas na Casa 2 (`furnishingBlockAt`: palha do Bento, branca da Amélia). À noite o NPC entra pela porta, vai à `approach` da cama e se deita (`phase 'sleep'`, `pose.lie`: o `GrunhoView` gira o modelo a 90° e o abaixa 0,22 m); de dia acorda e sai. Dormindo, não anda nem cai.
4. **Portas:** o NPC abre a porta do caminho a menos de 1,9 m e a fecha ao passar de 2,6 m (`NpcCtx.door`, idempotente: reabre se outro a fechou); **a porta é de todos**: não fecha com outro NPC acordado a 2,2 m do vão (`NpcCtx.npcs`).
5. **Encontro:** os dois vão ao cruzamento (Bento 6,5/16,5 e Amélia 8,5/16,5, frente a frente), gesticulam (`npcPose` `meet`) e trocam falas (`NpcDef.chatter`, `meetChatter`: um fala a cada 7 s, alternando); o jogador a até 12 m as lê como aviso. `npcGreeting(frac)` (Bom dia/Boa tarde/Boa noite) na chegada a 4 m, 1 vez a cada 90 s por NPC.
6. **Olham e pausam:** com alguém a até `TALK_NEAR` 3,5 m (trabalhando ou no encontro) o NPC vira para a pessoa (`phase 'talk'`, histerese até `TALK_FAR` 5 m) e o relógio do trabalho não corre; depois retoma do ponto.
7. **Rede:** **protocolo 10** (`WireNpc.ph` ganha `meet` e `sleep`); a sala manda a hora ao `stepNpc`, simula as portas (`useDoor` na `TitanRoom`, borda de edição normal) e o aparelho só espelha. **Costa v103** (camas); **a sala ainda abre o arquivo da v102** (sem camas, só trabalham) e recusa o da v101. A partida individual não muda.
8. **Partida nova** abre de madrugada (`START_FRAC`): os NPCs já estão deitados; a retomada usa a hora salva.

## Consequências
Mudou o mapa → `COSTA_GENERATOR_VERSION` 103 e protocolo 10: **jogo e servidor sobem juntos**. Pendentes: portas da Casa 2 ao se deitar fechada por dentro (hoje ela fica fechada), chuva (NPC se abrigar), comércio, sons de passos/porta, falas que leiam o estado do mundo, deitar com a pose da cama (altura 0,56 m).
