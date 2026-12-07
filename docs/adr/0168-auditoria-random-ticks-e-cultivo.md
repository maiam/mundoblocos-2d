# ADR 0168 — Auditoria da Wiki: random ticks e cultivo (v0.262.0)

**Estado:** aceita (07/12/2026). Escolha e aprovação delegadas pelo dono ("segue com todas as auditorias… me pergunta apenas se tiver dúvidas"). Fonte: Minecraft Wiki ("Tick", "Tutorial:Crop farming", "Farmland", "Pumpkin Seeds").

## #11 Random ticks (alterada)
Wiki: `randomTickSpeed` 3 → cada bloco recebe em média **1 random tick a cada 4096/3 ticks = 68,27 s** (mediana 47 s). Antes: `CROP_TICK_MEAN_S` = **30 s** (2,3× mais rápido que a Wiki). Agora `CROP_TICK_MEAN_S = 4096 / 3 / 20` ≈ 68,27 s. O decaimento das folhas (ADR 0167) já usava esse valor.

## #22 Cultivo (conferido)
| Regra | Wiki | Orvalis |
|---|---|---|
| Chance por random tick | 1 / (⌊25 / pontos⌋ + 1) | igual (`growChance`) |
| Pontos | 4 úmida / 2 seca, +0,75 / +0,25 por vizinha, metade se a mesma planta nas diagonais ou nos dois eixos | igual (`growthPoints`, `crowded`) |
| Luz | ≥ 9 na célula da planta | ≥ 9 (`CROP_MIN_LIGHT`; lida na célula de cima da terra = a da planta) |
| Hidratação | água a até 4 blocos, no nível da terra ou 1 acima; chuva hidrata | igual (`isHydrated`, `HYDRATION_RADIUS` 4; chuva por `skyOpenAbove`) |
| Idades | trigo/cenoura/batata 8, beterraba 4 (1/3 sem avanço), caules 8 | igual (ADR 0127–0129) |
Tabela conferida em teste: úmida sem vizinhas 14,29 %, úmida com 8 vizinhas 33,33 %, seca sem vizinhas 7,69 %.

## Consequência
As plantas levam ~2,3× mais tempo para amadurecer (isolada e úmida, trigo ≈ 56 min; em fileira cheia ≈ 24 min, como a Wiki). Não muda save, rede nem protocolo. Os kits dos NPCs (ADR 0160) não dependem do tempo de crescimento.

## Fica de fora (dívida)
Terra arada seca **sem planta** voltar a ser terra; **pisoteio** (cair ou pular na terra arada vira terra com chance altura − 0,5); a chance de fruto de caule por lados livres da tabela da Wiki (hoje usa `growChance` simples); tempo de fase maior que 1 sorteio por tick de `CROP_SIM_RADIUS`.
