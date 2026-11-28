import { describe, expect, it } from 'vitest';
import grunhoModelos from '../../render/art/grunho-modelos.json';
import { spriteMesh, type GrunhoModels } from '../../render/grunhoView';
import { Item } from '../items';

/** Modelo do Grunho Guardião (ADR 0151): malha das peças do pacote + a clava do jogo em sprite extrudado. */
const M = grunhoModelos as unknown as GrunhoModels;
const parts = M.mobs.grunho.parts;

describe('modelo do Grunho (corpo Guardião)', () => {
  it('juntas que grunhoPose move, hierarquia e atlas de 256 × 512', () => {
    expect(M.textureSize).toEqual([256, 512]);
    const ids = new Set(parts.map((p) => p.id));
    for (const id of ['corpo', 'perna_e', 'perna_d', 'braco_e', 'braco_d', 'cabeca', 'clava']) expect(ids.has(id)).toBe(true);
    for (const p of parts) { expect(p.parent === null || ids.has(p.parent)).toBe(true); if (!p.sprite) { expect(p.idx.length % 3).toBe(0); expect(p.uv.length / 2).toBe(p.pos.length / 3); } }
    expect(parts.find((p) => p.id === 'clava')?.parent).toBe('braco_d');
  });

  it('as UVs das peças ficam dentro do atlas', () => {
    for (const p of parts) for (let i = 0; i < p.uv.length; i += 2) { expect(p.uv[i]).toBeGreaterThanOrEqual(0); expect(p.uv[i]).toBeLessThanOrEqual(1); expect(p.uv[i + 1]).toBeGreaterThanOrEqual(0); expect(p.uv[i + 1]).toBeLessThanOrEqual(1); }
  });

  it('a clava é o ícone do item 177 extrudado: cabo na origem, aponta para a frente (−Z) e para cima, UVs no retângulo do ícone no atlas', () => {
    const s = parts.find((p) => p.id === 'clava')!.sprite!;
    expect(s.item).toBe(Item.CLAVA_MADEIRA);
    const m = spriteMesh(s, M.textureSize);
    const xs = m.pos.filter((_, i) => i % 3 === 0), ys = m.pos.filter((_, i) => i % 3 === 1), zs = m.pos.filter((_, i) => i % 3 === 2);
    expect(Math.min(...ys)).toBeCloseTo(0, 1); expect(Math.max(...ys)).toBeGreaterThan(6); expect(Math.min(...zs)).toBeLessThan(-6); expect(Math.max(...zs)).toBeLessThan(0.5); // a frente é −Z
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.75, 1); // espessura de 1/16 do lado (0,75 px de 12)
    const [rx, ry, rw, rh] = s.rectPx;
    for (let i = 0; i < m.uv.length; i += 2) { const px = m.uv[i] * 256, py = (1 - m.uv[i + 1]) * 512; expect(px).toBeGreaterThanOrEqual(rx - 1e-6); expect(px).toBeLessThanOrEqual(rx + rw + 1e-6); expect(py).toBeGreaterThanOrEqual(ry - 1e-6); expect(py).toBeLessThanOrEqual(ry + rh + 1e-6); }
  });
});
