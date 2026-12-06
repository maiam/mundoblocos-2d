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

## Consequências
Fase 1 não muda mapa, save, protocolo nem servidor. **Pendentes:** confirmar na Wiki se o fazendeiro replanta; decidir o que fazer com o excedente além do baú (venda, compostagem); o comércio segue fora de escopo.
