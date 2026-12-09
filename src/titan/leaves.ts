import type { TitanVolume } from './volume';
import { hash2 } from '../world/random';
import { isLeaves, isLog, T } from './voxel';
import { Item } from './items';

/**
 * Decaimento das folhas (ADR 0167, Minecraft Wiki "Leaves"): a folha **gerada com a árvore** some sozinha quando não há tora a até `LEAF_RANGE` blocos, contando só por outras
 * folhas (distância de táxi). Quem decide é um sorteio por folha (`LEAF_TICK_MEAN_S`, o random tick da Wiki); folha **posta pelo jogador** nunca decai (é uma edição do mapa).
 * Puro sobre o volume; o estado (fila e vigia) vive no `TitanVolume`, só de execução, fora do save. Ao decair soltam maçã e graveto por `leafLoot` (ADR 0216); a muda cresce em `titan/saplings.ts` (ADR 0217) e as folhas dela decaem como as geradas.
 */
export const LEAF_RANGE = 6;
/**
 * O que a folha solta ao ser quebrada ou ao decair (ADR 0216, Minecraft Wiki "Leaves", sem Fortune): maçã 1/200 (só carvalho), graveto 1/50 (1 ou 2), muda 1/20; o bloco da folha não cai (só com tesoura ou Toque Suave,
 * que o Orvalis não tem). Muda da espécie 1/20 (ADR 0217). Sorteio determinístico pela célula e pela seed, para o servidor e o aparelho concordarem.
 */
export const LEAF_DROP = { apple: 1 / 200, stick: 1 / 50, sapling: 1 / 20 } as const;
export function leafLoot(seed: number, x: number, y: number, z: number, id: number): Array<[item: number, count: number]> {
  const cell = (Math.imul(x, 73856093) ^ Math.imul(z, 83492791)) | 0, out: Array<[number, number]> = [];
  if (id === T.LEAVES_OAK && hash2(seed, cell, y) < LEAF_DROP.apple) out.push([Item.MACA, 1]);
  if (hash2(seed + 15485863, cell, y) < LEAF_DROP.sapling) out.push([id === T.LEAVES_CHERRY ? Item.MUDA_CEREJEIRA : id === T.LEAVES_BIRCH ? Item.MUDA_BETULA : Item.MUDA_CARVALHO, 1]); // muda da própria espécie (ADR 0217)
  if (hash2(seed + 7919, cell, y) < LEAF_DROP.stick) out.push([Item.HASTE, hash2(seed + 104729, cell, y) < 0.5 ? 1 : 2]);
  return out;
}
/** Segundos médios entre dois sorteios de uma folha: 4096 / 3 ticks de 0,05 s (randomTickSpeed 3 da Wiki). */
export const LEAF_TICK_MEAN_S = 4096 / 3 / 20;

const DIRS: ReadonlyArray<readonly [number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const k = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** Folha que veio do gerador (sem edição na célula) **ou** que cresceu de uma muda (ADR 0217): as duas decaem; a posta pelo jogador não. */
export const isGeneratedLeaf = (v: TitanVolume, x: number, y: number, z: number): boolean => { const id = v.get(x, y, z); return isLeaves(id) && (id === v.base(x, y, z) || v.grownLeaves.has(k(x, y, z))); };

/** Distância da folha até a tora mais próxima, só passando por folhas: 1 = encostada na tora; maior que `LEAF_RANGE` = sem apoio (devolve `LEAF_RANGE + 1`). */
export function leafDistance(v: TitanVolume, x: number, y: number, z: number): number {
  const seen = new Set<string>([k(x, y, z)]);
  let frontier: Array<[number, number, number]> = [[x, y, z]];
  for (let depth = 0; depth < LEAF_RANGE; depth++) {
    const next: Array<[number, number, number]> = [];
    for (const [fx, fy, fz] of frontier) for (const [dx, dy, dz] of DIRS) {
      const nx = fx + dx, ny = fy + dy, nz = fz + dz, id = v.get(nx, ny, nz);
      if (isLog(id)) return depth + 1;
      if (!isLeaves(id)) continue;
      const key = k(nx, ny, nz);
      if (!seen.has(key)) { seen.add(key); next.push([nx, ny, nz]); }
    }
    frontier = next;
  }
  return LEAF_RANGE + 1;
}

/** Depois de tirar uma tora ou folha em (x, y, z): as folhas geradas que podiam depender dela (a até `LEAF_RANGE` por folhas) passam a ser vigiadas. */
export function seedLeaves(v: TitanVolume, x: number, y: number, z: number): void {
  const seen = new Set<string>([k(x, y, z)]);
  let frontier: Array<[number, number, number]> = [[x, y, z]];
  for (let depth = 0; depth < LEAF_RANGE; depth++) {
    const next: Array<[number, number, number]> = [];
    for (const [fx, fy, fz] of frontier) for (const [dx, dy, dz] of DIRS) {
      const nx = fx + dx, ny = fy + dy, nz = fz + dz, key = k(nx, ny, nz);
      if (seen.has(key) || !isLeaves(v.get(nx, ny, nz))) continue;
      seen.add(key); next.push([nx, ny, nz]);
      if (isGeneratedLeaf(v, nx, ny, nz)) v.leafWatch.set(key, [nx, ny, nz]);
    }
    frontier = next;
  }
}

/**
 * Passo do decaimento (`dt` em segundos de jogo, `rng` injetável): lê as remoções novas do volume, e cada folha vigiada, no seu sorteio, ou se firma (há tora ao alcance) ou some.
 * Devolve se alguma sumiu (o desenho e o save precisam refazer). Na sala só o servidor chama; o aparelho espelha as edições.
 */
export function tickLeaves(v: TitanVolume, dt: number, rng: () => number, onDecay?: (x: number, y: number, z: number, id: number) => void): boolean {
  if (!v.leafScanned) { v.leafScanned = true; for (const [x, y, z] of v.leafSeedsFromEdits()) seedLeaves(v, x, y, z); } // arquivo reaberto: as toras já cortadas
  const pend = v.takeLeafPending();
  for (let i = 0; i + 2 < pend.length; i += 3) seedLeaves(v, pend[i], pend[i + 1], pend[i + 2]);
  if (!v.leafWatch.size) return false;
  const p = 1 - Math.exp(-dt / LEAF_TICK_MEAN_S);
  let changed = false;
  for (const [key, [x, y, z]] of [...v.leafWatch]) {
    if (!isGeneratedLeaf(v, x, y, z)) { v.leafWatch.delete(key); continue; }
    if (rng() >= p) continue;
    v.leafWatch.delete(key);
    if (leafDistance(v, x, y, z) > LEAF_RANGE) { const id = v.get(x, y, z); if (v.remove(x, y, z)) { changed = true; onDecay?.(x, y, z, id); } }
  }
  return changed;
}
