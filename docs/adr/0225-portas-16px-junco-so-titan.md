# ADR 0225 — Portas de madeira em 16 px e junco só no Titã (v0.321.0, Costa v113)

**Estado:** aceita (09/12/2026), decisão do dono: "artes das portas e alçapões no estilo 16 px de todas; o junco é produto do Titã e precisa sair do mundo principal". Sem mudança de protocolo nem de save; o servidor precisa do pacote novo (o gerador da Costa roda lá).

## Arte
`scripts/make-orvalis-porta-madeira.py` agora **desenha** a arte (sem arquivos de entrada): porta de **16 × 32 px** (1 × 2 m, 16 px por metro como os blocos; antes era 16 × 16 esticado em y), borda de 3 px com dobradiças de ferro, alçapão de 16 × 16 com travessas e argola. Cores = as das tábuas v2. Saída `titan-porta-madeira.webp` (192 × 32, tiles de 16 × 32) e `.json`; o renderer não muda (UV no JSON). Ícones dos itens 168–173 seguem em `arte16` (ADR 0198).

## Junco só no Titã
- **Vazamento achado:** `buildingBlockAt` (`orvalis/casas.ts`) omitia a família e as casas da Aldeia da Costa nasciam com a **Porta de Junco**. Agora a família é parâmetro: **Costa v113 em diante = carvalho**; v102–v112 mantêm a de junco (partida antiga continua na versão dela; `restore` migra a sala para a v113).
- Os atlas só do Titã (junco, porta de junco, junco de vidro, cultivo, Marco/Painel, Noz, Farejador) passam por `onlyTita` em `titanGame.ts`: o Orvalis não os baixa.
- Já estava separado (ADR 0114): itens 1–41, receitas e blocos < 90.

## Pendente
Aceite no aparelho; o servidor `orvalis-servidor` precisa de `build:net` + `sync-net` (Costa v113).
