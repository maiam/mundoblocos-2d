# ADR 0258 — Gato: teleporte, presente ao acordar e dono persistente na sala (v0.365.0)

**Estado:** aceita (11/12/2026), aprovada pelo dono ("Sim, sim, sim, sim" aos itens deixados pela ADR 0257). Sem mudança de protocolo (25); o servidor precisa do pacote novo.

- **Wiki (Cat):** o gato domesticado teleporta até o dono quando está a mais de 12 blocos (sentado não); ao acordar, gatos domesticados por perto deixam um presente; o gato procura a cama.
- **Teleporte:** em `stepCritter`, se o dono está a mais de `TAME.follow` (12 m) e o gato não está sentado, ele aparece a ~2,5 m do dono num chão livre (`findCritterSpot`, `TAME.teleportTries`). O gato domesticado **sempre simula** (jogo e sala), senão nunca voltaria de longe.
- **Presente (cama):** ao dormir (`useBed`, ou todos deitados na sala), cada gato do dono a até `CAT_GIFT.range` (10 m) da cama deixa um presente com chance 0,7 (`catGifts`; solta no chão como `presente:<gato>:<dia>`): Fio (peso 5), Pena (3) ou Couro (2), em `CAT_GIFT`. Números só lá; o gato não escolhe leito próprio (adaptação: a cama do dono é a referência).
- **Persistência na sala:** o dono do gato é o **nome do jogador em minúsculas** (a mesma chave de `SavedPlayer`), não mais o id da conexão; `FaunaData.o` guarda `1` (solo, `'eu'`) ou o nome. O gato domesticado vai ao snapshot da sala com o resto da fauna (`headerOf`) e **não vira selvagem quando o dono sai**: fica parado até ele voltar (sem dono presente não segue ninguém). Substitui a regra da ADR 0257 de que o gato volta a ser selvagem.
- **Segue fora:** reprodução do gato e escolher onde dormir.
