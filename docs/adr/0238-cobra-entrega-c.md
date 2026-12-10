# ADR 0238 — Cobra pequena da floresta: entrega C (v0.342.0, protocolo 19)

**Estado:** aceita (10/12/2026). Proposta ADR 0116 **aprovada pelo dono** ("Pode seguir com a proposta"); decisão anterior do dono: "Cobra pode dar mesmo dano que morcego".

## Wiki
A Minecraft Wiki **não tem cobra** (invenção do Orvalis). O molde de comportamento é o do morcego do Orvalis (ADR 0206/0207): ambiente, não ataca, revida se ferido.

## Entregue
- **Espécie `cobra`** (`FaunaKind`, `FAUNA_KINDS.cobra`: vida 4, caixa 0,7 × 0,35 m; não é da Wiki) — **fauna ambiente de floresta**, no chão: `titan/snake.ts` (puro; `SNAKE`, `isSnake`, `stepSnake`, `findSnakeSpot`). `isAmbient` (`fauna.ts`) cobre voadores e cobra: nascem em volta de quem joga (`tickAmbient`, `AMBIENT.snakeCap` 3 por jogador, `snakeTotal` 8, `snakeChance` 0,25), somem a mais de 56 m, **nunca vão ao save nem ao gerador** (`faunaToData` os ignora).
- **Onde nasce:** célula de ar sobre **grama** com 2 de ar em cima e **luz do céu ≤ 14** (copa de folhas por cima = floresta), de dia e de noite; anel de 10–30 m.
- **Só revida:** sem ser ferida, passeia (1,1 m/s) e se afasta devagar (1,5 m/s a menos de 3 m de quem chega); `hurtFauna` a põe em `chase` por `SNAKE.rageS` 20 s (`revides(kind)` vale para morcego e cobra), persegue a 2,9 m/s, **morde 1 de dano a cada 1 s a 1,1 m (os do morcego)** e desiste ao fim da raiva ou a 14 m. Sem veneno, sem espólio (`faunaLoot`), sem cruzar (`BREED_FOOD.cobra` vazio), sem som novo.
- **Mordida e armadura:** `biteOf(kind)` (`fauna.ts`) dá dano, tipo do aviso (`'morcego'` | `'cobra'`) e frase; na sala o dano passa por `applyArmor` e vai só a quem feriu a cobra (`Fauna.target`, ADR 0207).
- **Rede (protocolo 19):** `WireFauna.k` e `hurt.kind` ganham `'cobra'`; **jogo e servidor juntos** (`npm run build:net` + `sync-net` no servidor; Costa v117 também).
- **Visual:** `fazenda-modelos.json` ganha a cobra (7 peças em cadeia, `make-orvalis-fazenda.py` lê `cobra-uv.json`), atlas `orvalis-fazenda-cobra.webp`; `FaunaPose.wave` (fase e amplitude) faz cada peça girar um pouco atrás da anterior (`FazendaView.pose`).

## Limites e dívidas
Sem som da cobra e sem luz/dia afetando a regra; a procura do chão da floresta usa `skyLight` (cada nascimento lê no máximo 6 colunas por jogador a cada 2 s). Aceite visual e de ritmo em aparelho real.
