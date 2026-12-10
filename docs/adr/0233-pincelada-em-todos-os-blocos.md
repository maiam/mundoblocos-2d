# ADR 0233 — Textura pincelada em todos os blocos do Orvalis (entregas curtas, v0.330.0 em diante)

**Estado:** aceita (10/12/2026), pedido do dono ("faz textura pincelada + normal map de todos"; "entregas curtas"). Continua a ADR 0232 (grama/terra e mapa de normais). Só arte: sem mudança de mapa, save, protocolo ou servidor. O mapa de normais já nasce de **todo** tile do atlas (derivado da arte, ADR 0232), então cada bloco pincelado ganha normal sozinho.

## Técnica
`make-orvalis-blocos16.py`: `brush_idx`/`brush` fazem o fundo liso no tom mais frequente da rampa e riscos curtos (2–5 px, direção dominante horizontal) dos demais tons, com volta nas bordas; `noisy` passou a usar `brush`, então todo preenchimento por ruído do script virou pincelada. As estruturas (tijolos, juntas, sulcos da terra arada, veios, pepitas, rebites, coral) ficam por cima como estavam.

## Entregas
1. **v0.330.0 — terrenos, solo e pedra de obra:** areia, terra arada (seca/úmida, topo é sulco), caminho, terra infértil, pedra lisa, laje, argila, carvão (bloco), alga seca e o fundo dos tiles que usam `noisy` (terra de lateral, laje de face…).
2. **v0.331.0 — madeira e folhas:** lateral das toras de cerejeira e bétula em riscos verticais de fibra (`make-orvalis-toras.py`); folhas de carvalho, cerejeira e bétula com o ruído por pixel trocado por riscos de 2–4 px (`make-orvalis-folhas.py`; continuam 30 % de furos e a contagem fixa de cada tom, ADR 0174). Tábuas e topo das toras já eram faixas/anéis chapados e ficam; a tora de carvalho e o vidro não vêm de script de pincelada e ficam.
3. **v0.332.0 — abóbora, melancia e corais:** o ruído por pixel dessas texturas virou `stroke_field` (riscos de 2–6 px no sentido do padrão: gomos e listras na vertical, línguas do coral de fogo na vertical, anéis do chifre na horizontal). Fornalha, minérios, blocos de metal/bruto, tijolos e portas já são estrutura desenhada (juntas, veios, pepitas, rebites) sobre fundo chapado ou sobre o Pedregulho e **ficam como estão**; o coral de tubo, cérebro e bolha também (formas, não ruído).

## Entrega 4 — Pedregulho (v0.334.0, autorizada pelo dono)
O dono liberou a pincelada do Pedregulho: `pedregulho()` em `make-orvalis-blocos16.py` mantém os 4 tons da arte dele e pincela (fundo liso + riscos), gera `orvalis_pedra_lateral/topo_v2_16x16.png` no pacote Krita (precedência sobre o `orvalis_pedra_bruta_v2_32x32.png`, que fica sem uso) e os minérios e blocos brutos passam a usá-lo de fundo (sem pedra diferente por baixo).

## Entrega 5 — lateral da tora de carvalho (v0.335.0, pedido do dono)
`make-orvalis-toras.py` ganhou `carvalho`: a lateral (`orvalis_tora_carvalho_v2_16x16.png`) é refeita no mesmo método da cerejeira e da bétula (colunas alternadas + riscos verticais, 4 tons do carvalho original); o topo do carvalho segue a arte original.

## Fora do escopo (superado pela entrega 4)
O **Pedregulho** (tile `orvalis/pedra`, bloco 92) é arte do dono (ADR 0200) e **não é refeito**; os minérios o usam de fundo. O Titã segue com a arte dele.
