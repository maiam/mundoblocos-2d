import { describe, expect, it } from 'vitest';
import { findBatRoost } from '../flyers';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { T } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, GRUTA, ORVALIS_GENERATOR_VERSION, OrvalisGenerator, isCostaVersion, orvalisGeneratorFor } from './generator';
import { COSTA_PLAN } from './costaData';

/** Grutas (ADR 0209): câmara + túnel de 3 × 3, só ar escavado; solo v7 (até 4) e Costa v110 (uma, fora da vila). */
const SEEDS = [1, 7, 42, 99, 2026, 20261127, 31337, 555];

/** O ar da gruta está ligado da câmara ao topo? Busca em largura sobre as células de ar do próprio gerador. */
function connected(g: OrvalisGenerator, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
  const seen = new Set<string>(), q = [[a.x, a.y, a.z]], k = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  seen.add(k(a.x, a.y, a.z));
  while (q.length) {
    const [x, y, z] = q.pop()!;
    if (Math.abs(x - b.x) <= 1 && Math.abs(z - b.z) <= 1 && y >= b.y) return true;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const nx = x + dx, ny = y + dy, nz = z + dz;
      if (seen.has(k(nx, ny, nz)) || ny > b.y + 3 || g.blockAt(nx, ny, nz) !== T.AIR) continue;
      seen.add(k(nx, ny, nz)); q.push([nx, ny, nz]);
    }
  }
  return false;
}

describe('grutas no Orvalis solo (v7)', () => {
  it('v1–v6 não têm gruta; a v7 tem de 1 a 4 por ilha, no máximo 1 por quadrante', () => {
    expect(ORVALIS_GENERATOR_VERSION).toBe(11);
    let total = 0;
    for (const seed of SEEDS) {
      expect(new OrvalisGenerator(seed, 6).grutas).toHaveLength(0);
      const gs = new OrvalisGenerator(seed, 7).grutas; total += gs.length;
      expect(gs.length).toBeLessThanOrEqual(4);
      const quads = new Set(gs.map((g) => (g.x >= 0 ? 1 : 0) + (g.z >= 0 ? 2 : 0))); expect(quads.size).toBe(gs.length);
    }
    expect(total).toBeGreaterThanOrEqual(SEEDS.length); // em média ao menos uma por mundo
  });
  it('é função pura da seed; a câmara é ar sobre piso de pedra, com teto de pedra, e liga ao topo pelo túnel; sem água, lava nem minério novo', () => {
    for (const seed of SEEDS) {
      const g = new OrvalisGenerator(seed, 7), h = new OrvalisGenerator(seed, 7);
      expect(JSON.stringify(g.grutas)).toBe(JSON.stringify(h.grutas));
      for (const c of g.grutas) {
        expect(g.blockAt(c.x, c.y, c.z)).toBe(T.AIR); expect(g.blockAt(c.x, c.y + 1, c.z)).toBe(T.AIR);
        expect(g.blockAt(c.x, c.y - 2, c.z)).not.toBe(T.AIR); // piso
        expect(g.blockAt(c.x, c.y + c.h + 2, c.z)).not.toBe(T.AIR); // teto
        expect(c.r).toBeGreaterThanOrEqual(GRUTA.rMin); expect(c.r).toBeLessThanOrEqual(GRUTA.rMax);
        expect(connected(g, c, c.exit)).toBe(true);
        for (let y = c.y - 1; y <= c.y + c.h; y++) for (let d = -c.r; d <= c.r; d++) { expect(g.blockAt(c.x + d, y, c.z)).not.toBe(T.LAKE); }
      }
    }
  });
  it('a gruta é escura: o morcego acha pouso nela (luz do céu ≤ 3 sob teto sólido)', async () => {
    const seed = SEEDS.find((s) => new OrvalisGenerator(s, 7).grutas.length > 0)!;
    const s = await openSession(new MemoryTitanStorage(), seed, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
    const c = s.volume.gen instanceof OrvalisGenerator ? (s.volume.gen as OrvalisGenerator).grutas[0] : null;
    expect(c).toBeTruthy();
    for (let dx = -c!.r - 2; dx <= c!.r + 2; dx += 4) for (let dz = -c!.r - 2; dz <= c!.r + 2; dz += 4) s.volume.get(c!.x + dx, c!.y, c!.z + dz);
    const roost = findBatRoost(s.volume, c!.x + 0.5, c!.y, c!.z + 0.5, 12);
    expect(roost).toBeTruthy();
  });
});

describe('gruta da Aldeia da Costa (v110)', () => {
  it('versão 110; as anteriores abrem sem gruta e a atual tem uma só, fora do muro, ligada ao topo', () => {
    expect(COSTA_GENERATOR_VERSION).toBe(122); expect(isCostaVersion(112)).toBe(true); expect(isCostaVersion(123)).toBe(false); expect(isCostaVersion(100)).toBe(true);
    expect(new CostaGenerator(20261127, 109).grutas).toHaveLength(0);
    const g = new CostaGenerator(20261127, 110); expect(g.grutas).toHaveLength(1);
    const c = g.grutas[0], xs = COSTA_PLAN.muro.celulas.map((p) => p[0]), zs = COSTA_PLAN.muro.celulas.map((p) => p[1]);
    expect(c.z).toBeLessThan(Math.min(...zs)); // montanha ao norte da vila
    expect(c.x >= Math.min(...xs) - 8 && c.x <= Math.max(...xs) + 8 && c.z >= Math.min(...zs) - 8 && c.z <= Math.max(...zs) + 8).toBe(false);
    expect(g.blockAt(c.x, c.y, c.z)).toBe(T.AIR); expect(connected(g, c, c.exit)).toBe(true);
    expect(orvalisGeneratorFor(1, 110)).toBeInstanceOf(CostaGenerator);
  });
});
