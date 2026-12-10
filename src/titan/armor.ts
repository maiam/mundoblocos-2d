import { Item } from './items';

/**
 * Armadura do Orvalis (ADR 0231), pelos valores da Minecraft Wiki (Java): quatro peças (capacete, peitoral, calças, botas) de cobre, ferro, ouro e diamante.
 * Puro, sem DOM. Os espaços de armadura são os índices 51–54 do `Inventory` (`ARMOR_START`; depois da saída virtual da grade da mesa, 50), assim o save, a sala e a morte já os tratam.
 * Quem reduz o dano é `applyArmor` (jogo solo em `takeHit`, sala ao mandar `hurt`); queda, afogamento e fome não passam por aqui.
 */
export const ARMOR_START = 51;
export const ARMOR_SLOTS = 4;
export const ARMOR_END = ARMOR_START + ARMOR_SLOTS; // exclusivo
/** 0 capacete, 1 peitoral, 2 calças, 3 botas. */
export type ArmorPiece = 0 | 1 | 2 | 3;
export const PIECE_NAMES = ['Capacete', 'Peitoral', 'Calças', 'Botas'] as const;

export interface ArmorDef { piece: ArmorPiece; points: number; toughness: number }
// pontos por peça (Wiki): cobre 2/4/3/1 (a página traz 5 ou 3 para as calças; adotado 3), ferro 2/6/5/2, ouro 2/5/3/1, diamante 3/8/6/3 com robustez 2
const SETS: ReadonlyArray<{ first: number; points: readonly [number, number, number, number]; toughness: number }> = [
  { first: Item.CAPACETE_COBRE, points: [2, 4, 3, 1], toughness: 0 },
  { first: Item.CAPACETE_FERRO, points: [2, 6, 5, 2], toughness: 0 },
  { first: Item.CAPACETE_OURO, points: [2, 5, 3, 1], toughness: 0 },
  { first: Item.CAPACETE_DIAMANTE, points: [3, 8, 6, 3], toughness: 2 },
];
export const ARMOR: Readonly<Record<number, ArmorDef>> = Object.fromEntries(
  SETS.flatMap((s) => ([0, 1, 2, 3] as const).map((p) => [s.first + p, { piece: p, points: s.points[p], toughness: s.toughness }])),
);
/** Durabilidade por peça: multiplicador do material × (11, 16, 15, 13) — cobre 11, ferro 15, ouro 7, diamante 33 (Wiki). */
const PIECE_DUR = [11, 16, 15, 13] as const;
const MAT_DUR = [11, 15, 7, 33] as const;
export const ARMOR_DURABILITY: Readonly<Record<number, number>> = Object.fromEntries(
  SETS.flatMap((s, m) => ([0, 1, 2, 3] as const).map((p) => [s.first + p, PIECE_DUR[p] * MAT_DUR[m]!])),
);

export const isArmor = (item: number | undefined | null): boolean => item !== undefined && item !== null && item in ARMOR;
export const armorPieceOf = (item: number | undefined | null): ArmorPiece | null => (isArmor(item) ? ARMOR[item as number]!.piece : null);
/** Espaço de armadura que recebe a peça (ou -1). */
export const armorSlotFor = (item: number | undefined | null): number => { const p = armorPieceOf(item); return p === null ? -1 : ARMOR_START + p; };
export const isArmorSlot = (i: number): boolean => i >= ARMOR_START && i < ARMOR_END;

/** Dano depois da armadura (Wiki): redução = min(20, max(PA/5, PA − 4·dano/(min(robustez, 20) + 8))) / 25; `points` limitado a 30 (a redução máxima é 80 %). */
export function reducedDamage(damage: number, points: number, toughness: number): number {
  if (!(damage > 0)) return 0;
  const ap = Math.min(30, Math.max(0, points)), t = Math.min(20, Math.max(0, toughness));
  const r = Math.min(20, Math.max(ap / 5, ap - (4 * damage) / (t + 8)));
  return damage * (1 - r / 25);
}

/** O mínimo de que `applyArmor` precisa de um inventário (assim o módulo não importa `Inventory`). */
export interface ArmorHost { get(slot: number): { item: number } | null; damage(slot: number, points: number): { broken: boolean; left: number } | null }

/** Soma dos pontos e da robustez do que está vestido. */
export function armorTotals(inv: Pick<ArmorHost, 'get'>): { points: number; toughness: number } {
  let points = 0, toughness = 0;
  for (let i = ARMOR_START; i < ARMOR_END; i++) { const d = ARMOR[inv.get(i)?.item ?? -1]; if (d) { points += d.points; toughness += d.toughness; } }
  return { points, toughness };
}

/**
 * Golpe de `damage` em quem veste `inv`: devolve o dano final e desgasta cada peça vestida em ⌊dano ÷ 4⌋ (no mínimo 1), com o dano **antes** da redução (Wiki). Sem armadura devolve o mesmo dano e não mexe em nada.
 * `broken` lista as peças que quebraram.
 */
export function applyArmor(inv: ArmorHost, damage: number): { damage: number; broken: number[] } {
  const { points, toughness } = armorTotals(inv);
  const broken: number[] = [];
  if (points <= 0 || !(damage > 0)) return { damage, broken };
  const wear = Math.max(1, Math.floor(damage / 4));
  for (let i = ARMOR_START; i < ARMOR_END; i++) { const c = inv.get(i); if (c && c.item in ARMOR) { const r = inv.damage(i, wear); if (r?.broken) broken.push(c.item); } }
  return { damage: reducedDamage(damage, points, toughness), broken };
}
