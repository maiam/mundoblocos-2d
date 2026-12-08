# ADR 0190 — Arco e flechas (F3 do combate rápido, v0.285.0)

**Estado:** aceita (08/12/2026). Pedido do dono: combate dinâmico de primeira pessoa; F3 aprovado na ordem "F1+F2, depois F3 com ADR próprio". *Nota ADR 0116:* números da Wiki como base (flecha com carga cheia 60 m/s, dano 6, gravidade 20 m/s², força `(p² + 2p) / 3`); as **adaptações do Orvalis** estão listadas abaixo.

## Decisão
- **Itens:** Arco de Madeira 188 (`ToolKind` `'bow'`, `isBow`, durabilidade 385, 1 por disparo) e Flecha 189 (pilha). Receitas na Mesa de Carpintaria: arco = 3 Hastes + 3 Linhas; 4 flechas = Pedra + Haste + Pena. Ícones planos de 16 × 16 por `scripts/make-orvalis-arco.py` (ADR 0097); **atlas de itens 4 × 48 (192 células): item novo é o 190**.
- **Motor puro `titan/arrow.ts`:** `newArrow`, `stepArrow` (gravidade, caixas dos alvos, blocos sólidos amostrados a cada 0,25 m), `arrowTargets` (fauna, Grunhos, Farejadores), `bowPower`/`bowProgress`; vida 6 s. Nunca valor solto no jogo.
- **Adaptações:** a carga é o **tempo desde o último disparo** (toque dispara, sem segurar; 1 s = cheia, mínimo 0,15); tiro na cabeça (25 % de cima da caixa) +50 %; a flecha **some ao bater** (não fica cravada); só na 1ª pessoa (na isométrica o jogo avisa).
- **Dano:** `tickArrows` (`combat.ts`) usa `attackFauna/Grunho/Creature` com `StrikeOpts.damage` e `ranged` (não gasta a ferramenta, recuo 0,5, invulnerabilidade e espólio como o golpe). `shootBow` (`actions.ts`) valida arco na mão, carga e flecha na bolsa.
- **Sala (protocolo 15):** ação `shoot {dx,dy,dz}` (vetor finito, |c| ≤ 1,5); o servidor guarda `Player.shotAt`, simula as flechas (`session.arrows`, só de execução, fora do save) e manda `arrows` a todos e `hitmark` ao dono; o aparelho só espelha (`setArrows`) e dispara por `client.shoot`. No jogo solo roda `shootBow`/`tickArrows` local.
- **Interface:** barra de carga `.titan-bowbar`, som `playBowShot`, marcador de acerto reaproveitado de `showHit`.

## Fora desta entrega
Flechas cravadas/recolhíveis, arco encantado, Arco Longo, flechas especiais, mira por zoom; F4 (escudo regenerável, troca instantânea de arma).

## Dependência
`npm run build:net` + `sync-net` no `orvalis-servidor` (servidor antigo recusa o protocolo 15).
