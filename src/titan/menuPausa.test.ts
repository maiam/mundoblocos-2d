import { describe, expect, it } from 'vitest';
// @ts-expect-error — o tsconfig não tem os tipos de node; o Vitest roda em node e o `?raw` do CSS sai vazio
import { readFileSync } from 'node:fs';

const css: string = readFileSync('src/titan/titan.css', 'utf8');

describe('menu de configuração com a tela de pausa aberta (ADR 0197)', () => {
  it('a pausa cobre a tela (z-index 10) e o menu do canto sobe acima dela enquanto ela estiver visível', () => {
    expect(css).toMatch(/\.titan-start \{[^}]*z-index: 10;/);
    expect(css).toMatch(/\.titan-ui:has\(\.titan-start:not\(\[hidden\]\)\) \.titan-menu \{ z-index: 11; \}/);
  });
  it('sem a pausa o menu não ganha z-index próprio (não cobre a bolsa nem o painel)', () => {
    expect(css).not.toMatch(/\n\.titan-menu \{[^}]*z-index/);
  });
});
