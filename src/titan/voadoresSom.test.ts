import { describe, expect, it } from 'vitest';
import { birdVariant } from './flyers';
import { FLYER_SOUND, cueGain, flapEdge, flyerCue } from './sounds';

/** Sons e cor dos voadores (ADR 0207). */
describe('voadores: som e cor', () => {
  it('birdVariant é estável e dá as duas cores', () => {
    const v = Array.from({ length: 60 }, (_, i) => birdVariant('p' + i));
    expect(v).toEqual(Array.from({ length: 60 }, (_, i) => birdVariant('p' + i)));
    expect(new Set(v)).toEqual(new Set([0, 1]));
  });
  it('o passarinho não pia à noite nem fora do alcance; o morcego guincha à noite', () => {
    expect(flyerCue('passaro', 'wander', true, 3, 1000, () => 0)).toBeNull();
    expect(flyerCue('passaro', 'wander', false, 3, 1000, () => 0)).toBe('chirp');
    expect(flyerCue('passaro', 'wander', false, FLYER_SOUND.bird.range + 1, 1000, () => 0)).toBeNull();
    expect(flyerCue('morcego', 'wander', true, 3, 1000, () => 0)).toBe('squeak');
    expect(flyerCue('morcego', 'wander', true, 3, 0.01, () => 0.99)).toBeNull();
  });
  it('volume cai com a distância e a batida só soa de perto e em voo', () => {
    expect(cueGain(0, 20)).toBe(1); expect(cueGain(20, 20)).toBe(0); expect(cueGain(10, 20)).toBeCloseTo(0.25);
    expect(flapEdge('passaro', 'wander', 0, 1, 2)).toBe(true);
    expect(flapEdge('passaro', 'roost', 0, 1, 2)).toBe(false);
    expect(flapEdge('passaro', 'wander', 0, 1, 50)).toBe(false);
    expect(flapEdge('passaro', 'wander', 0, 0.001, 2)).toBe(false);
  });
});
