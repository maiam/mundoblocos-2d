# ADR 0211 — As tarefas dos NPCs seguem as trilhas (v0.307.0, Costa v111, sem mudança de protocolo)

**Estado:** aceita (09/12/2026); pedido do dono: "Siga com a proposta completa" (caminhos dos NPCs até o alvo).

## Contexto
Aviso, quebra e bancada (ADR 0210) iam em linha reta ao alvo; a bancada da Casa 3 ficava atrás da parede (a receita aceitava 3 m através dela) e o NPC "atravessava" obstáculos até desistir por tempo.

## Decisão
1. `stepErrand` (`titan/npc.ts`) planeja uma vez por tarefa (`Errand.planned`, só de execução): se a reta até o alvo está livre (`straightClear`: sem sólido na altura do corpo; parede e porta fechada contam), segue direto; senão usa `graphPath` do último nó (`n.at`) ao nó mais perto do alvo, anda os nós em `n.path` (a lógica de portas de `stepNpc` abre e fecha, pois lê `n.path`/`n.at`) e **só no fim faz a reta final**. Chegar (`reach`) só vale com o caminho vazio.
2. Sem grafo ou sem ligação, vale o comportamento de antes (reta + desistência por `giveUpS`). Alvos continuam presos à vila (`clampToVillage`).
3. **Costa v111** (`COSTA_NPC_GRAPH_111`): a Casa 3 entra nas trilhas — `T3s` (rua, z 16,5), `T3out` (fora da porta oeste, x 12, z 8), `T3in`/`T3a` (dentro) e `T3t` ao lado da Mesa de Carpintaria (17, 10); porta {12, 71, 8}. Arestas conferidas no mapa. Os 4 NPCs usam o grafo novo; arquivos 102–110 migram para a 111 mantendo as edições (sem mudança de terreno).
4. Sem protocolo novo (segue 17); servidor com pacote novo (versão da Costa).

## Consequências
O Gaspar/Tomé entram pela porta para fabricar. Dívida: o aviso (`warn`) preso atrás de parede ainda usa o mesmo planejamento (só trilhas se houver nó perto); obras fora das trilhas dependem da reta.
