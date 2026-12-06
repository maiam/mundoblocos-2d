import { chestAt } from './actions';
import { BREED_FOOD, feedFauna, MATE_RANGE, type Fauna, type FaunaKind, faunaYaw } from './fauna';
import { chooseGoal, newMind, type Facts, type GoapAction, type Goal } from './goap';
import { SLOTS } from './inventory';
import { FEED_CYCLE_S, graphPath, WALK_REF, type FarmAct, type FeedSpec, type Npc } from './npc';
import { stepBody } from './physics';
import type { TitanSession } from './session';

/**
 * GOAP da criação da Amélia (ADR 0160, Fase 4): ela quer **`target` animais de cada espécie** nos cercados (galinha, porco, vaca, ovelha). Para cruzar, dois adultos da espécie têm de estar em amor ao mesmo
 * tempo, então a meta é pôr um animal em amor de cada vez (`alimentar`), com a comida da espécie na mão (a bolsa), e pegar mais no baú da Casa 2 (`pegar`, a sobra da lavoura do Bento). Pensa a cada ação
 * concluída (horizonte recuado), como o Bento; executa pelas regras do jogador (`feedFauna`) a partir de pontos de arremesso fora da cerca; o nascimento é da sala (`tickBreeding`).
 */
export const FEED_SPECIES: readonly FaunaKind[] = ['galinha', 'porco', 'vaca', 'ovelha'];
const PAIR_BONUS = 500, REACH_WORK = FEED_CYCLE_S, IDLE_S = 3, MAX_WALK_S = 45, TAKE = 6;
const inBox = (b: readonly [number, number, number, number], x: number, z: number, pad = 0.5): boolean => x >= b[0] - pad && x <= b[2] + 1 + pad && z >= b[1] - pad && z <= b[3] + 1 + pad;
const foodTotal = (src: { total(item: number): number }, kind: FaunaKind): number => BREED_FOOD[kind].reduce((n, item) => n + src.total(item), 0);

export interface FeedView { facts: Facts; ready: Record<string, Fauna[]> }
const chestTotals = (w: TitanSession, feed: FeedSpec): { total(item: number): number } => {
  const c = chestAt(w, feed.chest.x, feed.chest.y, feed.chest.z);
  return { total: (item) => (c ?? []).reduce((n, st) => n + (st?.item === item ? st.count : 0), 0) };
};
const reachableFrom = (feed: FeedSpec, f: Fauna): { x: number; z: number; via: string } | null => {
  let best: { x: number; z: number; via: string } | null = null, bd = feed.reach;
  for (const s of feed.stands) { const d = Math.hypot(s.x - f.body.x, s.z - f.body.z); if (d <= bd) { bd = d; best = s; } }
  return best;
};

/** Sente: por espécie, quantos há nos cercados (`n_`), quantos adultos livres ao alcance (`e_`), quantos já em amor (`l_`), comida na bolsa (`b_`) e no baú (`c_`). */
export function senseFeed(w: TitanSession, n: Npc, feed: FeedSpec): FeedView {
  const f: Record<string, number> = {}, ready: Record<string, Fauna[]> = {}, chest = chestTotals(w, feed);
  for (const k of FEED_SPECIES) { f[`n_${k}`] = 0; f[`e_${k}`] = 0; f[`l_${k}`] = 0; f[`b_${k}`] = foodTotal(n.bag, k); f[`c_${k}`] = foodTotal(chest, k); ready[k] = []; }
  for (const a of w.fauna) {
    if (a.hp <= 0 || !FEED_SPECIES.includes(a.kind) || !feed.pens.some((p) => inBox(p, a.body.x, a.body.z))) continue;
    f[`n_${a.kind}`]++;
    if (a.baby) continue;
    if (a.love > 0) f[`l_${a.kind}`]++;
    else if (a.rest <= 0 && a.phase !== 'panic' && reachableFrom(feed, a)) { f[`e_${a.kind}`]++; ready[a.kind].push(a); }
  }
  for (const k of FEED_SPECIES) { // só vale alimentar quem pode formar par em 30 s: com um já em amor, o que está a até `MATE_RANGE − 1` dele; sem nenhum, o que tem parceiro pronto por perto
    const d = (a: Fauna, b: Fauna): number => Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z), near = MATE_RANGE - 1;
    const lover = w.fauna.find((a) => a.kind === k && !a.baby && a.love > 0 && a.hp > 0 && feed.pens.some((p) => inBox(p, a.body.x, a.body.z)));
    ready[k] = lover ? ready[k].filter((a) => d(a, lover) <= near) : ready[k].filter((a) => ready[k].some((b) => b !== a && d(a, b) <= near));
    f[`e_${k}`] = ready[k].length;
  }
  return { facts: f, ready };
}

/** Itens que a Amélia sabe segurar (têm sprite de mão no modelo dela, `make-orvalis-amelia.py`). */
const AMELIA_HANDS: ReadonlySet<number> = new Set([78, 79, 80, 81, 100, 101, 102, 103]);
/** O que a Amélia tem na mão: a comida da espécie que ela vai jogar (ou que trouxe do baú); `undefined` = nada. */
export function feedHeld(n: Npc): number | null | undefined {
  const a = n.fm?.act;
  if (!a || (a.kind === 'pegar' && a.phase !== 'voltar')) return undefined;
  const slot = spend(n, a.sp as FaunaKind), item = slot === null ? undefined : n.bag.get(slot)?.item;
  return item !== undefined && AMELIA_HANDS.has(item) ? item : undefined;
}

export const FEED_ACTIONS: readonly GoapAction[] = FEED_SPECIES.flatMap((k): GoapAction[] => [
  { id: `alimentar:${k}`, cost: 3, pre: [{ key: `b_${k}`, op: '>=', value: 1 }, { key: `e_${k}`, op: '>=', value: 1 }], effects: [{ key: `b_${k}`, op: 'add', value: -1 }, { key: `e_${k}`, op: 'add', value: -1 }, { key: `l_${k}`, op: 'add', value: 1 }], data: { kind: 'alimentar', sp: k } },
  { id: `pegar:${k}`, cost: 6, pre: [{ key: `c_${k}`, op: '>=', value: 1 }], effects: [{ key: `b_${k}`, op: 'add', value: TAKE }, { key: `c_${k}`, op: 'add', value: -TAKE }], data: { kind: 'pegar', sp: k } },
]);

/** A meta do momento por espécie abaixo da meta: pôr mais um adulto em amor (a menos numerosa primeiro). Com dois já em amor, só resta esperar o nascimento. */
export function feedGoals(f: Facts, target: number): Goal[] {
  const goals: Goal[] = [];
  for (const k of FEED_SPECIES) {
    const n = f[`n_${k}`] ?? 0, l = f[`l_${k}`] ?? 0;
    if (n < target && n >= 2 && l < 2) goals.push({ id: `alimentar:${k}`, priority: 100 + (target - n) * 10 + (l === 1 ? PAIR_BONUS : 0), want: [{ key: `l_${k}`, op: '>=', value: l + 1 }] }); // um já em amor: completar o par antes que os 30 s da Wiki acabem (senão a comida se perde)
  }
  return goals;
}

const idle = (w: TitanSession, n: Npc, dt: number): { moving: boolean } => { stepBody(w.volume, n.body, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; };
const pathTo = (n: Npc, node: string): boolean => {
  if (!n.graph || !n.graph.nodes[node] || n.at === node) return false;
  const ids = graphPath(n.graph, n.at, node);
  if (ids.length < 2) return false;
  n.path = ids.map((id) => ({ x: n.graph!.nodes[id].x, z: n.graph!.nodes[id].z, node: id }));
  return true;
};

/** Tira do baú até `TAKE` da comida da espécie para a bolsa (o que não cabe fica no baú); devolve quanto pegou. */
export function takeFood(w: TitanSession, n: Npc, feed: FeedSpec, kind: FaunaKind): number {
  const c = chestAt(w, feed.chest.x, feed.chest.y, feed.chest.z);
  if (!c) return 0;
  let got = 0;
  for (let i = 0; i < c.length && got < TAKE; i++) {
    const st = c[i];
    if (!st || !BREED_FOOD[kind].includes(st.item)) continue;
    const t = Math.min(st.count, TAKE - got);
    if (!n.bag.canAdd(st.item, t)) continue;
    n.bag.add(st.item, t); st.count -= t; got += t;
    if (st.count <= 0) c[i] = null;
  }
  if (got) w.metaRev++;
  return got;
}

const spend = (n: Npc, kind: FaunaKind): number | null => { // a comida da espécie que a bolsa tem (a primeira da lista)
  for (const item of BREED_FOOD[kind]) for (let i = 0; i < SLOTS; i++) if (n.bag.get(i)?.item === item) return i;
  return null;
};

/**
 * Ordem dos candidatos à comida: o amor dura só 30 s (Wiki) e os dois pais precisam ser alimentados nesse tempo, então a Amélia **escolhe o par**: com um animal já em amor, o próximo é o mais perto dele
 * (a menos de `MATE_RANGE`, e do mesmo ponto de arremesso se der); sem nenhum, o primeiro é o que tem um parceiro pronto junto (mesma posição de arremesso, perto um do outro) e só depois o mais perto dela.
 * Sem isso ela alimentava um animal e levava 35 s para chegar ao outro: 16 de 28 alimentações viravam amor perdido (medido, ADR 0160).
 */
function pairOrder(w: TitanSession, n: Npc, ready: Fauna[], sp: FaunaKind, feed: FeedSpec): Array<{ a: Fauna; s: { x: number; z: number; via: string } }> {
  const items = ready.map((a) => ({ a, s: reachableFrom(feed, a)! }));
  const toMe = (p: { s: { x: number; z: number } }): number => Math.hypot(p.s.x - n.body.x, p.s.z - n.body.z);
  const gap = (a: Fauna, b: Fauna): number => Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z);
  const lover = w.fauna.find((f) => f.kind === sp && !f.baby && f.love > 0 && f.hp > 0);
  const byId = (p: { a: Fauna }, q: { a: Fauna }): number => (p.a.id < q.a.id ? -1 : 1);
  if (lover) return items.sort((p, q) => Math.floor(gap(p.a, lover) / 4) - Math.floor(gap(q.a, lover) / 4) || toMe(p) - toMe(q) || byId(p, q)); // o mais perto do que já está em amor
  const mate = (p: { a: Fauna; s: { x: number; z: number; via: string } }): number => { // custo de alimentar p e logo o melhor parceiro dele
    let best = Infinity;
    for (const q of items) if (q !== p && gap(p.a, q.a) <= MATE_RANGE - 1) best = Math.min(best, Math.hypot(q.s.x - p.s.x, q.s.z - p.s.z));
    return best;
  };
  return items.sort((p, q) => Math.floor(mate(p) / 3) - Math.floor(mate(q) / 3) || toMe(p) - toMe(q) || byId(p, q));
}

/** Um passo da criação (mesma forma de `stepFarm`): `null` se não há o que fazer (a rota de trabalho segue). */
export function stepFeed(w: TitanSession, n: Npc, dt: number, touch: () => void): { moving: boolean } | null {
  const feed = n.feed;
  if (!feed) return null;
  const run = (n.fm ??= { mind: null, act: null, idle: 0 });
  if (!run.act) {
    run.idle -= dt;
    if (run.idle > 0) return null;
    const view = senseFeed(w, n, feed), choice = chooseGoal(view.facts, feedGoals(view.facts, feed.target), FEED_ACTIONS, n.seed);
    if (!choice) { run.idle = IDLE_S; run.mind = null; return null; }
    run.mind = newMind(choice);
    const kind = choice.plan[0].data!.kind as FarmAct['kind'], sp = String(choice.plan[0].data!.sp) as FaunaKind;
    if (kind === 'pegar') run.act = { kind, sp, tx: feed.chest.x + 0.5, tz: feed.chest.z + 0.5, t: 0, phase: 'ir' };
    else {
      const list = pairOrder(w, n, view.ready[sp], sp, feed);
      if (!list.length) { run.idle = IDLE_S; return null; }
      run.act = { kind, sp, tx: list[0].s.x, tz: list[0].s.z, t: 0, phase: 'ir', via: list[0].s.via, fi: w.fauna.indexOf(list[0].a) };
    }
  }
  const a = run.act!, b = n.body;
  if (a.kind === 'pegar') { // ao baú pelas trilhas, pega e volta ao cercado
    if (a.phase === 'ir') {
      if (n.at !== feed.chest.node) { if (!pathTo(n, feed.chest.node)) { run.act = null; run.idle = IDLE_S; return null; } return idle(w, n, dt); }
      a.phase = 'fazer'; a.t = 0; n.t = 0;
    }
    if (a.phase === 'fazer') {
      n.phase = 'work'; a.t += dt;
      if (a.t < REACH_WORK) return idle(w, n, dt);
      if (takeFood(w, n, feed, a.sp as FaunaKind)) touch();
      a.phase = 'voltar';
    }
    if (pathTo(n, 'P2')) return idle(w, n, dt);
    run.act = null; run.idle = 0; n.phase = 'walk';
    return idle(w, n, dt);
  }
  if (a.phase === 'ir' && a.via && n.at !== a.via && pathTo(n, a.via)) return idle(w, n, dt); // primeiro até a trilha do ponto de arremesso
  const dx = a.tx - b.x, dz = a.tz - b.z, d = Math.hypot(dx, dz);
  if (a.phase === 'ir') {
    a.t += dt;
    if (d <= 0.4) { a.phase = 'fazer'; a.t = 0; n.t = 0; }
    else if (a.t > MAX_WALK_S) { run.act = null; run.idle = IDLE_S; return null; }
    else { n.phase = 'walk'; n.yaw = faunaYaw(dx / d, dz / d); const sp = n.def.walk / WALK_REF; stepBody(w.volume, b, { dirX: (dx / d) * sp, dirZ: (dz / d) * sp, jump: false }, dt); return { moving: Math.hypot(b.vx, b.vz) > 0.05 }; }
  }
  const f = a.fi !== undefined ? w.fauna[a.fi] : undefined;
  n.phase = 'work'; a.t += dt; if (f) n.yaw = faunaYaw(f.body.x - b.x, f.body.z - b.z);
  if (a.t < REACH_WORK) return idle(w, n, dt);
  let ok = false;
  if (f && f.kind === a.sp && Math.hypot(f.body.x - b.x, f.body.z - b.z) <= feed.reach + 1) {
    const slot = spend(n, f.kind), item = slot === null ? undefined : n.bag.get(slot)?.item;
    if (slot !== null && item !== undefined && feedFauna(f, item).ok) { n.bag.consume(slot); ok = true; }
  }
  if (ok) { touch(); w.metaRev++; }
  run.act = null; run.idle = ok ? 0 : IDLE_S; n.phase = 'walk';
  return idle(w, n, dt);
}
