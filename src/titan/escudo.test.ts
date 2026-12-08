import { describe, expect, it } from 'vitest';
import { hurt, newVitals, revive, SHIELD_DELAY_S, SHIELD_MAX, SHIELD_REGEN_PER_S, updatePlayerVitals } from './vitals';

/** Escudo regenerável (ADR 0191). */
describe('escudo regenerável', () => {
  it('nasce cheio e absorve o dano antes da vida', () => {
    const v = newVitals(); expect(v.shield).toBe(SHIELD_MAX);
    expect(hurt(v, 4)).toBe(4); expect(v.shield).toBe(SHIELD_MAX - 4); expect(v.health).toBe(v.maxHealth);
  });
  it('o que passa do escudo vai à vida', () => {
    const v = newVitals(); v.shield = 3;
    expect(hurt(v, 5)).toBe(3); expect(v.shield).toBe(0); expect(v.health).toBe(v.maxHealth - 2);
    expect(hurt(v, 2)).toBe(0); expect(v.health).toBe(v.maxHealth - 4);
  });
  it('só regenera depois de SHIELD_DELAY_S sem dano e a SHIELD_REGEN_PER_S', () => {
    const v = newVitals(); hurt(v, 10); expect(v.shield).toBe(0);
    updatePlayerVitals(v, SHIELD_DELAY_S - 0.5, false); expect(v.shield).toBe(0);
    updatePlayerVitals(v, 0.5, false); updatePlayerVitals(v, 1, false); expect(v.shield).toBeCloseTo(SHIELD_REGEN_PER_S * 1.5, 5);
    for (let i = 0; i < 100; i++) updatePlayerVitals(v, 0.1, false); expect(v.shield).toBe(SHIELD_MAX);
  });
  it('novo dano, mesmo todo absorvido, zera a espera', () => {
    const v = newVitals(); hurt(v, 2); updatePlayerVitals(v, SHIELD_DELAY_S - 0.1, false); hurt(v, 1); expect(v.shieldTimer).toBe(0);
    updatePlayerVitals(v, SHIELD_DELAY_S - 0.1, false); expect(v.shield).toBe(SHIELD_MAX - 3);
  });
  it('renascer volta com o escudo cheio', () => { const v = newVitals(); hurt(v, 30); revive(v); expect(v.shield).toBe(SHIELD_MAX); expect(v.health).toBe(v.maxHealth); });
});
