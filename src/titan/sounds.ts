import { isCampfire, isFence, isFurnace, isGate, isOrvalisBed, isSmallPlant, isTorch, isWall, T } from './voxel';

/**
 * Regras puras do som do Titã (ADR 0054; sem DOM, testável em Node): qual material soa em cada bloco e o relógio dos passos.
 * O sintetizador em si (Web Audio) fica em `gameAudio.ts`.
 */
export type SurfaceMaterial = 'rock' | 'sand' | 'ice';

/** Material sonoro de um bloco (quebra, colocação e passos); `null` = silêncio (ar, líquido, lanterna). Rocha: escura, veio, laje, mesa e rocha-mãe; areia: ocre e úmida; gelo: fosco, veio e brasa de âmbar (cristal). */
export function surfaceOf(block: number | undefined): SurfaceMaterial | null {
  if (block !== undefined && block >= T.DOOR_WOOD && block <= T.TRAPDOOR_LAST) return 'rock'; // porta e alçapão de madeira (ADR 0141): sem timbre próprio, como as tábuas
  if (block !== undefined && (isFence(block) || isGate(block))) return 'rock'; // sem timbre de madeira ainda, como as tábuas (ADR 0140)
  if (block !== undefined && isWall(block)) return 'rock'; // mureta de pedra (ADR 0110)
  if (block !== undefined && isFurnace(block)) return 'rock'; // fornalha do Orvalis (ADR 0120)
  if (block !== undefined && isOrvalisBed(block)) return 'sand'; // camas do Orvalis de qualquer madeira (ADR 0153 e 0187)
  if (block === T.COAL_ORE || block === T.COAL_BLOCK || block === T.COPPER_ORE || block === T.IRON_ORE || block === T.GOLD_ORE || block === T.DIAMOND_ORE || (block !== undefined && block >= T.IRON_BLOCK && block <= T.RAW_COPPER_BLOCK)) return 'rock'; // carvão do Orvalis (ADR 0122)
  if (block !== undefined && (isTorch(block) || isCampfire(block) || isSmallPlant(block))) return 'sand'; // tocha (ADR 0121): madeira leve, sem timbre próprio ainda
  if (block !== undefined && block >= T.DOOR && block <= T.DOOR_LAST) return 'sand'; // a porta de junco soa como o resto do junco (ADR 0102)
  switch (block) {
    case T.FARMLAND_DRY: case T.FARMLAND_WET: case T.PATH: case T.DIRT_INFERTILE: case T.CLAY_BLOCK: return 'sand'; // ADR 0111: sem timbre próprio ainda
    case T.BRICK_BLOCK: case T.GLASS: return 'rock'; // vidro (ADR 0150): sem timbre próprio ainda
    case T.GRASS: case T.DIRT: case T.BEACH: case T.LEAVES_OAK: case T.LEAVES_CHERRY: case T.LEAVES_BIRCH: return 'sand'; // Orvalis em voxel (ADR 0105): sem timbre próprio ainda; terra, areia e folhas soam como areia
    case T.SLAB_OAK: case T.SLAB_OAK_TOP: case T.SLAB_CHERRY: case T.SLAB_CHERRY_TOP: case T.SLAB_BIRCH: case T.SLAB_BIRCH_TOP: case T.STAIR_OAK: case T.STAIR_OAK + 1: case T.STAIR_OAK + 2: case T.STAIR_OAK + 3: case T.STAIR_CHERRY: case T.STAIR_CHERRY + 1: case T.STAIR_CHERRY + 2: case T.STAIR_CHERRY + 3: case T.STAIR_BIRCH: case T.STAIR_BIRCH + 1: case T.STAIR_BIRCH + 2: case T.STAIR_BIRCH + 3: case T.STONE_STAIR: case T.STONE_STAIR_90: case T.STONE_STAIR_180: case T.STONE_STAIR_270: case T.STONE_SMOOTH: case T.STONE_BRICK: case T.STONE_SLAB: case T.STONE_SLAB_TOP: case T.STONE: case T.LOG_OAK: case T.LOG_CHERRY: case T.LOG_BIRCH: case T.PLANKS_OAK: case T.PLANKS_CHERRY: case T.PLANKS_BIRCH: case T.CARPENTRY: case T.CARPENTRY_90: case T.CARPENTRY_180: case T.CARPENTRY_270: return 'rock'; // a tora ainda soa como rocha (falta o som de madeira)
    case T.SAND: case T.DAMP_SAND: case T.REED_BLOCK: case T.REED_SLAB: case T.REED_SLAB_TOP: case T.REED_STAIR: case T.REED_STAIR_90: case T.REED_STAIR_180: case T.REED_STAIR_270: case T.REED_CHAIR: case T.REED_CHAIR_90: case T.REED_CHAIR_180: case T.REED_CHAIR_270: case T.PAINEL: case T.PAINEL_Z: case T.MAT: case T.LADDER: case T.LADDER_90: case T.LADDER_180: case T.LADDER_270: return 'sand';
    case T.CHEST: case T.CHEST_90: case T.CHEST_180: case T.CHEST_270: return 'rock';
    case T.OCHEST: case T.OCHEST + 1: case T.OCHEST + 2: case T.OCHEST + 3: return 'sand';
    case T.OCHEST_CHERRY: case T.OCHEST_CHERRY + 1: case T.OCHEST_CHERRY + 2: case T.OCHEST_CHERRY + 3: case T.OCHEST_BIRCH: case T.OCHEST_BIRCH + 1: case T.OCHEST_BIRCH + 2: case T.OCHEST_BIRCH + 3: return 'sand'; // baús de cerejeira e bétula (ADR 0187) // Baú de Carvalho (ADR 0158): madeira, sem timbre próprio ainda
    case T.OBED: case T.OBED + 1: case T.OBED + 2: case T.OBED + 3: case T.OBED + 4: case T.OBED + 5: case T.OBED + 6: case T.OBED + 7: case T.OBED + 8: case T.OBED + 9: case T.OBED + 10: case T.OBED + 11: case T.OBED + 12: case T.OBED + 13: case T.OBED + 14: case T.OBED + 15: return 'sand'; // camas do Orvalis (ADR 0153)
    case T.BED: case T.BED_90: case T.BED_180: case T.BED_270: case T.BED_HEAD: case T.BED_HEAD_90: case T.BED_HEAD_180: case T.BED_HEAD_270: return 'sand'; // o painel é um trançado de junco sobre base de basalto: soa abafado
    case T.MARCO: case T.MARCO_90: case T.MARCO_180: case T.MARCO_270: return 'rock';
    case T.FROST: case T.VEIN_FROST: case T.EMBER: case T.EMBER_VEIN: return 'ice';
    case T.DARK_ROCK: case T.VEIN_ROCK: case T.VEIN_COPPER: case T.BRAZIER: case T.BRAZIER_LIT: case T.CARAPACE: case T.EMBER_BLOCK: case T.SLAB: case T.SLAB_TOP: case T.SLAB_DOUBLE: case T.BEDROCK: case T.WORKBENCH: case T.WORKBENCH_90: case T.WORKBENCH_180: case T.WORKBENCH_270: return 'rock';
    default: return null;
  }
}

/** Distância percorrida no chão (em blocos) entre dois passos. */
export const STRIDE_BLOCKS = 2.4;

/**
 * Relógio dos passos: acumula o caminho horizontal **só com o jogador no chão e fora do líquido**; a cada `STRIDE_BLOCKS` devolve verdadeiro (um passo). Sair do chão (pulo, queda)
 * mantém o acúmulo, mas não soma distância; parar não gera passo. Zera ao reiniciar.
 */
export class FootstepClock {
  private acc = 0;
  /** `dist` = deslocamento horizontal deste quadro; `grounded` = no chão e fora do líquido. */
  step(dist: number, grounded: boolean): boolean {
    if (!grounded || !(dist > 0)) return false;
    this.acc += dist;
    if (this.acc < STRIDE_BLOCKS) return false;
    this.acc -= STRIDE_BLOCKS;
    return true;
  }
  reset(): void { this.acc = 0; }
}

/**
 * Sons dos voadores (ADR 0207): regras puras de quando soam (o sintetizador está em `gameAudio.ts`). O passarinho pia de dia (pousado, mais raro; dormindo, nunca); o morcego guincha baixinho voando e raramente
 * pendurado; as asas fazem um farfalhar a cada batida, só de perto. O volume cai com o quadrado da distância e some no alcance. A Wiki (Bat) dá volume 0,1 aos guinchos e 0,05 à decolagem: aqui o morcego é discreto.
 */
export const FLYER_SOUND = { bird: { meanS: 5, restMeanS: 14, range: 26 }, bat: { meanS: 4, hangMeanS: 20, range: 22 }, flapRange: 9, beat: { passaro: 26, morcego: 17 } } as const;
export type FlyerCue = 'chirp' | 'squeak';
export const cueGain = (dist: number, range: number): number => Math.max(0, 1 - dist / range) ** 2;
/** Sorteia o pio/guincho deste quadro (`dt` em s): taxa média por espécie e estado; `null` = silêncio. */
export function flyerCue(kind: 'passaro' | 'morcego', phase: string, night: boolean, dist: number, dt: number, rng: () => number): FlyerCue | null {
  const bird = kind === 'passaro', S = bird ? FLYER_SOUND.bird : FLYER_SOUND.bat;
  if (dist > S.range || (bird && night)) return null; // passarinho dorme à noite
  const roost = phase === 'roost', mean = bird ? (roost ? FLYER_SOUND.bird.restMeanS : FLYER_SOUND.bird.meanS) : (roost ? FLYER_SOUND.bat.hangMeanS : FLYER_SOUND.bat.meanS);
  return rng() < 1 - Math.exp(-dt / mean) ? (bird ? 'chirp' : 'squeak') : null;
}
/** Uma batida de asa completou entre `prev` e `now` (relógio do animal), de perto e em voo? */
export function flapEdge(kind: 'passaro' | 'morcego', phase: string, prev: number, now: number, dist: number): boolean {
  if (phase === 'roost' || dist > FLYER_SOUND.flapRange) return false;
  const k = FLYER_SOUND.beat[kind] / (2 * Math.PI);
  return Math.floor(now * k) !== Math.floor(prev * k);
}
