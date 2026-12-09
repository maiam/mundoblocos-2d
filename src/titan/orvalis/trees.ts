import { hash2 } from '../../world/random';
import { T } from '../voxel';

/**
 * Forma das árvores do Orvalis (ADR 0217): função pura da árvore e da célula, compartilhada pelo gerador (`OrvalisGenerator.treeBlock`) e pelo crescimento da muda (`titan/saplings.ts`).
 * **Mudou o resultado → versão nova do gerador**: o mapa de todas as seeds depende disto.
 */
export type Species = 'oak' | 'birch' | 'cherry';
export interface Tree { x: number; z: number; top: number; h: number; sp: Species; seed: number }
export const LOG: Record<Species, number> = { oak: T.LOG_OAK, birch: T.LOG_BIRCH, cherry: T.LOG_CHERRY };
export const LEAVES: Record<Species, number> = { oak: T.LEAVES_OAK, birch: T.LEAVES_BIRCH, cherry: T.LEAVES_CHERRY };
/** Raio da copa em cada camada, de H − 2 até H + 1 (a última é em cruz). A cerejeira é mais larga. */
export const CROWN: Record<Species, readonly [number, number, number, number]> = { oak: [2, 2, 1, 1], birch: [2, 2, 1, 1], cherry: [2, 3, 2, 1] };

/** Bloco (tora ou folha) que a árvore `t` põe na célula, ou 0. `dy = 1` é a primeira tora, acima do chão (`t.top`). */
export function treeBlockOf(t: Tree, x: number, y: number, z: number): number {
  const dx = x - t.x, dz = z - t.z, dy = y - t.top;
  if (dx === 0 && dz === 0 && dy >= 1 && dy <= t.h) return LOG[t.sp];
  const layer = dy - (t.h - 2);
  if (layer < 0 || layer > 3) return 0;
  const r = CROWN[t.sp][layer], d2 = dx * dx + dz * dz;
  if (d2 > r * r + 0.5 || (dx === 0 && dz === 0 && layer < 3)) return 0;
  if (d2 >= r * r - 0.5 && r >= 2 && hash2(t.seed, x * 31 + dy, z) < 0.14) return 0; // borda irregular
  return LEAVES[t.sp];
}
