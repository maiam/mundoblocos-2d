# ADR 0227 — Ouro no Orvalis (v0.323.0, solo v9, Costa v115)

**Estado:** aceita (10/12/2026). O dono mandou seguir a fase 2 **sem lápis-lazúli nem redstone** (ainda decide se entram no jogo). Fase 2 = só ouro. Servidor precisa do pacote novo.

## Wiki (Java, Gold Ore)
Lote 1: 4 tentativas por chunk, Y −64 a 32 (pico −16), veio 0–13; lote 2: 1/2 por chunk em Y −64 a −48; lote de badlands (50 tentativas, Y 32–256) só nesse bioma; 50 % dos blocos expostos ao ar são descartados. Exige **picareta de ferro**; dureza 3; solta 1 ouro bruto (Fortune aumenta); fundição de 1 bruto em 1 lingote (tempo na página Smelting: usamos os 10 s da fornalha).

## Decisão
- Bloco **491** (`T.GOLD_ORE`), itens **211** (Ouro Bruto) e **212** (Lingote de Ouro); `ORE_DROPS` com `level: 2` (`TIER_LEVEL.iron`), nunca `block === …` solto; fundição `lingote-ouro` na Fornalha.
- Veio em `ORVALIS_GOLD_RULES` (4 tentativas, Y −64 a 32, pico −16), **depois dos metais** (sorteio por índice; o resto não muda); `hasGoldOre`: solo ≥ 9, Costa ≥ 115. **Ficam de fora:** o lote 2 (1/2 por chunk, no fundo) e o de badlands (não há o bioma); Fortune não existe.
- Arte: tile `minerio-ouro` (`make-orvalis-blocos16.py`), ícones por `make-orvalis-itens16.py` e rampa `ouro` em `make-orvalis-ferramentas16.py`; **atlas de itens 4 × 53 cheio (212): item novo (213) amplia**.

## Pendente
Ferramentas, blocos e armadura de ouro; piglins não existem. Lápis-lazúli e redstone: **aguardam decisão do dono**. Diamante e esmeralda (fase 3).
