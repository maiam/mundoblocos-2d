# ADR 0244 — Skin do personagem e altura da água na sala (v0.348.0, protocolo 21)

**Estado:** aceita (10/12/2026). Não é regra de mundo (ADR 0116 não se aplica): quita duas dívidas de rede/visual já registradas (ADR 0183/0184 e ADR 0234).

## Decisão
- **Skin:** o `hello` leva `skin` opcional (0–`TITAN_MAX_SKIN` 31); a sala a guarda em `Player.skin` e a repassa como `sk` em `TitanPlayerInfo` (welcome, joined). O renderer desenha cada jogador remoto com o boneco voxel de `buildSkinBody` (o mesmo do avatar da isométrica) e balanço de braços/pernas ao andar; sem skin, mantém o boneco de caixas. O cliente envia `loadPersonagem()` ao conectar. Escolha de skin é só visual, sem validação de mundo.
- **Água:** a sala confere o `TitanVolume.flow` a cada `TITAN_FLOW_EVERY` (0,5 s) contra `flowSent` e manda `flow` (`s` = células novas/mudadas `[x,y,z,nível]`, `d` = removidas) **depois** das edições do mesmo tique (`TitanVolume.set` zera o nível da célula). O welcome leva `flow` completo. O aparelho aplica por `applyFlow` (valida finitos e nível 1–8, limite 20 000) e refaz as seções; nunca simula fluxo em sala.
- **Protocolo 21:** jogo e servidor juntos (`TITAN_PROTOCOL_VERSION`).

## Consequências
Sem save novo. Sala antiga recusa o jogo novo até o servidor receber o pacote. Dívida restante: luz do céu em itens soltos, animais, mão e jogadores da sala (ADR 0123).
