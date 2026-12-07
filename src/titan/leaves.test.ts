import { describe, expect, it } from 'vitest';
import { TitanVolume } from './volume';
import { OrvalisGenerator } from './orvalis/generator';
import { isLeaves, isLog, T } from './voxel';
import { LEAF_RANGE, isGeneratedLeaf, leafDistance, tickLeaves } from './leaves';
import { toolAdvantage, blockToolOf } from './breaking';
import { Item } from './items';

/** Acha uma árvore do gerador: uma tora com folha encostada. */
function findTree(v: TitanVolume): { lx: number; ly: number; lz: number; leaf: [number, number, number] } {
  for (let x = -60; x < 60; x++) for (let z = -60; z < 60; z++) for (let y = 62; y < 100; y++) {
    if (!isLog(v.get(x, y, z))) continue;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]] as const) if (isLeaves(v.get(x + dx, y + dy, z + dz))) return { lx: x, ly: y, lz: z, leaf: [x + dx, y + dy, z + dz] };
  }
  throw new Error('sem árvore');
}

describe('decaimento das folhas (ADR 0167)', () => {
  const mk = (): TitanVolume => new TitanVolume(new OrvalisGenerator(42));

  it('folha gerada encostada na tora está a 1 e sobrevive ao sorteio', () => {
    const v = mk(), t = findTree(v);
    expect(leafDistance(v, ...t.leaf)).toBeLessThanOrEqual(LEAF_RANGE);
    for (let i = 0; i < 50; i++) tickLeaves(v, 600, () => 0);
    expect(isLeaves(v.get(...t.leaf))).toBe(true);
  });

  it('cortar todas as toras da árvore faz as folhas sumirem (sorteio forçado), e só elas', () => {
    const v = mk(), t = findTree(v);
    // tira todas as toras num raio da árvore
    const logs: Array<[number, number, number]> = [];
    for (let x = t.lx - 6; x <= t.lx + 6; x++) for (let z = t.lz - 6; z <= t.lz + 6; z++) for (let y = t.ly - 8; y <= t.ly + 14; y++) if (isLog(v.get(x, y, z))) logs.push([x, y, z]);
    for (const l of logs) v.set(...l, T.AIR);
    const leaves: Array<[number, number, number]> = [];
    for (let x = t.lx - 6; x <= t.lx + 6; x++) for (let z = t.lz - 6; z <= t.lz + 6; z++) for (let y = t.ly - 8; y <= t.ly + 14; y++) if (isLeaves(v.get(x, y, z))) leaves.push([x, y, z]);
    expect(leaves.length).toBeGreaterThan(0);
    expect(isGeneratedLeaf(v, ...leaves[0])).toBe(true);
    for (let i = 0; i < 40; i++) tickLeaves(v, 100000, () => 0); // todos sorteiam
    expect(leaves.filter(l => isLeaves(v.get(...l))).length).toBe(0);
    expect(v.get(t.lx, t.ly - 2, t.lz)).not.toBe(T.LEAVES_OAK);
  });

  it('sem sorteio (rng alto) a folha sem tora ainda não some', () => {
    const v = mk(), t = findTree(v);
    for (let x = t.lx - 6; x <= t.lx + 6; x++) for (let z = t.lz - 6; z <= t.lz + 6; z++) for (let y = t.ly - 8; y <= t.ly + 14; y++) if (isLog(v.get(x, y, z))) v.set(x, y, z, T.AIR);
    tickLeaves(v, 0.05, () => 0.999);
    expect(isLeaves(v.get(...t.leaf))).toBe(true);
  });

  it('folha posta pelo jogador nunca decai', () => {
    const v = mk(), a = v.gen.arrival;
    const x = Math.floor(a.x) + 3, y = a.y + 6, z = Math.floor(a.z);
    expect(v.set(x, y, z, T.LEAVES_OAK)).toBe(true);
    expect(isGeneratedLeaf(v, x, y, z)).toBe(false);
    for (let i = 0; i < 20; i++) tickLeaves(v, 100000, () => 0);
    expect(v.get(x, y, z)).toBe(T.LEAVES_OAK);
  });

  it('a distância passa só por folhas: tora a 6 folhas serve, a 7 não', () => {
    const v = mk(), a = v.gen.arrival;
    const x0 = Math.floor(a.x) + 5, y = a.y + 40, z = Math.floor(a.z);
    for (let i = 0; i <= 8; i++) v.set(x0 + i, y, z, T.AIR);
    v.set(x0, y, z, T.LOG_OAK);
    for (let i = 1; i <= 7; i++) v.set(x0 + i, y, z, T.LEAVES_OAK);
    expect(leafDistance(v, x0 + 6, y, z)).toBe(6);
    expect(leafDistance(v, x0 + 7, y, z)).toBe(LEAF_RANGE + 1);
  });

  it('enxada é a ferramenta certa das folhas, com a vantagem da pedra', () => {
    expect(blockToolOf(T.LEAVES_OAK)).toBe('hoe');
    expect(toolAdvantage(Item.ENXADA_MADEIRA, T.LEAVES_BIRCH)).toBe('wood');
    expect(toolAdvantage(Item.ENXADA_PEDRA, T.LEAVES_CHERRY)).toBe('rock');
    expect(toolAdvantage(Item.PA_PEDRA, T.LEAVES_OAK)).toBeNull();
  });
});
