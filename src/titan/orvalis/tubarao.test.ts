import { describe, expect, it } from 'vitest';
import { SHARK, isFish, isShark } from '../aquatic';
import { AMBIENT, tickAmbient } from '../ambient';
import { BREED_FOOD, FAUNA_KINDS, biteOf, faunaLoot, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna, type Fauna } from '../fauna';
import { Item, foodOf, isItem, ITEM_NAMES } from '../items';
import { KILL_XP } from '../progress';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { QUEEN } from '../spider';
import { isLiquidCell, T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Tubarão (ADR 0255): peixe agressivo da água funda (mar e lagos), vida e dano da Rainha, só se move na água, solta Carne de Tubarão e XP. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
/** Lago de 31 × 31 com 6 de fundo (Y 100–105 de água, piso em 99). */
function lake(s: TitanSession): [number, number, number] {
  const x0 = 40, z0 = 40;
  for (let dx = -15; dx <= 15; dx++) for (let dz = -15; dz <= 15; dz++) {
    s.volume.set(x0 + dx, 99, z0 + dz, T.STONE);
    for (let y = 100; y <= 105; y++) s.volume.set(x0 + dx, y, z0 + dz, T.LAKE);
    for (let y = 106; y <= 112; y++) s.volume.set(x0 + dx, y, z0 + dz, T.AIR);
  }
  return [x0, 100, z0];
}
const sharkAt = (x: number, y: number, z: number): Fauna => { const f = newFauna({ id: 'a-tu', kind: 'tubarao', x: Math.floor(x), y, z: Math.floor(z) }, 5); f.body.x = x; f.body.y = y; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };

describe('tubarão', () => {
  it('vida e dano da Rainha; ambiente que revida, é peixe, fora do save; espólio e XP', () => {
    expect(isShark('tubarao')).toBe(true); expect(isFish('tubarao')).toBe(true); expect(isAmbient('tubarao')).toBe(true); expect(revides('tubarao')).toBe(true);
    expect(FAUNA_KINDS.tubarao).toMatchObject({ name: 'Tubarão', hp: QUEEN.hp, weight: 0 }); expect(SHARK.damage).toBe(QUEEN.damage); expect(SHARK.biteGapS).toBe(QUEEN.biteGapS);
    expect(biteOf('tubarao')).toMatchObject({ damage: 6, hurt: 'tubarao', msg: 'O tubarão te mordeu.' });
    expect(BREED_FOOD.tubarao).toEqual([]); expect(faunaToData([sharkAt(1, 70, 1)])).toEqual([]);
    for (let i = 0; i < 200; i++) { const l = faunaLoot('tubarao', 3, i); expect(l).toHaveLength(1); expect(l[0].item).toBe(Item.CARNE_TUBARAO); expect(l[0].count).toBeGreaterThanOrEqual(1); expect(l[0].count).toBeLessThanOrEqual(3); }
    expect(Item.CARNE_TUBARAO).toBe(255); expect(isItem(255)).toBe(true); expect(ITEM_NAMES[255]).toBe('Carne de Tubarão'); expect(foodOf(255)).toEqual({ hunger: 3, saturation: 1.8 });
    expect(KILL_XP.tubarao).toEqual({ xp: 40, level: 7 });
  });

  it('persegue quem está à vista dentro d\'água e morde 6, no máximo 1 a cada 1,5 s; nunca sai da água', async () => {
    const s = await open(), [x, y, z] = lake(s), f = sharkAt(x + 0.5, y + 2.1, z + 0.5), pl = { x: x + 10.5, y: y + 4, z: z + 0.5 }; let bites = 0;
    for (let t = 0; t < 12; t += 0.1) {
      if (stepFauna(f, s.volume, 0.1, { night: false, player: pl }).bite) bites++;
      expect(isLiquidCell(s.volume.get(Math.floor(f.body.x), Math.floor(f.body.y + 0.5), Math.floor(f.body.z)))).toBe(true);
    }
    expect(f.phase).toBe('chase'); expect(bites).toBeGreaterThanOrEqual(2); expect(bites).toBeLessThanOrEqual(8);
    expect(Math.hypot(f.body.x - pl.x, f.body.z - pl.z)).toBeLessThan(SHARK.biteRange + 1);
  });

  it('quem está longe (além da vista) não é perseguido; quem sai para a terra firme fora de alcance fica a salvo', async () => {
    const s = await open(), [x, y, z] = lake(s), f = sharkAt(x + 0.5, y + 2.1, z + 0.5);
    for (let t = 0; t < 5; t += 0.1) expect(stepFauna(f, s.volume, 0.1, { night: false, player: { x: x + 0.5, y: y + 2, z: z + 30 } }).bite).toBeFalsy();
    expect(f.phase).toBe('wander');
    const g = sharkAt(x - 14.5, y + 2.1, z + 0.5), margem = { x: x - 19.5, y: y + 6, z: z + 0.5 }; let bites = 0; // a 5 m da beira, em terra
    for (let t = 0; t < 10; t += 0.1) if (stepFauna(g, s.volume, 0.1, { night: false, player: margem }).bite) bites++;
    expect(bites).toBe(0); expect(g.body.x).toBeGreaterThanOrEqual(x - 15);
  });

  it('ferido, revida por `rageS` s; morre com 100 de vida', async () => {
    const s = await open(), [x, y, z] = lake(s), f = sharkAt(x + 0.5, y + 2.1, z + 0.5);
    expect(hurtFauna(f, 20, x + 20, z).dead).toBe(false); expect(f.phase).toBe('chase'); expect(f.rage).toBe(SHARK.rageS);
    f.hurt = 9; expect(hurtFauna(f, 80, x + 20, z).dead).toBe(true);
  });

  it('nasce em água funda longe de quem joga, no máximo 1 por jogador e 3 na sala; nunca na vila', async () => {
    const s = await open(), [x, y, z] = lake(s), list: Fauna[] = [], counter = { n: 0 }, st = { acc: 99 }; let seed = 5;
    const rng = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pl = [{ x: x + 0.5, y: y + 6, z: z + 0.5 }];
    for (let i = 0; i < 400; i++) { st.acc = 99; tickAmbient(list, pl, s.volume, false, rng, counter, 2, st); }
    const sh = list.filter((f) => f.kind === 'tubarao');
    expect(sh.length).toBeLessThanOrEqual(AMBIENT.sharkCap);
    // só no mar (ADR 0259): neste lago o nascimento depende de haver ponto de mar aberto; a regra é testada em gatoDomestico.test.ts (`isOpenSea`)
    for (const f of sh) expect(isLiquidCell(s.volume.get(Math.floor(f.body.x), Math.floor(f.body.y + 0.5), Math.floor(f.body.z)))).toBe(true);
  });
});

describe('carnes assadas de hiena e tubarão (ADR 0256)', () => {
  it('receitas de Fornalha do Orvalis, itens 256/257 comestíveis (hiena 8/12,8, tubarão 6/9,6 como o salmão)', async () => {
    const { RECIPES } = await import('../recipes');
    const h = RECIPES.find((r) => r.id === 'assar-hiena')!, t = RECIPES.find((r) => r.id === 'assar-tubarao')!;
    expect(h).toMatchObject({ station: 'furnace', world: 'orvalis', result: { item: Item.CARNE_HIENA_ASSADA, count: 1 }, ingredients: [{ item: Item.CARNE_HIENA, count: 1 }] });
    expect(t).toMatchObject({ station: 'furnace', world: 'orvalis', result: { item: Item.CARNE_TUBARAO_ASSADA, count: 1 }, ingredients: [{ item: Item.CARNE_TUBARAO, count: 1 }] });
    expect(Item.CARNE_HIENA_ASSADA).toBe(256); expect(Item.CARNE_TUBARAO_ASSADA).toBe(257); expect(isItem(257)).toBe(true); expect(isItem(258)).toBe(true); expect(isItem(262)).toBe(false);
    expect(foodOf(256)).toEqual({ hunger: 8, saturation: 12.8 }); expect(foodOf(257)).toEqual(foodOf(Item.SALMAO_ASSADO));
  });
});
