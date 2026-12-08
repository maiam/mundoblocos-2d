# ADR 0187 — Camas e baús de cerejeira e bétula (v0.282.0)

**Estado:** aceita (08/12/2026). Pedido do dono: após aprovar a arte das camas ("Pode seguir"), levar as camas às madeiras cerejeira e bétula e fazer também o baú nessas madeiras. *Nota ADR 0116:* a Wiki só varia a cama pela cor da lã e o baú pela madeira (o baú comum é só de carvalho nos espelhos usados); as variantes seguem o padrão já aprovado das famílias de madeira do Orvalis (lajes, degraus, cercas, portas: ADR 0139–0141), com a receita igual à de carvalho trocando a tábua.

## Decisão
- **Ids:** camas de cerejeira 446–461 e de bétula 462–477 (`OBED_CHERRY`/`OBED_BIRCH`, 16 ids cada: cor × 8 + cabeceira × 4 + giro); baús de cerejeira 478–481 e de bétula 482–485 (`OCHEST_CHERRY`/`OCHEST_BIRCH`, giro no id); `T_MAX` = 485. O carvalho mantém 426–445. Pergunte `bedWood`/`chestWood` (0 carvalho, 1 cerejeira, 2 bétula; −1 no Titã) e `isOrvalisBed`/`isOrvalisChest`, que cobrem as três madeiras; `bedFootId/bedHeadId(giro, cor, madeira)` e `orvalisChestId(giro, madeira)`.
- **Itens 182–187:** Cama de Palha/Branca de Cerejeira (182–183), de Bétula (184–185), Baú de Cerejeira (186) e de Bétula (187); `bedItemOf(madeira, cor)` e `ORVALIS_CHEST_ITEMS`; quebrar devolve a peça da mesma madeira e cor; **atlas de itens 4 × 47 (188 células): item novo é o 188**.
- **Receitas** (Mesa de Carpintaria, só Orvalis): as mesmas do carvalho com a tábua da madeira — cama branca = 3 Lã + 3 tábuas, cama de palha = 3 Trigo + 3 tábuas, baú = 8 tábuas.
- **Arte e modelos:** camas pelo atlas 64 × 144 do ADR 0185 (linha = madeira) com seis kinds (`ORVALIS_BED_KINDS`, índice madeira × 2 + cor); baús pelo atlas `orvalis-bau.webp` de **80 × 48** (3 linhas de 16 px; `scripts/make-orvalis-bau.py` recolore a paleta do carvalho com a das tábuas v2) e kinds `bauO`/`bauC`/`bauB`, cada um com a malha da tampa à parte (`LID_OF` no renderer; `lidIndex` guarda a malha da tampa, não mais um booleano). Dureza, som, 27 espaços, giro e colisão iguais ao carvalho.
- Sem mudança de save (ids ≤ `T_MAX`), de protocolo ou de gerador.

## Dependência
O pacote da sala (`npm run build:net` + `sync-net` no `orvalis-servidor`) precisa ser regenerado para o servidor aceitar os ids novos (`T_MAX`); não muda `TITAN_PROTOCOL_VERSION`.
