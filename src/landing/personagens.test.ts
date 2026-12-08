import { describe, expect, it } from 'vitest';
import { EYES, FRONT, indexOfPersonagem, PERSONAGENS } from './personagens';

describe('personagens (ADR 0183)', () => {
  it('são 6: 3 mulheres e 3 homens, ids e nomes únicos', () => {
    expect(PERSONAGENS).toHaveLength(6);
    expect(PERSONAGENS.filter((p) => p.genero === 'f')).toHaveLength(3);
    expect(PERSONAGENS.filter((p) => p.genero === 'm')).toHaveLength(3);
    expect(new Set(PERSONAGENS.map((p) => p.id)).size).toBe(6);
    expect(new Set(PERSONAGENS.map((p) => p.nome)).size).toBe(6);
    for (const p of PERSONAGENS) expect(p.nome).toMatch(/^[A-Z]+$/);
  });
  it('id desconhecido ou ausente cai no primeiro', () => {
    expect(indexOfPersonagem('heitor')).toBe(5);
    expect(indexOfPersonagem('zzz')).toBe(0);
    expect(indexOfPersonagem(null)).toBe(0);
  });
  it('as peças cabem na skin e no boneco de 16 × 32; os olhos ficam na cabeça', () => {
    for (const [sx, sy, w, h, dx, dy] of FRONT) { expect(sx + w).toBeLessThanOrEqual(64); expect(sy + h).toBeLessThanOrEqual(64); expect(dx + w).toBeLessThanOrEqual(16); expect(dy + h).toBeLessThanOrEqual(32); }
    for (const [x, y, w, h] of EYES) { expect(x).toBeGreaterThanOrEqual(4); expect(x + w).toBeLessThanOrEqual(12); expect(y + h).toBeLessThanOrEqual(8); }
  });
});
