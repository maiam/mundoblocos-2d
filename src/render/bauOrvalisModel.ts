import type { ModelData } from './art/titan';
import { ORVALIS_CHEST_HEIGHT, ORVALIS_CHEST_WIDTH } from '../titan/voxel';

/**
 * Modelo do Baú de Carvalho do Orvalis (ADR 0158), gerado em código: corpo e tampa são caixas de 14/16 × 14/16 de base (a frente em +Z no giro 0; o giro vai na instância) e 11/16 de altura
 * (`ORVALIS_CHEST_HEIGHT`: o desenho da frente do Drive tem 28 × 22 px). A tampa é uma malha à parte, com a dobradiça atrás, em −Z, na base da tampa (`pivot`; as posições da tampa são relativas
 * ao pivô, como no baú do Titã) — o renderer a gira como `bauTampa` (ADR 0093). Arte: `orvalis-bau.webp` (64 × 32, `scripts/make-orvalis-bau.py`): tile 0 = frente fechada (retângulo opaco x 2–29, y 8–29),
 * tile 1 = tampa, lados e fundo. A textura sai com `flipY = false` (v = 0 no alto).
 */
const W = ORVALIS_CHEST_WIDTH, H = ORVALIS_CHEST_HEIGHT; // 0,875 × 0,6875
const LID = 5 / 16, BASE = H - LID; // tampa de 5/16, corpo do resto
const FRONT = { x0: 2 / 32, x1: 30 / 32, y0: 8 / 32, y1: 30 / 32, mid: (8 + 22 * (LID / H)) / 32 }; // retângulo opaco da frente e onde a tampa termina nele

type Face = { c: [number, number, number][]; n: [number, number, number]; uv: [number, number][] };

function boxFaces(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, frontV: [number, number], sideV: [number, number], withBottom: boolean): Face[] {
  const tile = (t: number, u: number, v: number): [number, number] => [(t * 32 + Math.min(Math.max(u, 0), 1) * 32) / 64, v];
  const f = (t: number, u0: number, u1: number, v0: number, v1: number): [number, number][] => [tile(t, u0, v1), tile(t, u1, v1), tile(t, u1, v0), tile(t, u0, v0)]; // a, b, c, d
  const faces: Face[] = [
    { c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], uv: [[(FRONT.x0 * 32) / 64, frontV[1]], [(FRONT.x1 * 32) / 64, frontV[1]], [(FRONT.x1 * 32) / 64, frontV[0]], [(FRONT.x0 * 32) / 64, frontV[0]]] }, // frente: o desenho da frente
    { c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], uv: f(1, 0.1, 0.9, sideV[0], sideV[1]) }, // fundo
    { c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], uv: f(1, 0.1, 0.9, sideV[0], sideV[1]) }, // lado +X
    { c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], uv: f(1, 0.1, 0.9, sideV[0], sideV[1]) }, // lado −X
  ];
  return withBottom ? faces.concat([{ c: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], n: [0, -1, 0], uv: f(1, 0.1, 0.9, 0.1, 0.9) }]) : faces;
}

function build(parts: Array<{ y0: number; y1: number; frontV: [number, number]; sideV: [number, number]; top: boolean; bottom: boolean }>, shift: [number, number, number]): ModelData {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const x0 = -W / 2, x1 = W / 2, z0 = -W / 2, z1 = W / 2;
  for (const p of parts) {
    const faces = boxFaces(x0, x1, p.y0, p.y1, z0, z1, p.frontV, p.sideV, p.bottom);
    if (p.top) faces.push({ c: [[x0, p.y1, z1], [x1, p.y1, z1], [x1, p.y1, z0], [x0, p.y1, z0]], n: [0, 1, 0], uv: [[(32 + 0.1 * 32) / 64, 0.9], [(32 + 0.9 * 32) / 64, 0.9], [(32 + 0.9 * 32) / 64, 0.1], [(32 + 0.1 * 32) / 64, 0.1]] });
    for (const f of faces) {
      const base = pos.length / 3;
      f.c.forEach(([x, y, z], i) => { pos.push(+(x - shift[0]).toFixed(4), +(y - shift[1]).toFixed(4), +(z - shift[2]).toFixed(4)); nrm.push(...f.n); uv.push(+f.uv[i][0].toFixed(5), +f.uv[i][1].toFixed(5)); });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}

/** A dobradiça da tampa (a mesma que `bauOrvalisModels().lid.pivot`). */
export const bauOrvalisPivot: [number, number, number] = [0, +BASE.toFixed(4), -W / 2];

/** Corpo (de 0 a `BASE`) e tampa (de `BASE` a `H`, posições relativas ao pivô na dobradiça: x 0, y `BASE`, z −W/2). */
export function bauOrvalisModels(): { body: ModelData; lid: ModelData & { pivot: [number, number, number] } } {
  const pivot = bauOrvalisPivot;
  const body = build([{ y0: 0, y1: BASE, frontV: [FRONT.mid, FRONT.y1], sideV: [0.35, 0.7], top: false, bottom: true }], [0, 0, 0]);
  const lid = build([{ y0: BASE, y1: H, frontV: [FRONT.y0, FRONT.mid], sideV: [0.1, 0.3], top: true, bottom: false }], pivot);
  return { body, lid: { ...lid, pivot } };
}
