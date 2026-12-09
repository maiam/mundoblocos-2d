# ADR 0204 — Casa e cama para o Tomé e o Gaspar (v0.299.0, Costa v109)

**Estado:** aceita (09/12/2026); pedido do dono: "dá casa e cama pro Tomé e o Gaspar". Fecha a pendência da ADR 0203 (andavam na rua à noite).

## Decisão
1. **Casa 1** (as duas camas já mobiliadas desde a v104, `FURNISH`): o **Gaspar** dorme na de palha (x −11) e o **Tomé** na branca (x −9), cabeceira para +Z (pé em z 28); deitados, os pés ficam um quarto de bloco além do centro do pé (`bed.z` 28,25; o mesmo cálculo do Bento e da Amélia). Levantam no corredor entre as camas (x −10). A Casa 3 (uma cama) segue de reserva; o mapa **não muda** (nenhum bloco novo).
2. **Trilhas** (`COSTA_NPC_GRAPH_109`, um superconjunto da 107, usado pelos quatro NPCs): `V1` (desce da rua `H` pelo x −5,5 até z 20,5), `D1out` (−7,5; 20,5), a porta de carvalho norte da Casa 1 (célula −8, 71, 22; `doors`), `D1in` (−7,5; 23,5) e `N1`/`N2` pelo corredor entre as camas (x −10, z 23–27). **`D1out` fica a 2 blocos da parede** (z 20,5): a 1 bloco o corpo de 0,6 m raspava na parede ao virar para a trilha e o motor o empurrava 0,8 m para o lado.
3. **Roteiro do dia** (ADR 0155): `workVia: 'R'`, `home` com `via: 'N2'`; sem `meet` (ao meio-dia seguem trabalhando) e sem GOAP nem bolsa útil. **Costa v109** (`COSTA_GENERATOR_VERSION`): a sala abre arquivos até a v108 e os migra para a v109 (edições mantidas); protocolo 15 intacto. A v108 mantém só rota.

4. **Correção de um defeito latente:** `stepNpc` guardava só um `doorOpen` por NPC; com duas portas nas trilhas, a de uma casa desmarcava o aviso da outra e a porta aberta ficava aberta a noite toda. Agora `Npc.doorKey` guarda qual porta ele abriu, e só essa ele fecha.

## Consequências / pendências
- A porta da Casa 1 abre e fecha como a da Casa 2 (`NpcCtx.door`; a janela de passagem com a folha aberta é 0,81 m para um corpo de 0,6 m).
- Pendentes: conversa de encontro dos quatro (`meetChatter` só pareia dois), cama do Tomé junto dos pais (a Casa 2 só tem duas camas), os "dois toques no portão" do Gaspar.
- **Servidor:** pacote novo (`build:net` + `sync-net`).
