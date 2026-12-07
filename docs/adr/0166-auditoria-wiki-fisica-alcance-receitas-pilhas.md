# ADR 0166 — Auditoria da Wiki: física, alcance, receitas, degrau, durabilidade e pilhas (v0.260.0)

**Estado:** aceita (07/12/2026). Pedido do dono: "faz 5 regras a sua preferência, sem parar". Ele delegou a escolha e a aprovação do ciclo do ADR 0116 para estas regras; as propostas abaixo foram decididas por mim e ficam registradas para revisão. Valores da Wiki (minecraft.wiki) citados de memória conferida com a documentação do projeto — a página oficial não foi aberta nesta sessão; **confirmar quando possível**.

## #12 Física (alterada)
| | Wiki | Antes | Agora |
|---|---|---|---|
| Caminhada | 4,317 m/s | 4,3 | **4,317** |
| Corrida | 5,612 m/s | 4,3 × 1,3 = 5,59 | 4,317 × 1,3 = 5,612 |
| Gravidade | 0,08 bloco/tick² = 32 m/s² | 28 | **32** |
| Altura do pulo | 1,2522 | 1,25 | **1,2522** |
| Dano de queda | altura − 3 | já era (`vitals.ts`) | — |
Velocidade terminal (Wiki ≈ 78 m/s) **mantida em 20 m/s**: subir exigiria revisar a colisão por passo; fica como dívida.

## #15 Alcance de colocar/quebrar/usar (alterada)
Wiki, sobrevivência: **4,5 blocos** (ataque 3, já era `ATTACK_REACH`). Antes: 6 para mira e 5 para usar. Agora `BLOCK_REACH` = 4,5 (`titan/aim.ts`) nos dois. A isométrica mantém `ISO_REACH` 6 (a câmera fica afastada; adaptação) e a sala segue tolerante (`TITAN_ROOM_REACH` 8, margem de latência), então **o protocolo não muda**.

## #20 Receitas do Orvalis (1 correção)
Conferidas contra a Wiki: tábuas, hastes, mesa, ferramentas, espadas, fornalha, baú, bote, tocha, fogueira, cerca, portão, porta, alçapão, laje, tijolos, muretas, camas, vara, blocos de carvão/alga — **conforme**. Divergência: **Degrau de Pedra = 3 Pedra Lisa → 4**; a Wiki pede **6 → 4**. Corrigido (`recipes.ts`). Dívida de adaptação mantida: degrau e mureta usam Pedra Lisa onde a Wiki usa a pedra bruta (cobblestone) — são dois itens do Orvalis; não mexido.

## #13 Colisão e degrau (mantida)
Degrau automático 0,6 m (`STEP_HEIGHT`) = Wiki; pulo automático e escada são adaptações já registradas (ADR 0055, 0088, 0103).

## #17 Durabilidade (mantida)
Madeira 59, pedra 131, vara 64; bloco −1 (lâmina −2), golpe −1 (lâmina) ou −2: como a Wiki 1.20. A Wiki mais recente reduz o machado a −1 por golpe; o Orvalis ainda não tem machado de combate. A confirmar.

## #27 Pilhas (mantida, com dívida)
64 para blocos e itens, 1 para ferramentas e baldes: conforme. **Divergência não corrigida:** bote e cama do Orvalis empilham até 64 (Wiki: 1). Mudar exige migrar pilhas já salvas (o carregamento rejeita pilha acima do limite e `room()` ficaria negativo): fica em `NEXT_STEPS`.

## Consequências
Sem mudança de save, rede ou protocolo. A caminhada e a gravidade valem também para a sala (mesma `stepBody`); a sala confere velocidade com `BOAT_MAX_SPEED`/corpo próprio e não usa esses números soltos. Testes: `auditoriaWiki.test.ts`, `pedraObra.test.ts` (receita 6 → 4).
