import { describe, it, expect } from 'vitest';
import { CRACKLE_RANGE, FIRE_FX, SMOKE_TINT, crackleGain, crackleGap, fireParticles, spawnCount, CRACKLE_GAP } from './fireFx';
import { SPARK_TINT } from './particles';

const seeded = (seed: number): (() => number) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const lit = { sky: 1, glow: 14 };

describe('efeitos do fogo (ADR 0199)', () => {
  it('a taxa média de nascimento independe da taxa de quadros', () => {
    for (const fps of [30, 60, 144]) {
      const rng = seeded(5), dt = 1 / fps; let n = 0;
      for (let i = 0; i < fps * 200; i++) n += spawnCount(7, dt, rng);
      expect(n / 200).toBeGreaterThan(6.6); expect(n / 200).toBeLessThan(7.4);
    }
  });
  it('fogueira: fagulhas quentes que sobem e fumaça cinza que sobe mais devagar e dura mais; tocha solta menos', () => {
    const rng = seeded(9), cell = { x: 10, y: 70, z: -4 };
    const all = (kind: 'campfire' | 'torch') => { const l = []; for (let i = 0; i < 600; i++) l.push(...fireParticles(rng, kind, cell, 1 / 60, 3, lit)); return l; };
    const camp = all('campfire'), torch = all('torch');
    const sparks = camp.filter((p) => p.tint === SPARK_TINT), smoke = camp.filter((p) => p.tint === SMOKE_TINT);
    expect(sparks.length).toBeGreaterThan(smoke.length); expect(smoke.length).toBeGreaterThan(0);
    expect(torch.length).toBeLessThan(camp.length / 2);
    for (const p of camp) { expect(p.vy).toBeGreaterThan(0); expect(p.x).toBeGreaterThan(10); expect(p.x).toBeLessThan(11); expect(p.z).toBeGreaterThan(-4); expect(p.z).toBeLessThan(-3); expect(p.grav).toBeLessThan(0); expect(p.bounce).toBe(0); }
    const lifeS = Math.max(...sparks.map((p) => p.life)), lifeM = Math.min(...smoke.map((p) => p.life));
    expect(lifeM).toBeGreaterThan(lifeS);
    expect(Math.min(...smoke.map((p) => p.vy))).toBeLessThan(Math.min(...sparks.map((p) => p.vy)) + 0.2);
    expect(FIRE_FX.campfire.smokeSize).toBeGreaterThan(FIRE_FX.torch.smokeSize);
  });
  it('é determinístico com o mesmo rng', () => {
    const a = fireParticles(seeded(3), 'campfire', { x: 0, y: 0, z: 0 }, 0.5, 1, lit), b = fireParticles(seeded(3), 'campfire', { x: 0, y: 0, z: 0 }, 0.5, 1, lit);
    expect(a).toEqual(b); expect(a.length).toBeGreaterThan(0);
  });
  it('crepitar: volume cai com a distância e some fora do alcance; o intervalo é sorteado no teto da faixa', () => {
    expect(crackleGain(0)).toBe(1); expect(crackleGain(CRACKLE_RANGE)).toBe(0); expect(crackleGain(40)).toBe(0);
    expect(crackleGain(4)).toBeGreaterThan(crackleGain(12));
    expect(crackleGap(() => 0)).toBe(CRACKLE_GAP[0]); expect(crackleGap(() => 0.9999)).toBeLessThan(CRACKLE_GAP[1]);
  });
});
