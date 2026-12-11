import { feedFauna } from './fauna';
import { canPet, canTame, tryTame } from './critters';
import { FAUNA_KINDS } from './fauna';
import { Item } from './items';
import { maxDurability } from './wear';
import type { TitanSession } from './session';

/**
 * Alimentar a fauna de fazenda (ADR 0125): o toque curto num animal com a comida da espécie na mão **alimenta** em vez de golpear. Só gasta 1 unidade se a comida tem efeito (amor ou crescimento);
 * adulto em amor ou descansando não aceita e não gasta. Sem DOM.
 */
export interface FeedAction { ok: boolean; consumed: boolean; msg?: string }
export function feedFaunaFromSlot(s: TitanSession, index: number, owner = 'eu', roll: () => number = Math.random): FeedAction {
  const f = s.fauna[index], stack = s.inventory.get(s.selected);
  if (!f || !stack) return { ok: false, consumed: false };
  if (canTame(f, stack.item)) { // gato selvagem + salmão cru (ADR 0257): o peixe se gasta; doma com 1/3 de chance
    s.inventory.consume(s.selected); s.metaRev++;
    return tryTame(f, owner, roll()) ? { ok: true, consumed: true, msg: 'O gato agora é seu' } : { ok: true, consumed: true, msg: 'O gato come o peixe e desconfia' };
  }
  if (f.kind === 'gato' && !canPet(f, owner)) return { ok: false, consumed: false, msg: f.owner === undefined ? undefined : 'Esse gato tem dono' }; // só o dono cruza o gato (ADR 0259)
  const r = feedFauna(f, stack.item);
  const name = FAUNA_KINDS[f.kind].name;
  if (!r.ok) return { ok: false, consumed: false, msg: r.reason === 'love' ? `${name} já está em amor` : r.reason === 'rest' ? `${name} ainda descansa` : undefined };
  s.inventory.consume(s.selected); s.metaRev++; // o amor não vai ao save, mas o filhote que crescer mais rápido, sim
  return { ok: true, consumed: true, msg: r.effect === 'love' ? `${name} com vontade de cruzar` : `${name} (filhote) cresce mais rápido` };
}

/**
 * Ordenha (ADR 0208, Minecraft Wiki "Cow"): o balde de madeira **vazio** na vaca **adulta** vira Balde com Leite (sem limite de vezes; o filhote não dá leite). Gasta 1 uso do balde (32 usos,
 * como ao encher de água). Sem DOM.
 */
export const canMilk = (f: { kind: string; baby: boolean } | undefined, item: number | undefined): boolean => !!f && f.kind === 'vaca' && !f.baby && item === Item.BALDE_MADEIRA;
export function milkFaunaFromSlot(s: TitanSession, index: number): FeedAction {
  const f = s.fauna[index], stack = s.inventory.get(s.selected);
  if (!f || !stack || stack.item !== Item.BALDE_MADEIRA || f.kind !== 'vaca') return { ok: false, consumed: false };
  if (f.baby) return { ok: false, consumed: false, msg: 'O bezerro não dá leite' };
  s.inventory.replace(s.selected, Item.BALDE_MADEIRA_LEITE);
  s.metaRev++;
  if (maxDurability(stack.item) !== null && s.inventory.damage(s.selected, 1)?.broken) return { ok: true, consumed: true, msg: 'Balde de Madeira quebrou' };
  return { ok: true, consumed: true, msg: 'Balde com leite' };
}

/** Tocar no próprio gato domesticado: senta ou levanta (ADR 0257). */
export function petCat(s: TitanSession, index: number, owner = 'eu'): FeedAction {
  const f = s.fauna[index];
  if (!f || !canPet(f, owner)) return { ok: false, consumed: false };
  f.sit = !f.sit; s.metaRev++;
  return { ok: true, consumed: false, msg: f.sit ? 'O gato sentou' : 'O gato levantou' };
}
