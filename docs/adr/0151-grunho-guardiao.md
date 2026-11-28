# ADR 0151 — Grunho com o corpo Guardião (adendo à ADR 0147; auditoria #51, v0.231.0)

**Estado:** aceita (28/11/2026). O dono enviou 3 corpos do Grunho (Aventureiro, Chibi, Guardião; pacote `Grunho_Voxel_UV.zip` + rig `.blend`) e aprovou o **Guardião**, com a **caixa de golpe 0,8 × 1,6 m** (regra de combate: ciclo da ADR 0116 cumprido na conversa).

## Estado antes
Grunho de 11 caixas (corpo 8 × 8 × 5, cabeça 9 × 8 × 8, clava), atlas de 128 × 128 desenhado por script (provisório), caixa de golpe 0,7 × 1,4 m.

## Decisão
1. **Modelo = as 13 peças do pacote** (cabeça, corpo, 2 braços, 2 pernas, 2 orelhas com 2 pontas cada, mecha) **em malha**, com a UV de cada face como veio (quadro de 24 × 24 texels, atlas 256 × 512, filtro vizinho mais próximo). 25 voxels de corpo (1,62 m com a mecha); ombros de 1,29 m. A frente do OBJ (+Z) gira 180° para a do jogo (−Z).
2. **`scripts/make-orvalis-grunho-guardiao.py`** converte `03_Guardiao.obj` em `src/render/art/grunho-modelos.json` (`orvalis-mesh-parts/1`: peças com `pos`/`uv`/`idx` em 1/16 de bloco, pivôs e hierarquia) e monta `src/assets/orvalis-grunho.webp` (o atlas do pacote + as faces da **clava**, que o pacote não traz, pintadas em carvalho no espaço livre). Juntas que `grunhoPose` move, com os ids de antes: `perna_e/d` (quadril), `braco_e/d` (ombro), `cabeca` (pescoço); a clava prende no braço direito.
3. **`render/grunhoView.ts`** lê a malha direto (`GrunhoPart`); o código da ficha de caixas e de `fazenda.ts` (animais) não mudou. `make-orvalis-fazenda.py` deixou de escrever o Grunho.
4. **Caixa de golpe 0,8 × 1,6 m** (`GRUNHO.width/height`): a cabeça com mecha fica dentro dela; os lugares da roda (1,83 m entre si) comportam os 1,29 m de largura. Alcances, dano, vida e tempos não mudam.
5. **Sem mudança** de protocolo, mapa, gerador ou save (a sala só recebe o modelo novo no aparelho). Pacote do servidor: o `build:net` não traz modelos nem arte, mas traz `GRUNHO` (caixa): servidor e jogo devem subir juntos para a caixa de golpe coincidir.

## Adendo (v0.232.0): a clava do jogo na mão do Grunho
O dono pediu a arte da clava do jogo. A clava procedural (duas caixas) saiu: o **ícone de 32 px do item 177** (`orvalis_clava_madeira_32x32.png`) é copiado para o espaço livre do atlas (retângulo `[0, 320, 32, 32]`) e a peça `clava` do modelo é um **sprite extrudado** (ADR 0097, espessura 1/16 do lado, lado de 12 unidades de 1/16) que o `GrunhoView` monta em tempo de execução por `spriteMesh` (`extrudeMask` + máscara de `itemMasks.json`): o cabo (canto de baixo à esquerda do ícone) fica na mão e o sprite aponta para a frente (−Z) e para cima, preso ao braço direito. Trocar a arte do item 177 e rodar `make-orvalis-grunho-guardiao.py` atualiza a clava do goblin.

## Consequências
Saem de uso: `make-orvalis-grunho-ficha.py`, `make-orvalis-grunho-prancha-provisoria.py`, o atlas de 128 × 128 e `grunho-uv.json` (ficam como histórico). O rig do `.blend` e os corpos Aventureiro e Chibi ficam guardados em `assets-src/orvalis-voxel/mobs/grunho-guardiao/`, sem uso. Pendentes: quadros de caminhada e ataque feitos à mão (hoje a pose é por rotação das juntas), sons, clava com arte do dono (a atual é procedural), escala do modelo para os filhos de outras espécies, se houver.
