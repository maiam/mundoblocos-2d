# ADR 0197 — Menu do canto superior direito acessível com a tela de pausa aberta (v0.292.0)

**Estado:** aceita (09/12/2026); correção de defeito relatado pelo dono do produto (no computador, depois do Esc, os botões Visão, Som, Sala e Nova partida ficavam inalcançáveis).

## Causa
No computador o Esc solta o mouse (`pointerlockchange`) e o jogo abre a tela de pausa (`.titan-start`, `z-index: 10`, cobre a tela inteira e captura o ponteiro). O `.titan-menu` não tinha `z-index`, então ficava **por baixo** dela e nenhum clique chegava aos botões.

## Decisão
- Regra de CSS em `titan.css`: `.titan-ui:has(.titan-start:not([hidden])) .titan-menu { z-index: 11 }` — o menu sobe acima da pausa só enquanto ela está visível. Sem a pausa o menu continua sem `z-index` próprio (não cobre a bolsa nem o painel, que têm `z-index: 5`).
- Nenhuma mudança de lógica: com a pausa aberta, os botões agem sem recapturar o mouse (`playing` é falso; "Continuar" segue sendo o gesto que trava o ponteiro de novo).
- Teste em `titan/menuPausa.test.ts` (regra presente) e conferência no navegador com `elementFromPoint` nos botões visíveis.

## Pendência
O botão ≡ (bolsa) na parte de baixo também fica sob a pausa; não foi pedido e o jogador abre a bolsa com a tecla E, então não foi mexido. Se quiser, o mesmo padrão resolve.
