import { creatureSpecs, hurtFarejador, KINDS, newFromSpec, type Farejador, type Kind } from './creature';
import { Item, ITEM_NAMES, toolOf } from './items';
import type { TitanSession } from './session';
import { restDrop, wearHeldTool } from './actions';
import { FAUNA_KINDS, faunaLoot, hurtFauna } from './fauna';
import { grunhoAlive, grunhoDrops, hurtGrunho } from './grunho';

/**
 * Combate com os Farejadores de Duna (ADR 0069): o jogador golpeia o animal na mira (toque curto, alcance de 3 m, pausa de 0,6 s entre golpes). Dano pela arma na mão; a adaga é arma (desgasta −1), a
 * picareta serve mal (−2) e o punho vale 1. Abatido, o animal solta carne crua e placa no chão e **volta na toca depois de `RESPAWN_S` s de jogo ativo** (a pilha não some para sempre).
 * Números provisórios. Sem DOM, sem sorteio.
 */
export const ATTACK_REACH = 3;
export const ATTACK_COOLDOWN_S = 0.6;
/** Pausa entre golpes por ferramenta (Wiki, ADR 0170: 20 ÷ velocidade de ataque ticks): punho 0,25 s; espada e adaga 0,6 s; picareta 0,8 s; pá 1 s; enxada 1 s de madeira e 0,5 s de pedra; machado 1,25 s. */
export function attackCooldownOf(item: number | undefined | null): number {
  const t = toolOf(item);
  if (!t) return FIST_COOLDOWN_S;
  switch (t.kind) {
    case 'axe': return 1.25;
    case 'pick': return 0.8;
    case 'shovel': return 1;
    case 'hoe': return t.tier === 'wood' ? 1 : 0.5;
    default: return ATTACK_COOLDOWN_S; // espada, adaga e clava
  }
}
export const FIST_COOLDOWN_S = 0.25;
/** Dano por golpe (pontos de vida do animal) por item na mão; sem arma = punho. */
export const FIST_DAMAGE = 1;
export const WEAPON_DAMAGE: Readonly<Record<number, number>> = { [Item.STONE_DAGGER]: 4, [Item.COPPER_DAGGER]: 6, [Item.STONE_PICK]: 2, [Item.COPPER_PICK]: 3,
  [Item.PICARETA_MADEIRA]: 2, [Item.PICARETA_PEDRA]: 3, [Item.MACHADO_MADEIRA]: 7, [Item.MACHADO_PEDRA]: 9, [Item.PA_MADEIRA]: 2.5, [Item.PA_PEDRA]: 3.5, [Item.ENXADA_MADEIRA]: 1, [Item.ENXADA_PEDRA]: 1, // Wiki (ADR 0170)
  [Item.ESPADA_MADEIRA]: 4, [Item.ESPADA_PEDRA]: 5, [Item.CLAVA_MADEIRA]: 5 }; // Orvalis (ADR 0112); espadas: dano da Java (ADR 0145, Fandom; a Wiki oficial não abriu na consulta)
export const damageOf = (item: number | undefined | null): number => (item ? WEAPON_DAMAGE[item] ?? FIST_DAMAGE : FIST_DAMAGE);
/** O que cada tamanho solta ao ser abatido: porções de carne crua e placas de carapaça. */
export const LOOT: Readonly<Record<Kind, { meat: number; plate: number }>> = { pequeno: { meat: 1, plate: 1 }, grande: { meat: 2, plate: 1 } };
/** Segundos de jogo ativo até o animal abatido voltar à toca. */
export const RESPAWN_S = 600;

export interface AttackResult { ok: boolean; damage: number; dead: boolean; broken: boolean; toolName?: string; loot?: { meat: number; plate: number }; msg?: string }

/** Golpe no animal `index` com o item da mão: desgasta a arma, tira vida e, se morreu, solta o espólio e agenda a volta. */
export function attackCreature(s: TitanSession, index: number): AttackResult {
  const f = s.creatures[index];
  if (!f) return { ok: false, damage: 0, dead: false, broken: false };
  const damage = damageOf(s.inventory.get(s.selected)?.item);
  const w = wearHeldTool(s, { type: 'attack' });
  const r = hurtFarejador(f, damage);
  if (!r.dead) return { ok: true, damage, dead: false, broken: w.broken, toolName: w.name, msg: w.broken ? `${w.name} quebrou` : undefined };
  const loot = LOOT[f.kind];
  s.creatures.splice(index, 1);
  s.respawn.set(f.id, RESPAWN_S);
  s.metaRev++;
  const base = `m:${f.id}:${Math.floor(f.clock * 10)}`; let n = 0;
  while (s.drops.has(`${base}:${n}:0`) || s.drops.has(`${base}:${n}:1`)) n++; // dois abates no mesmo instante não perdem o espólio
  restDrop(s, `${base}:${n}:0`, Item.RAW_MEAT, f.body.x, f.body.y, f.body.z, loot.meat);
  restDrop(s, `${base}:${n}:1`, Item.PLATE, f.body.x, f.body.y, f.body.z, loot.plate);
  return { ok: true, damage, dead: true, broken: w.broken, toolName: w.name, loot, msg: `${KINDS[f.kind].name} abatido: ${loot.meat} ${loot.meat > 1 ? 'porções' : 'porção'} de carne e ${loot.plate} placa${w.broken ? `; ${w.name} quebrou` : ''}` };
}

/** Passa `dt` s de jogo ativo para as voltas dos animais abatidos; devolve os que voltaram à toca (na lista da sessão). */
export function tickRespawn(s: TitanSession, dt: number): Farejador[] {
  const back: Farejador[] = [];
  const gen = s.volume.gen;
  for (const [id, left] of [...s.respawn]) {
    const rest = left - dt;
    if (rest > 0) { s.respawn.set(id, rest); continue; }
    s.respawn.delete(id);
    const sp = creatureSpecs(gen).find((c) => c.id === id);
    if (sp && !s.creatures.some((c) => c.id === id)) { const f = newFromSpec(sp, gen.seed); s.creatures.push(f); back.push(f); }
    s.metaRev++;
  }
  return back;
}

/**
 * Golpe na fauna de fazenda (ADR 0124): mesma arma, dano e desgaste do golpe no Farejador; o animal ferido foge de onde veio o golpe. Abatido, solta o espólio da Wiki no chão e **não volta** (sem
 * geração contínua; a seed o traz de novo ao reabrir o mundo).
 */
export function attackFauna(s: TitanSession, index: number): AttackResult {
  const f = s.fauna[index];
  if (!f) return { ok: false, damage: 0, dead: false, broken: false };
  const damage = damageOf(s.inventory.get(s.selected)?.item);
  const w = wearHeldTool(s, { type: 'attack' });
  const r = hurtFauna(f, damage, s.body.x, s.body.z);
  const broke = w.broken ? `${w.name} quebrou` : undefined;
  if (!r.dead) return { ok: true, damage, dead: false, broken: w.broken, toolName: w.name, msg: broke };
  s.fauna.splice(index, 1); s.metaRev++; // o abate vai ao save (ADR 0126)
  const loot = faunaLoot(f.kind, s.seed, Math.floor(f.clock * 10) + index * 7919, f.baby), base = `m:${f.id}`;
  let n = 0;
  while (loot.some((_, i) => s.drops.has(`${base}:${n}:${i}`))) n++; // o animal volta ao reabrir: um espólio antigo ainda no chão não apaga o novo
  loot.forEach((l, i) => restDrop(s, `${base}:${n}:${i}`, l.item, f.body.x, f.body.y, f.body.z, l.count));
  const txt = loot.map((l) => `${l.count} ${ITEM_NAMES[l.item]}`).join(', ');
  return { ok: true, damage, dead: true, broken: w.broken, toolName: w.name, msg: `${FAUNA_KINDS[f.kind].name}${f.baby ? ' (filhote)' : ''} abatido${txt ? `: ${txt}` : ''}${broke ? `; ${broke}` : ''}` };
}

/**
 * Golpe do jogador num Grunho (ADR 0147): dano pela arma da mão (`damageOf`), desgaste como em todo golpe, e o goblin passa a perseguir quem bateu. Abatido, solta a Clava de Madeira com 25% de chance (ADR 0148) e
 * volta ao acampamento em `GRUNHO.respawnS`. `by` = id de quem bateu (na sala, o jogador; no aparelho, `null`).
 */
export function attackGrunho(s: TitanSession, index: number, by: string | null = null): AttackResult {
  const g = s.grunhos[index];
  if (!g || !grunhoAlive(g)) return { ok: false, damage: 0, dead: false, broken: false };
  const damage = damageOf(s.inventory.get(s.selected)?.item);
  const w = wearHeldTool(s, { type: 'attack' });
  const r = hurtGrunho(g, damage, by);
  const broke = w.broken ? `${w.name} quebrou` : undefined;
  if (!r.dead) return { ok: true, damage, dead: false, broken: w.broken, toolName: w.name, msg: broke };
  const loot = grunhoDrops(g, s.seed), base = `m:${g.id}`;
  let n = 0;
  while (s.drops.has(`${base}:${n}`)) n++; // o goblin volta: um espólio antigo ainda no chão não apaga o novo
  loot.forEach((l, i) => restDrop(s, `${base}:${n}:${i}`, l.item, g.body.x, g.body.y, g.body.z, l.count));
  const txt = loot.map((l) => `${l.count} ${ITEM_NAMES[l.item]}`).join(', ');
  return { ok: true, damage, dead: true, broken: w.broken, toolName: w.name, msg: `Grunho abatido${txt ? `: ${txt}` : ''}${broke ? `; ${broke}` : ''}` };
}
