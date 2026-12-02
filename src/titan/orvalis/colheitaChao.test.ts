import { describe, expect, it } from 'vitest';
import { collectItem, placeFromSlot } from '../actions';
import { HOTBAR, BAG } from '../inventory';
import { Item } from '../items';
import { cropKey } from '../crops';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Colheita da horta (ADR 0159, opção C aprovada): a planta madura sai e o produto e as sementes caem no chão, sem ir direto para a mochila. */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
const Y = 160;

describe('colheita da horta solta no chão (ADR 0159)', () => {
  it('a cenoura madura some da terra, cai no chão como item solto e não entra na mochila na hora', async () => {
    const s = await open();
    const a = s.volume.gen.arrival, x = Math.floor(a.x / 16) * 16 + 6, z = Math.floor(a.z / 16) * 16 + 6;
    for (let xx = x - 2; xx <= x + 2; xx++) for (let zz = z - 2; zz <= z + 2; zz++) { s.volume.set(xx, Y, zz, T.FARMLAND_WET); for (let yy = Y + 1; yy < Y + 4; yy++) s.volume.set(xx, yy, zz, T.AIR); }
    s.body.x = x + 20.5; s.body.z = z + 20.5; s.body.y = Y + 1;
    s.inventory.add(Item.CENOURA, 1); s.selected = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === Item.CENOURA)!;
    expect(placeFromSlot(s, { x, y: Y, z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(true);
    const c = s.crops.get(cropKey(x, Y + 1, z))!; c.age = 7;
    const bag = s.inventory.total(Item.CENOURA);
    expect(collectItem(s, `crop:${x},${Y + 1},${z}`).ok).toBe(true);
    expect(s.crops.has(cropKey(x, Y + 1, z))).toBe(false);
    expect(s.inventory.total(Item.CENOURA)).toBe(bag); // nada foi para a mochila
    const drops = [...s.drops.values()].filter((d) => d.id.startsWith('colheita:'));
    expect(drops).toHaveLength(1); expect(drops[0].item).toBe(Item.CENOURA); expect(drops[0].count ?? 1).toBeGreaterThanOrEqual(1);
    expect(drops[0].x).toBe(x); expect(drops[0].z).toBe(z);
  });
});
