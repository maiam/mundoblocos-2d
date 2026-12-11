import { Noise } from '../../world/noise';
import { hash2 } from '../../world/random';
import { T, wallTorchId } from '../voxel';

/**
 * **Grande caverna da Costa** (ADR 0248, `COSTA_GENERATOR_VERSION` 119; entrega 2 de 4, só a sala 102): sob a montanha e a ilha há um salão subterrâneo descrito por um **mapa de altura** — para cada coluna
 * (x, z), um piso `F` e um teto `C` vindos de ruído, afinados nas bordas, com pilares e **lagos** onde o piso fica abaixo de `water`. A antecâmara da mina (ADR 0247) desce até ele por uma **escada em
 * espiral** esculpida numa torre de rocha (rampa de 1:2, 3,5 blocos de largura, tochas); o salão não existe dentro da torre, e uma porta no pé dela dá para o piso. Regra **pura** da seed e do chão natural
 * (`topAt`): nada é sorteado em tempo de execução. Sem lava, sem minério novo (entrega 3).
 */
export const CAVE = {
  /** Elipse do salão (centro e raios) e a borda: a máscara vai de 1 (centro) a 0; só se escava acima de `edge`, e a altura chega cheia em `edge + soft`. */
  center: { x: 0, z: -22 }, rx: 44, rz: 34, edge: 0.12, soft: 0.3,
  /** Piso: `floorBase ± floorAmp` (Y); altura livre: `heightBase + heightAmp × ruído`; mínimo para valer como salão. */
  floorBase: 5, floorAmp: 11, heightBase: 16, heightAmp: 10, minHeight: 4,
  /** Rocha mínima entre o teto e a superfície; só colunas com chão natural ≥ `minTop` depois de erodir `erode` blocos (nunca fura a costa). */
  roof: 8, minTop: 70, erode: 5,
  /** Nível dos lagos (a água ocupa o ar com Y ≤ `water`). */
  water: 2,
  /** Pilares: ruído de escala `scale`; onde passa de `threshold` (e a máscara de `minMask`), a coluna fica de pé. */
  pillar: { scale: 11, threshold: 0.55, minMask: 0.4 },
  /** A torre da escada: centro (célula), Y do piso da antecâmara (topo) e do salão (pé), subida por volta, raios interno e externo da rampa, parede da torre, altura livre e raio de calma em volta. */
  tower: { x: 7, z: -36, top: 67, foot: 10, pitch: 14, rIn: 3.5, rOut: 7, rWall: 9, height: 4, calm: 22 },
  /** Poças em platôs (aquífero, v120): onde o piso fica ≥ `minAbove` acima do nível dos lagos e o ruído de escala `scale` passa de `threshold`, o piso afunda `depth` blocos e a água sobe até 1 abaixo do piso de antes. */
  pool: { scale: 9, threshold: 0.72, minAbove: 3, depth: 2 },
  /** Espiral funda (v121, ADR 0250): a mesma escada segue além da porta do salão até `deepBottom` (o piso do labirinto). */
  deepBottom: -40,
  /** Fim das tochas: uma a cada 1/`torchTurn` de volta. */
  torchTurn: 5,
  /** Teias no teto do salão (v123, ADR 0253): chance por coluna e, nos cantos (coluna vizinha sem salão ou com teto mais baixo), uma maior. */
  web: { open: 0.012, corner: 0.12 },
} as const;

export interface CaveTorch { x: number; y: number; z: number; id: number }
export interface Cave {
  /** `-1` = não é da caverna (vale o terreno); senão o bloco: ar, lago ou tocha. */
  blockAt(x: number, y: number, z: number): number;
  /** Piso e teto do salão na coluna (`null` se a coluna não tem salão). */
  hall(x: number, z: number): { floor: number; ceil: number } | null;
  readonly torches: readonly CaveTorch[];
}

const N = 128, MIN = -64;
const idx = (x: number, z: number): number => (z - MIN) * N + (x - MIN);
const inGrid = (x: number, z: number): boolean => x >= MIN && x < MIN + N && z >= MIN && z < MIN + N;
const smooth = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const n01 = (n: Noise, x: number, z: number): number => Math.min(1, Math.max(0, 0.5 + 0.5 * n.noise2(x, z) / 0.75));

export function buildCave(seed: number, topAt: (x: number, z: number) => number, pools = false, deep = false, webs = false): Cave {
  const { tower: t } = CAVE;
  const nF = new Noise((seed ^ 0x51ed270b) >>> 0), nH = new Noise((seed ^ 0x2c1b3c6d) >>> 0), nM = new Noise((seed ^ 0x6a09e667) >>> 0), nP = new Noise((seed ^ 0x3c6ef372) >>> 0), nQ = new Noise((seed ^ 0x1f83d9ab) >>> 0);
  const level = new Int16Array(N * N).fill(CAVE.water), floor = new Int16Array(N * N).fill(0), ceil = new Int16Array(N * N).fill(-1), has = new Uint8Array(N * N);
  const cx = t.x + 0.5, cz = t.z + 0.5;
  // 1) a altura do chão natural, erodida: o salão nunca chega perto da costa nem de um penhasco
  const tops = new Int16Array(N * N);
  for (let z = MIN; z < MIN + N; z++) for (let x = MIN; x < MIN + N; x++) tops[idx(x, z)] = topAt(x, z);
  const eroded = (x: number, z: number): number => { let m = 9999; for (let dz = -CAVE.erode; dz <= CAVE.erode; dz++) for (let dx = -CAVE.erode; dx <= CAVE.erode; dx++) { const xx = x + dx, zz = z + dz; m = Math.min(m, inGrid(xx, zz) ? tops[idx(xx, zz)] : 0); } return m; };
  // 2) o mapa de altura do salão
  for (let z = MIN; z < MIN + N; z++) for (let x = MIN; x < MIN + N; x++) {
    const e = ((x - CAVE.center.x) / CAVE.rx) ** 2 + ((z - CAVE.center.z) / CAVE.rz) ** 2;
    const m = 1 - e + 0.25 * (n01(nM, x / 23 + 7.3, z / 23 + 3.1) - 0.5);
    if (m <= CAVE.edge) continue;
    const r = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (r <= t.rWall) continue; // a torre é rocha: o salão a contorna
    const mt = eroded(x, z);
    if (mt < CAVE.minTop) continue;
    let f = CAVE.floorBase + CAVE.floorAmp * (2 * n01(nF, x / 29 + 1.7, z / 29 + 9.2) - 1);
    let h = CAVE.heightBase + CAVE.heightAmp * n01(nH, x / 17 + 4.4, z / 17 + 2.6);
    const w = smooth((r - (t.calm - 10)) / 10); // em volta da torre o piso é o do pé dela e o salão é alto
    f = t.foot * (1 - w) + f * w; h = 18 * (1 - w) + h * w;
    h *= smooth((m - CAVE.edge) / CAVE.soft);
    let fl = Math.round(f);
    const ce = Math.min(Math.round(f + h), mt - CAVE.roof);
    if (ce - fl < CAVE.minHeight) continue;
    if (pools && r > t.calm + 2 && fl >= CAVE.water + CAVE.pool.minAbove && n01(nQ, x / CAVE.pool.scale + 2.1, z / CAVE.pool.scale + 6.7) > CAVE.pool.threshold) { level[idx(x, z)] = fl - 1; fl -= CAVE.pool.depth; } // poça em platô (aquífero)
    // pilares (longe da torre, no miolo do salão)
    if (r > t.calm + 2 && m > CAVE.pillar.minMask && n01(nP, x / CAVE.pillar.scale + 5.5, z / CAVE.pillar.scale + 8.8) > CAVE.pillar.threshold) continue;
    floor[idx(x, z)] = fl; ceil[idx(x, z)] = ce; has[idx(x, z)] = 1;
  }
  // 3) a escada em espiral: dentro da torre, o ar da rampa e a porta no pé
  const phi0 = Math.PI / 2; // a volta começa ao sul do centro (a antecâmara fica em volta)
  const turn = (x: number, z: number): { r: number; s: number } => {
    const dx = x + 0.5 - cx, dz = z + 0.5 - cz;
    return { r: Math.hypot(dx, dz), s: (((Math.atan2(dz, dx) - phi0) / (2 * Math.PI)) % 1 + 1) % 1 };
  };
  const bottom = deep ? CAVE.deepBottom : t.foot, total = (t.top - bottom) / t.pitch, endS = ((t.top - t.foot) / t.pitch) % 1; // a porta do salão fica onde a rampa cruza `foot`
  const ramp = (x: number, y: number, z: number): boolean => {
    const { r, s } = turn(x, z);
    if (r < t.rIn || r >= t.rOut) return false;
    const k0 = Math.floor((t.top - y) / t.pitch - s);
    for (let k = Math.max(0, k0 - 1); k <= k0 + 1; k++) {
      const f = Math.round(t.top - (s + k) * t.pitch);
      if (f < bottom) continue;
      if (y >= f && y < f + t.height) return true;
    }
    return false;
  };
  const door = (x: number, y: number, z: number): boolean => {
    const { r, s } = turn(x, z), ds = Math.min(Math.abs(s - endS), 1 - Math.abs(s - endS));
    return r >= t.rOut && r <= t.rWall + 1.5 && ds <= 0.06 && y >= t.foot && y < t.foot + t.height;
  };
  const torches: CaveTorch[] = [];
  const carvedHere = (x: number, y: number, z: number): boolean => ramp(x, y, z) || door(x, y, z);
  const seen = new Set<string>();
  for (let step = 1; step < total * CAVE.torchTurn; step++) {
    const sTot = step / CAVE.torchTurn, phi = phi0 + sTot * 2 * Math.PI;
    const x = Math.round(cx + (t.rOut - 1) * Math.cos(phi) - 0.5), z = Math.round(cz + (t.rOut - 1) * Math.sin(phi) - 0.5), y = Math.round(t.top - sTot * t.pitch) + 2;
    const dx = x + 0.5 - cx, dz = z + 0.5 - cz, xDom = Math.abs(dx) >= Math.abs(dz);
    const ox = xDom ? Math.sign(dx) : 0, oz = xDom ? 0 : Math.sign(dz); // para o lado de fora: aí precisa de parede
    const key = `${x},${y},${z}`;
    if (seen.has(key) || !ramp(x, y, z) || carvedHere(x + ox, y, z + oz) || ramp(x, y - 2, z) === false) continue;
    seen.add(key);
    torches.push({ x, y, z, id: wallTorchId(xDom ? (dx > 0 ? 3 : 1) : dz > 0 ? 2 : 0) }); // a chama vira para o eixo da torre
  }
  const torchAt = new Map(torches.map((c) => [`${c.x},${c.y},${c.z}`, c.id]));
  const isWeb = (x: number, y: number, z: number): boolean => {
    const i = idx(x, z);
    if (y !== ceil[i] || y <= level[i] || Math.abs(x - t.x) <= t.rWall + 2 && Math.abs(z - t.z) <= t.rWall + 2) return false; // só no teto, nunca sobre a água nem junto da escada
    const corner = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !inGrid(x + dx, z + dz) || !has[idx(x + dx, z + dz)] || ceil[idx(x + dx, z + dz)] < y);
    return hash2(seed ^ 0x7e1b, x, z) < (corner ? CAVE.web.corner : CAVE.web.open);
  };
  const yLo = Math.min(CAVE.floorBase - CAVE.floorAmp - 1 - CAVE.pool.depth, bottom), yHi = t.top + t.height;
  return {
    torches,
    hall: (x, z) => (inGrid(x, z) && has[idx(x, z)] ? { floor: floor[idx(x, z)], ceil: ceil[idx(x, z)] } : null),
    blockAt(x, y, z) {
      if (y < yLo || y > yHi) return -1;
      const tc = torchAt.get(`${x},${y},${z}`);
      if (tc) return tc;
      if (Math.abs(x - t.x) <= t.rWall + 2 && Math.abs(z - t.z) <= t.rWall + 2 && carvedHere(x, y, z)) return T.AIR;
      if (inGrid(x, z) && has[idx(x, z)] && y >= floor[idx(x, z)] && y <= ceil[idx(x, z)]) return y <= level[idx(x, z)] ? T.LAKE : webs && isWeb(x, y, z) ? T.COBWEB : T.AIR;
      return -1;
    },
  };
}
