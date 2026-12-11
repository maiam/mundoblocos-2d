import { describe, expect, it } from 'vitest';
import { FISH, findWaterSpot, isFish } from '../aquatic';
import { AMBIENT, tickAmbient } from '../ambient';
import { FAUNA_KINDS, faunaLoot, faunaPose, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna } from '../fauna';
import { Item, foodOf } from '../items';
import { KILL_XP } from '../progress';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { isLiquidCell, T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Salmão (ADR 0255): peixe ambiente que nada em 3D na água, passivo, foge de quem chega, vida 3, espólio 1 Salmão Cru, fora d'água sufoca. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
/** Um lago de 21 × 21 e 4 de fundo (Y 100–103 de água, piso de pedra em 99) e ar por cima, no ar livre. */
function pond(s: TitanSession): [number, number, number] {
  const x0 = 40, z0 = 40;
  for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) {
    s.volume.set(x0 + dx, 99, z0 + dz, T.STONE);
    for (let y = 100; y <= 103; y++) s.volume.set(x0 + dx, y, z0 + dz, T.LAKE);
    for (let y = 104; y <= 110; y++) s.volume.set(x0 + dx, y, z0 + dz, T.AIR);
  }
  return [x0, 100, z0];
}
const fishAt = (x: number, y: number, z: number) => { const f = newFauna({ id: 'a-salmao', kind: 'salmao', x: Math.floor(x), y, z: Math.floor(z) }, 5); f.body.x = x; f.body.y = y; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };

describe('salmão', () => {
  it('espécie ambiente aquática: vida da Wiki, não revida, fora do save, espólio e XP', () => {
    expect(isFish('salmao')).toBe(true); expect(isAmbient('salmao')).toBe(true); expect(revides('salmao')).toBe(false);
    expect(FAUNA_KINDS.salmao).toMatchObject({ name: 'Salmão', hp: 3, weight: 0 });
    expect(faunaToData([fishAt(1, 70, 1)])).toEqual([]);
    expect(faunaLoot('salmao', 1, 1)).toEqual([{ item: Item.SALMAO_CRU, count: 1 }]); expect(faunaLoot('salmao', 1, 1, true)).toEqual([]);
    expect(foodOf(Item.SALMAO_CRU)).toEqual({ hunger: 2, saturation: 0.4 }); // já é alimento (ADR 0133)
    expect(KILL_XP.salmao).toMatchObject({ xp: 2, level: 1 });
  });

  it('nada dentro d\'água, sem sair pela superfície nem atravessar o fundo', async () => {
    const s = await open(), [x, y, z] = pond(s), f = fishAt(x + 0.5, y + 1.1, z + 0.5);
    let moved = 0;
    for (let t = 0; t < 60; t += 0.1) {
      if (stepFauna(f, s.volume, 0.1, { night: false, player: null }).moving) moved++;
      expect(isLiquidCell(s.volume.get(Math.floor(f.body.x), Math.floor(f.body.y + 0.25), Math.floor(f.body.z)))).toBe(true);
      expect(f.body.y).toBeGreaterThanOrEqual(100); expect(f.body.y).toBeLessThan(104);
    }
    expect(moved).toBeGreaterThan(20); expect(f.gone).toBeFalsy();
    expect(Math.hypot(f.body.x - (x + 0.5), f.body.z - (z + 0.5))).toBeLessThan(11);
  });

  it('foge de quem chega perto (a menos de `shy` m) mais rápido que passeia', async () => {
    const s = await open(), [x, y, z] = pond(s), f = fishAt(x + 0.5, y + 1.1, z + 0.5);
    const pl = { x: x + 2.5, y: y + 1.1, z: z + 0.5 };
    const d0 = Math.hypot(f.body.x - pl.x, f.body.z - pl.z);
    for (let t = 0; t < 2; t += 0.1) stepFauna(f, s.volume, 0.1, { night: false, player: pl });
    expect(Math.hypot(f.body.x - pl.x, f.body.z - pl.z)).toBeGreaterThan(d0 + 2.5);
    expect(FISH.salmao.flee).toBeGreaterThan(FISH.salmao.swim);
  });

  it('ferido, foge (pânico) e morre com vida 3; a janela de invulnerabilidade vale', async () => {
    const s = await open(), [x, y, z] = pond(s), f = fishAt(x + 0.5, y + 1.1, z + 0.5);
    expect(hurtFauna(f, 1, x - 3, z).dead).toBe(false); expect(f.phase).toBe('panic');
    for (let t = 0; t < 1.5; t += 0.1) stepFauna(f, s.volume, 0.1, { night: false, player: null });
    expect(f.body.x).toBeGreaterThan(x + 0.5);
    f.hurt = 5; expect(hurtFauna(f, 5, x - 3, z).dead).toBe(true);
  });

  it('fora d\'água cai e some sem espólio depois de `dryS` s', async () => {
    const s = await open(), [x, y, z] = pond(s); for (let dy = 100; dy < 112; dy++) s.volume.set(x + 20, dy, z, T.AIR); s.volume.set(x + 20, 99, z, T.STONE);
    const f = fishAt(x + 20.5, y + 8, z + 0.5);
    for (let t = 0; t < FISH.dryS + 1; t += 0.1) { stepFauna(f, s.volume, 0.1, { night: false, player: null }); if (f.gone) break; }
    expect(f.body.y).toBeLessThan(y + 8); // caiu
    expect(f.gone).toBe(true);
  });

  it('findWaterSpot exige profundidade e superfície aberta; pose ondula a cauda', async () => {
    const s = await open(), [x, y, z] = pond(s);
    expect(findWaterSpot(s.volume, x, z, y + 2, 2, 1)).toBe(102);
    expect(findWaterSpot(s.volume, x, z, y + 2, 5, 1)).toBeNull(); // só 4 de fundo
    expect(findWaterSpot(s.volume, x + 30, z, y + 2, 2, 1)).toBeNull();
    const p = faunaPose(fishAt(x, y + 1, z), true); expect(p.wave).toBeDefined(); expect(p.wave!.amp).toBeGreaterThan(0.1);
  });

  it('tickAmbient põe um cardume de 1 a 5 na água perto de quem joga, respeitando o teto', async () => {
    const s = await open(), [x, y, z] = pond(s), list: ReturnType<typeof fishAt>[] = [], counter = { n: 0 }, st = { acc: 99 };
    let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pl = [{ x: x + 0.5, y: y + 2, z: z + 0.5 }];
    for (let i = 0; i < 40; i++) { st.acc = 99; tickAmbient(list, pl, s.volume, false, rng, counter, 2, st); }
    const fish = list.filter((f) => f.kind === 'salmao');
    expect(fish.length).toBeGreaterThan(0); expect(fish.length).toBeLessThanOrEqual(AMBIENT.fishCap);
    for (const f of fish) expect(isLiquidCell(s.volume.get(Math.floor(f.body.x), Math.floor(f.body.y + 0.25), Math.floor(f.body.z)))).toBe(true);
  });
});
