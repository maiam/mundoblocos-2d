import { describe, expect, it } from 'vitest';
import { camaOrvalisModel } from '../../render/camaOrvalisModel';
import { breakOrCollect, placeFromSlot, useBed } from '../actions';
import { hardnessOf } from '../breaking';
import { newGrunho } from '../grunho';
import { HOTBAR, BAG } from '../inventory';
import { blockOfItem, isItem, Item, ITEM_NAMES, itemOfBlock } from '../items';
import { meshSection } from '../mesher';
import { craft, recipeById } from '../recipes';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { tickFrac } from '../sky';
import { BED_HEIGHT, bedColor, bedFootId, bedHeadId, bedPartnerOffset, bedTurn, isBed, isBedFoot, isBedHead, isFull, modelOf, ORVALIS_BED_KINDS, T, T_MAX } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Camas do Orvalis (ADR 0153): palha e branca, duas células, cor no id, receita da Wiki, Grunho por perto impede dormir. */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
type S = Awaited<ReturnType<typeof open>>;
const Y = 160;
const floor = (s: S) => {
  const a = s.volume.gen.arrival, x = Math.floor(a.x / 16) * 16 + 6, z = Math.floor(a.z / 16) * 16 + 6;
  for (let xx = x - 3; xx <= x + 3; xx++) for (let zz = z - 3; zz <= z + 3; zz++) { s.volume.set(xx, Y, zz, T.STONE); for (let yy = Y + 1; yy < Y + 4; yy++) s.volume.set(xx, yy, zz, T.AIR); }
  s.body.x = x + 20.5; s.body.z = z + 20.5; s.body.y = Y + 1; // o corpo fora do caminho
  return { x, z, hit: { x, y: Y, z, nx: 0, ny: 1, nz: 0 } };
};
const hold = (s: S, item: number): void => { s.inventory.add(item, 2); s.selected = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === item)!; };

describe('camas do Orvalis (ADR 0153)', () => {
  it('ids 426–441 com a cor e o giro no id; sólidas até a altura da cama, não cubo; só o pé tem instância do modelo da cor', () => {
    expect(T.OBED).toBe(426); expect(T_MAX).toBe(492); expect(T.OBED_LAST).toBe(441);
    for (const color of [0, 1]) for (let t = 0; t < 4; t++) {
      const foot = bedFootId(t, color), head = bedHeadId(t, color);
      expect(isBedFoot(foot) && isBedHead(head) && isBed(foot) && isBed(head)).toBe(true); expect(isBedHead(foot) || isBedFoot(head)).toBe(false);
      expect(bedTurn(foot)).toBe(t); expect(bedTurn(head)).toBe(t); expect(bedColor(foot)).toBe(color); expect(bedColor(head)).toBe(color);
      expect(isFull(foot)).toBe(false); expect(modelOf(foot)).toEqual({ kind: ORVALIS_BED_KINDS[color], turn: t }); expect(modelOf(head)).toBeNull();
      expect(hardnessOf(foot)).toBe(0.2); expect(hardnessOf(head)).toBe(0.2);
    }
    expect(bedColor(T.BED)).toBe(-1); expect(bedFootId(1)).toBe(T.BED + 1); // a Cama de Junco segue igual
    expect([0, 1, 2, 3].map((t) => bedPartnerOffset(bedFootId(t, 1)))).toEqual([[0, 1], [1, 0], [0, -1], [-1, 0]]);
  });

  it('itens 179 e 180: nomes, ida e volta com o bloco e só do Orvalis', () => {
    expect(Item.CAMA_PALHA).toBe(179); expect(Item.CAMA_BRANCA).toBe(180);
    expect(isItem(180) && !isItem(224)).toBe(true); expect(ITEM_NAMES[179]).toBe('Cama de Palha'); expect(ITEM_NAMES[180]).toBe('Cama Branca');
    expect(blockOfItem(Item.CAMA_PALHA)).toBe(T.OBED); expect(blockOfItem(Item.CAMA_BRANCA)).toBe(T.OBED + 8);
    for (let id = T.OBED; id <= T.OBED_LAST; id++) expect(itemOfBlock(id)).toBe(Item.CAMA_PALHA + ((id - T.OBED) >> 3));
    for (const r of ['cama-palha', 'cama-branca']) expect(recipeById(r)!.world).toBe('orvalis');
  });

  it('receitas na Mesa de Carpintaria: branca = 3 Lã + 3 tábuas; palha = 3 Trigo + 3 tábuas', async () => {
    const s = await open(), w = recipeById('cama-branca')!, p = recipeById('cama-palha')!;
    expect(w.station).toBe('workbench'); expect(w.ingredients).toEqual([{ item: Item.LA, count: 3 }, { item: Item.TABUA_CARVALHO, count: 3 }]);
    expect(p.ingredients).toEqual([{ item: Item.TRIGO, count: 3 }, { item: Item.TABUA_CARVALHO, count: 3 }]);
    s.inventory.add(Item.LA, 3); s.inventory.add(Item.TABUA_CARVALHO, 3);
    expect(craft(s.inventory, w, null)).toEqual({ ok: false, reason: 'station' });
    expect(craft(s.inventory, w, 'workbench').ok).toBe(true); expect(s.inventory.total(Item.CAMA_BRANCA)).toBe(1); expect(s.inventory.total(Item.LA)).toBe(0);
  });

  it('colocar põe pé e cabeceira da cor, quebrar qualquer metade devolve a cama da mesma cor; o ponto de retorno é o pé', async () => {
    const s = await open(), f = floor(s);
    for (const [item, color] of [[Item.CAMA_BRANCA, 1], [Item.CAMA_PALHA, 0]] as const) {
      hold(s, item); s.yaw = 0; // olhando para −Z: a cabeceira vai para −Z (giro 2)
      expect(placeFromSlot(s, f.hit, s.selected).ok).toBe(true);
      const foot = s.volume.get(f.x, Y + 1, f.z), head = s.volume.get(f.x, Y + 1, f.z - 1);
      expect(foot).toBe(bedFootId(2, color)); expect(head).toBe(bedHeadId(2, color));
      expect(useBed(s, f.x, Y + 1, f.z - 1)).toMatchObject({ ok: true }); expect(s.spawn).toEqual({ x: f.x, y: Y + 1, z: f.z });
      const before = s.drops.size;
      expect(breakOrCollect(s, { x: f.x, y: Y + 1, z: f.z - 1, nx: 0, ny: 1, nz: 0 }).ok).toBe(true);
      expect(s.volume.get(f.x, Y + 1, f.z)).toBe(T.AIR); expect(s.volume.get(f.x, Y + 1, f.z - 1)).toBe(T.AIR);
      expect(s.drops.size).toBe(before + 1); expect([...s.drops.values()].some((d) => d.item === item)).toBe(true);
    }
  });

  it('um Grunho vivo a até 8 m (5 na vertical) impede dormir à noite, mas o ponto de retorno é marcado; longe ou morto, dorme', async () => {
    const s = await open(), f = floor(s);
    hold(s, Item.CAMA_BRANCA); s.yaw = 0; placeFromSlot(s, f.hit, s.selected);
    s.time = tickFrac(13000);
    const g = newGrunho({ id: 'g:t:0', x: f.x + 6, y: Y + 1, z: f.z, campX: f.x + 6, campZ: f.z }, s.seed); s.grunhos = [g];
    const r = useBed(s, f.x, Y + 1, f.z);
    expect(r.msg).toContain('Grunho por perto'); expect(s.spawn).toEqual({ x: f.x, y: Y + 1, z: f.z }); expect(s.time).toBe(tickFrac(13000));
    g.body.x = f.x + 12; expect(useBed(s, f.x, Y + 1, f.z).msg).toContain('dormiu'); // a 12 m: dorme
    s.time = tickFrac(13000); g.body.x = f.x + 6; g.body.y = Y + 7; expect(useBed(s, f.x, Y + 1, f.z).msg).toContain('dormiu'); // 6 m acima: fora da altura
    s.time = tickFrac(13000); g.body.y = Y + 1; g.phase = 'dead'; expect(useBed(s, f.x, Y + 1, f.z).msg).toContain('dormiu');
  });

  it('o modelo da cama: 1 × 2 células, altura da cama, UVs na célula da cor (coluna) e da madeira (linha) do atlas; a malha registra a instância', async () => {
    for (const [color, wood] of [[0, 0], [1, 0], [0, 1], [1, 2]]) {
      const m = camaOrvalisModel(color, wood), xs = m.pos.filter((_, i) => i % 3 === 0), ys = m.pos.filter((_, i) => i % 3 === 1), zs = m.pos.filter((_, i) => i % 3 === 2);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1); expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(2); expect(Math.max(...ys)).toBeCloseTo(BED_HEIGHT);
      for (let i = 0; i < m.uv.length; i += 2) { expect(m.uv[i]).toBeGreaterThanOrEqual(color * 0.5); expect(m.uv[i]).toBeLessThanOrEqual(color * 0.5 + 0.5); expect(m.uv[i + 1]).toBeGreaterThanOrEqual(wood / 3); expect(m.uv[i + 1]).toBeLessThanOrEqual((wood + 1) / 3); }
    }
    const s = await open(), f = floor(s); hold(s, Item.CAMA_PALHA); s.yaw = 0; placeFromSlot(s, f.hit, s.selected);
    meshSection(s.volume, Math.floor(f.x / 16), Math.floor((Y + 1 + 64) / 16), Math.floor(f.z / 16));
    expect(s.volume.modelCells('camaPalha')).toHaveLength(1); expect(s.volume.modelCells('camaBranca')).toHaveLength(0);
  });
});
