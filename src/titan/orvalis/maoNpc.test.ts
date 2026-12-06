import { describe, expect, it } from 'vitest';
import ameliaModelos from '../../render/art/amelia-modelos.json';
import bentoModelos from '../../render/art/bento-modelos.json';
import { spriteMesh, type GrunhoModels, type GrunhoSprite } from '../../render/grunhoView';
import { TITAN_PROTOCOL_VERSION } from '../../net/titan/protocol';
import { TitanRoom } from '../../net/titan/room';
import { farmHeld } from '../goapFarm';
import { feedHeld } from '../goapFeed';
import { Item } from '../items';
import { newNpc, npcPose, type FarmAct } from '../npc';

/** Objeto na mão dos NPCs (ADR 0160, Fase 5). */
const hands = (m: unknown, key: string): GrunhoSprite[] => (m as GrunhoModels).mobs[key].parts.filter((p) => p.sprite?.hand).map((p) => p.sprite!);
const npc = (def: string) => newNpc({ id: `npc:${def}`, def, x: 0, y: 71, z: 0, route: [{ x: 0, z: 0, faceX: 1, faceZ: 0, workS: 1 }] }, 1);
const act = (kind: FarmAct['kind'], sp: string, phase: FarmAct['phase'] = 'fazer'): FarmAct => ({ kind, sp, tx: 0, tz: 0, t: 0, phase });

describe('Objeto na mão: modelos', () => {
  it('cada objeto de mão tem máscara, cabe no atlas e vira malha; só a mão direita os leva', () => {
    for (const [m, key, items] of [[bentoModelos, 'bento', [77, 78, 79, 80, 81, 100, 101]], [ameliaModelos, 'amelia', [78, 79, 80, 81, 100, 101, 102, 103]]] as const) {
      const hs = hands(m, key), models = m as unknown as GrunhoModels;
      expect(hs.map((s) => s.item)).toEqual(items);
      for (const s of hs) { expect(s.rectPx[0] + s.rectPx[2]).toBeLessThanOrEqual(models.textureSize[0]); expect(s.rectPx[1] + s.rectPx[3]).toBeLessThanOrEqual(models.textureSize[1]); expect(spriteMesh(s, models.textureSize).idx.length).toBeGreaterThan(0); }
      for (const p of models.mobs[key].parts.filter((q) => q.sprite?.hand)) expect(p.parent).toBe('braco_d');
      expect(new Set(hs.map((s) => s.rectPx.join())).size).toBe(hs.length); // cada ícone no seu lugar do atlas
    }
  });
});

describe('Objeto na mão: pose e GOAP', () => {
  it('padrão: o Bento leva a enxada, a Amélia nada; dormindo, ninguém leva nada', () => {
    expect(npcPose(npc('bento'), false).held).toBe(Item.ENXADA_PEDRA); expect(npcPose(npc('amelia'), false).held).toBeNull();
    const b = npc('bento'); b.phase = 'sleep'; expect(npcPose(b, false).held).toBeNull();
    const c = npc('bento'); c.held = Item.SEMENTE_TRIGO; expect(npcPose(c, false).held).toBe(Item.SEMENTE_TRIGO); c.held = null; expect(npcPose(c, false).held).toBeNull();
  });

  it('Bento: planta com a semente da cultura, colhe com a enxada, recolhe o produto e leva a maior sobra ao baú', () => {
    const b = npc('bento');
    expect(farmHeld(b)).toBeUndefined();
    b.fm = { mind: null, act: act('plantar', 'trigo'), idle: 0 }; expect(farmHeld(b)).toBe(Item.SEMENTE_TRIGO);
    b.fm.act = act('plantar', 'cenoura'); expect(farmHeld(b)).toBe(Item.CENOURA);
    b.fm.act = act('plantar', 'beterraba'); expect(farmHeld(b)).toBe(Item.SEMENTE_BETERRABA);
    b.fm.act = act('colher', 'trigo'); expect(farmHeld(b)).toBeUndefined(); // a enxada (o padrão)
    b.fm.act = act('recolher', 'batata', 'ir'); expect(farmHeld(b)).toBeUndefined(); b.fm.act = act('recolher', 'batata'); expect(farmHeld(b)).toBe(Item.BATATA);
    b.bag.add(Item.TRIGO, 9); b.bag.add(Item.BETERRABA, 3); b.fm.act = act('guardar', ''); expect(farmHeld(b)).toBe(Item.TRIGO);
    b.fm.act = act('pegar', 'trigo', 'ir'); expect(farmHeld(b)).toBeUndefined(); b.fm.act = act('pegar', 'trigo', 'voltar'); expect(farmHeld(b)).toBe(Item.SEMENTE_TRIGO);
  });

  it('Amélia: leva a comida da espécie que vai jogar; sem comida ou indo ao baú, nada', () => {
    const a = npc('amelia');
    expect(feedHeld(a)).toBeUndefined();
    a.fm = { mind: null, act: act('alimentar', 'vaca'), idle: 0 }; expect(feedHeld(a)).toBe(Item.TRIGO);
    a.fm.act = act('alimentar', 'porco'); expect(feedHeld(a)).toBe(Item.CENOURA);
    a.fm.act = act('alimentar', 'galinha'); expect(feedHeld(a)).toBe(Item.SEMENTE_TRIGO);
    a.fm.act = act('pegar', 'vaca', 'ir'); expect(feedHeld(a)).toBeUndefined(); a.fm.act = act('pegar', 'vaca', 'voltar'); expect(feedHeld(a)).toBe(Item.TRIGO);
    for (let i = 0; i < 36; i++) while (a.bag.get(i)) a.bag.take(i);
    a.fm.act = act('alimentar', 'vaca'); expect(feedHeld(a)).toBeUndefined();
  });
});

describe('Objeto na mão: rede', () => {
  it('a sala manda `h` quando o GOAP escolhe o objeto (ausente = o padrão da definição)', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.25, 'orvalis', 'costa'), bento = r.world.npcs[0];
    r.join({ t: 'hello', v: TITAN_PROTOCOL_VERSION, name: 'Ana', room: 102 });
    expect(r['wireNpc'](bento).h).toBeUndefined(); // sem ação, vale o padrão da definição
    bento.fm = { mind: null, act: act('plantar', 'trigo'), idle: 0 }; expect(r['wireNpc'](bento).h).toBe(Item.SEMENTE_TRIGO);
    bento.fm.act = act('colher', 'trigo'); expect(r['wireNpc'](bento).h).toBeUndefined(); // colher usa a enxada, o padrão
  });
});
