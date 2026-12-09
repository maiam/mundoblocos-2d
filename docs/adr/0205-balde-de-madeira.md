# ADR 0205 — Balde de Madeira do Orvalis (v0.300.0)

**Estado:** aceita (09/12/2026); pedido do dono: "o balde, por enquanto de madeira, com durabilidade". Ciclo da ADR 0116 cumprido (Wiki, estado atual, proposta aprovada com 32 usos).

## Decisão
1. **Wiki ("Bucket"):** balde de ferro (3 lingotes em V), recolhe fonte de água/lava e leite; sem durabilidade. O Orvalis não tem ferro e o Balde de Cobre é do Titã (ADR 0114: itens por mundo, nunca compartilhar). **Adaptação (aprovada):** balde de **madeira**, original do Orvalis, com durabilidade.
2. **Itens 190 (vazio) e 191 (com água)**, `Item.BALDE_MADEIRA`/`BALDE_MADEIRA_CHEIO`, pilha de 1; receita `balde-madeira` (3 Tábuas de Carvalho, Mesa de Carpintaria, `world: 'orvalis'`).
3. **Mecânica = a do Balde de Cobre (ADR 0091)**, na mesma `useBucket`: recolhe só a superfície do lago, despeja só em ar abaixo da superfície, sem fluxo. Perguntas por `isBucket`/`isBucketEmpty`/`bucketFilled`/`bucketEmptied` (`items.ts`), nunca ids soltos.
4. **Durabilidade 32 usos** (`MAX_DURABILITY`), **−1 por encher** (despejar não gasta); no 32º o balde quebra (`broken`, "Balde de Madeira quebrou") e a água vai junto. `Inventory.replace` agora **preserva o desgaste** quando o novo item também se desgasta (o Balde de Cobre não tem, nada muda para ele).
5. **Arte:** ícones novos de 16 px por `make-orvalis-itens16.py` (`balde_madeira`, `balde_madeira_agua`; aduelas, dois aros, alça; cheio mostra a água na boca) e `arte16/itens.json`; atlas de itens **4 × 48 (192 células): item novo é o 192** (amplia).

## Consequências / pendências
- Sem mudança de rede (a sala usa as mesmas `actions.ts`); **servidor:** pacote novo (`build:net` + `sync-net`) para a sala 102 aceitar o item.
- Leite da vaca (#38) segue adiado; balde de ferro/cobre no Orvalis só com ADR novo.
