import { creatureSpecs, hurtFarejador, KINDS, newFromSpec, type Farejador, type Kind } from './creature';
import { awardKill, bonusOf } from './progress';
import { arrowTargets, HEADSHOT_MULT, stepArrow } from './arrow';
import { Item, ITEM_NAMES, toolOf } from './items';
import type { TitanSession } from './session';
import { dropArrow, restDrop, wearHeldTool } from './actions';
import { FAUNA_KINDS, faunaLoot, hurtFauna } from './fauna';
import { grunhoAlive, grunhoDrops, hurtGrunho } from './grunho';

/**
 * Combate com os Farejadores de Duna (ADR 0069): o jogador golpeia o animal na mira (toque curto, alcance de 3 m, pausa de 0,6 s entre golpes). Dano pela arma na mão; a adaga é arma (desgasta −1), a
 * picareta serve mal (−2) e o punho vale 1. Abatido, o animal solta carne crua e placa no chão e **volta na toca depois de `RESPAWN_S` s de jogo ativo** (a pilha não some para sempre).
 * Números provisórios. Sem DOM, sem sorteio.
 */
export const ATTACK_REACH = 3;
export const ATTACK_COOLDOWN_S = 0.35; // combate rápido (ADR 0189): era 0,6 s da Wiki
/** Pausa entre golpes por ferramenta — **combate rápido (ADR 0189, adaptação do Orvalis; a Wiki do ADR 0170 é a base: 0,25/0,6/0,8/1/1/1,25 s)**: punho 0,2 s; espada, adaga e clava 0,35 s; picareta 0,5 s; pá e enxada de madeira 0,6 s; enxada de pedra 0,35 s; machado 0,8 s. */
export function attackCooldownOf(item: number | undefined | null): number {
  const t = toolOf(item);
  if (!t) return FIST_COOLDOWN_S;
  switch (t.kind) {
    case 'axe': return 0.8;
    case 'pick': return 0.5;
    case 'shovel': return 0.6;
    case 'hoe': return t.tier === 'wood' ? 0.6 : 0.35;
    default: return ATTACK_COOLDOWN_S; // espada, adaga e clava
  }
}
export const FIST_COOLDOWN_S = 0.2;

/**
 * Golpe pela carga e crítico (ADR 0188, Wiki): a barra de ataque enche em `cooldown` s; o progresso `p` (com meio tique de folga) multiplica o dano por 0,2 + 0,8·p². Crítico = +50% quando o jogador
 * está caindo (não corre, não está no chão, na água nem na escada) e `p` ≥ `CRIT_MIN_PROGRESS`.
 */
export const ATTACK_TICK_S = 0.05;
export const CRIT_MIN_PROGRESS = 0.848;
export const CRIT_MULT = 1.5;
/** Pausa mínima entre dois golpes de verdade (o resto é carga: bater antes da barra encher só enfraquece o golpe). */
export const MIN_STRIKE_GAP_S = 0.1;
export const attackProgress = (sinceS: number, cooldownS: number): number => Math.min(1, Math.max(0, (sinceS + ATTACK_TICK_S / 2) / cooldownS));
export const chargeFactor = (p: number): number => 0.2 + 0.8 * p * p;
/** Combo (ADR 0189): golpes seguidos dentro de `COMBO_WINDOW_S`; o `COMBO_HITS`º empurra `COMBO_KNOCK`× mais forte e zera a contagem. */
export const COMBO_WINDOW_S = 1.2, COMBO_HITS = 3, COMBO_KNOCK = 1.6;
export function comboStep(sinceLastS: number, prev: number): { combo: number; knock: number } {
  const n = sinceLastS <= COMBO_WINDOW_S ? prev + 1 : 1;
  return n >= COMBO_HITS ? { combo: 0, knock: COMBO_KNOCK } : { combo: n, knock: 1 };
}
export interface StrikeOpts { /** Dano absoluto (flecha, ADR 0190): ignora a arma na mão e o desgaste dela. */ damage?: number; ranged?: boolean; /** Força do recuo (combo); ausente = 1. */ knock?: number; /** Progresso da barra (0..1); ausente = cheio. */ progress?: number; /** Crítico declarado por quem bateu. */ crit?: boolean }
export interface FallState { vy: number; onGround: boolean; inLiquid: boolean; onLadder?: boolean; sprint: boolean }
export const isFallingStrike = (b: FallState): boolean => b.vy < 0 && !b.onGround && !b.inLiquid && !b.onLadder && !b.sprint;
/** Dano final de um golpe: arma × carga × (crítico, só com a barra quase cheia). */
export function strikeDamage(item: number | undefined | null, o: StrikeOpts = {}): { damage: number; crit: boolean } {
  const p = o.progress ?? 1, crit = !!o.crit && p >= CRIT_MIN_PROGRESS;
  return { damage: damageOf(item) * chargeFactor(p) * (crit ? CRIT_MULT : 1), crit };
}

/** Dano por golpe (pontos de vida do animal) por item na mão; sem arma = punho. */
export const FIST_DAMAGE = 1;
export const WEAPON_DAMAGE: Readonly<Record<number, number>> = { [Item.STONE_DAGGER]: 4, [Item.COPPER_DAGGER]: 6, [Item.STONE_PICK]: 2, [Item.COPPER_PICK]: 3,
  [Item.PICARETA_MADEIRA]: 2, [Item.PICARETA_PEDRA]: 3, [Item.MACHADO_MADEIRA]: 7, [Item.MACHADO_PEDRA]: 9, [Item.PA_MADEIRA]: 2.5, [Item.PA_PEDRA]: 3.5, [Item.ENXADA_MADEIRA]: 1, [Item.ENXADA_PEDRA]: 1, // Wiki (ADR 0170)
  [Item.PICARETA_COBRE]: 3, [Item.MACHADO_COBRE]: 9, [Item.PA_COBRE]: 3.5, [Item.ENXADA_COBRE]: 1, [Item.ESPADA_COBRE]: 5, // Wiki (ADR 0226): cobre
  [Item.PICARETA_OURO]: 2, [Item.MACHADO_OURO]: 7, [Item.PA_OURO]: 2.5, [Item.ENXADA_OURO]: 1, [Item.ESPADA_OURO]: 4, [Item.PICARETA_DIAMANTE]: 5, [Item.MACHADO_DIAMANTE]: 9, [Item.PA_DIAMANTE]: 5.5, [Item.ENXADA_DIAMANTE]: 1, [Item.ESPADA_DIAMANTE]: 7, // ouro e diamante (Wiki; pá de ouro 2,5 inferida)
  [Item.PICARETA_FERRO]: 4, [Item.MACHADO_FERRO]: 9, [Item.PA_FERRO]: 4.5, [Item.ENXADA_FERRO]: 1, [Item.ESPADA_FERRO]: 6, // e ferro
  [Item.ESPADA_MADEIRA]: 4, [Item.ESPADA_PEDRA]: 5, [Item.CLAVA_MADEIRA]: 5 }; // Orvalis (ADR 0112); espadas: dano da Java (ADR 0145, Fandom; a Wiki oficial não abriu na consulta)
export const damageOf = (item: number | undefined | null): number => (item ? WEAPON_DAMAGE[item] ?? FIST_DAMAGE : FIST_DAMAGE);
export { INVULN_S, invulnDamage, KNOCK_SPEED, KNOCK_UP, knockFrom } from './hit';
/** O que cada tamanho solta ao ser abatido: porções de carne crua e placas de carapaça. */
export const LOOT: Readonly<Record<Kind, { meat: number; plate: number }>> = { pequeno: { meat: 1, plate: 1 }, grande: { meat: 2, plate: 1 } };
/** Segundos de jogo ativo até o animal abatido voltar à toca. */
export const RESPAWN_S = 600;

export interface AttackResult { ok: boolean; crit?: boolean; damage: number; dead: boolean; broken: boolean; toolName?: string; loot?: { meat: number; plate: number }; msg?: string }

/** Golpe no animal `index` com o item da mão: desgasta a arma, tira vida e, se morreu, solta o espólio e agenda a volta. */
export function attackCreature(s: TitanSession, index: number, o: StrikeOpts = {}): AttackResult {
  const f = s.creatures[index];
  if (!f) return { ok: false, damage: 0, dead: false, broken: false };
  const { damage: raw, crit } = meleeStrike(s, o);
  const w = o.ranged ? { broken: false, name: undefined } : wearHeldTool(s, { type: 'attack' });
  const r = hurtFarejador(f, raw, s.body.x, s.body.z, o.knock), damage = r.dealt;
  if (!r.dead) return { ok: true, crit, damage, dead: false, broken: w.broken, toolName: w.name, msg: w.broken ? `${w.name} quebrou` : undefined };
  const loot = LOOT[f.kind];
  awardKill(s, 'farejador', KINDS[f.kind].name); // XP do abate (ADR 0239)
  s.creatures.splice(index, 1);
  s.respawn.set(f.id, RESPAWN_S);
  s.metaRev++;
  const base = `m:${f.id}:${Math.floor(f.clock * 10)}`; let n = 0;
  while (s.drops.has(`${base}:${n}:0`) || s.drops.has(`${base}:${n}:1`)) n++; // dois abates no mesmo instante não perdem o espólio
  restDrop(s, `${base}:${n}:0`, Item.RAW_MEAT, f.body.x, f.body.y, f.body.z, loot.meat);
  restDrop(s, `${base}:${n}:1`, Item.PLATE, f.body.x, f.body.y, f.body.z, loot.plate);
  return { ok: true, crit, damage, dead: true, broken: w.broken, toolName: w.name, loot, msg: `${KINDS[f.kind].name} abatido: ${loot.meat} ${loot.meat > 1 ? 'porções' : 'porção'} de carne e ${loot.plate} placa${w.broken ? `; ${w.name} quebrou` : ''}` };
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
export function attackFauna(s: TitanSession, index: number, o: StrikeOpts = {}): AttackResult {
  const f = s.fauna[index];
  if (!f) return { ok: false, damage: 0, dead: false, broken: false };
  const { damage: raw, crit } = meleeStrike(s, o);
  const w = o.ranged ? { broken: false, name: undefined } : wearHeldTool(s, { type: 'attack' });
  const r = hurtFauna(f, raw, s.body.x, s.body.z, o.knock), damage = r.dealt;
  const broke = w.broken ? `${w.name} quebrou` : undefined;
  if (!r.dead) return { ok: true, crit, damage, dead: false, broken: w.broken, toolName: w.name, msg: broke };
  s.fauna.splice(index, 1); s.metaRev++; // o abate vai ao save (ADR 0126)
  if (!f.baby) awardKill(s, f.kind, FAUNA_KINDS[f.kind].name); // XP do abate (ADR 0239); filhote não rende
  const loot = faunaLoot(f.kind, s.seed, Math.floor(f.clock * 10) + index * 7919, f.baby), base = `m:${f.id}`;
  let n = 0;
  while (loot.some((_, i) => s.drops.has(`${base}:${n}:${i}`))) n++; // o animal volta ao reabrir: um espólio antigo ainda no chão não apaga o novo
  loot.forEach((l, i) => restDrop(s, `${base}:${n}:${i}`, l.item, f.body.x, f.body.y, f.body.z, l.count));
  const txt = loot.map((l) => `${l.count} ${ITEM_NAMES[l.item]}`).join(', ');
  return { ok: true, crit, damage, dead: true, broken: w.broken, toolName: w.name, msg: `${FAUNA_KINDS[f.kind].name}${f.baby ? ' (filhote)' : ''} abatido${txt ? `: ${txt}` : ''}${broke ? `; ${broke}` : ''}` };
}

/**
 * Golpe do jogador num Grunho (ADR 0147): dano pela arma da mão (`damageOf`), desgaste como em todo golpe, e o goblin passa a perseguir quem bateu. Abatido, solta a Clava de Madeira com 25% de chance (ADR 0148) e
 * volta ao acampamento em `GRUNHO.respawnS`. `by` = id de quem bateu (na sala, o jogador; no aparelho, `null`).
 */
export function attackGrunho(s: TitanSession, index: number, by: string | null = null, o: StrikeOpts = {}): AttackResult {
  const g = s.grunhos[index];
  if (!g || !grunhoAlive(g)) return { ok: false, damage: 0, dead: false, broken: false };
  const { damage: raw, crit } = meleeStrike(s, o);
  const w = o.ranged ? { broken: false, name: undefined } : wearHeldTool(s, { type: 'attack' });
  const r = hurtGrunho(g, raw, by, s.body.x, s.body.z, o.knock), damage = r.dealt;
  const broke = w.broken ? `${w.name} quebrou` : undefined;
  if (!r.dead) return { ok: true, crit, damage, dead: false, broken: w.broken, toolName: w.name, msg: broke };
  awardKill(s, 'grunho', 'Grunho'); // XP do abate (ADR 0239)
  const loot = grunhoDrops(g, s.seed), base = `m:${g.id}`;
  let n = 0;
  while (s.drops.has(`${base}:${n}`)) n++; // o goblin volta: um espólio antigo ainda no chão não apaga o novo
  loot.forEach((l, i) => restDrop(s, `${base}:${n}:${i}`, l.item, g.body.x, g.body.y, g.body.z, l.count));
  const txt = loot.map((l) => `${l.count} ${ITEM_NAMES[l.item]}`).join(', ');
  return { ok: true, crit, damage, dead: true, broken: w.broken, toolName: w.name, msg: `Grunho abatido${txt ? `: ${txt}` : ''}${broke ? `; ${broke}` : ''}` };
}

/** Dano de um golpe: o dado em `o.damage` (flecha) vale como está; o corpo a corpo vem de `strikeDamage` × bônus de Força (ADR 0240). */
function meleeStrike(s: TitanSession, o: StrikeOpts): { damage: number; crit: boolean } {
  if (o.damage !== undefined) return { damage: o.damage, crit: !!o.crit };
  const r = strikeDamage(s.inventory.get(s.selected)?.item, o);
  return { damage: r.damage * bonusOf(s.hero).damageMult, crit: r.crit };
}

export interface ArrowHit { owner: string; damage: number; headshot: boolean; dead: boolean }
/**
 * Passa `dt` s para as flechas em voo (ADR 0190): cada uma anda, bate num bloco (some) ou num alvo (dano `a.dmg`, +50 % na cabeça, recuo fraco, abate com espólio como o golpe). `viewOf` devolve a visão de
 * quem atirou (na sala, a do jogador; no aparelho, a própria sessão). Devolve os acertos para o marcador de acerto.
 */
export function tickArrows(s: TitanSession, dt: number, viewOf: (owner: string) => TitanSession | null = () => s): ArrowHit[] {
  const hits: ArrowHit[] = [];
  s.arrows = s.arrows.filter((a) => {
    const r = stepArrow(a, dt, s.volume, arrowTargets(s));
    if (r.state === 'fly') return true;
    if (r.state === 'block') dropArrow(s, a.x, a.y, a.z); // errou e cravou: a flecha vira item solto recolhível (ADR 0192); a que acerta mob ou some pelo tempo não
    if (r.state === 'hit' && r.target) {
      const who = viewOf(a.owner) ?? s, dmg = a.dmg * (r.headshot ? HEADSHOT_MULT : 1), o: StrikeOpts = { damage: dmg, crit: !!r.headshot, ranged: true, knock: 0.5 };
      const res = r.target.kind === 'fauna' ? attackFauna(who, r.target.index, o) : r.target.kind === 'grunho' ? attackGrunho(who, r.target.index, a.owner, o) : attackCreature(who, r.target.index, o);
      if (res.ok) hits.push({ owner: a.owner, damage: res.damage, headshot: !!r.headshot, dead: res.dead });
    }
    return false;
  });
  return hits;
}
