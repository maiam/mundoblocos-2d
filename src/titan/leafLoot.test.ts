import { describe, expect, it } from 'vitest';
import { breakOrCollect, dropLeafLoot } from './actions';
import { foodOf, Item, isItem, ITEM_NAMES } from './items';
import { LEAF_DROP, leafLoot, tickLeaves } from './leaves';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { isLog, T } from './voxel';
import { OrvalisGenerator, ORVALIS_GENERATOR_VERSION, orvalisGeneratorFor } from './orvalis/generator';

/** Folhas soltam maçã e graveto (ADR 0216, Wiki "Leaves"): o bloco da folha não cai. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));

describe('drops das folhas', () => {
  it('maçã 1/200 só no carvalho, graveto 1/50 (1–2) em todas; sorteio determinístico', () => {
    let apples = 0, sticks = 0, birchApples = 0, n = 0;
    for (let x = 0; x < 200; x++) for (let z = 0; z < 200; z++) {
      n++;
      const a = leafLoot(7, x, 70, z, T.LEAVES_OAK), b = leafLoot(7, x, 70, z, T.LEAVES_BIRCH);
      expect(leafLoot(7, x, 70, z, T.LEAVES_OAK)).toEqual(a);
      if (a.some(([i]) => i === Item.MACA)) apples++;
      for (const [i, c] of a) if (i === Item.HASTE) { sticks++; expect([1, 2]).toContain(c); }
      if (b.some(([i]) => i === Item.MACA)) birchApples++;
    }
    expect(birchApples).toBe(0);
    expect(apples / n).toBeGreaterThan(LEAF_DROP.apple * 0.6); expect(apples / n).toBeLessThan(LEAF_DROP.apple * 1.5);
    expect(sticks / n).toBeGreaterThan(LEAF_DROP.stick * 0.8); expect(sticks / n).toBeLessThan(LEAF_DROP.stick * 1.25);
  });

  it('Maçã: item 193, 4 de fome; quebrar folha não solta o bloco e solta o sorteio; folha que decai solta o mesmo', async () => {
    expect(Item.MACA).toBe(193); expect(isItem(193)).toBe(true); expect(ITEM_NAMES[193]).toBe('Maçã'); expect(foodOf(193)).toMatchObject({ hunger: 4 });
    const s = await open();
    let cell: [number, number, number] | null = null;
    for (let x = 0; x < 100 && !cell; x++) if (leafLoot(s.seed, x, 90, 5, T.LEAVES_OAK).some(([i]) => i === Item.HASTE || i === Item.MACA)) cell = [x, 90, 5];
    expect(cell).not.toBeNull();
    const [x, y, z] = cell!, want = leafLoot(s.seed, x, y, z, T.LEAVES_OAK);
    s.volume.set(x, y, z, T.LEAVES_OAK);
    expect(breakOrCollect(s, { x, y, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true);
    const got = [...s.drops.values()].map((d) => [d.item, d.count ?? 1]);
    expect(got).toEqual(want); // só o sorteio; nenhum item de folha
    s.drops.clear();
    dropLeafLoot(s, x, y, z, T.LEAVES_OAK);
    expect([...s.drops.values()].map((d) => [d.item, d.count ?? 1])).toEqual(want);
  });

  it('tickLeaves avisa cada folha que some (com o id) para soltar os itens', async () => {
    const s = await open(), v = s.volume;
    let found: [number, number, number] | null = null;
    for (let x = -60; x < 60 && !found; x++) for (let z = -60; z < 60 && !found; z++) for (let y = 62; y < 100; y++) if (isLog(v.get(x, y, z))) { found = [x, y, z]; break; }
    expect(found).not.toBeNull();
    const [lx, ly, lz] = found!;
    for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 12; dy++) for (let dz = -8; dz <= 8; dz++) if (isLog(v.get(lx + dx, ly + dy, lz + dz))) v.set(lx + dx, ly + dy, lz + dz, T.AIR);
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) tickLeaves(v, 600, () => 0, (_x, _y, _z, id) => seen.push(id));
    expect(seen.length).toBeGreaterThan(0);
  });
});
