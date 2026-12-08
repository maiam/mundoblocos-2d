# ADR 0180 — Mesa de Carpintaria v2 (v0.275.0)

**Estado:** aceita (08/12/2026). Pedido do dono: nova textura 16 × 16 da Mesa de Carpintaria com detalhes que a identifiquem; 3 versões mostradas, **a C foi a escolhida**.

## Desenho
`scripts/make-orvalis-mesa.py` (determinístico, `--out DIR`): paleta da tábua v2 de carvalho (ADR 0179) + cinza-metal. **Topo:** faixas de tábua com **morsa de metal** no canto, **régua gravada** e um lápis. **Lateral e frente:** tampo de 3 linhas, pernas nas bordas e **painel de ferramentas com furos** (lateral: serra e caixinha; frente: chave, martelo e plaina). Sem ruído por pixel.

## Onde entra
`mesa-topo`, `mesa-lateral` e `mesa-frente` no manifesto do pacote Krita (precedência sobre a arte do catálogo e do Drive); a base continua sendo `tabua-carvalho` (`BLOCK_TILES`/`tileForFace` não mudam). O ícone `mesa_de_carpintaria` e o atlas de itens regeneram pelo pipeline: `make-orvalis-mesa.py` → `make-orvalis-voxel-arte.py` → `make-titan-atlas32.py` → `make-titan-arte32.py`. Nenhum id, save ou protocolo muda. As versões A e B ficaram só como prévia.
