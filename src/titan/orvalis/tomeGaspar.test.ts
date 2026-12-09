import { describe, expect, it } from 'vitest';
import tomeModelos from '../../render/art/tome-modelos.json';
import gasparModelos from '../../render/art/gaspar-modelos.json';
import bentoModelos from '../../render/art/bento-modelos.json';
import type { GrunhoModels } from '../../render/grunhoView';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TITAN_NPC_EVERY, TitanRoom } from '../../net/titan/room';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { useDoor } from '../actions';
import { Item } from '../items';
import { isDoor, isDoorOpen } from '../voxel';
import { npcAim, npcBox, npcLine, npcPose, NPCS, stepNpc } from '../npc';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Tomé e Gaspar Barrodoce (ADR 0203): dois NPCs só de rota e fala na rua principal da Aldeia da Costa; o Tomé é menor que os adultos. */
const costa = async () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const height = (M: GrunhoModels, key: string): number => {
  const parts = M.mobs[key].parts, abs = new Map<string, number>();
  const yOf = (id: string): number => { const p = parts.find((q) => q.id === id)!; return (p.parent ? yOf(p.parent) : 0) + p.pivotPx[1]; };
  for (const p of parts) abs.set(p.id, yOf(p.id));
  const ys = parts.filter((p) => !p.sprite).flatMap((p) => p.pos.filter((_, i) => i % 3 === 1).map((y) => y + abs.get(p.id)!));
  return Math.max(...ys) - Math.min(...ys);
};
const door = (s: Awaited<ReturnType<typeof costa>>) => (x: number, y: number, z: number, open: boolean) => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== open) useDoor(s, x, y, z); };

describe('Tomé e Gaspar Barrodoce (ADR 0203)', () => {
  it('a Costa v108 tem os dois, em pé no chão; a v107 não', () => {
    const gen = new CostaGenerator(128064), list = gen.npcs!;
    expect(list.map((n) => n.def)).toEqual(['bento', 'amelia', 'tome', 'gaspar']);
    for (const id of ['tome', 'gaspar']) { const n = list.find((e) => e.def === id)!; expect(n.id).toBe(`npc:${id}`); expect(n.y).toBe(gen.column(Math.floor(n.x), Math.floor(n.z)).top + 1); expect(n.home).toBeDefined(); expect(n.graph).toBeDefined(); }
    expect(new CostaGenerator(128064, 107).npcs!.map((n) => n.def)).toEqual(['bento', 'amelia']);
    expect(new CostaGenerator(128064, 108).npcs!.every((n) => n.def === 'bento' || n.def === 'amelia' || (!n.home && !n.graph))).toBe(true); // na v108 os dois só tinham rota
  });

  it('o Tomé é menor que os adultos; o Gaspar tem a altura de um adulto (modelo e caixa de toque)', () => {
    const T = tomeModelos as unknown as GrunhoModels, G = gasparModelos as unknown as GrunhoModels, B = bentoModelos as unknown as GrunhoModels;
    expect(height(T, 'tome')).toBeLessThan(height(B, 'bento') - 1.5); expect(height(T, 'tome')).toBeGreaterThan(22);
    expect(Math.abs(height(G, 'gaspar') - height(B, 'bento'))).toBeLessThan(2);
    expect(NPCS.tome.height).toBeLessThan(NPCS.bento.height); expect(NPCS.gaspar).toMatchObject({ name: 'Gaspar Barrodoce', role: 'Guardião', work: 'guard' });
    expect(NPCS.tome).toMatchObject({ name: 'Tomé Barrodoce', work: 'inspect' });
  });

  it.each(['tome', 'gaspar'])('%s caminha a rota inteira, trabalha em cada parada e nunca fica preso', async (id) => {
    const s = await costa(), n = s.npcs.find((e) => e.def.id === id)!, seen = new Set<number>(), works = new Set<number>();
    for (let i = 0; i < 9000; i++) { stepNpc(n, s.volume, 0.05, { frac: 0.25, door: door(s) }); seen.add(n.stop); if (n.phase === 'work') works.add(n.stop); }
    expect(seen.size).toBe(n.route.length); expect(works.size).toBe(n.route.filter((p) => p.workS > 0).length);
  });

  it('um dia inteiro: dormem na Casa 1 (camas de x −11 e −9), saem pela porta norte, trabalham na rua e voltam, com a porta fechada atrás', async () => {
    const s = await costa(), tome = s.npcs.find((e) => e.def.id === 'tome')!, gaspar = s.npcs.find((e) => e.def.id === 'gaspar')!, doorKey = [-8, 71, 22] as const;
    const home = (n: typeof tome) => n.home!.bed;
    for (const n of [tome, gaspar]) { n.phase = 'sleep'; n.mode = 'sleep'; n.at = n.home!.via; n.body.x = home(n).x; n.body.z = home(n).z; n.body.y = home(n).y; }
    const seen = { asleep: 0, out: new Set<string>(), open: false }, dt = 0.1, total = 1200;
    let sleepLate = false, closedLate = false;
    for (let i = 0; i < total / dt; i++) {
      const frac = (i * dt) / total, t = frac * 24000;
      for (const n of s.npcs) stepNpc(n, s.volume, dt, { frac, players: [], npcs: s.npcs, door: door(s) });
      for (const n of [tome, gaspar]) { if (n.phase === 'work' && n.body.z < 20) seen.out.add(n.id); if (n.phase === 'sleep' && t < 400) seen.asleep++; }
      if (isDoorOpen(s.volume.get(...doorKey))) seen.open = true;
      if (t > 13500 && t < 13600 && tome.phase === 'sleep' && gaspar.phase === 'sleep') { sleepLate = true; closedLate = !isDoorOpen(s.volume.get(...doorKey)); }
    }
    expect(seen.asleep).toBeGreaterThan(0); expect([...seen.out].sort()).toEqual(['npc:gaspar', 'npc:tome']); expect(seen.open).toBe(true); expect(sleepLate).toBe(true); expect(closedLate).toBe(true);
    expect(Math.abs(tome.body.x - home(tome).x)).toBeLessThan(0.3); expect(Math.abs(gaspar.body.x - home(gaspar).x)).toBeLessThan(0.3); // acabam o dia deitados nas camas certas
  }, 60000);

  it('poses: o Tomé se abaixa e olha de lado a lado; o Gaspar olha em volta com a Espada de Pedra na mão', async () => {
    const s = await costa(), t = s.npcs.find((e) => e.def.id === 'tome')!, g = s.npcs.find((e) => e.def.id === 'gaspar')!;
    t.phase = 'work'; const pitch = [0.1, 0.8, 2, 3.8].map((x) => { t.t = x; return npcPose(t, false).headPitch; });
    expect(Math.max(...pitch)).toBeGreaterThan(0.4); expect(pitch[3]).toBeLessThan(pitch[2]); expect(npcPose(t, false).held).toBe(Item.BALDE_MADEIRA);
    g.phase = 'work'; const yaws = [0, 1.5, 4.5].map((x) => { g.t = x; return npcPose(g, false).headYaw; });
    expect(new Set(yaws).size).toBeGreaterThan(1); expect(npcPose(g, false).held).toBe(Item.ESPADA_PEDRA);
    g.phase = 'sleep'; expect(npcPose(g, false).held).toBeNull();
  });

  it('mira, falas da lista e modelos com as juntas da pose; o Gaspar leva a espada e o Tomé o balde', async () => {
    const s = await costa();
    for (const id of ['tome', 'gaspar']) {
      const n = s.npcs.find((e) => e.def.id === id)!, b = npcBox(n);
      expect(b.x1 - b.x0).toBeCloseTo(0.8); expect(b.y1 - b.y0).toBeCloseTo(NPCS[id].height);
      expect(npcAim([n], n.body.x, n.body.y + 0.7, n.body.z - 4, 0, 0, 1, 6)?.index).toBe(0);
      const lines = new Set(Array.from({ length: 30 }, (_, i) => npcLine(n, s.seed, i))); expect(lines.size).toBeGreaterThan(2); for (const l of lines) expect(NPCS[id].lines).toContain(l);
      const M = (id === 'tome' ? tomeModelos : gasparModelos) as unknown as GrunhoModels, parts = M.mobs[id].parts, ids = new Set(parts.map((p) => p.id));
      expect(M.textureSize).toEqual([512, 512]); for (const j of ['corpo', 'cabeca', 'perna_e', 'perna_d', 'braco_e', 'braco_d']) expect(ids.has(j)).toBe(true);
      expect(parts.filter((p) => p.sprite).map((p) => p.sprite!.item)).toEqual(id === 'gaspar' ? [Item.ESPADA_PEDRA] : [Item.BALDE_MADEIRA, Item.BALDE_MADEIRA_CHEIO]);
      for (const p of parts) for (const v of p.uv) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    }
  });

  it('na sala 102: o servidor simula e manda os quatro NPCs (o Gaspar anda e trabalha)', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), n = r.world.npcs.find((e) => e.def.id === 'gaspar')!;
    expect(r.world.npcs.map((e) => e.def.id)).toEqual(['bento', 'amelia', 'tome', 'gaspar']);
    r.world.time = 0.25;
    const id = r.join(hello('Ana')).id!;
    r.handle(id, { t: 'state', s: { x: n.body.x - 3, y: n.body.y, z: n.body.z - 6, yaw: 0, pitch: 0, sel: 0 } });
    const got: Array<{ to: number; msg: TitanServerMessage }> = [];
    for (let i = 0; i < 400; i++) got.push(...(r.tick(TITAN_NPC_EVERY + 0.01) as Array<{ to: number; msg: TitanServerMessage }>));
    const last = got.filter((o) => o.msg.t === 'npcs').map((o) => (o.msg as Extract<TitanServerMessage, { t: 'npcs' }>).list).pop()!;
    expect(last.map((w) => w.def).sort()).toEqual(['amelia', 'bento', 'gaspar', 'tome']);
    const xs = got.filter((o) => o.msg.t === 'npcs').map((o) => (o.msg as Extract<TitanServerMessage, { t: 'npcs' }>).list.find((w) => w.id === 'npc:gaspar')).filter(Boolean).map((w) => w!.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
  }, 60000);
});
