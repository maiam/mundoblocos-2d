import { describe, expect, it } from 'vitest';
import { PLAY_URL, shouldShowLanding } from './gate';
import { resolveWorldId } from '../titan/worldId';

describe('landing (ADR 0182)', () => {
  it('aparece só na raiz limpa', () => {
    expect(shouldShowLanding('')).toBe(true);
    expect(shouldShowLanding('?')).toBe(true);
    expect(shouldShowLanding('?seed=42')).toBe(false);
    expect(shouldShowLanding('?mundo=titan')).toBe(false);
    expect(shouldShowLanding('?mundo=orvalis3d')).toBe(false);
  });
  it('não aparece em build de mundo fixo (artefato)', () => {
    expect(shouldShowLanding('', 'orvalis3d')).toBe(false);
  });
  it('o botão Jogar leva ao Orvalis 3D e a página seguinte não mostra a landing', () => {
    expect(resolveWorldId(PLAY_URL)).toBe('orvalis3d');
    expect(shouldShowLanding(PLAY_URL)).toBe(false);
  });
});

import { GLYPHS, textMask } from './pixelFont';
describe('fonte de bitmap da landing', () => {
  it('todo glifo tem 7 linhas de 5 colunas e a máscara tem a largura esperada', () => {
    for (const g of Object.values(GLYPHS)) { expect(g).toHaveLength(7); for (const l of g) expect(l).toHaveLength(5); }
    const m = textMask('ORVALIS');
    expect(m.w).toBe(41); expect(m.h).toBe(7); expect(m.on).toHaveLength(41 * 7);
    expect(m.on.some(Boolean)).toBe(true);
  });
});
