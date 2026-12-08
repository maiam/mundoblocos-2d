import { describe, expect, it } from 'vitest';
import { Item } from '../../titan/items';
import { T } from '../../titan/voxel';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from './protocol';
import { TitanRoom } from './room';

/** Arco na sala do Orvalis (ADR 0190, protocolo 15): o servidor valida e simula a flecha; o dono recebe o marcador de acerto. */
const orv = (): TitanRoom => new TitanRoom(102, 'Orvalis 1', 20261127, () => 0.5, 'orvalis');
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const msgs = <T extends TitanServerMessage['t']>(out: Array<{ msg: TitanServerMessage }>, t: T) => out.filter((o) => o.msg.t === t).map((o) => o.msg as Extract<TitanServerMessage, { t: T }>);

describe('arco na sala (ADR 0190)', () => {
  it('a flecha sai só com arco, flecha e carga; voa na sala, fere o animal e o dono recebe o hitmark', () => {
    const r = orv(), id = r.join(hello('Ana')).id!, v = r.viewOf(id)!;
    const f = r.world.fauna[0]!; r.world.fauna.splice(0, r.world.fauna.length, f);
    r.handle(id, { t: 'state', s: { x: f.body.x - 8, y: f.body.y, z: f.body.z, yaw: 0, pitch: 0, sel: 0 } });
    const shoot = (seq: number) => r.handle(id, { t: 'act', seq, a: { k: 'shoot', dx: 1, dy: -0.15, dz: 0 } });
    const ok = (out: ReturnType<typeof shoot>) => (out.find((o) => o.msg.t === 'applied')!.msg as Extract<TitanServerMessage, { t: 'applied' }>).ok;
    expect(ok(shoot(1))).toBe(false); // sem arco
    v.inventory.add(Item.ARCO, 1); v.inventory.add(Item.FLECHA, 4);
    for (const item of [Item.ARCO, Item.FLECHA]) { const k = [...Array(36).keys()].find((i) => v.inventory.get(i)?.item === item)!; v.inventory.move(k, item === Item.ARCO ? 0 : 1); }
    v.selected = 0;
    for (let x = Math.floor(f.body.x) - 10; x <= Math.floor(f.body.x); x++) for (let y = Math.floor(f.body.y); y <= Math.floor(f.body.y) + 3; y++) for (const z of [Math.floor(f.body.z)]) r.world.volume.set(x, y, z, T.AIR); // caminho livre (a Costa tem casas e árvores)
    r.tick(2); // a carga enche
    f.body.vx = f.body.vz = 0;
    const hp = f.hp, out0 = shoot(2);
    expect(ok(out0)).toBe(true); expect(v.inventory.total(Item.FLECHA)).toBe(3);
    expect(ok(shoot(3))).toBe(false); // sem carga logo depois
    let flew = false, mark = false;
    for (let i = 0; i < 40; i++) { const out = r.tick(0.05); if (msgs(out, 'arrows').some((m) => m.list.length > 0)) flew = true; if (msgs(out, 'hitmark').length) mark = true; }
    expect(flew).toBe(true); expect(mark).toBe(true); expect(f.hp).toBeLessThan(hp);
    expect(r.viewOf(id)!.arrows).toHaveLength(0);
  });
});
