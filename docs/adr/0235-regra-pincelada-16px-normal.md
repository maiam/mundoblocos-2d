# ADR 0235 — Regra: textura pincelada de 16 px com mapa de normais (v0.336.0 em diante)

**Estado:** aceita (10/12/2026), decisão do dono ("manter como regra a textura pincelada com 16 px com normal map quando aplicável; refaz o que não estiver na regra"). Consolida as ADR 0200, 0232 e 0233.

## Regra
Toda textura de **bloco do Orvalis** é: **16 × 16 px**, **pincelada** (fundo liso no tom dominante + riscos curtos de 2–5 px dos demais tons; `brush`/`brush_idx`/`noisy`/`riscos`/`stroke_field` de `make-orvalis-blocos16.py`, ou o equivalente no script próprio da arte), com a estrutura desenhada (juntas, veios, rebites, formas) por cima, e **com mapa de normais** (`titan-normais-32px.webp`, derivado sozinho de todo tile do atlas por `make-titan-atlas32.py`; nunca pintado à mão). "Quando aplicável": estrutura que é forma (grade do coral de tubo, sulcos do coral-cérebro, vidro translúcido, vãos) mantém a forma e só ganha a pincelada onde há preenchimento.
Fora da regra, por decisão: o Titã (arte própria, 32 px), itens, criaturas, NPCs, céu.

## Auditoria e entregas (uma por PR)
1. **v0.336.0 — tijolos, fornalha, metais, bolha:** tijolo de pedra e tijolo de barro com riscos dentro de cada tijolo (`riscos`), pedras da fornalha com riscos dentro de cada pedra (`cobble`), blocos de metal com o miolo pincelado (rebites e brilho por cima), fundo do coral-bolha pincelado.
2. **v0.337.0 — tábuas, lajes de madeira e mesa:** os traços de veio viraram 4 riscos de pincelada de 2–5 px por tábua (`make-orvalis-tabuas.py`; laje, degrau e cerca derivam da mesma tábua); a mesa de carpintaria ganhou `riscar` no topo e no corpo (`make-orvalis-mesa.py`). O **vidro** não se aplica (miolo transparente, só moldura e reflexos): fica como está, com normal derivada do atlas.
3. **Seguintes:** vidro (sem mudança) e coral de tubo/cérebro (se houver preenchimento); portas e alçapões (`make-orvalis-porta-madeira.py`); baú e cama (atlas próprios). Cada uma entra aqui quando feita.
