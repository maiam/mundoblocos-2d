import { hash2 } from '../../world/random';
import { T, wallTorchId } from '../voxel';

/**
 * **Labirinto das Aranhas** (ADR 0250, `COSTA_GENERATOR_VERSION` 121; entrega 4a de 4, só a sala 102): um andar de corredores sob o salão da caverna (ADR 0248), no estilo do Covil das Aranhas do Orvalis 2D
 * (`docs/archive/2d/dungeon.md`): grade de nós, **árvore geradora "growing tree"** (75 % o nó mais recente → caminhos longos; 25 % um qualquer → bifurcações), becos sem saída, circuitos, câmaras de 2 × 2 nós e a
 * **câmara da Rainha** num canto, com **uma única passagem** para o nó mais fundo da árvore. Corredores de 3 de largura por 4 de altura. A escada em espiral da torre (`caverna.ts`, `deep`) desce até o **salão
 * redondo** (hub) no centro, em volta do pilar; de lá saem os corredores. Função pura da seed: nada é sorteado em execução. Sem teia, sem baú, sem lava.
 */
export const MAZE = {
  x0: -24, z0: -60, nx: 16, nz: 12, pitch: 4, open: 3,
  floor: -40, height: 4, chamberHeight: 6,
  hubR: 12, hubInner: 3.5,        // salão redondo em volta da torre: raio e pilar central (a rampa da torre é o anel de 3,5 a 7)
  loops: 0.09, rooms: 3, entranceChance: 0.35, torchChance: 0.1,
  chamberNodes: 3, // a câmara da Rainha ocupa 3 × 3 nós (11 × 11 blocos)
  /** Teias no teto (v123, ADR 0253): chance por coluna de corredor, e nos cantos (coluna com parede ao lado). */
  web: { open: 0.025, corner: 0.18 },
} as const;

export interface MazeTorch { x: number; y: number; z: number; id: number }
export interface Maze {
  /** `-1` = não é do labirinto (vale o terreno); senão ar ou tocha. */
  blockAt(x: number, y: number, z: number): number;
  /** Ar escavado do labirinto (sem o que é a câmara da Rainha). */
  spawnable(x: number, y: number, z: number): boolean;
  /** Ar escavado, qualquer parte. */
  carved(x: number, y: number, z: number): boolean;
  readonly torches: readonly MazeTorch[];
  /** A câmara da Rainha: caixa em blocos (x0..x1, z0..z1 inclusive), piso e altura; `passage` = o corredor que a liga ao nó mais fundo (célula do nó). */
  readonly chamber: { x0: number; x1: number; z0: number; z1: number; floor: number; height: number; cx: number; cz: number; passage: { x: number; z: number } };
  /** Entradas do salão redondo para o labirinto (células dos nós). */
  readonly entrances: ReadonlyArray<{ x: number; z: number }>;
  readonly stats: { nodes: number; deadEnds: number; loops: number; rooms: number; depth: number };
}

const K_MAZE = 0, K_HUB = 1, K_CHAMBER = 2;

export function buildMaze(seed: number, hubX: number, hubZ: number, webs = false): Maze {
  const M = MAZE, { nx, nz, pitch } = M, N = nx * nz, s0 = (seed ^ 0x6d617a65) >>> 0;
  const rnd = (a: number, b = 0): number => hash2(s0, a, b);
  const nid = (i: number, j: number): number => j * nx + i, inG = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < nx && j < nz;
  const ox0 = (i: number): number => M.x0 + i * pitch, oz0 = (j: number): number => M.z0 + j * pitch;
  const kind = new Uint8Array(N);
  // 1) salão redondo: todo nó que tem alguma célula a até `hubR` do centro vira parte dele
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let dz = 0; dz < M.open; dz++) for (let dx = 0; dx < M.open; dx++) if (Math.hypot(ox0(i) + dx + 0.5 - hubX, oz0(j) + dz + 0.5 - hubZ) <= M.hubR) kind[nid(i, j)] = K_HUB;
  // 2) câmara da Rainha: o canto de 3 × 3 nós mais longe do salão
  const cn = M.chamberNodes, corners = [[0, 0], [nx - cn, 0], [0, nz - cn], [nx - cn, nz - cn]];
  let best = -1, ci = 0, cj = 0;
  corners.forEach(([i, j], k) => { const d = Math.hypot(ox0(i) + 5.5 - hubX, oz0(j) + 5.5 - hubZ) + rnd(900 + k) * 0.01; if (d > best) { best = d; ci = i; cj = j; } });
  for (let j = cj; j < cj + cn; j++) for (let i = ci; i < ci + cn; i++) kind[nid(i, j)] = K_CHAMBER;
  // arestas: `east[id]` liga (i, j)–(i+1, j); `south[id]` liga (i, j)–(i, j+1)
  const east = new Uint8Array(N), south = new Uint8Array(N);
  const link = (a: number, b: number): void => { if (b === a + 1) east[a] = 1; else if (b === a - 1) east[b] = 1; else if (b === a + nx) south[a] = 1; else south[b] = 1; };
  const linked = (a: number, b: number): boolean => (b === a + 1 ? !!east[a] : b === a - 1 ? !!east[b] : b === a + nx ? !!south[a] : !!south[b]);
  const nbrs = (i: number, j: number): Array<[number, number]> => ([[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as Array<[number, number]>).filter(([a, b]) => inG(a, b));
  const valid = (i: number, j: number): boolean => kind[nid(i, j)] === K_MAZE;
  // 3) entradas do salão: nós de labirinto encostados no salão
  const adj: Array<{ i: number; j: number; h: number }> = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (valid(i, j)) for (const [a, b] of nbrs(i, j)) if (kind[nid(a, b)] === K_HUB) { adj.push({ i, j, h: nid(a, b) }); break; }
  if (!adj.length) throw new Error('labirinto sem encontro com o salão');
  const first = adj[Math.floor(rnd(1) * adj.length)];
  // 4) árvore geradora (growing tree)
  const depth = new Int16Array(N).fill(-1), order: number[] = [nid(first.i, first.j)];
  depth[order[0]] = 0; const active = [order[0]]; let step = 0, nodes = 1;
  while (active.length) {
    step++;
    const k = rnd(10, step) < 0.75 ? active.length - 1 : Math.floor(rnd(11, step) * active.length), id = active[k], i = id % nx, j = (id / nx) | 0;
    const cand = nbrs(i, j).filter(([a, b]) => valid(a, b) && depth[nid(a, b)] < 0);
    if (!cand.length) { active.splice(k, 1); continue; }
    const [a, b] = cand[Math.floor(rnd(12, step) * cand.length)], t = nid(a, b);
    link(id, t); depth[t] = depth[id] + 1; active.push(t); nodes++;
  }
  // a entrada principal e as extras (cada nó encostado no salão abre com `entranceChance`)
  const entrances: Array<{ x: number; z: number }> = [], hubEdge = (e: { i: number; j: number; h: number }): void => { link(nid(e.i, e.j), e.h); entrances.push({ x: ox0(e.i) + 1, z: oz0(e.j) + 1 }); };
  hubEdge(first);
  adj.forEach((e, k) => { if ((e.i !== first.i || e.j !== first.j) && depth[nid(e.i, e.j)] >= 0 && rnd(20, k) < M.entranceChance) hubEdge(e); });
  // 5) câmara da Rainha: uma única passagem, para o nó mais fundo que a encosta
  let pass: { a: number; b: number } | null = null, pd = -1;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (valid(i, j) && depth[nid(i, j)] >= 0) for (const [a, b] of nbrs(i, j)) if (kind[nid(a, b)] === K_CHAMBER && depth[nid(i, j)] > pd) { pd = depth[nid(i, j)]; pass = { a: nid(i, j), b: nid(a, b) }; }
  if (!pass) throw new Error('câmara da Rainha sem vizinho');
  link(pass.a, pass.b);
  // 6) circuitos e câmaras (só entre nós de labirinto, nunca com a câmara da Rainha)
  let loops = 0, rooms = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (valid(i, j) && depth[nid(i, j)] >= 0) for (const [a, b] of [[i + 1, j], [i, j + 1]] as Array<[number, number]>) {
    if (!inG(a, b) || !valid(a, b) || depth[nid(a, b)] < 0 || linked(nid(i, j), nid(a, b)) || rnd(30 + (a > i ? 0 : 1), nid(i, j)) >= M.loops) continue;
    link(nid(i, j), nid(a, b)); loops++;
  }
  for (let r = 0, tries = 0; r < M.rooms && tries < 60; tries++) {
    const i = Math.floor(rnd(40, tries) * (nx - 1)), j = Math.floor(rnd(41, tries) * (nz - 1));
    if (![[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].every(([a, b]) => valid(a, b) && depth[nid(a, b)] >= 0)) continue;
    link(nid(i, j), nid(i + 1, j)); link(nid(i, j + 1), nid(i + 1, j + 1)); link(nid(i, j), nid(i, j + 1)); link(nid(i + 1, j), nid(i + 1, j + 1)); r++; rooms++;
  }
  // nós de labirinto que a árvore não alcançou (cercados pelo salão e pela câmara) ficam rocha
  const isOpenEdge = (a: number, b: number): boolean => (kind[a] === K_HUB && kind[b] === K_HUB) || (kind[a] === K_CHAMBER && kind[b] === K_CHAMBER) || linked(a, b);
  const nodeOpen = (id: number): boolean => kind[id] !== K_MAZE || depth[id] >= 0;
  let deadEnds = 0, maxDepth = 0;
  for (let id = 0; id < N; id++) {
    if (kind[id] !== K_MAZE || depth[id] < 0) continue;
    maxDepth = Math.max(maxDepth, depth[id]);
    const i = id % nx, j = (id / nx) | 0;
    if (nbrs(i, j).filter(([a, b]) => linked(id, nid(a, b))).length + (adj.some((e) => e.i === i && e.j === j && entrances.some((q) => q.x === ox0(i) + 1 && q.z === oz0(j) + 1)) ? 0 : 0) === 1) deadEnds++;
  }
  const chamber = { x0: ox0(ci), x1: ox0(ci) + cn * pitch - 2, z0: oz0(cj), z1: oz0(cj) + cn * pitch - 2, floor: M.floor, height: M.chamberHeight, cx: ox0(ci) + (cn * pitch - 1) / 2, cz: oz0(cj) + (cn * pitch - 1) / 2, passage: { x: ox0(pass.a % nx) + 1, z: oz0((pass.a / nx) | 0) + 1 } };
  const rOf = (x: number, z: number): number => Math.hypot(x + 0.5 - hubX, z + 0.5 - hubZ);
  const heightAt = (id: number, id2: number): number => (kind[id] === K_CHAMBER || kind[id2] === K_CHAMBER) ? M.chamberHeight : M.height;
  /** Ar do labirinto na coluna (x, z) a que altura? 0 = rocha. */
  const colHeight = (x: number, z: number): number => {
    const dx = x - M.x0, dz = z - M.z0;
    if (dx < 0 || dz < 0 || dx >= nx * pitch || dz >= nz * pitch) return 0;
    const i = Math.floor(dx / pitch), j = Math.floor(dz / pitch), ox = dx - i * pitch, oz = dz - j * pitch, id = nid(i, j);
    let h = 0;
    const r = rOf(x, z);
    if (r <= M.hubR && r >= M.hubInner) h = M.height; // o salão redondo
    if (ox < M.open && oz < M.open) { if (nodeOpen(id) && !(kind[id] === K_HUB && r < M.hubInner)) h = Math.max(h, kind[id] === K_CHAMBER ? M.chamberHeight : M.height); }
    else if (ox === M.open && oz < M.open) { if (i + 1 < nx && isOpenEdge(id, id + 1) && nodeOpen(id) && nodeOpen(id + 1) && !(r < M.hubInner)) h = Math.max(h, heightAt(id, id + 1)); }
    else if (oz === M.open && ox < M.open) { if (j + 1 < nz && isOpenEdge(id, id + nx) && nodeOpen(id) && nodeOpen(id + nx) && !(r < M.hubInner)) h = Math.max(h, heightAt(id, id + nx)); }
    else if (i + 1 < nx && j + 1 < nz) { const a = id, b = id + 1, c = id + nx, d = id + nx + 1; if (isOpenEdge(a, b) && isOpenEdge(a, c) && isOpenEdge(b, d) && isOpenEdge(c, d) && nodeOpen(a) && nodeOpen(b) && nodeOpen(c) && nodeOpen(d) && r >= M.hubInner) h = Math.max(h, Math.max(heightAt(a, b), heightAt(c, d))); }
    return h;
  };
  const carved = (x: number, y: number, z: number): boolean => { const h = colHeight(x, z); return h > 0 && y >= M.floor && y < M.floor + h; };
  const inChamber = (x: number, z: number): boolean => x >= chamber.x0 && x <= chamber.x1 && z >= chamber.z0 && z <= chamber.z1;
  // 7) tochas: oito em volta do salão redondo e uma ou outra nos corredores (esparsas: a escuridão faz parte do covil)
  const torches: MazeTorch[] = [], ty = M.floor + 1, seen = new Set<string>();
  const tryTorch = (x: number, z: number, ox: number, oz: number): boolean => {
    const k = `${x},${z}`;
    if (seen.has(k) || !carved(x, ty, z) || carved(x + ox, ty, z + oz) || carved(x + ox, ty - 1, z + oz) || !carved(x, ty + 1, z)) return false;
    seen.add(k); torches.push({ x, y: ty, z, id: wallTorchId(ox > 0 ? 3 : ox < 0 ? 1 : oz > 0 ? 2 : 0) }); return true;
  };
  for (let a = 0; a < 8; a++) {
    const phi = (a / 8) * Math.PI * 2 + 0.3;
    for (let r = M.hubR; r > M.hubInner + 1; r -= 0.5) {
      const x = Math.floor(hubX + r * Math.cos(phi)), z = Math.floor(hubZ + r * Math.sin(phi));
      if (!carved(x, ty, z)) continue;
      const xDom = Math.abs(Math.cos(phi)) >= Math.abs(Math.sin(phi));
      if (!tryTorch(x, z, xDom ? Math.sign(Math.cos(phi)) : 0, xDom ? 0 : Math.sign(Math.sin(phi)))) { /* sem parede atrás: sem tocha neste ângulo */ }
      break;
    }
  }
  for (let id = 0; id < N; id++) {
    if (kind[id] !== K_MAZE || depth[id] < 0 || rnd(50, id) >= M.torchChance) continue;
    const i = id % nx, j = (id / nx) | 0, side = Math.floor(rnd(51, id) * 4), x = ox0(i), z = oz0(j);
    for (let q = 0; q < 4; q++) {
      const sd = (side + q) % 4, [px, pz, wx, wz] = sd === 0 ? [x + 2, z + 1, 1, 0] : sd === 1 ? [x, z + 1, -1, 0] : sd === 2 ? [x + 1, z + 2, 0, 1] : [x + 1, z, 0, -1];
      if (!inChamber(px, pz) && tryTorch(px, pz, wx, wz)) break;
    }
  }
  // 8) teias (v123, ADR 0253): no teto dos corredores, mais nos cantos; nunca no salão redondo, na câmara da Rainha nem sobre uma tocha
  const isWeb = (x: number, y: number, z: number): boolean => {
    if (y !== M.floor + M.height - 1 || colHeight(x, z) !== M.height || inChamber(x, z) || rOf(x, z) <= M.hubR) return false;
    if (torches.some((t) => t.x === x && t.z === z)) return false;
    const corner = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !carved(x + dx, y, z + dz));
    return hash2(s0 ^ 0x7e1a, x, z) < (corner ? M.web.corner : M.web.open);
  };
  return {
    torches, chamber, entrances, carved, stats: { nodes, deadEnds, loops, rooms, depth: maxDepth },
    spawnable: (x, y, z) => carved(x, y, z) && !inChamber(x, z),
    blockAt(x, y, z) {
      if (y < M.floor || y >= M.floor + M.chamberHeight) return -1;
      for (const t of torches) if (t.x === x && t.y === y && t.z === z) return t.id;
      if (!carved(x, y, z)) return -1;
      return webs && isWeb(x, y, z) ? T.COBWEB : 0;
    },
  };
}
