import { MAX_HEALTH } from './vitals';
import { T } from './voxel';

/**
 * Experiência, nível e ficha do personagem (ADR 0239). Regra original do Orvalis (não é da Wiki; aprovada pelo dono): puro, sem DOM e sem `Math.random()`.
 * Ganhar XP é fazer coisas do jogo — abater, minerar, colher, pescar — e passa sempre por `awardXp`; quem concede é a mesma ação que o jogo solo e a sala já compartilham
 * (`combat.ts`, `actions.ts`), nunca a interface. Número novo entra nas tabelas daqui, nunca solto no jogo.
 */
export const MAX_LEVEL = 30;
/** A cada quantos níveis há um marco (bônus fixo, entra na ficha — entrega 2). */
export const MILESTONE_EVERY = 5;
/** Pontos de atributo por nível ganho, mais `MILESTONE_POINTS` extras a cada `MILESTONE_EVERY` níveis (o marco). */
export const POINTS_PER_LEVEL = 1, MILESTONE_POINTS = 1;
/** Pontos ganhos ao chegar ao nível `level` (1 por nível, +1 no marco). */
export const pointsAt = (level: number): number => POINTS_PER_LEVEL + (level % MILESTONE_EVERY === 0 ? MILESTONE_POINTS : 0);
/** Pontos de atributo ganhos de 1 até `level` (o que o personagem pode ter gasto + guardado). */
export const pointsEarned = (level: number): number => { let n = 0; for (let l = 2; l <= level; l++) n += pointsAt(l); return n; };
/** XP para sair do nível `level` (1 → 60 … 29 → 620); 0 no nível máximo. Total do 1 ao 30 = 9 860. */
export const xpToNext = (level: number): number => (level >= MAX_LEVEL ? 0 : 40 + 20 * level);

/** Os três atributos da ficha (ADR 0239): vigor = vida, força = dano e quebra, destreza = corrida e esquiva. */
export const ATTRS = ['vigor', 'forca', 'destreza'] as const;
export type Attr = (typeof ATTRS)[number];
export type Attrs = Record<Attr, number>;
/** Contadores da ficha (só leitura para o jogador). */
export interface HeroStats { kills: number; ores: number; crops: number; fish: number; crafts: number }

export interface Hero { level: number; xp: number; points: number; attrs: Attrs; stats: HeroStats; /** Receitas já fabricadas (a primeira vez de cada uma rende XP). */ crafted: Set<string> }
/** Aviso de interface: o jogo esvazia `heroFx` a cada quadro e mostra a barra, o número e o aviso de nível. Só de execução, fora do save e da rede. */
export type HeroEvent = { t: 'xp'; amount: number; label: string } | { t: 'level'; level: number } | { t: 'title'; label: string };
/** O que `awardXp` precisa da sessão (estrutural: a sessão do jogo e a visão de cada jogador da sala servem). */
export interface HeroHolder { hero: Hero; heroFx: HeroEvent[] }

export const newHero = (): Hero => ({ level: 1, xp: 0, points: 0, attrs: { vigor: 0, forca: 0, destreza: 0 }, stats: { kills: 0, ores: 0, crops: 0, fish: 0, crafts: 0 }, crafted: new Set<string>() });

/** Uma recompensa: `xp` base e o `level` do alvo (o XP cai quando o jogador já passou muito dele, para não se farmar o que é fácil). */
export interface Reward { xp: number; level: number }

/** Abate: a chave é o tipo do bicho (`FaunaKind`, `'grunho'`, `'farejador'`). Filhote não rende (sem farmar a reprodução). */
export const KILL_XP: Readonly<Record<string, Reward>> = {
  grunho: { xp: 24, level: 5 },
  farejador: { xp: 12, level: 3 },
  cobra: { xp: 8, level: 3 },
  aranha: { xp: 5, level: 3 }, aranhaCaverna: { xp: 5, level: 3 }, rainha: { xp: 60, level: 8 }, // rainha: ADR 0251; aranhas: Wiki, 5 de XP (ADR 0249)
  morcego: { xp: 6, level: 2 },
  passaro: { xp: 2, level: 1 }, salmao: { xp: 2, level: 1 }, hiena: { xp: 5, level: 3 }, tubarao: { xp: 40, level: 7 }, // tubarão: ADR 0255 // hiena = aranha comum (ADR 0255) // salmão: ADR 0255
  porco: { xp: 3, level: 1 }, vaca: { xp: 3, level: 1 }, ovelha: { xp: 3, level: 1 }, galinha: { xp: 2, level: 1 },
};
/** Nível do mob (ADR 0246): só informativo, o `level` de `KILL_XP` (a vida e o dano seguem fixos, como na Wiki); `null` para o que não tem recompensa. */
export const mobLevelOf = (mob: string): number | null => KILL_XP[mob]?.level ?? null;
/** Cor do rótulo pela diferença entre o mob e o herói: bem abaixo (≤ −3) cinza, parelho (−2…+1) branco, acima (+2…+3) amarelo, muito acima (≥ +4) vermelho. */
export type MobTier = 'low' | 'even' | 'high' | 'deadly';
export const MOB_TIER_DIFF = { low: -3, high: 2, deadly: 4 } as const;
export function mobTier(mobLevel: number, heroLevel: number): MobTier {
  const d = mobLevel - heroLevel;
  return d <= MOB_TIER_DIFF.low ? 'low' : d >= MOB_TIER_DIFF.deadly ? 'deadly' : d >= MOB_TIER_DIFF.high ? 'high' : 'even';
}
/** Minério quebrado **com a ferramenta certa** (que solta de fato): mais raro, mais XP. */
export const ORE_XP: Readonly<Record<number, Reward>> = {
  [T.COAL_ORE]: { xp: 3, level: 1 },
  [T.COPPER_ORE]: { xp: 6, level: 4 },
  [T.IRON_ORE]: { xp: 9, level: 8 },
  [T.GOLD_ORE]: { xp: 14, level: 12 },
  [T.DIAMOND_ORE]: { xp: 24, level: 16 },
};
/** Planta madura colhida (horta, junco e noz) e peixe fisgado. */
export const CROP_XP: Reward = { xp: 3, level: 1 };
export const FISH_XP: Reward = { xp: 4, level: 1 };
/** Fabricar uma receita **pela primeira vez** (descoberta). */
export const CRAFT_XP: Reward = { xp: 5, level: 3 };

/** Níveis de folga antes do XP começar a cair, e a queda por nível a mais (até o piso). Como o cinza do WoW, mas suave. */
export const GRACE_LEVELS = 2, FALLOFF_PER_LEVEL = 0.15, MIN_FACTOR = 0.1;
/** XP efetivo de `r` para quem está no nível `level`: cheio até `r.level + GRACE_LEVELS`, depois cai `FALLOFF_PER_LEVEL` por nível, nunca abaixo de `MIN_FACTOR`; arredonda para cima (≥ 1). */
export function scaledXp(r: Reward, level: number): number {
  const over = level - (r.level + GRACE_LEVELS);
  const f = over <= 0 ? 1 : Math.max(MIN_FACTOR, 1 - over * FALLOFF_PER_LEVEL);
  return Math.max(1, Math.ceil(r.xp * f));
}

/** Soma `amount` de XP (já escalado): sobe quantos níveis couberem, dá os pontos e para no nível máximo. Devolve os níveis alcançados. */
export function gainXp(h: Hero, amount: number): number[] {
  const ups: number[] = [];
  if (h.level >= MAX_LEVEL || !(amount > 0)) return ups;
  h.xp += Math.floor(amount);
  while (h.level < MAX_LEVEL && h.xp >= xpToNext(h.level)) {
    h.xp -= xpToNext(h.level);
    h.level++; h.points += pointsAt(h.level); ups.push(h.level);
  }
  if (h.level >= MAX_LEVEL) h.xp = 0;
  return ups;
}

function pushFx(s: HeroHolder, e: HeroEvent): void {
  if (s.heroFx.length > 32) s.heroFx.splice(0, s.heroFx.length - 32); // quem não esvazia a fila (o mundo da sala) não a deixa crescer
  s.heroFx.push(e);
}

// ---- Profissões e títulos (ADR 0242): derivados dos contadores da ficha, sem campo novo no save nem na rede ----
/** Cada profissão lê um contador de `HeroStats`; `ranks` são as contagens mínimas de cada título (a primeira é 0). Único lugar dos números. */
export interface Profession { stat: 'kills' | 'ores' | 'crops' | 'fish'; name: string; ranks: readonly number[]; titles: readonly string[] }
export const PROFESSIONS: readonly Profession[] = [
  { stat: 'ores', name: 'Mineração', ranks: [0, 10, 40, 120, 300], titles: ['Garimpeiro', 'Minerador', 'Escavador', 'Mestre das Galerias', 'Senhor da Rocha'] },
  { stat: 'crops', name: 'Colheita', ranks: [0, 10, 40, 120, 300], titles: ['Semeador', 'Lavrador', 'Agricultor', 'Mestre da Horta', 'Guardião da Safra'] },
  { stat: 'fish', name: 'Pesca', ranks: [0, 5, 25, 80, 200], titles: ['Pescador de Margem', 'Pescador', 'Mestre da Vara', 'Lobo das Águas', 'Lenda da Costa'] },
  { stat: 'kills', name: 'Combate', ranks: [0, 10, 40, 120, 300], titles: ['Recruta', 'Combatente', 'Veterano', 'Campeão', 'Herói de Orvalis'] },
];
const professionOf = (stat: keyof HeroStats): Profession | undefined => PROFESSIONS.find((p) => p.stat === stat);
/** Índice do título para `count` ações (0 = o primeiro). */
export function rankIndex(stat: keyof HeroStats, count: number): number {
  const p = professionOf(stat); if (!p) return 0;
  let i = 0; for (let k = 0; k < p.ranks.length; k++) if (count >= p.ranks[k]!) i = k;
  return i;
}
export const titleOf = (stat: keyof HeroStats, count: number): string => professionOf(stat)?.titles[rankIndex(stat, count)] ?? '';
/** Quantas ações faltam para o próximo título (0 no último). */
export function toNextRank(stat: keyof HeroStats, count: number): number {
  const p = professionOf(stat); if (!p) return 0;
  const i = rankIndex(stat, count); return i + 1 < p.ranks.length ? p.ranks[i + 1]! - count : 0;
}

/** Concede a recompensa `r` por `label` (aviso) ao dono de `s`, conta na ficha por `stat` e avisa a interface. Devolve o XP dado (0 no nível máximo). */
export function awardXp(s: HeroHolder, r: Reward, label: string, stat?: keyof HeroStats): number {
  const h = s.hero;
  const before = stat ? rankIndex(stat, h.stats[stat]) : 0;
  if (stat) h.stats[stat]++;
  const title = stat && rankIndex(stat, h.stats[stat]) > before ? titleOf(stat, h.stats[stat]) : null;
  if (title) pushFx(s, { t: 'title', label: title });
  if (h.level >= MAX_LEVEL) return 0;
  const amount = scaledXp(r, h.level);
  const ups = gainXp(h, amount);
  pushFx(s, { t: 'xp', amount, label });
  for (const level of ups) pushFx(s, { t: 'level', level });
  return amount;
}

/** Atalhos por tipo de ação (cada ponto de gancho chama um deles). */
export const awardKill = (s: HeroHolder, mob: string, label: string): number => { const r = KILL_XP[mob]; return r ? awardXp(s, r, label, 'kills') : 0; };
export const awardOre = (s: HeroHolder, block: number, label: string): number => { const r = ORE_XP[block]; return r ? awardXp(s, r, label, 'ores') : 0; };
export const awardCrop = (s: HeroHolder, label: string): number => awardXp(s, CROP_XP, label, 'crops');
/** Primeira fabricação de `recipeId`: rende `CRAFT_XP` uma vez só; as seguintes não contam. */
export function awardCraft(s: HeroHolder, recipeId: string, label: string): number {
  if (s.hero.crafted.has(recipeId)) return 0;
  s.hero.crafted.add(recipeId);
  return awardXp(s, CRAFT_XP, label, 'crafts');
}
export const awardFish = (s: HeroHolder, label: string): number => awardXp(s, FISH_XP, label, 'fish');

// ---- Atributos (ADR 0240): pontos gastos pelo jogador; cada ponto vale um bônus pequeno, só destas tabelas ----
export const ATTR_CAP = 10;
export const ATTR_NAMES: Readonly<Record<Attr, string>> = { vigor: 'Vigor', forca: 'Força', destreza: 'Destreza' };
/** Por ponto: Vigor +1 de vida máxima; Força +2 % de dano corpo a corpo e +2 % de velocidade de quebra; Destreza +1 % de velocidade e −5 % de recarga da esquiva. */
export const ATTR_BONUS = { vigorHealth: 1, forcaDamage: 0.02, forcaBreak: 0.02, destrezaSpeed: 0.01, destrezaDash: 0.05 } as const;
/** Bônus de profissão (ADR 0243), por posição do título (0 = o primeiro, sem bônus; 4 = o último). Único lugar dos números; teto: −8 % no tempo do minério, +20 % de chance de 1 item a mais, −12 % na espera da pesca, +4 % de dano. */
export const PROF_BONUS = { oreBreak: 0.02, cropExtraChance: 0.05, fishWait: 0.03, killDamage: 0.01 } as const;
export interface HeroBonus { maxHealth: number; damageMult: number; breakMult: number; speedMult: number; dashMult: number; /** divisor do tempo de quebra só de minério */ oreBreakMult: number; /** chance de 1 item a mais ao colher */ cropExtraChance: number; /** multiplicador da espera da pesca */ fishWaitMult: number }
export const bonusOf = (h: Hero): HeroBonus => ({
  maxHealth: h.attrs.vigor * ATTR_BONUS.vigorHealth,
  damageMult: (1 + h.attrs.forca * ATTR_BONUS.forcaDamage) * (1 + rankIndex('kills', h.stats.kills) * PROF_BONUS.killDamage),
  breakMult: 1 + h.attrs.forca * ATTR_BONUS.forcaBreak,
  speedMult: 1 + h.attrs.destreza * ATTR_BONUS.destrezaSpeed,
  dashMult: 1 - h.attrs.destreza * ATTR_BONUS.destrezaDash,
  oreBreakMult: 1 + rankIndex('ores', h.stats.ores) * PROF_BONUS.oreBreak,
  cropExtraChance: rankIndex('crops', h.stats.crops) * PROF_BONUS.cropExtraChance,
  fishWaitMult: 1 - rankIndex('fish', h.stats.fish) * PROF_BONUS.fishWait,
});
/** Descrição do efeito atual de cada atributo (para a ficha). */
export function attrEffect(h: Hero, a: Attr): string {
  const b = bonusOf(h);
  if (a === 'vigor') return `+${b.maxHealth} de vida máxima`;
  if (a === 'forca') return `+${Math.round((b.damageMult - 1) * 100)} % de dano e de quebra`;
  return `+${Math.round((b.speedMult - 1) * 100)} % de velocidade · esquiva −${Math.round((1 - b.dashMult) * 100)} %`;
}
/** Gasta 1 ponto em `a`; `false` sem pontos ou no teto de `ATTR_CAP` por atributo. */
export function spendPoint(h: Hero, a: Attr): boolean {
  if (h.points < 1 || h.attrs[a] >= ATTR_CAP) return false;
  h.points--; h.attrs[a]++;
  return true;
}
/** Leva o bônus de Vigor à vida máxima da sessão (depois de abrir o save, gastar ponto ou renascer). Nunca derruba a vida atual abaixo do que já tinha; renascer enche por fora. */
export function applyHeroBonuses(s: { hero: Hero; vitals: { maxHealth: number; health: number } }): void {
  s.vitals.maxHealth = MAX_HEALTH + bonusOf(s.hero).maxHealth;
  if (s.vitals.health > s.vitals.maxHealth) s.vitals.health = s.vitals.maxHealth;
}

/** Avisos vindos da rede (ADR 0241): só forma conhecida, números finitos e texto curto; o resto é descartado. */
export function heroEventsFromWire(raw: unknown): HeroEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: HeroEvent[] = [];
  for (const e of raw.slice(0, 16)) {
    const o = e as { t?: unknown; amount?: unknown; label?: unknown; level?: unknown } | null;
    if (o?.t === 'xp' && typeof o.amount === 'number' && Number.isFinite(o.amount) && o.amount > 0 && o.amount < 1e6) out.push({ t: 'xp', amount: Math.floor(o.amount), label: typeof o.label === 'string' ? o.label.slice(0, 60) : '' });
    else if (o?.t === 'title' && typeof o.label === 'string' && o.label) out.push({ t: 'title', label: o.label.slice(0, 60) });
    else if (o?.t === 'level' && typeof o.level === 'number' && Number.isInteger(o.level) && o.level >= 2 && o.level <= MAX_LEVEL) out.push({ t: 'level', level: o.level });
  }
  return out;
}
/** Assinatura curta do que a ficha mostra: a sala só manda `hero` quando ela muda. */
export const heroSignature = (h: Hero): string => `${h.level}:${h.xp}:${h.points}:${h.attrs.vigor},${h.attrs.forca},${h.attrs.destreza}:${h.stats.kills},${h.stats.ores},${h.stats.crops},${h.stats.fish},${h.stats.crafts}:${h.crafted.size}`;

// ---- Save (header.hero, opcional): compacto e validado; valor inválido volta ao padrão ----
export interface HeroData { lv: number; xp: number; pt: number; at: [number, number, number]; st: number[]; /** receitas já fabricadas */ cr?: string[] }
export const heroToData = (h: Hero): HeroData => ({ lv: h.level, xp: h.xp, pt: h.points, at: [h.attrs.vigor, h.attrs.forca, h.attrs.destreza], st: [h.stats.kills, h.stats.ores, h.stats.crops, h.stats.fish, h.stats.crafts], ...(h.crafted.size ? { cr: [...h.crafted].sort() } : {}) });
const nat = (x: unknown, max: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.floor(x))) : 0);
export function heroFromData(raw: unknown): Hero {
  const h = newHero();
  if (!raw || typeof raw !== 'object') return h;
  const d = raw as Partial<HeroData>;
  h.level = Math.max(1, nat(d.lv, MAX_LEVEL)); // 0 ou lixo → nível 1
  h.xp = h.level >= MAX_LEVEL ? 0 : Math.min(nat(d.xp, 1e9), xpToNext(h.level) - 1);
  const at = Array.isArray(d.at) ? d.at : [], st = Array.isArray(d.st) ? d.st : [];
  h.attrs = { vigor: nat(at[0], ATTR_CAP), forca: nat(at[1], ATTR_CAP), destreza: nat(at[2], ATTR_CAP) };
  // pontos livres = os ganhos (nível − 1) menos os gastos: nunca mais que isso, mesmo com arquivo adulterado
  const spent = h.attrs.vigor + h.attrs.forca + h.attrs.destreza, earned = pointsEarned(h.level);
  if (spent > earned) h.attrs = { vigor: 0, forca: 0, destreza: 0 };
  h.points = Math.min(nat(d.pt, 1e6), earned - (spent > earned ? 0 : spent));
  h.stats = { kills: nat(st[0], 1e9), ores: nat(st[1], 1e9), crops: nat(st[2], 1e9), fish: nat(st[3], 1e9), crafts: nat(st[4], 1e9) };
  h.crafted = new Set(Array.isArray(d.cr) ? d.cr.filter((x): x is string => typeof x === 'string').slice(0, 2000) : []);
  return h;
}
