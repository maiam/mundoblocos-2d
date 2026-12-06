import { chestAt, collectItem, plantGardenAt } from './actions';
import { chestPut } from './chest';
import { cropId, cropKey, GARDEN_SEED, isFarmland, isRipe, soilKindFor, type Crop, type Species } from './crops';
import { faunaYaw } from './fauna';
import { chooseGoal, newMind, type Facts, type GoapAction, type Goal } from './goap';
import { SLOTS } from './inventory';
import { Item } from './items';
import { graphPath, HOE_CYCLE_S, WALK_REF, type FarmAct, type FarmSpec, type Npc } from './npc';
import { stepBody } from './physics';
import type { Drop } from './save';
import type { TitanSession } from './session';
import { T } from './voxel';

/**
 * GOAP da lavoura do Bento (ADR 0160, Fase 3): ele mantém **`target` plantas de cada cultura** (trigo, cenoura, batata, beterraba) nos talhões, as menos plantadas primeiro ("quantidades iguais ou
 * próximas"), colhe as maduras, recolhe o que cai no chão e guarda o excedente no baú da Casa 2 (de onde a Amélia pega comida, Fase 4). Pensa a cada ação concluída (horizonte recuado): sente os
 * fatos, o `plan` acha a sequência mais barata, executa só o primeiro passo e pensa de novo. Executa pelas mesmas regras do jogador (`plantGardenAt`, `collectItem`, `chestPut`), nunca regra própria.
 */
export const FARM_SPECIES = ['trigo', 'cenoura', 'batata', 'beterraba'] as const satisfies readonly Species[];
type Sp = (typeof FARM_SPECIES)[number];
const SEED_ITEM: Record<Sp, number> = { trigo: GARDEN_SEED.trigo, cenoura: GARDEN_SEED.cenoura, batata: GARDEN_SEED.batata, beterraba: GARDEN_SEED.beterraba };
const PRODUCT_ITEM: Record<Sp, number> = { trigo: Item.TRIGO, cenoura: Item.CENOURA, batata: Item.BATATA, beterraba: Item.BETERRABA };
/** Quanto de cada item a bolsa guarda para o plantio; o que passa disso é excedente e vai ao baú (o trigo e a beterraba colhidos não plantam: reserva 0). */
export const FARM_RESERVE: ReadonlyMap<number, number> = new Map([[Item.SEMENTE_TRIGO, 6], [Item.SEMENTE_BETERRABA, 6], [Item.CENOURA, 6], [Item.BATATA, 6], [Item.TRIGO, 0], [Item.BETERRABA, 0]]);
const speciesOfItem = (item: number): Sp | null => FARM_SPECIES.find((sp) => SEED_ITEM[sp] === item || PRODUCT_ITEM[sp] === item) ?? null;
/** Só vale a pena a viagem ao baú com excedente de pelo menos isto. */
export const FARM_SURPLUS_TRIP = 6;
/** Quanto de planta ou semente ele tira do baú quando a bolsa esvazia (ADR 0160, Fase 5). */
const SEED_TAKE = 6;
const REACH = 1.5, WORK_S = HOE_CYCLE_S, IDLE_S = 3, MAX_WALK_S = 45, FREE_CAP = 10;

export interface FarmView { facts: Facts; ripe: Record<string, Crop[]>; ground: Record<string, Drop[]>; free: Array<{ x: number; z: number }> }
const inPlots = (farm: FarmSpec, x: number, z: number, pad = 0): boolean => farm.plots.some(([x0, z0, x1, z1]) => x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad);

/** Sente o mundo: plantas por cultura (e maduras), sementes na bolsa, itens soltos nos talhões, células livres e o excedente da bolsa. */
export function senseFarm(w: TitanSession, n: Npc, farm: FarmSpec): FarmView {
  const f: Record<string, number> = { f: 0, x: 0 }, ripe: Record<string, Crop[]> = {}, ground: Record<string, Drop[]> = {}, free: Array<{ x: number; z: number }> = [];
  const chest = chestAt(w, farm.chest.x, farm.chest.y, farm.chest.z);
  const inChest = (item: number): number => (chest ?? []).reduce((n, st) => n + (st?.item === item ? st.count : 0), 0);
  for (const sp of FARM_SPECIES) { f[`c_${sp}`] = inChest(SEED_ITEM[sp]); f[`p_${sp}`] = 0; f[`m_${sp}`] = 0; f[`g_${sp}`] = 0; f[`s_${sp}`] = n.bag.total(SEED_ITEM[sp]); ripe[sp] = []; ground[sp] = []; }
  for (const c of w.crops.values()) {
    if (!(FARM_SPECIES as readonly string[]).includes(c.species) || !inPlots(farm, c.x, c.z)) continue;
    f[`p_${c.species}`]++;
    const kind = soilKindFor(c.species, w.volume.get(c.x, c.y - 1, c.z));
    if (kind && isRipe(c.species, kind, c.age)) { f[`m_${c.species}`]++; ripe[c.species].push(c); }
  }
  for (const d of w.drops.values()) { const sp = speciesOfItem(d.item); if (sp && inPlots(farm, d.x, d.z, 2)) { f[`g_${sp}`] += d.count ?? 1; ground[sp].push(d); } }
  const hasDrop = (x: number, z: number): boolean => [...w.drops.values()].some((d) => d.x === x && d.z === z);
  for (const [x0, z0, x1, z1] of farm.plots) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    if (free.length >= FREE_CAP) break;
    if (isFarmland(w.volume.get(x, farm.y - 1, z)) && w.volume.get(x, farm.y, z) === T.AIR && !w.crops.has(cropKey(x, farm.y, z)) && !hasDrop(x, z)) free.push({ x, z });
  }
  f.f = free.length;
  for (const [item, reserve] of FARM_RESERVE) f.x += Math.max(0, n.bag.total(item) - reserve);
  return { facts: f, ripe, ground, free };
}

/** Itens que o Bento sabe segurar (têm sprite de mão no modelo dele, `make-orvalis-bento.py`). */
const BENTO_HANDS: ReadonlySet<number> = new Set([Item.ENXADA_PEDRA, Item.SEMENTE_TRIGO, Item.TRIGO, Item.CENOURA, Item.BATATA, Item.BETERRABA, Item.SEMENTE_BETERRABA]);
/** O que o Bento tem na mão pela ação do GOAP (ADR 0160, Fase 5): planta com a semente, colhe com a enxada, recolhe o que pegou, leva o excedente ao baú e volta com a semente do baú; `undefined` = o padrão (a enxada). */
export function farmHeld(n: Npc): number | null | undefined {
  const a = n.fm?.act;
  if (!a) return undefined;
  const sp = a.sp as Sp, pick = (item: number | undefined): number | undefined => (item !== undefined && BENTO_HANDS.has(item) ? item : undefined);
  if (a.kind === 'plantar') return pick(SEED_ITEM[sp]);
  if (a.kind === 'recolher') return a.phase === 'fazer' ? pick(PRODUCT_ITEM[sp]) : undefined;
  if (a.kind === 'pegar') return a.phase === 'voltar' ? pick(SEED_ITEM[sp]) : undefined;
  if (a.kind === 'guardar') { // leva a maior sobra da bolsa
    let best: number | undefined, most = 0;
    for (const [item, reserve] of FARM_RESERVE) { const extra = n.bag.total(item) - reserve; if (extra > most && BENTO_HANDS.has(item)) { most = extra; best = item; } }
    return best;
  }
  return undefined; // colher: a enxada
}

export const FARM_ACTIONS: readonly GoapAction[] = [
  ...FARM_SPECIES.flatMap((sp): GoapAction[] => [
    { id: `plantar:${sp}`, cost: 3, pre: [{ key: `s_${sp}`, op: '>=', value: 1 }, { key: 'f', op: '>=', value: 1 }], effects: [{ key: `s_${sp}`, op: 'add', value: -1 }, { key: `p_${sp}`, op: 'add', value: 1 }, { key: 'f', op: 'add', value: -1 }], data: { kind: 'plantar', sp } },
    { id: `colher:${sp}`, cost: 3, pre: [{ key: `m_${sp}`, op: '>=', value: 1 }], effects: [{ key: `m_${sp}`, op: 'add', value: -1 }, { key: `p_${sp}`, op: 'add', value: -1 }, { key: `g_${sp}`, op: 'add', value: 1 }, { key: 'f', op: 'add', value: 1 }], data: { kind: 'colher', sp } },
    { id: `recolher:${sp}`, cost: 2, pre: [{ key: `g_${sp}`, op: '>=', value: 1 }], effects: [{ key: `g_${sp}`, op: 'add', value: -1 }, { key: `s_${sp}`, op: 'add', value: 1 }], data: { kind: 'recolher', sp } },
  ]),
  ...FARM_SPECIES.map((sp): GoapAction => ({ id: `pegar:${sp}`, cost: 8, pre: [{ key: `c_${sp}`, op: '>=', value: 1 }], effects: [{ key: `s_${sp}`, op: 'add', value: SEED_TAKE }, { key: `c_${sp}`, op: 'add', value: -SEED_TAKE }], data: { kind: 'pegar', sp } })),
  { id: 'guardar', cost: 10, pre: [{ key: 'x', op: '>=', value: 1 }], effects: [{ key: 'x', op: 'set', value: 0 }], data: { kind: 'guardar', sp: '' } },
];

/** As metas do momento: recolher o que caiu (a mais urgente: some em 5 min), plantar a cultura menos plantada (abaixo da meta), colher as maduras e guardar o excedente. */
export function farmGoals(f: Facts, target: number, canStore: boolean): Goal[] {
  const goals: Goal[] = [];
  for (const sp of FARM_SPECIES) {
    const g = f[`g_${sp}`] ?? 0, p = f[`p_${sp}`] ?? 0, m = f[`m_${sp}`] ?? 0;
    if (g > 0) goals.push({ id: `recolher:${sp}`, priority: 200, want: [{ key: `g_${sp}`, op: '<=', value: g - 1 }] });
    if (p < target && (f[`s_${sp}`] ?? 0) < 1 && (f[`c_${sp}`] ?? 0) > 0 && canStore) goals.push({ id: `pegar:${sp}`, priority: 90 + (target - p) * 10, want: [{ key: `s_${sp}`, op: '>=', value: 1 }] });
    if (p < target) goals.push({ id: `plantar:${sp}`, priority: 100 + (target - p) * 10, want: [{ key: `p_${sp}`, op: '>=', value: p + 1 }] });
    if (m > 0) goals.push({ id: `colher:${sp}`, priority: 50, want: [{ key: `m_${sp}`, op: '<=', value: m - 1 }] });
  }
  if (canStore && (f.x ?? 0) >= FARM_SURPLUS_TRIP) goals.push({ id: 'guardar', priority: 30, want: [{ key: 'x', op: '<=', value: 0 }] });
  return goals;
}

const dist2 = (n: Npc, x: number, z: number): number => (x + 0.5 - n.body.x) ** 2 + (z + 0.5 - n.body.z) ** 2;
const nearest = <T extends { x: number; z: number }>(n: Npc, list: readonly T[]): T | null => list.reduce<T | null>((best, c) => (!best || dist2(n, c.x, c.z) < dist2(n, best.x, best.z) || (dist2(n, c.x, c.z) === dist2(n, best.x, best.z) && (c.x < best.x || (c.x === best.x && c.z < best.z))) ? c : best), null);

/** Tira até `count` do item da bolsa (inteiros, sem deixar resto no ar); devolve quanto tirou. */
function takeFromBag(n: Npc, item: number, count: number): number {
  let left = count;
  for (let i = 0; i < SLOTS && left > 0; i++) {
    const st = n.bag.get(i);
    if (!st || st.item !== item) continue;
    const t = Math.min(left, st.count);
    n.bag.take(i); if (st.count > t) n.bag.add(item, st.count - t);
    left -= t;
  }
  return count - left;
}

/** Tira do baú até `SEED_TAKE` do item de plantio da cultura (o que não cabe na bolsa fica); devolve quanto pegou. */
export function takeSeeds(w: TitanSession, n: Npc, farm: FarmSpec, sp: string): number {
  const c = chestAt(w, farm.chest.x, farm.chest.y, farm.chest.z), item = SEED_ITEM[sp as Sp];
  if (!c || item === undefined) return 0;
  let got = 0;
  for (let i = 0; i < c.length && got < SEED_TAKE; i++) {
    const st = c[i];
    if (!st || st.item !== item) continue;
    const t = Math.min(st.count, SEED_TAKE - got);
    if (!n.bag.canAdd(item, t)) continue;
    n.bag.add(item, t); st.count -= t; got += t;
    if (st.count <= 0) c[i] = null;
  }
  if (got) w.metaRev++;
  return got;
}

/** Guarda no baú tudo o que passa da reserva (tudo ou nada por item; o que não cabe volta para a bolsa). */
export function depositSurplus(w: TitanSession, n: Npc, farm: FarmSpec): number {
  const c = chestAt(w, farm.chest.x, farm.chest.y, farm.chest.z);
  if (!c) return 0;
  let moved = 0;
  for (const [item, reserve] of FARM_RESERVE) {
    const extra = n.bag.total(item) - reserve;
    if (extra <= 0) continue;
    const got = takeFromBag(n, item, extra);
    if (got > 0 && !chestPut(c, { item, count: got })) n.bag.add(item, got); else moved += got;
  }
  if (moved) w.metaRev++;
  return moved;
}

/** Recolhe para a bolsa os itens soltos de lavoura perto dos pés (o que não cabe fica no chão). */
function pickupNear(w: TitanSession, n: Npc): number {
  let got = 0;
  for (const d of [...w.drops.values()]) {
    if (!speciesOfItem(d.item) || Math.hypot(d.x + 0.5 - n.body.x, d.z + 0.5 - n.body.z) > REACH + 0.6 || !n.bag.canAdd(d.item, d.count ?? 1)) continue;
    n.bag.add(d.item, d.count ?? 1); w.drops.delete(d.id); w.dropFx.delete(d.id); w.dropsRev++; got++;
  }
  return got;
}

const idle = (w: TitanSession, n: Npc, dt: number): { moving: boolean } => { stepBody(w.volume, n.body, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; };
const pathTo = (n: Npc, node: string): boolean => {
  if (!n.graph || !n.graph.nodes[node]) return false;
  const ids = graphPath(n.graph, n.at, node);
  if (ids.length < 2) return false;
  n.path = ids.map((id) => ({ x: n.graph!.nodes[id].x, z: n.graph!.nodes[id].z, node: id }));
  return true;
};

/**
 * Um passo da lavoura. Devolve `null` quando não há o que fazer (a rota de trabalho segue), ou se está andando. `touch` avisa a sala que algo gravável mudou. Chamado só com o caminho das trilhas
 * vazio (o `stepNpc` anda por ele antes): para ir ao baú e voltar, a ação põe o caminho e deixa o `stepNpc` andar.
 */
export function stepFarm(w: TitanSession, n: Npc, dt: number, touch: () => void): { moving: boolean } | null {
  const farm = n.farm;
  if (!farm) return null;
  const run = (n.fm ??= { mind: null, act: null, idle: 0 });
  if (!run.act) {
    run.idle -= dt;
    if (run.idle > 0) return null;
    const view = senseFarm(w, n, farm), choice = chooseGoal(view.facts, farmGoals(view.facts, farm.target, !!n.graph?.nodes[farm.chest.node]), FARM_ACTIONS, n.seed);
    if (!choice) { run.idle = IDLE_S; run.mind = null; return null; }
    run.mind = newMind(choice);
    const kind = choice.plan[0].data!.kind as FarmAct['kind'], sp = String(choice.plan[0].data!.sp);
    const target = kind === 'plantar' ? nearest(n, view.free) : kind === 'colher' ? nearest(n, view.ripe[sp]) : kind === 'recolher' ? nearest(n, view.ground[sp]) : { x: farm.chest.x, z: farm.chest.z }; // guardar e pegar vão ao baú
    if (!target) { run.idle = IDLE_S; return null; }
    run.act = { kind, sp, tx: target.x + 0.5, tz: target.z + 0.5, t: 0, phase: 'ir' };
  }
  const a = run.act!, b = n.body;
  if (a.kind === 'guardar' || a.kind === 'pegar') { // viagem ao baú: o stepNpc anda pelas trilhas; aqui só se põe o caminho, se deposita e se volta
    if (a.phase === 'ir') {
      if (n.at !== farm.chest.node) { if (!pathTo(n, farm.chest.node)) { run.act = null; run.idle = IDLE_S; return null; } return idle(w, n, dt); }
      a.phase = 'fazer'; a.t = 0; n.t = 0;
    }
    if (a.phase === 'fazer') {
      n.phase = 'work'; a.t += dt;
      if (a.t < WORK_S) return idle(w, n, dt);
      if (a.kind === 'guardar' ? depositSurplus(w, n, farm) : takeSeeds(w, n, farm, a.sp)) touch();
      a.phase = 'voltar';
    }
    if (n.at !== farm.via && pathTo(n, farm.via)) return idle(w, n, dt);
    run.act = null; run.idle = 0; n.phase = 'walk';
    return idle(w, n, dt);
  }
  if (n.at !== farm.via && a.phase === 'ir' && pathTo(n, farm.via)) return idle(w, n, dt); // primeiro até os talhões, pelas trilhas
  const dx = a.tx - b.x, dz = a.tz - b.z, d = Math.hypot(dx, dz);
  if (a.phase === 'ir') {
    a.t += dt;
    if (d <= REACH) { a.phase = 'fazer'; a.t = 0; n.t = 0; }
    else if (a.t > MAX_WALK_S) { run.act = null; run.idle = IDLE_S; return null; }
    else { n.phase = 'walk'; n.yaw = faunaYaw(dx / d, dz / d); const sp = n.def.walk / WALK_REF; stepBody(w.volume, b, { dirX: (dx / d) * sp, dirZ: (dz / d) * sp, jump: false }, dt); return { moving: Math.hypot(b.vx, b.vz) > 0.05 }; }
  }
  n.phase = 'work'; n.yaw = faunaYaw(dx, dz); a.t += dt; // capinando/colhendo: o braço sobe e desce (`npcPose` `hoe`)
  if (a.t < WORK_S) return idle(w, n, dt);
  const x = Math.floor(a.tx), z = Math.floor(a.tz);
  let ok = false;
  if (a.kind === 'plantar') ok = plantGardenAt(w, n.bag, x, farm.y, z, a.sp as Species);
  else if (a.kind === 'colher') ok = collectItem(w, cropId(x, farm.y, z)).ok;
  else ok = pickupNear(w, n) > 0;
  if (ok) touch();
  run.act = null; run.idle = ok ? 0 : IDLE_S; n.phase = 'walk';
  return idle(w, n, dt);
}
