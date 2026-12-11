import { describe, expect, it } from 'vitest';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';
import { TitanVolume } from '../volume';
import { AMBIENT, tickAmbient } from '../ambient';
import { newFauna } from '../fauna';
import type { TerrainGen } from '../terrain';

describe('ambiente (ADR 0252)', () => {
  it('voadores dentro do muro da vila somem e densidades subiram', () => {
    const gen = orvalisGeneratorFor(128064, COSTA_GENERATOR_VERSION)! as TerrainGen, vol = new TitanVolume(gen), v = gen.village!;
    const x = (v.x0 + v.x1) / 2, z = (v.z0 + v.z1) / 2, list = [newFauna({ id: 'a1', kind: 'passaro', x: Math.floor(x), y: 80, z: Math.floor(z) }, 1)];
    list[0].body.x = x; list[0].body.y = 80; list[0].body.z = z;
    tickAmbient(list, [{ x, y: 70, z }], vol, false, () => 0.99, { n: 5 }, 2, { acc: 0 });
    expect(list.some((f) => f.id === 'a1')).toBe(false);
    expect(AMBIENT.batCap).toBeGreaterThanOrEqual(6); expect(AMBIENT.spiderCap).toBeGreaterThanOrEqual(6); expect(AMBIENT.spiderTotal).toBeGreaterThanOrEqual(16);
  });
});
