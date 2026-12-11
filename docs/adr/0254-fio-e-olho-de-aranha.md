# ADR 0254 — Usos do Fio e do Olho de Aranha, e o veneno (v0.358.0)

**Estado:** aceita (11/12/2026). Proposta pelo ciclo da ADR 0116 (Wiki → Orvalis atual → proposta) e aprovada pelo dono (A + B).

## Decisão
- **Fio → Linha (A):** receita pessoal `linha-fio` (1 Fio → 1 Linha, só do Orvalis). O Arco e a Vara continuam com Linha; a Linha da lã segue. A razão 1:1 é adaptação (a Wiki trata fio e linha como a mesma coisa).
- **Olho de Aranha é comida venenosa (B):** `FOOD` fome 2 e saturação 3,2 (Wiki); veneno de `FOOD_POISON_S` (5 s; `poisonOf`), aplicado em `eatFromSlot` por `applyPoison`. Fome cheia não come (regra comum).
- **Veneno** (`titan/vitals.ts`, `POISON`): 1 ponto a cada 1,25 s (Veneno I da Wiki; 5 s = 4 pontos), soma à duração sem encurtar, **ignora o escudo**, nunca mata (para em `STARVATION_FLOOR`); estado só de execução (`PlayerVitals.poison`, fora do save); corações ficam esverdeados (`.titan-hp.poisoned`) e o aviso é "Você foi envenenado". A redução de fome do veneno da Wiki **não** foi adotada.
- Fora: olho fermentado, poções, besta, tear, guia, tripwire, vela (não existem no Orvalis).

## Rede
Na sala o aparelho segue simulando a vida (`updatePlayerVitals`); a resposta `applied.fed` ganha `poison` opcional (o aparelho o aplica à vitalidade). **Protocolo segue 23**; o servidor precisa do pacote novo.

## Pendências
Olhos emissivos das aranhas e investida da Rainha (propostas à parte); efeito de veneno sobre outras fontes (cobra, aranha-da-caverna) ainda não existe. Testes: `veneno.test.ts`.
