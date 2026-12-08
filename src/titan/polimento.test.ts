import { describe, expect, it } from 'vitest';
import { STICKY_CONE_DEG, stickyDir } from './aim';
import { newArrow } from './arrow';
import { tickArrows } from './combat';
import { faunaPose, newFauna } from './fauna';
import { grunhoPose, newGrunho } from './grunho';
import { Item } from './items';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { T } from './voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './orvalis/generator';

/** Grude de mira, clarão de dano e flecha recolhível (ADR 0192). */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
const box = (cx: number, cy: number, cz: number) => ({ x0: cx - 0.4, y0: cy - 0.5, z0: cz - 0.4, x1: cx + 0.4, y1: cy + 0.5, z1: cz + 0.4 });

describe('grude de mira', () => {
  const o = { x: 0, y: 0, z: 0 };
  it('segue o centro do alvo dentro do cone e ignora o que está fora dele ou longe', () => {
    expect(STICKY_CONE_DEG).toBe(3);
    const d = stickyDir(o, 1, 0, 0, [box(4, 0.1, 0)], 4.5)!; // ~1,4° fora do eixo
    expect(Math.hypot(...d)).toBeCloseTo(1); expect(d[1]).toBeGreaterThan(0);
    expect(stickyDir(o, 1, 0, 0, [box(4, 0.4, 0)], 4.5)).toBeNull(); // ~5,7°
    expect(stickyDir(o, 1, 0, 0, [box(6, 0, 0)], 4.5)).toBeNull(); // além do alcance
    expect(stickyDir(o, 1, 0, 0, [box(-3, 0, 0)], 4.5)).toBeNull(); // atrás
  });
  it('vence o alvo mais próximo do eixo', () => {
    const d = stickyDir(o, 1, 0, 0, [box(4, 0.15, 0), box(3, 0.02, 0)], 4.5)!;
    expect(d[1]).toBeLessThan(0.02);
  });
});

describe('clarão de dano', () => {
  it('a pose do animal e a do Grunho levam o clarão enquanto a pausa de dano dura', async () => {
    const f = newFauna({ id: 'f', kind: 'vaca', x: 0, y: 70, z: 0 }, 42); f.hurt = 0.05;
    expect(faunaPose(f, false).flash).toBeGreaterThan(0.5); f.hurt = 1; expect(faunaPose(f, false).flash).toBe(0);
    const g = newGrunho({ id: 'g', x: 0, y: 70, z: 0, campX: 0, campZ: 0 }, 42); g.hurt = 0.05;
    expect(grunhoPose(g, false).flash).toBeGreaterThan(0.5); g.hurt = 1; expect(grunhoPose(g, false).flash).toBe(0);
  });
});

describe('flecha recolhível', () => {
  it('a que crava em bloco vira item solto Flecha e dá para recolher; a que acerta mob some', async () => {
    const s = await open(); s.fauna.length = 0; s.grunhos.length = 0; s.creatures.length = 0;
    const x = Math.floor(s.body.x) + 20, y = 150, z = Math.floor(s.body.z);
    s.volume.set(x + 5, y, z, T.STONE);
    const a = newArrow('a', 'eu', x, y + 0.5, z + 0.5, 1, 0, 0, 1); a.vy = 0; s.arrows.push(a);
    tickArrows(s, 0.2);
    expect(s.arrows).toHaveLength(0);
    const drops = [...s.drops.values()].filter((d) => d.item === Item.FLECHA); expect(drops).toHaveLength(1);
    expect(drops[0]!.x).toBeLessThan(x + 5);
    // com um mob no caminho a flecha acerta e não deixa item
    const f = newFauna({ id: 'f', kind: 'vaca', x: x + 3, y, z }, 42); s.fauna.push(f);
    const b = newArrow('b', 'eu', x, f.body.y + 0.6, f.body.z, 1, 0, 0, 1); b.vy = 0; s.arrows.push(b);
    tickArrows(s, 0.2);
    expect([...s.drops.values()].filter((d) => d.item === Item.FLECHA)).toHaveLength(1);
  });
});
