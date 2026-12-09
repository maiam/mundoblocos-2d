import { FARM_SPECIES, senseFarm } from './goapFarm';
import { FEED_SPECIES, senseFeed } from './goapFeed';
import { hash2 } from '../world/random';
import { npcGreeting, npcLine, type Npc } from './npc';
import type { TitanSession } from './session';

/**
 * Falas que leem o GOAP (ADR 0160): o Bento e a Amélia comentam o que estão fazendo (a ação do momento) e como vai a meta (quantas plantas ou animais de cada espécie, de `target`). Só leitura, sem DOM: usa os
 * mesmos sensores do GOAP (`senseFarm`, `senseFeed`) sobre o mundo que o aparelho já espelha (plantas e animais perto) e a ação vem de `fm.act` (servidor) ou `goal` (espelho da sala, `WireNpc.g`).
 * Sem ação nem meta a comentar devolve `null` e vale a fala de sempre (`npcLine`).
 */
const CROP: Record<string, string> = { trigo: 'trigo', cenoura: 'cenoura', batata: 'batata', beterraba: 'beterraba' };
const ANIMAL: Record<string, readonly [string, string]> = { galinha: ['galinha', 'galinhas'], porco: ['porco', 'porcos'], vaca: ['vaca', 'vacas'], ovelha: ['ovelha', 'ovelhas'] };
const animal = (k: string, n: number): string => ANIMAL[k]?.[n === 1 ? 0 : 1] ?? k;
const pick = <T>(list: readonly T[], seed: number, n: Npc, k: number, salt: number): T => list[Math.floor(hash2(seed, n.seed % 100000, k * 7 + salt) * list.length) % list.length];

export interface SpeechCtx { act?: { kind: string; sp: string }; plants: Record<string, number>; animals: Record<string, number>; target: number }
/** O que o NPC sabe da própria lida: a ação e as contagens por espécie (só quem tem `farm` ou `feed` na definição do mundo). */
export function senseSpeech(s: TitanSession, n: Npc): SpeechCtx | null {
  const spec = s.volume.gen.npcs?.find((x) => x.id === n.id);
  const act = n.fm?.act ?? n.goal;
  if (spec?.farm) { const f = senseFarm(s, n, spec.farm).facts; return { act, plants: Object.fromEntries(FARM_SPECIES.map((sp) => [sp, f[`p_${sp}`] ?? 0])), animals: {}, target: spec.farm.target }; }
  if (spec?.feed) { const f = senseFeed(s, n, spec.feed).facts; return { act, plants: {}, animals: Object.fromEntries(FEED_SPECIES.map((k) => [k, f[`n_${k}`] ?? 0])), target: spec.feed.target }; }
  return null;
}

/** A fala do GOAP, ou `null`. `k` é o contador de conversas (muda a variante); determinística pela semente. */
export function goapLine(n: Npc, c: SpeechCtx, seed: number, k: number): string | null {
  const t = c.target, a = c.act, sp = a?.sp ?? '';
  if (n.def.id === 'bento') {
    const have = c.plants[sp] ?? 0;
    if (a?.kind === 'plantar' && CROP[sp]) return pick([`Mais um broto de ${CROP[sp]} na terra: já são ${have} de ${t}. Súdito novo, coroa velha!`, `Plantando ${CROP[sp]}: ${have} de ${t}. O reino precisa de todos os seus brotos.`], seed, n, k, 1);
    if (a?.kind === 'colher' && CROP[sp]) return pick([`Esse ${CROP[sp]} estava no ponto. Colheita é coroação!`, `Quem deixa o ${CROP[sp]} passar do ponto trai a coroa. Hoje não.`], seed, n, k, 2);
    if (a?.kind === 'recolher') return pick(['Nada se perde no meu reino: o que cai, eu recolho.', 'Recolhendo a colheita do chão. Nem um grão sem coroa!'], seed, n, k, 3);
    if (a?.kind === 'guardar') return pick(['A sobra vai para o baú da casa. A Amélia vai gostar de saber.', 'Levando a sobra ao baú: ração para os animais da Amélia.'], seed, n, k, 4);
    if (a?.kind === 'pegar') return pick(['Faltou semente; vou buscar no baú.', 'Semente nova do baú: o reino não pode parar de plantar.'], seed, n, k, 5);
    const lowest = FARM_SPECIES.map((x) => [x, c.plants[x] ?? 0] as const).sort((p, q) => p[1] - q[1])[0];
    if (!lowest) return null;
    if (lowest[1] >= t) return `${t} de cada: trigo, cenoura, batata e beterraba. A corte está satisfeita!`;
    return `Falta ${CROP[lowest[0]]}: só ${lowest[1]} de ${t}. Os súditos dele estão atrasados.`;
  }
  if (n.def.id === 'amelia') {
    const have = c.animals[sp] ?? 0;
    if (a?.kind === 'alimentar' && ANIMAL[sp]) return pick([`Hora da ração: ${have} ${animal(sp, have)} no cercado, meta de ${t}.`, `Ração para as ${animal(sp, 2)}: são ${have} de ${t}. Quem come bem, cruza bem.`], seed, n, k, 6);
    if (a?.kind === 'pegar') return pick(['Fui buscar comida no baú; o Bento deixou sobra.', 'Sem ração na bolsa. Vou ao baú do Bento.'], seed, n, k, 7);
    const lowest = FEED_SPECIES.map((x) => [x, c.animals[x] ?? 0] as const).sort((p, q) => p[1] - q[1])[0];
    if (!lowest) return null;
    if (lowest[1] >= t) return `${t} de cada: galinhas, porcos, vacas e ovelhas. O cercado está completo!`;
    return `Faltam ${animal(lowest[0], 2)}: só ${lowest[1]} de ${t}. Vou dar mais ração.`;
  }
  return null;
}

/** A fala do toque: a do GOAP em conversas pares (ou sempre que ele está no meio de uma ação), a de sempre nas outras. */
export function npcTalkLine(s: TitanSession, n: Npc, k: number): string {
  const c = senseSpeech(s, n), g = c ? goapLine(n, c, s.seed, k) : null;
  return g && (c!.act || k % 2 === 0) ? g : npcLine(n, s.seed, k);
}

/** Resumo curto do que o NPC está fazendo (ou de como vai a meta quando não faz nada), para o cumprimento. `null` se não há o que dizer. */
export function goapBrief(n: Npc, c: SpeechCtx): string | null {
  const t = c.target, a = c.act, sp = a?.sp ?? '';
  if (n.def.id === 'bento') {
    if (a?.kind === 'plantar' && CROP[sp]) return `Estou plantando ${CROP[sp]}: ${c.plants[sp] ?? 0} de ${t}.`;
    if (a?.kind === 'colher' && CROP[sp]) return `Vou colher o ${CROP[sp]}.`;
    if (a?.kind === 'recolher') return 'Recolhendo a colheita do chão.';
    if (a?.kind === 'guardar') return 'Levando a sobra ao baú.';
    if (a?.kind === 'pegar') return 'Indo buscar semente no baú.';
    const low = FARM_SPECIES.map((x) => [x, c.plants[x] ?? 0] as const).sort((p, q) => p[1] - q[1])[0];
    return !low ? null : low[1] >= t ? `A horta está completa: ${t} de cada.` : `Falta ${CROP[low[0]]}: ${low[1]} de ${t}.`;
  }
  if (n.def.id === 'amelia') {
    if (a?.kind === 'alimentar' && ANIMAL[sp]) return `Dando ração às ${animal(sp, 2)}: ${c.animals[sp] ?? 0} de ${t}.`;
    if (a?.kind === 'pegar') return 'Indo buscar ração no baú.';
    const low = FEED_SPECIES.map((x) => [x, c.animals[x] ?? 0] as const).sort((p, q) => p[1] - q[1])[0];
    return !low ? null : low[1] >= t ? `O cercado está completo: ${t} de cada.` : `Faltam ${animal(low[0], 2)}: ${low[1]} de ${t}.`;
  }
  return null;
}

/** O cumprimento ao chegar perto: o de sempre pela hora do dia, mais o resumo do GOAP quando há. */
export function npcGreetLine(s: TitanSession, n: Npc): string {
  const c = senseSpeech(s, n), b = c ? goapBrief(n, c) : null, g = npcGreeting(s.time);
  return b ? `${g} ${b}` : g;
}

/** Relatório da conversa do meio-dia: o NPC conta ao outro como vão as contagens de cada espécie. `null` sem GOAP. */
export function meetReport(n: Npc, c: SpeechCtx, other: string): string | null {
  const t = c.target, list = (names: readonly string[], get: (k: string) => number, label: (k: string) => string): string => names.map((k) => `${label(k)} ${get(k)}`).join(', ');
  if (n.def.id === 'bento') {
    const done = FARM_SPECIES.every((x) => (c.plants[x] ?? 0) >= t);
    return `${other}, na horta: ${list(FARM_SPECIES, (k) => c.plants[k] ?? 0, (k) => CROP[k] ?? k)} (meta ${t}). ${done ? 'Está tudo completo!' : 'Ainda falta, mas a coroa não desiste.'}`;
  }
  if (n.def.id === 'amelia') {
    const done = FEED_SPECIES.every((x) => (c.animals[x] ?? 0) >= t);
    return `${other}, no cercado: ${list(FEED_SPECIES, (k) => c.animals[k] ?? 0, (k) => animal(k, 2))} (meta ${t}). ${done ? 'Cercado completo!' : 'Mais ração e logo nascem os filhotes.'}`;
  }
  return null;
}

/** A fala da conversa do meio-dia (`meetChatter`): nas rodadas ímpares o falante relata as contagens do GOAP ao outro; nas pares, a fala escrita. */
export function npcChatLine(s: TitanSession, chat: { slot: number; round: number; speaker: Npc; line: string }): string {
  if (chat.round % 2 === 0) return chat.line;
  const other = s.npcs.find((x) => x.id !== chat.speaker.id && (x.phase === 'meet' || (x.phase === 'talk' && x.prevPhase === 'meet')));
  const c = senseSpeech(s, chat.speaker), r = c && other ? meetReport(chat.speaker, c, other.def.name.split(" ")[0]) : null;
  return r ?? chat.line;
}
