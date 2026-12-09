import type { TitanVolume } from './volume';
import { isMat, isSapling, isSolid, isTorch, T } from './voxel';

/**
 * Fluxo da água (ADR 0218, Minecraft Wiki "Water"): a fonte (`T.LAKE` sem entrada em `volume.flow`) espalha até `FLOW_RANGE` blocos na horizontal, a um bloco a cada `FLOW_STEP_S` (5 ticks),
 * e a água desce até achar apoio; ao pousar, espalha de novo. Níveis em `volume.flow`: 8 = caindo (como a fonte), 7 … 1 = alcance que resta. Cada célula de fluxo é um `T.LAKE` cheio (o desenho não tem
 * superfície inclinada, adaptação do Orvalis) que **não vai ao save** (`dirtyChunks` a filtra): ao reabrir, as fontes editadas refazem o fluxo (`waterSeedsFromEdits`). Sem corrente que empurra o corpo
 * e sem fonte infinita (A2, entrega seguinte). Puro sobre o volume; jogo solo e sala chamam o mesmo `tickWater` (o aparelho em sala só espelha as edições).
 */
export const FLOW_RANGE = 7;
export const FLOW_STEP_S = 0.25;
/** Células reavaliadas por passo (teto de custo: cada edição refaz luz e malha). */
export const FLOW_MAX_PER_STEP = 24;
/** Passos por chamada (um `dt` enorme, como nos testes, não trava o quadro). */
const MAX_STEPS = 40;
const FALLING = FLOW_RANGE + 1;
/** Fonte infinita (Wiki, ADR 0218): a célula de fluxo com 2 ou mais fontes vizinhas na horizontal e apoio (sólido ou fonte) embaixo vira fonte. Falso = desliga (`water_source_conversion` da Wiki). */
export const WATER_SOURCE_CONVERSION = true;
export const SOURCES_TO_CONVERT = 2;

const DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const k = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** O que a água leva embora ao entrar (Wiki): tochas, esteira e muda viram item; a planta da horta é arrancada pelo gancho. */
export const isWashable = (id: number): boolean => isTorch(id) || isMat(id) || isSapling(id);

export interface WaterHooks {
  /** Há planta cultivada na célula de ar (o jogo a arranca). */
  crop?(x: number, y: number, z: number): boolean;
  /** A água entrou numa célula com `id` (bloco lavável) ou com planta cultivada (`id` = 0): solte o item. */
  washed?(x: number, y: number, z: number, id: number): void;
}

const isWater = (v: TitanVolume, x: number, y: number, z: number): boolean => v.get(x, y, z) === T.LAKE;
const isSource = (v: TitanVolume, x: number, y: number, z: number): boolean => isWater(v, x, y, z) && !v.flow.has(k(x, y, z));
const levelOf = (v: TitanVolume, x: number, y: number, z: number): number => (isSource(v, x, y, z) ? FALLING : v.flow.get(k(x, y, z)) ?? 0);

/** A água pode ocupar a célula: ar, fluxo, ou algo que ela leva. */
function open(v: TitanVolume, x: number, y: number, z: number): boolean {
  if (!v.editable(x, y, z)) return false;
  const id = v.get(x, y, z);
  return id === T.AIR ? true : id === T.LAKE ? v.flow.has(k(x, y, z)) : isWashable(id);
}
/** A água da célula cai (há vazio ou fluxo embaixo) em vez de se espalhar de lado. */
const falls = (v: TitanVolume, x: number, y: number, z: number): boolean => open(v, x, y - 1, z);

/** O nível que a célula de fluxo deve ter agora (0 = seca): 8 sob água; senão o maior vizinho que se espalha de lado, menos 1. */
function supply(v: TitanVolume, x: number, y: number, z: number): number {
  if (isWater(v, x, y + 1, z)) return FALLING;
  let best = 0;
  for (const [dx, dz] of DIRS) {
    const nx = x + dx, nz = z + dz, lv = levelOf(v, nx, y, nz);
    if (lv > 1 && lv - 1 > best && !falls(v, nx, y, nz)) best = lv - 1;
  }
  return best;
}

function evaluate(v: TitanVolume, x: number, y: number, z: number, h: WaterHooks): boolean {
  const key = k(x, y, z), id = v.get(x, y, z);
  if (id === T.LAKE && !v.flow.has(key)) { // fonte: os vizinhos se reavaliam
    for (const [dx, dz] of DIRS) v.queueWater(x + dx, y, z + dz);
    v.queueWater(x, y - 1, z);
    return false;
  }
  const crop = id === T.AIR && !!h.crop?.(x, y, z);
  if (!(id === T.LAKE || id === T.AIR || isWashable(id)) || !v.editable(x, y, z)) return false;
  const want = supply(v, x, y, z), cur = v.flow.get(key) ?? 0;
  if (WATER_SOURCE_CONVERSION && want > 0 && DIRS.filter(([dx, dz]) => isSource(v, x + dx, y, z + dz)).length >= SOURCES_TO_CONVERT && (isSolid(v.get(x, y - 1, z)) || isSource(v, x, y - 1, z))) {
    if (id !== T.LAKE) { // célula nova: entra como água e já nasce fonte
      if (isWashable(id)) h.washed?.(x, y, z, id); else if (crop) h.washed?.(x, y, z, 0);
      if (!v.set(x, y, z, T.LAKE)) return false;
    }
    v.flow.delete(key); // fonte
    for (const [dx, dz] of DIRS) v.queueWater(x + dx, y, z + dz);
    v.queueWater(x, y - 1, z);
    return true;
  }
  if (want === cur) return false;
  if (want === 0) { v.set(x, y, z, T.AIR); return true; } // seca (o `set` limpa o nível e acorda os vizinhos)
  if (id !== T.LAKE) { // entra na célula: leva o que houver
    if (isWashable(id)) h.washed?.(x, y, z, id); else if (crop) h.washed?.(x, y, z, 0);
    if (!v.set(x, y, z, T.LAKE)) return false;
  }
  v.flow.set(key, want);
  for (const [dx, dz] of DIRS) v.queueWater(x + dx, y, z + dz);
  v.queueWater(x, y - 1, z);
  return true;
}

/**
 * Passo da água: `dt` segundos de jogo; a cada `FLOW_STEP_S` reavalia até `FLOW_MAX_PER_STEP` células da fila. Devolve se algum bloco mudou (o desenho e o save precisam refazer).
 * Só trabalha onde algo mexeu na água (a fila nasce em `TitanVolume.set`); ao reabrir um arquivo, as fontes colocadas voltam a fluir.
 */
export function tickWater(v: TitanVolume, dt: number, h: WaterHooks = {}): boolean {
  if (!v.waterScanned) { v.waterScanned = true; for (const [x, y, z] of v.waterSeedsFromEdits()) { v.queueWater(x, y, z); for (const [dx, dz] of DIRS) v.queueWater(x + dx, y, z + dz); v.queueWater(x, y - 1, z); } }
  if (!v.waterPending.size) { v.waterAcc = 0; return false; }
  v.waterAcc += dt;
  let changed = false;
  for (let step = 0; step < MAX_STEPS && v.waterAcc >= FLOW_STEP_S && v.waterPending.size; step++) {
    v.waterAcc -= FLOW_STEP_S;
    const batch = [...v.waterPending].slice(0, FLOW_MAX_PER_STEP);
    for (const [key] of batch) v.waterPending.delete(key);
    for (const [, [x, y, z]] of batch) if (evaluate(v, x, y, z, h)) changed = true;
  }
  return changed;
}
