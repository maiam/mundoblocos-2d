# ADR 0219 — Fonte infinita da água (v0.315.0, sem mudança de save nem de protocolo)

**Estado:** aceita (09/12/2026); ciclo da ADR 0116 ("Aprovo" à proposta A2). Wiki "Water": célula de fluxo com 2 ou mais fontes vizinhas na horizontal e apoio (sólido ou fonte) embaixo vira fonte; a regra `water_source_conversion` a desliga.

## Decisão
`titan/water.ts` (`evaluate`): `WATER_SOURCE_CONVERSION` (true) e `SOURCES_TO_CONVERT` (2); a célula que receberia água (ou já a tem em fluxo) vira fonte se cumpre a regra, sem passar pelo nível. Efeito: o buraco de um lago raspado se refaz como fonte e duas fontes com um espaço entre elas o enchem. A segunda regra da Wiki (fonte vizinha + fonte acima) fica de fora. Sem mudança de save, protocolo ou Costa; o servidor precisa do pacote novo.
