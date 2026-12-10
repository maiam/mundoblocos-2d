import { describe, expect, it } from 'vitest';
import { KILL_XP, MOB_TIER_DIFF, mobLevelOf, mobTier } from './progress';

describe('nível do mob (ADR 0246)', () => {
  it('vem do level de KILL_XP; sem recompensa = null', () => {
    for (const k of Object.keys(KILL_XP)) expect(mobLevelOf(k)).toBe(KILL_XP[k].level);
    expect(mobLevelOf('grunho')).toBe(5);
    expect(mobLevelOf('inexistente')).toBeNull();
  });
  it('cor pela diferença para o herói', () => {
    expect(mobTier(5, 5)).toBe('even');
    expect(mobTier(5, 5 + 1)).toBe('even');
    expect(mobTier(5, 7)).toBe('even'); // −2
    expect(mobTier(5, 5 - MOB_TIER_DIFF.low)).toBe('low'); // 3 abaixo
    expect(mobTier(5, 3)).toBe('high');
    expect(mobTier(5, 2)).toBe('high');
    expect(mobTier(5, 1)).toBe('deadly');
  });
});
