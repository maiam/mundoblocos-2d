import type { ModelData } from './art/titan';

/**
 * Tochas e Fogueira do Orvalis em 3D de verdade (ADR 0199; substitui os planos de sprite extrudado das ADRs 0121 e 0146): caixas de textura própria + a chama em planos cruzados, sem arquivo de modelo.
 * Atlas `orvalis-fogo.webp` (128 × 32, `scripts/make-orvalis-fogo.py` — **o layout abaixo é o do script**): estático em x 0–63 e a chama em 4 quadros de 16 px a partir de x = 64 (`FIRE_U0`);
 * o shader do `patchDayLight` (opção `fire`) desloca a UV de `FIRE_FRAME_U` por quadro nos vértices com `u ≥ FIRE_U0`, então a chama anima sem refazer malha e sem estado.
 * Medidas em px de 16 por bloco. Tocha: cabo de 2 × 10 × 2 + chama de 6 × 8 (planos cruzados, quadro 0 no desenho). Tocha de parede: o mesmo conjunto inclinado 22,5° para fora, com o pé
 * colado à parede (z local −0,5; o giro vem da matriz da instância, `turn × 90°`, como a escada: `ladderFacing`). Fogueira: leito de brasa 12 × 1 × 12, quatro troncos de 3 × 3 (dois ao longo de X embaixo,
 * dois ao longo de Z em cima, em "#", com o vão no meio) e a chama de 12 × 14 em planos cruzados. A chama vai nas mesmas malhas (material com recorte por alfa, dois lados).
 */
export const FOGO_ATLAS = { w: 128, h: 32 } as const;
/** A chama vive em x ≥ 64 (u ≥ 0,5); cada quadro é 16 px à direita do anterior. */
export const FIRE_U0 = 64 / 128, FIRE_FRAME_U = 16 / 128, FIRE_FRAMES = 4;

type Rect = readonly [number, number, number, number]; // x, y, largura, altura em px do atlas
const R = {
  tochaLado: [0, 0, 2, 10] as Rect, tochaTopo: [3, 0, 2, 2] as Rect, tochaBase: [6, 0, 2, 2] as Rect,
  troncoLado: [16, 0, 16, 3] as Rect, troncoPonta: [16, 4, 3, 3] as Rect,
  cinzasTopo: [32, 0, 12, 12] as Rect, cinzasBorda: [32, 13, 12, 1] as Rect,
  chamaTocha: [64 + 5, 3, 6, 8] as Rect, chamaFogueira: [64 + 2, 16 + 1, 12, 14] as Rect,
};

type V3 = [number, number, number];
interface Quad { c: [V3, V3, V3, V3]; n: V3; rect: Rect }

/** UV (v de cima para baixo, `flipY = false`) do quadrilátero a (embaixo à esq.), b (embaixo à dir.), c (em cima à dir.), d (em cima à esq.) sobre o retângulo `r`, com meio centésimo de texel para dentro. */
function uvOf(r: Rect): number[] {
  const e = 0.02, x0 = (r[0] + e) / FOGO_ATLAS.w, x1 = (r[0] + r[2] - e) / FOGO_ATLAS.w, y0 = (r[1] + e) / FOGO_ATLAS.h, y1 = (r[1] + r[3] - e) / FOGO_ATLAS.h;
  return [x0, y1, x1, y1, x1, y0, x0, y0];
}

/** Caixa de [x0,y0,z0] a [x1,y1,z1] (em px, x e z com 0 no centro da célula; y a partir do chão). `side` = retângulo das quatro laterais, `top`/`bottom` das tampas; `uAxis` = eixo em que a textura corre nas tampas. */
function box(min: V3, max: V3, side: Rect, top: Rect | null, bottom: Rect | null, uAxis: 'x' | 'z' = 'x', end: Rect = side): Quad[] {
  const [x0, y0, z0] = min.map((v) => v / 16) as V3, [x1, y1, z1] = max.map((v) => v / 16) as V3;
  const ex = uAxis === 'x' ? end : side, ez = uAxis === 'z' ? end : side; // as pontas do tronco: ±x num tronco ao longo de X, ±z num ao longo de Z
  const q: Quad[] = [
    { c: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], rect: ez },
    { c: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], rect: ez },
    { c: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], rect: ex },
    { c: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], rect: ex },
  ];
  if (top) q.push({ c: uAxis === 'x' ? [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] : [[x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [x0, y1, z1]], n: [0, 1, 0], rect: top });
  if (bottom) q.push({ c: uAxis === 'x' ? [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] : [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]], n: [0, -1, 0], rect: bottom });
  return q;
}

/** Dois planos verticais cruzados (ao longo de X e de Z) de `w × h` px, base em `y0` px, de frente para qualquer lado; normal para cima (a chama não tem lado sombreado). */
function cross(w: number, h: number, y0: number, rect: Rect): Quad[] {
  const a = w / 32, b = y0 / 16, t = (y0 + h) / 16;
  return [
    { c: [[-a, b, 0], [a, b, 0], [a, t, 0], [-a, t, 0]], n: [0, 1, 0], rect },
    { c: [[0, b, -a], [0, b, a], [0, t, a], [0, t, -a]], n: [0, 1, 0], rect },
  ];
}

function build(quads: Quad[], f: (p: V3) => V3 = (p) => p, fn: (n: V3) => V3 = (n) => n): ModelData {
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const q of quads) {
    const base = pos.length / 3;
    for (const c of q.c) pos.push(...f(c).map((v) => +v.toFixed(4)));
    for (let i = 0; i < 4; i++) nrm.push(...fn(q.n).map((v) => +v.toFixed(4)));
    uv.push(...uvOf(q.rect));
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}

const torchQuads = (): Quad[] => [
  ...box([-1, 0, -1], [1, 10, 1], R.tochaLado, R.tochaTopo, R.tochaBase),
  ...cross(6, 8, 8, R.chamaTocha),
];

/** Inclinação da tocha de parede (graus) e o ponto de apoio na parede (altura em blocos). */
const WALL_TILT = 22.5, WALL_Y = 0.2;

export function tochaModels(): { standing: ModelData; wall: ModelData } {
  const k = (WALL_TILT * Math.PI) / 180, sn = Math.sin(k), cs = Math.cos(k);
  // gira em X: o alto vai para +z (para fora da parede); o pé fica em (0, WALL_Y, −0,5 + 1/16 + 0,01)
  const pivot: V3 = [0, WALL_Y, -0.5 + 1 / 16 + 0.01];
  const f = (p: V3): V3 => [p[0], pivot[1] + p[1] * cs - p[2] * sn, pivot[2] + p[2] * cs + p[1] * sn];
  const fn = (n: V3): V3 => [n[0], n[1] * cs - n[2] * sn, n[2] * cs + n[1] * sn];
  return { standing: build(torchQuads()), wall: build(torchQuads(), f, fn) };
}

export function fogueiraModel(): ModelData {
  const q: Quad[] = [
    ...box([-6, 0, -6], [6, 1, 6], R.cinzasBorda, R.cinzasTopo, null),
    // embaixo: dois troncos ao longo de X; em cima: dois ao longo de Z
    ...box([-7, 1, -5], [7, 4, -2], R.troncoLado, R.troncoLado, R.troncoLado, 'x', R.troncoPonta),
    ...box([-7, 1, 2], [7, 4, 5], R.troncoLado, R.troncoLado, R.troncoLado, 'x', R.troncoPonta),
    ...box([-5, 4, -7], [-2, 7, 7], R.troncoLado, R.troncoLado, R.troncoLado, 'z', R.troncoPonta),
    ...box([2, 4, -7], [5, 7, 7], R.troncoLado, R.troncoLado, R.troncoLado, 'z', R.troncoPonta),
    ...cross(12, 14, 2, R.chamaFogueira),
  ];
  return build(q);
}

/** Altura (m) do modelo em pé: a caixa de mira da tocha usa esta medida. */
export const TORCH_HEIGHT = 0.7;
