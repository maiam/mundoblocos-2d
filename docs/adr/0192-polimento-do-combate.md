# ADR 0192 — Polimento do combate: grude de mira, clarão de dano e flecha recolhível (v0.287.0)

**Estado:** aceita (08/12/2026), aprovada pelo dono (proposta dos itens 1, 3 e 4; a investida do Grunho, item 2, vai à v0.288.0). *Nota ADR 0116:* a Wiki não tem grude de mira; tem clarão vermelho no mob ferido (~0,5 s) e flecha recolhível — adaptações abaixo.

## Decisão
- **Grude de mira (`titan/aim.ts`, `STICKY_CONE_DEG` 3, `stickyDir` puro):** só 1ª pessoa e só em golpe em mob. Se o raio exato não acerta animal, Farejador nem Grunho, a mira de mob segue o centro da caixa do alvo vivo dentro de 3° do eixo e até `ATTACK_REACH`. Colocar/quebrar bloco e NPCs usam sempre o raio exato; a sala continua conferindo o alcance (sem mudança de protocolo).
- **Clarão de dano:** `FaunaPose.flash`/`GrunhoPose.flash` (0..1, o mesmo `flinch` de 0,3 s); `FazendaView` e `GrunhoView` trocam o material por uma cópia avermelhada (`color` 1, 0,35, 0,35) enquanto > 0. Só visual. Farejador (GLB) e dourado no crítico ficam de fora.
- **Flecha recolhível:** a que **crava em bloco** vira item solto Flecha (`dropArrow`, como drop de bloco: atraso de coleta e sumiço pelo relógio, ADR 0131) na última célula livre dela; a que acerta mob ou some pelo tempo (6 s) não deixa nada, para não haver munição infinita.

## Dependência
Nenhuma no servidor (protocolo segue 15; `build:net` mudou só pelo código de `combat.ts`/`actions.ts`, a sincronização acompanha a v0.288.0).
