import { describe, expect, it } from 'vitest';
import type { TerrainGen } from '../terrain';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';
import { QUEEN, isSpider, stepSpider } from '../spider';
import { TitanVolume } from '../volume';
import { FAUNA_KINDS, biteOf, faunaLoot, newFauna } from '../fauna';
import { tickAmbient } from '../ambient';
import { KILL_XP } from '../progress';
import { buildMaze } from './labirinto';

const mk = (v = COSTA_GENERATOR_VERSION) => new TitanVolume(orvalisGeneratorFor(128064, v)!);
const rng = (): number => 0.5;

describe('Rainha das Aranhas (ADR 0251)', () => {
  it('números e espólio', () => {
    expect(FAUNA_KINDS.rainha.hp).toBe(100); expect(isSpider('rainha')).toBe(true);
    expect(biteOf('rainha')).toMatchObject({ damage: 6, hurt: 'rainha' });
    const l = faunaLoot('rainha', 1, 1); expect(l.find((x) => x.item === 251)!.count).toBeGreaterThanOrEqual(6); expect(l.find((x) => x.item === 252)!.count).toBeGreaterThanOrEqual(2);
    expect(KILL_XP.rainha).toEqual({ xp: 60, level: 8 });
  });
  it('só a v122 tem a Rainha, no centro da câmara', () => {
    const q = (orvalisGeneratorFor(128064, 122) as TerrainGen).queen!, c = buildMaze(128064, 7.5, -35.5).chamber;
    expect(q).toEqual({ x: c.cx, y: -40, z: c.cz });
    expect((orvalisGeneratorFor(128064, 121) as TerrainGen).queen).toBeUndefined();
  });
  it('nasce com jogador perto (≥ 12 m), uma só, e volta 10 min depois de abatida', () => {
    const vol = mk(), q = vol.gen.queen!, list: ReturnType<typeof newFauna>[] = [], st = { acc: 0 as number, queenWait: 0 }, counter = { n: 0 };
    const p = { x: q.x + 20, y: q.y + 1, z: q.z };
    tickAmbient(list, [{ x: q.x + 5, y: q.y, z: q.z }], vol, false, rng, counter, 2, st); expect(list.some((f) => f.kind === 'rainha')).toBe(false); // perto demais
    tickAmbient(list, [p], vol, false, rng, counter, 2, st);
    expect(list.filter((f) => f.kind === 'rainha')).toHaveLength(1);
    tickAmbient(list, [p], vol, false, rng, counter, 2, st); expect(list.filter((f) => f.kind === 'rainha')).toHaveLength(1);
    list.find((f) => f.kind === 'rainha')!.gone = true;
    tickAmbient(list, [p], vol, false, rng, counter, 2, st); expect(list.some((f) => f.kind === 'rainha')).toBe(false);
    tickAmbient(list, [p], vol, false, rng, counter, 2, st); expect(list.some((f) => f.kind === 'rainha')).toBe(false); // espera
    for (let i = 0; i < 305; i++) tickAmbient(list, [p], vol, false, rng, counter, 2, st);
    expect(list.filter((f) => f.kind === 'rainha')).toHaveLength(1);
  });
  it('persegue no claro e a coleira a traz de volta', () => {
    const vol = mk(), q = vol.gen.queen!, f = newFauna({ id: 'q', kind: 'rainha', x: Math.floor(q.x), y: q.y, z: Math.floor(q.z) }, 5);
    f.body.x = q.x; f.body.y = q.y; f.body.z = q.z; f.home = { x: q.x, z: q.z }; f.goal = { x: q.x, z: q.z };
    for (let i = 0; i < 3; i++) vol.get(Math.floor(q.x), q.y, Math.floor(q.z));
    const pl = { x: q.x + 4, y: q.y, z: q.z };
    let bit = false; for (let i = 0; i < 100; i++) { const ev = stepSpider(f, vol, 0.1, { night: false, player: pl }); if (ev.bite) bit = true; }
    expect(f.phase).toBe('chase'); expect(bit).toBe(true);
    f.body.x = q.x + QUEEN.leash + 3; // fora da coleira: larga o jogador
    stepSpider(f, vol, 0.1, { night: false, player: pl }); expect(f.phase).toBe('wander');
  });
});
