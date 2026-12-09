import { describe, expect, it } from 'vitest';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TITAN_NPC_EVERY, TitanRoom } from '../../net/titan/room';
import { Inventory, SLOTS } from '../inventory';
import { Item } from '../items';
import { kitBag, NPCS, npcBagsFromData, npcBagsToData } from '../npc';

/** Bolsa dos NPCs (ADR 0160, Fase 2): a mesma `Inventory` do jogador, com o kit da definição, salva no arquivo da sala e só do servidor. */
const room = () => new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });

describe('bolsa dos NPCs (ADR 0160, Fase 2)', () => {
  it('cada NPC nasce com a bolsa do jogador (36 espaços) e o kit da própria definição', () => {
    const r = room(), bento = r.world.npcs.find((n) => n.id === 'npc:bento')!, amelia = r.world.npcs.find((n) => n.id === 'npc:amelia')!;
    expect(bento.bag).toBeInstanceOf(Inventory); expect(SLOTS).toBe(36);
    for (const [item, count] of NPCS.bento.kit) expect(bento.bag.total(item)).toBe(count);
    for (const [item, count] of NPCS.amelia.kit) expect(amelia.bag.total(item)).toBe(count);
    expect(bento.bag.total(Item.SEMENTE_TRIGO)).toBe(6); expect(amelia.bag.total(Item.TRIGO)).toBe(12);
    expect(bento.bag).not.toBe(amelia.bag); // cada um com a sua
    expect(kitBag(NPCS.bento).toData()).toEqual(bento.bag.toData());
  });

  it('ida e volta: as bolsas gravadas voltam iguais, passam pelo JSON, e NPC sem registro fica com o kit', () => {
    const a = room(), [bento, amelia] = a.world.npcs;
    bento.bag.add(Item.TRIGO, 9); amelia.bag.take(0);
    const raw = JSON.parse(JSON.stringify(npcBagsToData(a.world.npcs)));
    const b = room(); npcBagsFromData(b.world.npcs, raw);
    expect(b.world.npcs[0].bag.toData()).toEqual(bento.bag.toData()); expect(b.world.npcs[1].bag.toData()).toEqual(amelia.bag.toData());
    const c = room(); npcBagsFromData(c.world.npcs, { 'npc:bento': raw['npc:bento'] });
    expect(c.world.npcs[0].bag.toData()).toEqual(bento.bag.toData()); expect(c.world.npcs[1].bag.toData()).toEqual(kitBag(NPCS.amelia).toData()); // só o Bento tinha registro
  });

  it('o lido é validado: id desconhecido ignorado; item desconhecido, contagem fora do limite e lixo viram vazio', () => {
    const r = room(), n = r.world.npcs[0];
    npcBagsFromData(r.world.npcs, { 'npc:fantasma': { v: 3, slots: [[Item.TRIGO, 5]] }, 'npc:bento': { v: 3, slots: [[9999, 1], [Item.TRIGO, 0], [Item.TRIGO, 65], 'x', [Item.NOZ, 3]] } });
    expect(n.bag.total(Item.TRIGO)).toBe(0); expect(n.bag.total(Item.NOZ)).toBe(3); expect(r.world.npcs.length).toBe(4);
    const k = room(); const antes = k.world.npcs[0].bag.toData();
    for (const lixo of [null, undefined, 5, 'x', []]) { npcBagsFromData(k.world.npcs, lixo); expect(k.world.npcs[0].bag.toData()).toEqual(antes); }
  });

  it('a sala grava as bolsas no arquivo e as reabre; arquivo antigo (sem `npcBags`) devolve o kit', () => {
    const a = room(); a.world.npcs[0].bag.add(Item.BATATA, 3);
    const snap = JSON.parse(JSON.stringify(a.snapshot())); expect(Object.keys(snap.npcBags)).toEqual(['npc:bento', 'npc:amelia', 'npc:tome', 'npc:gaspar']);
    const b = room(); expect(b.restore(snap)).toBe(true);
    expect(b.world.npcs[0].bag.toData()).toEqual(a.world.npcs[0].bag.toData()); expect(b.world.npcs[0].bag.total(Item.BATATA)).toBe(9);
    delete snap.npcBags; const c = room(); expect(c.restore(snap)).toBe(true);
    expect(c.world.npcs[0].bag.toData()).toEqual(kitBag(NPCS.bento).toData());
  });

  it('a bolsa não vai pela rede: as mensagens `npcs` e o protocolo seguem iguais', () => {
    const r = room(), id = r.join(hello('Ana')).id!, n = r.world.npcs[0];
    r.handle(id, { t: 'state', s: { x: n.body.x + 5, y: n.body.y, z: n.body.z + 5, yaw: 0, pitch: 0, sel: 0 } });
    const got: Array<{ to: number | string; msg: TitanServerMessage }> = [];
    for (let i = 0; i < 12; i++) got.push(...(r.tick(TITAN_NPC_EVERY + 0.01) as Array<{ to: number | string; msg: TitanServerMessage }>));
    const list = got.filter((o) => o.msg.t === 'npcs').flatMap((o) => (o.msg as Extract<TitanServerMessage, { t: 'npcs' }>).list);
    expect(list.length).toBeGreaterThan(0);
    for (const w of list) expect(Object.keys(w)).not.toContain('bag');
    expect(JSON.stringify(list)).not.toContain('slots');
    expect(TITAN_PROTOCOL_VERSION).toBe(15);
  }, 30000);
});
