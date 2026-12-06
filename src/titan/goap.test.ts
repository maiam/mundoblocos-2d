import { describe, expect, it } from 'vitest';
import { applyAction, chooseGoal, type GoapAction, holds, newMind, plan, PLAN_MAX_DEPTH, satisfied, stepValid } from './goap';

const A = (id: string, cost: number, pre: GoapAction['pre'], effects: GoapAction['effects']): GoapAction => ({ id, cost, pre, effects });

describe('GOAP (ADR 0160): condições, efeitos e plano', () => {
  it('condições e efeitos numéricos (set e add)', () => {
    expect(holds({ key: 'x', op: '>=', value: 2 }, { x: 2 })).toBe(true); expect(holds({ key: 'x', op: '>', value: 2 }, { x: 2 })).toBe(false); expect(holds({ key: 'faltando', op: '==', value: 0 }, {})).toBe(true);
    expect(satisfied([{ key: 'a', op: '>=', value: 1 }, { key: 'b', op: '!=', value: 3 }], { a: 1, b: 2 })).toBe(true);
    expect(applyAction(A('x', 1, [], [{ key: 'n', op: 'add', value: 2 }, { key: 'm', op: 'set', value: 5 }]), { n: 1 })).toEqual({ n: 3, m: 5 });
  });

  it('meta já satisfeita = plano vazio; sem ações ou inalcançável = null', () => {
    expect(plan({ ok: 1 }, [{ key: 'ok', op: '>=', value: 1 }], [])).toEqual([]);
    expect(plan({}, [{ key: 'ok', op: '>=', value: 1 }], [])).toBeNull();
    expect(plan({}, [{ key: 'ok', op: '>=', value: 1 }], [A('x', 1, [{ key: 'chave', op: '>=', value: 1 }], [{ key: 'ok', op: 'set', value: 1 }])])).toBeNull();
  });

  it('encadeia ações pelas pré-condições: pegar semente → plantar → colher', () => {
    const acts = [
      A('colher', 1, [{ key: 'madura', op: '>=', value: 1 }], [{ key: 'trigo', op: 'add', value: 1 }, { key: 'madura', op: 'add', value: -1 }]),
      A('esperar', 1, [{ key: 'planta', op: '>=', value: 1 }], [{ key: 'madura', op: 'add', value: 1 }, { key: 'planta', op: 'add', value: -1 }]),
      A('plantar', 1, [{ key: 'semente', op: '>=', value: 1 }], [{ key: 'planta', op: 'add', value: 1 }, { key: 'semente', op: 'add', value: -1 }]),
      A('pegar-semente', 1, [], [{ key: 'semente', op: 'add', value: 1 }]),
    ];
    expect(plan({}, [{ key: 'trigo', op: '>=', value: 1 }], acts)!.map((a) => a.id)).toEqual(['pegar-semente', 'plantar', 'esperar', 'colher']);
  });

  it('escolhe o plano de menor custo e respeita o custo, não o número de passos', () => {
    const acts = [A('direto-caro', 10, [], [{ key: 'ok', op: 'set', value: 1 }]), A('a', 1, [], [{ key: 'm', op: 'set', value: 1 }]), A('b', 1, [{ key: 'm', op: '>=', value: 1 }], [{ key: 'ok', op: 'set', value: 1 }])];
    expect(plan({}, [{ key: 'ok', op: '>=', value: 1 }], acts)!.map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('é determinístico: mesmos fatos e seed, mesmo plano; empate resolve pela ordem da lista', () => {
    const mk = () => [A('x', 1, [], [{ key: 'ok', op: 'set', value: 1 }]), A('y', 1, [], [{ key: 'ok', op: 'set', value: 1 }])];
    for (let seed = 0; seed < 20; seed++) expect(plan({}, [{ key: 'ok', op: '>=', value: 1 }], mk(), seed)!.map((a) => a.id)).toEqual(['x']);
  });

  it('respeita o limite de profundidade', () => {
    const passo = A('passo', 1, [], [{ key: 'n', op: 'add', value: 1 }]);
    expect(plan({}, [{ key: 'n', op: '>=', value: PLAN_MAX_DEPTH }], [passo])).toHaveLength(PLAN_MAX_DEPTH);
    expect(plan({}, [{ key: 'n', op: '>=', value: PLAN_MAX_DEPTH + 1 }], [passo])).toBeNull();
  });

  it('chooseGoal: maior prioridade com plano; ignora desligada, já satisfeita e sem plano', () => {
    const acts = [A('fazer-b', 1, [], [{ key: 'b', op: 'set', value: 1 }])];
    const goals = [
      { id: 'a', priority: 9, want: [{ key: 'a', op: '>=' as const, value: 1 }] }, // sem plano
      { id: 'c', priority: 0, want: [{ key: 'b', op: '>=' as const, value: 1 }] }, // desligada
      { id: 'b', priority: 5, want: [{ key: 'b', op: '>=' as const, value: 1 }] },
      { id: 'd', priority: 4, want: [{ key: 'b', op: '>=' as const, value: 1 }] },
    ];
    expect(chooseGoal({}, goals, acts)).toMatchObject({ goal: { id: 'b' }, plan: [{ id: 'fazer-b' }] });
    expect(chooseGoal({ b: 1 }, goals, acts)).toBeNull(); // b e d já valem; a não tem plano
    expect(chooseGoal({}, [], acts)).toBeNull();
  });

  it('Mind: o passo vale enquanto as pré-condições valem; fatos mudados pedem novo plano', () => {
    const acts = [A('plantar', 1, [{ key: 'semente', op: '>=', value: 1 }], [{ key: 'planta', op: 'add', value: 1 }])];
    const c = chooseGoal({ semente: 1 }, [{ id: 'g', priority: 1, want: [{ key: 'planta', op: '>=', value: 1 }] }], acts)!;
    const m = newMind(c);
    expect(m).toMatchObject({ goal: 'g', at: 0 }); expect(stepValid(m, { semente: 1 })).toBe(true); expect(stepValid(m, { semente: 0 })).toBe(false);
    m.at = 1; expect(stepValid(m, { semente: 1 })).toBe(false); // plano terminado
  });
});
