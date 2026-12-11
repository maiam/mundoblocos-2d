import type { Inventory } from './inventory';
import { awardCraft, type HeroHolder } from './progress';
import { Item } from './items';

/**
 * Catálogo de receitas do Titã (ADR 0045). **Uma fonte só**: os cartões do livro de receitas, a validação, o consumo e a grade 2 × 2 leem daqui.
 * Sem DOM. Cada receita tem estação (`personal` = fabricação pessoal 2 × 2 na mochila; `workbench` = Mesa de Trabalho) e é fabricada por inteiro ou nada
 * (`craft`: confere estação e ingredientes, calcula a capacidade **depois** dos débitos e aplica consumo e resultado numa operação só).
 * A Laje de Rocha (3 blocos → 6 lajes, mesa) entrou na segunda entrega (ADR 0046), depois do aceite da mesa.
 */
export type Station = 'personal' | 'workbench' | 'brazier' | 'furnace';
export interface Stackable { item: number; count: number }
/** Grupo do livro de receitas (faixa da esquerda): pelo tipo do item fabricado. */
export type Group = 'construcao' | 'utilidades' | 'materiais' | 'ferramentas';
export const GROUP_NAMES: Record<Group, string> = { construcao: 'Construção', utilidades: 'Utilidades', materiais: 'Materiais', ferramentas: 'Ferramentas' };
/** `world`: a receita só existe nesse mundo voxel (ausente = Titã). O livro de receitas mostra só as do mundo aberto (ADR 0107). */
export interface Recipe { id: string; name: string; group: Group; result: Stackable; ingredients: readonly Stackable[]; station: Station; world?: 'orvalis' }

export const RECIPES: readonly Recipe[] = [
  { id: 'mesa', name: 'Mesa de Trabalho', group: 'utilidades', result: { item: Item.WORKBENCH, count: 1 }, ingredients: [{ item: Item.DARK_ROCK, count: 4 }], station: 'personal' },
  { id: 'lente', name: 'Lente de Gelo', group: 'materiais', result: { item: Item.ICE_LENS, count: 1 }, ingredients: [{ item: Item.FROST_SHARD, count: 1 }], station: 'workbench' },
  { id: 'lanterna', name: 'Lanterna da Margem', group: 'utilidades', result: { item: Item.LANTERN, count: 1 }, ingredients: [{ item: Item.ROCK_SHARD, count: 2 }, { item: Item.ICE_LENS, count: 1 }, { item: Item.EMBER, count: 1 }], station: 'workbench' },
  { id: 'marco', name: 'Marco de Margem', group: 'construcao', result: { item: Item.MARCO, count: 1 }, ingredients: [{ item: Item.ROCK_SHARD, count: 1 }, { item: Item.GLASS_REED, count: 1 }], station: 'workbench' },
  { id: 'painel', name: 'Painel de Junco', group: 'construcao', result: { item: Item.PAINEL, count: 2 }, ingredients: [{ item: Item.GLASS_REED, count: 2 }, { item: Item.DARK_ROCK, count: 1 }], station: 'workbench' },
  { id: 'laje', name: 'Laje de Rocha', group: 'construcao', result: { item: Item.SLAB, count: 6 }, ingredients: [{ item: Item.DARK_ROCK, count: 3 }], station: 'workbench' },
  { id: 'picareta-rocha', name: 'Picareta de Rocha', group: 'ferramentas', result: { item: Item.STONE_PICK, count: 1 }, ingredients: [{ item: Item.ROCK_SHARD, count: 3 }, { item: Item.DRY_REED, count: 2 }], station: 'workbench' },
  { id: 'braseiro', name: 'Braseiro de Rocha', group: 'utilidades', result: { item: Item.BRAZIER, count: 1 }, ingredients: [{ item: Item.DARK_ROCK, count: 4 }], station: 'workbench' },
  { id: 'revestimento', name: 'Revestimento de Carapaça', group: 'construcao', result: { item: Item.CARAPACE, count: 2 }, ingredients: [{ item: Item.PLATE, count: 1 }, { item: Item.DARK_ROCK, count: 1 }], station: 'workbench' },
  { id: 'lingote-cobre', name: 'Lingote de Cobre de Duna', group: 'materiais', result: { item: Item.COPPER_INGOT, count: 1 }, ingredients: [{ item: Item.COPPER_SHARD, count: 2 }], station: 'brazier' },
  { id: 'bloco-junco', name: 'Bloco de Junco', group: 'construcao', result: { item: Item.BLOCO_JUNCO, count: 1 }, ingredients: [{ item: Item.DRY_REED, count: 6 }], station: 'workbench' },
  { id: 'laje-junco', name: 'Laje de Junco', group: 'construcao', result: { item: Item.LAJE_JUNCO, count: 6 }, ingredients: [{ item: Item.BLOCO_JUNCO, count: 3 }], station: 'workbench' },
  { id: 'degrau-junco', name: 'Degrau de Junco', group: 'construcao', result: { item: Item.DEGRAU_JUNCO, count: 4 }, ingredients: [{ item: Item.BLOCO_JUNCO, count: 3 }], station: 'workbench' },
  { id: 'cadeira-junco', name: 'Cadeira de Junco', group: 'construcao', result: { item: Item.CADEIRA_JUNCO, count: 1 }, ingredients: [{ item: Item.DRY_REED, count: 3 }, { item: Item.ESTEIRA, count: 1 }], station: 'workbench' },
  { id: 'porta-junco', name: 'Porta de Junco', group: 'construcao', result: { item: Item.PORTA_JUNCO, count: 1 }, ingredients: [{ item: Item.BLOCO_JUNCO, count: 3 }], station: 'workbench' }, // provisória (ADR 0102): pede calibragem em jogo
  { id: 'balde', name: 'Balde de Cobre', group: 'ferramentas', result: { item: Item.BALDE, count: 1 }, ingredients: [{ item: Item.COPPER_INGOT, count: 3 }], station: 'workbench' },
  { id: 'cama', name: 'Cama de Junco', group: 'construcao', result: { item: Item.CAMA, count: 1 }, ingredients: [{ item: Item.DARK_ROCK, count: 3 }, { item: Item.ESTEIRA, count: 2 }], station: 'workbench' },
  { id: 'bau', name: 'Baú de Rocha e Junco', group: 'construcao', result: { item: Item.BAU, count: 1 }, ingredients: [{ item: Item.DARK_ROCK, count: 4 }, { item: Item.ESTEIRA, count: 1 }], station: 'workbench' },
  { id: 'escada', name: 'Escada de Junco', group: 'construcao', result: { item: Item.ESCADA, count: 3 }, ingredients: [{ item: Item.DRY_REED, count: 4 }], station: 'workbench' },
  { id: 'esteira', name: 'Esteira de Junco', group: 'construcao', result: { item: Item.ESTEIRA, count: 1 }, ingredients: [{ item: Item.DRY_REED, count: 3 }], station: 'workbench' },
  { id: 'noz-torrada', name: 'Noz Torrada', group: 'materiais', result: { item: Item.NOZ_TORRADA, count: 1 }, ingredients: [{ item: Item.NOZ, count: 1 }], station: 'brazier' },
  { id: 'carne-assada', name: 'Carne Assada de Farejador', group: 'materiais', result: { item: Item.COOKED_MEAT, count: 1 }, ingredients: [{ item: Item.RAW_MEAT, count: 1 }], station: 'brazier' },
  { id: 'picareta-cobre', name: 'Picareta de Cobre', group: 'ferramentas', result: { item: Item.COPPER_PICK, count: 1 }, ingredients: [{ item: Item.COPPER_INGOT, count: 3 }, { item: Item.DRY_REED, count: 2 }], station: 'workbench' },
  { id: 'adaga-rocha', name: 'Adaga de Rocha', group: 'ferramentas', result: { item: Item.STONE_DAGGER, count: 1 }, ingredients: [{ item: Item.ROCK_SHARD, count: 1 }, { item: Item.DRY_REED, count: 1 }], station: 'workbench' },
  { id: 'adaga-cobre', name: 'Adaga de Cobre', group: 'ferramentas', result: { item: Item.COPPER_DAGGER, count: 1 }, ingredients: [{ item: Item.COPPER_INGOT, count: 1 }, { item: Item.DRY_REED, count: 1 }], station: 'workbench' },
  { id: 'ambar-compactado', name: 'Bloco de Âmbar Compactado', group: 'construcao', result: { item: Item.EMBER_BLOCK, count: 1 }, ingredients: [{ item: Item.EMBER, count: 9 }], station: 'workbench' },
  { id: 'ambar-desmontar', name: 'Desmontar Bloco de Âmbar', group: 'materiais', result: { item: Item.EMBER, count: 9 }, ingredients: [{ item: Item.EMBER_BLOCK, count: 1 }], station: 'workbench' },
  // Madeira básica do Orvalis em voxel (ADR 0107): regras do Minecraft (1 tora → 4 tábuas; 2 tábuas → 4 hastes; 4 tábuas → mesa), uma receita por madeira (o catálogo não tem "qualquer tábua")
  { id: 'tabuas-carvalho', name: 'Tábuas de Carvalho', group: 'construcao', result: { item: Item.TABUA_CARVALHO, count: 4 }, ingredients: [{ item: Item.LOG_OAK, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'tabuas-cerejeira', name: 'Tábuas de Cerejeira', group: 'construcao', result: { item: Item.TABUA_CEREJEIRA, count: 4 }, ingredients: [{ item: Item.LOG_CHERRY, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'tabuas-betula', name: 'Tábuas de Bétula', group: 'construcao', result: { item: Item.TABUA_BETULA, count: 4 }, ingredients: [{ item: Item.LOG_BIRCH, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'hastes-carvalho', name: 'Hastes de Madeira (tábuas de carvalho)', group: 'materiais', result: { item: Item.HASTE, count: 4 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 2 }], station: 'personal', world: 'orvalis' },
  { id: 'hastes-cerejeira', name: 'Hastes de Madeira (tábuas de cerejeira)', group: 'materiais', result: { item: Item.HASTE, count: 4 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 2 }], station: 'personal', world: 'orvalis' },
  { id: 'hastes-betula', name: 'Hastes de Madeira (tábuas de bétula)', group: 'materiais', result: { item: Item.HASTE, count: 4 }, ingredients: [{ item: Item.TABUA_BETULA, count: 2 }], station: 'personal', world: 'orvalis' },
  { id: 'mesa-carpintaria-carvalho', name: 'Mesa de Carpintaria (tábuas de carvalho)', group: 'utilidades', result: { item: Item.MESA_CARPINTARIA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 4 }], station: 'personal', world: 'orvalis' },
  { id: 'mesa-carpintaria-cerejeira', name: 'Mesa de Carpintaria (tábuas de cerejeira)', group: 'utilidades', result: { item: Item.MESA_CARPINTARIA, count: 1 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 4 }], station: 'personal', world: 'orvalis' },
  { id: 'mesa-carpintaria-betula', name: 'Mesa de Carpintaria (tábuas de bétula)', group: 'utilidades', result: { item: Item.MESA_CARPINTARIA, count: 1 }, ingredients: [{ item: Item.TABUA_BETULA, count: 4 }], station: 'personal', world: 'orvalis' },
  // Pedra de obra do Orvalis em voxel (ADR 0108), na Mesa de Carpintaria (a fundição em Braseiro ainda não existe no Orvalis: o polimento é provisório)
  { id: 'pedra-lisa', name: 'Pedra Lisa', group: 'construcao', result: { item: Item.PEDRA_LISA, count: 1 }, ingredients: [{ item: Item.STONE, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'tijolo-pedra', name: 'Tijolo de Pedra', group: 'construcao', result: { item: Item.TIJOLO_PEDRA, count: 4 }, ingredients: [{ item: Item.STONE, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'degrau-pedra', name: 'Degrau de Pedra', group: 'construcao', result: { item: Item.DEGRAU_PEDRA, count: 4 }, ingredients: [{ item: Item.PEDRA_LISA, count: 6 }], station: 'workbench', world: 'orvalis' },
  { id: 'mureta-pedra', name: 'Mureta de Pedra', group: 'construcao', result: { item: Item.MURETA_PEDRA, count: 6 }, ingredients: [{ item: Item.PEDRA_LISA, count: 6 }], station: 'workbench', world: 'orvalis' },
  // Solo e cerâmica do Orvalis em voxel (ADR 0111): receitas PROVISÓRIAS até existirem a água do cultivo (E5), a argila no terreno e a fundição; terra arada e caminho agora vêm da enxada e da pá (ADR 0112)
  { id: 'terra-infertil', name: 'Terra Infértil', group: 'construcao', result: { item: Item.TERRA_INFERTIL, count: 2 }, ingredients: [{ item: Item.DIRT, count: 1 }, { item: Item.BEACH, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'bola-argila', name: 'Bola de Argila', group: 'materiais', result: { item: Item.BOLA_ARGILA, count: 2 }, ingredients: [{ item: Item.DIRT, count: 2 }, { item: Item.BEACH, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'cama-branca', name: 'Cama Branca', group: 'utilidades', result: { item: Item.CAMA_BRANCA, count: 1 }, ingredients: [{ item: Item.LA, count: 3 }, { item: Item.TABUA_CARVALHO, count: 3 }], station: 'workbench', world: 'orvalis' }, // Wiki (espelhos): 3 lãs + 3 tábuas (ADR 0153)
  { id: 'cama-palha', name: 'Cama de Palha', group: 'utilidades', result: { item: Item.CAMA_PALHA, count: 1 }, ingredients: [{ item: Item.TRIGO, count: 3 }, { item: Item.TABUA_CARVALHO, count: 3 }], station: 'workbench', world: 'orvalis' }, // a palha não tem lã: 3 trigos no lugar (ADR 0153)
  { id: 'bau-carvalho', name: 'Baú de Carvalho', group: 'utilidades', result: { item: Item.BAU_CARVALHO, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 8 }], station: 'workbench', world: 'orvalis' }, // Wiki (espelhos): 8 tábuas de carvalho na Mesa (ADR 0158)
  { id: 'cama-branca-cerejeira', name: 'Cama Branca de Cerejeira', group: 'utilidades', result: { item: Item.CAMA_BRANCA_CEREJEIRA, count: 1 }, ingredients: [{ item: Item.LA, count: 3 }, { item: Item.TABUA_CEREJEIRA, count: 3 }], station: 'workbench', world: 'orvalis' }, // ADR 0187: a mesma receita da cama de carvalho com a tábua da madeira
  { id: 'cama-palha-cerejeira', name: 'Cama de Palha de Cerejeira', group: 'utilidades', result: { item: Item.CAMA_PALHA_CEREJEIRA, count: 1 }, ingredients: [{ item: Item.TRIGO, count: 3 }, { item: Item.TABUA_CEREJEIRA, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'bau-cerejeira', name: 'Baú de Cerejeira', group: 'utilidades', result: { item: Item.BAU_CEREJEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 8 }], station: 'workbench', world: 'orvalis' }, // ADR 0187: 8 tábuas da madeira, como o de carvalho
  { id: 'cama-branca-betula', name: 'Cama Branca de Bétula', group: 'utilidades', result: { item: Item.CAMA_BRANCA_BETULA, count: 1 }, ingredients: [{ item: Item.LA, count: 3 }, { item: Item.TABUA_BETULA, count: 3 }], station: 'workbench', world: 'orvalis' }, // ADR 0187: a mesma receita da cama de carvalho com a tábua da madeira
  { id: 'cama-palha-betula', name: 'Cama de Palha de Bétula', group: 'utilidades', result: { item: Item.CAMA_PALHA_BETULA, count: 1 }, ingredients: [{ item: Item.TRIGO, count: 3 }, { item: Item.TABUA_BETULA, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'bau-betula', name: 'Baú de Bétula', group: 'utilidades', result: { item: Item.BAU_BETULA, count: 1 }, ingredients: [{ item: Item.TABUA_BETULA, count: 8 }], station: 'workbench', world: 'orvalis' }, // ADR 0187: 8 tábuas da madeira, como o de carvalho
  { id: 'vidro', name: 'Vidro', group: 'construcao', result: { item: Item.VIDRO, count: 1 }, ingredients: [{ item: Item.BEACH, count: 1 }], station: 'furnace', world: 'orvalis' }, // Wiki (espelhos): fundir Areia na fornalha, 10 s (ADR 0150)
  { id: 'tijolo', name: 'Tijolo', group: 'materiais', result: { item: Item.TIJOLO, count: 1 }, ingredients: [{ item: Item.BOLA_ARGILA, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'bloco-argila', name: 'Bloco de Argila', group: 'construcao', result: { item: Item.BLOCO_ARGILA, count: 1 }, ingredients: [{ item: Item.BOLA_ARGILA, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'bloco-tijolos', name: 'Bloco de Tijolos', group: 'construcao', result: { item: Item.BLOCO_TIJOLOS, count: 1 }, ingredients: [{ item: Item.TIJOLO, count: 4 }], station: 'workbench', world: 'orvalis' },
  // Ferramentas do Orvalis em voxel (ADR 0112), na Mesa de Carpintaria; a de madeira só de tábuas de carvalho por ora (pendência: "qualquer tábua")
  { id: 'picareta-madeira', name: 'Picareta de Madeira', group: 'ferramentas', result: { item: Item.PICARETA_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'picareta-pedra', name: 'Picareta de Pedra', group: 'ferramentas', result: { item: Item.PICARETA_PEDRA, count: 1 }, ingredients: [{ item: Item.STONE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  // Cobre e ferro do Orvalis (ADR 0226): fundição na Fornalha (10 s) e ferramentas na Mesa de Carpintaria, receitas da Wiki (Java)
  // Blocos de metal e de bruto (ADR 0230, Wiki): 9 itens ↔ 1 bloco
  { id: 'bloco-ferro', name: 'Bloco de Ferro', group: 'construcao', result: { item: Item.BLOCO_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'lingote-ferro-do-bloco', name: 'Lingote de Ferro (do bloco)', group: 'materiais', result: { item: Item.LINGOTE_FERRO, count: 9 }, ingredients: [{ item: Item.BLOCO_FERRO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-ouro', name: 'Bloco de Ouro', group: 'construcao', result: { item: Item.BLOCO_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'lingote-ouro-do-bloco', name: 'Lingote de Ouro (do bloco)', group: 'materiais', result: { item: Item.LINGOTE_OURO, count: 9 }, ingredients: [{ item: Item.BLOCO_OURO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-cobre', name: 'Bloco de Cobre', group: 'construcao', result: { item: Item.BLOCO_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'lingote-cobre-do-bloco', name: 'Lingote de Cobre (do bloco)', group: 'materiais', result: { item: Item.LINGOTE_COBRE, count: 9 }, ingredients: [{ item: Item.BLOCO_COBRE, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-diamante', name: 'Bloco de Diamante', group: 'construcao', result: { item: Item.BLOCO_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'diamante-do-bloco', name: 'Diamante (do bloco)', group: 'materiais', result: { item: Item.DIAMANTE, count: 9 }, ingredients: [{ item: Item.BLOCO_DIAMANTE, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-ferro-bruto', name: 'Bloco de Ferro Bruto', group: 'construcao', result: { item: Item.BLOCO_FERRO_BRUTO, count: 1 }, ingredients: [{ item: Item.FERRO_BRUTO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'ferro-bruto-do-bloco', name: 'Ferro Bruto (do bloco)', group: 'materiais', result: { item: Item.FERRO_BRUTO, count: 9 }, ingredients: [{ item: Item.BLOCO_FERRO_BRUTO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-ouro-bruto', name: 'Bloco de Ouro Bruto', group: 'construcao', result: { item: Item.BLOCO_OURO_BRUTO, count: 1 }, ingredients: [{ item: Item.OURO_BRUTO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'ouro-bruto-do-bloco', name: 'Ouro Bruto (do bloco)', group: 'materiais', result: { item: Item.OURO_BRUTO, count: 9 }, ingredients: [{ item: Item.BLOCO_OURO_BRUTO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bloco-cobre-bruto', name: 'Bloco de Cobre Bruto', group: 'construcao', result: { item: Item.BLOCO_COBRE_BRUTO, count: 1 }, ingredients: [{ item: Item.COBRE_BRUTO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'cobre-bruto-do-bloco', name: 'Cobre Bruto (do bloco)', group: 'materiais', result: { item: Item.COBRE_BRUTO, count: 9 }, ingredients: [{ item: Item.BLOCO_COBRE_BRUTO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'lingote-cobre-orvalis', name: 'Lingote de Cobre', group: 'materiais', result: { item: Item.LINGOTE_COBRE, count: 1 }, ingredients: [{ item: Item.COBRE_BRUTO, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'lingote-ferro', name: 'Lingote de Ferro', group: 'materiais', result: { item: Item.LINGOTE_FERRO, count: 1 }, ingredients: [{ item: Item.FERRO_BRUTO, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'lingote-ouro', name: 'Lingote de Ouro', group: 'materiais', result: { item: Item.LINGOTE_OURO, count: 1 }, ingredients: [{ item: Item.OURO_BRUTO, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'picareta-ouro', name: 'Picareta de Ouro', group: 'ferramentas', result: { item: Item.PICARETA_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-ouro', name: 'Machado de Ouro', group: 'ferramentas', result: { item: Item.MACHADO_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-ouro', name: 'Pá de Ouro', group: 'ferramentas', result: { item: Item.PA_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-ouro', name: 'Enxada de Ouro', group: 'ferramentas', result: { item: Item.ENXADA_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'espada-ouro', name: 'Espada de Ouro', group: 'ferramentas', result: { item: Item.ESPADA_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'picareta-diamante', name: 'Picareta de Diamante', group: 'ferramentas', result: { item: Item.PICARETA_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-diamante', name: 'Machado de Diamante', group: 'ferramentas', result: { item: Item.MACHADO_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-diamante', name: 'Pá de Diamante', group: 'ferramentas', result: { item: Item.PA_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-diamante', name: 'Enxada de Diamante', group: 'ferramentas', result: { item: Item.ENXADA_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'espada-diamante', name: 'Espada de Diamante', group: 'ferramentas', result: { item: Item.ESPADA_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'picareta-cobre-orvalis', name: 'Picareta de Cobre', group: 'ferramentas', result: { item: Item.PICARETA_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-cobre', name: 'Machado de Cobre', group: 'ferramentas', result: { item: Item.MACHADO_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-cobre', name: 'Pá de Cobre', group: 'ferramentas', result: { item: Item.PA_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-cobre', name: 'Enxada de Cobre', group: 'ferramentas', result: { item: Item.ENXADA_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'espada-cobre', name: 'Espada de Cobre', group: 'ferramentas', result: { item: Item.ESPADA_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'capacete-cobre', name: 'Capacete de Cobre', group: 'ferramentas', result: { item: Item.CAPACETE_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'peitoral-cobre', name: 'Peitoral de Cobre', group: 'ferramentas', result: { item: Item.PEITORAL_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 8 }], station: 'workbench', world: 'orvalis' },
  { id: 'calcas-cobre', name: 'Calças de Cobre', group: 'ferramentas', result: { item: Item.CALCAS_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 7 }], station: 'workbench', world: 'orvalis' },
  { id: 'botas-cobre', name: 'Botas de Cobre', group: 'ferramentas', result: { item: Item.BOTAS_COBRE, count: 1 }, ingredients: [{ item: Item.LINGOTE_COBRE, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'capacete-ferro', name: 'Capacete de Ferro', group: 'ferramentas', result: { item: Item.CAPACETE_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'peitoral-ferro', name: 'Peitoral de Ferro', group: 'ferramentas', result: { item: Item.PEITORAL_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 8 }], station: 'workbench', world: 'orvalis' },
  { id: 'calcas-ferro', name: 'Calças de Ferro', group: 'ferramentas', result: { item: Item.CALCAS_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 7 }], station: 'workbench', world: 'orvalis' },
  { id: 'botas-ferro', name: 'Botas de Ferro', group: 'ferramentas', result: { item: Item.BOTAS_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'capacete-ouro', name: 'Capacete de Ouro', group: 'ferramentas', result: { item: Item.CAPACETE_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'peitoral-ouro', name: 'Peitoral de Ouro', group: 'ferramentas', result: { item: Item.PEITORAL_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 8 }], station: 'workbench', world: 'orvalis' },
  { id: 'calcas-ouro', name: 'Calças de Ouro', group: 'ferramentas', result: { item: Item.CALCAS_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 7 }], station: 'workbench', world: 'orvalis' },
  { id: 'botas-ouro', name: 'Botas de Ouro', group: 'ferramentas', result: { item: Item.BOTAS_OURO, count: 1 }, ingredients: [{ item: Item.LINGOTE_OURO, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'capacete-diamante', name: 'Capacete de Diamante', group: 'ferramentas', result: { item: Item.CAPACETE_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'peitoral-diamante', name: 'Peitoral de Diamante', group: 'ferramentas', result: { item: Item.PEITORAL_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 8 }], station: 'workbench', world: 'orvalis' },
  { id: 'calcas-diamante', name: 'Calças de Diamante', group: 'ferramentas', result: { item: Item.CALCAS_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 7 }], station: 'workbench', world: 'orvalis' },
  { id: 'botas-diamante', name: 'Botas de Diamante', group: 'ferramentas', result: { item: Item.BOTAS_DIAMANTE, count: 1 }, ingredients: [{ item: Item.DIAMANTE, count: 4 }], station: 'workbench', world: 'orvalis' },
  { id: 'picareta-ferro', name: 'Picareta de Ferro', group: 'ferramentas', result: { item: Item.PICARETA_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-ferro', name: 'Machado de Ferro', group: 'ferramentas', result: { item: Item.MACHADO_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-ferro', name: 'Pá de Ferro', group: 'ferramentas', result: { item: Item.PA_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-ferro', name: 'Enxada de Ferro', group: 'ferramentas', result: { item: Item.ENXADA_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'espada-ferro', name: 'Espada de Ferro', group: 'ferramentas', result: { item: Item.ESPADA_FERRO, count: 1 }, ingredients: [{ item: Item.LINGOTE_FERRO, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'balde-madeira', name: 'Balde de Madeira', group: 'ferramentas', result: { item: Item.BALDE_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 3 }], station: 'workbench', world: 'orvalis' }, // 3 tábuas em V (ADR 0205); balde de ferro da Wiki não existe aqui
  { id: 'arco-madeira', name: 'Arco de Madeira', group: 'ferramentas', result: { item: Item.ARCO, count: 1 }, ingredients: [{ item: Item.HASTE, count: 3 }, { item: Item.LINHA, count: 3 }], station: 'workbench', world: 'orvalis' }, // Wiki: 3 gravetos + 3 fios (ADR 0190)
  { id: 'flecha', name: 'Flecha', group: 'ferramentas', result: { item: Item.FLECHA, count: 4 }, ingredients: [{ item: Item.STONE, count: 1 }, { item: Item.HASTE, count: 1 }, { item: Item.PENA, count: 1 }], station: 'workbench', world: 'orvalis' }, // Wiki: sílex + graveto + pena = 4 (a pedra faz de sílex)
  { id: 'clava-madeira', name: 'Clava de Madeira', group: 'ferramentas', result: { item: Item.CLAVA_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' }, // a clava do Grunho (ADR 0148)
  { id: 'espada-madeira', name: 'Espada de Madeira', group: 'ferramentas', result: { item: Item.ESPADA_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'espada-pedra', name: 'Espada de Pedra', group: 'ferramentas', result: { item: Item.ESPADA_PEDRA, count: 1 }, ingredients: [{ item: Item.STONE, count: 2 }, { item: Item.HASTE, count: 1 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-madeira', name: 'Machado de Madeira', group: 'ferramentas', result: { item: Item.MACHADO_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'machado-pedra', name: 'Machado de Pedra', group: 'ferramentas', result: { item: Item.MACHADO_PEDRA, count: 1 }, ingredients: [{ item: Item.STONE, count: 3 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-madeira', name: 'Pá de Madeira', group: 'ferramentas', result: { item: Item.PA_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'pa-pedra', name: 'Pá de Pedra', group: 'ferramentas', result: { item: Item.PA_PEDRA, count: 1 }, ingredients: [{ item: Item.STONE, count: 1 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-madeira', name: 'Enxada de Madeira', group: 'ferramentas', result: { item: Item.ENXADA_MADEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'enxada-pedra', name: 'Enxada de Pedra', group: 'ferramentas', result: { item: Item.ENXADA_PEDRA, count: 1 }, ingredients: [{ item: Item.STONE, count: 2 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  // Horta (ADR 0113): o trigo fecha o ciclo (a cenoura, a batata e o tomate se plantam com o próprio produto)
  { id: 'semente-trigo', name: 'Semente de Trigo', group: 'materiais', result: { item: Item.SEMENTE_TRIGO, count: 1 }, ingredients: [{ item: Item.TRIGO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'fornalha', name: 'Fornalha', group: 'utilidades', result: { item: Item.FORNALHA, count: 1 }, ingredients: [{ item: Item.STONE, count: 8 }], station: 'workbench', world: 'orvalis' }, // Wiki: 8 pedras em anel (ADR 0120)
  { id: 'carvao-carvalho', name: 'Carvão Vegetal (tora de carvalho)', group: 'materiais', result: { item: Item.CARVAO_VEGETAL, count: 1 }, ingredients: [{ item: Item.LOG_OAK, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'carvao-cerejeira', name: 'Carvão Vegetal (tora de cerejeira)', group: 'materiais', result: { item: Item.CARVAO_VEGETAL, count: 1 }, ingredients: [{ item: Item.LOG_CHERRY, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'carvao-betula', name: 'Carvão Vegetal (tora de bétula)', group: 'materiais', result: { item: Item.CARVAO_VEGETAL, count: 1 }, ingredients: [{ item: Item.LOG_BIRCH, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'linha-la', name: 'Linha (da lã)', group: 'materiais', result: { item: Item.LINHA, count: 4 }, ingredients: [{ item: Item.LA, count: 1 }], station: 'personal', world: 'orvalis' }, // o inverso da receita da Wiki (4 fios = 1 lã); sem aranhas, a lã é a fonte (ADR 0134)
  { id: 'linha-fio', name: 'Linha (do fio)', group: 'materiais', result: { item: Item.LINHA, count: 1 }, ingredients: [{ item: Item.FIO, count: 1 }], station: 'personal', world: 'orvalis' }, // ADR 0254: o Fio das aranhas vira Linha (1:1; a Wiki trata fio e linha como a mesma coisa)
  { id: 'vara-pesca', name: 'Vara de Pesca', group: 'ferramentas', result: { item: Item.VARA_PESCA, count: 1 }, ingredients: [{ item: Item.HASTE, count: 3 }, { item: Item.LINHA, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'alga-seca', name: 'Alga Seca', group: 'materiais', result: { item: Item.ALGA_SECA, count: 1 }, ingredients: [{ item: Item.ALGA, count: 1 }], station: 'furnace', world: 'orvalis' }, // Wiki: a alga assada vira alga seca (ADR 0135)
  { id: 'bloco-alga-seca', name: 'Bloco de Alga Seca', group: 'materiais', result: { item: Item.BLOCO_ALGA_SECA, count: 1 }, ingredients: [{ item: Item.ALGA_SECA, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'alga-seca-do-bloco', name: 'Alga Seca (do bloco)', group: 'materiais', result: { item: Item.ALGA_SECA, count: 9 }, ingredients: [{ item: Item.BLOCO_ALGA_SECA, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'bote-carvalho', name: 'Bote de Carvalho', group: 'utilidades', result: { item: Item.BOTE_CARVALHO, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'bote-betula', name: 'Bote de Bétula', group: 'utilidades', result: { item: Item.BOTE_BETULA, count: 1 }, ingredients: [{ item: Item.TABUA_BETULA, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'bote-cerejeira', name: 'Bote de Cerejeira', group: 'utilidades', result: { item: Item.BOTE_CEREJEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 5 }], station: 'workbench', world: 'orvalis' },
  { id: 'assar-bacalhau', name: 'Bacalhau Assado', group: 'materiais', result: { item: Item.BACALHAU_ASSADO, count: 1 }, ingredients: [{ item: Item.BACALHAU_CRU, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-salmao', name: 'Salmão Assado', group: 'materiais', result: { item: Item.SALMAO_ASSADO, count: 1 }, ingredients: [{ item: Item.SALMAO_CRU, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-hiena', name: 'Carne de Hiena Assada', group: 'materiais', result: { item: Item.CARNE_HIENA_ASSADA, count: 1 }, ingredients: [{ item: Item.CARNE_HIENA, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-tubarao', name: 'Carne de Tubarão Assada', group: 'materiais', result: { item: Item.CARNE_TUBARAO_ASSADA, count: 1 }, ingredients: [{ item: Item.CARNE_TUBARAO, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-porco', name: 'Carne de Porco Assada', group: 'materiais', result: { item: Item.PORCO_ASSADO, count: 1 }, ingredients: [{ item: Item.PORCO_CRU, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-bife', name: 'Bife', group: 'materiais', result: { item: Item.BIFE, count: 1 }, ingredients: [{ item: Item.BOVINA_CRUA, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-carneiro', name: 'Carneiro Assado', group: 'materiais', result: { item: Item.CARNEIRO_ASSADO, count: 1 }, ingredients: [{ item: Item.CARNEIRO_CRU, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'assar-frango', name: 'Frango Assado', group: 'materiais', result: { item: Item.FRANGO_ASSADO, count: 1 }, ingredients: [{ item: Item.FRANGO_CRU, count: 1 }], station: 'furnace', world: 'orvalis' },
  { id: 'fogueira', name: 'Fogueira', group: 'utilidades', result: { item: Item.FOGUEIRA, count: 1 }, ingredients: [{ item: Item.HASTE, count: 3 }, { item: Item.CARVAO_VEGETAL, count: 1 }, { item: Item.LOG_OAK, count: 3 }], station: 'workbench', world: 'orvalis' }, // Wiki (espelhos): 3 gravetos + 1 carvão + 3 troncos (ADR 0146)
  { id: 'tocha', name: 'Tocha', group: 'utilidades', result: { item: Item.TOCHA, count: 4 }, ingredients: [{ item: Item.CARVAO_VEGETAL, count: 1 }, { item: Item.HASTE, count: 1 }], station: 'personal', world: 'orvalis' }, // Wiki: carvão (vegetal) + graveto → 4 (ADR 0121)
  { id: 'tocha-carvao', name: 'Tocha (carvão)', group: 'utilidades', result: { item: Item.TOCHA, count: 4 }, ingredients: [{ item: Item.CARVAO, count: 1 }, { item: Item.HASTE, count: 1 }], station: 'personal', world: 'orvalis' }, // Wiki: carvão ou carvão vegetal (ADR 0122)
  { id: 'bloco-carvao', name: 'Bloco de Carvão', group: 'construcao', result: { item: Item.BLOCO_CARVAO, count: 1 }, ingredients: [{ item: Item.CARVAO, count: 9 }], station: 'workbench', world: 'orvalis' },
  { id: 'carvao-do-bloco', name: 'Carvão (do bloco)', group: 'materiais', result: { item: Item.CARVAO, count: 9 }, ingredients: [{ item: Item.BLOCO_CARVAO, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'semente-abobora', name: 'Sementes de Abóbora', group: 'materiais', result: { item: Item.SEMENTE_ABOBORA, count: 4 }, ingredients: [{ item: Item.BLOCO_ABOBORA, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'semente-melancia', name: 'Semente de Melancia', group: 'materiais', result: { item: Item.SEMENTE_MELANCIA, count: 1 }, ingredients: [{ item: Item.FATIA_MELANCIA, count: 1 }], station: 'personal', world: 'orvalis' },
  { id: 'laje-pedra', name: 'Laje de Pedra', group: 'construcao', result: { item: Item.LAJE_PEDRA, count: 6 }, ingredients: [{ item: Item.PEDRA_LISA, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'laje-carvalho', name: 'Laje de Carvalho', group: 'construcao', result: { item: Item.LAJE_CARVALHO, count: 6 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'degrau-carvalho', name: 'Degrau de Carvalho', group: 'construcao', result: { item: Item.DEGRAU_CARVALHO, count: 4 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: laje 3 tábuas → 6; degrau 6 → 4 (ADR 0139)
  { id: 'laje-cerejeira', name: 'Laje de Cerejeira', group: 'construcao', result: { item: Item.LAJE_CEREJEIRA, count: 6 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'degrau-cerejeira', name: 'Degrau de Cerejeira', group: 'construcao', result: { item: Item.DEGRAU_CEREJEIRA, count: 4 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: laje 3 tábuas → 6; degrau 6 → 4 (ADR 0139)
  { id: 'laje-betula', name: 'Laje de Bétula', group: 'construcao', result: { item: Item.LAJE_BETULA, count: 6 }, ingredients: [{ item: Item.TABUA_BETULA, count: 3 }], station: 'workbench', world: 'orvalis' },
  { id: 'degrau-betula', name: 'Degrau de Bétula', group: 'construcao', result: { item: Item.DEGRAU_BETULA, count: 4 }, ingredients: [{ item: Item.TABUA_BETULA, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: laje 3 tábuas → 6; degrau 6 → 4 (ADR 0139)
  { id: 'cerca-carvalho', name: 'Cerca de Carvalho', group: 'construcao', result: { item: Item.CERCA_CARVALHO, count: 3 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 4 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'portao-carvalho', name: 'Portão de Carvalho', group: 'construcao', result: { item: Item.PORTAO_CARVALHO, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 2 }, { item: Item.HASTE, count: 4 }], station: 'workbench', world: 'orvalis' }, // Wiki: cerca 4 tábuas + 2 hastes → 3; portão 2 + 4 → 1 (ADR 0140)
  { id: 'cerca-cerejeira', name: 'Cerca de Cerejeira', group: 'construcao', result: { item: Item.CERCA_CEREJEIRA, count: 3 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 4 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'portao-cerejeira', name: 'Portão de Cerejeira', group: 'construcao', result: { item: Item.PORTAO_CEREJEIRA, count: 1 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 2 }, { item: Item.HASTE, count: 4 }], station: 'workbench', world: 'orvalis' }, // Wiki: cerca 4 tábuas + 2 hastes → 3; portão 2 + 4 → 1 (ADR 0140)
  { id: 'cerca-betula', name: 'Cerca de Bétula', group: 'construcao', result: { item: Item.CERCA_BETULA, count: 3 }, ingredients: [{ item: Item.TABUA_BETULA, count: 4 }, { item: Item.HASTE, count: 2 }], station: 'workbench', world: 'orvalis' },
  { id: 'portao-betula', name: 'Portão de Bétula', group: 'construcao', result: { item: Item.PORTAO_BETULA, count: 1 }, ingredients: [{ item: Item.TABUA_BETULA, count: 2 }, { item: Item.HASTE, count: 4 }], station: 'workbench', world: 'orvalis' }, // Wiki: cerca 4 tábuas + 2 hastes → 3; portão 2 + 4 → 1 (ADR 0140)
  { id: 'porta-carvalho', name: 'Porta de Carvalho', group: 'construcao', result: { item: Item.PORTA_CARVALHO, count: 3 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 6 }], station: 'workbench', world: 'orvalis' },
  { id: 'alcapao-carvalho', name: 'Alçapão de Carvalho', group: 'construcao', result: { item: Item.ALCAPAO_CARVALHO, count: 2 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: porta 6 tábuas → 3; alçapão 6 → 2 (ADR 0141)
  { id: 'porta-cerejeira', name: 'Porta de Cerejeira', group: 'construcao', result: { item: Item.PORTA_CEREJEIRA, count: 3 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 6 }], station: 'workbench', world: 'orvalis' },
  { id: 'alcapao-cerejeira', name: 'Alçapão de Cerejeira', group: 'construcao', result: { item: Item.ALCAPAO_CEREJEIRA, count: 2 }, ingredients: [{ item: Item.TABUA_CEREJEIRA, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: porta 6 tábuas → 3; alçapão 6 → 2 (ADR 0141)
  { id: 'porta-betula', name: 'Porta de Bétula', group: 'construcao', result: { item: Item.PORTA_BETULA, count: 3 }, ingredients: [{ item: Item.TABUA_BETULA, count: 6 }], station: 'workbench', world: 'orvalis' },
  { id: 'alcapao-betula', name: 'Alçapão de Bétula', group: 'construcao', result: { item: Item.ALCAPAO_BETULA, count: 2 }, ingredients: [{ item: Item.TABUA_BETULA, count: 6 }], station: 'workbench', world: 'orvalis' }, // Wiki: porta 6 tábuas → 3; alçapão 6 → 2 (ADR 0141)
];
export const recipeById = (id: string): Recipe | undefined => RECIPES.find((r) => r.id === id);

export const STATION_NAMES: Record<Station, string> = { personal: 'Fabricação pessoal (mochila)', workbench: 'Mesa de Trabalho', brazier: 'Braseiro de Rocha aceso', furnace: 'Fornalha' };

/**
 * Prévia da receita na grade 3 × 3 (ADR 0050): **uma célula por unidade pedida** (4 rochas = 4 células com 1 ícone cada, o resto vazio) e, em cada célula, quanto do que o jogador tem cabe
 * a ela, repartido por igual com o resto nas primeiras (tem 12 → 3,3,3,3; tem 9 → 3,2,2,2; tem 3 de 4 → 1,1,1,0). Até 9 células (o catálogo pede no máximo 4).
 */
export function previewCells(inv: Inventory, r: Recipe): Array<{ item: number; share: number; have: number; need: number }> {
  const out: Array<{ item: number; share: number; have: number; need: number }> = [];
  for (const g of r.ingredients) {
    const have = inv.total(g.item);
    for (let u = 0; u < g.count && out.length < 9; u++) out.push({ item: g.item, share: Math.floor(have / g.count) + (u < have % g.count ? 1 : 0), have, need: g.count });
  }
  return out;
}

/** Ingredientes com o que o jogador tem (hotbar + mochila) e o que a receita pede. */
export function ingredientStatus(inv: Inventory, r: Recipe): Array<{ item: number; have: number; need: number }> {
  return r.ingredients.map((g) => ({ item: g.item, have: inv.total(g.item), need: g.count }));
}

export type CraftReason = 'ok' | 'station' | 'missing' | 'full';
export const CRAFT_MESSAGES: Record<Exclude<CraftReason, 'ok'>, string> = {
  station: 'Precisa da Mesa de Trabalho',
  missing: 'Faltam ingredientes',
  full: 'Mochila cheia: libere espaço para o resultado',
};

/**
 * Fabrica `r` com os materiais do inventário. `at` = estação em uso (`null` = só a mochila). Falhou → nada muda e o motivo volta em `reason`.
 * A mesma função serve o cartão "Fabricar" e a grade 2 × 2 (esta consome da grade, não daqui).
 */
/** A estação em uso atende a receita? Pessoal serve em qualquer lugar; Mesa e Braseiro aceso só nas suas (ADR 0065). */
export const stationMet = (r: Recipe, at: Station | null): boolean => r.station === 'personal' || r.station === at;

export function craft(inv: Inventory, r: Recipe, at: Station | null): { ok: boolean; reason: CraftReason } {
  if (!stationMet(r, at)) return { ok: false, reason: 'station' };
  const res = inv.tryCraft(r.ingredients, r.result);
  return { ok: res === 'ok', reason: res };
}

/** `craft` pela sessão: além de fabricar, a primeira vez de cada receita rende XP (ADR 0240). Jogo solo e sala usam esta, nunca `craft` solto. */
export function craftFor(s: HeroHolder & { inventory: Inventory }, r: Recipe, at: Station | null): { ok: boolean; reason: CraftReason } {
  const res = craft(s.inventory, r, at);
  if (res.ok) awardCraft(s, r.id, r.name);
  return res;
}
/** Retirada da saída da grade 3 × 3 pela sessão: idem `craftFor`. */
export function takeBenchFor(s: HeroHolder & { inventory: Inventory }, at: Station | null): ReturnType<Inventory['takeBenchResult']> {
  const r = s.inventory.benchRecipe();
  const res = s.inventory.takeBenchResult(at);
  if (res === 'ok' && r) awardCraft(s, r.id, r.name);
  return res;
}

/** Motivo pelo qual o cartão está indisponível agora (ou `null` se pode fabricar): estação, ingredientes e, depois do débito simulado, espaço. */
export function blockedReason(inv: Inventory, r: Recipe, at: Station | null): CraftReason | null {
  if (!stationMet(r, at)) return 'station';
  if (ingredientStatus(inv, r).some((g) => g.have < g.need)) return 'missing';
  return inv.canCraft(r.ingredients, r.result) ? null : 'full';
}

/**
 * Receita formada pela grade 3 × 3 (a **única** grade de montagem, ADR 0049/0050): as quantidades por item têm de ser **exatamente** as dos ingredientes, em qualquer disposição das células.
 * Ingrediente extra, errado ou faltando → `null`. Vale para todas as receitas; quem exige a Mesa de Trabalho é a hora de retirar a saída (`Inventory.takeBenchResult`).
 */
export function matchBench(totals: ReadonlyMap<number, number>): Recipe | null {
  for (const r of RECIPES) {
    if (r.ingredients.length === totals.size && r.ingredients.every((g) => totals.get(g.item) === g.count)) return r;
  }
  return null;
}

