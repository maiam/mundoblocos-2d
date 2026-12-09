# ADR 0203 — Tomé e Gaspar Barrodoce, NPCs da Aldeia da Costa (v0.298.0)

**Estado:** aceita (09/12/2026). Pedido do dono: "incluir mais 2 personagens na sala: Tomé Barrodoce e Gaspar Barrodoce" (pacotes e fichas no Drive) e "o Tomé é jovem, pode ter tamanho menor". Mesmas regras dos outros NPCs (ADR 0152 e 0154): **só fala, invulnerável, ignorado pelo Grunho**. Rotas, falas e poses são escolha minha a partir das fichas, **a confirmar com o dono**.

## Decisão
1. **`NPCS.tome`** ("Tomé Barrodoce · Aprendiz de apicultor", 14 anos, filho do Bento e da Amélia; caixa 0,8 × 1,5 m, 1,1 m/s, `work: 'inspect'`) e **`NPCS.gaspar`** ("Gaspar Barrodoce · Guardião", 44 anos, irmão do Bento; 0,8 × 1,7 m, 0,9 m/s, `work: 'guard'`) em `titan/npc.ts`, seis falas provisórias cada, tiradas das fichas. `NpcDef.work` ganha `inspect` (o Tomé se abaixa e olha de lado a lado, ciclo `INSPECT_CYCLE_S` 4 s) e `guard` (o Gaspar para e varre o olhar, `GUARD_LOOK_S` 6 s, **com a Espada de Pedra na mão** por `pose.held`).
2. **Tamanho:** os modelos mantêm a escala do Bento e da Amélia (11,2 voxels por unidade): **Tomé 1,49 m** (menor que os adultos, 1,62 m) e **Gaspar 1,66 m**.
3. **Rotas** (`CostaGenerator.npcs`, **Costa v108**, sem tocar nos blocos): o Tomé inspeciona 3 pontos da rua do oeste (linha R–H, z 16,5; 8 s cada) e o Gaspar faz a ronda pela rua do leste (linha R–E; 6 s cada). Só rota: **sem casa, encontro, GOAP nem bolsa útil** (`kit` vazio) — dia e noite na rua.
4. **Modelo e arte:** `scripts/make-orvalis-tome-gaspar.py` (um script para os dois, como previsto no item 5 da ADR 0154) converte os GLB do Drive (`mobs/{tome,gaspar}/`, 39 e 40 caixas, atlas 512 × 512) em `src/render/art/{tome,gaspar}-modelos.json` + `src/assets/orvalis-{tome,gaspar}.webp`, com as 6 juntas dos outros NPCs; o lado `_e` sai de `.E`. O ícone da Espada de Pedra (item 175) vai na fileira de baixo do atlas do Gaspar. Nunca edite os gerados à mão.
5. **Vista e rede:** uma `GrunhoView` por NPC (`npcs.tome`/`npcs.gaspar`), imagens carregadas só no Orvalis. A sala já manda `npcs` por id e definição: **protocolo 15 sem mudança**; a sala abre arquivos até a v107 e os **migra para a v108** (`restore`), mantendo as edições. O servidor precisa do pacote novo.

## Consequências / pendências
- À noite os dois seguem andando (sem cama); o Tomé, criança, na rua de madrugada, pede casa: camas e nós de trilha das Casas 1/3 (mobília v104) e `NpcHome`.
- O balde de madeira do Tomé é item do Titã (ADR 0114) e não está no modelo; o Gaspar não leva a espada à cintura, e sim na mão. Falta o "dois toques no portão" do Gaspar e a conversa de encontro entre os quatro (`meetChatter` só pareia dois).
- Falas do GOAP não se aplicam (`goapLine` devolve `null` para eles).
