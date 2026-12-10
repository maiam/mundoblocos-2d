import type { TitanVolume } from './volume';
import { LIGHT_MAX } from './light';
import { liquidHeight } from './water';
import { SKY_MAX } from './skylight';
import { isFull, isGlass, isLeaves, blocksLight, isModelBlock, isWaterPlant, modelOf, isSlab, isSlabBottom, slabPartner, MAT_HEIGHT, SECTION, T, tileFor, tileForFace, type Face, Y_MIN } from './voxel';

/**
 * Malha de uma seção 16³ (ADR 0039): só faces expostas, lendo os vizinhos do outro lado das bordas (cópia com margem de 1 bloco), para a
 * junção entre seções e chunks não ter frestas nem faces escondidas duplicadas. Sem Three.js: devolve arrays (o renderer monta a `BufferGeometry`).
 * Sombreado fixo por face na cor dos vértices (sol baixo vindo de +X/−Z); a luz do dia (ambiente) é um uniform do shader e a névoa é do material.
 */
/**
 * `col` = sombreado das faces (sem luz ambiente: o shader multiplica pelo uniform do dia); `glow` = luz de lanterna e emissão, somada **depois**, sem depender do dia.
 * Por isso mudar a hora não refaz nenhuma malha.
 */
/** `sky` = luz do céu da célula que a face enxerga, 0–1 (nível ÷ 15; ADR 0123): o shader multiplica a luz do dia por ela. */
export interface MeshData { pos: Float32Array; uv: Float32Array; col: Float32Array; glow: Float32Array; sky: Float32Array; idx: Uint32Array }
export interface SectionMesh { opaque: MeshData | null; liquid: MeshData | null; /** Vidro (ADR 0150): malha translúcida à parte, com o atlas de terreno. */ glass: MeshData | null }

import tilesCfg from './tiles.json';

/** Atlas de terreno: `tile`/`pad` do `tiles.json` são a proporção (16 + 2 + 2); o atlas padrão tem 32 px por face (ADR 0143; 16 px no ADR 0106, 32 px no 0079) e a variante de 8 px da isométrica tem as mesmas proporções: `COLS` colunas, tile de `TILE` px com `PAD` px de borda duplicada, ordem dos tiles em `tiles.json`. */
const TILE = tilesCfg.tile, PAD = tilesCfg.pad, COLS = tilesCfg.cols, PITCH = TILE + 2 * PAD;
const ATLAS_W = COLS * PITCH, ATLAS_H = Math.ceil(tilesCfg.tiles.length / COLS) * PITCH;
/** UV (u0, v0, u1, v1) de um tile do atlas; v do WebGL cresce para cima (textura com flipY). */
export function tileUV(tile: number): [number, number, number, number] {
  const col = tile % COLS, row = (tile / COLS) | 0;
  const x = col * PITCH + PAD, y = row * PITCH + PAD;
  return [x / ATLAS_W, 1 - (y + TILE) / ATLAS_H, (x + TILE) / ATLAS_W, 1 - y / ATLAS_H];
}

// face: normal e os 4 cantos (CCW visto de fora), com (u, v) por canto
const FACES = [
  { n: [1, 0, 0], light: 0.86, f: 'side' as Face, c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], light: 0.66, f: 'side' as Face, c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], light: 1, f: 'top' as Face, c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], light: 0.5, f: 'bottom' as Face, c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], light: 0.78, f: 'side' as Face, c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], light: 0.7, f: 'side' as Face, c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
/** UV (u0, v0, u1, v1) das células do atlas do lago (4 colunas de 32 px, uma linha): topo (0), lateral exposta (2) e a lateral sem a faixa clara de cima. */
export const LAKE_TOP_UV = [0, 0, 0.25, 1] as const;
export const LAKE_SIDE_UV = [0.5, 0, 0.75, 1] as const;
export const LAKE_SIDE_DEEP_UV = [0.5, 0, 0.75, 0.75] as const;
const CORNER_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** Brilho próprio do depósito de brasa (somado depois da luz do dia: legível de dia e de noite). */
const EMBER_GLOW = 0.42;
/** Brilho próprio discreto (ADR 0073): o depósito brilha mais, o veio e o bloco de âmbar só o suficiente para chamar a atenção na penumbra. */
const glowOf = (id: number): number => (id === T.EMBER ? EMBER_GLOW : id === T.EMBER_VEIN ? 0.3 : id === T.EMBER_BLOCK ? 0.22 : 0);
/** A rocha-mãe é mais escura que a rocha comum. */
const TINT: Record<number, number> = { [T.BEDROCK]: 0.55 };

/** Brilho quente somado por nível de luz de lanterna (0–15): sobe mais forte perto da fonte. */
export const warm = (level: number): number => (level > 0 ? Math.pow(level / LIGHT_MAX, 1.3) * 0.7 : 0);

class Builder {
  pos: number[] = []; uv: number[] = []; col: number[] = []; glow: number[] = []; sky: number[] = []; idx: number[] = [];
  /** `level` = luz de lanterna na célula que a face enxerga; `sky` = luz do céu dela (0–1). */
  face(x: number, y: number, z: number, fi: number, tile: number, tint: number, level = 0, emit = 0, half: 0 | 1 | 2 | 3 = 0, uv?: readonly [number, number, number, number], sky = 1, top = 1, bot = 0): void {
    const F = FACES[fi];
    let [u0, v0, u1, v1] = uv ?? tileUV(tile);
    // laje (meia altura): a lateral usa só os 8 px de cima do tile (16 × 8 px: mesma densidade de texels do cubo) e o topo/base ficam inteiros
    if (half === 3 && F.f === 'side') v0 = v1 - (v1 - v0) * MAT_HEIGHT; // esteira: a lateral é só a faixa de cima da borda (1/16 m)
    else if (half && F.f === 'side') v0 = v1 - (v1 - v0) / 2;
    const base = this.pos.length / 3;
    const shade = F.light * tint;
    const w = warm(level);
    for (let k = 0; k < 4; k++) {
      const c = F.c[k];
      this.pos.push(x + c[0], y + (half === 3 ? c[1] * MAT_HEIGHT : half === 2 ? 0.5 + c[1] * 0.5 : half === 1 ? c[1] * 0.5 : bot + c[1] * (top - bot)), z + c[2]); // half: 1 = laje inferior, 2 = superior
      this.uv.push(CORNER_UV[k][0] ? u1 : u0, CORNER_UV[k][1] ? v1 : v0);
      this.col.push(shade, shade, shade);
      this.glow.push(w + emit, w * 0.72 + emit * 0.6, w * 0.38 + emit * 0.25);
      this.sky.push(sky);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  done(): MeshData | null {
    return this.idx.length ? { pos: new Float32Array(this.pos), uv: new Float32Array(this.uv), col: new Float32Array(this.col), glow: new Float32Array(this.glow), sky: new Float32Array(this.sky), idx: new Uint32Array(this.idx) } : null;
  }
}

/** Malha da seção (cx, sy, cz) do volume. As posições saem em coordenadas globais do mundo. */
export function meshSection(vol: TitanVolume, cx: number, sy: number, cz: number): SectionMesh {
  const x0 = cx * 16, z0 = cz * 16, y0 = Y_MIN + sy * SECTION;
  const N = SECTION + 2;
  const cells = new Uint16Array(N * N * N); // ids passam de 255 (ADR 0139); índice ((ly+1) * N + (lz+1)) * N + (lx+1)
  let any = false;
  for (let ly = -1; ly <= SECTION; ly++) for (let lz = -1; lz <= SECTION; lz++) for (let lx = -1; lx <= SECTION; lx++) {
    const id = vol.get(x0 + lx, y0 + ly, z0 + lz);
    cells[((ly + 1) * N + (lz + 1)) * N + (lx + 1)] = id;
    if (id !== T.AIR && ly >= 0 && ly < SECTION && lx >= 0 && lx < SECTION && lz >= 0 && lz < SECTION) any = true;
  }
  if (!any) return { opaque: null, liquid: null, glass: null };
  const op = new Builder(), lq = new Builder(), gl = new Builder();
  const at = (lx: number, ly: number, lz: number): number => cells[((ly + 1) * N + (lz + 1)) * N + (lx + 1)];
  const lit = vol.hasLanterns;
  for (let ly = 0; ly < SECTION; ly++) for (let lz = 0; lz < SECTION; lz++) for (let lx = 0; lx < SECTION; lx++) {
    const id = at(lx, ly, lz);
    if (id === T.AIR) continue;
    if (isWaterPlant(id) || modelOf(id)) vol.registerModelCell(x0 + lx, y0 + ly, z0 + lz, id); // modelo vindo do gerador (a flora marinha, ADR 0135; as cercas e porteiras da Aldeia da Costa, ADR 0142): o renderer o desenha por instância
    if (isModelBlock(id)) continue; // lanterna e mesa são modelos 3D do renderer (instâncias, ADR 0043/0045): não entram na malha do terreno (a mesa, sólida, ainda esconde as faces vizinhas)
    for (let fi = 0; fi < 6; fi++) {
      const n = FACES[fi].n;
      const nb = at(lx + n[0], ly + n[1], lz + n[2]);
      const level = lit ? vol.light(x0 + lx + n[0], y0 + ly + n[1], z0 + lz + n[2]) : 0;
      const sky = vol.skyLight(x0 + lx + n[0], y0 + ly + n[1], z0 + lz + n[2]) / SKY_MAX; // luz do céu da célula vizinha (ADR 0123)
      if (id === T.LAKE) {
        // só a superfície (e bordas expostas ao ar). Atlas próprio do lago (ADR 0057, 128 × 32: topo, topo 2, lateral): o topo usa a célula 0; a lateral exposta, a célula 2, inteira na face que
        // encontra a superfície e sem a faixa clara de cima (75 % de baixo) nas faces de baixo, quando há líquido em cima.
        // altura do fluxo (ADR 0234): fonte 100 %, −10 % por passo; a lateral para um vizinho de água mais baixa mostra só a faixa acima dele
        const hh = vol.flow.size ? liquidHeight(vol, x0 + lx, y0 + ly, z0 + lz) : 1;
        const uvL = fi === 2 || fi === 3 ? LAKE_TOP_UV : at(lx, ly + 1, lz) === T.LAKE ? LAKE_SIDE_DEEP_UV : LAKE_SIDE_UV;
        if (nb === T.AIR || nb === T.LANTERN) lq.face(x0 + lx, y0 + ly, z0 + lz, fi, tileFor(id, 'top'), 1, level, 0, 0, uvL, sky, hh);
        else if (nb === T.LAKE && fi !== 2 && fi !== 3 && vol.flow.size) {
          const nh = liquidHeight(vol, x0 + lx + n[0], y0 + ly, z0 + lz + n[2]);
          if (nh < hh - 1e-6) lq.face(x0 + lx, y0 + ly, z0 + lz, fi, tileFor(id, 'top'), 1, level, 0, 0, uvL, sky, hh, nh);
        }
      } else if (isGlass(id)) {
        // vidro (ADR 0150): a face aparece quando o vizinho não é vidro nem cubo opaco (a folha e o ar deixam ver); a malha é translúcida e vai à parte
        if (!isGlass(nb) && !blocksLight(nb)) gl.face(x0 + lx, y0 + ly, z0 + lz, fi, tileForFace(id, FACES[fi].f, FACES[fi].n as [number, number, number]), 1, level, 0, 0, undefined, sky);
      } else if (id === T.MAT) {
        // esteira (ADR 0085): fina, 1/16 m. O topo sempre aparece; a base nunca (há piso firme); as laterais só sem cubo inteiro nem outra esteira ao lado.
        const show = fi === 2 || (fi !== 3 && (!isFull(nb) || isGlass(nb) || isLeaves(nb)) && nb !== id);
        if (show) op.face(x0 + lx, y0 + ly, z0 + lz, fi, tileFor(id, FACES[fi].f), 1, level, 0, 3, undefined, sky);
      } else if (isSlab(id)) {
        // laje inferior: o topo sempre aparece (fica em y + 0,5); a base some sob cubo inteiro ou laje superior; as laterais só sem cubo inteiro nem outra laje inferior ao lado.
        // laje superior: a base sempre aparece (y + 0,5); o topo some sob cubo inteiro ou laje inferior; as laterais só sem cubo inteiro nem outra laje superior ao lado.
        const bottom = isSlabBottom(id);
        const show = fi === (bottom ? 2 : 3) || (fi === (bottom ? 3 : 2) ? (!isFull(nb) || isGlass(nb) || isLeaves(nb)) && nb !== slabPartner(id) : (!isFull(nb) || isGlass(nb) || isLeaves(nb)) && nb !== id);
        if (show) op.face(x0 + lx, y0 + ly, z0 + lz, fi, tileFor(id, FACES[fi].f), 1, level, 0, bottom ? 1 : 2, undefined, sky);
      } else if (!isFull(nb) || isGlass(nb) || isLeaves(nb)) { // o vizinho de vidro deixa a face aparecer (ADR 0150)
        op.face(x0 + lx, y0 + ly, z0 + lz, fi, tileForFace(id, FACES[fi].f, FACES[fi].n as [number, number, number]), TINT[id] ?? 1, level, glowOf(id), 0, undefined, sky); // o depósito de brasa brilha de dia e de noite
      }
    }
  }
  return { opaque: op.done(), liquid: lq.done(), glass: gl.done() };
}
