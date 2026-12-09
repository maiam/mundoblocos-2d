import { describe, expect, it } from 'vitest';
import { bauOrvalisModels } from '../../render/bauOrvalisModel';
import { camaOrvalisModel } from '../../render/camaOrvalisModel';
import { breakOrCollect, chestAt, placeFromSlot } from '../actions';
import { hardnessOf } from '../breaking';
import { chestSlotsOf } from '../chest';
import { sweep } from '../dropTestUtil';
import { HOTBAR, BAG } from '../inventory';
import { blockOfItem, isItem, Item, ITEM_NAMES, itemOfBlock } from '../items';
import { meshSection } from '../mesher';
import { craft, recipeById } from '../recipes';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { bedColor, bedFootId, bedHeadId, bedTurn, bedWood, chestTurn, chestWood, isBed, isChest, isOrvalisChest, modelOf, ORVALIS_BED_KINDS, orvalisChestId, T, T_MAX } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Camas e baús de cerejeira e bétula do Orvalis (ADR 0187): a madeira vai no id, o resto é o sistema do carvalho. */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
type S = Awaited<ReturnType<typeof open>>;
const Y = 160;
const floor = (s: S) => {
  const a = s.volume.gen.arrival, x = Math.floor(a.x / 16) * 16 + 6, z = Math.floor(a.z / 16) * 16 + 6;
  for (let xx = x - 3; xx <= x + 3; xx++) for (let zz = z - 3; zz <= z + 3; zz++) { s.volume.set(xx, Y, zz, T.STONE); for (let yy = Y + 1; yy < Y + 4; yy++) s.volume.set(xx, yy, zz, T.AIR); }
  s.body.x = x + 20.5; s.body.z = z + 20.5; s.body.y = Y + 1;
  return { x, z, hit: { x, y: Y, z, nx: 0, ny: 1, nz: 0 } };
};
const hold = (s: S, item: number): void => { s.inventory.add(item, 2); s.selected = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === item)!; };

describe('madeiras das camas e dos baús do Orvalis (ADR 0187)', () => {
  it('ids: camas 446–477 e baús 478–485 com a madeira, a cor e o giro no id; carvalho intacto', () => {
    expect(T_MAX).toBe(485); expect(T.OBED_CHERRY).toBe(446); expect(T.OBED_BIRCH).toBe(462); expect(T.OCHEST_CHERRY).toBe(478); expect(T.OCHEST_BIRCH).toBe(482);
    for (let wood = 0; wood < 3; wood++) {
      for (let color = 0; color < 2; color++) for (let t = 0; t < 4; t++) {
        const foot = bedFootId(t, color, wood), head = bedHeadId(t, color, wood);
        expect(isBed(foot) && isBed(head)).toBe(true); expect([bedWood(foot), bedWood(head)]).toEqual([wood, wood]); expect([bedColor(foot), bedColor(head)]).toEqual([color, color]); expect(bedTurn(foot)).toBe(t); expect(bedTurn(head)).toBe(t);
        expect(modelOf(foot)).toEqual({ kind: ORVALIS_BED_KINDS[wood * 2 + color], turn: t }); expect(modelOf(head)).toBeNull(); expect(hardnessOf(foot)).toBe(0.2);
      }
      for (let t = 0; t < 4; t++) {
        const id = orvalisChestId(t, wood);
        expect(isChest(id) && isOrvalisChest(id)).toBe(true); expect(chestWood(id)).toBe(wood); expect(chestTurn(id)).toBe(t); expect(chestSlotsOf(id)).toBe(27); expect(hardnessOf(id)).toBe(2.5);
        expect(modelOf(id)).toEqual({ kind: (['bauO', 'bauC', 'bauB'] as const)[wood], turn: t });
      }
    }
    expect(bedFootId(0, 0)).toBe(T.OBED); expect(orvalisChestId(1)).toBe(T.OCHEST + 1); expect(chestWood(T.CHEST)).toBe(-1); expect(bedWood(T.BED)).toBe(-1);
  });

  it('itens 182–187: nomes, ida e volta com o bloco e só do Orvalis; receitas com a tábua da madeira', () => {
    expect(isItem(187) && !isItem(193)).toBe(true);
    const names = ['Cama de Palha de Cerejeira', 'Cama Branca de Cerejeira', 'Cama de Palha de Bétula', 'Cama Branca de Bétula', 'Baú de Cerejeira', 'Baú de Bétula'];
    names.forEach((n, i) => expect(ITEM_NAMES[182 + i]).toBe(n));
    for (const item of [182, 183, 184, 185, 186, 187]) expect(itemOfBlock(blockOfItem(item)!)).toBe(item);
    for (let id = T.OBED_CHERRY; id <= T.OBED_BIRCH_LAST; id++) expect(itemOfBlock(id)).toBe(182 + (((id - T.OBED_CHERRY) >> 4) * 2) + (((id - T.OBED_CHERRY) >> 3) & 1));
    for (const [id, tab, item] of [['cama-palha-cerejeira', Item.TABUA_CEREJEIRA, Item.CAMA_PALHA_CEREJEIRA], ['cama-branca-betula', Item.TABUA_BETULA, Item.CAMA_BRANCA_BETULA], ['bau-cerejeira', Item.TABUA_CEREJEIRA, Item.BAU_CEREJEIRA], ['bau-betula', Item.TABUA_BETULA, Item.BAU_BETULA]] as const) {
      const r = recipeById(id)!; expect(r.world).toBe('orvalis'); expect(r.station).toBe('workbench'); expect(r.result.item).toBe(item); expect(r.ingredients.some((g) => g.item === tab)).toBe(true);
    }
  });

  it('fabricar o baú de cerejeira: 8 tábuas de cerejeira na Mesa', async () => {
    const s = await open(), r = recipeById('bau-cerejeira')!;
    s.inventory.add(Item.TABUA_CEREJEIRA, 8);
    expect(craft(s.inventory, r, null)).toEqual({ ok: false, reason: 'station' });
    expect(craft(s.inventory, r, 'workbench').ok).toBe(true); expect(s.inventory.total(Item.BAU_CEREJEIRA)).toBe(1); expect(s.inventory.total(Item.TABUA_CEREJEIRA)).toBe(0);
  });

  it('cama de bétula: colocar põe pé e cabeceira da madeira, registra o modelo e quebrar devolve a mesma cama', async () => {
    const s = await open(), f = floor(s);
    hold(s, Item.CAMA_BRANCA_BETULA); s.yaw = 0;
    expect(placeFromSlot(s, f.hit, s.selected).ok).toBe(true);
    expect(s.volume.get(f.x, Y + 1, f.z)).toBe(bedFootId(2, 1, 2)); expect(s.volume.get(f.x, Y + 1, f.z - 1)).toBe(bedHeadId(2, 1, 2));
    meshSection(s.volume, Math.floor(f.x / 16), Math.floor((Y + 1 + 64) / 16), Math.floor(f.z / 16));
    expect(s.volume.modelCells('camaBrancaBetula')).toHaveLength(1); expect(s.volume.modelCells('camaBranca')).toHaveLength(0);
    expect(breakOrCollect(s, { x: f.x, y: Y + 1, z: f.z - 1, nx: 0, ny: 1, nz: 0 }).ok).toBe(true);
    sweep(s); expect(s.inventory.total(Item.CAMA_BRANCA_BETULA)).toBe(2); // 1 que sobrou na mão + a devolvida
  });

  it('baú de cerejeira: colocar com giro, 27 espaços, modelo bauC e quebrar devolve o baú de cerejeira', async () => {
    const s = await open(), f = floor(s);
    hold(s, Item.BAU_CEREJEIRA); s.yaw = Math.PI / 2;
    expect(placeFromSlot(s, f.hit, s.selected).ok).toBe(true);
    const x = f.x, y = Y + 1, z = f.z;
    expect(s.volume.get(x, y, z)).toBe(T.OCHEST_CHERRY + 1); expect(s.volume.modelCells('bauC')).toEqual([[x, y, z, 1]]); expect(s.volume.modelCells('bauO')).toEqual([]);
    expect(chestAt(s, x, y, z)).toHaveLength(27);
    expect(breakOrCollect(s, { x, y, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true);
    sweep(s); expect(s.inventory.total(Item.BAU_CEREJEIRA)).toBe(2);
  });

  it('modelos: a cama e o baú de cada madeira leem a própria faixa do atlas (v na linha da madeira)', () => {
    for (let wood = 0; wood < 3; wood++) {
      const m = camaOrvalisModel(0, wood);
      for (let i = 1; i < m.uv.length; i += 2) { expect(m.uv[i]).toBeGreaterThanOrEqual(wood / 3); expect(m.uv[i]).toBeLessThanOrEqual((wood + 1) / 3); }
      const { body, lid } = bauOrvalisModels(wood);
      for (const part of [body, lid]) for (let i = 1; i < part.uv.length; i += 2) { expect(part.uv[i]).toBeGreaterThanOrEqual(wood / 3); expect(part.uv[i]).toBeLessThanOrEqual((wood + 1) / 3); }
    }
  });
});
