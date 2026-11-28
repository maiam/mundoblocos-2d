import { describe, expect, it } from 'vitest';
import bentoModelos from '../../render/art/bento-modelos.json';
import { spriteMesh, type GrunhoModels } from '../../render/grunhoView';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TITAN_NPC_EVERY, TitanRoom } from '../../net/titan/room';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { useDoor } from '../actions';
import { isDoor, isDoorOpen } from '../voxel';
import { npcAim, npcBox, npcLine, npcPose, NPCS, stepNpc } from '../npc';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Bento Barrodoce (ADR 0152): NPC fazendeiro da Aldeia da Costa; rota na horta, só fala, invulnerável. */
const costa = async () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });

describe('Bento Barrodoce (ADR 0152)', () => {
  it('a Costa v102 tem o Bento na horta; a v101 e a partida individual, nenhum NPC', async () => {
    const gen = new CostaGenerator(128064), specs = gen.npcs!;
    expect(specs).toHaveLength(2); expect(specs[0]).toMatchObject({ id: 'npc:bento', def: 'bento' }); expect(specs[1].def).toBe('amelia'); expect(specs[0].route.length).toBeGreaterThan(3);
    expect(specs[0].y).toBe(gen.column(Math.floor(specs[0].x), Math.floor(specs[0].z)).top + 1);
    expect(new CostaGenerator(128064, 101).npcs).toBeUndefined();
    expect((await costa()).npcs).toHaveLength(2);
    const solo = await openSession(new MemoryTitanStorage(), 7, () => 1, orvalisGeneratorFor, 6); expect(solo.npcs).toHaveLength(0);
  });

  it('caminha a rota: trabalha 8 s em cada canteiro, nunca pisa na terra arada dos talhões e volta ao começo', async () => {
    const s = await costa(), n = s.npcs[0], seen = new Set<number>(), works = new Set<number>();
    const plots = [[-12, 3, -7, 12], [-5, 3, 0, 12]] as const;
    let workTime = 0;
    for (let i = 0; i < 9000; i++) { // 450 s a 20 passos por segundo; acorda e vai à rota pelas trilhas (6000 = manhã)
      stepNpc(n, s.volume, 0.05, { frac: 0.25, door: (x, y, z, open) => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== open) useDoor(s, x, y, z); } }); seen.add(n.stop);
      if (n.phase === 'work') { works.add(n.stop); workTime += 0.05; }
      for (const [x0, z0, x1, z1] of plots) expect(n.body.x >= x0 && n.body.x < x1 + 1 && n.body.z >= z0 && n.body.z < z1 + 1).toBe(false);
    }
    expect(seen.size).toBe(n.route.length); // passou por todas as paradas
    expect(works.size).toBe(n.route.filter((p) => p.workS > 0).length);
    expect(workTime).toBeGreaterThan(60);
  });

  it('a pose muda: trabalhando, o braço da enxada sobe e desce; andando, as pernas balançam', async () => {
    const s = await costa(), n = s.npcs[0];
    n.phase = 'work'; n.t = 0.1; const a = npcPose(n, false).armR; n.t = 0.5; const b = npcPose(n, false).armR; n.t = 0.9; const c = npcPose(n, false).armR;
    expect(new Set([a, b, c]).size).toBe(3); expect(Math.min(a, b, c)).toBeLessThan(-1);
    n.phase = 'walk'; n.clock = 0.2; const w = npcPose(n, true); expect(w.legs[0]).toBe(-w.legs[1]); expect(w.legs[0]).not.toBe(0);
  });

  it('mira: o raio acerta a caixa de 0,8 × 1,6 m; bloco mais perto esconde; as falas são da lista e repetem para a mesma contagem', async () => {
    const s = await costa(), n = s.npcs[0], b = npcBox(n);
    expect(b.x1 - b.x0).toBeCloseTo(0.8); expect(b.y1 - b.y0).toBeCloseTo(1.6);
    expect(NPCS.bento.height).toBe(1.6);
    const hit = npcAim([n], n.body.x, n.body.y + 0.6, n.body.z - 4, 0, 0, 1, 6);
    expect(hit?.index).toBe(0); expect(hit?.dist).toBeCloseTo(4 - 0.4, 1);
    expect(npcAim([n], n.body.x, n.body.y + 0.6, n.body.z - 4, 0, 0, 1, 6, 2)).toBeNull(); expect(npcAim([n], n.body.x, n.body.y + 0.6, n.body.z - 4, 0, 0, 1, 3)).toBeNull();
    const lines = new Set(Array.from({ length: 30 }, (_, i) => npcLine(n, s.seed, i)));
    expect(lines.size).toBeGreaterThan(2); for (const l of lines) expect(NPCS.bento.lines).toContain(l);
    expect(npcLine(n, s.seed, 3)).toBe(npcLine(n, s.seed, 3));
  });

  it('o modelo: as juntas que a pose move, a enxada em sprite no braço direito e UVs dentro do atlas de 512', () => {
    const M = bentoModelos as unknown as GrunhoModels, parts = M.mobs.bento.parts, ids = new Set(parts.map((p) => p.id));
    expect(M.textureSize).toEqual([512, 512]);
    for (const id of ['corpo', 'cabeca', 'perna_e', 'perna_d', 'braco_e', 'braco_d', 'enxada']) expect(ids.has(id)).toBe(true);
    expect(parts.find((p) => p.id === 'enxada')).toMatchObject({ parent: 'braco_d', sprite: { item: 77 } });
    for (const p of parts) { expect(p.parent === null || ids.has(p.parent)).toBe(true); for (const v of p.uv) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } }
    const hoe = spriteMesh(parts.find((p) => p.id === 'enxada')!.sprite!, M.textureSize); expect(hoe.pos.length).toBeGreaterThan(30);
    const ys = parts.filter((p) => !p.sprite).flatMap((p) => p.pos.filter((_, i) => i % 3 === 1).map((y) => y + (p.parent ? 0 : p.pivotPx[1])));
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(24); // a altura do Grunho: 25,9 px a 16 px por bloco (1,62 m)
  });

  it('na sala 102: o servidor simula o Bento perto de um jogador e manda `npcs`; sem jogador, parado', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), n = r.world.npcs[0], p0 = `${n.body.x.toFixed(3)},${n.body.z.toFixed(3)}`;
    expect(r.world.npcs).toHaveLength(2); r.tick(5); expect(`${n.body.x.toFixed(3)},${n.body.z.toFixed(3)}`).toBe(p0);
    r.world.time = 0.25; for (const e of r.world.npcs) { e.phase = 'walk'; e.mode = 'work'; e.path = []; e.body.x = e.route[0].x; e.body.z = e.route[0].z; e.body.y = e.route[0].x ? e.body.y : e.body.y; e.at = e.workVia ?? ''; } // meio da manhã, já na rota
    const id = r.join(hello('Ana')).id!;
    r.handle(id, { t: 'state', s: { x: n.body.x + 6, y: n.body.y, z: n.body.z + 6, yaw: 0, pitch: 0, sel: 0 } });
    const got: Array<{ to: number; msg: TitanServerMessage }> = [];
    for (let i = 0; i < 80; i++) got.push(...(r.tick(TITAN_NPC_EVERY + 0.01) as Array<{ to: number; msg: TitanServerMessage }>));
    const msgs = got.filter((o) => o.msg.t === 'npcs').map((o) => o.msg as Extract<TitanServerMessage, { t: 'npcs' }>);
    expect(msgs.length).toBeGreaterThan(5); expect(msgs[0].list[0]).toMatchObject({ id: 'npc:bento', def: 'bento' });
    expect(new Set(msgs.map((m) => { const b = m.list.find((w) => w.id === 'npc:bento')!; return `${b.x},${b.z}`; })).size).toBeGreaterThan(2); // andou
    expect(msgs.some((m) => m.list.find((w) => w.id === 'npc:bento')!.ph === 'work')).toBe(true);
  }, 30000); // a sala em memória simula centenas de passos: sob a carga da Verificação passava de 5 s
});
