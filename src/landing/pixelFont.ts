/** Fonte de bitmap 5 × 7 só com as letras da landing (O R V A L I S J G). Cada glifo = 7 linhas de 5 colunas ('#' = pixel). */
export const GLYPHS: Record<string, readonly string[]> = {
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
};
/** Máscara (largura, altura, pixels acesos) de um texto, letras separadas por 1 coluna. */
export function textMask(text: string): { w: number; h: number; on: boolean[] } {
  const w = text.length * 6 - 1, h = 7, on = new Array<boolean>(w * h).fill(false);
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) return;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y][x] === '#') on[y * w + i * 6 + x] = true;
  });
  return { w, h, on };
}
