import { describe, expect, it } from 'vitest';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';
import { buildMaze, MAZE } from './labirinto';
import { isSolid } from '../voxel';
import { T } from '../voxel';

const seeds = [128064, 7, 99];
describe('Labirinto das Aranhas (ADR 0250)', () => {
  it('é determinístico', () => {
    const a = buildMaze(128064, 7.5, -35.5), b = buildMaze(128064, 7.5, -35.5);
    expect(a.stats).toEqual(b.stats);
    expect(a.torches).toEqual(b.torches);
  });
  for (const seed of seeds) it(`seed ${seed}: tudo é alcançável do salão, a câmara tem uma passagem`, () => {
    const m = buildMaze(seed, 7.5, -35.5), y = MAZE.floor;
    expect(m.stats.nodes).toBeGreaterThan(40);
    expect(m.stats.deadEnds).toBeGreaterThan(3);
    // BFS no chão (altura livre de 2) a partir de uma entrada
    const free = (x: number, z: number): boolean => m.carved(x, y, z) && m.carved(x, y + 1, z);
    const key = (x: number, z: number): number => (x + 200) * 1000 + (z + 200);
    const e = m.entrances[0], seen = new Set<number>([key(e.x, e.z)]), q: Array<[number, number]> = [[e.x, e.z]];
    expect(free(e.x, e.z)).toBe(true);
    while (q.length) { const [x, z] = q.pop()!; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz; if (free(a, b) && !seen.has(key(a, b))) { seen.add(key(a, b)); q.push([a, b]); } } }
    let total = 0, reached = 0;
    for (let x = MAZE.x0 - 2; x < MAZE.x0 + MAZE.nx * MAZE.pitch + 2; x++) for (let z = MAZE.z0 - 2; z < MAZE.z0 + MAZE.nz * MAZE.pitch + 2; z++) if (free(x, z)) { total++; if (seen.has(key(x, z))) reached++; }
    expect(reached).toBe(total);
    const c = m.chamber;
    expect(seen.has(key(Math.floor(c.cx), Math.floor(c.cz)))).toBe(true);
    // a câmara só abre por uma passagem: sem ela, não há ligação com o resto
    let touches = 0;
    for (let x = c.x0 - 1; x <= c.x1 + 1; x++) for (let z = c.z0 - 1; z <= c.z1 + 1; z++) { const inside = x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1; if (!inside && free(x, z)) touches++; }
    expect(touches).toBeLessThanOrEqual(3 + 3); // passagem de 3 de largura (+ folga de quina)
    expect(touches).toBeGreaterThan(0);
  });
  it('tochas ficam em ar com parede atrás', () => {
    const m = buildMaze(128064, 7.5, -35.5);
    expect(m.torches.length).toBeGreaterThan(8);
    for (const t of m.torches) expect(m.carved(t.x, t.y + 1, t.z)).toBe(true);
  });
  it('só a v121 em diante tem labirinto', () => {
    expect(COSTA_GENERATOR_VERSION).toBe(122);
    const m = buildMaze(128064, 7.5, -35.5), e = m.entrances[0];
    const old = orvalisGeneratorFor(128064, 120)!, cur = orvalisGeneratorFor(128064, 121)!;
    expect(cur.blockAt(e.x, MAZE.floor, e.z)).toBe(T.AIR);
    expect(cur.blockAt(e.x, MAZE.floor + 1, e.z)).toBe(T.AIR);
    expect(isSolid(old.blockAt(e.x, MAZE.floor, e.z))).toBe(true);
    expect(isSolid(cur.blockAt(e.x, MAZE.floor - 1, e.z))).toBe(true);
  });
  it('a escada em espiral chega ao salão redondo (v121) e para no piso do salão da caverna (v120)', () => {
    const cur = orvalisGeneratorFor(128064, 121)!, old = orvalisGeneratorFor(128064, 120)!;
    const steps = (g: typeof cur, y: number): number => { let n = 0; for (let a = 0; a < 360; a += 3) { const x = Math.floor(7.5 + 5.25 * Math.cos(a * Math.PI / 180)), z = Math.floor(-35.5 + 5.25 * Math.sin(a * Math.PI / 180)); if (isSolid(g.blockAt(x, y - 1, z)) && !isSolid(g.blockAt(x, y, z)) && !isSolid(g.blockAt(x, y + 1, z))) n++; } return n; };
    let low = 0; for (let y = -39; y < -30; y++) low += steps(cur, y);
    let lowOld = 0; for (let y = -39; y < -30; y++) lowOld += steps(old, y);
    expect(low).toBeGreaterThan(0); expect(lowOld).toBe(0);
  });
});
