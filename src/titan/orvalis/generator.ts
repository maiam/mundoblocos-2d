import type { GrunhoCamp } from '../grunho';
import { treeBlockOf, type Tree, type Species } from './trees';
import type { FarmSpec, FeedSpec, NpcGraph, NpcHome, NpcMeet, NpcSpec, NpcStop } from '../npc';
import { Noise } from '../../world/noise';
import { hash2 } from '../../world/random';
import type { Arrival, Column } from '../generator';
import { derive } from '../generator';
import type { TerrainGen } from '../terrain';
import { attemptsFor, mulberry32, type OreRule, sampleOreY, veinCells } from '../ores';
import { fenceId, gateId, inRegion, isWallTorch, LAKE_LAST_Y, REGION_V6, type Region, T, WALL_E, WALL_N, WALL_S, WALL_W, Y_MIN } from '../voxel';
import { buildingBlockAt, COSTA_BUILDINGS, furnishingBlockAt, furnishingExtraAt, furnishingV105At, HOUSE_LIGHTS, type Building } from './casas';
import { COSTA_HEIGHT_B64, COSTA_MASK_B64, COSTA_PLAN } from './costaData';
import { buildMine, MINE, type Mine } from './mina';
import { buildCave, type Cave } from './caverna';
import { buildMaze, MAZE, type Maze } from './labirinto';
import type { FaunaKind } from '../fauna';

/**
 * Gerador do Orvalis em voxel (ADR 0105): a ilha de florestas do mundo principal refeita em blocos de 1 m, com as regras do motor do Titã. Função pura de **seed + versão +
 * coordenadas globais** (nada depende da ordem de carregamento), com ruído próprio (`world/noise.ts`). Mudar qualquer regra, limiar ou ordem de busca = nova
 * `ORVALIS_GENERATOR_VERSION` (o save antigo continua abrindo com a versão em que foi gravado).
 *
 * v1: região de 128 × 128 cercada de mar; **Campos** e **Bosque de Sakura**, colinas, montanhas de pedra, rios, praias e árvores (carvalho, bétula e cerejeira) de tora e folhas.
 * O líquido é `T.LAKE` (o do motor; a arte da água é a do Orvalis) com superfície em Y = 64, como no Titã, para que balde, pulo de saída e mergulho valham sem mudança.
 * v2 (ADR 0122): **veios de minério de carvão** enterrados na pedra (regra da Minecraft Wiki adaptada, `ORVALIS_ORE_RULES`); o resto é a v1.
 * v4 (ADR 0124): a fauna de fazenda passa à **probabilidade de grupo da Wiki** (0,1 por chunk; a v3 usava 0,4); terreno e blocos iguais.
 * v3 (ADR 0124): **fauna de fazenda** (`titan/fauna.ts`, `faunaSpecs`): o relevo, os blocos e os veios são os da v2; a versão só liga os grupos de porco, vaca, ovelha e galinha em grama.
 */
export const ORVALIS_GENERATOR_VERSION = 11;
/** v11 (ADR 0237): **cogumelos vermelho e azul** (`MUSHROOM_GEN`; na Costa, a partir da v117), em manchas por chunk sob copa de árvore e no chão das grutas. Terreno e o resto são os da v10. */
/** v10 (ADR 0228): **veios de diamante** (`ORVALIS_DIAMOND_RULES`; na Costa, a partir da v116). */
/** v9 (ADR 0227): **veios de ouro** (`ORVALIS_GOLD_RULES`; na Costa, a partir da v115). */
/** v8 (ADR 0226): **veios de cobre e de ferro** (`ORVALIS_METAL_RULES`; na Costa, a partir da v114). Terreno, grutas e blocos fora dos veios novos são os da v7. */
/**
 * v7 (ADR 0209): **grutas** — até 1 por quadrante da ilha, uma câmara oval (raio 5–8, altura 3–4 sobre um piso plano) dentro de colina ou penhasco (topo ≥ 75) ligada à superfície por um túnel de 3 × 3
 * que sobe 1 bloco a cada 2; só ar escavado na pedra (sem água, lava nem minério novo). A Wiki ("Cave") tem cavernas com minérios, água e lava: aqui é uma adaptação de mundo pequeno, e a escuridão
 * (luz do céu ≤ 3 sob teto sólido) é o que faz o morcego se abrigar (ADR 0206). Regra pura da seed (`grutas`); v1–v6 não a têm.
 */
export const GRUTA = { attempts: 80, rMin: 5, rMax: 8, hMin: 3, hMax: 4, roof: 4, minTop: 75, maxSteps: 70, run: 2, arrivalGap: 24 } as const;
export interface Gruta { x: number; y: number; z: number; r: number; h: number; exit: { x: number; y: number; z: number } }
/**
 * v6 (ADR 0136): **recifes de coral** em manchas rasas do fundo (profundidade 3 a 10 de água), por um ruído de baixa frequência (`REEF`): montes de 0 a 2 blocos de coral vivo de uma família por mancha, com coral ou gorgônia por cima;
 * no recife não há erva marinha nem alga. Terreno, blocos e flora são os da v5 fora dos recifes.
 */
/**
 * v5 (ADR 0135): **flora marinha** no fundo de areia da água (mar, baías, lagos e rios) com 2 ou mais blocos de água acima do piso — erva marinha (baixa; alta em duas células) e alga (colunas até a superfície menos 1), por
 * regra pura da seed (`floraAt`); o terreno, os blocos e os veios são os da v4.
 */
/** Chances por coluna de fundo (Wiki: oceano morno-ameno tem erva marinha e alga; as densidades são adaptação): alga só com 5+ de água, erva marinha com 2+, alta com 3+. */
/** Recifes (v6): onde o ruído passa do limiar nasce uma mancha; a família é a mesma por quadra de 9 blocos; monte de 0 (35 %), 1 (40 %) ou 2 (25 %) blocos; 35 % têm coral e 25 %, gorgônia por cima (adaptação da Wiki: recifes só no oceano morno). */
export const REEF = { threshold: 0.3, scale: 16, famCell: 9, minDepth: 3, maxDepth: 10, h0: 0.35, h1: 0.75, plant: 0.35, fan: 0.6 } as const;
export const FLORA = { kelp: 0.05, seagrass: 0.2, tallShare: 0.4, kelpMinDepth: 5, kelpBase: 3, kelpSpread: 10 } as const;

const PURPOSE = { recife: 11, relevo: 1, colinas: 2, mar: 3, rio: 4, montanha: 5, bioma: 6, bosque: 7, arvore: 8, chegada: 9, mina: 10 } as const;
/**
 * Veios do Orvalis (v2, ADR 0122), do Minecraft 1.18 adaptados: 20 tentativas por chunk, veios de 4 a 30 blocos (a Wiki fala em 0–37), altura triangular com pico no meio da pedra (Y 40; a Wiki pica em 96 num mundo
 * de 192 de pedra) e descarte de metade dos blocos expostos ao ar. Só substituem a pedra (abaixo do subsolo de 3 blocos).
 */
/**
 * Cobre e ferro (ADR 0226), com os números da Wiki (Java) que cabem no terreno do Orvalis (Y até ~100): cobre 16 tentativas por chunk, Y −16 a 112 com pico em 48, veio de 3 a 16;
 * ferro nos dois lotes baixos, 10 tentativas em Y −24 a 56 (pico 16, veio de 2 a 13) e 10 em Y −64 a 72 uniforme (veio de 1 a 5). O lote alto do ferro (Y 80 a 384) fica de fora: o mundo é mais baixo.
 * Mesma densidade por chunk da Wiki (o mapa, de 64 chunks, é que é menor); o descarte de metade dos blocos expostos ao ar é o do carvão. A ordem é fixa: o sorteio de cada regra usa o seu índice (o carvão, índice 0, não muda).
 */
export const ORVALIS_METAL_RULES: readonly OreRule[] = [
  { blockId: T.COPPER_ORE, veinsPerChunk: 16, veinSize: 3, veinSizeMax: 16, minY: -16, maxY: 112, peakY: 48, airDiscardChance: 0.5 },
  { blockId: T.IRON_ORE, veinsPerChunk: 10, veinSize: 2, veinSizeMax: 13, minY: -24, maxY: 56, peakY: 16, airDiscardChance: 0.5 },
  { blockId: T.IRON_ORE, veinsPerChunk: 10, veinSize: 1, veinSizeMax: 5, minY: -64, maxY: 72, airDiscardChance: 0.5 },
];
/** Os veios de cobre e ferro existem na partida individual a partir da v8 e na Costa a partir da v114. */
/** Ouro (ADR 0227), Wiki (Java): 4 tentativas por chunk, Y −64 a 32 com pico em −16, veio de 0 a 13; o lote de Y −64 a −48 (1/2 por chunk) e o de badlands (sem esse bioma) ficam de fora. Anexada depois dos metais: o sorteio é por índice. */
export const ORVALIS_GOLD_RULES: readonly OreRule[] = [
  { blockId: T.GOLD_ORE, veinsPerChunk: 4, veinSize: 1, veinSizeMax: 13, minY: -64, maxY: 32, peakY: -16, airDiscardChance: 0.5 },
];
/** Diamante (ADR 0228), Wiki (Java), os 4 lotes sobre Y −63 a 16 (uniformes; mais raros em cima só pelo lote 4): 7 veios de 1–5 (descarte 50 %), 1/9 de veio de 1–23 (70 %), 4 de 1–10 (100 %) e 2 de 1–10 em Y −63 a −4 (50 %). Depois do ouro: o sorteio é por índice. */
export const ORVALIS_DIAMOND_RULES: readonly OreRule[] = [
  { blockId: T.DIAMOND_ORE, veinsPerChunk: 7, veinSize: 1, veinSizeMax: 5, minY: -63, maxY: 16, airDiscardChance: 0.5 },
  { blockId: T.DIAMOND_ORE, veinsPerChunk: 1 / 9, veinSize: 1, veinSizeMax: 23, minY: -63, maxY: 16, airDiscardChance: 0.7 },
  { blockId: T.DIAMOND_ORE, veinsPerChunk: 4, veinSize: 1, veinSizeMax: 10, minY: -63, maxY: 16, airDiscardChance: 1 },
  { blockId: T.DIAMOND_ORE, veinsPerChunk: 2, veinSize: 1, veinSizeMax: 10, minY: -63, maxY: -4, airDiscardChance: 0.5 },
];
/**
 * Cogumelos (ADR 0237, Minecraft Wiki "Red Mushroom"/"Brown Mushroom"): cada chunk tem `chunkChance` de ganhar uma mancha de cada cor (a Wiki dá 1/8 ao vermelho e 1/4 ao marrom; o Orvalis usa 1/8 aos dois, porque o azul é invenção dele);
 * a mancha é um círculo de `radius` blocos com `density` das colunas ocupadas. Só nasce onde a luz é baixa (a Wiki: ≤ 12): sob a copa de uma árvore, sobre grama ou terra, ou no chão de uma gruta. Função pura da seed e da coluna.
 */
export const MUSHROOM_GEN = { chunkChance: 1 / 8, radius: 4, density: 0.3 } as const;
/**
 * Flores (ADR 0260, Minecraft Wiki "Flower"/"Dandelion"/"Poppy"/"Blue Orchid"/"Oxeye Daisy"): a Wiki dá as flores em grama e terra, uma cor por mancha no campo de flores, mas **não dá densidade**; os números são do Orvalis.
 * Cada chunk tem `chunkChance` de ganhar uma mancha de uma cor dominante (dente-de-leão, papoula, orquídea-azul ou margarida, sorteada pelo chunk; `minority` das flores saem de outra cor sorteada, como a planície da Wiki); a mancha é um círculo de `radius` blocos com `density` das colunas ocupadas e pode passar para o chunk vizinho.
 * Só em grama, fora da clareira da chegada e fora da aldeia (`flowerBlocked`). Só a Costa, a partir da v124; o gerador da partida individual não muda. Função pura da seed e da coluna.
 */
export const FLOWER_GEN = { chunkChance: 1 / 3, radius: 5, density: 0.35, minority: 0.25 } as const;
export const hasFlowers = (version: number): boolean => version >= 124;
export const hasMushrooms = (version: number): boolean => (version >= 100 ? version >= 117 : version >= 11);
export const hasDiamondOre = (version: number): boolean => (version >= 100 ? version >= 116 : version >= 10);
export const hasGoldOre = (version: number): boolean => (version >= 100 ? version >= 115 : version >= 9);
export const hasMetalOres = (version: number): boolean => (version >= 100 ? version >= 114 : version >= 8);
export const ORVALIS_ORE_RULES: readonly OreRule[] = [
  { blockId: T.COAL_ORE, veinsPerChunk: 20, veinSize: 4, veinSizeMax: 30, minY: -60, maxY: 90, peakY: 40, airDiscardChance: 0.5 },
];
const CLEARING = 6;
/** Faixa de mar em volta da região: o relevo desce até o fundo do mar nas bordas (a parede invisível do motor fica dentro da água). */
const SEA_BAND = 20;
/** Lado da grade de sorteio das árvores: uma raiz por célula da grade. */
const GRID = 5;
const sm = (k: number): number => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

const NO_TREES: readonly Tree[] = [];

export class OrvalisGenerator implements TerrainGen {
  readonly world = 'orvalis' as const;
  readonly region: Region = REGION_V6;
  readonly arrival: Arrival;
  // Conteúdo próprio do Titã: vazio aqui (o motor lê os mesmos campos em todo mundo; ver `TerrainGen`).
  readonly surfaceItems: TerrainGen['surfaceItems'] = [];
  readonly plates: TerrainGen['plates'] = [];
  readonly dryReeds: TerrainGen['dryReeds'] = [];
  readonly reeds: TerrainGen['reeds'] = [];
  readonly nutPlants: TerrainGen['nutPlants'] = [];
  readonly den = null;
  reedsFor(): Array<{ x: number; y: number; z: number }> { return []; }
  planEmber(): Array<{ x: number; z: number }> { return []; }

  private readonly nLand: Noise;
  private readonly nHills: Noise;
  private readonly nSea: Noise;
  private readonly nRiver: Noise;
  private readonly nMount: Noise;
  private readonly nBiome: Noise;
  private readonly nForest: Noise;
  private readonly nReef: Noise;
  private readonly cols = new Map<number, Column>();
  private readonly treeCells = new Map<number, Tree | null>();
  private readonly near = new Map<number, readonly Tree[]>();
  private readonly ores = new Map<number, { id: number; pri: number }>();
  private readonly oreDone = new Set<number>();
  private readonly oreReady = new Set<number>();
  private grutaList: Gruta[] | null = null;
  private grutaCells: Set<number> | null = null;

  constructor(readonly seed: number, readonly version: number = ORVALIS_GENERATOR_VERSION) {
    this.nLand = new Noise(derive(seed, PURPOSE.relevo));
    this.nHills = new Noise(derive(seed, PURPOSE.colinas));
    this.nSea = new Noise(derive(seed, PURPOSE.mar));
    this.nRiver = new Noise(derive(seed, PURPOSE.rio));
    this.nMount = new Noise(derive(seed, PURPOSE.montanha));
    this.nBiome = new Noise(derive(seed, PURPOSE.bioma));
    this.nForest = new Noise(derive(seed, PURPOSE.bosque));
    this.nReef = new Noise(derive(seed, PURPOSE.recife));
    this.arrival = this.findArrival();
  }

  inRegion(x: number, z: number): boolean { return inRegion(x, z, this.region); }

  // ---- Grutas (v7; Costa v110) ----

  /** Este gerador escava grutas? Solo a partir da v7; a Costa a partir da v110. */
  protected get hasGruta(): boolean { return (this.version >= 7 && this.version < 100) || this.version >= 110; }
  /** Quadrantes que podem ter gruta (a Costa só usa o do norte). */
  protected grutaQuadrants(): readonly number[] { return [0, 1, 2, 3]; }
  /** Quantas grutas no máximo (uma por quadrante na ilha; a Costa, uma só). */
  protected grutaMax(): number { return 4; }
  /** A coluna pode abrigar câmara ou túnel? A Costa recusa o que encosta no muro, nos acampamentos ou nas casas. */
  protected grutaAllowed(_x: number, _z: number): boolean { return true; }

  get grutas(): readonly Gruta[] {
    if (!this.hasGruta) return [];
    if (!this.grutaList) this.buildGrutas();
    return this.grutaList!;
  }

  private buildGrutas(): void {
    const list: Gruta[] = [], cells = new Set<number>(), seed = this.seed ^ 0x6a7b;
    const key = (x: number, y: number, z: number): number => ((x + 4096) * 8192 + (z + 4096)) * 512 + (y + 64);
    const w = (this.region.max - this.region.min) / 2, cl = this.arrival.clearing, ax = cl.x0 + cl.size / 2, az = cl.z0 + cl.size / 2;
    for (const q of this.grutaQuadrants()) {
      if (list.length >= this.grutaMax()) break;
      const qx = q & 1, qz = q >> 1;
      for (let k = 0; k < GRUTA.attempts; k++) {
        const x = this.region.min + qx * w + 8 + Math.floor(hash2(seed, q * 100 + k, 1) * (w - 16)), z = this.region.min + qz * w + 8 + Math.floor(hash2(seed, q * 100 + k, 2) * (w - 16));
        const top = this.column(x, z).top;
        if (top < GRUTA.minTop || Math.hypot(x - ax, z - az) < GRUTA.arrivalGap || !this.grutaAllowed(x, z)) continue;
        const r = GRUTA.rMin + Math.floor(hash2(seed, q * 100 + k, 3) * (GRUTA.rMax - GRUTA.rMin + 1)), h = GRUTA.hMin + Math.floor(hash2(seed, q * 100 + k, 4) * (GRUTA.hMax - GRUTA.hMin + 1));
        const gy = Math.max(65, Math.min(top - 9, 74));
        let roofOk = true;
        for (let i = 0; i < 8 && roofOk; i++) {
          const a = (i / 8) * Math.PI * 2, rx = x + Math.round(Math.cos(a) * (r + 2)), rz = z + Math.round(Math.sin(a) * (r + 2));
          roofOk = this.inRegion(rx, rz) && this.column(rx, rz).top >= gy + h + GRUTA.roof && this.grutaAllowed(rx, rz);
        }
        if (!roofOk) continue;
        const a0 = Math.floor(hash2(seed, q * 100 + k, 5) * 8); let path: Array<[number, number, number]> | null = null;
        for (let d = 0; d < 8 && !path; d++) {
          const a = ((a0 + d) / 8) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), p: Array<[number, number, number]> = [];
          for (let t = -2; t <= GRUTA.maxSteps; t++) {
            const px = x + Math.round(dx * (r + t)), pz = z + Math.round(dz * (r + t)), py = gy + Math.max(0, Math.floor(t / GRUTA.run));
            if (!this.inRegion(px, pz) || !this.grutaAllowed(px, pz)) break;
            p.push([px, py, pz]);
            if (t > 0 && py + 2 >= this.column(px, pz).top) { path = p; break; }
          }
        }
        if (!path) continue;
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let y = gy - 1; y <= gy + h; y++) {
          const dy = y < gy ? 0 : (y - gy) / h;
          if ((dx * dx + dz * dz) / (r * r) + dy * dy <= 1) cells.add(key(x + dx, y, z + dz));
        }
        for (const [px, py, pz] of path) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (let y = py; y <= py + 2; y++) cells.add(key(px + dx, y, pz + dz));
        const e = path[path.length - 1];
        list.push({ x, y: gy, z, r, h, exit: { x: e[0], y: e[1], z: e[2] } });
        break; // uma por quadrante
      }
    }
    this.grutaList = list; this.grutaCells = cells;
  }

  /** A célula faz parte de uma gruta (câmara ou túnel)? */
  private inGruta(x: number, y: number, z: number): boolean {
    if (!this.grutaCells) this.buildGrutas();
    return this.grutaCells!.has(((x + 4096) * 8192 + (z + 4096)) * 512 + (y + 64));
  }

  /** Bioma da coluna: `true` = Bosque de Sakura (cerejeiras); `false` = Campos. */
  sakura(x: number, z: number): boolean { return this.nBiome.fbm2(x / 60 + 3.5, z / 60 + 8.5, 2) > 0.2; }

  // ---- Relevo ----

  /** Altura do terreno sem a clareira da chegada (pura em x, z). */
  private rawTop(x: number, z: number): number {
    let h = 69 + 6 * this.nLand.fbm2(x / 70 + 0.5, z / 70 + 0.5, 3) + 3 * this.nHills.fbm2(x / 26 + 5.5, z / 26 + 1.5, 3);
    const m = this.nMount.fbm2(x / 80 + 2.5, z / 80 + 6.5, 3); // montanhas: onde o ruído passa de 0,05, o terreno sobe até ~35 blocos
    if (m > 0.05) h += (m - 0.05) * 110;
    const s = this.nSea.fbm2(x / 110 + 7.5, z / 110 + 3.5, 2); // baías e lagos interiores: onde o ruído é baixo o terreno cede ao fundo do mar
    if (s < -0.3) h = h + (46 - h) * sm((-0.3 - s) / 0.25) * 0.8;
    const r = Math.abs(this.nRiver.noise2(x / 48 + 1.5, z / 48 + 9.5)); // rios: faixas finas onde o ruído cruza zero, cavadas até 3 blocos abaixo do mar
    const bank = 1 - r / 0.05;
    if (bank > 0 && h >= 63) h += (61 - h) * sm(bank) * (1 - sm((h - 72) / 10));
    const edge = Math.min(x - this.region.min, this.region.max - 1 - x, z - this.region.min, this.region.max - 1 - z) + 6 * this.nLand.noise2(x / 17 + 9.5, z / 17 + 4.5); // mar em volta da ilha, com a costa ondulada
    if (edge < SEA_BAND) h -= sm((SEA_BAND - edge) / SEA_BAND) * (h - 44);
    return Math.round(h);
  }

  column(x: number, z: number): Column {
    const key = (x + 4096) * 8192 + (z + 4096);
    const hit = this.cols.get(key);
    if (hit) return hit;
    const col = this.computeColumn(x, z);
    this.cols.set(key, col);
    return col;
  }

  protected computeColumn(x: number, z: number): Column {
    const c = this.arrival.clearing;
    const inClear = x >= c.x0 && x < c.x0 + c.size && z >= c.z0 && z < c.z0 + c.size;
    const top = inClear ? this.arrival.y - 1 : this.rawTop(x, z);
    if (inClear) return { top, surface: T.GRASS, sub: T.DIRT };
    const slope = Math.max(Math.abs(this.rawTop(x + 1, z) - top), Math.abs(this.rawTop(x - 1, z) - top), Math.abs(this.rawTop(x, z + 1) - top), Math.abs(this.rawTop(x, z - 1) - top));
    if (top <= 65) return { top, surface: T.BEACH, sub: T.BEACH }; // praia, margem de rio e fundo do mar
    if (top >= 86 || slope >= 4) return { top, surface: T.STONE, sub: T.STONE }; // picos e paredões
    return { top, surface: T.GRASS, sub: T.DIRT };
  }

  // ---- Chegada ----

  /** Clareira plana de grama a que o jogador chega, e o olhar voltado para a água mais próxima (ou para o centro da ilha). */
  protected findArrival(): Arrival {
    const base = derive(this.seed, PURPOSE.chegada);
    const flat = (x0: number, z0: number): number | null => { // alvo = nível do centro; só vale se tudo é grama seca, plana e longe da pedra
      let lo = Infinity, hi = -Infinity;
      for (let z = z0 - 2; z < z0 + CLEARING + 2; z++) for (let x = x0 - 2; x < x0 + CLEARING + 2; x++) {
        const t = this.rawTop(x, z);
        if (t < 67 || t > 78) return null;
        lo = Math.min(lo, t); hi = Math.max(hi, t);
      }
      return hi - lo <= 2 ? Math.round((lo + hi) / 2) : null;
    };
    let pick: { x0: number; z0: number; level: number } | null = null;
    const span = this.region.max - this.region.min - 2 * (SEA_BAND + 6);
    for (let k = 0; k < 800 && !pick; k++) {
      const x0 = Math.floor(hash2(base, k, 11) * span) + this.region.min + SEA_BAND + 6, z0 = Math.floor(hash2(base, k, 23) * span) + this.region.min + SEA_BAND + 6;
      const level = flat(x0, z0);
      if (level !== null) pick = { x0, z0, level };
    }
    if (!pick) pick = { x0: -3, z0: -3, level: 68 }; // reserva (a clareira é nivelada de qualquer jeito)
    const cx = pick.x0 + CLEARING / 2, cz = pick.z0 + CLEARING / 2;
    let best = { d: Infinity, dx: -cx, dz: -cz };
    for (let a = 0; a < 16; a++) { // água mais próxima numa varredura de 16 direções
      const ang = (a * Math.PI) / 8, dx = Math.cos(ang), dz = Math.sin(ang);
      for (let d = 4; d <= 60 && d < best.d; d += 2) if (this.rawTop(Math.round(cx + dx * d), Math.round(cz + dz * d)) <= 63) { best = { d, dx: dx * d, dz: dz * d }; break; }
    }
    return { x: cx, y: pick.level + 1, z: cz, yaw: Math.atan2(-best.dx, -best.dz), clearing: { x0: pick.x0, z0: pick.z0, size: CLEARING } };
  }

  // ---- Árvores ----

  /** A árvore da célula (gx, gz) da grade de sorteio, ou null: depende só da seed e das colunas dela (nunca de outras árvores). */
  private treeIn(gx: number, gz: number): Tree | null {
    const ck = (gx + 1024) * 2048 + (gz + 1024);
    if (this.treeCells.has(ck)) return this.treeCells.get(ck)!;
    const base = derive(this.seed, PURPOSE.arvore);
    const x = gx * GRID + Math.floor(hash2(base, ck, 1) * GRID), z = gz * GRID + Math.floor(hash2(base, ck, 2) * GRID);
    let tree: Tree | null = null;
    const c = this.arrival.clearing;
    const inside = x >= this.region.min + 4 && x < this.region.max - 4 && z >= this.region.min + 4 && z < this.region.max - 4;
    const nearClearing = x >= c.x0 - 4 && x < c.x0 + c.size + 4 && z >= c.z0 - 4 && z < c.z0 + c.size + 4;
    if (inside && !nearClearing) {
      const col = this.column(x, z), sak = this.sakura(x, z);
      const density = (sak ? 0.5 : 0.2) + 0.35 * Math.max(0, this.nForest.fbm2(x / 34 + 4.5, z / 34 + 2.5, 2)); // mata em manchas
      if (col.surface === T.GRASS && col.top >= 66 && hash2(base, ck, 3) < density) {
        const p = hash2(base, ck, 4);
        const sp: Species = sak ? (p < 0.8 ? 'cherry' : 'oak') : p < 0.55 ? 'oak' : p < 0.9 ? 'birch' : 'cherry';
        tree = { x, z, top: col.top, h: 4 + Math.floor(hash2(base, ck, 5) * 3) + (sp === 'birch' ? 1 : 0), sp, seed: Math.floor(hash2(base, ck, 6) * 4294967296) };
      }
    }
    this.treeCells.set(ck, tree);
    return tree;
  }

  /** Árvores cujo tronco ou copa pode tocar a coluna (x, z): raiz a até 3 blocos de distância. */
  protected treesNear(x: number, z: number): readonly Tree[] {
    const key = (x + 4096) * 8192 + (z + 4096), hit = this.near.get(key);
    if (hit) return hit;
    let out: Tree[] | null = null;
    for (let gz = Math.floor((z - 3 - (GRID - 1)) / GRID); gz <= Math.floor((z + 3) / GRID); gz++) for (let gx = Math.floor((x - 3 - (GRID - 1)) / GRID); gx <= Math.floor((x + 3) / GRID); gx++) {
      const t = this.treeIn(gx, gz);
      if (t && Math.abs(t.x - x) <= 3 && Math.abs(t.z - z) <= 3) (out ??= []).push(t);
    }
    const r = out ?? NO_TREES;
    this.near.set(key, r);
    return r;
  }

  /** Bloco (tora ou folha) que a árvore põe na célula, ou 0. */
  protected treeBlock(t: Tree, x: number, y: number, z: number): number {
    return treeBlockOf(t, x, y, z);
  }

  /** O recife da coluna (v6, ADR 0136), ou null: altura do monte de coral, a planta de cima (0 = nenhuma) e a família (0–4). Só em fundo de areia, com `REEF.minDepth` a `REEF.maxDepth` de água, onde o ruído passa do limiar. */
  private reefInfo(x: number, z: number, top: number): { h: number; plant: number } | null {
    const depth = LAKE_LAST_Y - top;
    if (depth < REEF.minDepth || depth > REEF.maxDepth || top > 60) return null;
    const cl = this.arrival.clearing;
    if (this.column(x, z).surface !== T.BEACH || (x >= cl.x0 && x < cl.x0 + cl.size && z >= cl.z0 && z < cl.z0 + cl.size)) return null;
    if (this.nReef.fbm2(x / REEF.scale + 3.5, z / REEF.scale + 8.5, 2) < REEF.threshold) return null;
    const r = hash2(this.seed ^ 0x7e1, x, z), r2 = hash2(this.seed ^ 0x3a9, x, z);
    const fam = Math.floor(hash2(this.seed ^ 0x2c5, Math.floor(x / REEF.famCell), Math.floor(z / REEF.famCell)) * 5);
    const h = Math.min(depth - 2, r < REEF.h0 ? 0 : r < REEF.h1 ? 1 : 2); // a planta de cima fica no máximo em Y = 62: a superfície nunca é tocada
    return { h, plant: r2 < REEF.plant ? T.CORAL + fam : r2 < REEF.fan ? T.CORAL_FAN + fam : 0 };
  }

  /** Bloco do recife na célula `(x, y, z)` acima do piso `top` (0 = nada): monte de coral vivo e, por cima, coral ou gorgônia. */
  private reefBlock(x: number, y: number, z: number, top: number): number {
    const k = y - top;
    if (k < 1 || k > 3) return 0;
    const r = this.reefInfo(x, z, top);
    if (!r) return 0;
    if (k <= r.h) return T.CORAL_BLOCK + Math.floor(hash2(this.seed ^ 0x2c5, Math.floor(x / REEF.famCell), Math.floor(z / REEF.famCell)) * 5);
    return k === r.h + 1 ? r.plant : 0;
  }

  /** Planta aquática da célula `(x, y, z)` acima do piso `top` (0 = só água): erva marinha, erva alta ou alga, pela regra pura `FLORA` (v5, ADR 0135). */
  private floraBlock(x: number, y: number, z: number, top: number): number {
    const k = y - top, depth = LAKE_LAST_Y - top; // k = altura sobre o piso; depth = blocos de água acima do piso (top + 1 até a superfície)
    if (k < 1 || k > 13 || depth < 2 || top > 61) return 0;
    if (this.version >= 6 && this.reefInfo(x, z, top) !== null) return 0; // no recife não há erva marinha nem alga (v6)
    const c = this.column(x, z);
    if (c.surface !== T.BEACH || this.arrival.clearing && x >= this.arrival.clearing.x0 && x < this.arrival.clearing.x0 + this.arrival.clearing.size && z >= this.arrival.clearing.z0 && z < this.arrival.clearing.z0 + this.arrival.clearing.size) return 0;
    const r = hash2(this.seed ^ 0x51ea, x, z), r2 = hash2(this.seed ^ 0xa17, x, z);
    if (depth >= FLORA.kelpMinDepth && r < FLORA.kelp) {
      const h = Math.min(depth - 2, FLORA.kelpBase + Math.floor(r2 * FLORA.kelpSpread));
      return k < h ? T.KELP : k === h ? T.KELP_TOP : 0;
    }
    if (r >= FLORA.kelp && r < FLORA.kelp + FLORA.seagrass) {
      if (depth >= 3 && r2 < FLORA.tallShare) return k === 1 ? T.SEAGRASS_TALL : k === 2 ? T.SEAGRASS_TALL_TOP : 0;
      return k === 1 ? T.SEAGRASS : 0;
    }
    return 0;
  }

  /** Cogumelo da coluna `(x, z)` pela mancha do chunk (ADR 0237): vermelho, azul ou 0. Só a regra de mancha; quem chama confere o apoio e a sombra. */
  private mushroomPatch(x: number, z: number): number {
    const cx = x >> 4, cz = z >> 4;
    for (let k = 0; k < 2; k++) {
      const salt = k === 0 ? 0x6d51 : 0x6d52;
      if (hash2(this.seed ^ salt, cx, cz) >= MUSHROOM_GEN.chunkChance) continue;
      const px = cx * 16 + Math.floor(hash2(this.seed ^ (salt + 0x10), cx, cz) * 16), pz = cz * 16 + Math.floor(hash2(this.seed ^ (salt + 0x20), cx, cz) * 16);
      if (Math.hypot(x - px, z - pz) > MUSHROOM_GEN.radius || hash2(this.seed ^ (salt + 0x30), x, z) >= MUSHROOM_GEN.density) continue;
      return k === 0 ? T.MUSHROOM_RED : T.MUSHROOM_BLUE;
    }
    return 0;
  }

  /** Flor da coluna `(x, z)` pela mancha de algum dos 9 chunks em volta (ADR 0260): o id da flor ou 0. Só a regra de mancha; quem chama confere o piso. */
  private flowerPatch(x: number, z: number): number {
    const cx = x >> 4, cz = z >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const qx = cx + dx, qz = cz + dz;
      if (hash2(this.seed ^ 0x7f10, qx, qz) >= FLOWER_GEN.chunkChance) continue;
      const px = qx * 16 + Math.floor(hash2(this.seed ^ 0x7f20, qx, qz) * 16), pz = qz * 16 + Math.floor(hash2(this.seed ^ 0x7f30, qx, qz) * 16);
      if (Math.hypot(x - px, z - pz) > FLOWER_GEN.radius || hash2(this.seed ^ 0x7f40, x, z) >= FLOWER_GEN.density) continue;
      const own = hash2(this.seed ^ 0x7f60, x, z) < FLOWER_GEN.minority; // uma minoria de outra cor dentro da mancha
      return T.FLOWER_DANDELION + Math.min(3, Math.floor(hash2(this.seed ^ (own ? 0x7f70 : 0x7f50), own ? x : qx, own ? z : qz) * 4));
    }
    return 0;
  }

  /** Coluna onde o gerador nunca põe flor (a aldeia da Costa); a base não tem nenhuma. */
  protected flowerBlocked(_x: number, _z: number): boolean { return false; }

  /** Flor na célula de ar logo acima do piso de grama (v124 da Costa), fora da clareira da chegada. */
  private flowerOnGround(x: number, z: number, c: Column): number {
    if (c.top <= LAKE_LAST_Y || c.surface !== T.GRASS) return 0;
    const cl = this.arrival.clearing;
    if (cl && x >= cl.x0 && x < cl.x0 + cl.size && z >= cl.z0 && z < cl.z0 + cl.size) return 0;
    if (this.flowerBlocked(x, z)) return 0;
    return this.flowerPatch(x, z);
  }

  /** Cogumelo na célula de ar `(x, y, z)` logo acima do piso `top` (v11): sob a copa de uma árvore, em grama ou terra, fora da clareira da chegada. */
  private mushroomOnGround(x: number, y: number, z: number, c: Column): number {
    if (c.top <= LAKE_LAST_Y || (c.surface !== T.GRASS && c.surface !== T.DIRT)) return 0;
    const m = this.mushroomPatch(x, z);
    if (!m) return 0;
    const cl = this.arrival.clearing;
    if (cl && x >= cl.x0 && x < cl.x0 + cl.size && z >= cl.z0 && z < cl.z0 + cl.size) return 0;
    const ts = this.treesNear(x, z);
    for (let i = 0; i < ts.length; i++) for (let dy = 1; dy <= 12; dy++) if (this.treeBlock(ts[i], x, y + dy, z)) return m; // há copa ou tronco acima: a luz é baixa
    return 0;
  }

  /** Voxel da base (sem edições) em coordenadas globais. */
  blockAt(x: number, y: number, z: number): number {
    if (y <= Y_MIN) return T.BEDROCK;
    const c = this.column(x, z);
    if (y > c.top) {
      if (y <= LAKE_LAST_Y) { const f = (this.version >= 6 ? this.reefBlock(x, y, z, c.top) : 0) || (this.version >= 5 ? this.floraBlock(x, y, z, c.top) : 0); return f || T.LAKE; } // v5: flora marinha; v6: recifes de coral
      const ts = this.treesNear(x, z);
      for (let i = 0; i < ts.length; i++) { const b = this.treeBlock(ts[i], x, y, z); if (b) return b; }
      if (y === c.top + 1 && hasFlowers(this.version)) { const f = this.flowerOnGround(x, z, c); if (f) return f; } // Costa v124: flores na grama (ADR 0260)
      if (y === c.top + 1 && hasMushrooms(this.version)) return this.mushroomOnGround(x, y, z, c); // v11 / Costa v117: cogumelo sob a copa (ADR 0237)
      return T.AIR;
    }
    if (this.hasGruta && this.inGruta(x, y, z)) return hasMushrooms(this.version) && y > Y_MIN + 1 && !this.inGruta(x, y - 1, z) ? this.mushroomPatch(x, z) : T.AIR; // v7 / Costa v110: gruta escavada (ADR 0209); v11 / Costa v117: cogumelo no chão dela (ADR 0237)
    if (y === c.top) return c.surface;
    if (y >= c.top - 3) return c.sub;
    if (this.version >= 2) { const o = this.oreAt(x, y, z); if (o !== null) return o; } // v2: minério de carvão enterrado
    return T.STONE;
  }

  /** Minério da célula (v2), ou `null`. Garante que os 3 × 3 chunks em volta já foram gerados, porque um veio passa de um chunk para o vizinho (o resultado nunca depende da ordem de leitura). */
  private oreAt(x: number, y: number, z: number): number | null {
    const cx = x >> 4, cz = z >> 4, rk = (cx + 512) * 1024 + (cz + 512);
    if (!this.oreReady.has(rk)) {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.genOreChunk(cx + dx, cz + dz);
      this.oreReady.add(rk);
    }
    return this.ores.get(((x + 4096) * 8192 + (z + 4096)) * 512 + (y + 64))?.id ?? null;
  }

  private genOreChunk(cx: number, cz: number): void {
    const ck = (cx + 512) * 1024 + (cz + 512);
    if (this.oreDone.has(ck)) return;
    this.oreDone.add(ck);
    if (!this.inRegion(cx * 16 + 8, cz * 16 + 8) && !this.inRegion(cx * 16, cz * 16) && !this.inRegion(cx * 16 + 15, cz * 16 + 15)) return;
    const replaceable = (x: number, y: number, z: number): boolean => y > Y_MIN && this.inRegion(x, z) && y < this.column(x, z).top - 3;
    const exposed = (x: number, y: number, z: number): boolean => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => y + dy > this.column(x + dx, z + dz).top && y + dy > LAKE_LAST_Y);
    (hasMetalOres(this.version) ? [...ORVALIS_ORE_RULES, ...ORVALIS_METAL_RULES, ...(hasGoldOre(this.version) ? ORVALIS_GOLD_RULES : []), ...(hasDiamondOre(this.version) ? ORVALIS_DIAMOND_RULES : [])] : ORVALIS_ORE_RULES).forEach((rule, ri) => {
      const rng = mulberry32((derive(this.seed, PURPOSE.mina) ^ Math.imul(ck + 1, 0x9e3779b1) ^ Math.imul(ri + 1, 0x85ebca6b)) >>> 0);
      const n = attemptsFor(rng, rule.veinsPerChunk);
      for (let k = 0; k < n; k++) {
        const x = cx * 16 + Math.floor(rng() * 16), z = cz * 16 + Math.floor(rng() * 16), y = sampleOreY(rng, rule), pri = ri * 1e10 + ck * 1000 + k;
        for (const [vx, vy, vz] of veinCells(rng, x, y, z, rule, replaceable, exposed)) {
          const key = ((vx + 4096) * 8192 + (vz + 4096)) * 512 + (vy + 64), old = this.ores.get(key);
          if (!old || pri < old.pri) this.ores.set(key, { id: rule.blockId, pri });
        }
      }
    });
  }
}

/**
 * **Aldeia da Costa** (ADR 0142, `COSTA_GENERATOR_VERSION` 100): o terreno **não é sorteado** — vem de um mapa feito à mão (`costaData.ts`, gerado de `assets-src/orvalis-voxel/cenarios/aldeia-da-costa/` por
 * `make-orvalis-costa.py`): altura por coluna, material pela máscara, muro de pedra, cercas e porteiras de carvalho, árvores (só carvalho) e a chegada no portão da praia. É a sala 102; a partida individual segue
 * com o relevo por ruído (`ORVALIS_GENERATOR_VERSION`). Herda do `OrvalisGenerator` o que continua valendo — flora marinha, recifes e veios de carvão (regras v6) — e a fauna espalhada de `faunaSpecs`; soma os animais dos
 * cercados (`farmFauna`). Muda o mapa, o muro ou a regra → versão nova.
 */
export const COSTA_GENERATOR_VERSION = 124; // 124 (ADR 0260): flores na grama fora da aldeia (`FLOWER_GEN`, `T.FLOWER_*`; o resto é a v123); 123 (ADR 0253): teias no teto da caverna e do labirinto (`T.COBWEB`; o mapa é o da v122); 122 (ADR 0251): a Rainha das Aranhas na câmara do labirinto (`TerrainGen.queen`; o mapa é o da v121); 121 (ADR 0250): o Labirinto das Aranhas sob o salão (corredores 3 × 4, salão redondo, câmara da Rainha vazia; a escada em espiral desce até ele; `labirinto.ts`); 120 (ADR 0249): poças em platôs na caverna (aquífero; o resto é a v119); 119 (ADR 0248): a grande caverna sob a montanha (mapa de altura, lagos, escada em espiral; `caverna.ts`); 118 (ADR 0247): entrada da mina na montanha (túnel, portal e antecâmara; `mina.ts`); 117 (ADR 0237): cogumelos sob as árvores e nas grutas; 116 (ADR 0228): veios de diamante;  115 (ADR 0227): veios de ouro;  114 (ADR 0226): veios de cobre e de ferro; 113 (ADR 0225): as portas das casas são de carvalho, não de junco (o junco é só do Titã); 112 (ADR 0213): Tomé e Gaspar entram no encontro do meio-dia (nas pontas da rua, x 4,5 e 10,5); 111 (ADR 0211): as tarefas dos NPCs seguem as trilhas e a Casa 3 entra nelas (nós T3s/T3out/T3in/T3a/T3t, porta oeste); 110 (ADR 0209): uma gruta na montanha ao norte, fora do muro (câmara + túnel de 3 × 3); 109 (ADR 0204): 109 (ADR 0204): o Tomé e o Gaspar dormem na Casa 1 (camas de x −11 e −9; trilha nova da rua até a porta norte, nós `V1`/`D1out`/`D1in`/`N1`/`N2`) e seguem o roteiro do dia; a sala ainda abre arquivo da v108; 108 (ADR 0203): o Tomé e o Gaspar Barrodoce na rua principal (só rota e fala; não mexe nos blocos); a sala ainda abre arquivo da v107; 107 (ADR 0160, Fase 4): a Amélia alimenta os cercados por GOAP (`NpcSpec.feed`; nós `Cm`/`Cn`/`Co` do corredor entre os cercados nas trilhas); a sala ainda abre arquivo da v106;  // 106 (ADR 0160): o Bento mantém a lavoura por GOAP (`NpcSpec.farm`, nó `Bau` das trilhas) e o rebanho inicial tem pelo menos 2 de cada espécie; a sala ainda abre arquivo da v105; 105 (ADR 0158): um Baú de Carvalho em cada casa e 2 tochas de parede em cada casa e no Celeiro; a sala ainda abre arquivo da v104, v103 e v102; 104 (ADR 0156): mobília das casas (camas, mesas com cadeiras, Mesa de Carpintaria e Fornalha); a sala ainda abre arquivo da v102 e da v103; 103 (ADR 0155): duas camas na Casa 2 (dos NPCs); a sala ainda abre arquivo da v102 (sem camas, os NPCs só trabalham); 102 (ADR 0149): Casa 1, 2, 3 e Celeiro (paredes de carvalho, telhado de degraus, alçapões nas janelas, portas na entrada); um arquivo salvo da v101 é recusado (a sala recomeça; o antigo fica na cópia `.bak` do servidor); 101 (ADR 0147): 4 acampamentos de goblins fora do muro; 100 era a aldeia sem eles (um arquivo salvo da sala 100 é recusado: a sala começa de novo, o antigo fica numa cópia `.bak` do servidor)
export const COSTA_LEGACY_VERSION = 100;
/** As construções da aldeia (ADR 0149), na ordem das bases do pacote; só a partir da v102. */
const COSTA_BUILDS: readonly Building[] = COSTA_PLAN.bases.map((b, i) => ({ ...COSTA_BUILDINGS[i], caixa: b.caixa }));
/** Acampamentos do Grunho (ADR 0147), fora do muro, em terreno quase plano (achados no mapa pela altura e pelo material): o gerador aplaina uma clareira de terra batida de `CAMP_FLAT_R` m (na altura mediana do local), com rampa até `CAMP_BLEND_R`, tira as árvores de perto e põe a Fogueira no centro e 12 lugares numa roda de `CAMP_RING_R` m. */
export const COSTA_CAMP_SITES: ReadonlyArray<{ id: string; x: number; z: number }> = [{ id: 'oeste', x: -38, z: 4 }, { id: 'sudoeste', x: -32, z: 28 }, { id: 'nordeste', x: 35, z: -10 }, { id: 'sudeste', x: 37, z: 26 }];
export const CAMP_SIZE = 12, CAMP_FLAT_R = 5.5, CAMP_BLEND_R = 12, CAMP_RING_R = 3.5, CAMP_TREE_R = 10;
const COSTA_N = 128, COSTA_MIN = -64;
const b64 = (s: string): Uint8Array => {
  const al = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', out: number[] = [];
  let acc = 0, bits = 0;
  for (const ch of s) { const v = al.indexOf(ch); if (v < 0) continue; acc = (acc << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); acc &= (1 << bits) - 1; } }
  return Uint8Array.from(out);
};
const COSTA_H = b64(COSTA_HEIGHT_B64), COSTA_M = b64(COSTA_MASK_B64);
const costaIdx = (x: number, z: number): number => (z - COSTA_MIN) * COSTA_N + (x - COSTA_MIN);
const costaIn = (x: number, z: number): boolean => x >= COSTA_MIN && x < COSTA_MIN + COSTA_N && z >= COSTA_MIN && z < COSTA_MIN + COSTA_N;
const cellKey = (x: number, z: number): number => (x + 256) * 1024 + (z + 256);
/** Caixa [x0, z0, x1, z1] do muro: a vila (ADR 0209). */
const COSTA_WALL_BOX: readonly [number, number, number, number] = COSTA_PLAN.muro.celulas.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)] as [number, number, number, number], [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number]);
const COSTA_WALL = new Set(COSTA_PLAN.muro.celulas.map(([x, z]) => cellKey(x, z)));
const COSTA_FENCE = new Set(COSTA_PLAN.cercas.celulas.map(([x, z]) => cellKey(x, z)));
const COSTA_GATES = new Map(COSTA_PLAN.cercados.map((c) => [cellKey(c.porteira[0], c.porteira[1]), c.porteira] as const)); // as porteiras ficam no vão da cerca
const COSTA_GATE_X = (x: number, z: number): boolean => COSTA_FENCE.has(cellKey(x - 1, z)) || COSTA_FENCE.has(cellKey(x + 1, z)); // o painel corre em X se há cerca nos lados de leste e oeste
/** Animais dos cercados (a Wiki põe os animais na criação; as espécies e as quantidades são escolha do mapa): cercado A = 3 galinhas e 1 porco; cercado B = 2 vacas e 2 ovelhas. */
/** A rota do Bento (ADR 0152), em centros de célula na faixa de grama entre os talhões 1 e 2 e na linha de baixo deles: capina cada canteiro de frente (8 s) e volta pelo canto sem pisar na terra arada. */
const BENTO_ROUTE: readonly NpcStop[] = [
  { x: -5.5, z: 5.5, faceX: -9, faceZ: 5.5, workS: 8 }, { x: -5.5, z: 9.5, faceX: -3, faceZ: 9.5, workS: 8 }, { x: -5.5, z: 13.5, faceX: -5.5, faceZ: 11, workS: 0 },
  { x: -3.5, z: 13.5, faceX: -3.5, faceZ: 11, workS: 8 }, { x: -5.5, z: 13.5, faceX: -5.5, faceZ: 11, workS: 0 }, { x: -9.5, z: 13.5, faceX: -9.5, faceZ: 11, workS: 8 }, { x: -5.5, z: 13.5, faceX: -5.5, faceZ: 11, workS: 0 },
];
/** A rota da Amélia (ADR 0154): na faixa de grama logo ao norte do Cercado A (a cerca de z 25), joga ração às galinhas por cima da cerca em três pontos (8 s cada), sem pisar no talhão 3 (z ≤ 23) nem no cercado. */
const AMELIA_ROUTE: readonly NpcStop[] = [
  { x: 13.5, z: 24.5, faceX: 13.5, faceZ: 27, workS: 8 }, { x: 15.5, z: 24.5, faceX: 15.5, faceZ: 27.5, workS: 8 }, { x: 17.5, z: 24.5, faceX: 17.5, faceZ: 27, workS: 8 }, { x: 15.5, z: 24.5, faceX: 15.5, faceZ: 27.5, workS: 0 },
];
/** As trilhas da aldeia para os NPCs (ADR 0155), em centros de célula: R = cruzamento, H/C = acesso à horta, E/P2 = acesso ao cercado A, S/Dout/Din = a Casa 2 (a porta está entre Dout e Din, em x 3, z 26). Cada aresta é uma linha reta livre de canteiro e de cerca. */
const COSTA_NPC_GRAPH: NpcGraph = {
  nodes: { R: { x: 7.5, z: 16.5 }, H: { x: -5.5, z: 16.5 }, C: { x: -5.5, z: 13.5 }, E: { x: 18.5, z: 16.5 }, P2: { x: 18.5, z: 24.5 }, S: { x: 7.5, z: 26.5 }, Dout: { x: 4.5, z: 26.5 }, Din: { x: 2.5, z: 26.5 }, Bau: { x: 2.5, z: 27.5 } },
  edges: [['R', 'H'], ['H', 'C'], ['R', 'E'], ['E', 'P2'], ['R', 'S'], ['S', 'Dout'], ['Dout', 'Din'], ['Din', 'Bau']], // `Bau` (ADR 0160, v106): onde o Bento alcança o baú da Casa 2
  doors: [{ a: 'Dout', b: 'Din', x: 3, y: 71, z: 26 }],
};
/** v107: o corredor entre os cercados (x 19,5): `Cm` (saída da trilha leste), `Cn` (norte do cercado B) e `Co` (norte do cercado A); cada aresta é uma reta livre. */
const COSTA_NPC_GRAPH_107: NpcGraph = {
  nodes: { ...COSTA_NPC_GRAPH.nodes, Cm: { x: 19.5, z: 16.5 }, Cn: { x: 19.5, z: 19.5 }, Co: { x: 19.5, z: 24.5 } },
  edges: [...COSTA_NPC_GRAPH.edges, ['E', 'Cm'], ['Cm', 'Cn'], ['Cn', 'Co'], ['P2', 'Co']],
  doors: COSTA_NPC_GRAPH.doors,
};
/** A rota do Tomé (ADR 0203): inspeciona três pontos da rua do oeste (a linha R–H, z 16,5, livre de canteiro e de cerca), olhando para o norte, 8 s em cada. */
const TOME_ROUTE: readonly NpcStop[] = [
  { x: 3.5, z: 16.5, faceX: 3.5, faceZ: 14, workS: 8 }, { x: -0.5, z: 16.5, faceX: -0.5, faceZ: 14, workS: 8 }, { x: -4.5, z: 16.5, faceX: -4.5, faceZ: 19, workS: 8 }, { x: -0.5, z: 16.5, faceX: -0.5, faceZ: 19, workS: 0 },
];
/** A ronda do Gaspar (ADR 0203): vai e volta pela rua do leste (a linha R–E, z 16,5), parando 6 s para olhar em volta; o último ponto fica no meio do caminho de volta. */
const GASPAR_ROUTE: readonly NpcStop[] = [
  { x: 10.5, z: 16.5, faceX: 10.5, faceZ: 14, workS: 6 }, { x: 14.5, z: 16.5, faceX: 14.5, faceZ: 19, workS: 6 }, { x: 18.5, z: 16.5, faceX: 21, faceZ: 16.5, workS: 6 }, { x: 14.5, z: 16.5, faceX: 14.5, faceZ: 14, workS: 0 },
];
/** v109 (ADR 0204): a trilha até a Casa 1 — `V1` desce da rua (`H`) pelo x −5,5, `D1out`/`D1in` ficam de cada lado da porta norte (x −8, z 22; o de fora a 2 blocos da parede, porque o corpo de 0,6 m rasparia nela ao virar), `N1`/`N2` correm pelo corredor entre as duas camas (x −10, z 23–27); cada aresta é uma reta livre. */
const COSTA_NPC_GRAPH_109: NpcGraph = {
  nodes: { ...COSTA_NPC_GRAPH_107.nodes, V1: { x: -5.5, z: 20.5 }, D1out: { x: -7.5, z: 20.5 }, D1in: { x: -7.5, z: 23.5 }, N1: { x: -9.5, z: 23.5 }, N2: { x: -9.5, z: 27.5 } },
  edges: [...COSTA_NPC_GRAPH_107.edges, ['H', 'V1'], ['V1', 'D1out'], ['D1out', 'D1in'], ['D1in', 'N1'], ['N1', 'N2']],
  doors: [...COSTA_NPC_GRAPH_107.doors, { a: 'D1out', b: 'D1in', x: -8, y: 71, z: 22 }],
};
/** v111 (ADR 0211): a Casa 3 entra nas trilhas — `T3s` na rua (z 16,5), `T3out` fora da porta oeste (x 12, z 8), `T3in`/`T3a` dentro e `T3t` ao lado da Mesa de Carpintaria (17, 10); cada aresta é uma reta livre (conferida no mapa). */
const COSTA_NPC_GRAPH_111: NpcGraph = {
  nodes: { ...COSTA_NPC_GRAPH_109.nodes, T3s: { x: 10.5, z: 16.5 }, T3out: { x: 10.5, z: 8.5 }, T3in: { x: 13.5, z: 8.5 }, T3a: { x: 13.5, z: 9.5 }, T3t: { x: 16.5, z: 9.5 } },
  edges: [...COSTA_NPC_GRAPH_109.edges, ['R', 'T3s'], ['T3s', 'T3out'], ['T3out', 'T3in'], ['T3in', 'T3a'], ['T3a', 'T3t']],
  doors: [...COSTA_NPC_GRAPH_109.doors, { a: 'T3out', b: 'T3in', x: 12, y: 71, z: 8 }],
};
/** As camas da Casa 1 (ver `FURNISH`): cabeceira para +Z (pé em z 28, cabeceira em z 29), a do Gaspar (palha) em x −11 e a do Tomé (branca) em x −9; deitado, os pés ficam um quarto de bloco além do centro do pé. Levantam no corredor (x −10). */
const GASPAR_HOME: NpcHome = { via: 'N2', bed: { x: -10.5, y: 71.4527, z: 28.25, yaw: 0, floorY: 71, approach: { x: -9.5, z: 28.5 } } };
const TOME_HOME: NpcHome = { via: 'N2', bed: { x: -8.5, y: 71.4527, z: 28.25, yaw: 0, floorY: 71, approach: { x: -9.5, z: 28.5 } } };
/** O encontro do meio-dia no cruzamento (ADR 0155): um de cada lado, de frente. */
const BENTO_MEET: NpcMeet = { via: 'R', x: 6.5, z: 16.5, faceX: 8.5, faceZ: 16.5 };
const AMELIA_MEET: NpcMeet = { via: 'R', x: 8.5, z: 16.5, faceX: 6.5, faceZ: 16.5 };
/** v112 (ADR 0213): o encontro do meio-dia vira de quatro, em fila na rua (z 16,5): Tomé, Bento, Amélia e Gaspar; cada ponta olha para o vizinho. */
const TOME_MEET: NpcMeet = { via: 'R', x: 4.5, z: 16.5, faceX: 6.5, faceZ: 16.5 };
const GASPAR_MEET: NpcMeet = { via: 'R', x: 10.5, z: 16.5, faceX: 8.5, faceZ: 16.5 };
/** As camas da Casa 2 (ver `furnishingBlockAt`): a do Bento (palha) de cabeceira para −Z em x 0, z 28–29; a da Amélia (branca) de cabeceira para +Z em x 0, z 23–24. Deitado, os pés ficam um quarto de bloco antes do centro do pé da cama. */
const BENTO_HOME: NpcHome = { via: 'Din', bed: { x: 0.5, y: 71.4527, z: 29.75, yaw: Math.PI, floorY: 71, approach: { x: 1.5, z: 28.5 } } };
const AMELIA_HOME: NpcHome = { via: 'Din', bed: { x: 0.5, y: 71.4527, z: 23.25, yaw: 0, floorY: 71, approach: { x: 1.5, z: 23.5 } } };
/** A lavoura do Bento (ADR 0160, v106): os talhões 1 e 2, plantas no nível 71, 6 de cada cultura, junto do nó `C` das trilhas; o estoque é o Baú de Carvalho da Casa 2 (célula 2, 71, 29), alcançado pelo nó `Bau`. */
/** A criação da Amélia (ADR 0160, Fase 4): pontos de arremesso fora da cerca — ao norte de cada cercado e no corredor (x 19–20) entre os dois — e a meta de 6 por espécie; pega comida no baú da Casa 2. */
const AMELIA_FEED: FeedSpec = {
  pens: [COSTA_PLAN.cercados[0].caixa, COSTA_PLAN.cercados[1].caixa], reach: 4.5, target: 6, chest: { x: 2, y: 71, z: 29, node: 'Bau' },
  stands: [
    { x: 13.5, z: 24.5, via: 'P2' }, { x: 15.5, z: 24.5, via: 'P2' }, { x: 17.5, z: 24.5, via: 'P2' },
    { x: 22.5, z: 19.5, via: 'Cn' }, { x: 24.5, z: 19.5, via: 'Cn' }, { x: 26.5, z: 19.5, via: 'Cn' },
    ...[22.5, 25.5, 28.5, 31.5].map((z) => ({ x: 19.5, z, via: 'Co' })),
  ],
};
const BENTO_FARM: FarmSpec = { plots: [COSTA_PLAN.talhoes[0].caixa, COSTA_PLAN.talhoes[1].caixa], y: 71, target: 6, via: 'C', chest: { x: 2, y: 71, z: 29, node: 'Bau' } };
/** Os talhões 1 e 2 da horta inicial (caixas do `implantacao.json`). */
const COSTA_PLANTIO = [COSTA_PLAN.talhoes[0].caixa, COSTA_PLAN.talhoes[1].caixa] as const;
const COSTA_PENS: ReadonlyArray<{ pen: number; kind: FaunaKind; n: number }> = [{ pen: 0, kind: 'galinha', n: 3 }, { pen: 0, kind: 'porco', n: 1 }, { pen: 1, kind: 'vaca', n: 2 }, { pen: 1, kind: 'ovelha', n: 2 }];

export class CostaGenerator extends OrvalisGenerator {
  private costaTrees: Map<number, Tree[]> | null = null;

  private campList: GrunhoCamp[] | null = null;

  constructor(seed: number, version: number = COSTA_GENERATOR_VERSION) { super(seed, version); }

  /** A vila (ADR 0210): a caixa do muro. Vale em todas as versões da Costa (não muda o mapa). */
  protected override flowerBlocked(x: number, z: number): boolean { const [x0, z0, x1, z1] = COSTA_WALL_BOX; return x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1; } // nada de flor dentro (nem colado ao) muro da aldeia
  get village(): { x0: number; z0: number; x1: number; z1: number } { const [x0, z0, x1, z1] = COSTA_WALL_BOX; return { x0, z0, x1, z1 }; }

  /** A gruta da Costa (v110): uma só, nos quadrantes do norte (a montanha), longe do muro, das casas e dos acampamentos. */
  protected override grutaQuadrants(): readonly number[] { return [0, 1]; }
  protected override grutaMax(): number { return 1; }
  /** A entrada da mina (v118, ADR 0247): geometria pura de `mina.ts` sobre o chão natural da boca. */
  private mineCache: Mine | null = null;
  private get mine(): Mine { return this.mineCache ??= buildMine(COSTA_H[costaIdx(7, MINE.zMouth)]); }
  private get hasMine(): boolean { return this.version >= 118; }
  /** A grande caverna (v119, ADR 0248): salão por mapa de altura sob a ilha, ligado à antecâmara por uma escada em espiral. */
  private caveCache: Cave | null = null;
  private get cave(): Cave { return this.caveCache ??= buildCave(this.seed, (x, z) => (costaIn(x, z) ? COSTA_H[costaIdx(x, z)] : 0), this.version >= 120, this.version >= 121, this.version >= 123); }
  private mazeCache?: Maze;
  private get maze(): Maze { return this.mazeCache ??= buildMaze(this.seed, 7.5, -35.5, this.version >= 123); }
  private get hasMaze(): boolean { return this.version >= 121; }
  /** Onde a Rainha das Aranhas nasce e volta (centro da câmara do labirinto, pés; v122, ADR 0251). */
  get queen(): { x: number; y: number; z: number } | undefined { if (this.version < 122) return undefined; const c = this.maze.chamber; return { x: c.cx, y: c.floor, z: c.cz }; }
  private get hasCave(): boolean { return this.version >= 119; }
  /** Dentro do salão da caverna (ADR 0249): onde as aranhas nascem; a escada e a torre não contam. */
  inHall(x: number, y: number, z: number): boolean { if (this.hasMaze && this.maze.spawnable(x, y, z)) return true; if (!this.hasCave) return false; const h = this.cave.hall(x, z); return !!h && y >= h.floor && y < h.ceil; }

  protected override grutaAllowed(x: number, z: number): boolean {
    if (this.hasMine && this.mine.inArea(x, z, 1)) return false; // a gruta não invade a mina (margem pequena: a gruta já existente da sala 102 não se move)
    const [x0, z0, x1, z1] = COSTA_WALL_BOX;
    if (x >= x0 - 8 && x <= x1 + 8 && z >= z0 - 8 && z <= z1 + 8) return false; // a vila: muro, casas e cercados
    return !COSTA_CAMP_SITES.some((c) => Math.hypot(x - c.x, z - c.z) < 16);
  }

  /** Há acampamentos só a partir da versão 101. */
  private get hasCamps(): boolean { return this.version >= 101; }

  /** Altura mediana (Y do topo natural) num raio de 5 em volta do centro: a altura da clareira. */
  private campBase(cx: number, cz: number): number {
    const hs: number[] = [];
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) if (dx * dx + dz * dz <= 25 && costaIn(cx + dx, cz + dz)) hs.push(COSTA_H[costaIdx(cx + dx, cz + dz)]);
    hs.sort((a, b) => a - b);
    return hs[hs.length >> 1];
  }

  private campAround(x: number, z: number, r: number): { id: string; x: number; z: number; y: number } | null {
    if (!this.hasCamps) return null;
    for (const c of COSTA_CAMP_SITES) if (Math.hypot(x - c.x, z - c.z) <= r) return { ...c, y: this.campBase(c.x, c.z) };
    return null;
  }

  /** Os acampamentos (ADR 0147): a Fogueira (`x, y, z` = a célula dela) e os `CAMP_SIZE` lugares dos goblins na roda, nos pés (sobre a clareira). */
  /** As tochas das casas (ADR 0158), a partir da v105. */
  get lights(): ReadonlyArray<{ x: number; y: number; z: number; id: number }> | undefined { return this.version >= 121 ? [...HOUSE_LIGHTS, ...this.mine.torches, ...this.cave.torches, ...this.maze.torches] : this.version >= 119 ? [...HOUSE_LIGHTS, ...this.mine.torches, ...this.cave.torches] : this.version >= 118 ? [...HOUSE_LIGHTS, ...this.mine.torches] : this.version >= 105 ? HOUSE_LIGHTS : undefined; }

  get camps(): ReadonlyArray<GrunhoCamp> | undefined {
    if (!this.hasCamps) return undefined;
    if (!this.campList) {
      this.campList = COSTA_CAMP_SITES.map((c) => {
        const y = this.column(c.x, c.z).top + 1;
        const slots = Array.from({ length: CAMP_SIZE }, (_, i) => {
          const a = (i / CAMP_SIZE) * Math.PI * 2, sx = c.x + Math.round(Math.cos(a) * CAMP_RING_R), sz = c.z + Math.round(Math.sin(a) * CAMP_RING_R);
          return { x: sx, y: this.column(sx, sz).top + 1, z: sz };
        });
        return { id: c.id, x: c.x, y, z: c.z, slots };
      });
    }
    return this.campList;
  }

  /** Os NPCs da aldeia (ADR 0152 e 0154): o Bento Barrodoce na horta e a Amélia Barrodoce no cercado das galinhas, a partir da v102 (não mexe nos blocos: sala já aberta na v102 ganha o Bento). */
  get npcs(): ReadonlyArray<NpcSpec> | undefined {
    if (this.version < 102) return undefined;
    const full = this.version >= 103; // roteiro do dia só com a Casa 2 mobiliada (v103); na v102 só trabalham
    const at = (id: string, def: string, route: readonly NpcStop[], via: string, meet: NpcMeet, home: NpcHome): NpcSpec => ({ id, def, x: route[0].x, y: this.column(Math.floor(route[0].x), Math.floor(route[0].z)).top + 1, z: route[0].z, route: route.map((s) => ({ ...s })), ...(full ? { workVia: via, graph: COSTA_NPC_GRAPH, meet, home } : {}) });
    const bento = at('npc:bento', 'bento', BENTO_ROUTE, 'C', BENTO_MEET, BENTO_HOME);
    if (this.version >= 106) bento.farm = BENTO_FARM; // a lavoura por GOAP (ADR 0160, Fase 3)
    const amelia = at('npc:amelia', 'amelia', AMELIA_ROUTE, 'P2', AMELIA_MEET, AMELIA_HOME);
    if (this.version >= 107) { amelia.feed = AMELIA_FEED; amelia.graph = COSTA_NPC_GRAPH_107; bento.graph = COSTA_NPC_GRAPH_107; } // a criação por GOAP (ADR 0160, Fase 4)
    if (this.version < 108) return [bento, amelia];
    const rota = (id: string, def: string, route: readonly NpcStop[], home?: NpcHome, meet?: NpcMeet): NpcSpec => ({ id, def, x: route[0].x, y: this.column(Math.floor(route[0].x), Math.floor(route[0].z)).top + 1, z: route[0].z, route: route.map((s) => ({ ...s })), ...(home ? { workVia: 'R', graph: this.version >= 111 ? COSTA_NPC_GRAPH_111 : COSTA_NPC_GRAPH_109, home, ...(meet ? { meet } : {}) } : {}) }); // v108: só rota (dia e noite na rua); v109: dorme na Casa 1 e segue o roteiro do dia, sem encontro nem GOAP
    const tome = rota('npc:tome', 'tome', TOME_ROUTE, this.version >= 109 ? TOME_HOME : undefined, this.version >= 112 ? TOME_MEET : undefined), gaspar = rota('npc:gaspar', 'gaspar', GASPAR_ROUTE, this.version >= 109 ? GASPAR_HOME : undefined, this.version >= 112 ? GASPAR_MEET : undefined);
    if (this.version >= 109) { const g = this.version >= 111 ? COSTA_NPC_GRAPH_111 : COSTA_NPC_GRAPH_109; bento.graph = g; amelia.graph = g; } // a mesma malha de trilhas, com a Casa 1 a mais
    return [bento, amelia, tome, gaspar];
  }

  /** Chegada no portão da praia (vão do muro em Z = 35, X 5–9), de frente para a aldeia (norte). */
  protected override findArrival(): Arrival {
    const g = COSTA_PLAN.portoes[1], x = (g.x[0] + g.x[1] + 1) / 2, z = g.z + 0.5, top = COSTA_H[costaIdx(Math.floor(x), g.z)];
    return { x, y: top + 1, z, yaw: 0, clearing: { x0: g.x[0], z0: g.z - 1, size: 3 } };
  }

  protected override computeColumn(x: number, z: number): Column {
    if (!costaIn(x, z)) return { top: 44, surface: T.BEACH, sub: T.BEACH }; // fora do mapa: fundo do mar (a parede invisível do motor fica dentro da água)
    const i = costaIdx(x, z), m = COSTA_M[i];
    let top = COSTA_H[i], trodden = false;
    const camp = m === 0 ? null : this.campAround(x, z, CAMP_BLEND_R); // clareira do acampamento (ADR 0147): plana e de terra batida no miolo, com rampa suave até o terreno natural
    if (camp) {
      const d = Math.hypot(x - camp.x, z - camp.z);
      if (d <= CAMP_FLAT_R) { top = camp.y; trodden = true; } else top = Math.round(camp.y + (top - camp.y) * ((d - CAMP_FLAT_R) / (CAMP_BLEND_R - CAMP_FLAT_R)));
    }
    if (top <= LAKE_LAST_Y || m === 0 || m === 1) return { top, surface: T.BEACH, sub: T.BEACH };
    if (this.hasMine && this.mine.onTrail(x, z)) return { top, surface: T.PATH, sub: T.DIRT }; // a trilha do Portão norte até a mina (v118)
    if (trodden) return { top, surface: T.PATH, sub: T.DIRT };
    switch (m) {
      case 4: return { top, surface: T.STONE, sub: T.STONE };
      case 5: return { top, surface: T.PATH, sub: T.DIRT };
      case 6: return { top, surface: T.FARMLAND_DRY, sub: T.DIRT }; // talhão arado, seco: a água é do jogador
      case 8: return { top, surface: T.PLANKS_OAK, sub: T.DIRT }; // base edificável: só piso
      default: return { top, surface: T.GRASS, sub: T.DIRT }; // grama, floresta e pasto
    }
  }

  /** As árvores do mapa (só carvalho), indexadas pelas colunas que a copa ou o tronco pode tocar. */
  protected override treesNear(x: number, z: number): readonly Tree[] {
    if (!this.costaTrees) {
      const m = new Map<number, Tree[]>();
      COSTA_PLAN.arvores.forEach(([tx, tz], n) => {
        if (this.campAround(tx, tz, CAMP_TREE_R)) return; // sem árvore em volta do acampamento (a clareira é aberta)
        if (this.hasMine && this.mine.inArea(tx, tz)) return; // nem na entrada da mina (v118)
        const t: Tree = { x: tx, z: tz, top: this.column(tx, tz).top, h: 4 + Math.floor(hash2(this.seed, n, 31) * 3), sp: 'oak', seed: Math.floor(hash2(this.seed, n, 37) * 4294967296) };
        for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const k = cellKey(tx + dx, tz + dz); (m.get(k) ?? m.set(k, []).get(k)!).push(t); }
      });
      this.costaTrees = m;
    }
    return this.costaTrees.get(cellKey(x, z)) ?? NO_TREES;
  }

  /** Muro de pedra lisa (4 blocos), cercas e porteiras de carvalho por cima do terreno; o resto é o da base. */
  override blockAt(x: number, y: number, z: number): number {
    const k = cellKey(x, z);
    if (this.hasCamps && COSTA_CAMP_SITES.some((c) => c.x === x && c.z === z) && y === this.column(x, z).top + 1) return T.CAMPFIRE; // a Fogueira do acampamento (ADR 0147)
    if (this.version >= 102 && y > COSTA_PLAN.soloY) for (const b of COSTA_BUILDS) { const id = buildingBlockAt(b, x, y, z, this.version >= 113 ? 1 : 0) || (this.version >= 103 ? furnishingBlockAt(b, x, y, z) : 0) || (this.version >= 104 ? furnishingExtraAt(b, x, y, z) : 0) || (this.version >= 105 ? furnishingV105At(b, x, y, z) : 0); if (id) return id; } // casas e celeiro, e as camas da Casa 2 na v103 (ADR 0149)
    if (y >= COSTA_PLAN.muro.y[0] && y <= COSTA_PLAN.muro.y[1] && COSTA_WALL.has(k)) return T.STONE_SMOOTH;
    const inMine = this.hasMine && this.mine.inArea(x, z, 1), mineId = inMine ? this.mine.blockAt(x, y, z) : 0;
    if (isWallTorch(mineId)) return mineId; // as tochas da antecâmara valem mesmo onde a escada passa (v118)
    if (this.hasCave && y <= 70) { const c = this.cave.blockAt(x, y, z); if (c !== -1) return c; } // a grande caverna: salão, lagos, escada e as tochas dela (v119, ADR 0248)
    if (this.hasMaze && y <= MAZE.floor + MAZE.chamberHeight) { const m = this.maze.blockAt(x, y, z); if (m !== -1) return m; } // o labirinto (v121, ADR 0250)
    if (inMine && (mineId !== 0 || this.mine.carved(x, y, z))) return mineId; // a mina: escavação (ar), portal e piso (v118)
    if (y === COSTA_PLAN.cercas.yBase) {
      if (COSTA_FENCE.has(k)) {
        const link = (cx: number, cz: number, axisX: boolean): boolean => { const kk = cellKey(cx, cz); return COSTA_FENCE.has(kk) || (COSTA_GATES.has(kk) && COSTA_GATE_X(cx, cz) === axisX); };
        return fenceId(0, (link(x, z - 1, false) ? WALL_N : 0) | (link(x + 1, z, true) ? WALL_E : 0) | (link(x, z + 1, false) ? WALL_S : 0) | (link(x - 1, z, true) ? WALL_W : 0));
      }
      if (COSTA_GATES.has(k)) return gateId(0, COSTA_GATE_X(x, z) ? 0 : 1, false);
    }
    return super.blockAt(x, y, z);
  }

  /** A horta inicial (ADR 0144): cenoura no talhão 1 e batata no talhão 2, em xadrez (metade das células de terra arada), com idades sorteadas pela seed — umas maduras, outras crescendo. O talhão 3 fica livre. */
  get startCrops(): ReadonlyArray<{ x: number; y: number; z: number; species: 'cenoura' | 'batata'; age: number }> {
    const out: Array<{ x: number; y: number; z: number; species: 'cenoura' | 'batata'; age: number }> = [];
    for (const [n, species] of [[0, 'cenoura'], [1, 'batata']] as const) {
      const [x0, z0, x1, z1] = COSTA_PLANTIO[n];
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        if ((x + z) % 2 !== 0 || this.column(x, z).surface !== T.FARMLAND_DRY) continue;
        out.push({ x, y: this.column(x, z).top + 1, z, species, age: Math.floor(hash2(this.seed, x * 131 + z, 53 + n) * 8) });
      }
    }
    return out;
  }

  /** Animais da criação: dentro de cada cercado (a caixa do JSON sem a cerca), no pasto. */
  get farmFauna(): ReadonlyArray<{ id: string; kind: FaunaKind; x: number; y: number; z: number }> {
    const out: Array<{ id: string; kind: FaunaKind; x: number; y: number; z: number }> = [];
    for (const { pen, kind, n } of COSTA_PENS) {
      const [x0, z0, x1, z1] = COSTA_PLAN.cercados[pen].caixa, w = x1 - x0 - 1, d = z1 - z0 - 1; // o interior fica a 1 bloco da cerca
      for (let i = 0; i < (this.version >= 106 ? Math.max(n, 2) : n); i++) { // v106 (ADR 0160): pelo menos 2 de cada espécie, para o porco poder se reproduzir
        const x = x0 + 1 + Math.floor(hash2(this.seed, pen * 97 + i, 41 + kind.length) * w), z = z0 + 1 + Math.floor(hash2(this.seed, pen * 97 + i, 43 + kind.length) * d);
        out.push({ id: `fc${pen}_${kind}_${i}`, kind, x, y: this.column(x, z).top + 1, z });
      }
    }
    return out;
  }
}

export const orvalisGeneratorFor = (seed: number, version: number): OrvalisGenerator | null =>
  isCostaVersion(version) ? new CostaGenerator(seed, version) : Number.isInteger(version) && version >= 1 && version <= ORVALIS_GENERATOR_VERSION ? new OrvalisGenerator(seed, version) : null;

/** O número é uma versão do gerador da Aldeia da Costa (100 e 101–atual)? */
export const isCostaVersion = (v: number): boolean => v === COSTA_LEGACY_VERSION || (Number.isInteger(v) && v >= 101 && v <= COSTA_GENERATOR_VERSION);
