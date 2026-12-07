import { describe, expect, it } from 'vitest';
import { BLOCK_REACH } from './aim';
import { RECIPES } from './recipes';
import { Item } from './items';

// Auditoria ADR 0116 (ADR 0166): valores da Minecraft Wiki conferidos.
describe('regras da Wiki (ADR 0166)', () => {
  it('alcance de 4,5 blocos na 1ª pessoa', () => expect(BLOCK_REACH).toBe(4.5));

  it('degrau de pedra: 6 Pedra Lisa → 4 (laje 3 → 6, como a Wiki)', () => {
    const d = RECIPES.find(r => r.id === 'degrau-pedra')!;
    expect(d.ingredients).toEqual([{ item: Item.PEDRA_LISA, count: 6 }]);
    expect(d.result.count).toBe(4);
    expect(RECIPES.find(r => r.id === 'laje-pedra')!.result.count).toBe(6);
  });

});
