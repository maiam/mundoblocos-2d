import { describe, expect, it } from 'vitest';
import { AMBIENT, tickAmbient } from '../ambient';
import { BREED_FOOD, FAUNA_KINDS, biteOf, faunaLoot, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna, type Fauna } from '../fauna';
import { Item, foodOf, isItem, ITEM_NAMES } from '../items';
import { KILL_XP } from '../progress';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { HYENA, SPIDER, isHyena, isSpider } from '../spider';
import { T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Hiena (ADR 0255): ambiente do salão, agressiva até no claro, vida e dano da aranha comum, espólio Carne de Hiena e XP. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
function field(s: TitanSession): [number, number, number] {
  for (let x = 20; x < 90; x++) for (let z = 20; z < 90; z++) for (let y = 120; y > 60; y--) {
    if (s.volume.get(x, y, z) !== T.GRASS) continue;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) { s.volume.set(x + dx, y, z + dz, T.GRASS); for (let dy = 1; dy <= 3; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR); }
    return [x, y + 1, z];
  }
  throw new Error('sem grama');
}
const hyenaAt = (x: number, y: number, z: number): Fauna => { const f = newFauna({ id: 'a-hi', kind: 'hiena', x: Math.floor(x), y, z: Math.floor(z) }, 5); f.body.x = x; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };

describe('hiena', () => {
  it('vida, dano e mordida da aranha comum; ambiente, revida, não é aranha, fora do save', () => {
    expect(isHyena('hiena')).toBe(true); expect(isSpider('hiena')).toBe(false); expect(isAmbient('hiena')).toBe(true); expect(revides('hiena')).toBe(true);
    expect(FAUNA_KINDS.hiena).toMatchObject({ name: 'Hiena', hp: SPIDER.aranha.hp, weight: 0 }); expect(HYENA.hp).toBe(SPIDER.aranha.hp); expect(HYENA.biteRange).toBe(SPIDER.aranha.biteRange);
    expect(biteOf('hiena')).toMatchObject({ damage: SPIDER.damage, hurt: 'hiena', msg: 'A hiena te mordeu.' });
    expect(BREED_FOOD.hiena).toEqual([]); expect(faunaToData([hyenaAt(1, 70, 1)])).toEqual([]);
    expect(KILL_XP.hiena).toEqual(KILL_XP.aranha);
  });

  it('espólio: 1–2 Carnes de Hiena (sem Fio nem Olho), item comestível do Orvalis; filhote nada', () => {
    for (let i = 0; i < 200; i++) { const l = faunaLoot('hiena', 3, i); expect(l).toHaveLength(1); expect(l[0].item).toBe(Item.CARNE_HIENA); expect(l[0].count).toBeGreaterThanOrEqual(1); expect(l[0].count).toBeLessThanOrEqual(2); }
    expect(faunaLoot('hiena', 3, 1, true)).toEqual([]);
    expect(Item.CARNE_HIENA).toBe(254); expect(isItem(254)).toBe(true); expect(ITEM_NAMES[254]).toBe('Carne de Hiena'); expect(foodOf(254)).toEqual({ hunger: 3, saturation: 1.8 });
  });

  it('persegue e morde mesmo no claro (agressiva), no máximo 1 mordida por segundo', async () => {
    const s = await open(), [x, y, z] = field(s); s.volume.skyLight = () => 15;
    const h = hyenaAt(x + 0.5, y, z + 0.5), pl = { x: x + 5.5, y, z: z + 0.5 }; let bites = 0;
    for (let t = 0; t < 8; t += 0.1) if (stepFauna(h, s.volume, 0.1, { night: false, player: pl }).bite) bites++;
    expect(h.phase).toBe('chase'); expect(bites).toBeGreaterThanOrEqual(2); expect(bites).toBeLessThanOrEqual(8);
  });

  it('ferida, revida; morre com 16 de vida', async () => {
    const s = await open(), [x, y, z] = field(s), h = hyenaAt(x + 0.5, y, z + 0.5);
    expect(hurtFauna(h, 5, x + 3, z).dead).toBe(false); expect(h.phase).toBe('chase');
    h.hurt = 9; expect(hurtFauna(h, 11, x + 3, z).dead).toBe(true);
  });

  it('só nasce em terreno com salão; nunca é contada como aranha', async () => {
    const s = await open(), [x, y, z] = field(s), players = [{ x: x + 0.5, y, z: z + 0.5 }], st = { acc: 99 }, counter = { n: 0 }; let seed = 3;
    const rng = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const list: Fauna[] = [];
    for (let i = 0; i < 40; i++) { st.acc = 99; tickAmbient(list, players, s.volume, false, rng, counter, 1, st); }
    expect(list.filter((f) => f.kind === 'hiena')).toHaveLength(0); // sem salão
    for (let dy = 3; dy <= 11; dy++) for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) s.volume.set(x + dx, y + dy, z + dz, T.AIR);
    (s.volume.gen as { inHall?: unknown }).inHall = (): boolean => true; s.volume.skyLight = () => 0;
    for (let i = 0; i < 80; i++) { st.acc = 99; tickAmbient(list, players, s.volume, false, rng, counter, 1, st); }
    const hy = list.filter((f) => f.kind === 'hiena');
    expect(hy.length).toBeGreaterThan(0); expect(hy.length).toBeLessThanOrEqual(AMBIENT.hyenaCap);
  });
});
