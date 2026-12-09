import { describe, expect, it } from 'vitest';
import { boltPath, flashLevel, flashStrength, LIGHTNING, newLightning, nextGap, stepLightning, thunderDelay, thunderGain } from './lightning';
import { clearWeather, isStormy, stepWeather, THUNDER_OFF_S, THUNDER_ON_S, weatherFromData, weatherToData } from './weather';

describe('trovão e tempestade (ADR 0222, tempos da Wiki)', () => {
  it('trovão liga por 3 600–15 600 ticks e desliga por 12 000–180 000; tempestade = chuva e trovão', () => {
    expect(THUNDER_ON_S).toEqual([180, 780]); expect(THUNDER_OFF_S).toEqual([600, 9000]);
    expect(isStormy({ raining: true, timer: 1, thunder: true, thunderTimer: 1 })).toBe(true);
    expect(isStormy({ raining: true, timer: 1, thunder: false, thunderTimer: 1 })).toBe(false);
    expect(isStormy({ raining: false, timer: 1, thunder: true, thunderTimer: 1 })).toBe(false);
  });
  it('o cronômetro do trovão é independente do da chuva', () => {
    const w = { raining: false, timer: 1e6, thunder: false, thunderTimer: 5 };
    expect(stepWeather(w, 4, () => 0)).toBe(false);
    expect(stepWeather(w, 2, () => 0.5)).toBe(true); expect(w.thunder).toBe(true); expect(w.thunderTimer).toBe(480); expect(w.raining).toBe(false);
  });
  it('dormir pula a tempestade e o save guarda o trovão (dado antigo = trovão desligado)', () => {
    const w = { raining: true, timer: 400, thunder: true, thunderTimer: 100 };
    expect(clearWeather(w)).toBe(true); expect(w).toMatchObject({ raining: false, thunder: false, timer: 400, thunderTimer: 100 });
    const s = { raining: true, timer: 123.46, thunder: true, thunderTimer: 55.55 };
    expect(weatherFromData(weatherToData(s), () => 0)).toMatchObject({ raining: true, thunder: true, thunderTimer: 55.6 });
    const old = weatherFromData({ raining: true, timer: 50 }, () => 0); expect(old.thunder).toBe(false); expect(old.thunderTimer).toBe(600);
  });
});

describe('raios (ADR 0222)', () => {
  const top = (): number => 70;
  it('só caem com tempestade e jogador; o intervalo tem piso e média; o cronômetro para sem tempestade', () => {
    const st = newLightning(() => 0); expect(st.timer).toBe(LIGHTNING.minGapS);
    expect(stepLightning(st, 100, false, () => 0.5, [{ x: 0, z: 0 }], top)).toBeNull(); expect(st.timer).toBe(LIGHTNING.minGapS);
    expect(stepLightning(st, 100, true, () => 0.5, [], top)).toBeNull();
    expect(stepLightning(st, 5, true, () => 0.5, [{ x: 0, z: 0 }], top)).toBeNull();
    const s = stepLightning(st, 2, true, () => 0.5, [{ x: 0, z: 0 }], top)!; expect(s).not.toBeNull(); expect(s.y).toBe(70);
    const d = Math.hypot(s.x, s.z); expect(d).toBeGreaterThanOrEqual(LIGHTNING.minDist - 1.5); expect(d).toBeLessThanOrEqual(LIGHTNING.maxDist + 1.5);
    expect(st.timer).toBeGreaterThanOrEqual(LIGHTNING.minGapS);
    let sum = 0, n = 2000; for (let i = 0; i < n; i++) sum += nextGap(() => (i + 0.5) / n); expect(sum / n).toBeGreaterThan(LIGHTNING.meanGapS * 0.85); expect(sum / n).toBeLessThan(LIGHTNING.meanGapS * 1.15);
  });
  it('o trovão atrasa e enfraquece com a distância; o clarão é mais forte perto e nunca some de vez', () => {
    expect(thunderDelay(0)).toBe(0); expect(thunderDelay(100)).toBe(0.5); expect(thunderDelay(1e6)).toBe(LIGHTNING.soundMaxDelayS);
    expect(thunderGain(0)).toBe(1); expect(thunderGain(80)).toBe(0.5); expect(thunderGain(200)).toBeLessThan(thunderGain(80));
    expect(flashStrength(0)).toBe(1); expect(flashStrength(1000)).toBe(LIGHTNING.flashFloor);
  });
  it('o clarão tem dois estouros e acaba em flashS', () => {
    expect(flashLevel(-1)).toBe(0); expect(flashLevel(0.03)).toBe(1); expect(flashLevel(0.09)).toBeLessThan(0.5); expect(flashLevel(0.14)).toBeGreaterThan(0.8);
    expect(flashLevel(LIGHTNING.flashS - 0.001)).toBeLessThan(0.05); expect(flashLevel(LIGHTNING.flashS)).toBe(0);
  });
  it('o caminho do raio é o mesmo em todo aparelho e termina no impacto', () => {
    const s = { x: 10, y: 66, z: -4 }, a = boltPath(s, 192.33), b = boltPath(s, 192.33);
    expect(a).toEqual(b); expect(a.length).toBe(13); expect(a[0][1]).toBeCloseTo(192.33, 9); expect(a[12]).toEqual([10.5, 66, -3.5]);
    expect(boltPath({ x: 11, y: 66, z: -4 }, 192.33)).not.toEqual(a);
  });
});
