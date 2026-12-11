import { describe, expect, it } from 'vitest';
import { bauOrvalisModels, bauOrvalisPivot } from '../../render/bauOrvalisModel';
import { TitanRoom } from '../../net/titan/room';
import { breakOrCollect, chestAt, chestMoveIn, chestTakeOut, placeFromSlot, torchSideSupport } from '../actions';
import { blockToolOf, hardnessOf } from '../breaking';
import { CHEST_SLOTS, chestFromData, ORVALIS_CHEST_SLOTS, chestSlotsOf } from '../chest';
import { sweep } from '../dropTestUtil';
import { HOTBAR, BAG } from '../inventory';
import { blockOfItem, isItem, Item, ITEM_NAMES, itemOfBlock } from '../items';
import { meshSection } from '../mesher';
import { modelBox } from '../models';
import { raycast } from '../physics';
import { craft, recipeById } from '../recipes';
import { flush, openSession } from '../session';
import { MemoryTitanStorage } from '../save';
import { blockSpan, blocksLight, chestTurn, isChest, isFull, isOrvalisChest, isSolid, isWallTorch, lightLevelOf, modelOf, ORVALIS_CHEST_BODY, ORVALIS_CHEST_HEIGHT, ORVALIS_CHEST_WIDTH, orvalisChestId, T, T_MAX } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';
import { COSTA_BUILDINGS, HOUSE_LIGHTS } from './casas';
import { COSTA_PLAN } from './costaData';

/** Baú de Carvalho do Orvalis (ADR 0158): 27 espaços, receita e dureza da Wiki, modelo próprio, um em cada casa; e as tochas das casas. */
const open = (st = new MemoryTitanStorage()) => ({ st, p: openSession(st, 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v)) });
type S = Awaited<ReturnType<typeof openSession>>;
const Y = 160;
const floor = (s: S) => {
  const a = s.volume.gen.arrival, x = Math.floor(a.x / 16) * 16 + 6, z = Math.floor(a.z / 16) * 16 + 6;
  for (let xx = x - 3; xx <= x + 3; xx++) for (let zz = z - 3; zz <= z + 3; zz++) { s.volume.set(xx, Y, zz, T.STONE); for (let yy = Y + 1; yy < Y + 4; yy++) s.volume.set(xx, yy, zz, T.AIR); }
  s.body.x = x + 20.5; s.body.z = z + 20.5; s.body.y = Y + 1;
  return { x, z, hit: { x, y: Y, z, nx: 0, ny: 1, nz: 0 } };
};
const hold = (s: S, item: number): void => { s.inventory.add(item, 2); s.selected = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === item)!; };

describe('Baú de Carvalho do Orvalis (ADR 0158): bloco e item', () => {
  it('blocos 442–445 com o giro no id; é baú (as perguntas do baú do Titã), sólido, não cubo, deixa a luz passar; item 181 só do Orvalis', () => {
    expect(T.OCHEST).toBe(442); expect(T_MAX).toBe(502);
    for (let t = 0; t < 4; t++) {
      const id = orvalisChestId(t);
      expect(isChest(id) && isOrvalisChest(id)).toBe(true); expect(chestTurn(id)).toBe(t); expect(isSolid(id)).toBe(true); expect(isFull(id)).toBe(false); expect(blocksLight(id)).toBe(false);
      expect(blockSpan(id)).toEqual([0, ORVALIS_CHEST_HEIGHT]); expect(modelOf(id)).toEqual({ kind: 'bauO', turn: t }); expect(itemOfBlock(id)).toBe(Item.BAU_CARVALHO); expect(chestSlotsOf(id)).toBe(27);
    }
    expect(blockOfItem(Item.BAU_CARVALHO)).toBe(T.OCHEST); expect(Item.BAU_CARVALHO).toBe(181); expect(isItem(181) && !isItem(249)).toBe(true); expect(ITEM_NAMES[181]).toBe('Baú de Carvalho');
    expect(chestSlotsOf(T.CHEST)).toBe(CHEST_SLOTS); expect(ORVALIS_CHEST_SLOTS).toBe(27); expect(isOrvalisChest(T.CHEST)).toBe(false);
    const b0 = modelBox(T.OCHEST, 10, 5, 10); expect(b0[3] - b0[0]).toBeCloseTo(ORVALIS_CHEST_WIDTH, 6); expect(b0[4] - b0[1]).toBeCloseTo(ORVALIS_CHEST_HEIGHT, 6);
  });

  it('dureza 2,5 com o machado (madeira); receita da Wiki: 8 tábuas de carvalho na Mesa de Carpintaria', async () => {
    expect(hardnessOf(T.OCHEST)).toBe(2.5); expect(blockToolOf(T.OCHEST)).toBe('axe');
    const r = recipeById('bau-carvalho')!;
    expect(r).toMatchObject({ station: 'workbench', world: 'orvalis', result: { item: Item.BAU_CARVALHO, count: 1 }, ingredients: [{ item: Item.TABUA_CARVALHO, count: 8 }] });
    const s = await open().p; s.inventory.add(Item.TABUA_CARVALHO, 8);
    expect(craft(s.inventory, r, null)).toEqual({ ok: false, reason: 'station' }); expect(craft(s.inventory, r, 'workbench').ok).toBe(true); expect(s.inventory.total(Item.BAU_CARVALHO)).toBe(1);
  });

  it('o modelo: corpo e tampa com a dobradiça atrás; posições da tampa relativas ao pivô; UVs dentro do atlas', () => {
    const { body, lid } = bauOrvalisModels();
    expect(lid.pivot).toEqual(bauOrvalisPivot); expect(lid.pivot[2]).toBeCloseTo(-ORVALIS_CHEST_WIDTH / 2, 6);
    const maxY = (m: { pos: number[] }) => Math.max(...m.pos.filter((_, i) => i % 3 === 1)), minY = (m: { pos: number[] }) => Math.min(...m.pos.filter((_, i) => i % 3 === 1));
    expect(minY(body)).toBe(0); expect(maxY(body) + (maxY(lid) - minY(lid))).toBeCloseTo(ORVALIS_CHEST_HEIGHT, 3); // corpo + tampa = altura
    expect(minY(lid)).toBeCloseTo(0, 3); // a base da tampa está no pivô
    for (const m of [body, lid]) for (const v of m.uv) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });

  it('baú aberto não fica vazado (ADR 0175): o corpo tem tampo e a tampa tem face de baixo, no tile do interior', () => {
    const { body, lid } = bauOrvalisModels();
    const ny = (m: { nrm: number[] }) => m.nrm.filter((_, i) => i % 3 === 1);
    expect(body.pos.length / 3).toBe(24); expect(lid.pos.length / 3).toBe(24); // 6 faces de 4 vértices cada
    expect(ny(body).filter((v) => v > 0.5).length).toBe(4); expect(ny(lid).filter((v) => v < -0.5).length).toBe(4); // tampo do corpo e face de baixo da tampa
    const tileOf = (m: { nrm: number[]; uv: number[] }, sign: number) => { const i = m.nrm.findIndex((_, k) => k % 3 === 1 && Math.sign(m.nrm[k]) === sign && Math.abs(m.nrm[k]) > 0.5); return Math.floor(m.uv[((i - 1) / 3) * 2] * 5); };
    expect(tileOf(body, 1)).toBe(4); expect(tileOf(lid, -1)).toBe(4); expect(tileOf(lid, 1)).toBe(2); expect(tileOf(body, -1)).toBe(3);
  });

  it('duas caixas do cubo inteiro: corpo 70 % e tampa 30 % (ADR 0173), atlas de 4 tiles de 16', () => {
    expect([ORVALIS_CHEST_WIDTH, ORVALIS_CHEST_HEIGHT, ORVALIS_CHEST_BODY]).toEqual([1, 1, 0.7]);
    const { body, lid } = bauOrvalisModels();
    const ext = (m: { pos: number[] }, k: number) => { const a = m.pos.filter((_, i) => i % 3 === k); return Math.max(...a) - Math.min(...a); };
    expect(ext(body, 1)).toBeCloseTo(0.7, 3); expect(ext(lid, 1)).toBeCloseTo(0.3, 3);
    for (const m of [body, lid]) { expect(ext(m, 0)).toBeCloseTo(1, 3); expect(ext(m, 2)).toBeCloseTo(1, 3); }
    const us = [...body.uv, ...lid.uv].filter((_, i) => i % 2 === 0), u = (m: { uv: number[] }) => m.uv.filter((_, i) => i % 2 === 0);
    expect(Math.max(...us)).toBeLessThanOrEqual(1); expect(Math.min(...us)).toBeGreaterThanOrEqual(0);
    expect(new Set(u(body).map((x) => Math.floor(x * 4))).size).toBeGreaterThan(1); // frente/lado/fundo em tiles diferentes
  });
});

describe('Baú de Carvalho do Orvalis na sessão', () => {
  it('colocar com a frente para o jogador; 27 espaços; guardar e retirar; quebrar devolve o baú e cospe o conteúdo', async () => {
    const s = await open().p, f = floor(s);
    hold(s, Item.BAU_CARVALHO); s.yaw = Math.PI / 2;
    expect(placeFromSlot(s, f.hit, s.selected).ok).toBe(true);
    const x = f.x, y = Y + 1, z = f.z;
    expect(s.volume.get(x, y, z)).toBe(T.OCHEST + 1); expect(s.volume.modelCells('bauO')).toEqual([[x, y, z, 1]]);
    expect(raycast(s.volume, x + 0.5, Y + 3, z + 0.5, 0, -1, 0, 6, s.items)).toMatchObject({ x, y, z, ny: 1 });
    const c = chestAt(s, x, y, z)!; expect(c).toHaveLength(27);
    s.inventory.add(Item.TABUA_CARVALHO, 5); const slot = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === Item.TABUA_CARVALHO)!;
    expect(chestMoveIn(s, x, y, z, slot).ok).toBe(true); expect(c[0]).toEqual({ item: Item.TABUA_CARVALHO, count: 5 });
    for (let i = 1; i < 27; i++) c[i] = { item: Item.SAND, count: 64 }; // até o 27º espaço
    expect(chestTakeOut(s, x, y, z, 26).ok).toBe(true); expect(s.inventory.total(Item.SAND)).toBe(64);
    expect(chestTakeOut(s, x, y, z, 27).ok).toBe(false); // além dos 27
    const h = raycast(s.volume, x + 0.5, Y + 3, z + 0.5, 0, -1, 0, 6, s.items)!;
    expect(breakOrCollect(s, h).ok).toBe(true); expect(s.volume.get(x, y, z)).toBe(T.AIR); expect(s.chests.size).toBe(0);
    sweep(s); expect(s.inventory.total(Item.BAU_CARVALHO)).toBe(2 - 1 + 1); expect(s.inventory.total(Item.TABUA_CARVALHO)).toBe(5);
  });

  it('persiste os 27 espaços ao reabrir; o lido é validado em 27', async () => {
    const { st, p } = open(), s = await p, f = floor(s);
    hold(s, Item.BAU_CARVALHO); s.yaw = 0; placeFromSlot(s, f.hit, s.selected);
    const x = f.x, y = Y + 1, z = f.z, c = chestAt(s, x, y, z)!;
    c[26] = { item: Item.NOZ, count: 9 }; s.metaRev++;
    await flush(st, s);
    const r = await openSession(st, null, () => 1, orvalisGeneratorFor);
    expect(chestAt(r, x, y, z)).toHaveLength(27); expect(chestAt(r, x, y, z)![26]).toEqual({ item: Item.NOZ, count: 9 });
    expect(chestFromData(new Array(40).fill([Item.SAND, 1]), 27).filter(Boolean)).toHaveLength(27);
  });
});

describe('casas da aldeia: baús e tochas (ADR 0158, Costa v105)', () => {
  const gen = new CostaGenerator(128064), v104 = new CostaGenerator(128064, 104);

  it('um baú de carvalho em cada casa (não no Celeiro); fora do vão da porta; v104 sem eles', () => {
    for (const [x, z, t] of [[-5, 29, 3], [2, 29, 2], [13, 10, 1]]) { expect(gen.blockAt(x, 71, z)).toBe(orvalisChestId(t)); expect(v104.blockAt(x, 71, z)).toBe(T.AIR); }
    for (let x = 22; x <= 26; x++) for (let z = 6; z <= 10; z++) expect(isChest(gen.blockAt(x, 71, z))).toBe(false);
  });

  it('8 tochas de parede (2 por casa e 2 no Celeiro), voltadas para dentro, presas a uma parede de tábuas; acendem o mapa; a v104 não as tem', () => {
    expect(COSTA_BUILDINGS).toHaveLength(4); expect(HOUSE_LIGHTS).toHaveLength(8); expect(gen.lights!.slice(0, 8)).toEqual(HOUSE_LIGHTS); /* depois das 8 das casas vêm as da mina (v118) e as da caverna (v119) */ expect(v104.lights).toBeUndefined();
    const dirs: Record<number, [number, number]> = { 0: [0, 1], 1: [1, 0], 2: [0, -1], 3: [-1, 0] };
    for (const l of HOUSE_LIGHTS) {
      expect(isWallTorch(l.id)).toBe(true); expect(gen.blockAt(l.x, l.y, l.z)).toBe(l.id); expect(v104.blockAt(l.x, l.y, l.z)).toBe(T.AIR);
      const turn = l.id - T.TORCH_WALL, [dx, dz] = dirs[turn]; // a chama aponta para dentro: o apoio fica atrás (no sentido contrário)
      expect(torchSideSupport(gen.blockAt(l.x - dx, l.y, l.z - dz))).toBe(true); expect(gen.blockAt(l.x - dx, l.y, l.z - dz)).toBe(T.PLANKS_OAK);
      expect(gen.blockAt(l.x + dx, l.y, l.z + dz)).toBe(T.AIR); // há espaço à frente
    }
    expect(lightLevelOf(HOUSE_LIGHTS[0].id)).toBe(14);
  });

  it('as tochas e os baús entram no mapa: a malha registra os modelos e o volume tem emissores; quebrar a tocha apaga', async () => {
    const s = await openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (sd) => new CostaGenerator(sd));
    expect(s.volume.hasLanterns).toBe(true);
    for (let cx = -1; cx <= 2; cx++) for (let cz = 0; cz <= 2; cz++) meshSection(s.volume, cx, 8, cz); // Y 64–79: a casa 1 e a 2
    expect(s.volume.modelCells('bauO').length).toBeGreaterThanOrEqual(2);
    expect(s.volume.modelCells('tochaParede').length).toBeGreaterThanOrEqual(4);
    const t = HOUSE_LIGHTS[0]; expect(s.volume.light(t.x, t.y, t.z + 1)).toBeGreaterThan(0);
  });

  it('a sala 102 abre o arquivo da v104 (e v103, v102) e recusa a v101', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), snap = r.snapshot();
    for (const v of [104, 103, 102]) { const r2 = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'); expect(r2.restore({ ...snap, header: { ...snap.header, generatorVersion: v } })).toBe(true); expect(r2.world.volume.gen.version).toBe(COSTA_GENERATOR_VERSION); }
    expect(new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa').restore({ ...snap, header: { ...snap.header, generatorVersion: 101 } })).toBe(false);
    expect(COSTA_PLAN.bases).toHaveLength(4);
  }, 30000);
});
