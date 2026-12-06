# ADR 0162 — Bolsa, baú e estações em tela cheia (v0.253.0)

**Estado:** aceita (06/12/2026), pedido do dono do produto com imagem de referência (tela de baú do Minecraft de toque). Interface de jogo: passou pelo ciclo da ADR 0116 (proposta e aprovação das três escolhas abaixo); **nenhuma regra de mundo muda**.

## Antes
Um cartão de até 724 × 420 px sobre a hotbar: categorias | receitas | grade; a bolsa era um "grupo" dentro dele e baú, braseiro e fornalha dividiam o mesmo cartão. Espaços de 40 a 72 px, baú do Orvalis em 9 colunas.

## Decisão
- **Painel em tela cheia** (`.titan-panel`, `inset: 0`, respeita safe-area): título de cada lado e **✕** no canto. **Inventário à esquerda** (36 espaços em **6 × 6**; os 9 primeiros são a hotbar, numerados e com a borda de baixo em âmbar) e o **bloco em uso à direita** (bancada 3 × 3 com saída, Braseiro, Fornalha ou Baú, este em **6 colunas** nos dois baús).
- **Tamanho por medida, ícone em escala inteira:** `layoutPanel()` (`titanGame.ts`) mede a área livre e grava `--ps` (lado do espaço) e `--pic` (ícone 32, 64 ou 96 px, `⌊ps × 0,78 ÷ 32⌋`, de 1× a 4×); nunca fração (ADR 0053). Hoje: 800 × 360 → espaço 47 px e ícone 32; 1280 × 720 → 98 px e 64; 1920 × 1080 → 151 px e 96.
- **Livro de receitas = segunda tela cheia** (botão **Receitas** / **Inventário** no cabeçalho; grupos | receitas | detalhe). Some no Braseiro, na Fornalha e no Baú, onde a bolsa fica à vista para mover as pilhas. O grupo "Bolsa" deixou de existir (`Cat` só tem `todas` e os grupos de receita; estado `bookOpen`).
- A hotbar do jogo continua a mesma; dentro do painel há 9 espaços espelho (`panelHot`) ligados aos mesmos índices do inventário (mesmo `tapSlot`, mesma seleção).
- Limpeza: o `titan.css` tinha blocos duplicados (indicador de recolhimento, painéis de basalto, bolsa); ficou uma cópia de cada.

## Verificação
Captura de tela em 800 × 360, 1280 × 720 e 1920 × 1080 (bolsa, baú, fornalha, livro) e mover pilha entre espaços. `__titan.openStationDev` (só no dev) abre uma estação sem mirar.
