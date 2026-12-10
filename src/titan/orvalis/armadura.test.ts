import { describe, expect, it } from 'vitest';
import { applyArmor, ARMOR, ARMOR_DURABILITY, ARMOR_END, ARMOR_START, armorSlotFor, armorTotals, isArmor, isArmorSlot, reducedDamage } from '../armor';
import { BENCH_OUT, Inventory } from '../inventory';
import { isItem, Item, maxStack } from '../items';
import { recipeById } from '../recipes';
import { MAX_DURABILITY } from '../wear';
import { parseTitanAction } from '../../net/titan/protocol';

/** Armadura do Orvalis (ADR 0231): pontos, redução e desgaste pela Minecraft Wiki; espaços 51–54 do inventário. */
describe('armadura: tabelas', () => {
  it('16 peças, ids 231–246, pilha de 1, espaços logo depois da saída da mesa', () => {
    expect(Item.CAPACETE_COBRE).toBe(231); expect(Item.BOTAS_DIAMANTE).toBe(246);
    for (let i = 231; i <= 246; i++) { expect(isItem(i)).toBe(true); expect(isArmor(i)).toBe(true); expect(maxStack(i)).toBe(1); }
    expect(isItem(247)).toBe(false); expect(ARMOR_START).toBe(BENCH_OUT + 1); expect(ARMOR_END - ARMOR_START).toBe(4);
  });
  it('pontos por conjunto (Wiki) e robustez só no diamante', () => {
    const sum = (first: number) => [0, 1, 2, 3].reduce((a, p) => a + ARMOR[first + p]!.points, 0);
    expect(sum(Item.CAPACETE_COBRE)).toBe(10); expect(sum(Item.CAPACETE_FERRO)).toBe(15); expect(sum(Item.CAPACETE_OURO)).toBe(11); expect(sum(Item.CAPACETE_DIAMANTE)).toBe(20);
    expect(ARMOR[Item.PEITORAL_DIAMANTE]!.toughness).toBe(2); expect(ARMOR[Item.PEITORAL_FERRO]!.toughness).toBe(0);
  });
  it('durabilidade da Wiki, também em MAX_DURABILITY', () => {
    expect(ARMOR_DURABILITY[Item.CAPACETE_FERRO]).toBe(165); expect(ARMOR_DURABILITY[Item.PEITORAL_DIAMANTE]).toBe(528); expect(ARMOR_DURABILITY[Item.BOTAS_OURO]).toBe(91); expect(ARMOR_DURABILITY[Item.CALCAS_COBRE]).toBe(165);
    expect(MAX_DURABILITY[Item.PEITORAL_FERRO]).toBe(240);
  });
  it('receitas de bancada: 5, 8, 7 e 4 lingotes (diamantes no diamante)', () => {
    expect(recipeById('capacete-ferro')!.ingredients).toEqual([{ item: Item.LINGOTE_FERRO, count: 5 }]);
    expect(recipeById('peitoral-ouro')!.ingredients).toEqual([{ item: Item.LINGOTE_OURO, count: 8 }]);
    expect(recipeById('calcas-cobre')!.ingredients).toEqual([{ item: Item.LINGOTE_COBRE, count: 7 }]);
    expect(recipeById('botas-diamante')!.ingredients).toEqual([{ item: Item.DIAMANTE, count: 4 }]);
    expect(recipeById('botas-diamante')!.result.item).toBe(Item.BOTAS_DIAMANTE);
  });
});

describe('armadura: redução e desgaste', () => {
  it('fórmula da Wiki: a redução cai nos golpes grandes; sem armadura nada muda', () => {
    expect(reducedDamage(10, 0, 0)).toBe(10);
    expect(reducedDamage(10, 5, 0)).toBeCloseTo(9.6, 5); // golpe grande: max(1, 5 − 5) = 1 → 4 %
    expect(reducedDamage(2, 5, 0)).toBeCloseTo(2 * (1 - 4 / 25), 5); // golpe pequeno: 5 − 1 = 4 → 16 %
    expect(reducedDamage(4, 20, 8)).toBeCloseTo(4 * (1 - 19 / 25), 5); // diamante completo: PA − 4·d/(t+8) = 20 − 1 = 19
    expect(reducedDamage(1, 30, 0)).toBeCloseTo(0.2, 6); // teto de 80 %
    expect(reducedDamage(0, 10, 0)).toBe(0);
  });
  it('applyArmor desgasta ⌊dano/4⌋ (mín. 1) em cada peça, quebra e avisa; só pelo espaço certo', () => {
    const inv = new Inventory();
    inv.add(Item.CAPACETE_OURO, 1); inv.add(Item.PEITORAL_OURO, 1);
    expect(inv.equip(0)).toBe(true); expect(inv.equip(1)).toBe(true);
    expect(inv.get(ARMOR_START)?.item).toBe(Item.CAPACETE_OURO); expect(inv.get(ARMOR_START + 1)?.item).toBe(Item.PEITORAL_OURO);
    expect(armorTotals(inv).points).toBe(7);
    const r = applyArmor(inv, 8);
    expect(r.damage).toBeLessThan(8); expect(inv.get(ARMOR_START)?.wear).toBe(2);
    inv.damage(ARMOR_START, 74); // sobra 1 de 77
    const q = applyArmor(inv, 3);
    expect(q.broken).toContain(Item.CAPACETE_OURO); expect(inv.get(ARMOR_START)).toBeNull();
    expect(applyArmor(new Inventory(), 5)).toEqual({ damage: 5, broken: [] });
  });
});

describe('armadura: espaços do inventário', () => {
  it('só a peça certa entra no espaço; trocar devolve a anterior; tirar vai ao primeiro livre', () => {
    const inv = new Inventory();
    inv.add(Item.BOTAS_FERRO, 1); inv.add(Item.BOTAS_COBRE, 1); inv.add(Item.CAPACETE_FERRO, 1); inv.add(Item.SAND, 5);
    expect(armorSlotFor(Item.BOTAS_FERRO)).toBe(ARMOR_START + 3);
    expect(inv.move(2, ARMOR_START + 3)).toBe(false); // capacete no espaço das botas
    expect(inv.move(3, ARMOR_START)).toBe(false); // areia no espaço de armadura
    expect(inv.equip(0)).toBe(true); expect(inv.equip(1)).toBe(true);
    expect(inv.get(ARMOR_START + 3)?.item).toBe(Item.BOTAS_COBRE); expect(inv.get(1)?.item).toBe(Item.BOTAS_FERRO); // a peça trocada volta ao espaço de onde veio a nova
    expect(inv.unequip(ARMOR_START + 3)).toBeGreaterThanOrEqual(0); expect(inv.get(ARMOR_START + 3)).toBeNull();
    expect(inv.unequip(ARMOR_START)).toBe(-1);
    expect(isArmorSlot(ARMOR_START) && isArmorSlot(ARMOR_END - 1) && !isArmorSlot(ARMOR_END)).toBe(true);
  });
  it('salva e carrega (campo `armor` opcional) e a morte solta também a armadura', () => {
    const inv = new Inventory();
    inv.add(Item.PEITORAL_DIAMANTE, 1); inv.equip(0); inv.damage(ARMOR_START + 1, 10);
    const d = inv.toData(); expect((d as { armor?: unknown }).armor).toBeDefined();
    const back = Inventory.fromData(JSON.parse(JSON.stringify(d)));
    expect(back.get(ARMOR_START + 1)).toEqual({ item: Item.PEITORAL_DIAMANTE, count: 1, wear: 10 });
    expect(Inventory.fromData(new Inventory().toData()).get(ARMOR_START)).toBeNull();
    expect((new Inventory().toData() as { armor?: unknown }).armor).toBeUndefined();
    expect(back.takeAll().some((s) => s.item === Item.PEITORAL_DIAMANTE)).toBe(true); expect(back.get(ARMOR_START + 1)).toBeNull();
  });
  it('a rede aceita mover de/para os espaços de armadura e continua recusando o 40, o 50 e o 55', () => {
    const ok = (from: number, to: number) => parseTitanAction({ k: 'moveItem', from, to }) !== null;
    expect(ok(0, ARMOR_START)).toBe(true); expect(ok(ARMOR_END - 1, 3)).toBe(true);
    expect(ok(0, 40)).toBe(false); expect(ok(0, BENCH_OUT)).toBe(false); expect(ok(0, ARMOR_END)).toBe(false);
  });
});
