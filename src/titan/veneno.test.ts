import { describe, expect, it } from 'vitest';
import { eatFromSlot } from './actions';
import { foodOf, Item, poisonOf } from './items';
import { RECIPES } from './recipes';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { applyPoison, newVitals, POISON, STARVATION_FLOOR, updatePlayerVitals } from './vitals';

/** Fio e Olho de Aranha (ADR 0254). */
describe('veneno', () => {
  it('5 s = 4 pontos (Wiki), soma sem encurtar, nunca mata nem passa do piso', () => {
    const v = newVitals(); v.health = 10; v.hunger = 10; applyPoison(v, 5); // fome < 18: sem regeneração
    for (let t = 0; t < 6; t += 0.05) updatePlayerVitals(v, 0.05, false, true);
    expect(v.health).toBeCloseTo(6, 5); expect(v.poison).toBe(0);
    applyPoison(v, 5); applyPoison(v, 2); expect(v.poison).toBe(5);
    const w = newVitals(); w.health = 2; w.hunger = 10; applyPoison(w, 30);
    for (let t = 0; t < 31; t += 0.05) updatePlayerVitals(w, 0.05, false, true);
    expect(w.health).toBe(STARVATION_FLOOR); expect(POISON.intervalS).toBe(1.25);
  });
  it('ignora o escudo', () => { const v = newVitals(); v.health = 10; v.hunger = 10; applyPoison(v, 5); for (let t = 0; t < 5; t += 0.05) updatePlayerVitals(v, 0.05, false, true); expect(v.shield).toBe(10); expect(v.health).toBeLessThan(10); });
});
describe('Olho de Aranha e Fio', () => {
  it('Olho: fome 2, saturação 3,2, veneno 5 s; fome cheia não come', async () => {
    const s = await openSession(new MemoryTitanStorage(), 42, () => 1, undefined, 2);
    expect(foodOf(Item.OLHO_ARANHA)).toEqual({ hunger: 2, saturation: 3.2 }); expect(poisonOf(Item.OLHO_ARANHA)).toBe(5); expect(poisonOf(Item.MACA)).toBe(0);
    s.inventory.add(Item.OLHO_ARANHA, 2); let slot = -1; for (let i = 0; i < 40; i++) if (s.inventory.get(i)?.item === Item.OLHO_ARANHA) { slot = i; break; }
    s.vitals.hunger = s.vitals.maxHunger; expect(eatFromSlot(s, slot).ok).toBe(false); expect(s.vitals.poison).toBe(0);
    s.vitals.hunger = 10; const r = eatFromSlot(s, slot);
    expect(r.ok).toBe(true); expect(s.vitals.hunger).toBe(12); expect(s.vitals.poison).toBe(5); expect(s.inventory.get(slot)?.count).toBe(1);
  });
  it('receita linha-fio: 1 Fio → 1 Linha, só do Orvalis, na mão', () => {
    const r = RECIPES.find((x) => x.id === 'linha-fio')!;
    expect(r.world).toBe('orvalis'); expect(r.station).toBe('personal'); expect(r.result).toEqual({ item: Item.LINHA, count: 1 }); expect(r.ingredients).toEqual([{ item: Item.FIO, count: 1 }]);
  });
});
