import { describe, expect, it } from 'vitest';
import { Item, TOOLS } from './items';
import { BREAK_COUNT, MINE_COUNT, burstBreak, burstMine, stepParticles } from './particles';
import { TOOL_FX, TOOL_SOUND, TRAIL_SEGMENTS, burstFxOf, crescent, fxOf, sparksOn, trailAlpha, trailReach } from './toolFx';
import { STYLES, handPose } from '../render/heldPose';
import { mulberry32 } from '../world/random';

const lit = { sky: 1, glow: 0 };
describe('assinatura das ferramentas (ADR 0196)', () => {
  it('toda ferramenta tem rastro, som e partículas; item sem ferramenta não tem assinatura', () => {
    for (const t of Object.values(TOOLS)) { expect(TOOL_FX[t.kind]).toBeDefined(); expect(TOOL_SOUND[t.kind]).toBeDefined(); }
    expect(fxOf(Item.PICARETA_PEDRA)).toBe('pick'); expect(fxOf(Item.MACHADO_MADEIRA)).toBe('axe'); expect(fxOf(Item.PA_PEDRA)).toBe('shovel');
    expect(fxOf(Item.ENXADA_MADEIRA)).toBe('hoe'); expect(fxOf(Item.ESPADA_PEDRA)).toBe('sword'); expect(fxOf(Item.CLAVA_MADEIRA)).toBe('club'); expect(fxOf(Item.ARCO)).toBe('bow');
    expect(fxOf(Item.TABUA_CARVALHO)).toBeNull(); expect(fxOf(null)).toBeNull();
  });
  it('o rastro nasce, tem pico e some; o arco é riscado até o fim e fica', () => {
    expect(trailAlpha(0)).toBe(0); expect(trailAlpha(0.4)).toBeCloseTo(1); expect(trailAlpha(0.8)).toBe(0); expect(trailAlpha(1)).toBe(0);
    expect(trailReach(0)).toBe(0); expect(trailReach(0.6)).toBeCloseTo(1); expect(trailReach(1)).toBe(1);
    for (let p = 0.01; p < 1; p += 0.01) expect(trailReach(p + 0.01)).toBeGreaterThanOrEqual(trailReach(p));
  });
  it('o crescente afina nas pontas e engrossa no meio', () => {
    const c = crescent(TOOL_FX.sword.trail);
    expect(c.positions).toHaveLength((TRAIL_SEGMENTS + 1) * 6); expect(c.indices).toHaveLength(TRAIL_SEGMENTS * 6);
    const width = (i: number) => Math.hypot(c.positions[i * 6 + 3] - c.positions[i * 6], c.positions[i * 6 + 4] - c.positions[i * 6 + 1]);
    expect(width(0)).toBeCloseTo(0); expect(width(TRAIL_SEGMENTS)).toBeCloseTo(0); expect(width(TRAIL_SEGMENTS / 2)).toBeCloseTo(TOOL_FX.sword.trail.w, 3);
    expect(Math.max(...c.indices)).toBe(TRAIL_SEGMENTS * 2 + 1);
  });
  it('faísca só na rocha e no gelo, e só a picareta tem faíscas', () => {
    expect(sparksOn('rock')).toBe(true); expect(sparksOn('ice')).toBe(true); expect(sparksOn('sand')).toBe(false); expect(sparksOn(null)).toBe(false);
    const cell = { x: 0, y: 0, z: 0 };
    const pick = burstMine(mulberry32(1), cell, [0, 1, 0], 3, lit, burstFxOf('pick', 'rock'));
    expect(pick.filter((p) => p.tint)).toHaveLength(TOOL_FX.pick.particles.sparksMine);
    expect(burstMine(mulberry32(1), cell, [0, 1, 0], 3, lit, burstFxOf('pick', 'sand')).filter((p) => p.tint)).toHaveLength(0);
    expect(burstMine(mulberry32(1), cell, [0, 1, 0], 3, lit, burstFxOf('axe', 'rock')).filter((p) => p.tint)).toHaveLength(0);
    expect(burstBreak(mulberry32(1), cell, 3, lit, burstFxOf('pick', 'rock')).filter((p) => p.tint)).toHaveLength(TOOL_FX.pick.particles.sparksBreak);
  });
  it('sem ferramenta o resultado é idêntico ao de antes; os sabores mudam contagem, tamanho e quique', () => {
    const cell = { x: 0, y: 0, z: 0 };
    expect(burstFxOf(null, 'rock')).toBeUndefined();
    expect(burstMine(mulberry32(7), cell, [1, 0, 0], 3, lit)).toHaveLength(MINE_COUNT);
    expect(burstBreak(mulberry32(7), cell, 3, lit, burstFxOf('axe', 'rock'))).toHaveLength(Math.round(BREAK_COUNT * TOOL_FX.axe.particles.count));
    expect(burstBreak(mulberry32(7), cell, 3, lit, burstFxOf('hoe', 'sand')).length).toBeGreaterThan(BREAK_COUNT);
    const clod = burstBreak(mulberry32(7), cell, 3, lit, burstFxOf('shovel', 'sand'));
    expect(clod.every((p) => p.bounce === 0 && p.size === TOOL_FX.shovel.particles.size)).toBe(true);
    // torrão sem quique: pousa sem subir de novo
    let list = [{ ...clod[0], y: 5, vy: -3, vx: 0, vz: 0 }]; const floor = (_x: number, y: number) => y < 5;
    for (let i = 0; i < 6; i++) list = stepParticles(list, 0.02, floor);
    expect(list[0].vy).toBeLessThanOrEqual(0.0001);
  });
  it('a faísca vive pouco e cai devagar', () => {
    const s = burstMine(mulberry32(3), { x: 0, y: 0, z: 0 }, [0, 1, 0], 3, lit, burstFxOf('pick', 'rock')).filter((p) => p.tint);
    for (const p of s) { expect(p.life).toBeLessThanOrEqual(0.4); expect(p.grav).toBeLessThan(1); expect(p.size).toBeLessThan(1); }
  });
  it('receitas de som: espada, adaga e clava têm impacto próprio; o arco não tem sopro; a picareta soa diferente na areia', () => {
    for (const k of ['sword', 'dagger', 'club'] as const) expect(TOOL_SOUND[k].strike.length).toBeGreaterThan(0);
    expect(TOOL_SOUND.bow.swish).toHaveLength(0);
    expect(TOOL_SOUND.pick.hit.rock).not.toEqual(TOOL_SOUND.pick.hit.sand);
    for (const s of Object.values(TOOL_SOUND)) for (const l of [...s.swish, ...s.strike, ...Object.values(s.hit).flat()]) { expect(l.vol).toBeGreaterThan(0); expect(l.vol).toBeLessThanOrEqual(0.5); expect(l.dur).toBeGreaterThan(0); }
  });
  it('gesto: cada ferramenta tem estilo próprio; com preparação a mão recua antes de golpear e termina no repouso', () => {
    for (const k of ['pickaxe', 'axe', 'shovel', 'hoe', 'sword', 'club'] as const) {
      const st = STYLES[k]; expect(st).toBeDefined();
      const r = handPose(0, undefined, 0, k); expect(r.x).toBeCloseTo(st.rest.x); expect(r.y).toBeCloseTo(st.rest.y);
      const e = handPose(1, undefined, 0, k); expect(e.rx).toBeCloseTo(st.rest.rx); expect(e.z).toBeCloseTo(st.rest.z);
    }
    const a = STYLES.club.ant!; const wind = handPose(a, undefined, 0, 'club'), rest = handPose(0, undefined, 0, 'club');
    expect(wind.rx).toBeCloseTo(STYLES.club.rest.rx + STYLES.club.wRx! * Math.PI / 180); expect(wind.y).toBeGreaterThan(rest.y);
    expect(handPose(a * 2, undefined, 0, 'club').y).toBeCloseTo(handPose(a * 2 - 1e-9, undefined, 0, 'club').y, 3);
    expect(handPose(0.6, undefined, 0, 'shovel').rx).toBeGreaterThan(STYLES.shovel.rest.rx); // a pá sobe (gira ao contrário das demais)
    expect(handPose(0.6, undefined, 0, 'hoe').z).toBeGreaterThan(STYLES.hoe.rest.z); // a enxada puxa para o corpo
  });
});
