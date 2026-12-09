import { describe, expect, it } from 'vitest';
import { placeFromSlot } from './actions';
import { Item, isBucket, isBucketEmpty, isItem, maxStack } from './items';
import { raycast } from './physics';
import { recipeById } from './recipes';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { maxDurability } from './wear';
import { LAKE_LAST_Y, T } from './voxel';

/** Balde de Madeira do Orvalis (ADR 0205): a mecânica do balde de cobre com durabilidade (−1 por encher). */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, undefined, 2);
type S = Awaited<ReturnType<typeof open>>;
const lakeCell = (s: S): { x: number; z: number } => {
  for (let x = -60; x < 60; x++) for (let z = -60; z < 60; z++) {
    const v = s.volume;
    if (v.get(x, LAKE_LAST_Y, z) === T.LAKE && v.get(x, LAKE_LAST_Y + 1, z) === T.AIR && v.get(x, LAKE_LAST_Y - 1, z) === T.LAKE && v.get(x, LAKE_LAST_Y - 2, z) === T.LAKE) return { x, z };
  }
  throw new Error('sem lago');
};
const hold = (s: S, item: number): void => { s.inventory.add(item, 1); const k = [...Array(36).keys()].find((i) => s.inventory.get(i)?.item === item)!; s.inventory.move(k, 0); s.selected = 0; };

describe('balde de madeira', () => {
  it('itens 190 e 191, pilha de 1, 32 usos e receita de 3 tábuas só no Orvalis', () => {
    expect(isItem(Item.BALDE_MADEIRA) && isItem(Item.BALDE_MADEIRA_CHEIO)).toBe(true);
    expect(isBucket(Item.BALDE_MADEIRA) && isBucket(Item.BALDE_MADEIRA_CHEIO) && isBucketEmpty(Item.BALDE_MADEIRA) && !isBucketEmpty(Item.BALDE_MADEIRA_CHEIO)).toBe(true);
    expect(maxStack(Item.BALDE_MADEIRA)).toBe(1);
    expect(maxDurability(Item.BALDE_MADEIRA)).toBe(32); expect(maxDurability(Item.BALDE_MADEIRA_CHEIO)).toBe(32); expect(maxDurability(Item.BALDE)).toBeNull();
    const r = recipeById('balde-madeira')!;
    expect(r.world).toBe('orvalis'); expect(r.result).toEqual({ item: Item.BALDE_MADEIRA, count: 1 }); expect(r.ingredients).toEqual([{ item: Item.TABUA_CARVALHO, count: 3 }]);
  });

  it('encher gasta 1 uso, despejar não; o desgaste acompanha a troca', async () => {
    const s = await open(); const c = lakeCell(s); hold(s, Item.BALDE_MADEIRA);
    const hit = raycast(s.volume, c.x + 0.5, LAKE_LAST_Y + 2.5, c.z + 0.5, 0, -1, 0, 6, undefined, 0, true)!;
    expect(placeFromSlot(s, hit, 0).ok).toBe(true);
    expect(s.inventory.get(0)).toEqual({ item: Item.BALDE_MADEIRA_CHEIO, count: 1, wear: 1 });
    const over = raycast(s.volume, c.x + 0.5, LAKE_LAST_Y + 3.5, c.z + 0.5, 0, -1, 0, 6, undefined, 0, true)!;
    expect(placeFromSlot(s, over, 0).ok).toBe(true);
    expect(s.inventory.get(0)).toEqual({ item: Item.BALDE_MADEIRA, count: 1, wear: 1 });
  });

  it('o 32º encher quebra o balde', async () => {
    const s = await open(); const c = lakeCell(s); hold(s, Item.BALDE_MADEIRA);
    for (let i = 0; i < 31; i++) { s.inventory.replace(0, Item.BALDE_MADEIRA); s.volume.set(c.x, LAKE_LAST_Y, c.z, T.LAKE); s.inventory.damage(0, 1); s.inventory.replace(0, Item.BALDE_MADEIRA); }
    expect(s.inventory.get(0)?.wear).toBe(31);
    const hit = raycast(s.volume, c.x + 0.5, LAKE_LAST_Y + 2.5, c.z + 0.5, 0, -1, 0, 6, undefined, 0, true)!;
    const r = placeFromSlot(s, hit, 0);
    expect(r.ok && r.broken).toBe(true); expect(r.msg).toBe('Balde de Madeira quebrou'); expect(s.inventory.get(0)).toBeNull();
  });
});
