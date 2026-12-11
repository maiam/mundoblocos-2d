import { describe, expect, it } from 'vitest';
import { tickAmbient, AMBIENT } from '../ambient';
import { canPet, canTame, findCritterSpot, giftFor, TAME, tryTame, CAT_MAX_PER_OWNER } from '../critters';
import { isOpenSea } from '../aquatic';
import { T } from '../voxel';
import { catGifts } from '../actions';
import { faunaFromData, faunaToData, newFauna, stepFauna, tickBreeding, type Fauna } from '../fauna';
import { feedFaunaFromSlot, petCat } from '../faunaFeed';
import { Item } from '../items';
import { fresh } from '../session';
import { TitanVolume } from '../volume';
import type { TerrainGen } from '../terrain';
import { COSTA_GENERATOR_VERSION, orvalisGeneratorFor } from './generator';
import { parseTitanClientMessage, TITAN_PROTOCOL_VERSION } from '../../net/titan/protocol';

/** Gato domesticável (ADR 0257): salmão cru doma com 1/3, o domesticado segue o dono, senta ao toque, não some e vai ao save. */
const gen = () => orvalisGeneratorFor(128064, COSTA_GENERATOR_VERSION)! as TerrainGen;
function spot(vol: TitanVolume, g: TerrainGen): [number, number, number] {
  const v = g.village!;
  for (let x = v.x0 + 3; x < v.x1 - 3; x++) for (let z = v.z0 + 3; z < v.z1 - 3; z++) { const y = findCritterSpot(vol, x, z, 70, true); if (y !== null) return [x + 0.5, y, z + 0.5]; }
  throw new Error('sem chão');
}
const cat = (x: number, y: number, z: number): Fauna => { const f = newFauna({ id: 'g1', kind: 'gato', x: Math.floor(x), y, z: Math.floor(z) }, 9); f.body.x = x; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; return f; };

describe('gato domesticável', () => {
  it('doma só com salmão cru e só com roll < 1/3; já domesticado não doma de novo', () => {
    const f = cat(1, 70, 1);
    expect(canTame(f, Item.SALMAO_CRU)).toBe(true); expect(canTame(f, Item.BACALHAU_CRU)).toBe(false);
    expect(tryTame(f, 'eu', 0.5)).toBe(false); expect(f.owner).toBeUndefined();
    expect(tryTame(f, 'eu', TAME.chance - 0.01)).toBe(true); expect(f.owner).toBe('eu');
    expect(canTame(f, Item.SALMAO_CRU)).toBe(false); expect(canPet(f, 'eu')).toBe(true); expect(canPet(f, 'outro')).toBe(false);
  });

  it('o toque gasta o peixe (doma ou não) e o toque no domesticado senta e levanta', () => {
    const s = fresh(gen());
    const f = cat(1, 70, 1); s.fauna = [f]; s.inventory.add(Item.SALMAO_CRU, 2); s.selected = 0; for (let i = 0; i < 9; i++) if (s.inventory.get(i)?.item === Item.SALMAO_CRU) s.selected = i;
    expect(feedFaunaFromSlot(s, 0, 'eu', () => 0.9).consumed).toBe(true); expect(f.owner).toBeUndefined();
    const r = feedFaunaFromSlot(s, 0, 'eu', () => 0.1); expect(r.msg).toContain('seu'); expect(f.owner).toBe('eu');
    expect(petCat(s, 0).msg).toBe('O gato sentou'); expect(f.sit).toBe(true); expect(petCat(s, 0).msg).toBe('O gato levantou'); expect(petCat(s, 0, 'outro').ok).toBe(false);
  });

  it('segue o dono, não foge dele, fica parado sentado e não some ao se afastar', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = spot(vol, g), f = cat(x, y, z); f.owner = 'eu';
    const pl = { x: x + 5, y, z };
    for (let t = 0; t < 4; t += 0.1) stepFauna(f, vol, 0.1, { night: false, player: pl });
    expect(Math.hypot(f.body.x - pl.x, f.body.z - pl.z)).toBeLessThan(TAME.stay + 1.5);
    f.sit = true; const p0 = { x: f.body.x, z: f.body.z };
    for (let t = 0; t < 3; t += 0.1) stepFauna(f, vol, 0.1, { night: false, player: { x: p0.x + 6, y, z: p0.z } });
    expect(Math.hypot(f.body.x - p0.x, f.body.z - p0.z)).toBeLessThan(0.05);
    const list = [f]; tickAmbient(list, [{ x: x + 500, y, z }], vol, false, () => 0.99, { n: 0 }, AMBIENT.everyS + 1, { acc: 0 });
    expect(list).toContain(f);
  });

  it('só o gato domesticado vai ao save e volta com dono e posição de sentado; o selvagem e o resto da fauna ambiente seguem fora', () => {
    const a = cat(3, 70, 3), b = cat(5, 70, 5); b.id = 'g2'; a.owner = 'eu'; a.sit = true;
    const d = faunaToData([a, b]); expect(d).toHaveLength(1); expect(d[0]).toMatchObject({ id: 'g1', k: 'gato', o: 1, s: 1 });
    const back = faunaFromData(d, 9, () => true)!; expect(back[0].owner).toBe('eu'); expect(back[0].sit).toBe(true);
    expect(faunaFromData([{ id: 'x', k: 'gato', x: 1, y: 70, z: 1, hp: 5 }, { id: 'y', k: 'esquilo', x: 1, y: 70, z: 1, hp: 4 }], 9, () => true)).toEqual([]);
  });

  it('protocolo 25 e a ação feedFauna segue valendo', () => {
    expect(TITAN_PROTOCOL_VERSION).toBe(25);
    expect(parseTitanClientMessage(JSON.stringify({ t: 'act', seq: 1, a: { k: 'feedFauna', id: 'g1' } }))).not.toBeNull();
  });
});

describe('gato domesticado: teleporte, presente e dono persistente (ADR 0258)', () => {
  it('a mais de 12 m teleporta para perto do dono', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = spot(vol, g), f = cat(x, y, z); f.owner = 'eu';
    stepFauna(f, vol, 0.1, { night: false, player: { x: x + 3, y, z } }); // perto: anda
    const pl = { x: x + 14, y, z };
    stepFauna(f, vol, 0.1, { night: false, player: pl });
    expect(Math.hypot(f.body.x - pl.x, f.body.z - pl.z)).toBeLessThan(4);
  });
  it('sentado não teleporta; sem dono presente não segue ninguém', () => {
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = spot(vol, g), f = cat(x, y, z); f.owner = 'ana'; f.sit = true;
    stepFauna(f, vol, 0.1, { night: false, player: { x: x + 30, y, z } }); expect(f.body.x).toBeCloseTo(x, 0);
    f.sit = false; const p0 = f.body.x; for (let i = 0; i < 10; i++) stepFauna(f, vol, 0.1, { night: false, player: null }); expect(Math.abs(f.body.x - p0)).toBeLessThan(0.5);
  });
  it('ao dormir, o gato do dono a até 10 m deixa presente (70%); de outro dono ou longe, não', () => {
    const s = fresh(gen()), a = cat(10, 70, 10), b = cat(11, 70, 10), c = cat(40, 70, 10), d = cat(12, 70, 10);
    a.id = 'a'; b.id = 'b'; c.id = 'c'; d.id = 'd'; a.owner = 'eu'; b.owner = 'eu'; c.owner = 'eu'; d.owner = 'outro'; s.fauna = [a, b, c, d];
    expect(catGifts(s, { x: 10, y: 70, z: 10 }, 'eu', () => 0.1)).toBe(2);
    expect([...s.drops.keys()].filter((k) => k.startsWith('presente:'))).toHaveLength(2);
    expect(catGifts(s, { x: 10, y: 70, z: 10 }, 'eu', () => 0.9)).toBe(0);
    expect([251, 91, 89]).toContain(giftFor(0.0)); expect(giftFor(0.99)).toBe(89);
  });
  it('o dono por nome vai e volta no save', () => {
    const a = cat(3, 70, 3); a.owner = 'ana';
    const back = faunaFromData(faunaToData([a]), 9, () => true)!; expect(back[0].owner).toBe('ana');
  });
});

describe('reprodução do gato e tubarão só no mar (ADR 0259)', () => {
  const pair = (ownerA = 'eu', ownerB = 'eu'): Fauna[] => { const a = cat(10, 70, 10), b = cat(10.5, 70, 10); a.id = 'a'; b.id = 'b'; a.owner = ownerA; b.owner = ownerB; a.love = 30; b.love = 30; return [a, b]; };
  it('dois gatos do mesmo dono em amor geram um gatinho domesticado do mesmo dono; donos diferentes não', () => {
    const l = pair(), born = tickBreeding(l, { n: 0 });
    expect(born).toHaveLength(1); expect(born[0].baby).toBe(true); expect(born[0].owner).toBe('eu'); expect(l[0].rest).toBeGreaterThan(0);
    expect(tickBreeding(pair('eu', 'ana'), { n: 0 })).toHaveLength(0);
  });
  it('teto de gatos por dono; selvagem não cruza; o filhote cresce', () => {
    const l = pair(); for (let i = 0; i < CAT_MAX_PER_OWNER - 2; i++) { const e = cat(20 + i, 70, 20); e.id = 'e' + i; e.owner = 'eu'; l.push(e); }
    expect(tickBreeding(l, { n: 0 })).toHaveLength(0);
    const w = pair(); w.forEach((f) => { f.owner = undefined; }); expect(tickBreeding(w, { n: 0 })).toHaveLength(0);
    const g = gen(), vol = new TitanVolume(g), [x, y, z] = spot(vol, g), baby = cat(x, y, z); baby.owner = 'eu'; baby.baby = true; baby.grow = 1; baby.hp = 5;
    for (let t = 0; t < 2; t += 0.1) stepFauna(baby, vol, 0.1, { night: false, player: { x, y, z } });
    expect(baby.baby).toBe(false); expect(baby.hp).toBe(10);
  });
  it('salmão cru só entra em amor no gato do dono; do outro dono recusa', () => {
    const s = fresh(gen()), f = cat(1, 70, 1); f.owner = 'eu'; s.fauna = [f]; s.inventory.add(Item.SALMAO_CRU, 3); s.selected = 0; for (let i = 0; i < 9; i++) if (s.inventory.get(i)?.item === Item.SALMAO_CRU) s.selected = i;
    expect(feedFaunaFromSlot(s, 0, 'ana').ok).toBe(false); expect(f.love).toBe(0);
    expect(feedFaunaFromSlot(s, 0, 'eu').ok).toBe(true); expect(f.love).toBeGreaterThan(0);
  });
  it('isOpenSea: lagoa pequena não é mar, água aberta é', () => {
    const pond = { get: (x: number, _y: number, z: number) => (Math.hypot(x, z) < 6 ? T.LAKE : T.AIR) } as unknown as TitanVolume;
    const sea = { get: () => T.LAKE } as unknown as TitanVolume;
    expect(isOpenSea(pond, 64, 0, 0)).toBe(false); expect(isOpenSea(sea, 64, 0, 0)).toBe(true);
  });
});
