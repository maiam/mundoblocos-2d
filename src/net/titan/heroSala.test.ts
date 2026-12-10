import { describe, expect, it } from 'vitest';
import { heroFromData, heroToData } from '../../titan/progress';
import { TitanRoom } from './room';
import { parseTitanAction, TITAN_PROTOCOL_VERSION, type TitanServerMessage } from './protocol';

/** XP, nível e atributos na sala (ADR 0241, protocolo 20): o servidor decide, o aparelho espelha. */
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const room = () => new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
type Out = Array<{ to: number | 'all'; msg: TitanServerMessage }>;
const heroMsgs = (o: Out) => o.filter((x) => x.msg.t === 'hero').map((x) => x.msg as Extract<TitanServerMessage, { t: 'hero' }>);
const view = (r: TitanRoom, id: number) => (r as unknown as { players: Map<number, { view: { hero: ReturnType<typeof heroFromData>; vitals: { maxHealth: number } } }> }).players.get(id)!.view;

describe('herói na sala (ADR 0241)', () => {
  it('protocolo 20; o welcome leva o herói e a ação spend é validada', () => {
    expect(TITAN_PROTOCOL_VERSION).toBe(23);
    const r = room(); const j = r.join(hello('Ana'));
    const w = (j.out.find((o) => o.msg.t === 'welcome')!.msg as Extract<TitanServerMessage, { t: 'welcome' }>);
    expect(w.you.hero?.lv).toBeGreaterThanOrEqual(1);
    expect(parseTitanAction({ k: 'spend', attr: 'vigor' })).toEqual({ k: 'spend', attr: 'vigor' });
    expect(parseTitanAction({ k: 'spend', attr: 'sorte' })).toBeNull();
  }, 30000);

  it('spend gasta ponto, sobe a vida máxima e manda hero; sem ponto recusa', () => {
    const r = room(); const id = r.join(hello('Ana')).id!;
    r.tick(0.1);
    const v = view(r, id);
    const act = () => r.handle(id, { t: 'act', seq: 1, a: { k: 'spend', attr: 'vigor' } } as never) as Out;
    expect(act().some((x) => x.msg.t === 'applied' && (x.msg as { ok?: boolean }).ok === false)).toBe(true);
    v.hero.points = 2;
    const out = act();
    expect(v.hero.attrs.vigor).toBe(1);
    expect(v.vitals.maxHealth).toBe(21);
    expect(heroMsgs([...out, ...(r.tick(0.1) as Out)]).length).toBeGreaterThan(0);
  }, 30000);

  it('o herói sobrevive ao snapshot e à reentrada', () => {
    const r = room(); const id = r.join(hello('Ana')).id!;
    const v = view(r, id); v.hero.level = 7; v.hero.xp = 12; v.hero.points = 3;
    const snap = r.snapshot();
    expect(snap.players.ana.hero?.lv).toBe(7);
    const r2 = room(); expect(r2.restore(JSON.parse(JSON.stringify(snap)))).toBe(true);
    const id2 = r2.join(hello('Ana')).id!;
    expect(heroToData(view(r2, id2).hero as never)).toEqual(heroToData(heroFromData(snap.players.ana.hero) as never));
  }, 60000);
});
