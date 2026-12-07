import { describe, expect, it } from 'vitest';
import { TitanGenerator } from './generator';
import { meshSection } from './mesher';
import { TitanVolume } from './volume';
import { T } from './voxel';

/** Folhas com 30 % de furos (ADR 0174): a malha desenha a face entre folha e folha (e a do cubo ao lado de uma folha), senão o furo mostraria o vazio atrás da copa. */
describe('malha das folhas', () => {
  const quads = (v: TitanVolume): number => (meshSection(v, 0, 13, 0).opaque?.idx.length ?? 0) / 6; // y 150 → seção 13
  it('duas folhas lado a lado mostram todas as 12 faces; dois cubos comuns escondem as 2 que se encostam', () => {
    const a = new TitanVolume(new TitanGenerator(42)); a.place(5, 150, 5, T.LEAVES_OAK); a.place(6, 150, 5, T.LEAVES_OAK);
    const b = new TitanVolume(new TitanGenerator(42)); b.place(5, 150, 5, T.SAND); b.place(6, 150, 5, T.SAND);
    expect(quads(a)).toBe(12); expect(quads(b)).toBe(10);
  });
  it('o cubo comum ao lado de uma folha mostra a face voltada para ela; a folha ao lado do cubo a esconde', () => {
    const v = new TitanVolume(new TitanGenerator(42)); v.place(5, 150, 5, T.SAND); v.place(6, 150, 5, T.LEAVES_BIRCH);
    expect(quads(v)).toBe(11); // 6 da folha − 1 escondida pelo cubo + 6 do cubo
  });
});
