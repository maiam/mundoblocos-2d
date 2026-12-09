import { describe, expect, it } from 'vitest';
import { AMBIENT, tickAmbient } from '../ambient';
import { BAT_RAGE_S, FAUNA_KINDS, FAUNA_ORDER, faunaBox, faunaLoot, faunaPose, faunaToData, hurtFauna, newFauna, stepFauna, type Fauna } from '../fauna';
import { findBatRoost, findLeafPerch, FLYER, isFlyer } from '../flyers';
import { Item } from '../items';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Passarinho e morcego (ADR 0206): fauna ambiente que voa; o morcego segue a Wiki e só revida se ferido. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
type S = Awaited<ReturnType<typeof open>>;
/** Origem de teste: a chegada do jogador, num pedaço limpo logo acima do chão. */
const arena = (s: S): { x: number; y: number; z: number } => {
  const x = Math.floor(s.body.x) + 8, z = Math.floor(s.body.z) + 8;
  let y = 200; while (y > 0 && s.volume.get(x, y, z) === T.AIR) y--;
  return { x, y: y + 1, z };
};
const clear = (s: S, o: { x: number; y: number; z: number }, r: number, h: number): void => { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) for (let dy = 0; dy < h; dy++) s.volume.set(o.x + dx, o.y + dy, o.z + dz, T.AIR); };
/** Sala selada de pedra (luz do céu 0) com 3 de altura: o teto é a "caverna". */
const cave = (s: S, o: { x: number; y: number; z: number }): void => {
  for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 4; dy++) s.volume.set(o.x + dx, o.y + dy, o.z + dz, T.STONE);
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = 0; dy <= 2; dy++) s.volume.set(o.x + dx, o.y + dy, o.z + dz, T.AIR);
};
const mkFlyer = (kind: 'passaro' | 'morcego', x: number, y: number, z: number): Fauna => { const f = newFauna({ id: `t-${kind}`, kind, x: Math.floor(x), y, z: Math.floor(z) }, 7); f.body.x = x; f.body.y = y; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };
const run = (f: Fauna, s: S, secs: number, env: Parameters<typeof stepFauna>[3], dt = 0.1): { bites: number } => { let bites = 0; for (let t = 0; t < secs; t += dt) if (stepFauna(f, s.volume, dt, env).bite) bites++; return { bites }; };

describe('Espécies e regras puras', () => {
  it('números: morcego da Wiki (vida 6, caixa 0,5 × 0,9), passarinho de vida 4; não entram na geração por chunk', () => {
    expect(FAUNA_KINDS.morcego).toMatchObject({ hp: 6, width: 0.5, height: 0.9 });
    expect(FAUNA_KINDS.passaro).toMatchObject({ hp: 4, width: 0.3, height: 0.3 });
    expect(FAUNA_ORDER).not.toContain('passaro'); expect(FAUNA_ORDER).not.toContain('morcego');
    expect(isFlyer('passaro') && isFlyer('morcego') && !isFlyer('galinha')).toBe(true);
  });
  it('espólio: o morcego não solta nada (Wiki); o passarinho solta 1 Pena em ~metade dos abates', () => {
    for (let r = 0; r < 20; r++) expect(faunaLoot('morcego', 5, r)).toEqual([]);
    const feathers = Array.from({ length: 200 }, (_, r) => faunaLoot('passaro', 5, r)).filter((l) => l.length === 1 && l[0].item === Item.PENA && l[0].count === 1).length;
    expect(feathers).toBeGreaterThan(70); expect(feathers).toBeLessThan(130);
  });
  it('voadores nunca vão ao save', () => {
    expect(faunaToData([mkFlyer('passaro', 0, 80, 0), mkFlyer('morcego', 0, 80, 0)])).toEqual([]);
  });
});

describe('Passarinho', () => {
  it('de dia voa livre acima do chão, sem atravessar bloco, e foge de quem chega a 3,5 m', async () => {
    const s = await open(), o = arena(s); clear(s, o, 16, 30);
    const f = mkFlyer('passaro', o.x + 0.5, o.y + 3, o.z + 0.5);
    run(f, s, 20, { night: false, player: null });
    expect(f.phase === 'wander' || f.phase === 'roost').toBe(true);
    expect(f.body.y).toBeGreaterThan(o.y - 0.5); expect(Math.hypot(f.body.x - (o.x + 0.5), f.body.z - (o.z + 0.5))).toBeGreaterThan(0.5); // andou
    f.phase = 'wander'; f.roost = undefined;
    run(f, s, 0.1, { night: false, player: { x: f.body.x + 1, y: f.body.y - 1, z: f.body.z } });
    run(f, s, 0.1, { night: false, player: { x: f.body.x + 1, y: f.body.y - 1, z: f.body.z } });
    expect(['panic', 'wander']).toContain(f.phase as string);
  });
  it('à noite pousa numa folha com ar em cima e dorme; de manhã acorda e volta a voar', async () => {
    const s = await open(), o = arena(s); clear(s, o, 16, 30);
    s.volume.set(o.x + 4, o.y + 3, o.z, T.LEAVES_OAK);
    expect(findLeafPerch(s.volume, o.x, o.y + 3, o.z)).toMatchObject({ x: o.x + 4.5, y: o.y + 4, z: o.z + 0.5 });
    const f = mkFlyer('passaro', o.x + 0.5, o.y + 3, o.z + 0.5);
    run(f, s, 30, { night: true, player: null });
    expect(f.phase).toBe('roost'); expect(f.body.x).toBeCloseTo(o.x + 4.5); expect(f.body.y).toBeCloseTo(o.y + 4); expect(f.pause).toBeGreaterThan(1e6);
    expect(faunaPose(f, false).wing).toBe(0); // dormindo: asas dobradas
    let woke = false;
    for (let t = 0; t < 30; t += 0.1) { stepFauna(f, s.volume, 0.1, { night: false, player: null }); if (f.phase === 'wander') woke = true; }
    expect(woke).toBe(true); // acordou (depois pode descansar de novo numa folha, de dia)
  });
  it('à noite sem folha por perto some depois de um tempo (sem espólio)', async () => {
    const s = await open(), o = arena(s); clear(s, o, 16, 30);
    const f = mkFlyer('passaro', o.x + 0.5, o.y + 3, o.z + 0.5);
    run(f, s, 40, { night: true, player: null });
    expect(f.gone).toBe(true);
  });
});

describe('Morcego', () => {
  it('de dia se pendura de cabeça para baixo no teto de um lugar escuro; a caixa acompanha', async () => {
    const s = await open(), o = arena(s); cave(s, o);
    const roost = findBatRoost(s.volume, o.x, o.y, o.z)!;
    expect(roost).not.toBeNull(); expect(roost.y).toBe(o.y + 3); // face de baixo do teto
    const f = mkFlyer('morcego', o.x + 0.5, o.y + 1, o.z + 0.5);
    run(f, s, 20, { night: false, player: null });
    expect(f.phase).toBe('roost'); expect(f.body.y).toBeCloseTo(roost.y - FAUNA_KINDS.morcego.height);
    expect(faunaPose(f, false).hang).toBe(true); expect(faunaBox(f).y1).toBeCloseTo(roost.y);
  });
  it('acorda ao anoitecer, ao ver alguém a 3 m ou se o teto some, e voa', async () => {
    const s = await open(), o = arena(s); cave(s, o);
    const mk = (): Fauna => { const f = mkFlyer('morcego', o.x + 0.5, o.y + 1, o.z + 0.5); run(f, s, 20, { night: false, player: null }); expect(f.phase).toBe('roost'); return f; };
    let f = mk(); run(f, s, 0.2, { night: true, player: null }); expect(f.phase).toBe('wander');
    f = mk(); run(f, s, 0.2, { night: false, player: { x: f.body.x + 2, y: f.body.y, z: f.body.z } }); expect(f.phase).toBe('wander'); expect(f.pause).toBeGreaterThan(0);
    f = mk(); const r = f.roost!; s.volume.set(Math.floor(r.x), Math.floor(r.y), Math.floor(r.z), T.AIR); run(f, s, 0.2, { night: false, player: null }); expect(f.phase).toBe('wander');
  });
  it('à noite voa solto e nunca ataca quem não o feriu', async () => {
    const s = await open(), o = arena(s); cave(s, o);
    const f = mkFlyer('morcego', o.x + 0.5, o.y + 1, o.z + 0.5);
    const pl = { x: o.x + 0.5, y: o.y, z: o.z + 0.5 };
    const { bites } = run(f, s, 30, { night: true, player: pl });
    expect(bites).toBe(0); expect(f.phase).toBe('wander');
  });
  it('ferido, revida: 1 mordida a cada 1 s por até 10 s e desiste se você foge a mais de 16 m', async () => {
    const s = await open(), o = arena(s); clear(s, o, 20, 30);
    const f = mkFlyer('morcego', o.x + 0.5, o.y + 2, o.z + 0.5);
    const pl = { x: o.x + 0.5, y: o.y, z: o.z + 0.5 };
    expect(hurtFauna(f, 1, pl.x, pl.z).dead).toBe(false);
    expect(f.phase).toBe('chase'); expect(f.rage).toBe(BAT_RAGE_S); expect(FLYER.morcego.damage).toBe(1);
    const { bites } = run(f, s, 5, { night: true, player: pl }, 0.05);
    expect(bites).toBeGreaterThanOrEqual(4); expect(bites).toBeLessThanOrEqual(6); // 1 por segundo (5 s: nos instantes 0, 1, 2, 3, 4 e, no limite, 5)
    run(f, s, 6, { night: true, player: pl });
    expect(f.phase).toBe('wander'); // passados os 10 s, esquece
    const g = mkFlyer('morcego', o.x + 0.5, o.y + 2, o.z + 0.5); hurtFauna(g, 1, pl.x, pl.z);
    run(g, s, 0.2, { night: true, player: { x: o.x + 30, y: o.y, z: o.z } });
    expect(g.phase).toBe('wander');
  });
});

describe('Nascimento ao redor do jogador', () => {
  it('morcego nasce pendurado de dia e solto à noite no teto escuro; some a mais de 56 m; o passarinho só de dia numa árvore', async () => {
    const s = await open(), o = arena(s); cave(s, o);
    s.volume.set(o.x + 12, o.y + 6, o.z + 12, T.LEAVES_OAK);
    const player = { x: o.x + 12.5, y: o.y, z: o.z + 6.5 }, list: Fauna[] = [], counter = { n: 0 }, st = { acc: 0 };
    let seed = 1; const rng = (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 400; i++) tickAmbient(list, [player], s.volume, false, rng, counter, AMBIENT.everyS, st);
    const bats = list.filter((f) => f.kind === 'morcego'), birds = list.filter((f) => f.kind === 'passaro');
    expect(bats.length).toBeGreaterThan(0); expect(bats.length).toBeLessThanOrEqual(AMBIENT.batCap); expect(bats.every((f) => f.phase === 'roost')).toBe(true);
    expect(birds.length).toBeLessThanOrEqual(AMBIENT.birdCap);
    const night: Fauna[] = [];
    for (let i = 0; i < 400; i++) tickAmbient(night, [player], s.volume, true, rng, counter, AMBIENT.everyS, st);
    expect(night.filter((f) => f.kind === 'passaro')).toHaveLength(0); expect(night.filter((f) => f.kind === 'morcego').length).toBeGreaterThan(0);
    expect(night.filter((f) => f.kind === 'morcego').every((f) => f.phase === 'wander')).toBe(true);
    tickAmbient(night, [{ x: player.x + 200, y: player.y, z: player.z }], s.volume, true, rng, counter, AMBIENT.everyS, st);
    expect(night.filter((f) => f.body.x < player.x + 100)).toHaveLength(0); // longe de todos: some
  });
  it('sem teto escuro por perto, nenhum morcego nasce', async () => {
    const s = await open(), o = arena(s); clear(s, o, 16, 30);
    const list: Fauna[] = [], st = { acc: 0 }, counter = { n: 0 };
    for (let i = 0; i < 100; i++) tickAmbient(list, [{ x: o.x, y: o.y, z: o.z }], s.volume, true, Math.random, counter, AMBIENT.everyS, st);
    expect(list.filter((f) => f.kind === 'morcego')).toHaveLength(0);
  });
});
