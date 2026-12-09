import { hash2 } from '../world/random';
import { faunaYaw, rayAabb, type AabbBox } from './fauna';
import { collides, newBody, stepBody, type Body } from './physics';
import type { GrunhoPose } from './grunho';
import type { TitanVolume } from './volume';
import type { Mind } from './goap';
import { Inventory, type InventoryData } from './inventory';
import { Item } from './items';
import { clampToVillage, inVillage, VILLA, type Village } from './villa';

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
  /** O que faz nas paradas de trabalho: `hoe` (capina com a enxada, o Bento), `feed` (joga ração, a Amélia), `inspect` (o Tomé se abaixa e inspeciona, ADR 0203) ou `guard` (o Gaspar faz a ronda, olha em volta com a espada na mão, ADR 0203). */
  work: 'hoe' | 'feed' | 'inspect' | 'guard';
  /** Falas (provisórias, do dono: o texto da ficha); uma por toque, sorteada. */
  lines: readonly string[];
  /** Falas da conversa do meio-dia com o outro NPC (ADR 0155), uma por vez, em sequência. */
  chatter: readonly string[];
  /** O que a bolsa tem quando o NPC nasce (ADR 0160, Fase 2; valores provisórios, a calibrar): o suficiente para começar o ciclo. */
  kit: ReadonlyArray<readonly [item: number, count: number]>;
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
    kit: [[Item.SEMENTE_TRIGO, 6], [Item.CENOURA, 6], [Item.BATATA, 6], [Item.SEMENTE_BETERRABA, 6]], // 6 de cada para plantar (ADR 0160, provisório)
    chatter: ['Amélia, a abóbora Rei Gregório será coroada amanhã. Já ensaiei o discurso!', 'O trigo está tão dourado hoje que merece título de duque.', 'Sopa de rei? Só depois da cerimônia, minha querida.'],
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
    kit: [[Item.TRIGO, 12], [Item.CENOURA, 4], [Item.BATATA, 4], [Item.SEMENTE_TRIGO, 8]], // estoque da casa calibrado por simulação (ADR 0160, v0.251.0): leva vacas, galinhas e ovelhas a 6 sem esperar o trigo do Bento (~2 dias)
    chatter: ['Bento, rei de abóbora não paga imposto, mas rende uma sopa e tanto.', 'As galinhas já comeram duas vezes e ainda pedem mais.', 'Se for coroar mais um legume, avisa antes: eu quero o cetro de colher.'],
  },
  // ADR 0203: filho do Bento e da Amélia; 14 anos, **menor** que os adultos (modelo de 1,49 m); só fala, rota de inspeção, sem GOAP nem bolsa útil (falas provisórias do texto da ficha do Drive)
  tome: {
    id: 'tome', name: 'Tomé Barrodoce', role: 'Aprendiz de apicultor', width: 0.8, height: 1.5, walk: 1.1, work: 'inspect',
    lines: [
      'Oi! Estou fazendo a ronda das colmeias. Não tenho nenhuma ainda, mas já cumprimento todas.',
      'Meu pai batiza abóboras, minha mãe alimenta galinhas e eu converso com abelhas. Somos uma família ocupada.',
      'O balde é para o mel. Por enquanto está vazio, mas é treino.',
      'Quando eu tiver uma colmeia, ela vai se chamar Dona Zunzum.',
      'Meu tio Gaspar diz que a ronda é coisa séria. Eu digo que as abelhas também.',
      'Sardas? Herdei da mamãe. O nariz é do papai e o topete é todo meu.',
    ],
    chatter: ['Pai, a Dona Zunzum ainda não existe, mas já tem endereço: aquele canto ali.', 'Mãe, hoje conversei com sete abelhas. Seis não responderam.', 'Tio Gaspar, posso segurar a espada? Só um pouquinho. Pouquinho mesmo.'], kit: [[Item.PICARETA_MADEIRA, 1], [Item.MACHADO_MADEIRA, 1], [Item.PA_MADEIRA, 1], [Item.BALDE_MADEIRA, 1], [Item.TABUA_CARVALHO, 8], [Item.HASTE, 8], [Item.STONE, 8]], // ADR 0210: as ferramentas para desfazer obra de jogador e o material para repor pelas receitas
  },
  // ADR 0203: irmão do Bento, guardião da aldeia; 44 anos, atarracado (modelo de 1,66 m), Espada de Pedra na mão; só fala, não luta (invulnerável como os outros)
  gaspar: {
    id: 'gaspar', name: 'Gaspar Barrodoce', role: 'Guardião', width: 0.8, height: 1.7, walk: 0.9, work: 'guard',
    lines: [
      'Ronda tranquila. Os grunhos ficam do lado de fora enquanto eu estiver de pé.',
      'Dois toques no portão e as crianças sabem que a ronda acabou.',
      'Bom dia. Se ouvir um grunho, volte para dentro do muro e me chame.',
      'Sou irmão do Bento, mas a coroação de abóbora eu deixo para ele.',
      'Calma e atenção: é o que a espada pede. O resto é paciência.',
      'Meu sobrinho Tomé acha que toda ronda é uma visita. Talvez ele tenha razão.',
    ],
    chatter: ['Bento, a ronda está limpa. Sua abóbora está a salvo da realeza rival.', 'Amélia, o Tomé me seguiu a manhã inteira. Disse que era “inspeção”.', 'Tomé, espada não é brinquedo. Mas pode olhar de perto.'], kit: [[Item.ESPADA_PEDRA, 1], [Item.TABUA_CARVALHO, 2], [Item.HASTE, 4], [Item.STONE, 6]], // ADR 0210: a espada da ronda e o material para repô-la
  },
};

/** Parada da rota: o ponto (centro de célula), para onde olha ao trabalhar e quantos segundos trabalha (0 = só passa). */
export interface NpcStop { x: number; z: number; faceX: number; faceZ: number; workS: number }
/** Trilhas da aldeia (ADR 0155): pontos de passagem (centros de célula, ligados em linha reta e livres de canteiro e cerca) e as portas que se abrem no caminho. */
export interface NpcGraph {
  nodes: Readonly<Record<string, { x: number; z: number }>>;
  edges: ReadonlyArray<readonly [string, string]>;
  doors: ReadonlyArray<{ a: string; b: string; x: number; y: number; z: number }>;
}
/** O encontro do meio-dia: o ponto, para onde olha (o outro) e o nó das trilhas onde entra. */
export interface NpcMeet { via: string; x: number; z: number; faceX: number; faceZ: number }
/** A casa: o nó dentro da porta, a cama (posição dos pés deitado, altura do colchão, giro e a célula ao lado dela onde levanta). */
export interface NpcHome { via: string; bed: { x: number; y: number; z: number; yaw: number; floorY: number; approach: { x: number; z: number } } }
/** A lavoura que o GOAP do NPC mantém (ADR 0160, Fase 3): os talhões (`[x0, z0, x1, z1]` inclusivos), o nível das plantas, a meta por cultura, o nó das trilhas junto dos talhões e o baú de estoque (com o nó de onde se alcança). */
export interface FarmSpec {
  plots: ReadonlyArray<readonly [number, number, number, number]>;
  y: number; target: number; via: string;
  chest: { x: number; y: number; z: number; node: string };
}
/** O que o NPC está fazendo agora na lavoura (estado só de execução): a ação, o alvo (centro de célula) e o tempo de trabalho. */
export interface FarmAct { kind: 'plantar' | 'colher' | 'recolher' | 'guardar' | 'alimentar' | 'pegar'; sp: string; /** Nó das trilhas por onde chegar (alimentar). */ via?: string; /** Índice do animal (alimentar). */ fi?: number; tx: number; tz: number; t: number; phase: 'ir' | 'fazer' | 'voltar' }
export interface FarmRun { mind: Mind | null; act: FarmAct | null; /** Segundos até pensar de novo quando não há o que fazer. */ idle: number }
/** Criação por GOAP (ADR 0160, Fase 4): cercados (caixas), pontos de arremesso fora da cerca (cada um com o nó das trilhas por onde chegar), alcance, meta por espécie e o baú de onde pega comida. */
export interface FeedSpec {
  pens: ReadonlyArray<readonly [number, number, number, number]>;
  stands: ReadonlyArray<{ x: number; z: number; via: string }>;
  reach: number; target: number;
  chest: { x: number; y: number; z: number; node: string };
}
export interface NpcSpec {
  id: string; def: string; x: number; y: number; z: number; route: readonly NpcStop[];
  /** Roteiro do dia (ADR 0155): sem isto o NPC só trabalha na rota, dia e noite. */
  workVia?: string; graph?: NpcGraph; meet?: NpcMeet; home?: NpcHome;
  /** Lavoura por GOAP (ADR 0160): sem isto o NPC só trabalha na rota. */
  farm?: FarmSpec; feed?: FeedSpec;
}

export type NpcPhase = 'walk' | 'work' | 'meet' | 'talk' | 'sleep';
/** O que o roteiro manda fazer agora: trabalhar na rota, encontrar o outro ou dormir em casa. */
export type NpcMode = 'work' | 'meet' | 'sleep';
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
  /** Segundos parado de verdade andando para o alvo (pula a parada se passar de `STUCK_S`). */
  stuck: number;
  clock: number;
  seed: number;
  /** Roteiro do dia (ADR 0155): o modo, o nó das trilhas onde está, o caminho a andar e o que a casa e o encontro pedem. */
  mode: NpcMode;
  at: string;
  path: Array<{ x: number; z: number; node?: string }>;
  workVia?: string; graph?: NpcGraph; meet?: NpcMeet; home?: NpcHome;
  /** Fase a retomar depois de parar para falar com o jogador. */
  prevPhase: NpcPhase;
  /** A porta que ele mesmo abriu (fecha atrás de si). */
  doorOpen: boolean;
  /** Qual porta é essa (`x,y,z`): com mais de uma porta nas trilhas (ADR 0204), só a que ele abriu é a que ele fecha. */
  doorKey?: string;
  /** A bolsa, a mesma `Inventory` do jogador (9 + 27 espaços; ADR 0160, Fase 2). Só o servidor a conhece; vai no arquivo da sala (`npcBagsToData`). */
  bag: Inventory;
  /** Lavoura por GOAP (ADR 0160, Fase 3) e o que está fazendo nela; só o servidor roda. */
  farm?: FarmSpec; feed?: FeedSpec; fm?: FarmRun;
  /** O que está na mão agora (item), pelo GOAP (ADR 0160, Fase 5); `undefined` = o padrão da definição (a enxada do Bento), `null` = nada. Na sala vem de `WireNpc.h`. */
  held?: number | null;
  /** Na sala, o aparelho só espelha: a ação do GOAP vem de `WireNpc.g` (ADR 0160, falas). No servidor vale `fm.act`. */
  goal?: { kind: string; sp: string };
  /** Tarefa que interrompe o roteiro (ADR 0210): correr até um jogador para avisar (`warn`), ir quebrar um bloco posto por jogador (`break`) ou ir à bancada fabricar (`craft`). Só do servidor, de execução, fora do arquivo. */
  errand?: Errand;
}
export interface Errand {
  kind: 'warn' | 'break' | 'craft';
  /** Alvo no chão (m, sempre dentro da vila) e a distância a que se considera que chegou. */
  x: number; z: number; reach: number;
  /** Já planejou o caminho (reta ou trilhas)? Só de execução. */
  planned?: boolean;
  /** Segundos desde que chegou; segundos desde que partiu; chegou? */
  t: number; waited: number; arrived: boolean;
  /** `warn`: quem avisar e a fala. `break`: o bloco. */
  to?: number; line?: string; /** `craft`: o item a repor (o Gaspar, a espada). */ want?: number; cell?: { x: number; y: number; z: number };
}

/** Quem está por perto e o que o mundo oferece a um passo do NPC: a hora do dia, os jogadores e como abrir ou fechar uma porta. */
export interface NpcCtx {
  frac?: number;
  players?: ReadonlyArray<{ x: number; y: number; z: number }>;
  door?: (x: number, y: number, z: number, open: boolean) => void;
  /** Todos os NPCs da sala (a porta só fecha se nenhum outro estiver no vão). */
  npcs?: readonly Npc[];
  /** O GOAP da lavoura (ADR 0160, Fase 3), dado pela sala: anda, trabalha e devolve se está andando; `null` = nada a fazer (volta à rota de trabalho). */
  farm?: (n: Npc, dt: number) => { moving: boolean } | null;
  /** A vila (ADR 0210): confina as tarefas (`errand`) ao interior do muro. */
  village?: Village;
}

export const WALK_REF = 4.3; // a caminhada do jogador (physics.ts): o `stepBody` lê a entrada como fração dela
const STUCK_S = 6, ARRIVE = 0.25;
/** Duração do ciclo de uma enxadada (s). */
export const HOE_CYCLE_S = 1.6;
/** Duração do ciclo de um punhado de ração (s). */
export const FEED_CYCLE_S = 2.2;
/** Duração de uma inspeção do Tomé e de uma varredura de olhar do Gaspar (s, ADR 0203). */
export const INSPECT_CYCLE_S = 4, GUARD_LOOK_S = 6;
/** Roteiro do dia em ticks (Wiki, adaptado; ADR 0155): acorda às 500, trabalha até 8000, encontra o outro até 10000, trabalha até 12000 e vai dormir. */
export const NPC_SCHEDULE = { wake: 500, meet: 8000, afternoon: 10000, home: 12000, day: 24000 } as const;
/** Fala com o jogador a até `TALK_NEAR` m e só retoma o que fazia quando ele passa de `TALK_FAR`. */
export const TALK_NEAR = 3.5, TALK_FAR = 5;

export function npcBlock(frac: number): NpcMode {
  const t = (((frac % 1) + 1) % 1) * NPC_SCHEDULE.day;
  return t < NPC_SCHEDULE.wake ? 'sleep' : t < NPC_SCHEDULE.meet ? 'work' : t < NPC_SCHEDULE.afternoon ? 'meet' : t < NPC_SCHEDULE.home ? 'work' : 'sleep';
}

export function newNpc(sp: NpcSpec, seed: number, frac?: number): Npc {
  const def = NPCS[sp.def];
  if (!def) throw new Error(`NPC desconhecido: ${sp.def}`);
  const first = sp.route[0];
  const n: Npc = { id: sp.id, def, body: newBody(sp.x, sp.y, sp.z), yaw: first ? faunaYaw(first.faceX - sp.x, first.faceZ - sp.z) : 0, phase: 'walk', t: 0, route: sp.route, stop: 0, stuck: 0, clock: 0, seed: Math.floor(hash2(seed, sp.id.length * 131 + sp.id.charCodeAt(0), 61) * 4294967296), mode: 'work', at: sp.workVia ?? '', path: [], workVia: sp.workVia, graph: sp.graph, meet: sp.meet, home: sp.home, prevPhase: 'walk', doorOpen: false, bag: kitBag(def), farm: sp.farm, feed: sp.feed };
  if (frac !== undefined && sp.home && npcBlock(frac) === 'sleep') lieDown(n); // a partida abre de madrugada: já dormindo
  return n;
}

/** A bolsa de um NPC recém-nascido: o `kit` da definição. */
export function kitBag(def: NpcDef): Inventory {
  const bag = Inventory.starting();
  for (const [item, count] of def.kit) bag.add(item, count);
  return bag;
}
/** As bolsas para o arquivo da sala: `id` do NPC → inventário gravado (NPC sem nada na bolsa também entra: vazio é um estado). */
export const npcBagsToData = (list: readonly Npc[]): Record<string, InventoryData> => Object.fromEntries(list.map((n) => [n.id, n.bag.toData()]));
/** Aplica as bolsas gravadas aos NPCs da sala; id desconhecido é ignorado e o conteúdo passa pela validação de `Inventory.fromData` (item desconhecido ou contagem fora do limite vira vazio). NPC sem registro fica com o `kit`. */
export function npcBagsFromData(list: readonly Npc[], data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const rec = data as Record<string, unknown>;
  for (const n of list) if (Object.prototype.hasOwnProperty.call(rec, n.id)) n.bag = Inventory.fromData(rec[n.id]);
}

export const newNpcsFromSpecs = (specs: readonly NpcSpec[], seed: number, frac?: number): Npc[] => specs.map((sp) => newNpc(sp, seed, frac));
export const npcSpecs = (g: { npcs?: readonly NpcSpec[] }): NpcSpec[] => [...(g.npcs ?? [])];

/** Caminho mais curto entre dois nós das trilhas (largura primeiro), nó inicial e final incluídos; vazio se não há ligação. */
export function graphPath(g: NpcGraph, from: string, to: string): string[] {
  if (from === to) return [from];
  const next = new Map<string, string[]>();
  for (const [a, b] of g.edges) { (next.get(a) ?? next.set(a, []).get(a)!).push(b); (next.get(b) ?? next.set(b, []).get(b)!).push(a); }
  const prev = new Map<string, string>([[from, '']]), queue = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nb of next.get(cur) ?? []) if (!prev.has(nb)) { prev.set(nb, cur); if (nb === to) { const out = [to]; let c = cur; while (c) { out.unshift(c); c = prev.get(c) ?? ''; } return out; } queue.push(nb); }
  }
  return [];
}

function lieDown(n: Npc): void {
  const bed = n.home!.bed;
  n.phase = 'sleep'; n.mode = 'sleep'; n.path = []; n.t = 0; n.at = n.home!.via;
  n.body.x = bed.x; n.body.y = bed.y; n.body.z = bed.z; n.body.vx = n.body.vz = n.body.vy = 0; n.yaw = bed.yaw;
}

/** Muda o que ele faz agora: acorda (se dormia) e traça o caminho pelas trilhas até o alvo do modo. */
function startMode(n: Npc, want: NpcMode): void {
  if (n.phase === 'sleep' && n.home) { const ap = n.home.bed.approach; n.body.x = ap.x; n.body.z = ap.z; n.body.y = n.home.bed.floorY; n.body.vx = n.body.vz = n.body.vy = 0; }
  n.mode = want; n.stuck = 0; n.t = 0; n.stop = 0; n.phase = 'walk'; n.path = []; n.fm = undefined; // muda o que faz: a lavoura recomeça do zero
  if (!n.graph) return;
  const via = want === 'work' ? n.workVia : want === 'meet' ? n.meet?.via : n.home?.via;
  if (!via) return;
  n.path = graphPath(n.graph, n.at, via).map((id) => ({ x: n.graph!.nodes[id].x, z: n.graph!.nodes[id].z, node: id }));
  if (want === 'meet' && n.meet) n.path.push({ x: n.meet.x, z: n.meet.z });
  if (want === 'sleep' && n.home) n.path.push({ x: n.home.bed.approach.x, z: n.home.bed.approach.z });
}

const angleDiff = (a: number, b: number): number => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const turnToward = (n: Npc, target: number, dt: number): void => { const d = angleDiff(n.yaw, target), step = 5 * dt; n.yaw += Math.abs(d) <= step ? d : Math.sign(d) * step; };

/**
 * Um passo (ADR 0152 e 0155). Sem `ctx.frac`, só trabalha na rota (circular). Com a hora, segue o roteiro do dia: trabalha, encontra o outro às 8000, volta ao trabalho às 10000 e dorme em casa
 * (porta aberta por ele e fechada atrás) a partir das 12000 até as 500; o caminho entre os modos passa pelas trilhas. Quem chega a até `TALK_NEAR` m para de trabalhar, vira para a pessoa e só retoma
 * quando ela passa de `TALK_FAR`. Devolve se está andando (pose).
 */
export function stepNpc(n: Npc, vol: TitanVolume, dt: number, ctx: NpcCtx = {}): { moving: boolean } {
  n.clock += dt; n.t += dt;
  const b = n.body, want: NpcMode = ctx.frac === undefined ? 'work' : ((m): NpcMode => (m === 'sleep' ? (n.home ? 'sleep' : 'work') : m === 'meet' ? (n.meet ? 'meet' : 'work') : 'work'))(npcBlock(ctx.frac));
  if (want !== n.mode) startMode(n, want);
  if (n.phase === 'sleep') return { moving: false }; // deitado: não anda nem cai
  // portas: abre a que está no caminho quando chega perto e a fecha depois que passou
  if (ctx.door && n.graph) for (const d of n.graph.doors) {
    const dist = Math.hypot(b.x - (d.x + 0.5), b.z - (d.z + 0.5)), involved = n.at === d.a || n.at === d.b || n.path.some((p) => p.node === d.a || p.node === d.b);
    const held = (ctx.npcs ?? []).some((o) => o !== n && o.phase !== 'sleep' && Math.hypot(o.body.x - (d.x + 0.5), o.body.z - (d.z + 0.5)) < 2.2); // a porta é de todos: outro NPC no vão a mantém aberta
    const key = `${d.x},${d.y},${d.z}`;
    if (involved && dist < 1.9) { ctx.door(d.x, d.y, d.z, true); n.doorOpen = true; n.doorKey = key; } // idempotente: reabre se outro a fechou
    else if (n.doorOpen && n.doorKey === key && dist > 2.6 && !held) { ctx.door(d.x, d.y, d.z, false); n.doorOpen = false; }
  }
  if (n.errand) return stepErrand(n, vol, dt, ctx); // tarefa (aviso, quebra, bancada): corre até o alvo e espera lá (ADR 0210)
  // o jogador por perto: para, vira para ele e espera
  let near: { x: number; z: number } | null = null, nearD = Infinity;
  for (const p of ctx.players ?? []) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < nearD && Math.abs(p.y - b.y) < 3) { near = p; nearD = d; } }
  if (n.phase === 'talk') {
    if (!near || nearD > TALK_FAR) { n.phase = n.prevPhase; n.t = 0; }
    else { n.t -= dt; turnToward(n, faunaYaw(near.x - b.x, near.z - b.z), dt); stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; }
  } else if (near && nearD <= TALK_NEAR && (n.phase === 'work' || n.phase === 'meet')) { n.prevPhase = n.phase; n.phase = 'talk'; }
  let dirX = 0, dirZ = 0, speed = 0;
  const blocked = Math.hypot(b.vx, b.vz) < 0.05; // parado de verdade (bloqueado), não só longe: só isso conta como "preso"
  const go = (tx: number, tz: number): number => { const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz); if (d >= ARRIVE) { dirX = dx / d; dirZ = dz / d; speed = n.def.walk / WALK_REF; n.yaw = faunaYaw(dirX, dirZ); } return d; };
  if (n.path.length) { // andando pelas trilhas até o alvo do modo
    const p = n.path[0], d = go(p.x, p.z);
    n.stuck = blocked ? n.stuck + dt : 0;
    if (d < ARRIVE || n.stuck > STUCK_S) { n.path.shift(); n.stuck = 0; if (p.node) n.at = p.node; if (!n.path.length) { if (n.mode === 'sleep' && n.home) { lieDown(n); return { moving: false }; } if (n.mode === 'meet') { n.phase = 'meet'; n.t = 0; } } }
  } else if (n.mode === 'meet' && n.meet) { n.phase = n.phase === 'talk' ? 'talk' : 'meet'; turnToward(n, faunaYaw(n.meet.faceX - b.x, n.meet.faceZ - b.z), dt); }
  else {
    if (n.mode === 'work' && (n.farm || n.feed) && ctx.farm) { const r = ctx.farm(n, dt); if (r) return r; } // a lavoura por GOAP (ADR 0160); sem o que fazer, cai na rota de trabalho
    const st = n.route[n.stop];
    if (!st) { stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; }
    if (n.phase === 'work') {
      n.yaw = faunaYaw(st.faceX - b.x, st.faceZ - b.z);
      if (n.t >= st.workS) { n.stop = (n.stop + 1) % n.route.length; n.phase = 'walk'; n.t = 0; n.stuck = 0; }
    } else if (n.phase !== 'talk') {
      const d = go(st.x, st.z);
      if (d < ARRIVE || n.stuck > STUCK_S) {
        n.stuck = 0; n.t = 0;
        if (st.workS > 0 && d < ARRIVE + 0.5) n.phase = 'work'; else n.stop = (n.stop + 1) % n.route.length; // preso longe da parada: segue sem trabalhar
      } else n.stuck = blocked ? n.stuck + dt : 0;
    }
  }
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump: false }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05 };
}

/**
 * Tarefa (ADR 0210): vai em linha reta ao alvo — sempre dentro da vila, que é convexa: o caminho também fica — com `runMul` vezes a caminhada se é aviso. Ao chegar para, olha para o alvo e conta `t`;
 * desiste (`waited` ≥ `giveUpS`) se algo o prende. A sala lê `arrived`/`t`/`waited` e conclui a tarefa; aqui só se anda.
 */
function stepErrand(n: Npc, vol: TitanVolume, dt: number, ctx: NpcCtx): { moving: boolean } {
  const e = n.errand!, b = n.body, v = ctx.village;
  if (v) { const c = clampToVillage(v, e.x, e.z); e.x = c.x; e.z = c.z; }
  e.waited += dt;
  if (!e.planned) planErrand(n, vol, e);
  if (n.path.length) { // trecho pelas trilhas (portas abertas por `stepNpc`); só depois vem a reta final até o alvo (ADR 0211)
    const p = n.path[0], dx0 = p.x - b.x, dz0 = p.z - b.z, d0 = Math.hypot(dx0, dz0), sp = (n.def.walk / WALK_REF) * (e.kind === 'warn' ? VILLA.runMul : 1.4);
    n.phase = 'walk'; e.arrived = false; e.t = 0;
    if (d0 >= ARRIVE) { n.yaw = faunaYaw(dx0 / d0, dz0 / d0); stepBody(vol, b, { dirX: (dx0 / d0) * sp, dirZ: (dz0 / d0) * sp, jump: false }, dt); } else stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt);
    n.stuck = Math.hypot(b.vx, b.vz) < 0.05 ? n.stuck + dt : 0;
    if (d0 < ARRIVE || n.stuck > STUCK_S) { n.path.shift(); n.stuck = 0; if (p.node) n.at = p.node; }
    return { moving: Math.hypot(b.vx, b.vz) > 0.05 };
  }
  const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz);
  if (d <= e.reach) { e.arrived = true; e.t += dt; n.phase = e.kind === 'break' ? 'work' : 'talk'; n.yaw = faunaYaw(e.kind === 'break' && e.cell ? e.cell.x + 0.5 - b.x : dx, e.kind === 'break' && e.cell ? e.cell.z + 0.5 - b.z : dz); stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; }
  n.phase = 'walk'; e.arrived = false; e.t = 0;
  const speed = (n.def.walk / WALK_REF) * (e.kind === 'warn' ? VILLA.runMul : 1.4);
  n.yaw = faunaYaw(dx / d, dz / d);
  stepBody(vol, b, { dirX: (dx / d) * speed, dirZ: (dz / d) * speed, jump: false }, dt);
  return { moving: Math.hypot(b.vx, b.vz) > 0.05 };
}
/** A reta de `b` até o alvo está livre (sem sólido na altura do corpo)? Parede e porta fechada contam como sólido. */
function straightClear(vol: TitanVolume, b: { x: number; y: number; z: number }, x: number, z: number): boolean {
  const steps = Math.ceil(Math.hypot(x - b.x, z - b.z) / 0.25);
  for (let i = 1; i < steps; i++) if (collides(vol, b.x + ((x - b.x) * i) / steps, b.y + 0.05, b.z + ((z - b.z) * i) / steps)) return false; // a mesma caixa do corpo (planta não é sólido; cerca e parede são)
  return true;
}
/** Planeja a tarefa (ADR 0211): se a reta até o alvo é livre, vai direto; senão, pelas trilhas — do último nó (`n.at`) ao nó mais perto do alvo —, e só então a reta final. Sem grafo ou sem ligação, segue a reta de sempre (com a desistência por tempo). */
function planErrand(n: Npc, vol: TitanVolume, e: Errand): void {
  e.planned = true; n.path = []; // o trecho do roteiro fica para trás (ao voltar, `endErrand`/`startMode` refazem)
  const g = n.graph;
  if (!g || straightClear(vol, n.body, e.x, e.z)) return;
  let goal = '', bd = Infinity;
  for (const [k, p] of Object.entries(g.nodes)) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd) { bd = d; goal = k; } }
  const ids = graphPath(g, n.at, goal);
  if (ids.length) n.path = ids.map((id) => ({ x: g.nodes[id].x, z: g.nodes[id].z, node: id }));
}
/** Termina a tarefa e devolve o NPC ao roteiro: o nó mais perto das trilhas vira o ponto de partida (o caminho até lá é em linha reta, de dentro da vila). */
export function endErrand(n: Npc): void {
  n.errand = undefined; n.phase = 'walk'; n.t = 0; n.stuck = 0; n.path = [];
  if (n.graph) { let best = n.at, bd = Infinity; for (const [k, p] of Object.entries(n.graph.nodes)) { const d = Math.hypot(p.x - n.body.x, p.z - n.body.z); if (d < bd) { bd = d; best = k; } } n.at = best; }
}
/** O NPC está dentro da vila? (Sem vila, sempre.) */
export const npcInside = (n: Npc, v: Village | undefined): boolean => !v || inVillage(v, n.body.x, n.body.z);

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
  return { ...poseOf(n, moving), held: n.phase === 'sleep' ? null : n.held !== undefined ? n.held : n.def.work === 'hoe' ? Item.ENXADA_PEDRA : n.def.work === 'guard' ? Item.ESPADA_PEDRA : n.def.work === 'inspect' ? Item.BALDE_MADEIRA : null };
}
function poseOf(n: Npc, moving: boolean): GrunhoPose {
  const c = n.clock, w = c * 6, s = Math.sin(w) * (moving ? 0.5 : 0);
  if (n.phase === 'sleep') return { legs: [0, 0], armL: 0.05, armR: 0.05, headYaw: 0, headPitch: 0, bob: 0, lie: true };
  if (n.phase === 'meet') return { legs: [0, 0], armL: Math.sin(c * 1.3 + n.seed) * 0.15, armR: -0.35 + Math.sin(c * 2.1 + n.seed) * 0.3, headYaw: Math.sin(c * 0.9 + n.seed) * 0.15, headPitch: Math.sin(c * 1.7 + n.seed) * 0.08, bob: 0 }; // conversa: gesticula e acena com a cabeça
  if (n.phase === 'talk') return { legs: [0, 0], armL: 0.05, armR: n.def.work === 'hoe' ? -0.4 : n.def.work === 'guard' ? -0.25 : -0.1, headYaw: 0, headPitch: 0, bob: 0 }; // parado, atento ao jogador
  if (n.phase === 'work' && !moving && n.def.work === 'inspect') {
    const p = (n.t % INSPECT_CYCLE_S) / INSPECT_CYCLE_S; // o Tomé se abaixa (cabeça e braço descem), espia à frente e se levanta: 0–0,3 desce, 0,3–0,7 olha de um lado a outro, 0,7–1 volta
    const k = p < 0.3 ? p / 0.3 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
    return { legs: [0, 0], armL: -0.2 * k, armR: -0.9 * k, headYaw: p >= 0.3 && p < 0.7 ? Math.sin((p - 0.3) / 0.4 * Math.PI * 2) * 0.5 : 0, headPitch: 0.45 * k, bob: 0 };
  }
  if (n.phase === 'work' && !moving && n.def.work === 'guard') {
    return { legs: [0, 0], armL: 0.05, armR: -0.25, headYaw: Math.sin(n.t / GUARD_LOOK_S * Math.PI * 2) * 0.7, headPitch: 0, bob: 0 }; // a ronda: parado, a espada na mão, olha devagar de um lado ao outro
  }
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

/** Cumprimento ao chegar perto, pela hora do dia (ADR 0155). */
export const npcGreeting = (frac: number): string => {
  const t = (((frac % 1) + 1) % 1) * NPC_SCHEDULE.day;
  return t < NPC_SCHEDULE.meet ? 'Bom dia!' : t < NPC_SCHEDULE.home ? 'Boa tarde!' : 'Boa noite!';
};

/** A conversa do meio-dia: quando dois NPCs estão no encontro, falam um de cada vez a cada 7 s (as falas de `chatter` em sequência). `null` fora do encontro. */
export function meetChatter(list: readonly Npc[]): { slot: number; round: number; speaker: Npc; line: string } | null {
  const at = list.filter((n) => (n.phase === 'meet' || (n.phase === 'talk' && n.prevPhase === 'meet')) && n.def.chatter.length > 0).sort((a, b) => (a.id < b.id ? -1 : 1)); // ADR 0213: todos os presentes que têm o que dizer, na ordem do id
  if (at.length < 2) return null;
  const slot = Math.floor(at[0].clock / 7), speaker = at[slot % at.length], round = Math.floor(slot / at.length);
  return { slot, round, speaker, line: speaker.def.chatter[round % speaker.def.chatter.length] };
}
