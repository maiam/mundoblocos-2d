import { hash2 } from '../world/random';

/**
 * Planejador de metas dos NPCs — **GOAP** (ADR 0160, Fase 1): puro, sem DOM, sem `Math.random()`, determinístico (a mesma seed e os mesmos fatos dão o mesmo plano). O mundo é um
 * vetor de **fatos numéricos** (`Facts`; booleano = 0/1); uma **ação** tem pré-condições, efeitos e custo; uma **meta** é uma lista de condições a alcançar. `plan` acha, por A*, a sequência
 * mais barata de ações que leva dos fatos atuais à meta; `chooseGoal` escolhe a meta de maior prioridade que tem plano. Quem executa as ações (andar, plantar, alimentar) é o domínio de cada NPC
 * (`goapBento`, `goapAmelia`, fases seguintes) e **nunca mexe no mundo aqui**: este módulo só pensa. Metas de contagem ("6 de cada") entram em passos de +1 (`want: planta ≥ atual + 1`), para o
 * plano ficar curto e refazer-se a cada resultado.
 */
export type Facts = Readonly<Record<string, number>>;
export type Op = '>=' | '<=' | '>' | '<' | '==' | '!=';
export interface Cond { key: string; op: Op; value: number }
export interface Effect { key: string; op: 'set' | 'add'; value: number }
export interface GoapAction {
  id: string;
  /** Custo (> 0); o plano escolhido é o de menor custo total. */
  cost: number;
  pre: readonly Cond[];
  effects: readonly Effect[];
  /** Dados para quem executa a ação (espécie, alvo…); o planejador não os lê. */
  data?: Readonly<Record<string, number | string>>;
}
export interface Goal { id: string; /** Maior primeiro; ≤ 0 = desligada. */ priority: number; want: readonly Cond[] }

export const PLAN_MAX_DEPTH = 10;
export const PLAN_MAX_NODES = 4000;

const val = (f: Facts, k: string): number => f[k] ?? 0;
export function holds(c: Cond, f: Facts): boolean {
  const v = val(f, c.key);
  switch (c.op) { case '>=': return v >= c.value; case '<=': return v <= c.value; case '>': return v > c.value; case '<': return v < c.value; case '==': return v === c.value; default: return v !== c.value; }
}
export const satisfied = (conds: readonly Cond[], f: Facts): boolean => conds.every((c) => holds(c, f));
/** Os fatos depois da ação (cópia nova). Não confere as pré-condições. */
export function applyAction(a: GoapAction, f: Facts): Facts {
  const out: Record<string, number> = { ...f };
  for (const e of a.effects) out[e.key] = e.op === 'set' ? e.value : val(out, e.key) + e.value;
  return out;
}

interface Node { f: Facts; g: number; h: number; parent: number; action: GoapAction | null; depth: number; order: number }

/**
 * Plano mais barato (A*) das `facts` até satisfazer `want`, usando `actions`; `[]` se a meta já vale; `null` se não há plano dentro de `PLAN_MAX_DEPTH` ações e `PLAN_MAX_NODES` nós.
 * Empates: a ordem da lista `actions` (e, entre custos iguais, o desempate por `seed`) — nunca a ordem de inserção do motor.
 */
export function plan(facts: Facts, want: readonly Cond[], actions: readonly GoapAction[], seed = 0): GoapAction[] | null {
  if (satisfied(want, facts)) return [];
  if (!actions.length) return null;
  const keys = [...new Set([...want.map((c) => c.key), ...actions.flatMap((a) => [...a.pre.map((c) => c.key), ...a.effects.map((e) => e.key)])])].sort();
  const sig = (f: Facts): string => keys.map((k) => val(f, k)).join(',');
  const minCost = Math.min(...actions.map((a) => a.cost));
  const h = (f: Facts): number => (satisfied(want, f) ? 0 : minCost); // admissível: falta pelo menos uma ação
  const nodes: Node[] = [{ f: facts, g: 0, h: h(facts), parent: -1, action: null, depth: 0, order: 0 }];
  const best = new Map<string, number>([[sig(facts), 0]]);
  const open: number[] = [0];
  const tie = (idx: number): number => hash2(seed, idx, 17);
  let expanded = 0;
  while (open.length && expanded < PLAN_MAX_NODES) {
    open.sort((a, b) => (nodes[a].g + nodes[a].h) - (nodes[b].g + nodes[b].h) || nodes[a].g - nodes[b].g || nodes[a].order - nodes[b].order || tie(a) - tie(b));
    const idx = open.shift()!, n = nodes[idx];
    if (satisfied(want, n.f)) { const out: GoapAction[] = []; for (let i = idx; nodes[i].action; i = nodes[i].parent) out.unshift(nodes[i].action!); return out; }
    if (n.depth >= PLAN_MAX_DEPTH) continue;
    expanded++;
    actions.forEach((a, ai) => {
      if (!satisfied(a.pre, n.f)) return;
      const f = applyAction(a, n.f), g = n.g + a.cost, s = sig(f);
      if ((best.get(s) ?? Infinity) <= g) return;
      best.set(s, g);
      nodes.push({ f, g, h: h(f), parent: idx, action: a, depth: n.depth + 1, order: n.order * 64 + ai + 1 });
      open.push(nodes.length - 1);
    });
  }
  return null;
}

export interface Choice { goal: Goal; plan: GoapAction[] }
/** A meta de maior prioridade (> 0, ainda não satisfeita) que tem plano; `null` se nenhuma tem. Prioridades iguais: a ordem da lista. */
export function chooseGoal(facts: Facts, goals: readonly Goal[], actions: readonly GoapAction[], seed = 0): Choice | null {
  const order = goals.map((g, i) => ({ g, i })).filter(({ g }) => g.priority > 0 && !satisfied(g.want, facts)).sort((a, b) => b.g.priority - a.g.priority || a.i - b.i);
  for (const { g } of order) { const p = plan(facts, g.want, actions, seed); if (p && p.length) return { goal: g, plan: p }; }
  return null;
}

/** O plano em andamento de um NPC: a meta, os passos e o índice do passo atual. Puro e serializável. */
export interface Mind { goal: string; steps: GoapAction[]; at: number; age: number }
export const newMind = (c: Choice): Mind => ({ goal: c.goal.id, steps: c.plan, at: 0, age: 0 });
/** O passo atual ainda vale (pré-condições)? Se não, o plano deve ser refeito. */
export const stepValid = (m: Mind, facts: Facts): boolean => m.at < m.steps.length && satisfied(m.steps[m.at].pre, facts);
/** Segundos de um plano antes de ser refeito mesmo sem falha (os fatos mudam por fora: o jogador, o tempo). */
export const REPLAN_S = 20;
