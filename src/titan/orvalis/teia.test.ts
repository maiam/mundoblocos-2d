import { describe, expect, it } from 'vitest';
import { breakOrCollect } from '../actions';
import { breakTotalMs, toolAdvantage } from '../breaking';
import { Item } from '../items';
import { COBWEB_SLOW, newBody, stepBody } from '../physics';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { isCobweb, isSolid, isTarget, blocksLight, modelOf, T, T_MAX } from '../voxel';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';
import type { TerrainGen } from '../terrain';
import { buildMaze, MAZE } from './labirinto';
import { CAVE } from './caverna';

/** Teia de aranha (ADR 0253, Costa v123). */
const seed = 128064;
const scan = (version: number): Array<[number, number, number]> => {
  const g = orvalisGeneratorFor(seed, version)!, out: Array<[number, number, number]> = [];
  for (let x = -50; x <= 50; x++) for (let z = -70; z <= 20; z++) for (let y = -41; y <= 40; y++) if (g.blockAt(x, y, z) === T.COBWEB) out.push([x, y, z]);
  return out;
};
describe('Teia: bloco', () => {
  it('não é sólida, deixa a luz passar, entra na mira e tem modelo', () => {
    expect(COSTA_GENERATOR_VERSION).toBe(124);
    expect(T_MAX).toBeGreaterThanOrEqual(T.COBWEB);
    expect(isCobweb(T.COBWEB)).toBe(true);
    expect(isSolid(T.COBWEB)).toBe(false); expect(blocksLight(T.COBWEB)).toBe(false); expect(isTarget(T.COBWEB)).toBe(true);
    expect(modelOf(T.COBWEB)?.kind).toBe('teia');
  });
  it('quebra por dureza, mais depressa com espada, sem item', () => {
    const hand = breakTotalMs('block', T.COBWEB, toolAdvantage(undefined, T.COBWEB))!, sword = breakTotalMs('block', T.COBWEB, toolAdvantage(Item.ESPADA_PEDRA, T.COBWEB))!;
    expect(sword).toBeLessThan(hand);
  });
});
describe('Teia: geração', () => {
  it('só a v123 tem teias; ficam no teto e nunca na câmara da Rainha', () => {
    expect(scan(122)).toHaveLength(0);
    const webs = scan(123), m = buildMaze(seed, 7.5, -35.5, true), c = m.chamber;
    expect(webs.length).toBeGreaterThan(30);
    expect(webs.some(([, y]) => y === MAZE.floor + MAZE.height - 1)).toBe(true);
    expect(webs.some(([, y]) => y > 0)).toBe(true);
    const inChamber = webs.filter(([x, y, z]) => y <= MAZE.floor + MAZE.chamberHeight && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1);
    expect(inChamber).toHaveLength(0);
    expect(scan(123)).toEqual(webs); // determinístico
    expect(CAVE.web.corner).toBeGreaterThan(CAVE.web.open);
  });
  it('a teia é ar escavado: a caverna continua alcançável e `inHall` vale', () => {
    const g = orvalisGeneratorFor(seed, 123) as TerrainGen;
    for (const [x, y, z] of scan(123).slice(0, 40)) expect(g.inHall!(x, y - 1, z) || y > 40).toBe(true); // a célula logo abaixo da teia é do salão ou do labirinto
  });
});
describe('Teia: jogo', () => {
  it('freia o corpo e some ao quebrar sem deixar nada', async () => {
    const s = await openSession(new MemoryTitanStorage(), 42, () => 1, undefined, 2);
    const v = s.volume, a = s.volume.gen.arrival, x = Math.floor(a.x) + 8, z = Math.floor(a.z) + 8, Y = 160;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let yy = Y - 1; yy < Y + 4; yy++) v.set(x + dx, yy, z + dz, yy === Y - 1 ? T.DARK_ROCK : T.AIR);
    const free = newBody(x + 0.5, Y, z - 2.5), webbed = newBody(x + 0.5, Y, z - 2.5);
    for (let dz = -3; dz <= 3; dz++) { v.set(x, Y, z + dz, T.COBWEB); v.set(x, Y + 1, z + dz, T.COBWEB); }
    for (let i = 0; i < 20; i++) { stepBody(v, webbed, { dirX: 0, dirZ: 1, jump: false }, 0.025); }
    const farBefore = newBody(x + 3.5, Y, z - 2.5);
    for (let i = 0; i < 20; i++) { stepBody(v, farBefore, { dirX: 0, dirZ: 1, jump: false }, 0.025); stepBody(v, free, { dirX: 0, dirZ: 1, jump: false }, 0.025); }
    expect((webbed.z - (z - 2.5)) / (farBefore.z - (z - 2.5))).toBeLessThan(COBWEB_SLOW * 1.5);
    const before = JSON.stringify(s.inventory.toData?.() ?? null);
    const r = breakOrCollect(s, { x, y: Y, z, nx: 0, ny: 1, nz: 0, hy: 0 } as never);
    expect(r.ok).toBe(true);
    expect(v.get(x, Y, z)).toBe(T.AIR);
    expect(JSON.stringify(s.inventory.toData?.() ?? null)).toBe(before);
    expect(s.items.at(x, Y, z)).toBeFalsy();
  });
});
