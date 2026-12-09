import { describe, expect, it } from 'vitest';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from './protocol';
import { TitanRoom } from './room';

/** Tempestade na sala (ADR 0222, protocolo 18): o servidor sorteia os raios e manda `bolt` a todos; `time` leva `thunder`. */
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
type Out = Array<{ to: number | 'all'; msg: TitanServerMessage }>;
const room = () => new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
const bolts = (o: Out) => o.filter((x) => x.msg.t === 'bolt').map((x) => x);

describe('tempestade na sala (ADR 0222)', () => {
  it('sem tempestade não cai raio; com chuva e trovão cai, a todos, perto de um jogador, e o `time` leva `thunder`', () => {
    const r = room(); r.join(hello('Ana'));
    const w = r.world;
    w.weather = { raining: true, timer: 1e6, thunder: false, thunderTimer: 1e6 };
    let got = 0; for (let i = 0; i < 100; i++) got += bolts(r.tick(1) as Out).length; expect(got).toBe(0); // chuva sem trovão
    w.weather.thunder = true;
    const all: Out = []; for (let i = 0; i < 200; i++) all.push(...(r.tick(1) as Out));
    const b = bolts(all); expect(b.length).toBeGreaterThan(3);
    for (const x of b) { expect(x.to).toBe('all'); const m = x.msg as Extract<TitanServerMessage, { t: 'bolt' }>; expect(Number.isFinite(m.y)).toBe(true); expect(Math.hypot(m.x - r.world.body.x, m.z - r.world.body.z)).toBeLessThan(400); }
    const times = all.filter((x) => x.msg.t === 'time').map((x) => x.msg as Extract<TitanServerMessage, { t: 'time' }>);
    expect(times.length).toBeGreaterThan(0); expect(times.every((t) => t.rain && t.thunder)).toBe(true);
  }, 60000);
});
