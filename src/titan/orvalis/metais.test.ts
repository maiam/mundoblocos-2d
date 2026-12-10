import { describe, expect, it } from 'vitest';
import { breakTotalMs, blockToolOf } from '../breaking';
import { WEAPON_DAMAGE } from '../combat';
import { blockOfItem, isItem, Item, itemOfBlock, TIER_LEVEL, toolOf } from '../items';
import { metalBlockDrops, oreDropFor } from '../oreDrops';
import { recipeById } from '../recipes';
import { MAX_DURABILITY } from '../wear';
import { T, tileFor, tileIndex } from '../voxel';
import { COSTA_GENERATOR_VERSION, hasDiamondOre, hasGoldOre, hasMetalOres, ORVALIS_GENERATOR_VERSION, ORVALIS_METAL_RULES, OrvalisGenerator } from './generator';

/** Cobre e ferro do Orvalis (ADR 0226): blocos, itens, ferramentas, fundição e veios pela Minecraft Wiki. */
describe('metais: blocos, itens e ferramentas', () => {
  it('minérios 489/490: tile próprio, picareta, solta o bruto (nunca o bloco)', () => {
    expect(T.COPPER_ORE).toBe(489); expect(T.IRON_ORE).toBe(490);
    expect(tileFor(T.COPPER_ORE, 'top')).toBe(tileIndex('orvalis/minerio-cobre')); expect(tileFor(T.IRON_ORE, 'side')).toBe(tileIndex('orvalis/minerio-ferro'));
    for (const b of [T.COPPER_ORE, T.IRON_ORE]) expect(blockToolOf(b)).toBe('pick');
    expect(itemOfBlock(T.COPPER_ORE)).toBe(Item.COBRE_BRUTO); expect(itemOfBlock(T.IRON_ORE)).toBe(Item.FERRO_BRUTO);
    expect(blockOfItem(Item.COBRE_BRUTO)).toBeNull();
    for (let i = 197; i <= 213; i++) expect(isItem(i)).toBe(true); expect(isItem(247)).toBe(false);
  });
  it('dureza 3 como o carvão: picareta de pedra 1,15 s, de cobre (vel. 5) menos, de ferro (vel. 6) menos ainda', () => {
    const rock = breakTotalMs('block', T.IRON_ORE, 'rock')!, cu = breakTotalMs('block', T.IRON_ORE, 'copper')!, fe = breakTotalMs('block', T.IRON_ORE, 'iron')!;
    expect(cu).toBeLessThan(rock); expect(fe).toBeLessThan(cu);
  });
  it('ferramentas: níveis, durabilidade e dano da Wiki', () => {
    expect(TIER_LEVEL).toEqual({ wood: 0, rock: 1, copper: 1, iron: 2, gold: 0, diamond: 3 });
    expect(MAX_DURABILITY[Item.PICARETA_COBRE]).toBe(190); expect(MAX_DURABILITY[Item.PICARETA_FERRO]).toBe(250);
    expect(toolOf(Item.ESPADA_FERRO)).toMatchObject({ kind: 'sword', tier: 'iron' }); expect(toolOf(Item.MACHADO_COBRE)).toMatchObject({ kind: 'axe', tier: 'copper' });
    expect(WEAPON_DAMAGE[Item.ESPADA_COBRE]).toBe(5); expect(WEAPON_DAMAGE[Item.ESPADA_FERRO]).toBe(6); expect(WEAPON_DAMAGE[Item.MACHADO_FERRO]).toBe(9);
  });
  it('o que o minério solta: cobre 2–5 e ferro 1, só com picareta de pedra ou melhor; carvão com qualquer uma', () => {
    expect(oreDropFor(T.IRON_ORE, null, 1, 2, 3)).toBeNull(); expect(oreDropFor(T.IRON_ORE, Item.PICARETA_MADEIRA, 1, 2, 3)).toBeNull();
    expect(oreDropFor(T.IRON_ORE, Item.PICARETA_PEDRA, 1, 2, 3)).toEqual({ item: Item.FERRO_BRUTO, count: 1 });
    expect(oreDropFor(T.COAL_ORE, Item.PICARETA_MADEIRA, 1, 2, 3)).toEqual({ item: Item.CARVAO, count: 1 });
    const seen = new Set<number>(); for (let i = 0; i < 80; i++) { const d = oreDropFor(T.COPPER_ORE, Item.PICARETA_COBRE, i, i * 3, -i)!; expect(d.item).toBe(Item.COBRE_BRUTO); seen.add(d.count); }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]); expect(oreDropFor(T.STONE, Item.PICARETA_FERRO, 0, 0, 0)).toBeUndefined();
  });
  it('receitas: fundição na fornalha e ferramentas na bancada, só do Orvalis', () => {
    const r = (id: string) => recipeById(id)!;
    for (const [id, bruto, lingote] of [['lingote-cobre-orvalis', Item.COBRE_BRUTO, Item.LINGOTE_COBRE], ['lingote-ferro', Item.FERRO_BRUTO, Item.LINGOTE_FERRO]] as const) {
      expect(r(id).station).toBe('furnace'); expect(r(id).world).toBe('orvalis'); expect(r(id).ingredients).toEqual([{ item: bruto, count: 1 }]); expect(r(id).result).toEqual({ item: lingote, count: 1 });
    }
    expect(r('picareta-ferro').ingredients).toEqual([{ item: Item.LINGOTE_FERRO, count: 3 }, { item: Item.HASTE, count: 2 }]); expect(r('picareta-ferro').result.item).toBe(Item.PICARETA_FERRO);
    expect(r('espada-ferro').ingredients).toEqual([{ item: Item.LINGOTE_FERRO, count: 2 }, { item: Item.HASTE, count: 1 }]);
  });
});

describe('metais: geração', () => {
  const count = (g: OrvalisGenerator, id: number) => {
    let n = 0, minY = 999, maxY = -999, shallow = 0;
    for (let x = -60; x < 60; x += 2) for (let z = -60; z < 60; z += 2) { const top = g.column(x, z).top; for (let y = -64; y <= 100; y++) if (g.blockAt(x, y, z) === id) { n++; minY = Math.min(minY, y); maxY = Math.max(maxY, y); if (y >= top - 3) shallow++; } }
    return { n, minY, maxY, shallow };
  };
  it('versões: solo v8 e Costa v114 têm metais; as anteriores, não, e o carvão fica igual', () => {
    expect(ORVALIS_GENERATOR_VERSION).toBe(10); expect(COSTA_GENERATOR_VERSION).toBe(116);
    expect(hasMetalOres(7)).toBe(false); expect(hasMetalOres(8)).toBe(true); expect(hasMetalOres(113)).toBe(false); expect(hasMetalOres(114)).toBe(true);
    expect(ORVALIS_METAL_RULES.map((r) => r.blockId)).toEqual([T.COPPER_ORE, T.IRON_ORE, T.IRON_ORE]);
    const novo = new OrvalisGenerator(42, 8), velho = new OrvalisGenerator(42, 7);
    expect(count(velho, T.COPPER_ORE).n + count(velho, T.IRON_ORE).n).toBe(0);
    for (let i = 0; i < 300; i++) { const x = (i * 37) % 120 - 60, y = (i * 11) % 100 - 40, z = (i * 71) % 120 - 60; if (velho.blockAt(x, y, z) === T.COAL_ORE) expect(novo.blockAt(x, y, z)).toBe(T.COAL_ORE); }
  });
  it('cobre e ferro só dentro da pedra, nas faixas da Wiki', () => {
    const g = new OrvalisGenerator(42, 8), cu = count(g, T.COPPER_ORE), fe = count(g, T.IRON_ORE);
    expect(cu.n).toBeGreaterThan(200); expect(fe.n).toBeGreaterThan(200);
    expect(cu.shallow + fe.shallow).toBe(0); expect(cu.minY).toBeGreaterThanOrEqual(-16); expect(fe.minY).toBeGreaterThanOrEqual(-64);
  });
});

/** Ouro do Orvalis (ADR 0227): só minério, ouro bruto e lingote; picareta de ferro ou melhor. */
describe('ouro', () => {
  it('bloco 491, itens 211/212, solta 1 ouro bruto só com picareta de ferro, fundição na Fornalha', () => {
    expect(T.GOLD_ORE).toBe(491); expect(blockToolOf(T.GOLD_ORE)).toBe('pick'); expect(tileFor(T.GOLD_ORE, 'top')).toBe(tileIndex('orvalis/minerio-ouro'));
    expect(itemOfBlock(T.GOLD_ORE)).toBe(Item.OURO_BRUTO); expect(Item.LINGOTE_OURO).toBe(212);
    for (const h of [null, Item.PICARETA_MADEIRA, Item.PICARETA_PEDRA, Item.PICARETA_COBRE]) expect(oreDropFor(T.GOLD_ORE, h, 1, 2, 3)).toBeNull();
    expect(oreDropFor(T.GOLD_ORE, Item.PICARETA_FERRO, 1, 2, 3)).toEqual({ item: Item.OURO_BRUTO, count: 1 });
    const r = recipeById('lingote-ouro')!; expect(r.station).toBe('furnace'); expect(r.world).toBe('orvalis'); expect(r.result).toEqual({ item: Item.LINGOTE_OURO, count: 1 });
  });
  it('veios só no solo v9 e na Costa v115, em Y −64 a 32, dentro da pedra', () => {
    expect(hasGoldOre(8)).toBe(false); expect(hasGoldOre(9)).toBe(true); expect(hasGoldOre(114)).toBe(false); expect(hasGoldOre(115)).toBe(true);
    const c = (g: OrvalisGenerator) => { let n = 0, lo = 999, hi = -999, sh = 0; for (let x = -60; x < 60; x += 2) for (let z = -60; z < 60; z += 2) { const top = g.column(x, z).top; for (let y = -64; y <= 100; y++) if (g.blockAt(x, y, z) === T.GOLD_ORE) { n++; lo = Math.min(lo, y); hi = Math.max(hi, y); if (y >= top - 3) sh++; } } return { n, lo, hi, sh }; };
    expect(c(new OrvalisGenerator(42, 8)).n).toBe(0);
    const r = c(new OrvalisGenerator(42, 9)); expect(r.n).toBeGreaterThan(20); expect(r.sh).toBe(0); expect(r.lo).toBeGreaterThanOrEqual(-64); expect(r.hi).toBeLessThanOrEqual(32 + 13);
  });
});

/** Diamante do Orvalis (ADR 0228): minério e o item; ferramentas de diamante ainda não. */
describe('diamante', () => {
  it('bloco 492, item 213, solta 1 diamante só com picareta de ferro', () => {
    expect(T.DIAMOND_ORE).toBe(492); expect(Item.DIAMANTE).toBe(213); expect(blockToolOf(T.DIAMOND_ORE)).toBe('pick'); expect(tileFor(T.DIAMOND_ORE, 'side')).toBe(tileIndex('orvalis/minerio-diamante'));
    expect(itemOfBlock(T.DIAMOND_ORE)).toBe(Item.DIAMANTE);
    for (const h of [null, Item.PICARETA_PEDRA, Item.PICARETA_COBRE]) expect(oreDropFor(T.DIAMOND_ORE, h, 1, 2, 3)).toBeNull();
    expect(oreDropFor(T.DIAMOND_ORE, Item.PICARETA_FERRO, 1, 2, 3)).toEqual({ item: Item.DIAMANTE, count: 1 });
  });
  it('veios só no solo v10 e na Costa v116, em Y −63 a 16, dentro da pedra', () => {
    expect(hasDiamondOre(9)).toBe(false); expect(hasDiamondOre(10)).toBe(true); expect(hasDiamondOre(115)).toBe(false); expect(hasDiamondOre(116)).toBe(true);
    const c = (g: OrvalisGenerator) => { let n = 0, lo = 999, hi = -999, sh = 0; for (let x = -60; x < 60; x += 2) for (let z = -60; z < 60; z += 2) { const top = g.column(x, z).top; for (let y = -64; y <= 100; y++) if (g.blockAt(x, y, z) === T.DIAMOND_ORE) { n++; lo = Math.min(lo, y); hi = Math.max(hi, y); if (y >= top - 3) sh++; } } return { n, lo, hi, sh }; };
    expect(c(new OrvalisGenerator(42, 9)).n).toBe(0);
    const r = c(new OrvalisGenerator(42, 10)); expect(r.n).toBeGreaterThan(30); expect(r.sh).toBe(0); expect(r.lo).toBeGreaterThanOrEqual(-64); expect(r.hi).toBeLessThanOrEqual(16 + 23);
  });
});

/** Ferramentas de ouro e de diamante (ADR 0229), Wiki (Java). */
describe('ferramentas de ouro e de diamante', () => {
  it('itens 214–223, níveis, durabilidade, dano e receitas', () => {
    for (let i = 214; i <= 223; i++) expect(isItem(i)).toBe(true);
    expect(TIER_LEVEL.gold).toBe(0); expect(TIER_LEVEL.diamond).toBe(3);
    expect(toolOf(Item.PICARETA_OURO)).toMatchObject({ kind: 'pick', tier: 'gold' }); expect(toolOf(Item.ESPADA_DIAMANTE)).toMatchObject({ kind: 'sword', tier: 'diamond' });
    expect(MAX_DURABILITY[Item.PICARETA_OURO]).toBe(32); expect(MAX_DURABILITY[Item.PA_DIAMANTE]).toBe(1561);
    expect(WEAPON_DAMAGE[Item.ESPADA_OURO]).toBe(4); expect(WEAPON_DAMAGE[Item.ESPADA_DIAMANTE]).toBe(7); expect(WEAPON_DAMAGE[Item.PICARETA_DIAMANTE]).toBe(5); expect(WEAPON_DAMAGE[Item.MACHADO_OURO]).toBe(7);
    expect(recipeById('picareta-diamante')!.ingredients).toEqual([{ item: Item.DIAMANTE, count: 3 }, { item: Item.HASTE, count: 2 }]);
    expect(recipeById('espada-ouro')!.ingredients).toEqual([{ item: Item.LINGOTE_OURO, count: 2 }, { item: Item.HASTE, count: 1 }]);
  });
  it('a picareta de ouro minera como a de madeira (nível 0) e não solta ferro; a de diamante solta tudo', () => {
    expect(oreDropFor(T.IRON_ORE, Item.PICARETA_OURO, 1, 2, 3)).toBeNull(); expect(oreDropFor(T.COAL_ORE, Item.PICARETA_OURO, 1, 2, 3)).toEqual({ item: Item.CARVAO, count: 1 });
    expect(oreDropFor(T.DIAMOND_ORE, Item.PICARETA_DIAMANTE, 1, 2, 3)).toEqual({ item: Item.DIAMANTE, count: 1 });
    expect(breakTotalMs('block', T.IRON_ORE, 'diamond')!).toBeLessThan(breakTotalMs('block', T.IRON_ORE, 'iron')!);
  });
});

/** Blocos de metal e de bruto (ADR 0230), Wiki (Java). */
describe('blocos de metal e de bruto', () => {
  const B = [[T.IRON_BLOCK, Item.BLOCO_FERRO, 5, 1], [T.GOLD_BLOCK, Item.BLOCO_OURO, 3, 2], [T.COPPER_BLOCK, Item.BLOCO_COBRE, 3, 1], [T.DIAMOND_BLOCK, Item.BLOCO_DIAMANTE, 5, 2],
    [T.RAW_IRON_BLOCK, Item.BLOCO_FERRO_BRUTO, 5, 1], [T.RAW_GOLD_BLOCK, Item.BLOCO_OURO_BRUTO, 5, 2], [T.RAW_COPPER_BLOCK, Item.BLOCO_COBRE_BRUTO, 5, 1]] as const;
  it('blocos 493–499 e itens 224–230: ida e volta, picareta, dureza e nível', () => {
    expect(T.IRON_BLOCK).toBe(493); expect(T.RAW_COPPER_BLOCK).toBe(499); expect(Item.BLOCO_FERRO).toBe(224); expect(Item.BLOCO_COBRE_BRUTO).toBe(230);
    for (const [b, it, h, lv] of B) {
      expect(blockOfItem(it)).toBe(b); expect(itemOfBlock(b)).toBe(it); expect(blockToolOf(b)).toBe('pick');
      expect(breakTotalMs('block', b, 'iron')!).toBeLessThan(breakTotalMs('block', b)!); expect(h).toBeGreaterThan(0);
      expect(metalBlockDrops(b, Item.PICARETA_DIAMANTE)).toBe(true); expect(metalBlockDrops(b, null)).toBe(false);
      expect(metalBlockDrops(b, Item.PICARETA_PEDRA)).toBe(lv === 1); expect(metalBlockDrops(b, Item.PICARETA_FERRO)).toBe(true);
    }
    expect(breakTotalMs('block', T.GOLD_BLOCK)).toBeLessThan(breakTotalMs('block', T.IRON_BLOCK)!);
  });
  it('receitas: 9 itens → 1 bloco na bancada e 1 bloco → 9 itens a mão', () => {
    for (const [id, bloco, item] of [['bloco-ferro', Item.BLOCO_FERRO, Item.LINGOTE_FERRO], ['bloco-ouro', Item.BLOCO_OURO, Item.LINGOTE_OURO], ['bloco-cobre', Item.BLOCO_COBRE, Item.LINGOTE_COBRE], ['bloco-diamante', Item.BLOCO_DIAMANTE, Item.DIAMANTE],
      ['bloco-ferro-bruto', Item.BLOCO_FERRO_BRUTO, Item.FERRO_BRUTO], ['bloco-ouro-bruto', Item.BLOCO_OURO_BRUTO, Item.OURO_BRUTO], ['bloco-cobre-bruto', Item.BLOCO_COBRE_BRUTO, Item.COBRE_BRUTO]] as const) {
      const r = recipeById(id)!; expect(r.world).toBe('orvalis'); expect(r.station).toBe('workbench'); expect(r.result).toEqual({ item: bloco, count: 1 }); expect(r.ingredients).toEqual([{ item, count: 9 }]);
    }
    const inv = recipeById('lingote-ferro-do-bloco')!; expect(inv.station).toBe('personal'); expect(inv.result).toEqual({ item: Item.LINGOTE_FERRO, count: 9 }); expect(inv.ingredients).toEqual([{ item: Item.BLOCO_FERRO, count: 1 }]);
  });
});
