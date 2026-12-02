# ADR 0159 — Colheita da horta solta no chão (auditoria #61, v0.241.0)

**Estado:** aceita (02/12/2026). Pedido do dono: "o ciclo das plantações não está dropando o item e a semente; só retira o item e a planta continua no solo; analisa a regra da Wiki". Ciclo da ADR 0116 cumprido: Wiki → estado atual → proposta (A, B, C) → o dono escolheu **C**.

## Wiki (lida em 02/12/2026, versão em inglês)
- "Crops can be harvested at any time by left-clicking on them with or without a tool." (Tutorial:Crop farming)
- Planta madura de trigo rende 1 trigo e 1–4 sementes; colhida antes de madurar, rende só uma semente (Wheat).
- A página **não** diz se o produto vai ao chão ou à mochila, nem a idade após a colheita. Não confirmado.
- Cenoura e batata: a página lida diz **1–4**; a ADR 0129 registrou **2–5**. **Pendente**: conferir a página citada na ADR 0129 antes de mudar o rendimento (o código segue em 2–5).

## Antes
`collectCrop` punha o produto e as sementes direto na mochila e fazia a planta **voltar a broto** (`backTo`); o chão só recebia a semente extra quando a mochila estava cheia.

## Decisão (opção C)
1. **Colheita da madura da horta** (`isGarden`): a planta sai de `session.crops`; o produto e as sementes caem no chão com `restDrop` (ids `colheita:` e `colheita-semente:`, com a célula da planta). Nada vai à mochila na hora; a coleta normal recolhe.
2. **Imatura da horta**: sem mudança (arranca e devolve 1 semente, ADR 0144).
3. **Junco e noz**: a mesma regra (adendo abaixo).
4. **Caules de abóbora e melancia**: sem mudança (já não se colhem; o fruto rende).

## Adendo (02/12/2026, o dono respondeu às perguntas)
- **Junco e noz seguem a mesma regra:** a colheita madura do junco (úmido e ressecado) e da noz também tira a planta e solta o rendimento no chão. Isto **revoga** a regra da ADR 0083 de que "a planta nunca é arrancada" e a da ADR 0084 de que a noz volta a broto. Planta imatura continua não colhível (junco) ou arrancada e devolve a semente (horta, ADR 0144).
- **Cenoura e batata: 1–4** (o dono confirmou a Wiki que li). A ADR 0129 (2–5) fica revogada neste ponto.

## Consequências
- Plantar de novo custa uma semente ou muda: o ciclo deixa de ser automático. É o efeito pedido.
- Testes ajustados: `horta`, `beterraba`, `oitoIdades`, `colherImatura` (agora "a madura é colhida") e `colheitaChao` (novo). Carrega o save normal: a planta some do mapa e os itens viram drops que vão ao save (`header.drops`).
- Sem mudança de versão de gerador, save ou protocolo (o servidor não precisa de pacote novo).
- Revisar as ADRs 0129 e 0144 no ponto da colheita: esta ADR substitui "a planta volta a broto" nelas.
