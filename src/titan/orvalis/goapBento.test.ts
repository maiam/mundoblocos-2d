import { describe, expect, it } from 'vitest';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TitanRoom } from '../../net/titan/room';
import { chestAt, useDoor } from '../actions';
import { cropKey } from '../crops';
import { chooseGoal } from '../goap';
import { FARM_ACTIONS, FARM_SPECIES, farmGoals, senseFarm, stepFarm } from '../goapFarm';
import { Item } from '../items';
import { stepNpc } from '../npc';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { isDoor, isDoorOpen, T } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** GOAP do Bento (ADR 0160, Fase 3): mantém 6 plantas de cada cultura, colhe, recolhe e guarda o excedente no baú da Casa 2. */
type S = Awaited<ReturnType<typeof open>>;
const open = () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const door = (s: S) => (x: number, y: number, z: number, o: boolean): void => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== o) useDoor(s, x, y, z); };
const run = (s: S, seconds: number, frac = 0.25): void => {
  const bento = s.npcs[0], dt = 0.1;
  for (let i = 0; i < seconds / dt; i++) for (const n of s.npcs) stepNpc(n, s.volume, dt, { frac, players: [], npcs: s.npcs, door: door(s), farm: (nn, d) => stepFarm(s, nn, d, () => { /* sala marcaria dirty */ }) });
  void bento;
};
const count = (s: S, sp: string): number => [...s.crops.values()].filter((c) => c.species === sp).length;

describe('GOAP do Bento: sentir e escolher', () => {
  it('a Costa v106 dá a lavoura ao Bento (talhões 1 e 2, 6 de cada, baú da Casa 2); a v105 não', async () => {
    const gen = new CostaGenerator(128064), old = new CostaGenerator(128064, 105);
    expect(gen.npcs![0].farm).toMatchObject({ y: 71, target: 6, via: 'C', chest: { x: 2, y: 71, z: 29, node: 'Bau' } }); expect(gen.npcs![0].farm!.plots).toHaveLength(2);
    expect(gen.npcs![0].graph!.nodes.Bau).toBeDefined(); expect(gen.npcs![1].farm).toBeUndefined(); expect(old.npcs![0].farm).toBeUndefined();
  });

  it('sente: a horta inicial já tem cenoura e batata, falta trigo e beterraba; as sementes do kit estão na bolsa; há terra livre; sem excedente', async () => {
    const s = await open(), n = s.npcs[0], v = senseFarm(s, n, n.farm!), f = v.facts;
    expect(f.p_cenoura).toBeGreaterThanOrEqual(6); expect(f.p_batata).toBeGreaterThanOrEqual(6); expect(f.p_trigo).toBe(0); expect(f.p_beterraba).toBe(0);
    expect(f.s_trigo).toBe(6); expect(f.s_beterraba).toBe(6); expect(f.f).toBeGreaterThan(0); expect(f.f).toBeLessThanOrEqual(10); expect(f.x).toBe(0);
  });

  it('metas: as menos plantadas primeiro ("iguais ou próximas"); cultura na meta não pede plantio; o que caiu no chão tem prioridade', () => {
    const base = { f: 5, x: 0, p_trigo: 0, p_cenoura: 6, p_batata: 7, p_beterraba: 3, s_trigo: 6, s_cenoura: 6, s_batata: 6, s_beterraba: 6, m_trigo: 0, m_cenoura: 0, m_batata: 0, m_beterraba: 0, g_trigo: 0, g_cenoura: 0, g_batata: 0, g_beterraba: 0 };
    const goals = farmGoals(base, 6, true);
    expect(goals.map((g) => g.id).sort()).toEqual(['plantar:beterraba', 'plantar:trigo']);
    expect(chooseGoal(base, goals, FARM_ACTIONS)!.goal.id).toBe('plantar:trigo'); // 0 de 6 vence 3 de 6
    const comChao = { ...base, g_beterraba: 2 };
    expect(chooseGoal(comChao, farmGoals(comChao, 6, true), FARM_ACTIONS)!.goal.id).toBe('recolher:beterraba');
    expect(farmGoals({ ...base, x: 5 }, 6, true).some((g) => g.id === 'guardar')).toBe(false); expect(farmGoals({ ...base, x: 6 }, 6, true).some((g) => g.id === 'guardar')).toBe(true);
    expect(farmGoals({ ...base, x: 9 }, 6, false).some((g) => g.id === 'guardar')).toBe(false); // sem baú ao alcance, não guarda
    expect(FARM_SPECIES).toEqual(['trigo', 'cenoura', 'batata', 'beterraba']);
  });
});

describe('GOAP do Bento: um dia de lavoura', () => {
  it('planta trigo e beterraba até 6 de cada, gastando as sementes da bolsa, e não planta o que já está na meta', async () => {
    const s = await open(), antesCenoura = count(s, 'cenoura'), antesBatata = count(s, 'batata');
    run(s, 900);
    expect(count(s, 'trigo')).toBe(6); expect(count(s, 'beterraba')).toBe(6);
    expect(s.npcs[0].bag.total(Item.SEMENTE_TRIGO)).toBe(0); expect(s.npcs[0].bag.total(Item.SEMENTE_BETERRABA)).toBe(0);
    expect(count(s, 'cenoura')).toBeLessThanOrEqual(antesCenoura); expect(count(s, 'batata')).toBeLessThanOrEqual(antesBatata); // já na meta: só colhe as maduras, nunca planta mais
    for (const c of s.crops.values()) { expect(s.volume.get(c.x, c.y - 1, c.z) === T.FARMLAND_DRY || s.volume.get(c.x, c.y - 1, c.z) === T.FARMLAND_WET).toBe(true); expect(s.volume.get(c.x, c.y, c.z)).toBe(T.AIR); }
  }, 60000);

  it('colhe a madura (a planta sai e o produto cai), recolhe para a bolsa e planta de novo, mantendo as 6', async () => {
    const s = await open(); run(s, 900);
    for (const c of s.crops.values()) if (c.species === 'trigo') c.age = 7; // amadureceu
    const bento = s.npcs[0], t0 = bento.bag.total(Item.TRIGO), seeds0 = bento.bag.total(Item.SEMENTE_TRIGO);
    run(s, 900);
    expect(count(s, 'trigo')).toBe(6); // replantou
    expect([...s.crops.values()].filter((c) => c.species === 'trigo' && c.age === 7)).toHaveLength(0); // nenhuma das velhas ficou
    expect(bento.bag.total(Item.TRIGO) + (chestAt(s, 2, 71, 29)?.reduce((n: number, st) => n + (st?.item === Item.TRIGO ? st.count : 0), 0) ?? 0)).toBeGreaterThanOrEqual(t0 + 6); // 6 trigos colhidos (na bolsa ou já no baú)
    expect(bento.bag.total(Item.SEMENTE_TRIGO)).toBeGreaterThanOrEqual(seeds0); // as sementes voltam (1–4 por planta)
    expect([...s.drops.values()].filter((d) => d.id.startsWith('colheita'))).toHaveLength(0); // nada ficou no chão
  }, 120000);

  it('guarda o excedente no baú da Casa 2 e volta aos talhões', async () => {
    const s = await open(); run(s, 120);
    const bento = s.npcs[0]; bento.bag.add(Item.TRIGO, 9); bento.bag.add(Item.BETERRABA, 4); // 13 de excedente (reserva 0)
    run(s, 400);
    const chest = chestAt(s, 2, 71, 29)!, got = (item: number) => chest.reduce((n: number, st) => n + (st?.item === item ? st.count : 0), 0);
    expect(got(Item.TRIGO)).toBeGreaterThanOrEqual(9); expect(got(Item.BETERRABA)).toBeGreaterThanOrEqual(4);
    expect(bento.bag.total(Item.TRIGO)).toBe(0); expect(bento.at).toBe('C'); // voltou às trilhas dos talhões
    expect(bento.bag.total(Item.CENOURA)).toBe(6); // a reserva de plantio fica na bolsa
  }, 120000);

  it('sem o que fazer (tudo na meta, nada maduro nem no chão), devolve null e a rota de trabalho segue', async () => {
    const s = await open(); run(s, 900);
    const n = s.npcs[0]; n.fm = undefined;
    // enche até a meta as 4 culturas e tira o que sobra
    for (const sp of ['trigo', 'beterraba']) for (const c of s.crops.values()) if (c.species === sp) c.age = 0;
    for (const [i, free] of senseFarm(s, n, n.farm!).free.entries()) { void i; void free; }
    expect(stepFarm(s, n, 0.1, () => {})).toBeNull(); // 6 de cada, nada maduro, nada no chão
  }, 60000);
});

describe('GOAP do Bento: retirada do baú (Fase 5)', () => {
  it('sem sementes na bolsa, pega no baú da Casa 2 e planta; sem nada no baú, não pega', async () => {
    const s = await open(), bento = s.npcs[0];
    for (let i = 0; i < 36; i++) while (bento.bag.get(i)) bento.bag.take(i);
    const chest = chestAt(s, 2, 71, 29)!; chest[0] = { item: Item.SEMENTE_TRIGO, count: 9 };
    expect(senseFarm(s, bento, bento.farm!).facts.c_trigo).toBe(9);
    run(s, 600);
    expect(chest[0] === null || chest[0].count < 9).toBe(true); // tirou do baú
    expect(count(s, 'trigo')).toBeGreaterThanOrEqual(1); // e plantou
    const goals = farmGoals({ f: 5, x: 0, p_trigo: 0, p_cenoura: 6, p_batata: 6, p_beterraba: 6, s_trigo: 0, c_trigo: 0, m_trigo: 0, g_trigo: 0 }, 6, true);
    expect(goals.some((g) => g.id.startsWith('pegar:'))).toBe(false); // baú sem a semente: não há viagem à toa
  }, 120000);
});

describe('GOAP do Bento na sala', () => {
  it('a sala roda o GOAP: o Bento planta perto de um jogador e as plantas novas chegam por `crops`', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.25, 'orvalis', 'costa'), w = r.world, bento = w.npcs[0];
    r.join({ t: 'hello', v: TITAN_PROTOCOL_VERSION, name: 'Ana', room: 102 }); w.time = 0.25;
    bento.mode = 'work'; bento.phase = 'walk'; bento.path = []; bento.at = 'C'; bento.body.x = -5.5; bento.body.y = 71; bento.body.z = 13.5; // já nos talhões
    const id = [...r['players'].keys()][0]; r.handle(id, { t: 'state', s: { x: -3, y: 71, z: 16, yaw: 0, pitch: 0, sel: 0 } });
    const antes = [...w.crops.values()].filter((c) => c.species === 'trigo' || c.species === 'beterraba').length;
    const goals: string[] = []; let crops = 0; for (let i = 0; i < 600; i++) { const g = r['wireNpc'](bento).g; if (g) goals.push(g); crops += (r.tick(0.1) as Array<{ msg: TitanServerMessage }>).filter((o) => o.msg.t === 'crops').length; }
    const depois = [...w.crops.values()].filter((c) => c.species === 'trigo' || c.species === 'beterraba').length;
    expect(depois).toBeGreaterThan(antes); expect(crops).toBeGreaterThan(0); expect(goals.length).toBeGreaterThan(0); // `?goap=1`: a rede leva o que o GOAP faz
    expect(goals.every((g) => /^(plantar|colher|recolher|guardar|pegar):/.test(g))).toBe(true);
    expect(w.crops.has(cropKey(0, 0, 0))).toBe(false);
  }, 120000);
});
