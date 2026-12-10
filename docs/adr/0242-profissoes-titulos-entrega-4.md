# ADR 0242 — Profissões e títulos (entrega 4, v0.346.0)

**Estado:** aceita (10/12/2026). Fecha o plano do ADR 0239 ("profissões depois"; "Pode seguir pra próxima entrega"). Regra original do Orvalis, sem equivalente na Wiki; **só título e prestígio, sem bônus de jogo** (nada que mude balanceamento sem nova aprovação).

## Decisão
- **Quatro profissões derivadas dos contadores da ficha** (`HeroStats`): Mineração (`ores`), Colheita (`crops`), Pesca (`fish`), Combate (`kills`). Nada novo no save nem na rede: o título é função pura da contagem (`rankIndex`/`titleOf`/`toNextRank`, tabela `PROFESSIONS`, único lugar dos números: 5 títulos por profissão, a partir de 0/10/40/120/300 ações; Pesca 0/5/25/80/200).
- **Aviso:** `awardXp` empurra `{ t: 'title', label }` em `heroFx` ao cruzar um título (mesmo no nível máximo); a interface mostra "Novo título: …"; `heroEventsFromWire` valida o evento novo (clientes antigos o ignoram, por isso o protocolo segue 20).
- **Ficha:** a coluna de estatísticas mostra "Profissão · Título" e o dica de quanto falta para o próximo.
- **Fora desta entrega (decisão):** nível dos mobs (mexe em dano/recompensa, regra de combate que pede proposta própria pela ADR 0116) e bônus por profissão.
