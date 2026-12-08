import { lookVector } from './physics';

/** Campo de visão vertical da câmera do Titã (graus); o renderer usa o mesmo valor. */
export const FOV_DEG = 75;
/** Alcance de colocar, quebrar e usar na 1ª pessoa: 4,5 blocos, como a Wiki no modo sobrevivência (ADR 0166). A isométrica tem o seu (`ISO_REACH`). */
export const BLOCK_REACH = 4.5;
/** Quanto a corrida abre o campo de visão (graus; ADR 0076). */
export const SPRINT_FOV_DEG = 6;

/**
 * Raio do olhar que passa pelo ponto da tela `(ndcX, ndcY)` (−1 a 1; +X à direita, +Y para cima; `aspect` = largura/altura): no toque, a ação acontece onde o dedo está (ADR 0075), como no Minecraft de toque.
 * `fovDeg` é o campo de visão atual (a corrida o abre um pouco). `(0, 0)` é o centro da tela e devolve exatamente `lookVector`. Puro.
 */
export function rayThrough(yaw: number, pitch: number, ndcX: number, ndcY: number, aspect: number, fovDeg: number = FOV_DEG): [number, number, number] {
  const [fx, fy, fz] = lookVector(yaw, pitch);
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw); // direita (horizontal)
  const ux = Math.sin(yaw) * Math.sin(pitch), uy = Math.cos(pitch), uz = Math.cos(yaw) * Math.sin(pitch); // cima, perpendicular ao olhar
  const dx = fx + rx * ndcX * tx + ux * ndcY * ty, dy = fy + uy * ndcY * ty, dz = fz + rz * ndcX * tx + uz * ndcY * ty;
  const m = Math.hypot(dx, dy, dz);
  return [dx / m, dy / m, dz / m];
}

/** Grude de mira (ADR 0192, adaptação do Orvalis; a Wiki não tem): se o raio erra o mob por menos que `STICKY_CONE_DEG`, a ação de golpe segue o centro do alvo vivo mais perto do eixo. */
export const STICKY_CONE_DEG = 3;
/**
 * Direção (unitária) até o centro da caixa que está dentro do cone do raio `(dx, dy, dz)` a partir de `o`, até `reach` m; o menor ângulo vence. `null` se nenhuma. Puro.
 * Só serve para golpe em mob: colocar e quebrar bloco usam sempre o raio exato.
 */
export function stickyDir(o: { x: number; y: number; z: number }, dx: number, dy: number, dz: number, boxes: ReadonlyArray<{ x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }>, reach: number, coneDeg: number = STICKY_CONE_DEG): [number, number, number] | null {
  const cosMin = Math.cos((coneDeg * Math.PI) / 180);
  let best: { cos: number; dir: [number, number, number] } | null = null;
  for (const b of boxes) {
    const lx = (b.x0 + b.x1) / 2 - o.x, ly = (b.y0 + b.y1) / 2 - o.y, lz = (b.z0 + b.z1) / 2 - o.z, m = Math.hypot(lx, ly, lz);
    if (m < 1e-6 || m > reach) continue;
    const cos = (lx * dx + ly * dy + lz * dz) / m;
    if (cos < cosMin || (best && cos <= best.cos)) continue;
    best = { cos, dir: [lx / m, ly / m, lz / m] };
  }
  return best ? best.dir : null;
}
