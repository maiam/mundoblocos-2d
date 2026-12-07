import { describe, expect, it } from 'vitest';
import { BLOCK_REACH } from './aim';
import { RECIPES } from './recipes';
import { Item } from './items';
import { attackCooldownOf, damageOf, FIST_COOLDOWN_S } from './combat';
import { CLIMB_SLIDE, CLIMB_UP, SWIM_FACTOR, SWIM_SPRINT_FACTOR } from './physics';
import { CROP_TICK_MEAN_S, growChance, growthPoints } from './crops';

// Auditoria ADR 0116 (ADR 0166): valores da Minecraft Wiki conferidos.
describe('regras da Wiki (ADR 0166)', () => {
  it('alcance de 4,5 blocos na 1ª pessoa', () => expect(BLOCK_REACH).toBe(4.5));

  it('degrau de pedra: 6 Pedra Lisa → 4 (laje 3 → 6, como a Wiki)', () => {
    const d = RECIPES.find(r => r.id === 'degrau-pedra')!;
    expect(d.ingredients).toEqual([{ item: Item.PEDRA_LISA, count: 6 }]);
    expect(d.result.count).toBe(4);
    expect(RECIPES.find(r => r.id === 'laje-pedra')!.result.count).toBe(6);
  });

  it('cultivo (ADR 0168): random tick de 68,3 s e a tabela de chance da Wiki', () => {
    expect(CROP_TICK_MEAN_S).toBeCloseTo(68.27, 1);
    const umido = (): 'umido' => 'umido';
    expect(growChance(growthPoints((dx, dz) => (!dx && !dz ? 'umido' : null)))).toBeCloseTo(1 / 7, 4); // 14,29 %: úmida, sem vizinhas
    expect(growChance(growthPoints(umido))).toBeCloseTo(1 / 3, 4); // 33,33 %: úmida com as 8 vizinhas
    expect(growChance(growthPoints((dx, dz) => (!dx && !dz ? 'seco' : null)))).toBeCloseTo(1 / 13, 4); // 7,69 %: seca, sem vizinhas
  });

  it('água e escada (ADR 0169): 2,2 m/s nadando, 3,918 correndo, escada 2,35 sobe e 3 desce', () => {
    expect(4.317 * SWIM_FACTOR).toBeCloseTo(2.2, 2);
    expect(4.317 * SWIM_SPRINT_FACTOR).toBeCloseTo(3.885, 2); // 0,9 da caminhada (a Wiki: 3,918 ≈ 0,9075)
    expect(CLIMB_UP).toBe(2.35); expect(CLIMB_SLIDE).toBe(3);
  });

  it('combate (ADR 0170): pausa por ferramenta e dano da Wiki', () => {
    expect(attackCooldownOf(null)).toBe(FIST_COOLDOWN_S); expect(FIST_COOLDOWN_S).toBe(0.25);
    expect(attackCooldownOf(Item.ESPADA_PEDRA)).toBe(0.6); expect(attackCooldownOf(Item.MACHADO_MADEIRA)).toBe(1.25);
    expect(attackCooldownOf(Item.PICARETA_PEDRA)).toBe(0.8); expect(attackCooldownOf(Item.ENXADA_PEDRA)).toBe(0.5);
    expect([Item.ESPADA_MADEIRA, Item.ESPADA_PEDRA, Item.MACHADO_MADEIRA, Item.MACHADO_PEDRA, Item.PICARETA_MADEIRA, Item.PICARETA_PEDRA].map(damageOf)).toEqual([4, 5, 7, 9, 2, 3]);
  });
});
