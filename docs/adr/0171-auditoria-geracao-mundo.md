# ADR 0171 — Auditoria da Wiki: geração do mundo (v0.265.0)

**Estado:** aceita (07/12/2026), aprovação delegada pelo dono. Fonte: Minecraft Wiki ("World generation", "Ore (feature)", "Tree", "World border", "World seed", "Chunk"). Páginas só parcialmente lidas: o que não foi confirmado fica marcado **a confirmar**. Nenhuma regra de gerador muda: **sem alteração de versão, mapa ou save**.

| # | Wiki | Orvalis / Titã | Decisão |
|---|---|---|---|
| 1 Seed | uma seed (64 bits) alimenta ruídos distintos por finalidade | uma seed, `derive(seed, PURPOSE.x)` por finalidade (relevo, colinas, mar, rio, montanha, bioma, bosque, árvore, chegada, mina, recife); função pura de seed + versão + coordenada | conforme |
| 2 Relevo/mar/rios | altura −64…319; nível do mar a confirmar; relevo por ruído em camadas (continentalness, erosão, picos) | mesma altura (Y −64…319, `Y_MIN`); superfície do líquido Y = 64 (`LAKE_LAST_Y`); relevo por ruído (`nLand` + colinas + montanha), faixa de mar `SEA_BAND` 20 na borda da região, rios por `nRiver`; sem cavernas nem aquíferos | adaptação mantida: mundo pequeno e finito |
| 3 Biomas | clima por ruído, dezenas de biomas | poucos biomas (Campos, Bosque de Sakura, praia) por `nBiome`; números em `biomes.ts` | adaptação mantida |
| 4 Árvores | densidade por bioma (floresta alta, planície muito rala; cerejeira densa); altura/copa do carvalho a confirmar | uma árvore por célula de grade 5 × 5 (`GRID`) com posição sorteada, densidade maior no bosque; regra pura por célula (não depende da ordem de leitura) | mantida; ajuste fino da copa fica **a confirmar** |
| 5 Chegada | nascimento sorteado perto da origem, sem regra numérica confirmada | clareira de chegada por `arrival` (`PURPOSE.chegada`), sempre em terra seca e alcançável; renascimento pela cama ou pela chegada | adaptação mantida (garantia de jogabilidade) |
| 6 Veios do Titã | carvão 20 tentativas/chunk, Y 0–192, até 37 blocos; ferro 10 tentativas, Y −64–72; cobre 16 tentativas, Y −16–112, até 16 blocos | Orvalis: carvão 20 tentativas/chunk, tamanho 4–30, Y −60…90 (pico 40) — mesma tentativa por chunk; Titã: cobre 3 veios, tamanho 6, Y −48…48; veios próprios do Titã (rocha, gelo, âmbar) sem equivalente | mantida: mundo de 128 × 128 e minérios próprios; Y e tamanhos do carvão do Orvalis ficam como adaptação **a confirmar** |
| 7 Região | borda a 29 999 984 blocos, dano fora de 5 blocos; mundo infinito | região finita: v1–v5 64 × 64, v6 128 × 128 (`regionFor`); parede invisível e faixa de mar na borda | adaptação mantida (mundo pequeno, decisão de produto) |

## Dívidas registradas
- Altura da copa/tronco do carvalho e espaçamento exato a confirmar (página lida só em parte).
- Nível do mar da Wiki não confirmado na leitura; o do Orvalis (Y = 64) é o do projeto.
- Spawn: a Wiki não descreve regra pública; mantida a clareira de chegada.
