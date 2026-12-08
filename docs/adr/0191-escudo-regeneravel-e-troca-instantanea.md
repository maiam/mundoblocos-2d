# ADR 0191 — Escudo regenerável e troca instantânea de arma (F4, v0.286.0)

**Estado:** aceita (08/12/2026), valores aprovados pelo dono. *Nota ADR 0116:* a Wiki só tem escudo de bloqueio e nenhum dos dois recursos; é **afastamento deliberado** do dono (combate estilo Fortnite).

## Decisão
- **Escudo (`titan/vitals.ts`):** `SHIELD_MAX` 10, `SHIELD_DELAY_S` 5, `SHIELD_REGEN_PER_S` 2; todo jogador tem, sem item. `hurt` absorve o dano no escudo antes da vida (devolve o absorvido) e zera a espera, mesmo se tudo for absorvido; `damage` (inanição, afogamento) o ignora. Regenera sem depender da fome. Renascer = cheio.
- **Só de execução:** `shield`/`shieldTimer` ficam em `PlayerVitals`, fora do save e da rede (o aparelho já é o dono da vida e informa `v` à sala). **Protocolo segue 15** (a proposta previa o 16; não foi preciso).
- **Interface:** barra azul fina acima da vida (`.titan-shield`); dano todo absorvido = flash azul e tremor menor.
- **Troca de arma:** `EQUIP_DOWN_S` 0,04 + `EQUIP_UP_S` 0,06 (era 0,12 + 0,15), profundidade 0,4; a pausa de golpe é por tempo desde o último golpe, então a troca não vira atalho de combo.

## Fora desta entrega
Escudo por item/nível, escudo de bloqueio da Wiki, regeneração diferente por situação.

## Dependência
Nenhuma no servidor (sem mudança de protocolo).
