# ADR 0170 — Auditoria da Wiki: combate, morte e animais (v0.264.0)

**Estado:** aceita (07/12/2026), escolha e aprovação delegadas pelo dono. Fonte: Minecraft Wiki ("Damage", "Melee attack", "Sword", "Zombie", "Death", "Bed").

## #25 Combate (alterada)
| | Wiki (Java) | Antes | Agora |
|---|---|---|---|
| Pausa entre golpes | 20 ÷ velocidade: punho 0,25 s, espada 0,6 s, picareta 0,8 s, pá 1 s, enxada 1 s (madeira) / 0,5 s (pedra), machado 1,25 s | 0,6 s para tudo | `attackCooldownOf(item)`; jogo e sala (`room.ts`) |
| Dano | espada 4/5, **machado 7/9**, picareta 2/3, pá 2,5/3,5, enxada 1, punho 1 | machado 2/3, picareta 1/2, pá 1/2 | tabela da Wiki em `WEAPON_DAMAGE` |
| Alcance | 3 blocos | 3 (`ATTACK_REACH`) | — |
| Vida dos animais | porco e vaca 10, ovelha 8, galinha 4 | igual | — |
| Zumbi / Grunho | vida 20, 3 de dano no normal | Grunho: 20 e 3 a cada 1,5 s | mantido (a coleira e a pausa são do Orvalis) |
**Fica de fora:** escala de dano por carga do golpe (0,2 + 0,8 p²; cada golpe vale como carga cheia, pela pausa por ferramenta), golpe crítico em queda (+50 %), empurrão e imunidade de 0,5 s, armadura. As espadas e a Clava do Orvalis ficam como estão (4/5/5).

## #24 Morte, cama e sono (conferido, mantido)
- Morte solta o inventário inteiro e zera efeitos: igual (`dieAndRespawn`). A Wiki faz esses itens sumirem em **5 min**; o Orvalis mantém a pilha da morte (`d:`) **sem prazo** (ADR 0131, decisão do dono: adaptação registrada).
- Cama define o retorno mesmo de dia (Wiki 1.15+): igual. Monstro a 8 blocos (5 na vertical) impede dormir: igual (`grunhoNearBed`). Dano acorda: não conferido.
- Janela de sono: a página lida traz 12 523–23 477 (resumo), o código 12 542–23 460 (tempo limpo) e 12 010–23 992 (chuva): **divergência de 20 ticks não resolvida**, mantida.

## #26 Onde nascem os animais (Titã)
Os Farejadores de Duna não têm equivalente na Wiki; a fauna de fazenda já foi auditada (ADR 0124). Sem alteração.

## Consequências
Sem mudança de save, rede ou protocolo (a sala usa a mesma pausa por ferramenta). Teste `auditoriaWiki.test.ts`.
