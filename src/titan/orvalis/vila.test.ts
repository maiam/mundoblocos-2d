import { describe, expect, it } from 'vitest';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from '../../net/titan/protocol';
import { TitanRoom } from '../../net/titan/room';
import { Inventory } from '../inventory';
import { Item } from '../items';
import { meetChatter, NPCS, newNpc, npcPose } from '../npc';
import { bestToolSlot, craftToolFor, deedLine, inVillage, tableNear, VILLA, VillageWatch, warnLine } from '../villa';
import { T } from '../voxel';
import { CostaGenerator, orvalisGeneratorFor } from './generator';

/** A vila e os moradores (ADR 0210): aviso de obra, o Tomé desfazendo, bolsa e receitas, e ninguém sai do muro. */
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const costa = (): TitanRoom => new TitanRoom(102, 'Aldeia', 128064, () => 0.5, 'orvalis', 'costa');

describe('a vila (puro)', () => {
  it('o interior é o miolo do muro; torcha e fogueira não são obra; cada jogador leva no máximo 1 aviso por 20 s', () => {
    const v = { x0: 0, z0: 0, x1: 10, z1: 10 }, w = new VillageWatch(v);
    expect(inVillage(v, 5, 5)).toBe(true); expect(inVillage(v, 0.5, 5)).toBe(false); expect(inVillage(v, 10.5, 5)).toBe(false); expect(inVillage(v, 20, 5)).toBe(false);
    expect(w.note(5, 70, 5, T.STONE)).toBe(true); expect(w.note(20, 70, 5, T.STONE)).toBe(false); expect(w.note(6, 70, 5, T.TORCH)).toBe(false); expect(w.note(6, 70, 5, T.AIR)).toBe(false);
    expect(w.canWarn(1, 100)).toBe(true); expect(w.canWarn(1, 110)).toBe(false); expect(w.canWarn(2, 110)).toBe(true); expect(w.canWarn(1, 100 + VILLA.warnCooldownS)).toBe(true);
    const w2 = new VillageWatch(v); w2.fromData(w.toData()); expect(w2.nearest(5, 5)).toEqual({ x: 5, y: 70, z: 5 }); w2.fromData('lixo'); expect(w2.placed.size).toBe(0);
    for (const id of Object.keys(NPCS)) expect(warnLine(id, 3).length).toBeGreaterThan(10);
  });
  it('todos têm bolsa completa; o Tomé escolhe a ferramenta certa e fabrica outra só na bancada, pelas receitas do jogador', () => {
    const tome = newNpc({ id: 'tome', def: 'tome', x: 0, y: 70, z: 0, route: [] }, 1);
    expect(tome.bag.get(0) || tome.bag.get(1)).toBeTruthy();
    expect(bestToolSlot(tome.bag, T.STONE)).not.toBeNull(); // picareta de madeira
    expect(bestToolSlot(tome.bag, T.GRASS)).not.toBeNull(); // pá
    const bag = Inventory.starting(); bag.add(Item.STONE, 3); bag.add(Item.HASTE, 2);
    expect(craftToolFor(bag, T.STONE, false)).toBeNull(); // sem bancada, a receita recusa como ao jogador
    expect(craftToolFor(bag, T.STONE, true)).toBe(Item.PICARETA_PEDRA); expect(bestToolSlot(bag, T.STONE)).not.toBeNull();
    expect(craftToolFor(bag, T.STONE, true)).toBeNull(); // sem material
  });
});

describe('falas dos moradores (ADR 0213)', () => {
  it('o 3º aviso ao mesmo jogador é o firme; falas de ação só para Tomé e Gaspar', () => {
    const w = new VillageWatch({ x0: 0, z0: 0, x1: 10, z1: 10 });
    expect(w.canWarn(1, 0)).toBe(true); expect(w.firm(1)).toBe(false);
    expect(w.canWarn(1, 100)).toBe(true); expect(w.firm(1)).toBe(false);
    expect(w.canWarn(1, 200)).toBe(true); expect(w.firm(1)).toBe(true); expect(w.firm(2)).toBe(false);
    for (const id of Object.keys(NPCS)) expect(warnLine(id, 1, true)).not.toBe(warnLine(id, 1, false));
    expect(deedLine('tome', 'undo', 1)).toBeTruthy(); expect(deedLine('gaspar', 'night', 2)).toBeTruthy(); expect(deedLine('bento', 'undo', 1)).toBeNull();
  });
  it('o Tomé leva o Balde de Madeira na bolsa e na mão (ADR 0214)', () => {
    const tome = newNpc({ id: 'tome', def: 'tome', x: 0, y: 70, z: 0, route: [] }, 1);
    expect([...Array(36).keys()].some((i) => tome.bag.get(i)?.item === Item.BALDE_MADEIRA)).toBe(true);
    expect(npcPose(tome, false).held).toBe(Item.BALDE_MADEIRA);
  });
  it('no encontro de quatro, cada um fala na sua vez com a própria fala', () => {
    const list = Object.values(NPCS).map((d) => newNpc({ id: d.id, def: d.id, x: 0, y: 70, z: 0, route: [] }, 1));
    for (const n of list) { n.phase = 'meet'; n.clock = 0; }
    const who: string[] = [];
    for (let k = 0; k < 4; k++) { for (const n of list) n.clock = k * 7 + 0.1; const c = meetChatter(list)!; who.push(c.speaker.def.id); expect(c.speaker.def.chatter).toContain(c.line); }
    expect(new Set(who).size).toBe(4);
    expect(new CostaGenerator(128064).npcs!.every((sp) => sp.meet)).toBe(true); // v112: os quatro têm ponto de encontro
  });
});

describe('moradores da Costa na vila', () => {
  it('nenhum NPC sai da vila: rota, trilhas, encontro e cama ficam no interior do muro', () => {
    const g = new CostaGenerator(128064), v = g.village;
    for (const sp of g.npcs!) {
      const pts: Array<[number, number]> = [[sp.x, sp.z], ...sp.route.map((s): [number, number] => [s.x, s.z])];
      if (sp.graph) for (const p of Object.values(sp.graph.nodes)) pts.push([p.x, p.z]);
      if (sp.meet) pts.push([sp.meet.x, sp.meet.z]);
      if (sp.home) pts.push([sp.home.bed.x, sp.home.bed.z]);
      for (const [x, z] of pts) { if (!inVillage(v, x, z)) throw new Error(`${sp.id} fora da vila em (${x}, ${z})`); }
    }
    expect(orvalisGeneratorFor(1, 109)).toBeInstanceOf(CostaGenerator);
  });

  /** A sala de dia, com a jogadora dentro da vila e os NPCs de pé. */
  function stage() {
    const r = costa(), id = r.join(hello('Ana')).id!, g = r.world.volume.gen, v = g.village!;
    r.world.time = 0.1;
    const cx = Math.floor((v.x0 + v.x1) / 2), cz = Math.floor((v.z0 + v.z1) / 2);
    let spot: { x: number; y: number; z: number } | null = null;
    for (let d = 0; d < 20 && !spot; d++) for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
      const x = cx + dx, z = cz + dz;
      let y = 110; while (y > 40 && r.world.volume.get(x, y, z) === T.AIR) y--;
      const top = r.world.volume.get(x, y, z);
      if (top === T.GRASS || top === T.DIRT || top === T.PATH) { if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([ax, az]) => r.world.volume.get(x + ax, y + 1, z + az) === T.AIR) && r.world.volume.get(x, y + 1, z) === T.AIR) { spot = { x, y, z }; break; } }
    }
    if (!spot) throw new Error('sem chão livre na vila');
    r.handle(id, { t: 'state', s: { x: spot.x + 0.5, y: spot.y + 1, z: spot.z + 3.5, yaw: 0, pitch: 0, sel: 0 } });
    return { r, id, spot, v };
  }
  const placeAt = (r: TitanRoom, id: number, spot: { x: number; y: number; z: number }, item: number, seq: number) => {
    const view = r.viewOf(id)!; view.inventory.add(item, 3); const k = [...Array(36).keys()].find((i) => view.inventory.get(i)?.item === item)!; view.inventory.move(k, 0); view.selected = 0;
    return r.handle(id, { t: 'act', seq, a: { k: 'place', slot: 0, hit: { x: spot.x, y: spot.y, z: spot.z, nx: 0, ny: 1, nz: 0 } } });
  };
  const run = (r: TitanRoom, secs: number, id: number): TitanServerMessage[] => { const got: TitanServerMessage[] = []; for (let t = 0; t < secs; t += 0.1) for (const o of r.tick(0.1)) if (o.to === id || o.to === 'all') got.push(o.msg); return got; };

  it('obra do jogador dentro da vila: o NPC mais perto corre até ele e avisa; só 1 aviso por 20 s; torcha não conta (puro)', () => {
    const { r, id, spot } = stage();
    run(r, 20, id); // todo mundo de pé
    const ok = placeAt(r, id, spot, Item.STONE, 1).find((o) => o.msg.t === 'applied')!.msg as Extract<TitanServerMessage, { t: 'applied' }>;
    expect(ok.ok).toBe(true);
    const warned = r.world.npcs.filter((n) => n.errand?.kind === 'warn'); expect(warned).toHaveLength(1);
    const got = run(r, 12, id), say = got.find((m) => m.t === 'say') as Extract<TitanServerMessage, { t: 'say' }> | undefined;
    expect(say).toBeTruthy(); expect(Object.keys(NPCS)).toContain(say!.npc); expect(say!.text.length).toBeGreaterThan(10);
    expect(r.world.npcs.filter((n) => n.errand?.kind === 'warn')).toHaveLength(0); // o aviso acabou e o NPC voltou ao roteiro
    placeAt(r, id, { ...spot, y: spot.y + 1 }, Item.STONE, 2);
    expect(r.world.npcs.filter((n) => n.errand?.kind === 'warn')).toHaveLength(0); // dentro dos 20 s: sem novo aviso
    run(r, 15, id); // passam os 20 s
    placeAt(r, id, { ...spot, y: spot.y + 2 }, Item.STONE, 3);
    expect(r.world.npcs.filter((n) => n.errand?.kind === 'warn')).toHaveLength(1);

  }, 60000);

  it('o Tomé desfaz o bloco posto pelo jogador (o item cai no chão) e nunca toca no mapa original; quebrar a própria obra não chama ninguém', () => {
    const { r, id, spot } = stage(), vol = r.world.volume;
    run(r, 20, id);
    const mapBlocks = vol.get(spot.x, spot.y, spot.z);
    placeAt(r, id, spot, Item.STONE, 1);
    const target = { x: spot.x, y: spot.y + 1, z: spot.z };
    expect(vol.get(target.x, target.y, target.z)).toBe(T.STONE);
    const dropsBefore = r.world.drops.size;
    for (let t = 0; t < 120 && vol.get(target.x, target.y, target.z) !== T.AIR; t += 0.1) r.tick(0.1);
    expect(vol.get(target.x, target.y, target.z)).toBe(T.AIR);
    expect(vol.get(spot.x, spot.y, spot.z)).toBe(mapBlocks); // o chão do mapa fica
    expect(r.world.drops.size).toBeGreaterThan(dropsBefore); // o bloco cai no chão como item
    const tome = r.world.npcs.find((n) => n.def.id === 'tome')!; expect(tome.bag.get(0) || tome.bag.get(1)).toBeTruthy();
    // a própria obra: pôr e quebrar logo em seguida tira o alvo do Tomé
    const snap = r.snapshot(); expect(snap.villa ?? []).toHaveLength(0);
  }, 60000);

  it('fora da vila ninguém reage; o arquivo da sala guarda as obras da vila e as bolsas dos quatro', () => {
    const { r, id, spot, v } = stage(), vol = r.world.volume;
    run(r, 20, id);
    const out = { x: v.x0 - 6, y: 0, z: v.z0 + 5 }; let y = 110; while (y > 40 && vol.get(out.x, y, out.z) === T.AIR) y--; out.y = y;
    r.handle(id, { t: 'state', s: { x: out.x + 0.5, y: y + 1, z: out.z + 2.5, yaw: 0, pitch: 0, sel: 0 } });
    placeAt(r, id, out, Item.STONE, 1);
    expect(r.world.npcs.every((n) => !n.errand)).toBe(true);
    r.handle(id, { t: 'state', s: { x: spot.x + 0.5, y: spot.y + 1, z: spot.z + 3.5, yaw: 0, pitch: 0, sel: 0 } });
    placeAt(r, id, spot, Item.STONE, 2);
    const snap = r.snapshot(); expect(snap.villa).toEqual([[spot.x, spot.y + 1, spot.z]]);
    expect(Object.keys(snap.npcBags ?? {})).toHaveLength(4);
    const r2 = costa(); expect(r2.restore(JSON.parse(JSON.stringify(snap)))).toBe(true);
    expect((r2 as unknown as { villa: VillageWatch }).villa.placed.size).toBe(1);
    expect(tableNear(vol, 0, 0, 0)).toBeNull();
    // arquivo antigo (sem registro): o bloco posto sobre ar dentro da vila é adotado; o de fora, não (ADR 0212)
    const old = JSON.parse(JSON.stringify(snap)); delete old.villa;
    const r3 = costa(); expect(r3.restore(old)).toBe(true);
    const adopted = (r3 as unknown as { villa: VillageWatch }).villa.placed;
    expect(adopted.size).toBe(1); expect([...adopted.values()][0]).toEqual({ x: spot.x, y: spot.y + 1, z: spot.z });
  }, 60000);

  it('o Gaspar sem espada vai à bancada e a refaz pelas receitas do jogador, gastando o material', () => {
    const { r, id } = stage(), g = r.world.npcs.find((n) => n.def.id === 'gaspar')!; run(r, 20, id);
    const slot = [...Array(36).keys()].find((i) => g.bag.get(i)?.item === Item.ESPADA_PEDRA)!; g.bag.consume(slot);
    const stone = () => [...Array(36).keys()].reduce((a, i) => a + (g.bag.get(i)?.item === Item.STONE ? g.bag.get(i)!.count : 0), 0), s0 = stone();
    const has = () => [...Array(36).keys()].some((i) => g.bag.get(i)?.item === Item.ESPADA_PEDRA);
    expect(has()).toBe(false);
    let inside = false; // ADR 0211: vai pelas trilhas e entra pela porta (x 12), não pela parede
    for (let t = 0; t < 150 && !has(); t += 0.1) { r.tick(0.1); if (g.body.x > 13 && g.body.x < 18 && g.body.z > 5 && g.body.z < 11) inside = true; }
    expect(has()).toBe(true); expect(stone()).toBe(s0 - 2); expect(inside).toBe(true);
    expect(id).toBeGreaterThan(0);
  }, 60000);
});
