# ADR 0224 — Colisão contra caixas finas: o corpo encosta na face real (v0.320.0, correção de bug, sem mudança de save nem de protocolo)

**Estado:** aceita (09/12/2026). Pedido do dono: portas "bloqueando e dando bugs ao passar". Não muda regra de mundo (constantes de física e formas das caixas iguais; ADR 0116 não se aplica).

## Causa
`moveAxis` (`titan/physics.ts`), ao barrar um eixo horizontal, encostava o corpo na **grade das células** (`floor(...) − 0,3`). Com caixas finas (folha de porta de 3/16 m, painel de portão, poste de cerca, alçapão) a face não está na grade: de dentro da célula o jogador era jogado até ~0,7 m para trás (e o auto-pulo disparava, quicando); de fora parava a ~0,8 m da folha.

## Decisão
O encosto vem de uma **bisseção** (14 passos) entre a posição livre e a barrada, usando o mesmo `collides`; vale para qualquer caixa. Se o corpo já está preso (folha que abriu em cima dele), o movimento horizontal passa livre até sair, sem teleporte. Teste: `titan/portaFisica.test.ts`.

## Pendente
Arte das portas e alçapões (ainda própria, fora da tábua v2): aguarda decisão do dono. Aceite no aparelho.
