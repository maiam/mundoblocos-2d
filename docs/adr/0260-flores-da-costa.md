# ADR 0260 — Flores na Costa (sala 102, v0.367.0)

**Estado:** aceita (11/12/2026), proposta aprovada pelo dono ("Aprovo sua recomendação": margarida como flor branca, só a Costa, densidade inicial, sem corante). Sem mudança de protocolo (25); servidor com pacote novo (Costa v124 e blocos novos).

## Wiki (Minecraft Wiki, "Flower"/"Dandelion"/"Poppy"/"Blue Orchid")
Flores pequenas de 1 bloco em grama e terra; quebra instantânea sem ferramenta; caem se o apoio some ou a água passa; dente-de-leão amarela, papoula vermelha, orquídea-azul azul, margarida (Oxeye Daisy) branca. A Wiki **não dá densidade** de geração: os números abaixo são do Orvalis. Corantes e farinha de osso não existem no Orvalis e ficam de fora.

## O que entrou
- **Blocos 503–506** (`T.FLOWER_DANDELION/POPPY/ORCHID/DAISY`, `T_MAX` 506) e **itens 258–261** (Dente-de-leão, Papoula, Orquídea-azul, Margarida; `ORVALIS_ITEM_BLOCKS`; **atlas de itens 4 × 66, 264 células: item novo é o 262**). Pergunte `isFlower`/`flowerSoil`/`FLOWER_KINDS`, nunca ids soltos; `isSmallPlant` inclui as flores (não sólidas, alvo da mira, coletáveis, lavadas pela água, apoio quebrado solta o item), então o comportamento é o das mudas e dos cogumelos.
- **Colocar:** só em grama ou terra (`flowerSoil`, mensagem "A flor precisa de grama ou terra"); não é comida, então o toque sempre coloca.
- **Geração (só a Costa ≥ v124, `hasFlowers`):** `FLOWER_GEN` = `chunkChance` 1/3, `radius` 5, `density` 0,35, `minority` 0,25; mancha circular por chunk (pode atravessar para o vizinho) com cor dominante sorteada pelo chunk e 25 % de outra cor; só sobre grama, acima do nível da água, fora da clareira da chegada e fora do muro da aldeia (`flowerBlocked`, caixa do muro ± 1). A partida individual (gerador v11) **não muda**. Na seed 42 saem ~200 flores nas 4 cores em 128 × 128.
- **Arte:** `scripts/make-orvalis-itens16.py` (`flor(especie)`, nunca edite os `orvalis_flor_*_v2_16x16.png`); a mesma arte de 16 px é o ícone (`arte16/itens.json` 258–261) e a planta no mundo (`render/floraModel.ts`: planos cruzados de 0,71 m, desenho nas 13 linhas de baixo = 0,57 m de altura); caixa de mira 0,3 × 0,55 m (`models.ts`).

## Consequências
`COSTA_GENERATOR_VERSION` 124 (a sala migra arquivos antigos mantendo as edições; as flores aparecem no terreno não editado). Servidor: `build:net` + `sync-net`; teste do servidor fixa a versão 124. Pendentes: tulipas, alium e outras da Wiki; corantes; farinha de osso; flores na partida individual; vaso; flor-de-neve.
