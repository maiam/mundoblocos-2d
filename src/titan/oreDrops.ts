import { Item, TIER_LEVEL, toolOf } from './items';
import { T } from './voxel';

/**
 * O que cada minério do Orvalis solta (Wiki, Java; ADR 0122 e 0226). Puro. `level` = nível mínimo da **picareta** (`TIER_LEVEL`: madeira 0, pedra e cobre 1, ferro 2):
 * carvão com qualquer picareta, cobre e ferro só com pedra ou melhor; sem o nível o bloco quebra mas não solta nada. A quantidade sai do hash da célula (sempre a mesma), nunca de `Math.random()`.
 * Minério novo entra aqui, nunca `block === …` solto em `actions.ts`.
 */
export const ORE_DROPS: Readonly<Record<number, { item: number; min: number; max: number; level: number }>> = {
  [T.COAL_ORE]: { item: Item.CARVAO, min: 1, max: 1, level: 0 },
  [T.COPPER_ORE]: { item: Item.COBRE_BRUTO, min: 2, max: 5, level: 1 }, // Wiki: 2 a 5 cobre bruto, pedra ou melhor
  [T.GOLD_ORE]: { item: Item.OURO_BRUTO, min: 1, max: 1, level: 2 }, // Wiki: 1 ouro bruto, só com picareta de ferro ou melhor (ADR 0227)
  [T.DIAMOND_ORE]: { item: Item.DIAMANTE, min: 1, max: 1, level: 2 }, // Wiki: 1 diamante, só com picareta de ferro ou melhor (ADR 0228)
  [T.IRON_ORE]: { item: Item.FERRO_BRUTO, min: 1, max: 1, level: 1 }, // Wiki: 1 ferro bruto, pedra ou melhor
};
/** Nível mínimo da picareta para os blocos de metal e de bruto soltarem o próprio bloco (Wiki, ADR 0230): sem ele o bloco quebra e não solta nada. */
export const BLOCK_NEEDS: Readonly<Record<number, number>> = {
  [T.IRON_BLOCK]: 1, [T.COPPER_BLOCK]: 1, [T.RAW_IRON_BLOCK]: 1, [T.RAW_COPPER_BLOCK]: 1, // pedra ou melhor
  [T.GOLD_BLOCK]: 2, [T.DIAMOND_BLOCK]: 2, [T.RAW_GOLD_BLOCK]: 2, // ferro ou melhor
};
/** `false` se o bloco exige picareta de nível maior que a da mão (então não solta nada). */
export function metalBlockDrops(block: number, held: number | undefined | null): boolean {
  const need = BLOCK_NEEDS[block];
  if (need === undefined) return true;
  const t = toolOf(held);
  return t?.kind === 'pick' && TIER_LEVEL[t.tier] >= need;
}
export const isOre = (block: number): boolean => block in ORE_DROPS;

/** O que o minério em `(x, y, z)` solta com `held` na mão: `null` se a ferramenta não serve (sem picareta ou de nível baixo); `undefined` se o bloco não é minério. */
export function oreDropFor(block: number, held: number | undefined | null, x: number, y: number, z: number): { item: number; count: number } | null | undefined {
  const d = ORE_DROPS[block];
  if (!d) return undefined;
  const t = toolOf(held);
  if (t?.kind !== 'pick' || TIER_LEVEL[t.tier] < d.level) return null;
  const h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
  return { item: d.item, count: d.min + (h % (d.max - d.min + 1)) };
}
