import { describe, expect, it } from 'vitest';
import { warm } from '../titan/mesher';
import { HAND_MIN_LIGHT } from './titanRenderer';

describe('luz da mão (ADR 0175)', () => {
  it('piso entre 0 e 1 e luz de bloco crescente (a mesma curva da malha)', () => {
    expect(HAND_MIN_LIGHT).toBeGreaterThan(0.3); expect(HAND_MIN_LIGHT).toBeLessThan(1);
    expect(warm(0)).toBe(0); expect(warm(15)).toBeCloseTo(0.7, 6); expect(warm(8)).toBeLessThan(warm(15)); expect(warm(8)).toBeGreaterThan(0);
  });
});
