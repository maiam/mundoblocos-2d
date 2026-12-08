> **Arte substituída pelo ADR 0185 (v0.280.0):** atlas 64 × 144 e `make-orvalis-cama.py`; o restante vale.

# ADR 0153 — Camas do Orvalis: palha e branca, com fabricação (auditoria #55, v0.234.0)

**Estado:** aceita (28/11/2026). Ciclo da ADR 0116 cumprido: o dono aprovou **palha + branca**, **receita da Wiki** (3 Lã + 3 tábuas; palha com 3 trigos no lugar da lã), **2 células** e **as regras de dormir do jogo + Grunho por perto**. **Ressalva de fonte:** a `minecraft.wiki` não abriu; números de espelhos, a confirmar.

## Wiki (espelhos)
Cama = 3 lãs da mesma cor + 3 tábuas; 2 células, 0,56 m; 16 cores (a cor vem da lã tingida); dorme-se à noite ou em tempestade e isso marca o ponto de retorno; monstro a até 8 m na horizontal e 5 na vertical impede dormir; dureza 0,2; ao quebrar devolve a cama.

## Estado antes
Só a Cama de Junco do Titã (ADR 0090: blocos 39–46, item 34, modelo 3D). Pela ADR 0114 os itens do Titã não servem no Orvalis. O motor de dormir (`useBed`, `canSleep`, `bedSpawn`, noite da sala só com todos na cama) já existia. O Orvalis tem Lã (uma só) e não tem corantes.

## Decisão
1. **Blocos 426–441 e itens 179–180** (`Item.CAMA_PALHA`, `Item.CAMA_BRANCA`): a **cor no id** — `OBED + cor × 8 + (cabeceira ? 4 : 0) + giro` (`T.OBED`, `T.OBED_LAST`, `T_MAX` 441). Os predicados da cama (`isBed`/`isBedFoot`/`isBedHead`/`bedTurn`) valem para as duas famílias; a nova pergunta é `isOrvalisBed`/`bedColor` (−1 na Cama de Junco); `bedFootId`/`bedHeadId` recebem a cor. Nunca compare ids soltos.
2. **Mesmo comportamento da Cama de Junco:** pé e cabeceira (a cabeceira uma célula adiante no giro), sólida até `BED_HEIGHT` (0,45 m; adaptação: a Wiki diz 0,56 m), não cubo, quebrar qualquer metade tira as duas e **devolve a cama da mesma cor**, dureza 0,2, timbre de areia; só o pé tem instância do modelo.
3. **Receitas** (Mesa de Carpintaria, só do Orvalis): `cama-branca` = 3 Lã + 3 Tábuas de Carvalho; `cama-palha` = 3 Trigo + 3 Tábuas de Carvalho.
4. **Dormir:** as regras do jogo (marca o ponto de retorno; só à noite, com chuva pela janela dela; na sala a noite passa com todos na cama) **mais o Grunho**: um Grunho vivo a até 8 m na horizontal e 5 na vertical da cama impede dormir, mas o ponto de retorno é marcado (`grunhoNearBed`, em `useBed` no aparelho e em `useCell` na sala).
5. **Modelo:** `render/camaOrvalisModel.ts` (gerado em código): caixa de 1 × 2 células com o topo esticado nas duas (travesseiro na cabeceira) e a lateral nos quatro lados, atlas `orvalis-camas.webp` de 64 × 64 (coluna = cor; linha 0 topo, linha 1 frente) por `scripts/make-orvalis-camas.py` a partir da arte de 64 px do Drive (recorte do retângulo opaco e vizinho mais próximo a 32 × 32). Material `camasmat` no renderer; kinds `camaPalha`/`camaBranca`. O ícone dos itens é o de 64 px reduzido 2:1 (`arte32/itens.json`); o ícone de 32 px de palha do pacote é outro desenho e ficou de lado.
6. **Arte guardada:** só palha e branca entram. A arte das outras 15 cores (`orvalis_cama_<cor>_{topo,frente,icone}_64x64.png`) fica no Drive; entra quando houver corantes.

## Consequências
Sem mudança de mapa, protocolo (segue 9) nem save (blocos novos, ids ≤ `T_MAX`). Pendentes: as 15 cores (corantes), cama na Casa 1–3 da aldeia (mobília), a altura de 0,56 m da Wiki, monstros além do Grunho (o Farejador é do Titã), dormir em tempestade com raio, explosão não se aplica. Atlas de itens 4 × 45 cheio até o 180: o próximo item (181) amplia.
