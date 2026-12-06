import { describe, expect, it } from 'vitest';
import ameliaModelos from '../../render/art/amelia-modelos.json';
import bentoModelos from '../../render/art/bento-modelos.json';
import type { GrunhoModels } from '../../render/grunhoView';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TITAN_NPC_EVERY, TitanRoom } from '../../net/titan/room';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { useDoor } from '../actions';
import { isDoor, isDoorOpen } from '../voxel';
import { npcAim, npcBox, npcLine, npcPose, NPCS, stepNpc } from '../npc';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Amélia Barrodoce (ADR 0154): NPC pomareira da Aldeia da Costa; joga ração às galinhas por cima da cerca do Cercado A; mesmo tamanho do Bento, só fala, invulnerável. */
const costa = async () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const height = (M: GrunhoModels, key: string): number => {
  const parts = M.mobs[key].parts, abs = new Map<string, number>();
  const yOf = (id: string): number => { const p = parts.find((q) => q.id === id)!; return (p.parent ? yOf(p.parent) : 0) + p.pivotPx[1]; };
  for (const p of parts) abs.set(p.id, yOf(p.id));
  const ys = parts.filter((p) => !p.sprite).flatMap((p) => p.pos.filter((_, i) => i % 3 === 1).map((y) => y + abs.get(p.id)!));
  return Math.max(...ys) - Math.min(...ys);
};

describe('Amélia Barrodoce (ADR 0154)', () => {
  it('a Costa v102 tem a Amélia ao lado do cercado das galinhas; do mesmo tamanho do Bento', async () => {
    const gen = new CostaGenerator(128064), a = gen.npcs!.find((n) => n.def === 'amelia')!;
    expect(a).toMatchObject({ id: 'npc:amelia' }); expect(a.y).toBe(gen.column(Math.floor(a.x), Math.floor(a.z)).top + 1);
    expect(NPCS.amelia).toMatchObject({ name: 'Amélia Barrodoce', role: 'Pomareira', width: NPCS.bento.width, height: NPCS.bento.height, work: 'feed' });
    expect(NPCS.bento.work).toBe('hoe');
    const A = ameliaModelos as unknown as GrunhoModels, B = bentoModelos as unknown as GrunhoModels;
    expect(Math.abs(height(A, 'amelia') - height(B, 'bento'))).toBeLessThan(0.6); // a mesma altura do modelo (~25,9 px)
    expect(height(A, 'amelia')).toBeGreaterThan(24);
  });

  it('caminha a rota: joga ração em 3 pontos (8 s cada), nunca pisa no talhão 3 nem no Cercado A e passa por todas as paradas', async () => {
    const s = await costa(), n = s.npcs.find((e) => e.def.id === 'amelia')!, seen = new Set<number>(), works = new Set<number>();
    const boxes = [[12, 18, 17, 23], [12, 25, 18, 32]] as const; // talhão 3 e Cercado A (com a cerca)
    let workTime = 0;
    for (let i = 0; i < 9000; i++) {
      stepNpc(n, s.volume, 0.05, { frac: 0.25, door: (x, y, z, open) => { const id = s.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== open) useDoor(s, x, y, z); } }); seen.add(n.stop);
      if (n.phase === 'work') { works.add(n.stop); workTime += 0.05; }
      for (const [x0, z0, x1, z1] of boxes) expect(n.body.x >= x0 && n.body.x < x1 + 1 && n.body.z >= z0 && n.body.z < z1 + 1).toBe(false);
    }
    expect(seen.size).toBe(n.route.length); expect(works.size).toBe(n.route.filter((p) => p.workS > 0).length); expect(workTime).toBeGreaterThan(60);
  });

  it('a pose de ração varre o braço à frente e olha para baixo; andando, balança as pernas (sem a enxada)', async () => {
    const s = await costa(), n = s.npcs.find((e) => e.def.id === 'amelia')!;
    n.phase = 'work'; const arms = [0.1, 0.5, 1.0, 1.6].map((t) => { n.t = t; return npcPose(n, false).armR; });
    expect(new Set(arms).size).toBe(4); expect(Math.min(...arms)).toBeLessThan(-1); expect(npcPose(n, false).headPitch).toBeGreaterThan(0.2);
    n.phase = 'walk'; n.clock = 0.2; const w = npcPose(n, true); expect(w.legs[0]).toBe(-w.legs[1]); expect(w.legs[0]).not.toBe(0);
  });

  it('mira, falas da lista e modelo com as juntas da pose e só objetos de mão marcados (ADR 0160, Fase 5)', async () => {
    const s = await costa(), n = s.npcs.find((e) => e.def.id === 'amelia')!, b = npcBox(n);
    expect(b.x1 - b.x0).toBeCloseTo(0.8); expect(b.y1 - b.y0).toBeCloseTo(1.6);
    expect(npcAim([n], n.body.x, n.body.y + 0.8, n.body.z - 4, 0, 0, 1, 6)?.index).toBe(0);
    const lines = new Set(Array.from({ length: 30 }, (_, i) => npcLine(n, s.seed, i))); expect(lines.size).toBeGreaterThan(2); for (const l of lines) expect(NPCS.amelia.lines).toContain(l);
    const A = ameliaModelos as unknown as GrunhoModels, ids = new Set(A.mobs.amelia.parts.map((p) => p.id));
    expect(A.textureSize).toEqual([512, 512]); for (const id of ['corpo', 'cabeca', 'perna_e', 'perna_d', 'braco_e', 'braco_d']) expect(ids.has(id)).toBe(true);
    expect(A.mobs.amelia.parts.filter((p) => p.sprite).every((p) => p.sprite!.hand && p.parent === 'braco_d')).toBe(true); // nada fixo na mão: os objetos aparecem pela ação do GOAP (`pose.held`)
    for (const p of A.mobs.amelia.parts) for (const v of p.uv) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });

  it('na sala 102: o servidor simula e manda os dois NPCs (a Amélia anda e trabalha)', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), n = r.world.npcs.find((e) => e.def.id === 'amelia')!;
    r.world.time = 0.25; for (const e of r.world.npcs) { e.phase = 'walk'; e.mode = 'work'; e.path = []; e.body.x = e.route[0].x; e.body.z = e.route[0].z; e.at = e.workVia ?? ''; } // meio da manhã, já na rota
    const id = r.join(hello('Ana')).id!;
    r.handle(id, { t: 'state', s: { x: n.body.x - 3, y: n.body.y, z: n.body.z - 6, yaw: 0, pitch: 0, sel: 0 } });
    const got: Array<{ to: number; msg: TitanServerMessage }> = [];
    for (let i = 0; i < 400; i++) got.push(...(r.tick(TITAN_NPC_EVERY + 0.01) as Array<{ to: number; msg: TitanServerMessage }>));
    const msgs = got.filter((o) => o.msg.t === 'npcs').map((o) => (o.msg as Extract<TitanServerMessage, { t: 'npcs' }>).list.find((w) => w.id === 'npc:amelia')).filter(Boolean);
    expect(msgs.length).toBeGreaterThan(20); expect(new Set(msgs.map((w) => `${w!.x},${w!.z}`)).size).toBeGreaterThan(2); expect(msgs.some((w) => w!.ph === 'work')).toBe(true);
  }, 30000); // a sala em memória simula centenas de passos: sob a carga da Verificação passava de 5 s
});
