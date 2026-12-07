# Piloto GSD: Studio → textura do Orvalis

Aplicação local de uma revisão aprovada do Studio, opaca, 32 × 32 e com um
quadro, apenas em `orvalis/pedra-topo` ou `orvalis/areia`. Não registra itens,
muda IDs, reordena o atlas nem publica. A arte de exemplo é apenas de teste.

1. No Studio de teste, abra `?gameExport=demo`. Aprove a revisão na Biblioteca
   e baixe **Exportar topo da pedra para o Orvalis (piloto)** ou
   **Exportar areia para o Orvalis (piloto)**.
2. No jogo, em branch local de teste com Pillow, rode
   `python3 scripts/import-studio-texture.py /caminho/arquivo.orvalis-texture.json`.
   A prévia não escreve e mostra índice e fontes anterior, proposta e efetiva.
3. **Pedra:** revise a prévia e repita com `--apply PLAN_ID`.
   **Areia:** enquanto a fonte Krita tiver prioridade, a prévia fica bloqueada
   e uma tentativa de aplicação não altera nada. Para testar a de 32 px,
   gere uma nova prévia com `--prefer-32` e reaplique com os dois parâmetros
   `--prefer-32 --apply PLAN_ID`. A escolha fica registrada para aquele tile
   no manifesto de 32 px. Não apaga nem reescreve o PNG ou manifesto de 16 px.
4. Confira o diff. A atualização acrescenta um PNG identificado por conteúdo,
   altera só a chave do alvo no manifesto de 32 px e recorta a célula gerada
   (com borda) para cada atlas de terreno 32/16/8. Nenhuma célula vizinha é
   reprocessada no arquivo final. Reaplicar o mesmo pacote com um novo plano
   não muda o checkout.
5. Rode `npm run dev` e abra `?mundo=orvalis3d&cena=texturas`.

O JSON `orvalis-game-texture` v1 contém referência à revisão, destino fixo,
PNG em Base64 e SHA-256. Hashes detectam divergências, não são assinaturas.
A regra global 16/32 não muda; `prefer32` vale só para a chave marcada no
atlas de terreno. A hotbar, ícones e máscaras de item, consumidor de animação,
servidor e publicação remota ficam fora do piloto.
