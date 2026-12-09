# ADR 0212 — A vila adota obras de arquivos antigos (v0.308.0, sem mudança de protocolo nem de versão do mapa)

**Estado:** aceita (09/12/2026); pendência do ADR 0210 ("obras antigas fora da lista do Tomé").

## Decisão
1. `TitanVolume.editedOverAir()` lista as células editadas onde o gerador tem ar; `VillageWatch.adopt` as registra (só construção dentro da vila, nunca porta/portão/alçapão — os NPCs os abrem e fecham).
2. O snapshot da sala passa a gravar `villa` sempre que há vila (mesmo vazio): **presença = registro ativo**. Só um arquivo **sem** o campo (anterior à v0.305.0) dispara a adoção no `restore`.
3. Conservador: bloco posto no lugar de outro do mapa (ex.: substituir parede) não é adotado.
4. Aviso atrás de parede: já coberto pelo planejamento do ADR 0211 (`planErrand` usa as trilhas se a reta está bloqueada); sem nó útil, segue a reta com a desistência por tempo.

## Consequências
Arquivos antigos passam a ter as obras de jogador desfeitas pelo Tomé na vila. Servidor com pacote novo.
