# ADR 0183 — Seis personagens e tela Personagem na landing (v0.278.0)

**Estado:** aceita (08/12/2026). Pedido do dono: criar 6 personagens para escolher (3 mulheres, 3 homens); a landing ganha o botão **Personagem** abaixo de **Jogar**, que abre uma tela com os nomes empilhados à esquerda e o personagem num quadro à direita, trocando conforme o jogador clica nos nomes.

## Personagens
`landing/personagens.ts` (puro): **Marisol** (exploradora), **Iara** (pescadora, boné de palha), **Aurora** (viajante, vestido), **Caio** (lenhador, camisa xadrez), **Davi** (fazendeiro, colete) e **Heitor** (ferreiro, avental e barba); tons de pele e cabelo variados. Nomes sem acento, para a fonte de bitmap.

## Arte
- Cada personagem é uma **skin de 64 × 64 no layout clássico de boneco voxel** (cabeça 8³, tronco 8×12×4, braços e pernas 4×12×4), desenhada por `scripts/make-orvalis-personagens.py` (determinístico; nunca edite os PNGs à mão). Fontes em `assets-src/orvalis-voxel/personagens/<id>.png`; as 6 vão empilhadas em `src/assets/orvalis-personagens.webp` (64 × 384, **WebP sem perdas**), importado só em `render/art/titan.ts` (`orvalisPersonagensUrl`). A ordem do atlas é a de `PERSONAGENS`.
- A mesma skin serve depois a um modelo 3D (avatar da isométrica, jogadores da sala): o quadro só monta o boneco de frente (`FRONT`) a partir dela.

## Tela
Botão **Personagem** (variante de pedra) abaixo de Jogar; **Voltar** e Esc retornam. Nomes e títulos na fonte de bitmap (agora A–Z, `>` e espaço); o selecionado fica dourado com `>`. O quadro (`createFrame`, 64 × 96 px lógicos, escala inteira) mostra o boneco a 2× sobre grama do jogo, respirando e piscando; com `prefers-reduced-motion` fica parado. Setas ↑/↓ trocam de personagem; os nomes são `role=option` com `aria-selected`.

## Escolha
Gravada em `localStorage` (`orvalis.personagem` = id; try/catch, a tela funciona sem armazenamento) assim que o jogador clica. **Ainda não muda nada dentro do jogo** (primeira pessoa não mostra o corpo); está registrado em `NEXT_STEPS`: o avatar da isométrica e os jogadores da sala vão ler esta escolha — na sala, isso pede campo novo na rede (`TITAN_PROTOCOL_VERSION`).

## Limites
Sem mudança de regra, id, save de partida ou protocolo. Mesas e personagens 3D esculpidos ficam fora do escopo.
