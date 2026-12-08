import tilesCfg from '../titan/tiles.json';
import { textMask } from './pixelFont';
import { EYES, FRONT, PERSONAGENS, SKIN_SIZE } from './personagens';

/**
 * Cena pixel art da landing (ADR 0182): uma ilha em corte lateral montada **com os tiles do próprio atlas de terreno do jogo** (grama, terra, pedra, areia, toras e folhas),
 * céu em faixas, nuvens, sol, colinas e um lago animado. Desenha-se num canvas de baixa resolução (`LOGICAL_H` de altura) que o CSS amplia sem suavizar. Só desenha (nunca lê o canvas).
 */
/** Linhas lógicas de referência (a escala inteira S = round(altura ÷ 180), mínimo 2, dá ~180 linhas). */
export const REF_ROWS = 180;
export const sceneScale = (vh: number): number => Math.max(2, Math.round(vh / REF_ROWS));
export const BLOCK = 16; // um bloco = 16 px lógicos
const PITCH = tilesCfg.tile + 2 * tilesCfg.pad;
const tileIdx = (name: string): number => { const i = (tilesCfg.tiles as string[]).indexOf(name); if (i < 0) throw new Error(`tile ausente: ${name}`); return i; };

export const SKY = ['#5fa8ff', '#6db3ff', '#7cbdff', '#8cc6ff', '#9dcfff', '#aed8ff', '#c0e1ff', '#d3eaff'] as const; // topo → horizonte
export const WATER = { deep: '#2f6fc0', mid: '#3f86d6', top: '#5aa2ea', glint: '#bfe0ff' } as const;
const HILLS = [{ c: '#8fb7d9', base: 0.62, amp: 9, f: 0.045, speed: 0.4 }, { c: '#6fa6a0', base: 0.70, amp: 7, f: 0.07, speed: 0.8 }] as const;

export interface Scene { draw(t: number): void; resize(w: number, h: number): void }

/** Fábrica: `ctx` é o contexto 2D do canvas de cena; `atlas` o atlas de terreno já carregado. */
export function createScene(canvas: HTMLCanvasElement, atlas: HTMLImageElement): Scene {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  let W = 192, H = REF_ROWS;
  const tile = (name: string, x: number, y: number): void => {
    const i = tileIdx(name), col = i % tilesCfg.cols, row = (i / tilesCfg.cols) | 0;
    const s = atlas.naturalWidth / (tilesCfg.cols * PITCH); // 32 px por face no atlas padrão (escala sobre a proporção do tiles.json)
    ctx.drawImage(atlas, (col * PITCH + tilesCfg.pad) * s, (row * PITCH + tilesCfg.pad) * s, tilesCfg.tile * s, tilesCfg.tile * s, Math.round(x), Math.round(y), BLOCK, BLOCK);
  };
  const rect = (c: string, x: number, y: number, w: number, h: number): void => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

    const cloud = (x: number, y: number, k: number): void => {
    rect('#ffffff', x + 4 * k, y, 8 * k, 2 * k); rect('#ffffff', x, y + 2 * k, 18 * k, 2 * k); rect('#e7f1ff', x, y + 4 * k, 18 * k, k);
    rect('#ffffff', x + 3 * k, y - k, 5 * k, k);
  };
  const tree = (gy: number, bx: number, trunk: string, leaves: string, h: number, wide: number): void => {
    const x = bx * BLOCK, top = gy - h * BLOCK;
    for (let j = 0; j < h; j++) tile(trunk, x, gy - (j + 1) * BLOCK);
    for (let dx = -wide; dx <= wide; dx++) { tile(leaves, x + dx * BLOCK, top - BLOCK); tile(leaves, x + dx * BLOCK, top); }
    for (let dx = -(wide - 1); dx <= wide - 1; dx++) tile(leaves, x + dx * BLOCK, top - 2 * BLOCK);
  };

  function draw(t: number): void {
    const GY = H - 3 * BLOCK; // y do topo da grama (grama, terra e pedra em corte)
    const cols = Math.ceil(W / BLOCK) + 1, LAKE_W = Math.max(5, Math.min(9, cols - 8)), lakeStart = Math.floor((cols - LAKE_W) / 2);
    // céu em faixas
    const band = Math.ceil(H / SKY.length);
    SKY.forEach((c, i) => rect(c, 0, i * band, W, band + 1));
    for (let x = 0; x < W; x += 2) for (let i = 1; i < SKY.length; i++) if (((x / 2 + i) & 1) === 0) rect(SKY[i], x, i * band - 1, 1, 1); // tremido entre faixas
    // sol
    const sx = W - 40, sy = Math.round(H * 0.1);
    rect('#fff3b0', sx, sy, 14, 14); rect('#ffe27a', sx + 2, sy + 2, 10, 10); rect('#fff3b0', sx - 2, sy + 3, 18, 8); rect('#fff3b0', sx + 3, sy - 2, 8, 18);
    // nuvens à deriva
    const drift = (t * 0.004) % (W + 60);
    cloud(((W + 30 + 20 - drift) % (W + 60)) - 30, Math.round(H * 0.18), 1); cloud(((W + 30 + 120 - drift * 0.7) % (W + 60)) - 30, Math.round(H * 0.34), 1);
    cloud(((W + 30 + 190 - drift * 0.5) % (W + 60)) - 30, Math.round(H * 0.07), 1);
    // colinas distantes
    for (const h of HILLS) {
      for (let x = 0; x < W; x++) {
        const y = H * h.base - Math.round(Math.sin((x + t * 0.002 * h.speed * 0) * h.f + h.base * 9) * h.amp + Math.sin(x * h.f * 2.3) * h.amp * 0.4);
        rect(h.c, x, y, 1, H - y);
      }
    }
    // chão em corte lateral: grama, terra, pedra; o lago corta a ilha perto da direita
    for (let c = 0; c < cols; c++) {
      const x = c * BLOCK, lake = c >= lakeStart && c < lakeStart + LAKE_W;
      if (!lake) {
        tile('orvalis/grama-lateral', x, GY);
        tile('orvalis/terra', x, GY + BLOCK);
        tile('orvalis/pedra-lateral', x, GY + 2 * BLOCK);
      } else {
        const sy2 = GY + 6; // superfície da água um pouco abaixo da grama
        tile('orvalis/areia', x, GY + 2 * BLOCK); tile('orvalis/areia', x, GY + BLOCK + 4);
        rect(WATER.deep, x, sy2, BLOCK, GY + 2 * BLOCK - sy2); rect(WATER.mid, x, sy2 + 4, BLOCK, GY + 2 * BLOCK - sy2 - 4); rect(WATER.top, x, sy2, BLOCK, 3);
        for (let k = 0; k < 3; k++) { const gx = x + ((k * 7 + Math.floor(t / 420) * 3 + c * 5) % 12) + 1; rect(WATER.glint, gx, sy2 + 1 + k * 4, 3, 1); }
      }
    }
    // margem do lago: lateral de terra visível na borda
    // árvores: carvalho à esquerda, sakura no meio
    tree(GY, 2, 'orvalis/tora-carvalho-lateral', 'orvalis/folhas-carvalho', 3, 1);
    tree(GY, cols - 3, 'orvalis/tora-cerejeira-lateral', 'orvalis/folhas-cerejeira', 3, 2);
    // brilho de superfície sobre a grama (pétalas caindo)
    for (let k = 0; k < 6; k++) { const px = (k * 41 + (t * 0.012 + k * 23)) % W, py = (k * 17 + t * 0.02) % (GY + 2); rect('#ffc9dd', px, py, 2, 1); }
  }
  return { draw, resize(w, h) { W = w; H = h; canvas.width = W; canvas.height = H; ctx.imageSmoothingEnabled = false; } };
}

/** Título pixel art ("ORVALIS") ou rótulo: pinta a máscara com contorno num canvas de (w + 4) × (h + 4); a sombra é do CSS. `faceHi`/`faceLo` = luz e sombra da face. */
export function paintText(canvas: HTMLCanvasElement, text: string, faceHi: string, faceLo: string, outline: string): void {
  const m = textMask(text), W = m.w + 4, H = m.h + 4;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d')!;
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < m.w && y < m.h && m.on[y * m.w + x];
  for (let y = -1; y <= m.h + 1; y++) for (let x = -1; x <= m.w + 1; x++) {
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy)) { near = true; break; }
    if (near && !at(x, y)) { c.fillStyle = outline; c.fillRect(x + 1, y + 1, 1, 1); }
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (at(x, y)) { c.fillStyle = y < 3 ? faceHi : y < 5 ? faceHi : faceLo; if (y === 6) c.fillStyle = faceLo; c.fillRect(x + 1, y + 1, 1, 1); }
}

/** Quadro do personagem (ADR 0183): céu, colinas, nuvem e um chão de grama (tiles do jogo); o boneco de frente a 2×, respirando e piscando. 64 × 96 px lógicos. */
export const FRAME_W = 64, FRAME_H = 96;
export function createFrame(canvas: HTMLCanvasElement, atlas: HTMLImageElement, skins: HTMLImageElement): { draw(t: number, index: number): void } {
  canvas.width = FRAME_W; canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const rect = (c: string, x: number, y: number, w: number, h: number): void => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const gi = (tilesCfg.tiles as string[]).indexOf('orvalis/grama-lateral'), gs = atlas.naturalWidth / (tilesCfg.cols * PITCH);
  return {
    draw(t, index) {
      const band = Math.ceil(FRAME_H / SKY.length);
      SKY.forEach((c, i) => rect(c, 0, i * band, FRAME_W, band + 1));
      for (let x = 0; x < FRAME_W; x++) { const y = 64 - Math.round(Math.sin(x * 0.11 + 1) * 5 + Math.sin(x * 0.27) * 2); rect('#8fb7d9', x, y, 1, 24); }
      for (let x = 0; x < FRAME_W; x++) { const y = 72 - Math.round(Math.sin(x * 0.17 + 4) * 4); rect('#6fa6a0', x, y, 1, 16); }
      const cx = ((t * 0.006) % (FRAME_W + 24)) - 18; rect('#fff', cx + 3, 14, 8, 2); rect('#fff', cx, 16, 14, 2); rect('#e7f1ff', cx, 18, 14, 1);
      for (let c = 0; c < FRAME_W / BLOCK; c++) ctx.drawImage(atlas, ((gi % tilesCfg.cols) * PITCH + tilesCfg.pad) * gs, (((gi / tilesCfg.cols) | 0) * PITCH + tilesCfg.pad) * gs, tilesCfg.tile * gs, tilesCfg.tile * gs, c * BLOCK, FRAME_H - BLOCK, BLOCK, BLOCK);
      rect('#00000033', 14, FRAME_H - BLOCK - 1, 36, 2); // sombra sob os pés
      const bob = Math.floor(t / 700) % 2 === 0 ? 0 : 1, ks = skins.naturalHeight / (SKIN_SIZE * PERSONAGENS.length); // ks: escala do arquivo (1 = 64 px por skin)
      const oy = index * SKIN_SIZE * ks, X = 16, Y = FRAME_H - BLOCK - 64 + bob; // boneco 2×: 32 × 64
      for (const [sx, sy, w, h, dx, dy] of FRONT) ctx.drawImage(skins, sx * ks, oy + sy * ks, w * ks, h * ks, X + dx * 2, Y + dy * 2, w * 2, h * 2);
      if (Math.floor(t / 120) % 28 === 0) for (const [ex, ey, ew, eh] of EYES) rect(PERSONAGENS[index].pele, X + ex * 2, Y + ey * 2, ew * 2, eh * 2); // pisca a cada ~3,4 s
    },
  };
}
