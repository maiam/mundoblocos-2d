import type { ModelData } from './art/titan';
import { ORVALIS_CHEST_BODY, ORVALIS_CHEST_HEIGHT, ORVALIS_CHEST_WIDTH } from '../titan/voxel';

/**
 * Modelo do Baú de Carvalho do Orvalis (ADR 0173, que refaz o da ADR 0158), gerado em código: **duas caixas** de base de 1 × 1 (o cubo inteiro; a frente em +Z no giro 0, o giro vai na instância) — o corpo com 70 % da
 * altura (`ORVALIS_CHEST_BODY`) e a tampa com os 30 % de cima. A tampa é uma malha à parte, com a dobradiça atrás, em −Z, na base da tampa (`pivot`; as posições da tampa são relativas ao pivô, como no baú do Titã) —
 * o renderer a gira como `bauTampa` (ADR 0093). Arte: `orvalis-bau.webp` (80 × 16, `scripts/make-orvalis-bau.py`): 5 tiles de 16 × 16 — 0 frente (a tampa nas 5 linhas de cima, o corpo nas 11 de baixo),
 * 1 lado, 2 topo da tampa, 3 fundo, 4 interior. **Interior (ADR 0175):** o corpo tem tampo (o piso, em y = BASE) e a tampa tem a face de baixo, ambos no tile 4: com a tampa girada o baú não fica vazado. A textura sai com `flipY = false` (v = 0 no alto) e a divisão da frente e do lado cai na linha 5 de 16.
 */
const W = ORVALIS_CHEST_WIDTH, H = ORVALIS_CHEST_HEIGHT, BASE = ORVALIS_CHEST_BODY * H, LID_LINES = 5 / 16; // a tampa são as 5 primeiras linhas (5/16 ≈ 30 %) de frente e lado
const TILE = 16, ATLAS_W = 80, ATLAS_H = 48, EPS = 0.01 / ATLAS_W; // 3 linhas de madeira (carvalho, cerejeira, bétula; ADR 0187) // EPS: meio centésimo de texel para dentro, para o filtro nunca ler o tile do lado

type Face = { c: [number, number, number][]; n: [number, number, number]; uv: [number, number][] };

/** UV de um quadrilátero de um tile inteiro (`v0` no alto, `v1` embaixo): a, b, c, d = canto de baixo à esquerda, baixo à direita, cima à direita, cima à esquerda. */
function quad(tile: number, v0: number, v1: number, wood: number): [number, number][] {
  const u0 = (tile * TILE) / ATLAS_W + EPS, u1 = ((tile + 1) * TILE) / ATLAS_W - EPS, r = (w: number): number => (wood * TILE + Math.min(Math.max(w * TILE, 0.01), TILE - 0.01)) / ATLAS_H; // v da imagem inteira: a linha da madeira + a fração dentro do tile
  return [[u0, r(v1)], [u1, r(v1)], [u1, r(v0)], [u0, r(v0)]];
}

/** `topTile`/`bottomTile`: tile da face de cima/de baixo (ou `null` sem a face). */
function boxFaces(y0: number, y1: number, v: [number, number], topTile: number | null, bottomTile: number | null, wood: number): Face[] {
  const x0 = -W / 2, x1 = W / 2, z0 = -W / 2, z1 = W / 2;
  const faces: Face[] = [
    { c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], uv: quad(0, v[0], v[1], wood) }, // frente
    { c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], uv: quad(1, v[0], v[1], wood) }, // fundo (costas)
    { c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], uv: quad(1, v[0], v[1], wood) }, // lado +X
    { c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], uv: quad(1, v[0], v[1], wood) }, // lado −X
  ];
  if (topTile !== null) faces.push({ c: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0], uv: quad(topTile, 0, 1, wood) });
  if (bottomTile !== null) faces.push({ c: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0], uv: quad(bottomTile, 0, 1, wood) });
  return faces;
}

function build(y0: number, y1: number, v: [number, number], topTile: number | null, bottomTile: number | null, shift: [number, number, number], wood: number): ModelData {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const f of boxFaces(y0, y1, v, topTile, bottomTile, wood)) {
    const base = pos.length / 3;
    f.c.forEach(([x, y, z], i) => { pos.push(+(x - shift[0]).toFixed(4), +(y - shift[1]).toFixed(4), +(z - shift[2]).toFixed(4)); nrm.push(...f.n); uv.push(+f.uv[i][0].toFixed(5), +f.uv[i][1].toFixed(5)); });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}

/** A dobradiça da tampa (a mesma que `bauOrvalisModels().lid.pivot`). */
export const bauOrvalisPivot: [number, number, number] = [0, +BASE.toFixed(4), -W / 2];

/** Corpo (de 0 a `BASE`) e tampa (de `BASE` a `H`, posições relativas ao pivô na dobradiça: x 0, y `BASE`, z −W/2). */
export function bauOrvalisModels(wood = 0): { body: ModelData; lid: ModelData & { pivot: [number, number, number] } } {
  const pivot = bauOrvalisPivot;
  const body = build(0, BASE, [LID_LINES, 1], 4, 3, [0, 0, 0], wood); // piso do corpo = interior (tile 4), fundo = tile 3
  const lid = build(BASE, H, [0, LID_LINES], 2, 4, pivot, wood); // topo = tile 2; a face de baixo da tampa = interior (tile 4)
  return { body, lid: { ...lid, pivot } };
}
