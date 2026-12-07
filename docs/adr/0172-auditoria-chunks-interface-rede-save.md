# ADR 0172 — Auditoria da Wiki: chunks, interface, multiplayer e salvamento (v0.266.0)

**Estado:** aceita (07/12/2026), aprovação delegada pelo dono. Fonte: Minecraft Wiki ("Chunk", "Options", "Controls", "Multiplayer", "Level format"); leitura parcial — o que não foi confirmado fica **a confirmar**. Nenhuma regra muda: sem alteração de código, save ou protocolo.

| # | Wiki | Orvalis / Titã | Decisão |
|---|---|---|---|
| 8 Chunks | chunk 16 × 16 colunas, seção 16 blocos de altura; distância de renderização e de simulação configuráveis (padrões 12 e 10 chunks, a confirmar) | chunk 16 × 16, seção 16³ (`volume.ts`, `sections.ts`); desenho 64 m (`RANGE`), simulação 56 m (animais, plantas, folhas); mundo de 128 × 128 e dispositivo móvel justificam alcance menor | adaptação mantida (custo em celular) |
| 28 Interface | quebrar = segurar o botão; colocar/usar = clicar; alcance 4,5 (ADR 0166); sem vista isométrica | toque curto coloca, segurar quebra (ADR 0042/0055), mira no ponto do dedo, alcance `BLOCK_REACH` 4,5, vista isométrica própria (`iso.ts`) | adaptação para toque mantida; alcance já alinhado (ADR 0166) |
| 29 Multiplayer | servidor autoritativo; o cliente só envia entradas e o servidor valida | `TitanRoom` valida tudo (`applied`, pausa de golpe, `boatFits`, velocidade máxima); o aparelho espelha; protocolo versionado (`TITAN_PROTOCOL_VERSION`) | conforme |
| 30 Salvamento | mundo por chunks (região) + `level.dat` com dados do jogador | um arquivo por mundo em IndexedDB (`TITAN_SAVE_VERSION` 8): só as edições sobre o gerador puro + inventário e estado; campo novo é opcional e migra por seção | adaptação mantida (o gerador é a fonte do terreno não editado) |

## Dívidas
- Confirmar os padrões de distância de renderização/simulação na Wiki.
- Salvamento: sem chunks nem região por arquivo; suficiente enquanto o mundo é 128 × 128.
