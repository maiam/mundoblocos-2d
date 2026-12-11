import { describe, expect, it } from 'vitest';
import { breakOrCollect, canPlantHeld, placeFromSlot } from '../actions';
import { blockOfItem, foodOf, isItem, Item, ITEM_NAMES, itemOfBlock } from '../items';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { FLOWER_KINDS, flowerSoil, isCollectBlock, isFlower, isSmallPlant, isSolid, isTarget, modelOf, T, T_MAX } from '../voxel';
import { COSTA_GENERATOR_VERSION, FLOWER_GEN, hasFlowers, ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';
import { sweep } from '../dropTestUtil';
import type { TerrainGen } from '../terrain';

/** Flores (ADR 0260): dente-de-leão, papoula, orquídea-azul e margarida; planta pequena, geração só na Costa v124. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
const hold = (s: TitanSession, item: number): void => { s.inventory.add(item, 2); s.selected = [...Array(9).keys()].find((k) => s.inventory.get(k)?.item === item)!; };
function spot(s: TitanSession): [number, number, number] {
  for (let x = 20; x < 90; x++) for (let z = 20; z < 90; z++) for (let y = 120; y > 60; y--) {
    if (s.volume.get(x, y, z) !== T.GRASS) continue;
    for (let dy = 1; dy <= 4; dy++) s.volume.set(x, y + dy, z, T.AIR);
    return [x, y + 1, z];
  }
  throw new Error('sem grama');
}

describe('flores', () => {
  it('itens 258–261 e blocos 503–506: planta pequena, não sólida, alvo da mira, coletável, sem comida', () => {
    expect([Item.DENTE_DE_LEAO, Item.PAPOULA, Item.ORQUIDEA_AZUL, Item.MARGARIDA]).toEqual([258, 259, 260, 261]);
    const names = ['Dente-de-leão', 'Papoula', 'Orquídea-azul', 'Margarida'];
    for (let i = 0; i < 4; i++) {
      const item = 258 + i, block = 503 + i;
      expect(isItem(item)).toBe(true); expect(blockOfItem(item)).toBe(block); expect(itemOfBlock(block)).toBe(item);
      expect(isFlower(block) && isSmallPlant(block)).toBe(true); expect(isSolid(block)).toBe(false); expect(isTarget(block)).toBe(true); expect(isCollectBlock(block)).toBe(true);
      expect(foodOf(item)).toBeFalsy(); expect(ITEM_NAMES[item]).toBe(names[i]);
      expect(modelOf(block)?.kind).toBe(FLOWER_KINDS[i]);
    }
    expect(isFlower(502)).toBe(false); expect(isFlower(507)).toBe(false); expect(isItem(262)).toBe(false); expect(T_MAX).toBe(506);
    expect(flowerSoil(T.GRASS) && flowerSoil(T.DIRT) && !flowerSoil(T.STONE) && !flowerSoil(T.BEACH)).toBe(true);
  });

  it('planta em grama e terra, recusa em pedra; quebrar o chão ou a própria flor devolve o item', async () => {
    const s = await open(), [x, y, z] = spot(s);
    hold(s, Item.PAPOULA);
    const top = { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 };
    expect(canPlantHeld(s, top, Item.PAPOULA)).toBe(false); // flor não é comida nem semente: o toque só coloca como bloco
    expect(placeFromSlot(s, top, s.selected).ok).toBe(true);
    expect(s.volume.get(x, y, z)).toBe(T.FLOWER_POPPY);
    s.volume.set(x + 2, y - 1, z, T.STONE);
    expect(placeFromSlot(s, { x: x + 2, y: y - 1, z, nx: 0, ny: 1, nz: 0 }, s.selected).ok).toBe(false);
    expect(breakOrCollect(s, { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true); // quebra o chão
    expect(s.volume.get(x, y, z)).toBe(T.AIR);
    sweep(s);
    expect(s.inventory.total(Item.PAPOULA)).toBe(2); // 1 na mão sobrou + 1 solta pelo chão quebrado
  });

  it('geração: só a Costa v124 põe flores, nas 4 cores, em grama, fora da aldeia e da chegada', () => {
    expect(COSTA_GENERATOR_VERSION).toBe(124); expect(ORVALIS_GENERATOR_VERSION).toBe(11);
    expect(hasFlowers(11)).toBe(false); expect(hasFlowers(123)).toBe(false); expect(hasFlowers(124)).toBe(true);
    expect(FLOWER_GEN.chunkChance).toBeCloseTo(1 / 3, 5);
    const count = (v: number): number[] => {
      const g = orvalisGeneratorFor(42, v) as TerrainGen & { region: { min: number; max: number }; column(x: number, z: number): { top: number; surface: number } };
      const out = [0, 0, 0, 0], vil = g.village!;
      for (let x = g.region.min; x < g.region.max; x++) for (let z = g.region.min; z < g.region.max; z++) {
        const c = g.column(x, z), b = g.blockAt(x, c.top + 1, z);
        if (!isFlower(b)) continue;
        out[b - T.FLOWER_DANDELION]++;
        expect(c.surface).toBe(T.GRASS);
        expect(x >= vil.x0 - 1 && x <= vil.x1 + 1 && z >= vil.z0 - 1 && z <= vil.z1 + 1).toBe(false);
      }
      return out;
    };
    const novo = count(124), antigo = count(123);
    expect(antigo).toEqual([0, 0, 0, 0]);
    expect(novo.every((n) => n > 0)).toBe(true); expect(novo.reduce((a, b) => a + b, 0)).toBeGreaterThan(100); // as 4 cores e uma quantidade que se vê
    expect(count(124)).toEqual(novo); // determinístico
  });

  it('a partida individual (gerador v11) não tem flores', () => {
    const g = new OrvalisGenerator(42, 11);
    let n = 0;
    for (let x = g.region.min; x < g.region.min + 96; x++) for (let z = g.region.min; z < g.region.min + 96; z++) if (isFlower(g.blockAt(x, g.column(x, z).top + 1, z))) n++;
    expect(n).toBe(0);
  });
});
