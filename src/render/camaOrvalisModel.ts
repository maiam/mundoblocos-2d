import type { ModelData } from './art/titan';
import { BED_HEIGHT } from '../titan/voxel';

/**
 * Modelo das camas do Orvalis (ADR 0153, arte v2 no ADR 0185), gerado em código: uma caixa baixa de 1 × 2 células (o pé na origem e a cabeceira uma célula adiante, em +Z no giro 0; o giro vai na instância).
 * Atlas `orvalis-camas.webp` de 64 × 144 por `scripts/make-orvalis-cama.py`: coluna = cor do colchão (32 px), linha = madeira do estrado (48 px); em cada célula há um retângulo por face
 * (topo 16 × 32 com o travesseiro na cabeceira, lado 32 × 8, cabeceira 16 × 8, pé 16 × 8), então nenhuma arte é esticada em face de outra proporção. `flipY = false` (v = 0 no alto da imagem).
 * Altura = `BED_HEIGHT` (a mesma colisão da Cama de Junco). Só o carvalho (linha 0) tem bloco e item hoje; cerejeira e bétula esperam aprovação (ADR 0116).
 */
const AW = 64, AH = 144, CW = 32, CH = 48;
type Rect = [number, number, number, number]; // x, y, largura, altura em pixels, dentro da célula
const R_TOPO: Rect = [0, 0, 16, 32], R_LADO: Rect = [0, 32, 32, 8], R_CAB: Rect = [0, 40, 16, 8], R_PE: Rect = [16, 40, 16, 8];
export const BED_WOODS = 3;

export function camaOrvalisModel(color: number, wood = 0): ModelData {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const x0 = -0.5, x1 = 0.5, z0 = -0.5, z1 = 1.5, y0 = 0, y1 = BED_HEIGHT;
  const tileUV = (r: Rect, u: number, v: number): [number, number] => [(color * CW + r[0] + 0.5 + Math.min(Math.max(u, 0), 1) * (r[2] - 1)) / AW, (wood * CH + r[1] + 0.5 + Math.min(Math.max(v, 0), 1) * (r[3] - 1)) / AH];
  const faces: Array<{ c: [number, number, number][]; n: [number, number, number]; r: Rect; uv: (x: number, y: number, z: number) => [number, number] }> = [
    { c: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0], r: R_TOPO, uv: (x, _y, z) => [x - x0, (z1 - z) / (z1 - z0)] }, // topo: travesseiro (alto da imagem) na cabeceira
    { c: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0], r: R_CAB, uv: (x, _y, z) => [x - x0, (z - z0) / (z1 - z0)] },
    { c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], r: R_CAB, uv: (x, y) => [x - x0, 1 - (y - y0) / (y1 - y0)] }, // cabeceira
    { c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], r: R_PE, uv: (x, y) => [x1 - x, 1 - (y - y0) / (y1 - y0)] }, // pé
    { c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], r: R_LADO, uv: (_x, y, z) => [(z1 - z) / (z1 - z0), 1 - (y - y0) / (y1 - y0)] },
    { c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], r: R_LADO, uv: (_x, y, z) => [(z - z0) / (z1 - z0), 1 - (y - y0) / (y1 - y0)] },
  ];
  for (const f of faces) {
    const base = pos.length / 3;
    for (const [x, y, z] of f.c) {
      pos.push(+x.toFixed(4), +y.toFixed(4), +z.toFixed(4)); nrm.push(...f.n);
      const [u, v] = f.uv(x, y, z), [tu, tv] = tileUV(f.r, u, v);
      uv.push(+tu.toFixed(5), +tv.toFixed(5));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}
