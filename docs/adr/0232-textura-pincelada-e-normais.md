# ADR 0232 — Textura pincelada (grama e terra) e mapa de normais do terreno (v0.328.0)

**Estado:** aceita (10/12/2026), pedido do dono ("pode levar para o gerador e colocar o normal no jogo"), depois de ver a prova de conceito no chat. Só arte e renderização: sem mudança de mapa, save, protocolo ou servidor (o pacote da sala não muda). Substitui a derivação por brilho da ADR 0156 (a ADR 0156 segue válida no restante: alcance, luz do sol, clamp).

## Decisão
- **Pincelada:** `grama-topo`, `grama-lateral` e `terra` de `scripts/make-orvalis-blocos16.py` passam a ser texturas pinceladas de 16 px (`pincel`, `terra_pincel`): fundo liso na cor-base e riscos de 2–4 px numa direção dominante, com volta nas bordas (fecham em ladrilho). Sementes fixas; nunca edite os PNGs. As demais terras (arada, caminho, infértil) seguem como estavam.
- **Mapa de normais:** `scripts/make-titan-atlas32.py` grava `src/assets/titan-normais-32px.webp` junto do atlas de terreno (mesma grade, mesmo `pad`, mesmos UVs; serve também ao atlas de 8 px da isométrica). Cada tile: altura = brilho × alfa, Sobel na resolução nativa de 16 px com volta, `NORMAL_STRENGTH` 1,5, convenção OpenGL (+Y para cima na textura), dobrado por vizinho mais próximo. Todo tile do atlas ganha normal (derivada da própria arte), não só os pinceladas; nada é pintado à mão.
- **Renderer:** `opaqueMat` lê o mapa (`uNormals`, `titanNormalsUrl` em `render/art/titan.ts`, `extra.normals`) em vez dos 4 vizinhos de brilho; a base tangente continua vindo de `dFdx/dFdy`; o fator na cor segue a diferença de iluminação com clamp ±0,32 (ADR 0156). Sem o mapa, `setRelief` não liga.
- **Ativação:** **ligado por padrão no Orvalis**, `?relevo=0` desliga; **no Titã segue desligado**, `?relevo=1` liga.

## Consequências
Menos leituras de textura por pixel que o experimento (1 em vez de 4) e +~54 KB no que o jogo baixa. **Pendentes:** medir em celular (`?fps=1`); relevo em modelos de bloco, mobs e mão (não têm normal); normais pintados à mão para tiles que a derivação por brilho não resolve; pincelar os demais blocos (pedra, areia…) se o dono gostar.
