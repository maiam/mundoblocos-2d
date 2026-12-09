import { describe, expect, it } from 'vitest';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TITAN_NPC_EVERY, TitanRoom } from '../../net/titan/room';
import { useDoor } from '../actions';
import { graphPath, meetChatter, newNpc, npcBlock, npcGreeting, npcPose, stepNpc, TALK_FAR, TALK_NEAR } from '../npc';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { bedFootId, bedHeadId, isDoor, isDoorOpen, T } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Roteiro do dia dos NPCs (ADR 0155): trabalho, encontro no cruzamento, casa com porta e cama, e quem chega perto. */
const costa = async () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
type S = Awaited<ReturnType<typeof costa>>;
const door = (s: S) => (x: number, y: number, z: number, open: boolean): void => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== open) useDoor(s, x, y, z); };

describe('roteiro do dia dos NPCs (ADR 0155)', () => {
  it('as horas: dorme até 500, trabalha até 8000, encontra o outro até 10000, trabalha até 12000 e dorme; cumprimenta pela hora', () => {
    const at = (t: number) => npcBlock((t + 0.01) / 24000);
    expect([0, 499, 500, 7999, 8000, 9999, 10000, 11999, 12000, 23999].map(at)).toEqual(['sleep', 'sleep', 'work', 'work', 'meet', 'meet', 'work', 'work', 'sleep', 'sleep']);
    expect(npcGreeting(0.1)).toBe('Bom dia!'); expect(npcGreeting(0.4)).toBe('Boa tarde!'); expect(npcGreeting(0.7)).toBe('Boa noite!');
  });

  it('a Costa v103 tem as trilhas, o encontro, a casa e as duas camas da Casa 2; a v102 só tem a rota de trabalho', async () => {
    const gen = new CostaGenerator(128064), old = new CostaGenerator(128064, 102);
    for (const sp of gen.npcs!.filter((e) => e.def === 'bento' || e.def === 'amelia')) { expect(sp.graph && sp.meet && sp.home && sp.workVia).toBeTruthy(); expect(sp.home!.via).toBe('Din'); }
    for (const sp of old.npcs!) { expect(sp.graph ?? sp.meet ?? sp.home ?? sp.workVia).toBeUndefined(); }
    expect(gen.blockAt(0, 71, 29)).toBe(bedFootId(2, 0)); expect(gen.blockAt(0, 71, 28)).toBe(bedHeadId(2, 0)); // Bento: palha
    expect(gen.blockAt(0, 71, 23)).toBe(bedFootId(0, 1)); expect(gen.blockAt(0, 71, 24)).toBe(bedHeadId(0, 1)); // Amélia: branca
    expect(old.blockAt(0, 71, 29)).toBe(T.AIR);
    expect(graphPath(gen.npcs![0].graph!, 'C', 'Din')).toEqual(['C', 'H', 'R', 'S', 'Dout', 'Din']);
    expect(graphPath(gen.npcs![0].graph!, 'P2', 'R')).toEqual(['P2', 'E', 'R']); expect(graphPath(gen.npcs![0].graph!, 'R', 'zz')).toEqual([]);
  });

  it('um dia inteiro: dorme na cama, sai pela porta, trabalha, encontra o outro no cruzamento, trabalha de novo e volta para a cama, com a porta fechada atrás', async () => {
    const s = await costa(), [bento, amelia] = s.npcs, doorKey = [3, 71, 26] as const;
    expect(bento.phase).toBe('sleep'); expect(amelia.phase).toBe('sleep'); // a partida abre de madrugada: já deitados
    const seen = { work: new Set<string>(), meet: false, openSeen: false, meetDist: 99 };
    let asleepAtNight = false, doorClosedAtNight = false;
    const dt = 0.1, total = 1200; // um dia = 24000 ticks = 1200 s
    for (let i = 0; i < total / dt; i++) {
      const frac = (i * dt) / total;
      for (const n of s.npcs) stepNpc(n, s.volume, dt, { frac, players: [], npcs: s.npcs, door: door(s) });
      const t = frac * 24000;
      for (const n of s.npcs) if (n.phase === 'work') seen.work.add(n.id);
      if (isDoorOpen(s.volume.get(...doorKey))) seen.openSeen = true;
      if (t > 8400 && t < 9800 && bento.phase === 'meet' && amelia.phase === 'meet') { seen.meet = true; seen.meetDist = Math.hypot(bento.body.x - amelia.body.x, bento.body.z - amelia.body.z); }
      if (t > 13500 && t < 13600 && bento.phase === 'sleep' && amelia.phase === 'sleep') { asleepAtNight = true; doorClosedAtNight = !isDoorOpen(s.volume.get(...doorKey)); }
    }
    expect([...seen.work].filter((id) => id === 'npc:amelia' || id === 'npc:bento').sort()).toEqual(['npc:amelia', 'npc:bento']); // o Tomé e o Gaspar (ADR 0203) só têm rota e não dormem
    expect(seen.meet).toBe(true); expect(seen.meetDist).toBeLessThan(2.5); expect(seen.meetDist).toBeGreaterThan(1.2); // frente a frente no cruzamento
    expect(seen.openSeen).toBe(true); expect(asleepAtNight).toBe(true); expect(doorClosedAtNight).toBe(true);
    // deitados: nas camas, de costas
    expect(bento.body.z).toBeGreaterThan(29); expect(bento.body.z).toBeLessThan(30); expect(amelia.body.z).toBeGreaterThan(23); expect(amelia.body.z).toBeLessThan(24);
    expect(npcPose(bento, false).lie).toBe(true);
  }, 30000); // a sala em memória simula centenas de passos: sob a carga da Verificação passava de 5 s

  it('quem chega a até 3,5 m para o trabalho, vira para a pessoa e espera; passando de 5 m, retoma', async () => {
    const s = await costa(), n = s.npcs[0];
    for (let i = 0; i < 4000 && n.phase !== 'work'; i++) stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [], door: door(s) });
    expect(n.phase).toBe('work'); const px = n.body.x + 2, pz = n.body.z; // a pessoa a leste, a 2 m
    stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [{ x: px, y: n.body.y, z: pz }] });
    const t0 = n.t, stop = n.stop;
    for (let i = 0; i < 30; i++) stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [{ x: px, y: n.body.y, z: pz }] });
    expect(n.phase).toBe('talk'); expect(n.t).toBeCloseTo(t0, 1); expect(n.stop).toBe(stop); // não avança o trabalho
    expect(Math.sin(n.yaw)).toBeLessThan(-0.9); // faunaYaw: o modelo olha para +X com yaw = −π/2
    expect(npcPose(n, false).armR).not.toBeLessThan(-1); // parado, não capina
    for (let i = 0; i < 5; i++) stepNpc(n, s.volume, 0.1, { frac: 0.25, players: [{ x: n.body.x + TALK_FAR + 1, y: n.body.y, z: n.body.z }] });
    expect(n.phase).toBe('work'); expect(TALK_NEAR).toBe(3.5);
  });

  it('a conversa do meio-dia: dois NPCs no encontro falam um de cada vez a cada 7 s', async () => {
    const s = await costa(); expect(meetChatter(s.npcs)).toBeNull();
    for (const n of s.npcs) { n.phase = 'meet'; n.clock = 0; }
    const a = meetChatter(s.npcs)!, b = (() => { for (const n of s.npcs) n.clock = 7.1; return meetChatter(s.npcs)!; })();
    expect(a.slot).toBe(0); expect(b.slot).toBe(1); expect(a.speaker.id).not.toBe(b.speaker.id);
    for (const c of [a, b]) expect(c.speaker.def.chatter).toContain(c.line);
  });

  it('na sala 102: a madrugada manda `sleep`; o arquivo salvo da v102 ainda abre (sem camas, só trabalham) e o da v101 é recusado', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), id = r.join(hello('Ana')).id!;
    const bento = r.world.npcs[0];
    r.handle(id, { t: 'state', s: { x: bento.body.x + 6, y: bento.body.y, z: bento.body.z + 6, yaw: 0, pitch: 0, sel: 0 } });
    const got: Array<{ to: number; msg: TitanServerMessage }> = [];
    for (let i = 0; i < 12; i++) got.push(...(r.tick(TITAN_NPC_EVERY + 0.01) as Array<{ to: number; msg: TitanServerMessage }>));
    const first = (got.find((o) => o.msg.t === 'npcs')!.msg as Extract<TitanServerMessage, { t: 'npcs' }>).list;
    expect(first.filter((w) => w.def === 'bento' || w.def === 'amelia').every((w) => w.ph === 'sleep')).toBe(true); // só os NPCs com casa dormem (ADR 0203: o Tomé e o Gaspar ficam na rua)
    const snap = r.snapshot(), r2 = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
    expect(r2.restore({ ...snap, header: { ...snap.header, generatorVersion: 102 } })).toBe(true);
    expect(r2.world.volume.gen.version).toBe(COSTA_GENERATOR_VERSION); expect(r2.world.npcs.filter((n) => n.def.id === 'bento' || n.def.id === 'amelia').every((n) => n.home && n.graph)).toBe(true); expect(r2.world.npcs).toHaveLength(4); // a sala sobe o arquivo antigo para a versão atual (ADR 0160)
    const r3 = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
    expect(r3.restore({ ...snap, header: { ...snap.header, generatorVersion: 101 } })).toBe(false);
    expect(newNpc(new CostaGenerator(128064, 102).npcs![0], 1, 0.1).phase).toBe('walk'); // sem casa, não dorme de madrugada
  }, 30000); // a sala em memória simula centenas de passos: sob a carga da Verificação passava de 5 s
});
