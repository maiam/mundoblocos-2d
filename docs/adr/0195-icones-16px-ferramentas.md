# ADR 0195 — Ícones originais de 16 px para ferramentas, armas e arco (v0.290.0)

**Estado:** aceita (08/12/2026); decisão do dono do produto (estilo aprovado numa amostra de 4 ícones; "tudo em 16 px"). Substitui, **só para estes 13 ícones**, a preferência por 32 px da ADR 0143.

## Contexto
As artes de picareta, machado, pá, enxada, espada e clava (32 px do Drive) e o arco/flecha (16 px provisórios) pareciam de jogos diferentes: contorno grosso contra linha de 1 px, madeira laranja chapada, cabos e cabeças sem proporção fixa, silhuetas pouco legíveis (clava, enxada) e penas em xadrez na flecha.

## Decisão
- **Estilo único, original, gerado por regra** em `scripts/make-orvalis-ferramentas16.py` (nunca edite os PNGs): diagonal de 45° com a cabeça no canto superior direito; cabo de madeira igual (2 px) em todas as ferramentas; rampa de 4 tons por material (`madeira`, `tabua`, `pedra`, `cobre`, `corda`, `pena`); luz de cima à esquerda, o tom vem da vizinhança do pixel; contorno de 1 px; fio da cabeça com o tom de brilho. A Minecraft Wiki serviu só de princípio (silhueta, rampa, cabo constante); nenhuma textura foi copiada.
- 13 ícones `assets-src/titan/arte16/orvalis_<nome>_v2_16x16.png`: itens 70–77 (picareta, machado, pá, enxada × madeira/pedra), 174–175 (espadas), 177 (clava), 188 (arco), 189 (flecha). Cabeça de madeira = `tabua` (mais clara que o cabo).
- **Manifestos:** esses ids saem de `arte32/itens.json` e entram em `arte16/itens.json` (um item nunca está nas duas listas); a arte de 32 px antiga fica só como estoque em `orvalis-voxel/assets32/` (e os `Picareta/Adaga_*_Item_16px.png` do Titã seguem com o Titã, intocados).
- Removidos `make-orvalis-arco.py` e `orvalis_arco/flecha_16x16.png` (substituídos). `make-orvalis-espadas.py` segue gerando a Fogueira (176).
- Pipeline: `make-orvalis-ferramentas16.py` → `make-titan-arte32.py` (atlas ampliado 2× sem suavização) → `make-titan-item-masks.py` → `optimize-assets.py`. Ordem e tamanho do atlas de itens não mudam.

## Fora de escopo
Adaga e ferramentas do Titã (mundo à parte, ADR 0114); ferramentas de cobre do Orvalis (ainda sem item); sem mudança de regra, protocolo ou save.
