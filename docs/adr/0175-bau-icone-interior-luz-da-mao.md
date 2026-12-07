# ADR 0175 — Ícone isométrico e interior do baú; luz dos itens na mão (v0.269.0)

**Estado:** aceita (07/12/2026). Pedido do dono: (1) o ícone do baú tem de ser o **bloco isométrico**, não só a frente da textura; (2) com o baú abrindo/fechando o **fundo ficava transparente**; (3) **itens na mão muito escuros — qual a regra?**

## 1. Ícone do baú
`scripts/make-orvalis-bau.py` desenha o ícone de 32 × 32 em vista isométrica 2:1 (luz 100/80/72 %, a mesma dos cubos de `make-orvalis-voxel-arte.py`): topo = tampa, esquerda = frente, direita = lado. Arquivo `assets32/orvalis_bau_carvalho_icone_32x32_v03.png`; o item 181 volta à lista de 32 px (`arte32/itens.json`, sai da de 16 px: um item nunca está nas duas). `itemMasks.json` só mudou no 181.

## 2. Baú aberto sem vazado
O corpo não tinha face de cima e a tampa não tinha face de baixo; com a tampa girada via-se através do baú. O atlas passa a **80 × 16** (tile 4 = interior, tábuas escuras) e o modelo ganha o **tampo do corpo** (piso, em y = 0,7) e a **face de baixo da tampa**, ambos no tile 4. Fechado, as duas ficam encostadas por dentro (invisíveis).

## 3. Luz dos itens na mão — a regra
- **Antes:** a mão é desenhada à parte (`handScene`) com materiais que leem o uniform do dia (`uAmbient`: hora e chuva) e o sombreado fixo por face; **a luz de bloco não chegava** (lanterna, tocha). **Defeito:** o **bloco na mão** (pedra, tábua…) usava o material do terreno, que multiplica pelo atributo `sky` por vértice (ADR 0123) — o cubo da mão não o tem, valia 0 e o bloco saía a **5 %** da luz, quase preto o dia todo (item plano e ferramenta saíam certos de dia, escuros à noite).
- **Agora:** todo item da mão usa o mesmo material próprio (`handAmbient`): **luz = max(dia, `HAND_MIN_LIGHT` = 0,45) + luz de bloco da célula dos olhos** (`warm(light(célula))`, a curva da malha). O piso de 45 % é decisão de legibilidade (a Wiki escurece a mão pela luz do local, sem piso): mude só `HAND_MIN_LIGHT`. O bloco da mão ganhou `alphaTest` (folhas têm furos, ADR 0174).
- **Ainda não:** a luz do céu na célula dos olhos (caverna de dia continua clara, como antes) — dívida já anotada na ADR 0123.

## Consequências
Sem mudança de ids, save, protocolo nem gerador. Testes: `bauOrvalis.test.ts` (tampo e face de baixo no tile 4), `render/maoLuz.test.ts`. **Pendente:** aceite em aparelho (leitura da mão à noite e na sombra; se 45 % ficar claro demais, baixar a constante).
