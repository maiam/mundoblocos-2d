import { describe, expect, it } from 'vitest';
import { eatFromSlot, placeFromSlot } from './actions';
import { newFauna } from './fauna';
import { canMilk, milkFaunaFromSlot } from './faunaFeed';
import { Item, isBucket, isItem, isMilkBucket, maxStack } from './items';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { maxDurability } from './wear';

/** Leite da vaca com o Balde de Madeira (ADR 0208). */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, undefined, 2);
const hold = (s: Awaited<ReturnType<typeof open>>, item: number): void => { s.inventory.add(item, 1); const k = [...Array(36).keys()].find((i) => s.inventory.get(i)?.item === item)!; s.inventory.move(k, 0); s.selected = 0; };

describe('leite', () => {
  it('item 192: balde de leite, pilha de 1, 32 usos, não é líquido do mundo', () => {
    expect(Item.BALDE_MADEIRA_LEITE).toBe(192); expect(isItem(192)).toBe(true); expect(isItem(231)).toBe(false);
    expect(isMilkBucket(192)).toBe(true); expect(isBucket(192)).toBe(false); expect(maxStack(192)).toBe(1); expect(maxDurability(192)).toBe(32);
  });
  it('balde vazio em vaca adulta dá leite e gasta 1 uso; bezerro e outras espécies não; sem limite de vezes', async () => {
    const s = await open(); hold(s, Item.BALDE_MADEIRA);
    const vaca = newFauna({ id: 'v', kind: 'vaca', x: 0, y: 70, z: 0 }, 1), bezerro = newFauna({ id: 'b', kind: 'vaca', x: 1, y: 70, z: 0 }, 2), porca = newFauna({ id: 'p', kind: 'porco', x: 2, y: 70, z: 0 }, 3);
    bezerro.baby = true; s.fauna.push(vaca, bezerro, porca);
    expect(canMilk(vaca, Item.BALDE_MADEIRA)).toBe(true); expect(canMilk(bezerro, Item.BALDE_MADEIRA)).toBe(false);
    expect(milkFaunaFromSlot(s, 1)).toMatchObject({ ok: false, msg: 'O bezerro não dá leite' });
    expect(milkFaunaFromSlot(s, 2).ok).toBe(false);
    expect(s.inventory.get(0)?.item).toBe(Item.BALDE_MADEIRA);
    expect(milkFaunaFromSlot(s, 0).ok).toBe(true);
    expect(s.inventory.get(0)).toMatchObject({ item: Item.BALDE_MADEIRA_LEITE, wear: 1 });
    expect(milkFaunaFromSlot(s, 0).ok).toBe(false); // cheio: não ordenha de novo
    expect(eatFromSlot(s, 0).ok).toBe(true); // beber devolve o vazio, mantendo o desgaste
    expect(s.inventory.get(0)).toMatchObject({ item: Item.BALDE_MADEIRA, wear: 1 });
    for (let i = 0; i < 40 && s.inventory.get(0)?.item !== undefined; i++) { milkFaunaFromSlot(s, 0); if (s.inventory.get(0)?.item === Item.BALDE_MADEIRA_LEITE) eatFromSlot(s, 0); }
    expect(s.inventory.get(0)).toBeFalsy(); // quebrou no 32º uso
  });
  it('o leite na mão não despeja nem se coloca no mundo', async () => {
    const s = await open(); hold(s, Item.BALDE_MADEIRA_LEITE);
    expect(placeFromSlot(s, { x: 0, y: 70, z: 0, nx: 0, ny: 1, nz: 0 } as never, 0).ok).toBe(true); // o toque bebe, nunca despeja líquido
    expect(s.inventory.get(0)?.item).toBe(Item.BALDE_MADEIRA);
  });
});
