# ADR 0184 — Avatar da isométrica com o personagem escolhido (v0.279.0)

**Estado:** aceita (08/12/2026). Pedido do dono: usar o personagem escolhido na landing (ADR 0183) no avatar da vista isométrica.

## Decisão
- **Corpo:** `render/personagemModel.ts` (puro, sem THREE, testado) descreve o boneco voxel de 6 caixas (cabeça 8³, tronco 8×12×4, braços e pernas 4×12×4; 32 px = **1,8 m**, `PX` = 1,8/32 m) e devolve posições, UVs, sombreado por face e índices a partir da skin de 64 × 64 do personagem no atlas empilhado (a linha é o índice em `PERSONAGENS`). Convenção do jogo: frente = −Z, direita do personagem = +X; as UVs seguem o layout clássico de skin (`ox`/`oy` por peça).
- **Renderer:** `TitanRenderer.buildAvatar` monta uma malha por peça, com `MeshBasicMaterial` (cor de vértice = sombreado por face, `alphaTest`, textura por `pixelTexture`, sem névoa) e, por trás do terreno, a mesma figura em silhueta azul translúcida (teste de profundidade maior), como antes; `setCharacter(índice)` refaz o corpo. Substitui o boneco provisório de caixas coloridas.
- **Balanço ao andar:** `setAvatar` mede a distância percorrida e balança braços e pernas (±0,7 rad, fase proporcional à distância, amplitude suavizada), só visual.
- **Escolha:** `titanGame.ts` lê `loadPersonagem()` (a escolha da landing em `localStorage`, padrão = primeiro) e chama `view.setCharacter(...)` ao criar o renderer; vale nos dois mundos voxel (Orvalis e Titã).

## Limites
Só a vista isométrica mostra o corpo (a primeira pessoa não tem corpo). **Os outros jogadores da sala ainda aparecem como antes**: para vê-los com o personagem de cada um, a escolha precisa ir na rede (campo novo na mensagem de jogador e `TITAN_PROTOCOL_VERSION`, jogo e servidor juntos) — fica em `NEXT_STEPS`. Sem mudança de regra, save, id ou protocolo.
