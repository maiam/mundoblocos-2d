import type { Arrival, Column } from './generator';
import type { GrunhoCamp } from './grunho';
import type { NpcSpec } from './npc';
import type { Region } from './voxel';

/**
 * Contrato do gerador de terreno voxel (ADR 0105): o que o motor (`TitanVolume`, sessão, sala, física, malha) lê de um mundo, seja a Margem Silenciosa (`TitanGenerator`) ou o
 * Orvalis em voxel (`OrvalisGenerator`). Função pura de seed + versão + coordenadas, sem DOM e sem `Math.random()`. Os campos de conteúdo próprio do Titã (lascas, juncos, nozes, toca,
 * brasa) existem em todo gerador e ficam **vazios** onde o mundo não os tem: assim o motor não ganha `if (mundo === …)`.
 */
/** Qual mundo voxel o gerador desenha: grava-se no save (`header.world`) e escolhe o banco, a arte da água e a paleta do céu. */
export type VoxelWorld = 'titan' | 'orvalis';

export interface TerrainGen {
  readonly world: VoxelWorld;
  readonly seed: number;
  readonly version: number;
  readonly region: Region;
  inRegion(x: number, z: number): boolean;
  column(x: number, z: number): Column;
  blockAt(x: number, y: number, z: number): number;
  readonly arrival: Arrival;
  readonly surfaceItems: ReadonlyArray<{ id: string; item: 5 | 6; x: number; y: number; z: number }>;
  readonly plates: ReadonlyArray<{ id: string; item: 25; x: number; y: number; z: number }>;
  readonly dryReeds: ReadonlyArray<{ id: string; item: 19; x: number; y: number; z: number }>;
  readonly reeds: ReadonlyArray<{ x: number; y: number; z: number }>;
  readonly nutPlants: ReadonlyArray<{ x: number; y: number; z: number }>;
  readonly den: { x: number; y: number; z: number } | null;
  /** Plantas que a partida nova já traz plantadas (o mapa feito à mão da Aldeia da Costa, ADR 0144); ausente = nenhuma. A leitura de um save usa as do save. */
  readonly startCrops?: ReadonlyArray<{ x: number; y: number; z: number; species: 'cenoura' | 'batata'; age: number }>;
  /** Acampamentos do Grunho (ADR 0147): a fogueira e os lugares dos goblins na roda (a Aldeia da Costa); ausente = nenhum. A partida individual não tem. */
  readonly camps?: ReadonlyArray<GrunhoCamp>;
  /** Chefe do covil (ADR 0251): onde a Rainha das Aranhas nasce (centro da câmara, pés) e onde volta; ausente = nenhum. Só a Costa v122+. */
  readonly queen?: { x: number; y: number; z: number };
  /** Fontes de luz postas pelo gerador (tochas das casas, ADR 0158): `id` é o bloco; o `TitanVolume` as acende no mapa. */
  readonly lights?: ReadonlyArray<{ x: number; y: number; z: number; id: number }>;
  /** NPCs da aldeia (ADR 0152): quem mora no mapa e a rota de trabalho; ausente = nenhum. Só a Aldeia da Costa tem (o Bento). */
  readonly npcs?: ReadonlyArray<NpcSpec>;
  /** A vila (ADR 0210): a caixa do muro `{ x0, z0, x1, z1 }` (células do muro nas bordas); ausente = sem vila. Só a Aldeia da Costa tem. */
  readonly village?: { x0: number; z0: number; x1: number; z1: number };
  /** Salão da grande caverna (ADR 0249): onde as aranhas nascem; ausente = nenhum. Só a Aldeia da Costa (v119+) tem. */
  inHall?(x: number, y: number, z: number): boolean;
  reedsFor(ex: number, ez: number): Array<{ x: number; y: number; z: number }>;
  planEmber(strict?: boolean): Array<{ x: number; z: number }>;
}
