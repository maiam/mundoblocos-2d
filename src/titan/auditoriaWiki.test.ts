import { describe, expect, it } from 'vitest';
import { BLOCK_REACH } from './aim';
import { RECIPES } from './recipes';
import { Item } from './items';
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
});
