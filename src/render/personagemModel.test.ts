import { describe, expect, it } from 'vitest';
import { AVATAR_HEIGHT, PARTS, partData, PX } from './personagemModel';
import { PERSONAGENS } from '../landing/personagens';

describe('corpo do personagem (ADR 0184)', () => {
  it('as 6 peças somam 32 px de altura (pés em 0, topo da cabeça em 32)', () => {
    let top = 0;
    for (const p of PARTS) { const d = partData(p, 0); const ys = d.pos.filter((_, i) => i % 3 === 1); top = Math.max(top, p.y * PX + Math.max(...ys)); expect(p.y * PX + Math.min(...ys)).toBeGreaterThanOrEqual(-1e-9); }
    expect(top).toBeCloseTo(AVATAR_HEIGHT, 6);
  });
  it('4 vértices por face, 6 faces, UVs dentro do atlas e cada personagem em sua faixa de 64 px', () => {
    for (let s = 0; s < PERSONAGENS.length; s++) for (const p of PARTS) {
      const d = partData(p, s);
      expect(d.pos).toHaveLength(24 * 3); expect(d.uv).toHaveLength(24 * 2); expect(d.idx).toHaveLength(36);
      for (let i = 0; i < d.uv.length; i += 2) {
        expect(d.uv[i]).toBeGreaterThanOrEqual(0); expect(d.uv[i]).toBeLessThanOrEqual(1);
        const row = (1 - d.uv[i + 1]) * PERSONAGENS.length; // posição em faixas de skin: deve ficar entre s e s + 1
        expect(row).toBeGreaterThanOrEqual(s - 1e-9); expect(row).toBeLessThanOrEqual(s + 1 + 1e-9);
      }
    }
  });
  it('a frente da cabeça (−Z) usa o retângulo (8, 8, 8, 8) da skin e a direita do personagem é +X', () => {
    const head = PARTS[0], d = partData(head, 0);
    const front = d.pos.slice(5 * 12, 6 * 12); // sexta face = frente
    for (let i = 2; i < 12; i += 3) expect(front[i]).toBeCloseTo(-4 * PX, 9);
    const uv = d.uv.slice(5 * 8, 6 * 8);
    expect(uv[0]).toBeCloseTo(8 / 64, 9); expect(uv[2]).toBeCloseTo(16 / 64, 9);
    expect(PARTS.find((p) => p.name === 'armR')!.x).toBeGreaterThan(0);
  });
});
