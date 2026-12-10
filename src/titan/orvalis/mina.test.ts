import { describe, expect, it } from 'vitest';
import { isSolid, T, isTorch, isWallTorch } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';
import { buildMine, MINE } from './mina';
import { COSTA_PLAN } from './costaData';

/** Entrada da mina (ADR 0247, Costa v118): túnel de 5 × 4 do portal à antecâmara, piso de terra batida, tochas, sem árvore nem gruta. */
const SEEDS = [1, 42, 99, 2026];
const gen = (seed: number, v = COSTA_GENERATOR_VERSION): CostaGenerator => orvalisGeneratorFor(seed, v) as CostaGenerator;

describe('geometria da mina (pura)', () => {
  const m = buildMine(80);
  it('o piso desce 1 bloco a cada `run` e a antecâmara é plana', () => {
    expect(m.floorAt(MINE.zMouth)).toBe(80);
    expect(m.floorAt(MINE.zMouth - 2)).toBe(79);
    expect(m.floorAt(MINE.zRampEnd)).toBe(70);
    expect(m.floorAt(MINE.chamber.z0)).toBe(70);
    for (let z = MINE.zMouth; z > MINE.zRampEnd; z--) expect(m.floorAt(z) - m.floorAt(z - 1)).toBeLessThanOrEqual(1); // degrau de no máximo 1
  });
  it('as tochas ficam coladas na parede, a 2 blocos do piso, e dentro do ar escavado', () => {
    expect(m.torches.length).toBeGreaterThanOrEqual(7);
    for (const t of m.torches) { expect(isWallTorch(t.id)).toBe(true); expect(m.carved(t.x, t.y, t.z)).toBe(true); expect(m.blockAt(t.x, t.y, t.z)).toBe(t.id); }
  });
});

describe('a mina no gerador da Costa v118', () => {
  it('v117 não tem mina: as mesmas células são terreno natural', () => {
    const g = gen(42, 117), m = buildMine(g.column(7, MINE.zMouth).top);
    const y = m.floorAt(-20) + 1;
    expect(g.blockAt(7, y, -20)).not.toBe(T.AIR);
  });
  for (const seed of SEEDS) it(`seed ${seed}: o túnel é percorrível da boca até a antecâmara (v118; a v119 a liga à escada da caverna)`, () => {
    const g = gen(seed, 118), top = g.column(7, MINE.zMouth).top, m = buildMine(top);
    // caminha pelo piso: a cada Z, 4 blocos livres sobre piso sólido (terra batida), em todo X do túnel
    for (let z = MINE.zMouth; z >= MINE.zRampEnd; z--) for (let x = MINE.x0; x <= MINE.x1; x++) {
      const f = m.floorAt(z);
      expect(isSolid(g.blockAt(x, f - 1, z)), `piso ${x},${f - 1},${z}`).toBe(true);
      for (let y = f; y < f + MINE.height; y++) { const b = g.blockAt(x, y, z); expect(!isSolid(b) || isTorch(b) || isWallTorch(b) ? true : false, `livre ${x},${y},${z}`).toBe(true); }
    }
    expect(g.blockAt(7, m.floorAt(MINE.zRampEnd) - 1, -36)).toBe(T.STONE_SMOOTH); // piso da antecâmara
    expect(g.blockAt(MINE.x0 - 1, m.floorAt(MINE.portalZ[0]) + 1, MINE.portalZ[0])).toBe(T.STONE_BRICK); // pilar do portal
    expect(g.blockAt(7, m.floorAt(MINE.portalZ[0]) + MINE.height, MINE.portalZ[0])).toBe(T.STONE_BRICK); // verga
  });
  it('as tochas da mina saem em `lights` junto com as das casas, e o bloco existe na célula', () => {
    const g = gen(42), l = g.lights!;
    expect(l.length).toBeGreaterThan(8);
    const m = buildMine(g.column(7, MINE.zMouth).top);
    for (const t of m.torches) { expect(l.some((e) => e.x === t.x && e.y === t.y && e.z === t.z && e.id === t.id)).toBe(true); expect(g.blockAt(t.x, t.y, t.z)).toBe(t.id); }
    expect(gen(42, 118).lights!.length).toBe(gen(42, 117).lights!.length + m.torches.length); // (a v119 soma ainda as da caverna)
  });
  for (const seed of SEEDS) it(`seed ${seed}: sem árvore nem gruta na área da mina, e a trilha é de terra batida`, () => {
    const g = gen(seed), m = buildMine(g.column(7, MINE.zMouth).top);
    for (const [tx, tz] of COSTA_PLAN.arvores) if (m.inArea(tx, tz)) expect(g.blockAt(tx, g.column(tx, tz).top + 1, tz)).not.toBe(T.LOG_OAK);
    for (const gr of g.grutas) expect(m.inArea(gr.x, gr.z, 0)).toBe(false);
    expect(g.column(7, -5).surface).toBe(T.PATH);
  });
  it('o mapa fora da área da mina não mudou (comparação com a v117)', () => {
    const a = gen(128064, 117), b = gen(128064, 118);
    let diff = 0;
    // só o que está longe da mina e da gruta (o túnel da gruta contorna a mina)
    for (let z = -50; z <= 40; z += 3) for (let x = -20; x <= 40; x += 3) {
      if (!(x >= 18 || z >= -6) || (x >= 3 && x <= 11 && z >= -9 && z <= -1)) continue;
      for (let y = 60; y <= 100; y += 4) if (a.blockAt(x, y, z) !== b.blockAt(x, y, z)) diff++;
    }
    expect(diff).toBe(0);
    expect(b.grutas.map((g) => [g.x, g.y, g.z])).toEqual(a.grutas.map((g) => [g.x, g.y, g.z])); // a gruta da sala 102 fica no mesmo lugar (só o túnel dela contorna a mina)
  });
});
