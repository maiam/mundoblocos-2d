import { describe, expect, it } from 'vitest';
import { AMBIENT, tickAmbient } from '../ambient';
import { BREED_FOOD, FAUNA_KINDS, biteOf, faunaLoot, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna, type Fauna } from '../fauna';
import { Item } from '../items';
import { KILL_XP } from '../progress';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { SPIDER, findSpiderSpot, isSpider } from '../spider';
import { T } from '../voxel';
import { CAVE, buildCave } from './caverna';
import { COSTA_GENERATOR_VERSION, CostaGenerator, ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Aranha e Aranha-da-caverna (ADR 0249): ambiente do salão da caverna, hostis no escuro, neutras no claro, espólio da Wiki; poças em platôs (Costa v120). */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
function field(s: TitanSession): [number, number, number] {
  for (let x = 20; x < 90; x++) for (let z = 20; z < 90; z++) for (let y = 120; y > 60; y--) {
    if (s.volume.get(x, y, z) !== T.GRASS) continue;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) { s.volume.set(x + dx, y, z + dz, T.GRASS); for (let dy = 1; dy <= 3; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR); }
    return [x, y + 1, z];
  }
  throw new Error('sem grama');
}
const spiderAt = (kind: 'aranha' | 'aranhaCaverna', x: number, y: number, z: number): Fauna => { const f = newFauna({ id: 'a-ar', kind, x: Math.floor(x), y, z: Math.floor(z) }, 5); f.body.x = x; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 99; return f; };
const dark = (s: TitanSession): void => { s.volume.skyLight = () => 0; };
const lit = (s: TitanSession): void => { s.volume.skyLight = () => 15; };

describe('aranhas: espécies', () => {
  it('valores da Wiki: 16 e 12 de vida, caixas 1,4 × 0,9 e 0,7 × 0,5, dano 2, sem veneno, sem cruzar, fora do save', () => {
    expect(isSpider('aranha') && isSpider('aranhaCaverna') && !isSpider('cobra')).toBe(true);
    expect(FAUNA_KINDS.aranha).toMatchObject({ hp: 16, width: 1.4, height: 0.9, weight: 0 }); expect(FAUNA_KINDS.aranhaCaverna).toMatchObject({ hp: 12, width: 0.7, height: 0.5, weight: 0 });
    expect(isAmbient('aranha') && revides('aranhaCaverna')).toBe(true);
    expect(biteOf('aranha')).toMatchObject({ damage: 2, hurt: 'aranha' }); expect(biteOf('aranhaCaverna').hurt).toBe('aranha');
    expect(BREED_FOOD.aranha).toEqual([]); expect(faunaToData([spiderAt('aranha', 1, 70, 1)])).toEqual([]);
    expect(KILL_XP.aranha.xp).toBe(5); expect(KILL_XP.aranhaCaverna.xp).toBe(5); // Wiki: 5 de XP
  });
  it('espólio: Fio 0–2 e Olho de Aranha em 1/3 dos abates; filhote nunca existe', () => {
    let fio = 0, olho = 0; const N = 3000;
    for (let i = 0; i < N; i++) for (const k of ['aranha', 'aranhaCaverna'] as const) {
      const l = faunaLoot(k, 7, i), f = l.find((e) => e.item === Item.FIO)?.count ?? 0, o = l.find((e) => e.item === Item.OLHO_ARANHA)?.count ?? 0;
      expect(f).toBeLessThanOrEqual(2); expect(o).toBeLessThanOrEqual(1); fio += f; if (o) olho++;
    }
    expect(fio / (2 * N)).toBeGreaterThan(0.9); expect(fio / (2 * N)).toBeLessThan(1.1); // média 1,00 (Wiki)
    expect(olho / (2 * N)).toBeGreaterThan(0.29); expect(olho / (2 * N)).toBeLessThan(0.37); // 33,33 %
    expect(Item.FIO).toBe(251); expect(Item.OLHO_ARANHA).toBe(252);
  });
});

describe('aranhas: comportamento', () => {
  it('no escuro e com o jogador à vista, persegue e morde 2, no máximo 1 por segundo', async () => {
    const s = await open(), [x, y, z] = field(s); dark(s);
    const a = spiderAt('aranha', x + 0.5, y, z + 0.5), pl = { x: x + 5.5, y, z: z + 0.5 }; let bites = 0, first = -1;
    for (let t = 0; t < 8; t += 0.1) { const ev = stepFauna(a, s.volume, 0.1, { night: false, player: pl }); if (ev.bite) { bites++; if (first < 0) first = t; } }
    expect(a.phase).toBe('chase'); expect(bites).toBeGreaterThanOrEqual(2); expect(bites).toBeLessThanOrEqual(8); expect(first).toBeGreaterThan(0.5);
    expect(Math.hypot(a.body.x - pl.x, a.body.z - pl.z)).toBeLessThan(SPIDER.aranha.biteRange + 0.5);
  });
  it('no claro é neutra (não ataca nem persegue), mas revida se ferida', async () => {
    const s = await open(), [x, y, z] = field(s); lit(s);
    const a = spiderAt('aranhaCaverna', x + 0.5, y, z + 0.5), pl = { x: x + 2.5, y, z: z + 0.5 }; let bites = 0;
    for (let t = 0; t < 6; t += 0.1) { if (stepFauna(a, s.volume, 0.1, { night: false, player: pl }).bite) bites++; }
    expect(bites).toBe(0); expect(a.phase).toBe('wander');
    expect(hurtFauna(a, 1, pl.x, pl.z).dead).toBe(false); expect(a.phase).toBe('chase');
    for (let t = 0; t < 4; t += 0.1) { if (stepFauna(a, s.volume, 0.1, { night: false, player: { x: a.body.x + 0.6, y, z: a.body.z } }).bite) bites++; }
    expect(bites).toBeGreaterThanOrEqual(1);
  });
  it('perde o jogador longe e volta a passear', async () => {
    const s = await open(), [x, y, z] = field(s); dark(s);
    const a = spiderAt('aranha', x + 0.5, y, z + 0.5); a.phase = 'chase'; a.rage = 1;
    for (let t = 0; t < 3; t += 0.1) stepFauna(a, s.volume, 0.1, { night: false, player: { x: x + 60, y, z } });
    expect(a.phase).toBe('wander');
  });
});

describe('aranhas: nascimento só no salão da caverna', () => {
  it('sem salão no terreno (partida solo) nenhuma nasce; com salão escuro, nascem dentro do teto', async () => {
    const s = await open(), [x, y, z] = field(s); dark(s);
    const players = [{ x: x + 0.5, y, z: z + 0.5 }], st = { acc: 99 }, counter = { n: 0 }; let seed = 3;
    const rng = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    expect(findSpiderSpot(s.volume, x + 3, z, y)).toBeNull();
    const list: Fauna[] = [];
    for (let i = 0; i < 40; i++) { st.acc = 99; tickAmbient(list, players, s.volume, false, rng, counter, 1, st); }
    expect(list.filter((f) => isSpider(f.kind))).toHaveLength(0);
    for (let dy = 3; dy <= 11; dy++) s.volume.set(x + 3, y + dy, z, T.AIR); // o que sobra da copa não atrapalha a coluna de teste
    (s.volume.gen as { inHall?: unknown }).inHall = (): boolean => true; // um salão de mentira onde estamos
    expect(findSpiderSpot(s.volume, x + 3, z, y)).toBe(y);
    for (let i = 0; i < 60; i++) { st.acc = 99; tickAmbient(list, players, s.volume, false, rng, counter, 1, st); }
    const sp = list.filter((f) => isSpider(f.kind));
    expect(sp.length).toBeGreaterThan(0); expect(sp.length).toBeLessThanOrEqual(AMBIENT.spiderCap);
  });
  it('a Costa v119+ tem salão: `inHall` vale dentro do salão e não na escada nem fora; a v118 não tem', () => {
    const g = orvalisGeneratorFor(128064, COSTA_GENERATOR_VERSION) as CostaGenerator, old = orvalisGeneratorFor(128064, 118) as CostaGenerator;
    const c = buildCave(128064, (x, z) => g.column(x, z).top, true);
    let hit: [number, number, number] | null = null;
    for (let z = -64; z < 64 && !hit; z++) for (let x = -64; x < 64; x++) { const h = c.hall(x, z); if (h && h.ceil - h.floor >= 5) { hit = [x, h.floor + 1, z]; break; } }
    expect(hit).not.toBeNull();
    expect(g.inHall(...hit!)).toBe(true); expect(old.inHall(...hit!)).toBe(false);
    expect(g.inHall(hit![0], hit![1] + 200, hit![2])).toBe(false); expect(g.inHall(80, 70, 80)).toBe(false);
  });
});

describe('aquífero: poças em platôs (Costa v120)', () => {
  it('só com `pools`: há água acima do nível dos lagos, retida num piso mais fundo; v119 não tem', () => {
    const g = orvalisGeneratorFor(128064, COSTA_GENERATOR_VERSION) as CostaGenerator, top = (x: number, z: number): number => g.column(x, z).top;
    const a = buildCave(128064, top, false), b = buildCave(128064, top, true);
    let pools = 0;
    for (let z = -64; z < 64; z++) for (let x = -64; x < 64; x++) {
      const ha = a.hall(x, z), hb = b.hall(x, z);
      expect(!!ha).toBe(!!hb);
      if (!ha || !hb || ha.floor === hb.floor) continue;
      pools++; expect(hb.floor).toBe(ha.floor - CAVE.pool.depth); expect(b.blockAt(x, ha.floor - 1, z)).toBe(T.LAKE); expect(a.blockAt(x, ha.floor - 1, z)).toBe(-1); /* sem poça é rocha */
      expect(b.blockAt(x, ha.floor, z)).toBe(T.AIR); expect(ha.floor - 1).toBeGreaterThan(CAVE.water);
    }
    expect(pools).toBeGreaterThan(5);
    expect(COSTA_GENERATOR_VERSION).toBe(122);
  });
});
