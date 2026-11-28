import { hash2 } from '../world/random';
import { faunaYaw, rayAabb, type AabbBox } from './fauna';
import { newBody, stepBody, type Body } from './physics';
import type { GrunhoPose } from './grunho';
import type { TitanVolume } from './volume';

/**
 * NPCs do Orvalis (ADR 0152): gente da aldeia que **não luta nem sofre dano** e fala quando se toca nela. O primeiro é o **Bento Barrodoce**, anão fazendeiro da Aldeia da Costa (sala 102).
 * Regras aprovadas pelo dono (ADR 0116): rotina de trabalho no talhão (anda entre pontos da horta e capina com a enxada, dia e noite igual), só fala (sem comércio), invulnerável e
 * ignorado pelo Grunho, do tamanho do Grunho (1,6 m). Puro, sem DOM e sem `Math.random()` (sorteios por `hash2`): rodável na sala (ADR 0104). Estado só de execução (a posição inicial e a rota
 * vêm da geração do mapa, `TerrainGen.npcs`): não vai ao save.
 */
export interface NpcDef {
  id: string;
  name: string;
  /** Ofício, mostrado na mira. */
  role: string;
  /** Caixa de toque (m): largura × altura. */
  width: number; height: number;
  /** Velocidade de caminhada (m/s). */
  walk: number;
  /** O que faz nas paradas de trabalho: `hoe` (capina com a enxada, o Bento) ou `feed` (joga ração, a Amélia). */
  work: 'hoe' | 'feed';
  /** Falas (provisórias, do dono: o texto da ficha); uma por toque, sorteada. */
  lines: readonly string[];
}

export const NPCS: Readonly<Record<string, NpcDef>> = {
  bento: {
    id: 'bento', name: 'Bento Barrodoce', role: 'Fazendeiro', width: 0.8, height: 1.6, walk: 1.0, work: 'hoe', // do tamanho do Grunho (0,8 × 1,6 m)
    lines: [
      'Bom dia! A abóbora que batizei de Rei Gregório está quase pronta para a coroação.',
      'Toda colheita é uma coroação, e eu sou o mestre de cerimônias.',
      'Cuidado com os canteiros: cada broto aqui é súdito da coroa.',
      'Se o trigo estiver dourado, é sinal de que o reino vai bem.',
      'Minha Amélia diz que as abóboras-reis rendam a melhor sopa. Que traição!',
      'Quem planta com paciência colhe com reverência. Vossa Majestade, a Batata, agradece.',
    ],
  },
  amelia: {
    id: 'amelia', name: 'Amélia Barrodoce', role: 'Pomareira', width: 0.8, height: 1.6, walk: 1.0, work: 'feed', // do tamanho do Bento e do Grunho
    lines: [
      'Bom dia! Se for para a horta, não deixe o Bento batizar mais abóboras: já são reis demais.',
      'As galinhas comem melhor do que muita gente do reino.',
      'Maçã boa é a que ainda está na árvore. A do cesto já é conversa de sopa.',
      'Rei de abóbora não paga imposto, mas rende uma sopa de primeira.',
      'O Bento diz que a colheita é uma coroação. Eu digo que é segunda-feira.',
      'Se sobrar ração, deixe no cocho. Galinha agradecida bota o dobro.',
    ],
  },
};

/** Parada da rota: o ponto (centro de célula), para onde olha ao trabalhar e quantos segundos trabalha (0 = só passa). */
export interface NpcStop { x: number; z: number; faceX: number; faceZ: number; workS: number }
export interface NpcSpec { id: string; def: string; x: number; y: number; z: number; route: readonly NpcStop[] }

export type NpcPhase = 'walk' | 'work';
export interface Npc {
  id: string;
  def: NpcDef;
  body: Body;
  /** Giro do modelo (`rotation.y`; o modelo olha para −Z com 0, `faunaYaw`). */
  yaw: number;
  phase: NpcPhase;
  /** Segundos na fase atual. */
  t: number;
  route: readonly NpcStop[];
  /** Índice da parada para onde vai (ou onde trabalha). */
  stop: number;
  /** Segundos presos no caminho (pula a parada se passar de `STUCK_S`). */
  stuck: number;
  clock: number;
  seed: number;
}

const WALK_REF = 4.3; // a caminhada do jogador (physics.ts): o `stepBody` lê a entrada como fração dela
const STUCK_S = 6, ARRIVE = 0.25;
/** Duração do ciclo de uma enxadada (s). */
export const HOE_CYCLE_S = 1.6;
/** Duração do ciclo de um punhado de ração (s). */
export const FEED_CYCLE_S = 2.2;

export function newNpc(sp: NpcSpec, seed: number): Npc {
  const def = NPCS[sp.def];
  if (!def) throw new Error(`NPC desconhecido: ${sp.def}`);
  const first = sp.route[0];
  return { id: sp.id, def, body: newBody(sp.x, sp.y, sp.z), yaw: first ? faunaYaw(first.faceX - sp.x, first.faceZ - sp.z) : 0, phase: 'walk', t: 0, route: sp.route, stop: 0, stuck: 0, clock: 0, seed: Math.floor(hash2(seed, sp.id.length * 131 + sp.id.charCodeAt(0), 61) * 4294967296) };
}

export const newNpcsFromSpecs = (specs: readonly NpcSpec[], seed: number): Npc[] => specs.map((sp) => newNpc(sp, seed));
export const npcSpecs = (g: { npcs?: readonly NpcSpec[] }): NpcSpec[] => [...(g.npcs ?? [])];

/** Um passo: anda até a parada, trabalha nela e segue para a próxima (a rota é circular). Devolve se está andando (pose). */
export function stepNpc(n: Npc, vol: TitanVolume, dt: number): { moving: boolean } {
  n.clock += dt; n.t += dt;
  const b = n.body, st = n.route[n.stop];
  if (!st) { stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; }
  let dirX = 0, dirZ = 0, speed = 0;
  if (n.phase === 'work') {
    n.yaw = faunaYaw(st.faceX - b.x, st.faceZ - b.z);
    if (n.t >= st.workS) { n.stop = (n.stop + 1) % n.route.length; n.phase = 'walk'; n.t = 0; n.stuck = 0; }
  } else {
    const dx = st.x - b.x, dz = st.z - b.z, d = Math.hypot(dx, dz);
    if (d < ARRIVE || n.stuck > STUCK_S) {
      n.stuck = 0; n.t = 0;
      if (st.workS > 0 && d < ARRIVE + 0.5) n.phase = 'work'; else n.stop = (n.stop + 1) % n.route.length; // preso longe da parada: segue sem trabalhar
    } else {
      dirX = dx / d; dirZ = dz / d; speed = n.def.walk / WALK_REF; n.yaw = faunaYaw(dirX, dirZ); n.stuck += dt;
    }
  }
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump: false }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05 };
}

/** Caixa de toque: centrada nos pés (x, z), de y a y + altura. */
export const npcBox = (n: Npc): AabbBox => {
  const h = n.def.width / 2;
  return { x0: n.body.x - h, y0: n.body.y, z0: n.body.z - h, x1: n.body.x + h, y1: n.body.y + n.def.height, z1: n.body.z + h };
};

/** NPC na mira: o raio do olhar contra a caixa de cada NPC até `reach` m, escondido por bloco mais perto; vence o mais perto. */
export function npcAim(list: readonly Npc[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, blockDist = Infinity): { index: number; dist: number } | null {
  let best: { index: number; dist: number } | null = null;
  list.forEach((n, index) => {
    const t0 = rayAabb(ox, oy, oz, dx, dy, dz, npcBox(n));
    if (t0 === null || t0 > reach || t0 >= blockDist) return;
    if (!best || t0 < best.dist) best = { index, dist: t0 };
  });
  return best;
}

/** A fala do `count`-ésimo toque: sorteada pela seed da sala, pelo NPC e pela contagem (a mesma sequência para quem repete a partida). */
export const npcLine = (n: Npc, seed: number, count: number): string => n.def.lines[Math.floor(hash2(seed, n.seed % 100000, count + 7) * n.def.lines.length) % n.def.lines.length];

/** Pose (a mesma forma do Grunho, que o `GrunhoView` lê): andando, pernas e braços em contrafase (com a enxada ao ombro, no Bento); trabalhando, o braço da enxada sobe e desce olhando para o chão (`hoe`) ou o braço varre à frente jogando ração (`feed`). */
export function npcPose(n: Npc, moving: boolean): GrunhoPose {
  const c = n.clock, w = c * 6, s = Math.sin(w) * (moving ? 0.5 : 0);
  if (n.phase === 'work' && !moving && n.def.work === 'feed') {
    const p = (n.t % FEED_CYCLE_S) / FEED_CYCLE_S; // 0 → 1 por punhado: o braço desce ao cesto (0–0,3), varre à frente (0,3–0,6) e volta
    const armR = p < 0.3 ? -0.1 - 0.5 * (p / 0.3) : p < 0.6 ? -0.6 - 0.9 * ((p - 0.3) / 0.3) : -1.5 + 1.4 * ((p - 0.6) / 0.4);
    return { legs: [0, 0], armL: -0.15, armR, headYaw: 0, headPitch: 0.3, bob: 0 };
  }
  if (n.phase === 'work' && !moving) {
    const p = ((n.t % HOE_CYCLE_S) / HOE_CYCLE_S); // 0 → 1 por enxadada: levanta (0–0,55), desce rápido (0,55–0,75), recupera
    const armR = p < 0.55 ? -2.0 * (p / 0.55) : p < 0.75 ? -2.0 + 1.9 * ((p - 0.55) / 0.2) : -0.1;
    return { legs: [0, 0], armL: 0.1, armR, headYaw: 0, headPitch: 0.25, bob: 0 };
  }
  return { legs: [s, -s], armL: s * 0.8, armR: n.def.work === 'hoe' ? -0.6 - s * 0.3 : -s * 0.5, headYaw: moving ? 0 : Math.sin(c * 0.7 + n.seed) * 0.2, headPitch: 0, bob: moving ? Math.abs(Math.sin(w)) * 0.02 : 0 };
}
