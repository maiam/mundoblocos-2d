# ADR 0157 — Mobília das casas da Aldeia da Costa (auditoria #59, v0.238.0)

**Estado:** aceita (28/11/2026). Pedido do dono: "camas nas casas; degraus viram decoração como cadeiras; um ponto de cerca com placa ou laje em cima vira mesa; em alguma casa pode ter Mesa de Carpintaria e/ou Fornalha". É desenho do mapa (não regra de mundo); a disposição é minha escolha, a confirmar.

## Decisão
1. **Costa v104** (`COSTA_GENERATOR_VERSION`; `furnishingExtraAt` em `titan/orvalis/casas.ts`, tabela `FURNISH` por casa; o gerador junta com as camas dos NPCs da v103). v102 e v103 seguem como eram (a sala abre os três arquivos; o da v101 é recusado).
2. **Mesa** = um ponto de cerca de carvalho (`fenceId(0, 0)`, Y 71) com a **laje de carvalho inferior** em cima (Y 72); **cadeira** = degrau de carvalho (`woodStairId(0, giro)`, degrau baixo voltado para a mesa). A cerca dá colisão de 1,5 m e a laje a deixa à altura de mesa.
3. **Casa 1** (grande): Fornalha apagada no canto NO, duas camas junto da parede sul (palha e branca), mesa com 3 cadeiras. **Casa 2** (a dos NPCs): mesa com 2 cadeiras entre as camas do Bento e da Amélia, fora do vão da porta e do caminho dos NPCs. **Casa 3**: cama, mesa com 3 cadeiras e Mesa de Carpintaria. **Celeiro** vazio.
4. Nada novo no motor: blocos e perguntas já existentes (`isBed`, `isFence`, `isStair`, `isCraftingTable`, `isFurnace`); as mesas entram no registro de modelos pela malha (`registerModelCell`). Protocolo **não muda** (11 já é o de antes: segue 10); servidor precisa do pacote novo.

## Consequências
Mudou o mapa → versão 104; jogo e servidor sobem juntos. **Pendentes:** a cama da Casa 1 e da Casa 3 não têm dono (nenhum NPC dorme nelas), tocha/luz dentro das casas, baú, tapete, cortina e quadros, mesa com itens, dizer ao Grunho que as casas são abrigo.
