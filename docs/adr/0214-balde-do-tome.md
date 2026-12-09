# ADR 0214 — O Tomé leva o Balde de Madeira (v0.310.0, sem mudança de mapa nem de protocolo)

**Estado:** aceita (09/12/2026); pedido do dono: "Criamos o balde de madeira. Não serve pro Tomé?" → itens 1, 2 e 4 da proposta.

## Decisão
1. **Bolsa:** `NPCS.tome.kit` ganha 1 Balde de Madeira (item 190, ADR 0205).
2. **Mão:** `npcPose` devolve `held = Item.BALDE_MADEIRA` para `work: 'inspect'`; `make-orvalis-tome-gaspar.py` copia os ícones 190 (vazio) e 191 (cheio) para a fileira de baixo do atlas do Tomé (a peça `mao_190` liga por `pose.held`; o 191 já fica no atlas para quando ele o encher).
3. **Fala:** "O balde é para o mel. Por enquanto está vazio, mas é treino."
4. Adiado: o Tomé **encher** o balde na água (`useBucket`, comportamento novo; depende de a rota passar perto de água). Sem versão nova da Costa nem protocolo novo (segue 17); servidor sem mudança de pacote além do atlas (que é do jogo).
