import { describe, expect, it } from 'vitest';
import { breakOrCollect, canPlantHeld, placeFromSlot } from '../actions';
import { blockOfItem, foodOf, isItem, Item, ITEM_NAMES, itemOfBlock, MUSHROOM_FOOD } from '../items';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { isCollectBlock, isMushroom, isSmallPlant, isSolid, isTarget, modelOf, T, T_MAX } from '../voxel';
import { COSTA_GENERATOR_VERSION, hasMushrooms, MUSHROOM_GEN, ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';
import { sweep } from '../dropTestUtil';
import { MUSHROOM, mushroomLightOk, mushroomsAround, tickMushrooms } from '../mushrooms';

/** Cogumelos vermelho e azul (ADR 0237): bloco de planta pequena, item de comida, geração sob copa e em grutas. */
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

describe('cogumelos', () => {
  it('itens 247–248 e blocos 500–501: planta pequena, não sólida, alvo da mira, coletável; ida e volta', () => {
    expect([Item.COGUMELO_VERMELHO, Item.COGUMELO_AZUL]).toEqual([247, 248]);
    for (const [item, block] of [[247, T.MUSHROOM_RED], [248, T.MUSHROOM_BLUE]] as const) {
      expect(isItem(item)).toBe(true); expect(blockOfItem(item)).toBe(block); expect(itemOfBlock(block)).toBe(item);
      expect(isMushroom(block) && isSmallPlant(block)).toBe(true); expect(isSolid(block)).toBe(false); expect(isTarget(block)).toBe(true); expect(isCollectBlock(block)).toBe(true);
      expect(foodOf(item)).toEqual(MUSHROOM_FOOD);
    }
    expect(isItem(249)).toBe(false); expect(isItem(250)).toBe(false); // textura da planta, não item
    expect(modelOf(T.MUSHROOM_RED)?.kind).toBe('cogumeloVermelho'); expect(modelOf(T.MUSHROOM_BLUE)?.kind).toBe('cogumeloAzul');
    expect(ITEM_NAMES[247]).toBe('Cogumelo Vermelho'); expect(ITEM_NAMES[248]).toBe('Cogumelo Azul'); expect(T_MAX).toBe(501);
    expect(MUSHROOM_FOOD).toEqual({ hunger: 2, saturation: 2.4 });
  });

  it('planta no topo de um cubo firme; recusa sobre folha; o toque come quando não há onde plantar', async () => {
    const s = await open(), [x, y, z] = spot(s);
    hold(s, Item.COGUMELO_VERMELHO);
    const top = { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 };
    expect(canPlantHeld(s, top, Item.COGUMELO_VERMELHO)).toBe(true);
    expect(placeFromSlot(s, top, s.selected).ok).toBe(true);
    expect(s.volume.get(x, y, z)).toBe(T.MUSHROOM_RED);
    expect(canPlantHeld(s, top, Item.COGUMELO_VERMELHO)).toBe(false); // a célula já está ocupada: o toque come
    s.volume.set(x + 2, y - 1, z, T.LEAVES_OAK);
    expect(canPlantHeld(s, { x: x + 2, y: y - 1, z, nx: 0, ny: 1, nz: 0 }, Item.COGUMELO_VERMELHO)).toBe(false); // folha não serve de apoio
    s.vitals.hunger = 10;
    const before = s.inventory.get(s.selected)!.count;
    expect(placeFromSlot(s, top, s.selected).ok).toBe(true); // come
    expect(s.vitals.hunger).toBe(12); expect(s.inventory.get(s.selected)?.count ?? 0).toBe(before - 1);
  });

  it('quebrar o apoio solta o cogumelo como item; coletar o próprio cogumelo devolve o item', async () => {
    const s = await open(), [x, y, z] = spot(s);
    s.volume.set(x, y, z, T.MUSHROOM_BLUE);
    expect(breakOrCollect(s, { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 }).ok).toBe(true); // quebra o chão
    expect(s.volume.get(x, y, z)).toBe(T.AIR);
    sweep(s);
    expect(s.inventory.total(Item.COGUMELO_AZUL)).toBe(1);
  });

  it('geração: versão 11 (Costa 117) põe cogumelos sob copa; a v10 não', () => {
    expect(ORVALIS_GENERATOR_VERSION).toBe(11); expect(COSTA_GENERATOR_VERSION).toBe(120);
    expect(hasMushrooms(10)).toBe(false); expect(hasMushrooms(11)).toBe(true); expect(hasMushrooms(116)).toBe(false); expect(hasMushrooms(117)).toBe(true);
    expect(MUSHROOM_GEN.chunkChance).toBeCloseTo(0.125, 5);
    const count = (v: number): { red: number; blue: number } => {
      const g = new OrvalisGenerator(42, v), out = { red: 0, blue: 0 };
      for (let x = g.region.min; x < g.region.min + 128; x++) for (let z = g.region.min; z < g.region.min + 128; z++) {
        const top = g.column(x, z).top, b = g.blockAt(x, top + 1, z);
        if (b === T.MUSHROOM_RED) out.red++; else if (b === T.MUSHROOM_BLUE) out.blue++;
        if (b === T.MUSHROOM_RED || b === T.MUSHROOM_BLUE) { // sempre sobre grama ou terra e sob uma copa
          expect([T.GRASS, T.DIRT]).toContain(g.column(x, z).surface);
        }
      }
      return out;
    };
    expect(count(10)).toEqual({ red: 0, blue: 0 });
    const v11 = count(11);
    expect(v11.red + v11.blue).toBeGreaterThan(0);
    expect(count(11)).toEqual(v11); // determinístico
  });

  /** Sequência de sorteios: sorteia o tick (0), o espalhar (0) e o alvo em +1 no X, mesmo Y e Z; o resto 0,5. */
  const seq = (...v: number[]) => { let i = 0; return () => (i < v.length ? v[i++] : 0.5); };

  it('espalhamento (entrega B): copia para a célula vizinha com apoio e sombra; recusa a céu aberto e com 5 por perto', async () => {
    const s = await open(), [x, y, z] = spot(s);
    // piso largo de pedra e teto de folhas (3 camadas) → sombra; o ar em volta fica livre
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) { s.volume.set(x + dx, y - 1, z + dz, T.STONE); for (let dy = 0; dy <= 3; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR); for (let dy = 4; dy <= 6; dy++) s.volume.set(x + dx, y + dy, z + dz, T.LEAVES_OAK); }
    s.volume.set(x, y, z, T.MUSHROOM_RED);
    expect(mushroomLightOk(s, x + 1, y, z)).toBe(true); expect(MUSHROOM.spread).toBe(0.04); expect(MUSHROOM.cap).toBe(5);
    const near = { x: x + 0.5, z: z + 0.5 };
    expect(tickMushrooms(s, 1e6, seq(0, 0, 0.9, 0.5, 0.5), near)).toBe(true); // alvo (x + 1, y, z)
    expect(s.volume.get(x + 1, y, z)).toBe(T.MUSHROOM_RED); expect(mushroomsAround(s, x, y, z, T.MUSHROOM_RED)).toBe(2);
    expect(tickMushrooms(s, 1e6, seq(0.99), near)).toBe(false); // o sorteio do tick não passa: nada acontece
    expect(tickMushrooms(s, 1e6, seq(0, 0.99), near)).toBe(false); // passa o tick mas não os 4 %
    for (const [dx, dz] of [[2, 0], [3, 0], [-1, 0], [-2, 0]]) s.volume.set(x + dx, y, z + dz, T.MUSHROOM_RED); // 6 no total: acima do teto
    expect(tickMushrooms(s, 1e6, seq(0, 0, 0.5, 0.9, 0.5, 0, 0, 0.5, 0.9, 0.5), near)).toBe(false);
    // céu aberto: tira o teto
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) for (let dy = 4; dy <= 6; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR);
    for (const [dx, dz] of [[1, 0], [2, 0], [3, 0], [-1, 0], [-2, 0]]) s.volume.set(x + dx, y, z + dz, T.AIR);
    expect(mushroomLightOk(s, x + 1, y, z)).toBe(false);
    expect(tickMushrooms(s, 1e6, seq(0, 0, 0.9, 0.5, 0.5), near)).toBe(false); // a céu aberto não espalha
  });
});
