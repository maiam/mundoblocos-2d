import { describe, expect, it } from 'vitest';
import { ARROW_GRAVITY, ARROW_LIFE_S, ARROW_MAX_DAMAGE, ARROW_MAX_SPEED, arrowTargets, bowPower, bowProgress, newArrow, stepArrow } from './arrow';
import { tickArrows } from './combat';
import { shootBow } from './actions';
import { HOTBAR, BAG } from './inventory';
import { isBow, isItem, isTool, Item, ITEM_NAMES, maxStack, toolOf } from './items';
import { newFauna } from './fauna';
import { newGrunho } from './grunho';
import { recipeById } from './recipes';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { maxDurability } from './wear';
import { parseTitanAction, TITAN_PROTOCOL_VERSION } from '../net/titan/protocol';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './orvalis/generator';

/** Arco e flechas do Orvalis (ADR 0190). */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));
type S = Awaited<ReturnType<typeof open>>;
const hold = (s: S, item: number): void => { s.inventory.add(item, 1); const i = [...Array(HOTBAR + BAG).keys()].find((k) => s.inventory.get(k)?.item === item)!; s.selected = i; };
const FWD = { x: 1, y: 0, z: 0 };

describe('arco e flechas (ADR 0190)', () => {
  it('itens 188/189, arco é ferramenta de durabilidade 385 e flecha empilha', () => {
    expect(Item.ARCO).toBe(188); expect(Item.FLECHA).toBe(189); expect(isItem(188) && isItem(189) && !isItem(192)).toBe(true);
    expect(ITEM_NAMES[188]).toBe('Arco de Madeira'); expect(ITEM_NAMES[189]).toBe('Flecha');
    expect(isTool(188)).toBe(true); expect(toolOf(188)).toEqual({ kind: 'bow', tier: 'wood' }); expect(isBow(188) && !isBow(189)).toBe(true);
    expect(maxDurability(188)).toBe(385); expect(maxStack(188)).toBe(1); expect(maxStack(189)).toBeGreaterThan(1);
  });
  it('receitas do Orvalis na Mesa de Carpintaria', () => {
    const a = recipeById('arco-madeira')!, f = recipeById('flecha')!;
    expect(a.world).toBe('orvalis'); expect(a.station).toBe('workbench'); expect(a.result).toEqual({ item: Item.ARCO, count: 1 });
    expect(f.world).toBe('orvalis'); expect(f.result).toEqual({ item: Item.FLECHA, count: 4 });
  });
  it('força da Wiki: (p² + 2p) / 3, carga em 1 s e mínimo de 0,15', () => {
    expect(bowPower(1)).toBe(1); expect(bowPower(0)).toBe(0); expect(bowPower(0.5)).toBeCloseTo(0.4167, 3);
    expect(bowProgress(0.5)).toBe(0.5); expect(bowProgress(9)).toBe(1); expect(bowProgress(-1)).toBe(0);
  });
  it('flecha nova leva a velocidade e o dano pela força', () => {
    const a = newArrow('a', 'eu', 0, 70, 0, 2, 0, 0, 1);
    expect(a.vx).toBeCloseTo(ARROW_MAX_SPEED); expect(a.dmg).toBe(ARROW_MAX_DAMAGE);
    const b = newArrow('b', 'eu', 0, 70, 0, 0, 3, 0, 0.5); expect(b.vy).toBeCloseTo(ARROW_MAX_SPEED / 2); expect(b.dmg).toBe(ARROW_MAX_DAMAGE / 2);
  });
  it('gravidade puxa a flecha para baixo e ela some depois do tempo de vida', async () => {
    const s = await open(), a = newArrow('a', 'eu', 0, 200, 0, 1, 0, 0, 1);
    expect(stepArrow(a, 0.1, s.volume, []).state).toBe('fly'); expect(a.vy).toBeCloseTo(-ARROW_GRAVITY * 0.1);
    a.age = ARROW_LIFE_S; expect(stepArrow(a, 0.1, s.volume, []).state).toBe('gone');
  });
  it('bate num bloco sólido e acerta alvo; cabeça rende headshot', async () => {
    const s = await open(), x = Math.floor(s.body.x) + 20, z = Math.floor(s.body.z), y = 150;
    s.volume.set(x + 5, y, z, 1);
    const wall = newArrow('w', 'eu', x, y + 0.5, z + 0.5, 1, 0, 0, 1); wall.vy = 0;
    expect(stepArrow(wall, 0.2, s.volume, []).state).toBe('block');
    const box = { x0: x + 3, y0: y, z0: z, x1: x + 4, y1: y + 2, z1: z + 1 }, tg = [{ kind: 'fauna' as const, index: 0, box }];
    const body = newArrow('b', 'eu', x, y + 0.5, z + 0.5, 1, 0, 0, 1); body.vy = 0;
    const r1 = stepArrow(body, 0.1, s.volume, tg); expect(r1.state).toBe('hit'); expect(r1.headshot).toBe(false);
    const head = newArrow('h', 'eu', x, y + 1.8, z + 0.5, 1, 0, 0, 1); head.vy = 0;
    const r2 = stepArrow(head, 0.1, s.volume, tg); expect(r2.state).toBe('hit'); expect(r2.headshot).toBe(true);
  });
  it('tickArrows fere o animal, remove a flecha e devolve o acerto', async () => {
    const s = await open(); s.fauna.length = 0; s.grunhos.length = 0; s.creatures.length = 0;
    const y = 150, x = Math.floor(s.body.x) + 10, z = Math.floor(s.body.z);
    const f = newFauna({ id: 'f', kind: 'vaca', x, y, z }, 42); s.fauna.push(f); const hp = f.hp;
    expect(arrowTargets(s)).toHaveLength(1);
    const a = newArrow('a', 'eu', x - 4, f.body.y + 0.6, f.body.z, 1, 0, 0, 1); a.vy = 0; s.arrows.push(a);
    const hits = tickArrows(s, 0.2);
    expect(hits).toHaveLength(1); expect(hits[0]!.damage).toBeGreaterThan(0); expect(s.arrows).toHaveLength(0); expect(f.hp).toBeLessThan(hp);
  });
  it('tickArrows acerta o Grunho', async () => {
    const s = await open(); s.fauna.length = 0; s.grunhos.length = 0; s.creatures.length = 0;
    const g = newGrunho({ id: 'g', x: Math.floor(s.body.x) + 10, y: 150, z: Math.floor(s.body.z), campX: 0, campZ: 0 }, 42); s.grunhos.push(g); const hp = g.hp;
    const a = newArrow('a', 'eu', g.body.x - 4, g.body.y + 0.8, g.body.z, 1, 0, 0, 1); a.vy = 0; s.arrows.push(a);
    expect(tickArrows(s, 0.2)).toHaveLength(1); expect(g.hp).toBeLessThan(hp);
  });
  it('shootBow exige arco na mão, carga mínima e flecha; gasta 1 flecha e 1 de durabilidade', async () => {
    const s = await open();
    expect(shootBow(s, FWD, 1, 'eu', 'a1').ok).toBe(false); // sem arco
    hold(s, Item.ARCO);
    expect(shootBow(s, FWD, 1, 'eu', 'a1')).toEqual({ ok: false, msg: 'Sem flechas' });
    s.inventory.add(Item.FLECHA, 3);
    expect(shootBow(s, FWD, 0.05, 'eu', 'a1').ok).toBe(false); // pouca carga
    expect(s.inventory.total(Item.FLECHA)).toBe(3); expect(s.arrows).toHaveLength(0);
    expect(shootBow(s, FWD, 1, 'eu', 'a1').ok).toBe(true);
    expect(s.inventory.total(Item.FLECHA)).toBe(2); expect(s.arrows).toHaveLength(1);
    expect(s.arrows[0]!.dmg).toBe(ARROW_MAX_DAMAGE); expect(s.inventory.get(s.selected)!.wear).toBe(1);
  });
  it('protocolo 15: ação shoot é validada', () => {
    expect(TITAN_PROTOCOL_VERSION).toBe(15);
    expect(parseTitanAction({ k: 'shoot', dx: 1, dy: 0, dz: 0 })).toEqual({ k: 'shoot', dx: 1, dy: 0, dz: 0 });
    expect(parseTitanAction({ k: 'shoot', dx: 'x', dy: 0, dz: 0 })).toBeNull();
    expect(parseTitanAction({ k: 'shoot', dx: 9, dy: 0, dz: 0 })).toBeNull();
    expect(parseTitanAction({ k: 'shoot', dx: NaN, dy: 0, dz: 0 })).toBeNull();
  });
});
