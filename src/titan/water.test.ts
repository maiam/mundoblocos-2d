import { describe, expect, it } from 'vitest';
import { placeFromSlot } from './actions';
import { Item } from './items';
import { MemoryTitanStorage } from './save';
import { openSession, type TitanSession } from './session';
import { FLOW_RANGE, FLOW_STEP_S, liquidHeight, tickWater } from './water';
import { T } from './voxel';
import { OrvalisGenerator, ORVALIS_GENERATOR_VERSION, orvalisGeneratorFor } from './orvalis/generator';

/** Fluxo da água (ADR 0218): alcance 7, queda, secar, balde só na fonte, lavar tocha, fora do save. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
const Y = 150, X = 50, Z = 50;
/** Chão de rocha de 21 × 21 em Y − 1 e ar até Y + 6. */
function platform(s: TitanSession): void {
  for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) { s.volume.set(X + dx, Y - 1, Z + dz, T.DARK_ROCK); for (let dy = 0; dy <= 6; dy++) s.volume.set(X + dx, Y + dy, Z + dz, T.AIR); }
}
const run = (s: TitanSession, sec: number): void => { for (let t = 0; t < sec; t += 1) tickWater(s.volume, 1); };
const lvl = (s: TitanSession, dx: number, dz: number, dy = 0): number => (s.volume.get(X + dx, Y + dy, Z + dz) === T.LAKE ? s.volume.flow.get(`${X + dx},${Y + dy},${Z + dz}`) ?? 8 : 0);

describe('fluxo da água', () => {
  it('a fonte espalha até 7 blocos, com nível caindo, e para', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    expect(FLOW_RANGE).toBe(7); expect(FLOW_STEP_S).toBe(0.25);
    expect(lvl(s, 0, 0)).toBe(8); expect(lvl(s, 1, 0)).toBe(7); expect(lvl(s, 7, 0)).toBe(1); expect(lvl(s, 8, 0)).toBe(0);
    expect(lvl(s, 3, 3)).toBe(2); // distância de táxi 6 → nível 8 − 6
    expect(lvl(s, 0, -7)).toBe(1); expect(lvl(s, 0, -8)).toBe(0);
  });

  it('cai até o apoio e espalha de novo ao pousar', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y + 3, Z, T.LAKE);
    run(s, 30);
    for (let dy = 0; dy < 3; dy++) expect(lvl(s, 0, 0, dy)).toBe(8);
    expect(lvl(s, 1, 0, 0)).toBe(7); expect(lvl(s, 7, 0, 0)).toBe(1);
    expect(lvl(s, 1, 0, 3)).toBe(0); // a fonte no alto não espalha de lado: a água cai
  });

  it('parede sólida barra o fluxo', async () => {
    const s = await open(); platform(s);
    for (let dz = -10; dz <= 10; dz++) for (let dy = 0; dy <= 6; dy++) s.volume.set(X + 2, Y + dy, Z + dz, T.DARK_ROCK);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    expect(lvl(s, 1, 0)).toBe(7); expect(lvl(s, 2, 0)).toBe(0); expect(lvl(s, 3, 0)).toBe(0);
  });

  it('retirar a fonte seca o fluxo', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    expect(lvl(s, 5, 0)).toBe(3);
    s.volume.set(X, Y, Z, T.AIR);
    run(s, 120);
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) expect(lvl(s, dx, dz)).toBe(0);
    expect(s.volume.flow.size).toBe(0);
  });

  it('a água em fluxo não vai ao save; a fonte sim', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    const ids = s.volume.dirtyChunks().flatMap((c) => c.edits.map(([, id]) => id));
    expect(ids.filter((i) => i === T.LAKE).length).toBe(1);
    expect(s.volume.waterSeedsFromEdits().length).toBeGreaterThan(20); // aqui o fluxo ainda está nas edições em memória; o arquivo é que o filtra
  });

  it('balde: não recolhe água que corre; recolhe a fonte; despejar no fluxo faz fonte', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    s.inventory.add(Item.BALDE_MADEIRA, 1); s.selected = [...Array(9).keys()].find((k) => s.inventory.get(k)?.item === Item.BALDE_MADEIRA)!;
    expect(placeFromSlot(s, { x: X + 3, y: Y, z: Z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(false); // fluxo
    expect(placeFromSlot(s, { x: X, y: Y, z: Z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(true); // fonte
    expect(s.inventory.get(s.selected)?.item).toBe(Item.BALDE_MADEIRA_CHEIO);
    expect(placeFromSlot(s, { x: X + 3, y: Y, z: Z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(true); // despeja no fluxo: vira fonte
    expect(s.volume.flow.has(`${X + 3},${Y},${Z}`)).toBe(false);
    expect(s.volume.get(X + 3, Y, Z)).toBe(T.LAKE);
  });

  it('despeja em qualquer altura (sem o limite do lago)', async () => {
    const s = await open(); platform(s);
    s.inventory.add(Item.BALDE_MADEIRA_CHEIO, 1); s.selected = [...Array(9).keys()].find((k) => s.inventory.get(k)?.item === Item.BALDE_MADEIRA_CHEIO)!;
    expect(placeFromSlot(s, { x: X, y: Y - 1, z: Z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(true);
    expect(s.volume.get(X, Y, Z)).toBe(T.LAKE);
  });

  it('a água leva a tocha como item', async () => {
    const s = await open(); platform(s);
    s.volume.set(X + 2, Y, Z, T.TORCH);
    s.volume.set(X, Y, Z, T.LAKE);
    const washed: number[] = [];
    for (let t = 0; t < 20; t++) tickWater(s.volume, 1, { washed: (_x, _y, _z, id) => washed.push(id) });
    expect(washed).toEqual([T.TORCH]);
    expect(s.volume.get(X + 2, Y, Z)).toBe(T.LAKE);
  });
});

describe('fonte infinita (ADR 0218)', () => {
  it('duas fontes com um espaço entre elas fazem fonte no meio; uma só, não', async () => {
    const s = await open(); platform(s);
    s.volume.set(X - 1, Y, Z, T.LAKE); s.volume.set(X + 1, Y, Z, T.LAKE);
    run(s, 10);
    expect(s.volume.get(X, Y, Z)).toBe(T.LAKE); expect(s.volume.flow.has(`${X},${Y},${Z}`)).toBe(false);
    const t = await open(); platform(t);
    t.volume.set(X, Y, Z, T.LAKE); run(t, 10);
    expect(t.volume.flow.has(`${X + 1},${Y},${Z}`)).toBe(true);
  });

  it('o buraco no lago se refaz como fonte; sem apoio não vira fonte', async () => {
    const s = await open(); platform(s);
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) s.volume.set(X + dx, Y, Z + dz, T.LAKE);
    s.volume.set(X, Y, Z, T.LAKE); run(s, 5);
    s.volume.set(X, Y, Z, T.AIR); run(s, 10); // como recolher a água com o balde
    expect(s.volume.get(X, Y, Z)).toBe(T.LAKE); expect(s.volume.flow.has(`${X},${Y},${Z}`)).toBe(false);
    const t = await open(); platform(t);
    t.volume.set(X - 1, Y + 2, Z, T.LAKE); t.volume.set(X + 1, Y + 2, Z, T.LAKE); run(t, 10);
    expect(t.volume.flow.has(`${X},${Y + 2},${Z}`) || t.volume.get(X, Y + 2, Z) !== T.LAKE).toBe(true); // no ar: nenhuma fonte nasce
  });

  it('altura visual: fonte 100 %, −10 % por passo, queda 100 % (ADR 0234)', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    const h = (dx: number): number => liquidHeight(s.volume, X + dx, Y, Z);
    expect(h(0)).toBe(1); expect(h(1)).toBeCloseTo(0.9, 6); expect(h(2)).toBeCloseTo(0.8, 6); expect(h(7)).toBeCloseTo(0.3, 6); expect(h(8)).toBe(0);
    const t = await open(); platform(t);
    t.volume.set(X, Y + 2, Z, T.LAKE); run(t, 30);
    expect(liquidHeight(t.volume, X, Y + 1, Z)).toBe(1); // coluna que cai
    expect(liquidHeight(t.volume, X + 1, Y, Z)).toBeCloseTo(0.9, 6);
  });

  it('retirar a fonte faz o fluxo dela sumir de uma vez; fluxo de outra fonte fica (ADR 0234)', async () => {
    const s = await open(); platform(s);
    s.volume.set(X, Y, Z, T.LAKE);
    run(s, 30);
    expect(s.volume.flow.size).toBeGreaterThan(20);
    s.volume.set(X, Y, Z, T.AIR);
    tickWater(s.volume, 0.5); // um passo (2 fatias de 0,25 s)
    tickWater(s.volume, 0.5);
    expect(s.volume.flow.size).toBe(0);
    for (let dx = -8; dx <= 8; dx++) expect(s.volume.get(X + dx, Y, Z)).toBe(T.AIR);
    const t = await open(); platform(t);
    t.volume.set(X, Y, Z, T.LAKE); t.volume.set(X + 8, Y, Z, T.LAKE); // 2ª fonte a 8 blocos: sobreposição do fluxo
    run(t, 30);
    t.volume.set(X, Y, Z, T.AIR); run(t, 3);
    expect(t.volume.get(X + 8, Y, Z)).toBe(T.LAKE); // ainda alimentada pela outra
    expect(t.volume.get(X - 5, Y, Z)).toBe(T.AIR); // fora do alcance da outra: secou
  });
});
