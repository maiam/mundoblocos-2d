import { describe, expect, it } from 'vitest';
import { cropKey } from '../crops';
import { npcLine } from '../npc';
import { goapLine, npcTalkLine, senseSpeech, type SpeechCtx } from '../npcSpeech';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Falas que leem o GOAP (ADR 0160). */
const open = () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const plants = (o: Partial<Record<string, number>> = {}): Record<string, number> => ({ trigo: 6, cenoura: 6, batata: 6, beterraba: 6, ...o });
const animals = (o: Partial<Record<string, number>> = {}): Record<string, number> => ({ galinha: 6, porco: 6, vaca: 6, ovelha: 6, ...o });

describe('Falas que leem o GOAP', () => {
  it('sente a lida: o Bento vê as plantas da horta e a Amélia, os animais dos cercados; outro NPC não tem o que ler', async () => {
    const s = await open(), [bento, amelia] = s.npcs;
    const b = senseSpeech(s, bento)!, a = senseSpeech(s, amelia)!;
    expect(b.target).toBe(6); expect(b.plants.cenoura).toBeGreaterThanOrEqual(6); expect(b.plants.trigo).toBe(0); expect(b.animals).toEqual({});
    expect(a.target).toBe(6); expect(a.animals.galinha).toBeGreaterThanOrEqual(2); expect(a.animals.porco).toBeGreaterThanOrEqual(2); expect(a.plants).toEqual({});
    s.crops.delete(cropKey(...([...s.crops.values()].map((c) => [c.x, c.y, c.z] as const)[0]))); // a leitura acompanha o mundo
    expect(senseSpeech(s, bento)!.plants.cenoura + senseSpeech(s, bento)!.plants.batata).toBeLessThan(b.plants.cenoura + b.plants.batata);
  });

  it('o Bento comenta a ação do momento com os números da meta', async () => {
    const s = await open(), bento = s.npcs[0];
    const ctx = (kind: string, sp: string, p = plants()): SpeechCtx => ({ act: { kind, sp }, plants: p, animals: {}, target: 6 });
    const plantar = goapLine(bento, ctx('plantar', 'trigo', plants({ trigo: 3 })), 1, 0)!; expect(plantar).toMatch(/trigo/); expect(plantar).toMatch(/3 de 6/);
    expect(goapLine(bento, ctx('colher', 'batata'), 1, 0)).toMatch(/batata/);
    expect(goapLine(bento, ctx('recolher', ''), 1, 0)).toBeTruthy(); expect(goapLine(bento, ctx('guardar', ''), 1, 0)).toMatch(/baú/); expect(goapLine(bento, ctx('pegar', 'trigo'), 1, 0)).toMatch(/baú|semente/i);
  });

  it('sem ação, o Bento fala da meta: a cultura mais atrasada, ou "6 de cada"', async () => {
    const s = await open(), bento = s.npcs[0], base = { plants: plants({ beterraba: 2 }), animals: {}, target: 6 };
    expect(goapLine(bento, base, 1, 0)).toMatch(/beterraba.*2 de 6/);
    expect(goapLine(bento, { ...base, plants: plants() }, 1, 0)).toMatch(/6 de cada/);
  });

  it('a Amélia fala da ração (com o plural certo), do baú e da meta', async () => {
    const s = await open(), am = s.npcs[1], ctx = (kind: string, sp: string, an = animals()): SpeechCtx => ({ act: { kind, sp }, plants: {}, animals: an, target: 6 });
    expect(goapLine(am, ctx('alimentar', 'vaca', animals({ vaca: 3 })), 1, 0)).toMatch(/3 de 6|3 vacas/);
    expect(goapLine(am, ctx('alimentar', 'galinha', animals({ galinha: 1 })), 1, 0)).toMatch(/1 galinha(?!s)|galinhas/);
    expect(goapLine(am, ctx('pegar', 'vaca'), 1, 0)).toMatch(/baú/);
    expect(goapLine(am, { plants: {}, animals: animals({ ovelha: 2 }), target: 6 }, 1, 0)).toMatch(/ovelhas.*2 de 6/);
    expect(goapLine(am, { plants: {}, animals: animals(), target: 6 }, 1, 0)).toMatch(/6 de cada/);
  });

  it('o toque usa a fala do GOAP nas conversas pares ou no meio de uma ação, e a de sempre nas outras; determinístico', async () => {
    const s = await open(), bento = s.npcs[0];
    expect(npcTalkLine(s, bento, 0)).toBe(npcTalkLine(s, bento, 0)); // sem ação: a meta, nas pares (trigo 0 de 6 → atrasado)
    expect(npcTalkLine(s, bento, 0)).toMatch(/Falta|6 de cada/); expect(npcTalkLine(s, bento, 1)).toBe(npcLine(bento, s.seed, 1)); // ímpar: a de sempre
    bento.goal = { kind: 'plantar', sp: 'beterraba' }; // espelho da sala (`WireNpc.g`)
    expect(npcTalkLine(s, bento, 1)).toMatch(/beterraba/); // no meio de uma ação, sempre a do GOAP
  });
});
