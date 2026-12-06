# ADR 0161 — As plantas da sala mudam ao vivo para todos (v0.244.0, protocolo 12)

**Estado:** aceita (06/12/2026). Surgiu na Fase 3 do GOAP dos NPCs (ADR 0160): para o jogador **ver** o Bento plantando e colhendo, o aparelho precisa receber as plantas da sala enquanto elas mudam.

## Antes
Em sala, o aparelho recebia as plantas (`session.crops`) só no `welcome` (campo `crops` do cabeçalho). Plantar, crescer e colher depois disso não chegavam a ninguém: a horta ficava parada na tela de quem já estava na sala (e o plantio de outro jogador nunca aparecia). Não é regra de jogo, é lacuna de rede.

## Decisão
1. **Mensagem `crops`** (`{ t: 'crops'; data }`, **`TITAN_PROTOCOL_VERSION` 12**): todas as plantas da sala, no **formato do cabeçalho** (`cropsToData`, `x,y,z` → idade ou `{ s, a, d? }`), enviada a todos quando algo muda.
2. **Detecção:** a sala confere a cada `TITAN_CROPS_EVERY` = 0,5 s (com jogador presente) a assinatura (`JSON.stringify(cropsToData(w.crops))`); só envia se mudou. A primeira conferência só guarda a assinatura (quem entrou já recebeu as plantas no `welcome`). Cobre plantar, crescer, colher e quebrar o apoio, por jogador ou NPC, sem tocar nos pontos de mudança.
3. **Aparelho:** `cropsFromData(m.data, volume)` refaz `session.crops` com a **mesma validação do arquivo** (solo, ar, idade, região) e chama `onWorld` (a tela refaz as plantas). O servidor continua a única fonte.
4. Custo: o mapa inteiro de plantas a cada mudança (a horta tem ~60 plantas; ~3 KB). Mudar para diferenças só se a horta crescer muito.

## Consequências
Jogo e servidor sobem juntos (protocolo 12; o servidor precisa do pacote novo). Testes: `net/titan/plantasOnline.test.ts` (4). **Pendente:** diferença em vez de lista inteira; o crescimento (a cada ~minuto, por sorteio) já chega pela mesma mensagem.
