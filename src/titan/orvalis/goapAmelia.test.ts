import { describe, expect, it } from 'vitest';
import { chestAt, useDoor } from '../actions';
import { BREED_FOOD, stepFauna, tickBreeding } from '../fauna';
import { chooseGoal } from '../goap';
import { FEED_ACTIONS, FEED_SPECIES, feedGoals, senseFeed, stepFeed } from '../goapFeed';
import { Item } from '../items';
import { stepNpc } from '../npc';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { isDoor, isDoorOpen } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** GOAP da Amélia (ADR 0160, Fase 4): alimenta os cercados até 6 animais por espécie, pegando comida no baú da Casa 2. */
type S = Awaited<ReturnType<typeof open>>;
const open = () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const door = (s: S) => (x: number, y: number, z: number, o: boolean): void => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== o) useDoor(s, x, y, z); };
const counter = { n: 0 };
const run = (s: S, seconds: number): void => {
  for (let i = 0; i < seconds / 0.1; i++) { for (const n of s.npcs) stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [], npcs: s.npcs, door: door(s), farm: (nn, d) => stepFeed(s, nn, d, () => { /* dirty */ }) }); for (const f of s.fauna) stepFauna(f, s.volume, 0.1); tickBreeding(s.fauna, counter); }
};
const count = (s: S, k: string): number => senseFeed(s, s.npcs[1], s.npcs[1].feed!).facts[`n_${k}`]; // só os dos cercados (o pasto tem grupos soltos)

describe('GOAP da Amélia: sentir e escolher', () => {
  it('a Costa v107 dá a criação à Amélia (6 por espécie, baú da Casa 2, nós do corredor); a v106 não', () => {
    const gen = new CostaGenerator(128064), old = new CostaGenerator(128064, 106), am = gen.npcs![1];
    expect(am.feed).toMatchObject({ target: 6, reach: 4.5, chest: { node: 'Bau' } }); expect(am.feed!.pens).toHaveLength(2);
    expect(am.graph!.nodes.Co).toBeDefined(); expect(am.graph!.nodes.Cn).toBeDefined(); expect(old.npcs![1].feed).toBeUndefined(); expect(old.npcs![1].graph!.nodes.Co).toBeUndefined();
  });

  it('a comida da galinha inclui as sementes de beterraba, abóbora e melancia (Wiki)', () => {
    for (const it of [Item.SEMENTE_TRIGO, Item.SEMENTE_BETERRABA, Item.SEMENTE_ABOBORA, Item.SEMENTE_MELANCIA]) expect(BREED_FOOD.galinha).toContain(it);
  });

  it('sente: 2+ de cada espécie nos cercados, comida do kit na bolsa; metas só abaixo de 6 e nunca com 2 já em amor', async () => {
    const s = await open(), am = s.npcs[1], v = senseFeed(s, am, am.feed!), f = v.facts;
    for (const k of FEED_SPECIES) expect(f[`n_${k}`]).toBeGreaterThanOrEqual(2);
    expect(f.b_vaca).toBe(12); expect(f.b_porco).toBeGreaterThanOrEqual(8); expect(f.b_galinha).toBe(8);
    const goals = feedGoals(f, 6); expect(goals.length).toBeGreaterThan(0);
    expect(feedGoals({ ...f, n_galinha: 6 }, 6).some((g) => g.id === 'alimentar:galinha')).toBe(false);
    expect(feedGoals({ ...f, l_vaca: 2 }, 6).some((g) => g.id === 'alimentar:vaca')).toBe(false);
    expect(chooseGoal({ ...f, n_porco: 2, n_vaca: 5, n_ovelha: 5, n_galinha: 5 }, feedGoals({ ...f, n_porco: 2, n_vaca: 5, n_ovelha: 5, n_galinha: 5 }, 6), FEED_ACTIONS)!.goal.id).toBe('alimentar:porco'); // a menos numerosa primeiro
  });

  it('sem comida na bolsa, mas com no baú, o plano é pegar e alimentar; sem nenhuma, não há plano', async () => {
    const s = await open(), am = s.npcs[1], f = senseFeed(s, am, am.feed!).facts;
    const sem = { ...f, b_vaca: 0, c_vaca: 5, e_vaca: 1 }, c = chooseGoal(sem, feedGoals(sem, 6).filter((g) => g.id === 'alimentar:vaca'), FEED_ACTIONS)!;
    expect(c.plan.map((p) => p.id)).toEqual(['pegar:vaca', 'alimentar:vaca']);
    const nada = { ...f, b_vaca: 0, c_vaca: 0 }; expect(chooseGoal(nada, feedGoals(nada, 6).filter((g) => g.id === 'alimentar:vaca'), FEED_ACTIONS)).toBeNull();
  });
});

describe('GOAP da Amélia: uma tarde nos cercados', () => {
  it('alimenta, os animais cruzam e cada espécie cresce além do início, gastando a comida da bolsa', async () => {
    const s = await open(), am = s.npcs[1], antes = Object.fromEntries(FEED_SPECIES.map((k) => [k, count(s, k)]));
    const comida = (): number => FEED_SPECIES.reduce((n, k) => n + BREED_FOOD[k].reduce((m, it) => m + am.bag.total(it), 0), 0);
    const c0 = comida(); run(s, 900);
    expect(comida()).toBeLessThan(c0); // gastou comida
    expect(FEED_SPECIES.some((k) => count(s, k) > antes[k])).toBe(true); // nasceu pelo menos uma cria
    for (const k of FEED_SPECIES) expect(count(s, k)).toBeLessThanOrEqual(6 + 1); // nunca passa da meta além de uma ninhada em curso
  }, 120000);

  it('com a bolsa vazia, pega comida no baú da Casa 2 e a usa', async () => {
    const s = await open(), am = s.npcs[1];
    for (let i = 0; i < 36; i++) while (am.bag.get(i)) am.bag.take(i);
    const chest = chestAt(s, 2, 71, 29)!; chest[0] = { item: Item.TRIGO, count: 12 };
    run(s, 600);
    expect(chest[0] === null || chest[0].count < 12).toBe(true); // tirou comida do baú
  }, 120000);

  it('sem o que fazer devolve null (a rota de trabalho segue)', async () => {
    const s = await open(), am = s.npcs[1];
    for (let i = 0; i < 36; i++) while (am.bag.get(i)) am.bag.take(i);
    expect(stepFeed(s, am, 0.1, () => {})).toBeNull();
  });

  it('só alimenta quem forma par em 30 s: sem parceiro pronto por perto não há alvo, e com um em amor o alvo é o que está junto dele', async () => {
    const s = await open(), am = s.npcs[1], feed = am.feed!;
    const base = (k: string) => s.fauna.filter((a) => a.kind === k && senseFeed(s, am, feed).ready[k as 'vaca'].includes(a));
    const vacas = s.fauna.filter((a) => a.kind === 'vaca' && a.hp > 0 && !a.baby), [a, b] = vacas;
    b.body.x = a.body.x + 7.5; // parceiro longe demais para casar em 30 s
    expect(senseFeed(s, am, feed).ready.vaca.length).toBe(0); expect(senseFeed(s, am, feed).facts.e_vaca).toBe(0);
    b.body.x = a.body.x + 2; // junto: os dois valem
    expect(senseFeed(s, am, feed).facts.e_vaca).toBe(base('vaca').length);
    a.love = 20; b.body.x = a.body.x + 7.5; // um em amor e o outro fora do alcance dele: não se gasta comida
    expect(senseFeed(s, am, feed).ready.vaca).not.toContain(b);
  });

  it('medido (ADR 0160): em 18 min a Amélia perde bem menos amor que antes (16 de 28 alimentações) e nascem mais filhotes', async () => {
    const s = await open(), am = s.npcs[1]; let before = s.fauna.length;
    const expired = { n: 0 }, prev = new Map<string, number>();
    for (let i = 0; i < 10800; i++) {
      for (const n of s.npcs) stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [], npcs: s.npcs, door: door(s), farm: (nn, d) => stepFeed(s, nn, d, () => { /* dirty */ }) });
      for (const f of s.fauna) stepFauna(f, s.volume, 0.1); tickBreeding(s.fauna, counter);
      for (const f of s.fauna) { if ((prev.get(f.id) ?? 0) > 0 && f.love <= 0 && f.rest <= 0 && !f.baby) expired.n++; prev.set(f.id, f.love); }
    }
    expect(s.fauna.length - before).toBeGreaterThanOrEqual(8); // eram 6 nascimentos
    expect(expired.n).toBeLessThanOrEqual(10); // eram 16
    void am;
  }, 240000);
});
