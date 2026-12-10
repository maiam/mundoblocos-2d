import { describe, expect, it } from 'vitest';
import { breakOrCollect, dieAndRespawn } from '../actions';
import { attackFauna, attackGrunho } from '../combat';
import { newGrunho } from '../grunho';
import { HOTBAR, BAG } from '../inventory';
import { Item } from '../items';
import { applyHeroBonuses, xpToNext } from '../progress';
import { craftFor, RECIPES, recipeById } from '../recipes';
import { MemoryTitanStorage } from '../save';
import { flush, headerOf, openSession } from '../session';
import { T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** XP e nível ligados às ações do jogo (ADR 0239): abate, minério, filhote sem XP, save. */
const open = (st = new MemoryTitanStorage()) => openSession(st, 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
type S = Awaited<ReturnType<typeof open>>;
const hold = (s: S, item: number): void => { s.inventory.add(item, 1); s.selected = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === item)!; };

describe('XP nas ações do jogo (ADR 0239)', () => {
  it('abater um Grunho dá 24 XP, conta o abate e avisa a interface', async () => {
    const s = await open(); hold(s, Item.CLAVA_MADEIRA);
    const g = newGrunho({ id: 'g:xp', x: 10, y: 70, z: 10, campX: 10, campZ: 10 }, 42); g.hp = 1; s.grunhos = [g];
    expect(attackGrunho(s, 0, 'p').dead).toBe(true);
    expect(s.hero.xp).toBe(24); expect(s.hero.stats.kills).toBe(1);
    expect(s.heroFx).toEqual([{ t: 'xp', amount: 24, label: 'Grunho' }]);
  });
  it('golpe que não abate não dá XP; filhote abatido não rende', async () => {
    const s = await open(); hold(s, Item.CLAVA_MADEIRA);
    const g = newGrunho({ id: 'g:xp2', x: 10, y: 70, z: 10, campX: 10, campZ: 10 }, 42); s.grunhos = [g];
    expect(attackGrunho(s, 0, 'p').dead).toBe(false); expect(s.hero.xp).toBe(0);
    const f = s.fauna[0]; f.baby = true; f.hp = 1; s.fauna = [f];
    expect(attackFauna(s, 0).dead).toBe(true); expect(s.hero.xp).toBe(0); expect(s.hero.stats.kills).toBe(0);
  });
  it('animal adulto rende o XP da espécie', async () => {
    const s = await open(); hold(s, Item.CLAVA_MADEIRA);
    const f = s.fauna.find((x) => x.kind === 'porco' || x.kind === 'vaca' || x.kind === 'ovelha' || x.kind === 'galinha')!; f.baby = false; f.hp = 1; s.fauna = [f];
    expect(attackFauna(s, 0).dead).toBe(true); expect(s.hero.xp).toBe(f.kind === 'galinha' ? 2 : 3);
  });
  it('minério só rende XP quando a picareta certa o faz soltar', async () => {
    const s = await open(); const x = 12, z = 12; let y = 120; while (s.volume.get(x, y, z) !== T.AIR && y < 300) y++;
    s.volume.set(x, y, z, T.IRON_ORE);
    hold(s, Item.PICARETA_MADEIRA); // ferro exige pedra ou melhor: quebra, não solta, não rende
    expect(breakOrCollect(s, { x, y, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true); expect(s.hero.xp).toBe(0);
    s.volume.set(x, y, z, T.IRON_ORE); hold(s, Item.PICARETA_PEDRA);
    expect(breakOrCollect(s, { x, y, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true);
    expect(s.hero.xp).toBe(9); expect(s.hero.stats.ores).toBe(1);
  });
  it('o save leva o personagem; partida nova ou arquivo sem o campo começa no nível 1', async () => {
    const st = new MemoryTitanStorage(); const s = await open(st);
    expect(headerOf(s).hero).toBeUndefined(); // nada ganho: nada gravado
    s.hero.level = 3; s.hero.xp = 17; s.hero.points = 1; s.hero.attrs.vigor = 1; s.hero.stats.kills = 4;
    await flush(st, s);
    const back = await open(st);
    expect(back.hero).toEqual(s.hero); expect(back.hero.xp).toBeLessThan(xpToNext(3));
  });
  it('Força aumenta o dano corpo a corpo; a flecha (dano dado) não muda', async () => {
    const s = await open(); hold(s, Item.CLAVA_MADEIRA);
    const a = newGrunho({ id: 'g:f1', x: 10, y: 70, z: 10, campX: 10, campZ: 10 }, 42); s.grunhos = [a];
    const base = attackGrunho(s, 0, 'p', { crit: false }).damage;
    s.hero.attrs.forca = 10;
    const b = newGrunho({ id: 'g:f2', x: 10, y: 70, z: 10, campX: 10, campZ: 10 }, 42); s.grunhos = [b];
    const forte = attackGrunho(s, 0, 'p', { crit: false }).damage;
    expect(forte).toBeGreaterThan(base); expect(forte).toBeCloseTo(base * 1.2, 0);
    const c = newGrunho({ id: 'g:f3', x: 10, y: 70, z: 10, campX: 10, campZ: 10 }, 42); s.grunhos = [c];
    expect(attackGrunho(s, 0, 'p', { damage: 3, ranged: true }).damage).toBe(3);
  });
  it('Vigor vale ao abrir o save e ao renascer; a primeira fabricação rende XP', async () => {
    const st = new MemoryTitanStorage(); const s = await open(st);
    s.hero.level = 6; s.hero.points = 0; s.hero.attrs.vigor = 5; applyHeroBonuses(s);
    expect(s.vitals.maxHealth).toBe(25);
    await flush(st, s);
    const back = await open(st);
    expect(back.vitals.maxHealth).toBe(25); expect(back.hero.attrs.vigor).toBe(5);
    dieAndRespawn(back);
    expect(back.vitals.maxHealth).toBe(25); expect(back.vitals.health).toBe(25);
    const r = recipeById('tabuas-carvalho') ?? recipeById('tabua-carvalho');
    const rec = r ?? RECIPES.find((x) => x.world === 'orvalis' && x.station === 'personal')!;
    for (const i of rec.ingredients) back.inventory.add(i.item, i.count * 2);
    const x0 = back.hero.xp;
    expect(craftFor(back, rec, null).ok).toBe(true); expect(back.hero.xp).toBeGreaterThan(x0);
    const x1 = back.hero.xp; expect(craftFor(back, rec, null).ok).toBe(true); expect(back.hero.xp).toBe(x1); // repetir não rende
  });
});
