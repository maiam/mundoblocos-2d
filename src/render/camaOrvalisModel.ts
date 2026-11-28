import type { ModelData } from './art/titan';
import { BED_HEIGHT } from '../titan/voxel';

/**
 * Modelo das camas do Orvalis (ADR 0153), gerado em código: uma caixa baixa de 1 × 2 células (o pé na origem e a cabeceira uma célula adiante, em +Z no giro 0; o giro vai na instância), com a arte do Drive reduzida a 32 px
 * no atlas `orvalis-camas.webp` (64 × 64: coluna = cor, linha 0 = topo com travesseiro e coberta, linha 1 = frente/lateral; `scripts/make-orvalis-camas.py`). O topo é esticado nas duas células (o travesseiro na cabeceira) e a lateral
 * vale para os quatro lados; a textura sai com `flipY = false` (v = 0 no alto da imagem). Altura = `BED_HEIGHT` (a mesma colisão da Cama de Junco).
 */
const TILE = 0.5; // cada tile ocupa metade do atlas
const EPS = 0.5 / 64; // meio texel de recuo nas bordas do tile

export function camaOrvalisModel(color: number): ModelData {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const x0 = -0.5, x1 = 0.5, z0 = -0.5, z1 = 1.5, y0 = 0, y1 = BED_HEIGHT;
  const tileUV = (row: number, u: number, v: number): [number, number] => [color * TILE + EPS + Math.min(Math.max(u, 0), 1) * (TILE - 2 * EPS), row * TILE + EPS + Math.min(Math.max(v, 0), 1) * (TILE - 2 * EPS)];
  const faces: Array<{ c: [number, number, number][]; n: [number, number, number]; row: number; uv: (x: number, y: number, z: number) => [number, number] }> = [
    { c: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0], row: 0, uv: (x, _y, z) => [x - x0, (z1 - z) / (z1 - z0)] }, // topo: travesseiro (alto da imagem) na cabeceira
    { c: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0], row: 1, uv: (x, _y, z) => [x - x0, (z - z0) / (z1 - z0)] },
    { c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], row: 1, uv: (x, y) => [x - x0, 1 - (y - y0) / (y1 - y0)] }, // cabeceira
    { c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], row: 1, uv: (x, y) => [x1 - x, 1 - (y - y0) / (y1 - y0)] }, // pé
    { c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], row: 1, uv: (_x, y, z) => [(z1 - z) / (z1 - z0), 1 - (y - y0) / (y1 - y0)] },
    { c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], row: 1, uv: (_x, y, z) => [(z - z0) / (z1 - z0), 1 - (y - y0) / (y1 - y0)] },
  ];
  for (const f of faces) {
    const base = pos.length / 3;
    for (const [x, y, z] of f.c) {
      pos.push(+x.toFixed(4), +y.toFixed(4), +z.toFixed(4)); nrm.push(...f.n);
      const [u, v] = f.uv(x, y, z), [tu, tv] = tileUV(f.row, u, v);
      uv.push(+tu.toFixed(5), +tv.toFixed(5));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}
