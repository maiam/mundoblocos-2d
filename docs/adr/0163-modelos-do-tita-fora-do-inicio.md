# ADR 0163 — Modelos 3D só do Titã fora do pacote de início (v0.254.0)

**Estado:** aceita (06/12/2026). Pedido do dono: reduzir o tamanho de início (meta de 3 MB da ADR 0013, que estava em ~4,5 MB). Não muda regra de mundo.

## Medição (build do site, `npm run build`)
`titanGame.js` 3,25 MB (667 kB com gzip) + imagens: ~4,5 MB para começar. Cerca de **2 MB de JSON** eram malhas 3D de blocos e criaturas que o Orvalis nem usa (itens por mundo, ADR 0114): Farejador 439 kB, Noz de Duna 308 + 113 kB, Cama de Junco 282 kB, tampa do baú 229 kB, Braseiro 161 + 185 kB, Escada 172 kB, Painel 83 kB, lanterna 36 kB.

## Decisão
- Esses 10 modelos saem de `render/art/titan.ts` e vão para **`render/art/titanModelos.ts`**, carregado por `import()` em `startTitan` **só quando o mundo é o Titã**.
- `titan.ts` exporta o tipo `TitaModels` e `EMPTY_TITA_MODELS` (malhas vazias). O `TitanRenderer` lê tudo por `this.tm` (`extra.models ?? EMPTY_TITA_MODELS`): no Orvalis os lotes existem vazios e nada desenha, então o resto do renderer não mudou.
- Modelo 3D novo **só do Titã** entra em `TitaModels`/`titanModelos.ts`; o que o Orvalis usa continua em `titan.ts` (portas, degraus, cadeira, baú de carvalho etc.).

## Resultado
Orvalis: JS 3,25 → **1,29 MB** (gzip 667 → 356 kB); início ~**1,9 MB** (dentro da meta). Titã: o chunk de modelos (1,97 MB, 308 kB com gzip) vem na abertura. Conferido em navegador: os dois mundos abrem sem erro e só o Titã pede `titanModelos`; 950 testes passam.

## Fica de fora
Os atlas de imagem só do Titã (~350 kB) ainda carregam no Orvalis; repartir `titanGame.js` (Three.js à parte). O build do Artifact (`inlineDynamicImports`) continua um arquivo só, parado por decisão do dono.
