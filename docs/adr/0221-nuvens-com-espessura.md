# ADR 0221 — Nuvens com espessura (v0.317.0, só visual)

**Estado:** aceita (09/12/2026); continuação da ADR 0220 ("próximos passos"). Wiki "Clouds": camada de 4 blocos de altura.

## Decisão
`CloudLayer` passa a ser um `Group` com 3 planos (`LAYERS`: Y +0, +1,3 e +2,6 sobre `CLOUD_Y`, tons 0,78 / 0,9 / 1) que compartilham máscara, deriva e cor; a barriga fica mais escura e o topo claro, dando volume sem geometria nova. Uniform `uTone` por camada. Fora do escopo e **à espera de aprovação (ADR 0116)**: relâmpago (regra de clima), sombra de nuvem no terreno (luz) e o céu novo no Titã (você escolheu "só Orvalis").
