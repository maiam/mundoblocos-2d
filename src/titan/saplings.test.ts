import { describe, expect, it } from 'vitest';
import { placeFromSlot } from './actions';
import { blockOfItem, isItem, Item, ITEM_NAMES, itemOfBlock } from './items';
import { leafLoot, tickLeaves } from './leaves';
import { SAPLING, growTree, tickSaplings, treeOfSapling } from './saplings';
import { MemoryTitanStorage, TITAN_SAVE_VERSION } from './save';
import { headerOf, openSession, type TitanSession } from './session';
import { isLeaves, isLog, isSapling, isSolid, isTarget, T, T_MAX } from './voxel';
import { OrvalisGenerator, ORVALIS_GENERATOR_VERSION, orvalisGeneratorFor } from './orvalis/generator';

/** Muda de árvore (ADR 0217): item, plantio, crescimento por sorteio, folhas crescidas que decaem e save. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));

/** Uma célula de ar sobre grama, com a coluna de cima limpa. */
function spot(s: TitanSession): [number, number, number] {
  for (let x = 20; x < 90; x++) for (let z = 20; z < 90; z++) for (let y = 120; y > 60; y--) {
    if (s.volume.get(x, y, z) !== T.GRASS) continue;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let dy = 1; dy <= 10; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR);
    return [x, y + 1, z];
  }
  throw new Error('sem grama');
}
const hold = (s: TitanSession, item: number): void => { s.inventory.add(item, 1); s.selected = [...Array(9).keys()].find((k) => s.inventory.get(k)?.item === item)!; };

describe('muda de árvore', () => {
  it('itens 194–196 e blocos 486–488: não sólidos, alvo da mira, ida e volta', () => {
    expect([Item.MUDA_CARVALHO, Item.MUDA_CEREJEIRA, Item.MUDA_BETULA]).toEqual([194, 195, 196]);
    for (let i = 0; i < 3; i++) {
      const item = 194 + i, block = 486 + i;
      expect(isItem(item)).toBe(true); expect(blockOfItem(item)).toBe(block); expect(itemOfBlock(block)).toBe(item);
      expect(isSapling(block)).toBe(true); expect(isSolid(block)).toBe(false); expect(isTarget(block)).toBe(true);
    }
    expect(ITEM_NAMES[194]).toBe('Muda de Carvalho'); expect(T_MAX).toBe(501); expect(TITAN_SAVE_VERSION).toBe(10);
  });

  it('planta só em grama ou terra; recusa areia', async () => {
    const s = await open(), [x, y, z] = spot(s);
    hold(s, Item.MUDA_CARVALHO);
    expect(placeFromSlot(s, { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(true);
    expect(s.volume.get(x, y, z)).toBe(T.SAPLING_OAK);
    s.volume.set(x + 2, y - 1, z, T.SAND);
    hold(s, Item.MUDA_CEREJEIRA);
    expect(placeFromSlot(s, { x: x + 2, y: y - 1, z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(false);
  });

  it('cresce em árvore da espécie; as folhas crescidas ficam registradas e decaem sem toras', async () => {
    const s = await open(), [x, y, z] = spot(s);
    s.volume.set(x, y, z, T.SAPLING_BIRCH);
    const t = treeOfSapling(s.seed, x, y, z, T.SAPLING_BIRCH);
    expect(t.h).toBeGreaterThanOrEqual(5); expect(t.h).toBeLessThanOrEqual(7);
    expect(tickSaplings(s, 1e6, () => 0, { x, z })).toBe(true);
    expect(s.volume.saplings.size).toBe(0);
    for (let i = 1; i <= t.h; i++) expect(s.volume.get(x, t.top + i, z)).toBe(T.LOG_BIRCH);
    expect(s.volume.grownLeaves.size).toBeGreaterThan(5);
    for (const key of s.volume.grownLeaves) { const [lx, ly, lz] = key.split(',').map(Number); expect(s.volume.get(lx, ly, lz)).toBe(T.LEAVES_BIRCH); }
    expect(headerOf(s).grown!.length).toBe(s.volume.grownLeaves.size * 3);
    const placed: [number, number, number] = [x + 3, y + 2, z]; // folha posta pelo jogador longe da árvore: nunca decai
    s.volume.set(...placed, T.LEAVES_BIRCH);
    for (let i = 1; i <= t.h; i++) s.volume.set(x, t.top + i, z, T.AIR);
    for (let i = 0; i < 40; i++) tickLeaves(s.volume, 1e6, () => 0);
    expect([...s.volume.grownLeaves].filter((k) => { const [lx, ly, lz] = k.split(',').map(Number); return isLeaves(s.volume.get(lx, ly, lz)); })).toEqual([]);
    expect(s.volume.get(...placed)).toBe(T.LEAVES_BIRCH);
  });

  it('sem luz ou sem espaço no tronco não cresce; sem solo não cresce', async () => {
    const s = await open(), [x, y, z] = spot(s);
    s.volume.set(x, y, z, T.SAPLING_OAK);
    s.volume.set(x, y + 4, z, T.DARK_ROCK); // tronco bloqueado (e sem luz)
    expect(growTree(s, x, y, z)).toBe(false);
    expect(tickSaplings(s, 1e6, () => 0, { x, z })).toBe(false);
    s.volume.set(x, y + 4, z, T.AIR);
    s.volume.set(x, y - 1, z, T.SAND);
    expect(growTree(s, x, y, z)).toBe(false);
    expect(SAPLING.light).toBe(9);
  });

  it('muda reaberta do arquivo (edição) volta a ser sorteada', async () => {
    const s = await open(), [x, y, z] = spot(s);
    s.volume.set(x, y, z, T.SAPLING_CHERRY);
    s.volume.saplings.clear(); // como num arquivo recém-aberto
    expect(tickSaplings(s, 1e6, () => 0, { x, z })).toBe(true);
    expect(isLog(s.volume.get(x, y, z))).toBe(true);
  });

  it('folha solta a muda da própria espécie (1/20)', () => {
    let n = 0, oak = 0;
    for (let x = 0; x < 200; x++) for (let z = 0; z < 200; z++) {
      n++;
      for (const [id, item] of [[T.LEAVES_OAK, Item.MUDA_CARVALHO], [T.LEAVES_CHERRY, Item.MUDA_CEREJEIRA], [T.LEAVES_BIRCH, Item.MUDA_BETULA]] as const) {
        const loot = leafLoot(3, x, 70, z, id);
        for (const [i] of loot) if (i >= 194) expect(i).toBe(item);
        if (id === T.LEAVES_OAK && loot.some(([i]) => i === item)) oak++;
      }
    }
    expect(oak / n).toBeGreaterThan(0.04); expect(oak / n).toBeLessThan(0.06);
  });
});
