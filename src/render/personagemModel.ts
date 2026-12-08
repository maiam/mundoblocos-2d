import { PERSONAGENS, SKIN_SIZE } from '../landing/personagens';

/**
 * Corpo do personagem escolhido (ADR 0184): boneco voxel de 6 caixas (cabeça, tronco, 2 braços, 2 pernas; 32 px de altura = `AVATAR_HEIGHT` m) com a skin de 64 × 64 do personagem no atlas empilhado `orvalis-personagens.webp`.
 * Puro (sem THREE): devolve posições, UVs, cor de sombreado por face e índices; o `TitanRenderer` monta a malha. Convenção do jogo: frente = −Z, direita do personagem = +X.
 */
export const AVATAR_HEIGHT = 1.8;
export const PX = AVATAR_HEIGHT / 32; // metros por pixel da skin
export type PartName = 'head' | 'body' | 'armR' | 'armL' | 'legR' | 'legL';
export interface PartSpec {
  name: PartName; w: number; h: number; d: number;
  /** canto do bloco de UV na skin (layout clássico: topo, base, direita, frente, esquerda, trás) */
  ox: number; oy: number;
  /** pivô em px (x para a direita do personagem, y a partir dos pés): base da cabeça/tronco, topo dos membros */
  x: number; y: number;
  limb: boolean;
}
export const PARTS: readonly PartSpec[] = [
  { name: 'head', w: 8, h: 8, d: 8, ox: 0, oy: 0, x: 0, y: 24, limb: false },
  { name: 'body', w: 8, h: 12, d: 4, ox: 16, oy: 16, x: 0, y: 12, limb: false },
  { name: 'armR', w: 4, h: 12, d: 4, ox: 40, oy: 16, x: 6, y: 24, limb: true },
  { name: 'armL', w: 4, h: 12, d: 4, ox: 32, oy: 48, x: -6, y: 24, limb: true },
  { name: 'legR', w: 4, h: 12, d: 4, ox: 0, oy: 16, x: 2, y: 12, limb: true },
  { name: 'legL', w: 4, h: 12, d: 4, ox: 16, oy: 48, x: -2, y: 12, limb: true },
];
export interface PartData { pos: number[]; uv: number[]; col: number[]; idx: number[] }

/** Faces na ordem +X (direita do personagem), −X, +Y, −Y, +Z (trás), −Z (frente); cantos em sentido anti-horário visto de fora, na ordem inferior-esq., inferior-dir., superior-dir., superior-esq. da textura. */
export function partData(p: PartSpec, skin: number): PartData {
  const hx = p.w / 2, hz = p.d / 2, y0 = p.limb ? -p.h : 0, y1 = p.limb ? 0 : p.h;
  const { ox, oy, w, h, d } = p;
  const rect = (x: number, y: number, rw: number, rh: number): [number, number, number, number] => [x, y, rw, rh];
  const faces: Array<{ c: number[][]; r: [number, number, number, number]; shade: number }> = [
    { c: [[hx, y0, hz], [hx, y0, -hz], [hx, y1, -hz], [hx, y1, hz]], r: rect(ox, oy + d, d, h), shade: 0.8 }, // direita
    { c: [[-hx, y0, -hz], [-hx, y0, hz], [-hx, y1, hz], [-hx, y1, -hz]], r: rect(ox + d + w, oy + d, d, h), shade: 0.8 }, // esquerda
    { c: [[-hx, y1, hz], [hx, y1, hz], [hx, y1, -hz], [-hx, y1, -hz]], r: rect(ox + d, oy, w, d), shade: 1 }, // topo (frente para cima na textura)
    { c: [[hx, y0, hz], [-hx, y0, hz], [-hx, y0, -hz], [hx, y0, -hz]], r: rect(ox + d + w, oy, w, d), shade: 0.6 }, // base
    { c: [[-hx, y0, hz], [hx, y0, hz], [hx, y1, hz], [-hx, y1, hz]], r: rect(ox + 2 * d + w, oy + d, w, h), shade: 0.88 }, // trás
    { c: [[hx, y0, -hz], [-hx, y0, -hz], [-hx, y1, -hz], [hx, y1, -hz]], r: rect(ox + d, oy + d, w, h), shade: 0.94 }, // frente
  ];
  const H = SKIN_SIZE * PERSONAGENS.length, base = skin * SKIN_SIZE;
  const out: PartData = { pos: [], uv: [], col: [], idx: [] };
  for (const f of faces) {
    const n = out.pos.length / 3, [rx, ry, rw, rh] = f.r;
    const u0 = rx / SKIN_SIZE, u1 = (rx + rw) / SKIN_SIZE, v0 = 1 - (base + ry + rh) / H, v1 = 1 - (base + ry) / H;
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    f.c.forEach((c, k) => { out.pos.push(c[0] * PX, c[1] * PX, c[2] * PX); out.uv.push(uvs[k][0], uvs[k][1]); out.col.push(f.shade, f.shade, f.shade); });
    out.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return out;
}
