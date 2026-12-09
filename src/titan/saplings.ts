import { hash2 } from '../world/random';
import { LOG, treeBlockOf, type Species, type Tree } from './orvalis/trees';
import { CROP_SIM_RADIUS, CROP_TICK_MEAN_S } from './crops';
import { cropLight, type TitanSession } from './session';
import { isLeaves, isLog, isSapling, saplingSoil, T } from './voxel';

/**
 * Muda de árvore (ADR 0217, Minecraft Wiki "Sapling"): a muda posta em grama ou terra sorteia a cada random tick (`CROP_TICK_MEAN_S`); com luz ≥ `SAPLING.light` acima dela e espaço, vira a árvore da espécie.
 * A Wiki usa dois estágios, cada um com chance 1/7 por tick; aqui vale a mesma média (14 ticks ≈ 16 min) em um sorteio só (`SAPLING.grow` = 1/14), para a muda não guardar estado: ela é só um bloco editado.
 * A forma é a da árvore do gerador (`treeBlockOf`, `orvalis/trees.ts`); as folhas crescidas entram em `volume.grownLeaves` e decaem como as geradas (ADR 0167). Só o servidor ou o jogo solo chamam.
 */
export const SAPLING = { grow: 1 / 14, light: 9 } as const;
const SPECIES: readonly Species[] = ['oak', 'cherry', 'birch'];

/** A árvore que a muda em (x, y, z) viraria: tronco de 4 a 6 blocos (+1 na bétula), sorteio determinístico pela seed e pela célula. */
export function treeOfSapling(seed: number, x: number, y: number, z: number, id: number): Tree {
  const sp = SPECIES[id - T.SAPLING_OAK], cell = (Math.imul(x, 73856093) ^ Math.imul(z, 83492791)) | 0;
  return { x, z, top: y - 1, h: 4 + Math.floor(hash2(seed + 31, cell, y) * 3) + (sp === 'birch' ? 1 : 0), sp, seed: Math.floor(hash2(seed + 37, cell, y) * 4294967296) };
}

/** Faz crescer a árvore da muda em (x, y, z), se couber; devolve se cresceu. O tronco precisa de ar (ou folha) por todo o comprimento; a copa só ocupa ar. */
export function growTree(s: TitanSession, x: number, y: number, z: number): boolean {
  const v = s.volume, id = v.get(x, y, z);
  if (!isSapling(id) || !saplingSoil(v.get(x, y - 1, z))) return false;
  const t = treeOfSapling(s.seed, x, y, z, id);
  for (let yy = y; yy <= t.top + t.h + 1; yy++) { // tronco e a ponta de cima: livres (a própria muda conta)
    const c = v.get(x, yy, z);
    if (!(c === T.AIR || isLeaves(c) || (yy === y && isSapling(c)))) return false;
  }
  const cells: Array<[number, number, number, number]> = [];
  for (let dy = 1; dy <= t.h + 2; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const b = treeBlockOf(t, x + dx, t.top + dy, z + dz);
    if (!b) continue;
    const cur = v.get(x + dx, t.top + dy, z + dz);
    if (isLog(b) ? !(cur === T.AIR || isLeaves(cur) || isSapling(cur)) : cur !== T.AIR) continue; // a copa só ocupa ar; a muda e as folhas alheias ficam
    if (!v.editable(x + dx, t.top + dy, z + dz)) { if (isLog(b)) return false; continue; }
    cells.push([x + dx, t.top + dy, z + dz, b]);
  }
  for (const [cx, cy, cz, b] of cells) {
    if (isLog(b)) v.set(cx, cy, cz, LOG[t.sp]);
  }
  for (const [cx, cy, cz, b] of cells) if (!isLog(b) && v.set(cx, cy, cz, b)) v.grownLeaves.add(`${cx},${cy},${cz}`);
  return true;
}

/** Random ticks das mudas (ADR 0217): cada muda a até `CROP_SIM_RADIUS` do viajante sorteia em média a cada `CROP_TICK_MEAN_S` s. Devolve se alguma virou árvore. */
export function tickSaplings(s: TitanSession, dt: number, rng: () => number, near: { x: number; z: number }): boolean {
  const v = s.volume;
  if (!v.saplingScanned) { v.saplingScanned = true; for (const [x, y, z] of v.saplingsFromEdits()) v.saplings.set(`${x},${y},${z}`, [x, y, z]); } // arquivo reaberto: as mudas já postas
  if (!v.saplings.size) return false;
  const pTick = 1 - Math.exp(-dt / CROP_TICK_MEAN_S);
  let changed = false;
  for (const [key, [x, y, z]] of [...v.saplings]) {
    if (!isSapling(v.get(x, y, z))) { v.saplings.delete(key); continue; }
    if (Math.hypot(x + 0.5 - near.x, z + 0.5 - near.z) > CROP_SIM_RADIUS || rng() >= pTick) continue;
    if (cropLight(s, x, y, z) < SAPLING.light || rng() >= SAPLING.grow) continue;
    if (growTree(s, x, y, z)) changed = true;
  }
  return changed;
}
