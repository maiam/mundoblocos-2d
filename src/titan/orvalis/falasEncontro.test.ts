import { describe, expect, it } from 'vitest';
import { meetChatter } from '../npc';
import { goapBrief, meetReport, npcChatLine, npcGreetLine, type SpeechCtx } from '../npcSpeech';
import { MemoryTitanStorage } from '../save';
import { openSession } from '../session';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Cumprimento e conversa do meio-dia lendo o GOAP (ADR 0160). */
const open = () => openSession(new MemoryTitanStorage(), 128064, () => 1, orvalisGeneratorFor, COSTA_GENERATOR_VERSION, (s) => new CostaGenerator(s));
const plants = (o: Partial<Record<string, number>> = {}): Record<string, number> => ({ trigo: 6, cenoura: 6, batata: 6, beterraba: 6, ...o });
const animals = (o: Partial<Record<string, number>> = {}): Record<string, number> => ({ galinha: 6, porco: 6, vaca: 6, ovelha: 6, ...o });

describe('Falas de encontro lendo o GOAP', () => {
  it('o cumprimento junta a hora do dia ao resumo da lida', async () => {
    const s = await open(), [bento, amelia] = s.npcs;
    expect(npcGreetLine(s, bento)).toMatch(/^(Bom dia|Boa tarde|Boa noite)! (Falta|A horta)/);
    expect(npcGreetLine(s, amelia)).toMatch(/^(Bom dia|Boa tarde|Boa noite)! (Faltam|O cercado)/);
    bento.goal = { kind: 'guardar', sp: '' };
    expect(npcGreetLine(s, bento)).toMatch(/baú/); // no meio de uma ação, ela entra no cumprimento
  });

  it('o resumo cobre ação e meta; sem NPC do GOAP, nada', async () => {
    const s = await open(), [bento, amelia] = s.npcs, c = (o: Partial<SpeechCtx>): SpeechCtx => ({ plants: plants(), animals: animals(), target: 6, ...o });
    expect(goapBrief(bento, c({ act: { kind: 'plantar', sp: 'trigo' }, plants: plants({ trigo: 2 }) }))).toMatch(/trigo: 2 de 6/);
    expect(goapBrief(bento, c({}))).toMatch(/completa/);
    expect(goapBrief(amelia, c({ act: { kind: 'alimentar', sp: 'vaca' } }))).toMatch(/vacas/);
    expect(goapBrief(amelia, c({ animals: animals({ porco: 1 }) }))).toMatch(/Faltam porcos: 1 de 6/);
  });

  it('o relatório do meio-dia lista todas as espécies e chama o outro pelo nome', async () => {
    const s = await open(), [bento, amelia] = s.npcs;
    const r = meetReport(bento, { plants: plants({ batata: 4 }), animals: {}, target: 6 }, 'Amélia')!;
    expect(r).toMatch(/^Amélia, na horta:/); expect(r).toMatch(/batata 4/); expect(r).toMatch(/meta 6/); expect(r).toMatch(/Ainda falta/);
    expect(meetReport(amelia, { plants: {}, animals: animals(), target: 6 }, 'Bento')).toMatch(/Cercado completo/);
  });

  it('na conversa, rodadas pares usam a fala escrita e as ímpares o relatório; sem o outro, a escrita', async () => {
    const s = await open(), [bento, amelia] = s.npcs;
    for (const n of [bento, amelia]) { n.phase = 'meet'; n.clock = 0; }
    const line = (slot: number) => { const sp = slot % 2 ? amelia : bento; return { slot, round: Math.floor(slot / 2), speaker: sp, line: sp.def.chatter[0] }; };
    expect(npcChatLine(s, line(0))).toBe(bento.def.chatter[0]); // rodada 0: escrita
    expect(npcChatLine(s, line(2))).toMatch(/^Amélia, na horta/); // rodada 1 do Bento: relatório
    expect(npcChatLine(s, line(3))).toMatch(/^Bento, no cercado/);
    expect(meetChatter([bento, amelia])).not.toBeNull();
    amelia.phase = 'work'; // o outro foi embora: volta à fala escrita
    expect(npcChatLine(s, line(2))).toBe(bento.def.chatter[0]);
  });
});
