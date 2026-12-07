import { describe, expect, it } from 'vitest';
import { BREAK_GRID, MAX_PARTICLES, MINE_COUNT, PARTICLE_LIFE_MAX, burstBreak, burstMine, particleScale, stepParticles } from './particles';
import { mulberry32 } from '../world/random';

const lit = { sky: 1, glow: 0 };
describe('partículas de quebra (ADR 0177)', () => {
  it('a rajada tem 4 × 4 × 4 pedaços dentro do bloco, com recortes dentro da textura', () => {
    const l = burstBreak(mulberry32(1), { x: 10, y: 5, z: -3 }, 7, lit);
    expect(l).toHaveLength(BREAK_GRID ** 3);
    for (const p of l) {
      expect(p.x).toBeGreaterThan(10); expect(p.x).toBeLessThan(11); expect(p.y).toBeGreaterThan(5); expect(p.z).toBeLessThan(-2);
      expect(p.su).toBeGreaterThanOrEqual(0); expect(p.su).toBeLessThan(4); expect(p.tile).toBe(7);
    }
  });
  it('é determinística pelo rng injetado', () => {
    expect(burstBreak(mulberry32(5), { x: 0, y: 0, z: 0 }, 1, lit)).toEqual(burstBreak(mulberry32(5), { x: 0, y: 0, z: 0 }, 1, lit));
  });
  it('o golpe nasce na face apontada e sai para fora dela', () => {
    const l = burstMine(mulberry32(2), { x: 0, y: 0, z: 0 }, [1, 0, 0], 3, lit);
    expect(l).toHaveLength(MINE_COUNT);
    for (const p of l) { expect(p.x).toBeGreaterThan(1); expect(p.vx).toBeGreaterThan(0); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(1); }
    const top = burstMine(mulberry32(2), { x: 0, y: 0, z: 0 }, [0, 1, 0], 3, lit);
    for (const p of top) expect(p.y).toBeGreaterThan(1);
  });
  it('cai com gravidade, pousa no chão sólido e some depois da vida', () => {
    const [p] = burstBreak(mulberry32(3), { x: 0, y: 5, z: 0 }, 1, lit);
    let list = [p];
    const floor = (_x: number, y: number) => y < 5;
    for (let i = 0; i < 20; i++) list = stepParticles(list, 0.02, floor);
    expect(list[0].y).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 100; i++) list = stepParticles(list, 0.02, floor);
    expect(list).toHaveLength(0);
    expect(PARTICLE_LIFE_MAX).toBeLessThanOrEqual(1);
  });
  it('limita o total e encolhe no fim da vida', () => {
    let l = burstBreak(mulberry32(1), { x: 0, y: 5, z: 0 }, 1, lit);
    for (let i = 0; i < 10; i++) l = l.concat(burstBreak(mulberry32(i), { x: 0, y: 5, z: 0 }, 1, lit));
    expect(stepParticles(l, 0.001, () => false).length).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(particleScale({ ...l[0], age: 0, life: 1 })).toBe(1);
    expect(particleScale({ ...l[0], age: 0.95, life: 1 })).toBeLessThan(0.2);
  });
});
