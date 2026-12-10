# ADR 0249 — Aranhas, espólio e poças da caverna (v0.353.0, Costa v120, protocolo 22)

**Estado:** aceita (10/12/2026). Entrega 3 de 4 da **grande caverna da sala 102** (roteiro na ADR 0247), aprovada pelo ciclo da ADR 0116 (proposta com a Minecraft Wiki; o dono respondeu: sem veneno; Fio e Olho de Aranha agora).

## Wiki → Orvalis
- **Minérios por altura:** já existem (ADRs 0226–0228, faixas de Y da Wiki); nada a mudar. As paredes do salão mostram os veios.
- **Aquífero (adaptado):** a Wiki divide o mundo em células de 16 × 12 × 16 com água/lava separadas por pedra. Aqui, **poças em platôs** (Costa v120): onde o piso do salão fica ≥ 3 acima do nível dos lagos e um ruído passa do limiar (`CAVE.pool`), o piso afunda 2 blocos e a água sobe até 1 abaixo do piso de antes; o nível vazado escorre pelo fluxo da ADR 0218. Só acima de Y −10 e sem lava, como combinado.
- **Morcegos:** a regra do Orvalis (ADR 0206) já faz nascer no escuro sob teto; passam a aparecer no salão sem mudança.
- **Aranha** (Wiki): 16 de vida, dano 2, caixa 1,4 × 0,9 m; **Aranha-da-caverna**: 12, dano 2, 0,7 × 0,5 m; hostis no escuro, neutras no claro (só revidam); sem veneno e sem escalada de paredes (decisão do dono); 5 de XP; **espólio:** Fio 0–2 (média 1) e Olho de Aranha 1/3 de chance, só no abate pelo jogador.

## Decisão
- `titan/spider.ts` (puro; `SPIDER`, `isSpider`, `stepSpider`, `findSpiderSpot`): **hostil quando a maior luz (céu ou bloco) da célula dela é ≤ `darkMax` 7** e o jogador está a ≤ 16 m; ferida, revida por 20 s; perseguição a 3,9 m/s (< a caminhada do jogador, 4,3; adaptação — a Wiki só dá o atributo 0,3), pula degrau, mordida de 2 a cada 1 s (`biteOf`, `hurt` `aranha`, armadura vale como nas outras).
- **Nascem só no salão:** `TerrainGen.inHall` (novo, opcional; só o `CostaGenerator` v119+ o tem) + `tickAmbient` (`AMBIENT.spider*`, 35 % da caverna) com luz ≤ 3; fauna ambiente: fora do save e do gerador, a sala simula e o aparelho espelha.
- **Itens 251 (Fio) e 252 (Olho de Aranha)** (ícones de 16 px por `make-orvalis-itens16.py`; **atlas de itens 4 × 63 cheio: o próximo item amplia**); sem receita nem uso ainda (a Wiki: fio → teia/arco, olho → poções).
- **Modelos** por `scripts/make-orvalis-aranhas.py` (8 patas, atlas de 64 × 64 por espécie; `make-orvalis-fazenda.py` gera os WebP e `fazenda-modelos.json`; nunca edite à mão); `FazendaView` anima `pata1`–`pata8` com `FaunaPose.legs`.
- `COSTA_GENERATOR_VERSION` 120 (poças; `isCostaVersion` aceita 101–120), **`TITAN_PROTOCOL_VERSION` 22** (`WireFauna.k` e `hurt.kind`): jogo e servidor juntos.

## Consequências / pendências
O salão tem luz do céu 0 e só tochas na escada: as aranhas ficam quase invisíveis no escuro total (olhos emissivos e uso do Fio/Olho ficam para depois). Testes: `aranhas.test.ts` (espécies, espólio estatístico, hostil × neutra, perda de alvo, nascimento só com salão, `inHall`, poças); verificação no navegador na sala 102: descida pela espiral, aranhas nascem e perseguem, "A aranha te mordeu.". Próxima: labirinto e Rainha das Aranhas (ADR 0116).
