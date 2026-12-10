import { describe, expect, it } from 'vitest';
import { TitanClient } from './client';
import { TitanLoopbackServer } from './loopback';
import { parseTitanClientMessage, TITAN_PROTOCOL_VERSION, type TitanServerMessage } from './protocol';
import { TITAN_FLOW_EVERY, TitanRoom } from './room';

/** Skin do personagem e altura da água em fluxo na sala (ADR 0244, protocolo 21). */
const hello = (name: string, skin?: number) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102, ...(skin !== undefined ? { skin } : {}) });
const room = () => new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
type Out = Array<{ to: number | 'all' | { except: number }; msg: TitanServerMessage }>;

describe('skin e água em fluxo (ADR 0244)', () => {
  it('o hello aceita skin válida e recusa a inválida sem derrubar o hello', () => {
    expect(TITAN_PROTOCOL_VERSION).toBe(23);
    expect(parseTitanClientMessage(JSON.stringify(hello('Ana', 3)))).toMatchObject({ skin: 3 });
    expect(parseTitanClientMessage(JSON.stringify(hello('Ana', -1)))).not.toHaveProperty('skin');
    expect(parseTitanClientMessage(JSON.stringify(hello('Ana', 99)))).not.toHaveProperty('skin');
    expect(parseTitanClientMessage(JSON.stringify(hello('Ana')))).not.toHaveProperty('skin');
  });

  it('a skin de quem entra chega aos outros (joined e welcome) e some se não foi mandada', () => {
    const r = room(); const a = r.join(hello('Ana', 2));
    const b = r.join(hello('Beto'));
    const w = b.out.find((o) => o.msg.t === 'welcome')!.msg as Extract<TitanServerMessage, { t: 'welcome' }>;
    expect(w.players.find((p) => p.name === 'Ana')?.sk).toBe(2);
    const j = a.out.length; expect(j).toBeGreaterThan(0);
    const joined = b.out.find((o) => o.msg.t === 'joined')!.msg as Extract<TitanServerMessage, { t: 'joined' }>;
    expect(joined.p.sk).toBeUndefined();
  }, 30000);

  it('o fluxo muda → mensagem flow só com a diferença, e quem entra depois a recebe no welcome', () => {
    const r = room(); r.join(hello('Ana')); r.tick(TITAN_FLOW_EVERY + 0.01);
    const flow = r.world.volume.flow;
    flow.set('3,70,14', 5);
    let out = r.tick(TITAN_FLOW_EVERY + 0.01) as Out;
    let f = out.filter((o) => o.msg.t === 'flow').map((o) => o.msg as Extract<TitanServerMessage, { t: 'flow' }>);
    expect(f).toHaveLength(1); expect(f[0].s).toEqual([[3, 70, 14, 5]]); expect(f[0].d).toEqual([]);
    out = r.tick(TITAN_FLOW_EVERY + 0.01) as Out; expect(out.some((o) => o.msg.t === 'flow')).toBe(false); // sem mudança, sem mensagem
    const w = r.join(hello('Beto')).out.find((o) => o.msg.t === 'welcome')!.msg as Extract<TitanServerMessage, { t: 'welcome' }>;
    expect(w.flow).toEqual([[3, 70, 14, 5]]);
    flow.delete('3,70,14');
    out = r.tick(TITAN_FLOW_EVERY + 0.01) as Out; f = out.filter((o) => o.msg.t === 'flow').map((o) => o.msg as Extract<TitanServerMessage, { t: 'flow' }>);
    expect(f[0].d).toEqual([[3, 70, 14]]);
  }, 30000);

  it('o aparelho espelha o nível recebido (e descarta nível fora de 1–8)', async () => {
    const server = new TitanLoopbackServer(); const client = new TitanClient(server.connect());
    const s = await client.connect('Ana', 102);
    (client as unknown as { applyFlow(a: number[][], d: number[][]): void }).applyFlow([[3, 70, 14, 4], [4, 70, 14, 99]], []);
    expect(s.volume.flow.get('3,70,14')).toBe(4); expect(s.volume.flow.has('4,70,14')).toBe(false);
    (client as unknown as { applyFlow(a: number[][], d: number[][]): void }).applyFlow([], [[3, 70, 14]]);
    expect(s.volume.flow.has('3,70,14')).toBe(false);
  }, 60000);
});
