import { describe, expect, it } from 'vitest';
import { isSolid, T, isWallTorch } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';
import { buildCave, CAVE } from './caverna';
import { buildMine, MINE } from './mina';

/** Grande caverna da Costa (ADR 0248, v119): salão por mapa de altura, lagos, escada em espiral da antecâmara ao piso. */
const SEEDS = [1, 42, 2026];
const gen = (seed: number, v = COSTA_GENERATOR_VERSION): CostaGenerator => orvalisGeneratorFor(seed, v) as CostaGenerator;

describe('a caverna no gerador da Costa v119', () => {
  it('é determinística e tem salão, lagos e tochas', () => {
    const top = (x: number, z: number): number => gen(42).column(x, z).top;
    const a = buildCave(128064, top), b = buildCave(128064, top);
    let halls = 0, lakes = 0;
    for (let z = -64; z < 64; z++) for (let x = -64; x < 64; x++) {
      const h = a.hall(x, z), h2 = b.hall(x, z);
      expect(h).toEqual(h2);
      if (h) { halls++; if (h.floor <= CAVE.water) lakes++; expect(h.ceil).toBeLessThanOrEqual(top(x, z) - CAVE.roof); }
    }
    expect(halls).toBeGreaterThan(500);
    expect(lakes).toBeGreaterThan(20);
    expect(a.torches.length).toBeGreaterThanOrEqual(5);
  });
  it('v118 não tem caverna', () => {
    const g = gen(42, 118), h = buildCave(128064, (x, z) => g.column(x, z).top);
    let found = false;
    for (let z = -64; z < 64 && !found; z++) for (let x = -64; x < 64; x++) { const c = h.hall(x, z); if (c && g.blockAt(x, c.floor + 1, z) !== T.AIR && g.blockAt(x, c.floor + 1, z) !== T.LAKE) { found = true; break; } }
    expect(found).toBe(true);
  });
  for (const seed of SEEDS) it(`seed ${seed}: dá para andar da antecâmara até o piso do salão`, () => {
    const g = gen(seed), top = g.column(7, MINE.zMouth).top, m = buildMine(top);
    const y0 = m.floorAt(MINE.chamber.z0), start = [7, y0, -33];
    const free = (x: number, y: number, z: number): boolean => !isSolid(g.blockAt(x, y, z)) && !isSolid(g.blockAt(x, y + 1, z));
    const ok = (x: number, y: number, z: number): boolean => free(x, y, z) && isSolid(g.blockAt(x, y - 1, z));
    expect(ok(start[0], start[1], start[2])).toBe(true);
    const key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
    const seen = new Set([key(start[0], start[1], start[2])]), q: number[][] = [start];
    let deepest = start[1], far = false;
    while (q.length) {
      const [x, y, z] = q.pop()!;
      deepest = Math.min(deepest, y);
      if (y <= 12 && Math.hypot(x - 7.5, z + 35.5) > 12) { far = true; break; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (dy === 1 && !free(x, y + 1, z)) continue;
        if (!ok(nx, ny, nz)) continue;
        const k = key(nx, ny, nz); if (seen.has(k)) continue; seen.add(k); q.push([nx, ny, nz]);
      }
    }
    expect(far, `mais fundo alcançado: ${deepest}`).toBe(true);
  });
  it('as tochas da caverna estão em células escavadas', () => {
    const g = gen(42);
    for (const t of g.lights!.filter((l) => l.y < 60)) { expect(isWallTorch(t.id)).toBe(true); expect(g.blockAt(t.x, t.y, t.z)).toBe(t.id); }
  });
});
