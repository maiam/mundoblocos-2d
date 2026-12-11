import { describe, expect, it } from 'vitest';
import { AMBIENT, tickAmbient } from '../ambient';
import { CRITTER, findCritterSpot, isCritter } from '../critters';
import { BREED_FOOD, FAUNA_KINDS, faunaLoot, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna, type Fauna } from '../fauna';
import { TitanVolume } from '../volume';
import type { TerrainGen } from '../terrain';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';

/** Esquilo e gato (ADR 0255): fauna ambiente passiva, sem espólio e fora do save; o gato nunca sai do muro da vila. */
const gen = () => orvalisGeneratorFor(128064, COSTA_GENERATOR_VERSION)! as TerrainGen;
const at = (kind: 'esquilo' | 'gato', x: number, y: number, z: number): Fauna => { const f = newFauna({ id: 'c-' + kind, kind, x: Math.floor(x), y, z: Math.floor(z) }, 9); f.body.x = x; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };
/** Um ponto de chão da vila com folga para andar. */
function inside(vol: TitanVolume, g: TerrainGen): [number, number, number] {
  const v = g.village!;
  for (let x = v.x0 + 3; x < v.x1 - 3; x++) for (let z = v.z0 + 3; z < v.z1 - 3; z++) { const y = findCritterSpot(vol, x, z, 70, true); if (y !== null) return [x + 0.5, y, z + 0.5]; }
  throw new Error('sem chão na vila');
}

describe('esquilo e gato', () => {
  it('espécies ambientes passivas, sem espólio, sem cruzar e fora do save; gato com vida e caixa da Wiki', () => {
    for (const k of ['esquilo', 'gato'] as const) { expect(isCritter(k)).toBe(true); expect(isAmbient(k)).toBe(true); expect(revides(k)).toBe(false); expect(faunaLoot(k, 1, 1)).toEqual([]); expect(k === 'gato' ? BREED_FOOD[k] : BREED_FOOD[k]).toEqual(k === 'gato' ? [108] : []); }
    expect(FAUNA_KINDS.gato).toMatchObject({ name: 'Gato', hp: 10, width: 0.6, height: 0.7 }); expect(FAUNA_KINDS.esquilo).toMatchObject({ name: 'Esquilo', hp: 4 });
    expect(CRITTER.gato.shy).toBe(7); // a Wiki: o gato sem dono foge a 7 blocos
    expect(faunaToData([at('gato', 1, 70, 1), at('esquilo', 1, 70, 1)])).toEqual([]);
  });

  it('foge de quem chega perto e passeia sem pular o muro', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = inside(vol, g), v = g.village!;
    const f = at('gato', x, y, z), pl = { x: x + 2, y, z };
    const d0 = Math.hypot(f.body.x - pl.x, f.body.z - pl.z);
    for (let t = 0; t < 1.5; t += 0.1) stepFauna(f, vol, 0.1, { night: false, player: pl });
    expect(Math.hypot(f.body.x - pl.x, f.body.z - pl.z)).toBeGreaterThan(d0 + 1);
    for (let t = 0; t < 120; t += 0.1) { stepFauna(f, vol, 0.1, { night: false, player: null }); expect(f.body.x).toBeGreaterThanOrEqual(v.x0); expect(f.body.x).toBeLessThanOrEqual(v.x1 + 1); expect(f.body.z).toBeGreaterThanOrEqual(v.z0); expect(f.body.z).toBeLessThanOrEqual(v.z1 + 1); }
  });

  it('ferido, foge (pânico) sem morder; o gato empurrado para fora do muro é contido', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = inside(vol, g), v = g.village!;
    const f = at('esquilo', x, y, z);
    expect(hurtFauna(f, 1, x - 2, z).dead).toBe(false); expect(f.phase).toBe('panic');
    let bites = 0; for (let t = 0; t < 2; t += 0.1) if (stepFauna(f, vol, 0.1, { night: false, player: { x: x - 1, y, z } }).bite) bites++;
    expect(bites).toBe(0); expect(f.body.x).toBeGreaterThan(x + 1);
    const c = at('gato', v.x1 - 0.5, y, z); c.phase = 'panic'; c.from = { x: x, z }; c.t = 0; // foge para o leste, rumo ao muro
    for (let t = 0; t < 3; t += 0.1) stepFauna(c, vol, 0.1, { night: false, player: null });
    expect(c.body.x).toBeLessThanOrEqual(v.x1 + 1);
  });

  it('tickAmbient põe gatos só dentro do muro (até o teto) e esquilos também na vila', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = inside(vol, g), v = g.village!, list: Fauna[] = [], counter = { n: 0 };
    let seed = 11; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 60; i++) tickAmbient(list, [{ x, y, z }], vol, false, rng, counter, 2, { acc: 99 });
    const cats = list.filter((f) => f.kind === 'gato');
    expect(cats.length).toBeGreaterThan(0); expect(cats.length).toBeLessThanOrEqual(AMBIENT.catTotal);
    for (const c of cats) { expect(c.body.x).toBeGreaterThanOrEqual(v.x0); expect(c.body.x).toBeLessThanOrEqual(v.x1 + 1); expect(c.body.z).toBeGreaterThanOrEqual(v.z0); expect(c.body.z).toBeLessThanOrEqual(v.z1 + 1); }
    expect(list.filter((f) => f.kind === 'esquilo').length).toBeLessThanOrEqual(AMBIENT.squirrelTotal);
  });
});
