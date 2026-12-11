# ADR 0256 — Carnes assadas de hiena e de tubarão; fauna não abre portas (v0.363.0)

**Estado:** aceita (11/12/2026). Decisões do dono: "Fauna não abre portas. O resto segue recomendado."

## Decisão
- **Fauna não abre portas (fica como está):** esquilo e gato só entram em casas por porta que um NPC deixou aberta; nada de sincronizar portas para a fauna. Fecha a pendência da ADR 0255.
- **Assar (Wiki, "Smelting": carne crua na Fornalha, 10 s, como as demais carnes):** receitas `assar-hiena` e `assar-tubarao` (estação `furnace`, `world: 'orvalis'`, 1 crua → 1 assada). Itens **256** (Carne de Hiena Assada: fome 8, saturação 12,8, como a carne de porco assada) e **257** (Carne de Tubarão Assada: fome 6, saturação 9,6, como o salmão assado). Ícones 16 px por `make-orvalis-itens16.py` (`carne('carneHA'|'carneTA')`).
- **Atlas de itens 4 × 65** (260 células, 128 × 2080): `ITEM_ROWS` 65, CSS `* 65`, `make-titan-arte32.py`. **Item novo é o 258 e cabe até o 260.**
- Protocolo segue 24 (sem mensagem nova); o servidor precisa do pacote novo (receitas/itens).

## Pendências
Gato domesticável (peixe cru, cama, presente) e tubarão só no mar seguem **fora** até nova proposta (ADR 0116).
