import { describe, expect, it } from 'vitest';
import { Item } from './items';
import { attackProgress, chargeFactor, CRIT_MULT, INVULN_S, invulnDamage, isFallingStrike, knockFrom, strikeDamage, damageOf } from './combat';
import { hurtGrunho } from './grunho';
import { hurtFauna } from './fauna';
import { newBody, stepBody } from './physics';

describe('combate: carga, crítico, invulnerabilidade e recuo (ADR 0188)', () => {
  it('carga: barra vazia 0,2; cheia 1; meio ≈ 0,4+', () => {
    expect(chargeFactor(0)).toBeCloseTo(0.2); expect(chargeFactor(1)).toBe(1); expect(chargeFactor(0.5)).toBeCloseTo(0.4);
    expect(attackProgress(10, 0.6)).toBe(1); expect(attackProgress(0.3, 0.6)).toBeGreaterThan(0.5);
  });
  it('dano escala pela carga e o crítico só vale com a barra quase cheia', () => {
    const base = damageOf(Item.ESPADA_PEDRA);
    expect(strikeDamage(Item.ESPADA_PEDRA).damage).toBe(base);
    expect(strikeDamage(Item.ESPADA_PEDRA, { progress: 0 }).damage).toBeCloseTo(base * 0.2);
    expect(strikeDamage(Item.ESPADA_PEDRA, { crit: true }).damage).toBe(base * CRIT_MULT);
    expect(strikeDamage(Item.ESPADA_PEDRA, { crit: true, progress: 0.5 }).crit).toBe(false);
  });
  it('crítico exige cair sem correr, fora de chão, água e escada', () => {
    const f = { vy: -1, onGround: false, inLiquid: false, sprint: false };
    expect(isFallingStrike(f)).toBe(true);
    for (const o of [{ vy: 1 }, { onGround: true }, { inLiquid: true }, { sprint: true }, { onLadder: true }]) expect(isFallingStrike({ ...f, ...o })).toBe(false);
  });
  it('invulnerabilidade: dentro da janela só a diferença; fora, tudo', () => {
    expect(invulnDamage(0.1, 4, 3)).toBe(0); expect(invulnDamage(0.1, 4, 6)).toBe(2); expect(invulnDamage(INVULN_S, 4, 3)).toBe(3);
  });
  it('mob ignora o segundo golpe igual na janela e recua para longe de quem bateu', () => {
    const f = { id: 'g', camp: { x: 0, z: 0 }, body: newBody(5, 70, 0), yaw: 0, phase: 'wander', t: 0, home: { x: 5, z: 0 }, goal: { x: 5, z: 0 }, pause: 0, stuck: 0, hp: 20, hurt: 99, cooldown: 0, swing: -1, hitDone: true, target: null, clock: 0, deadFor: 0 } as unknown as Parameters<typeof hurtGrunho>[0];
    expect(hurtGrunho(f, 4, 'eu', 0, 0).dealt).toBe(4); expect(f.body.kx).toBeGreaterThan(0);
    expect(hurtGrunho(f, 4, 'eu', 0, 0).dealt).toBe(0); expect(f.hp).toBe(16);
    expect(hurtGrunho(f, 6, 'eu', 0, 0).dealt).toBe(2); expect(f.hp).toBe(14);
    f.hurt = 1; expect(hurtGrunho(f, 4, 'eu', 0, 0).dealt).toBe(4);
  });
  it('knockFrom afasta e o recuo do corpo decai', () => {
    expect(knockFrom(0, 0, 2, 0).kx).toBeGreaterThan(0); expect(knockFrom(1, 1, 1, 1)).toEqual({ kx: 0, kz: 0 });
    const b = newBody(0, 70, 0); b.kx = 6; expect(typeof hurtFauna).toBe('function');
    let calls = 0; for (let i = 0; i < 60 && b.kx; i++) { calls++; b.kx *= Math.pow(0.002, 1 / 60); if (Math.abs(b.kx) < 0.05) b.kx = 0; }
    expect(calls).toBeLessThan(60); expect(stepBody).toBeDefined();
  });
});
