import type { TitanVolume } from './volume';
import { isMat, isSmallPlant, isSolid, isTorch, T } from './voxel';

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

/** Altura visual do líquido (ADR 0234, regra do Orvalis): fonte 100 %, cada passo do fluxo tira `FLOW_HEIGHT_STEP` (1º vizinho 90 %, 2º 80 % … 7º 30 %); água caindo ou sob outra água = 100 %. Só desenho. */
export const FLOW_HEIGHT_STEP = 0.1;

const DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const k = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** O que a água leva embora ao entrar (Wiki): tochas, esteira e muda viram item; a planta da horta é arrancada pelo gancho. */
export const isWashable = (id: number): boolean => isTorch(id) || isMat(id) || isSmallPlant(id);

export interface WaterHooks {
  /** Há planta cultivada na célula de ar (o jogo a arranca). */
  crop?(x: number, y: number, z: number): boolean;
  /** A água entrou numa célula com `id` (bloco lavável) ou com planta cultivada (`id` = 0): solte o item. */
  washed?(x: number, y: number, z: number, id: number): void;
}

const isWater = (v: TitanVolume, x: number, y: number, z: number): boolean => v.get(x, y, z) === T.LAKE;
const isSource = (v: TitanVolume, x: number, y: number, z: number): boolean => isWater(v, x, y, z) && !v.flow.has(k(x, y, z));
const levelOf = (v: TitanVolume, x: number, y: number, z: number): number => (isSource(v, x, y, z) ? FALLING : v.flow.get(k(x, y, z)) ?? 0);

/** Altura (0–1) do líquido da célula para a malha; 0 se não é água. */
export function liquidHeight(v: TitanVolume, x: number, y: number, z: number): number {
  if (!isWater(v, x, y, z)) return 0;
  if (isWater(v, x, y + 1, z)) return 1;
  const lv = v.flow.get(k(x, y, z));
  return lv === undefined || lv >= FALLING ? 1 : 1 - FLOW_HEIGHT_STEP * (FALLING - lv);
}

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

/**
 * Secamento imediato (ADR 0234): a célula de fluxo `(x, y, z)` perdeu suprimento. Junta o fluxo ligado a ela e mantém só o que ainda é alcançado por alguma fonte (a mesma regra de `supply`);
 * o resto some na mesma hora. Devolve se removeu algo.
 */
function purge(v: TitanVolume, x: number, y: number, z: number): boolean {
  const comp = new Map<string, [number, number, number]>(), todo: Array<[number, number, number]> = [[x, y, z]];
  while (todo.length && comp.size < 4000) {
    const [a, b, c] = todo.pop()!, key = k(a, b, c);
    if (comp.has(key) || !v.flow.has(key) || !isWater(v, a, b, c)) continue;
    comp.set(key, [a, b, c]);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) todo.push([a + dx, b + dy, c + dz]);
  }
  // níveis novos, só a partir das fontes que existem agora (os guardados em `flow` ainda carregam o alcance da fonte que saiu)
  const fresh = new Map<string, number>(), buckets: Array<Array<[number, number, number]>> = Array.from({ length: FALLING + 1 }, () => []);
  const give = (a: number, b: number, c: number, lv: number): void => {
    const key = k(a, b, c);
    if (lv > 0 && comp.has(key) && (fresh.get(key) ?? 0) < lv) { fresh.set(key, lv); buckets[lv].push([a, b, c]); }
  };
  for (const [a, b, c] of comp.values()) {
    if (isSource(v, a, b + 1, c)) give(a, b, c, FALLING);
    for (const [dx, dz] of DIRS) if (isSource(v, a + dx, b, c + dz) && !falls(v, a + dx, b, c + dz)) give(a, b, c, FALLING - 1);
  }
  for (let lv = FALLING; lv >= 1; lv--) {
    for (let i = 0; i < buckets[lv].length; i++) {
      const [a, b, c] = buckets[lv][i];
      if (fresh.get(k(a, b, c)) !== lv) continue;
      give(a, b - 1, c, FALLING); // cai
      if (lv > 1 && !falls(v, a, b, c)) for (const [dx, dz] of DIRS) give(a + dx, b, c + dz, lv - 1);
    }
  }
  let any = false;
  for (const [key, [a, b, c]] of comp) {
    const lv = fresh.get(key);
    if (lv === undefined) { v.set(a, b, c, T.AIR); any = true; }
    else if (lv !== v.flow.get(key)) { v.flow.set(key, lv); v.markSections(a, b, c); v.queueWater(a, b, c); any = true; }
  }
  return any;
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
  if (cur > 0 && want < cur && purge(v, x, y, z)) { v.queueWater(x, y, z); return true; } // perdeu a fonte: o fluxo que dependia só dela some de uma vez (ADR 0234)
  if (want === 0) { v.set(x, y, z, T.AIR); return true; } // seca (o `set` limpa o nível e acorda os vizinhos)
  if (id !== T.LAKE) { // entra na célula: leva o que houver
    if (isWashable(id)) h.washed?.(x, y, z, id); else if (crop) h.washed?.(x, y, z, 0);
    if (!v.set(x, y, z, T.LAKE)) return false;
  }
  v.flow.set(key, want);
  if (id === T.LAKE) v.markSections(x, y, z); // só o nível mudou: a altura do desenho (ADR 0234) refaz a malha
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
