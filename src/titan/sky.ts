/**
 * Relógio e céu do Titã (ADR 0041), com o ritmo do Minecraft: dia completo de **20 minutos** (24 000 ticks a 20 ticks por segundo = 1 200 s), dividido
 * nas mesmas proporções — dia 10 min (ticks 0–12 000), pôr do sol 1 min 30 s (12 000–13 800), noite 7 min (13 800–22 200) e nascer do sol 1 min 30 s
 * (22 200–24 000). As cores seguem o tríptico da direção de arte: manhã pêssego → tarde cobre e âmbar → noite carvão-violeta com cobre no horizonte.
 * Puro (sem DOM): `skyAt` devolve cores 0–1, a luz ambiente e o sol para o renderer aplicar **sem refazer malha** (a luz ambiente é um uniform do
 * shader; a luz da lanterna vai separada nos vértices).
 * ADR 0048: a luz do céu é **direcional** (bruma e halo nascem do lado do Sol, o poente guarda a última claridade), a noite é mais escura e fria, ganha poucas
 * estrelas perto do zênite e, raramente, um trecho dos anéis de Saturno através da bruma (`saturnVisibility`).
 */
import { RAIN_SKY_FACTOR } from './weather';

export const DAY_TICKS = 24000;
export const TICKS_PER_SECOND = 20;
export const DAY_SECONDS = DAY_TICKS / TICKS_PER_SECOND; // 1 200
/** Fronteiras das fases, em ticks (a hora 0 é o início do dia, com o sol já no horizonte a leste). */
export const PHASE_TICKS = { sunsetStart: 12000, nightStart: 13800, sunriseStart: 22200 } as const;
/** Fração do dia (0–1) de um tick. */
export const tickFrac = (ticks: number): number => ticks / DAY_TICKS;
/** Fração do dia (0–1) em que partidas novas, e saves antigos sem hora, começam: a tarde (tick 9 000), a 2 min 30 s do pôr do sol. */
export const AFTERNOON = tickFrac(9000);
/** Dormir na cama (ADR 0090): só da noite em diante (`PHASE_TICKS.nightStart`) e acorda logo depois do nascer do sol. */
export const WAKE_TICKS = 600;
/** Partida nova (e save sem hora) começa de manhã, no tick 0 (decisão do dono do produto, auditoria #10). */
export const START_FRAC = 0;
/** Dormir (Wiki, ADR 0118): com tempo limpo de 12 542 a 23 460; com chuva de 12 010 a 23 992 (ticks). */
export const SLEEP_WINDOW = { clear: [12542, 23460], rain: [12010, 23992] } as const;
export function canSleep(frac: number, raining: boolean): boolean {
  const [from, to] = raining ? SLEEP_WINDOW.rain : SLEEP_WINDOW.clear;
  const t = ((frac % 1) + 1) % 1 * DAY_TICKS;
  return t >= from && t < to;
}
export const isNightTime = (frac: number): boolean => frac * DAY_TICKS >= PHASE_TICKS.nightStart;
/** `?hora=` fixa a visualização nestas frações do dia (teste; não é gravada): manhã (tick 720), tarde (9 000), crepúsculo (12 900, o pôr do sol já avançado) e a meia-noite (18 000). */
export const FIXED_HOURS: Readonly<Record<string, number>> = { manha: tickFrac(720), tarde: tickFrac(9000), crepusculo: tickFrac(12900), noite: tickFrac(18000), entardecer: tickFrac(12500), amanhecer: tickFrac(23200) };

/** Lê `?hora=manha|tarde|entardecer|crepusculo|noite|amanhecer`; qualquer outra coisa (ou ausente) = relógio normal (null). */
export function parseHora(v: string | null): number | null {
  const key = (v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return Object.prototype.hasOwnProperty.call(FIXED_HOURS, key) ? FIXED_HOURS[key] : null;
}

/** Avança a fração do dia em `dtSeconds` de jogo ativo (volta a 0 depois de 1). */
export function advanceDay(frac: number, dtSeconds: number): number {
  const f = (frac + dtSeconds / DAY_SECONDS) % 1;
  return f < 0 ? f + 1 : f;
}

/** Fração válida (finita, 0 ≤ f < 1) ou a manhã. */
export function validDay(f: unknown): number { return typeof f === 'number' && Number.isFinite(f) && f >= 0 && f < 1 ? f : START_FRAC; }

export type RGB = readonly [number, number, number];
const hex = (n: number): RGB => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

interface Look { t: number; zenith: RGB; mid: RGB; horizon: RGB; fog: RGB; ambient: number; tint: RGB }
/**
 * Momentos do dia, em ordem circular. Entre dois momentos com a mesma aparência ela se mantém (platô): a tarde segura do tick 6 000 ao 12 000 (início do pôr do
 * sol), a noite do 13 800 ao 22 200 (início do nascer do sol) e a manhã vai do nascer do sol (tick 24 000 = 0) até o tick 6 000.
 */
const MANHA = { zenith: hex(0xb07a52), mid: hex(0xd9965c), horizon: hex(0xf4c09a), fog: hex(0xe0b088), ambient: 0.85, tint: [1, 0.97, 0.92] as RGB }; // horizonte pêssego, céu ocre, brilho difuso baixo
const TARDE = { zenith: hex(0xb96e33), mid: hex(0xd99342), horizon: hex(0xf2cc93), fog: hex(0xd2a066), ambient: 1, tint: [1, 1, 1] as RGB }; // cobre no alto, âmbar no horizonte (o visual das entregas anteriores)
// noite (ADR 0048): mais escura que antes (ambient 0,3 → 0,22) e **fria** (`tint` azulado): a costa fica legível em tons frios e a lanterna domina perto do jogador; o cobre do horizonte vem da claridade do poente (`glowK`), não da paleta
const NOITE = { zenith: hex(0x05040a), mid: hex(0x0b0812), horizon: hex(0x241418), fog: hex(0x110b10), ambient: 0.22, tint: [0.84, 0.95, 1.22] as RGB };
// Orvalis (ADR 0105): céu azul de dia, quente só na manhã e no poente; a noite é a mesma (luz fria e baixa)
const MANHA_O = { zenith: hex(0x6fa4e6), mid: hex(0x9cc8f0), horizon: hex(0xf6d9b8), fog: hex(0xbcd6ee), ambient: 0.85, tint: [1, 0.98, 0.94] as RGB };
const TARDE_O = { zenith: hex(0x4f95e8), mid: hex(0x86bff2), horizon: hex(0xcfe6f7), fog: hex(0xb4d4f0), ambient: 1, tint: [1, 1, 1] as RGB };
const NOITE_O = { zenith: hex(0x050818), mid: hex(0x0a1030), horizon: hex(0x182446), fog: hex(0x0c1428), ambient: 0.22, tint: [0.84, 0.95, 1.22] as RGB };
// céu do Orvalis com horas de transição próprias (ADR 0220): amanhecer índigo→rosa, nascer dourado, entardecer laranja-rosado e crepúsculo roxo; a luz (`ambient`) segue a curva de antes
const AMANHECER_O = { zenith: hex(0x1c2352), mid: hex(0x6a5a98), horizon: hex(0xff9a6a), fog: hex(0x6a5878), ambient: 0.45, tint: [0.96, 0.93, 1.04] as RGB };
const NASCER_O = { zenith: hex(0x4e78c8), mid: hex(0xd9a6a4), horizon: hex(0xffbe7c), fog: hex(0xe8b49a), ambient: 0.85, tint: [1, 0.95, 0.88] as RGB };
const DOURADA_O = { zenith: hex(0x4378d0), mid: hex(0x9cc0e8), horizon: hex(0xffd08a), fog: hex(0xe6c89c), ambient: 0.95, tint: [1, 0.97, 0.9] as RGB };
const ENTARDECER_O = { zenith: hex(0x2a2f70), mid: hex(0xa4527c), horizon: hex(0xff7c48), fog: hex(0x8c5272), ambient: 0.6, tint: [1, 0.9, 0.86] as RGB };
/** Tempestade (ADR 0223): quanto o céu escurece (fração) e quanto as nuvens vão ao cinza-chumbo (a Wiki Bedrock: céu rgb 51 a 75 %, nuvens rgb 30 a 95 %; adaptação). */
export const STORM_DIM = 0.45, STORM_CLOUD = 0.8;
export type SkyPalette = 'titan' | 'orvalis';
const looksOf = (m: typeof MANHA, t: typeof TARDE, n: typeof NOITE): readonly Look[] => [
  { t: 0, ...m },
  { t: tickFrac(6000), ...t },
  { t: tickFrac(PHASE_TICKS.sunsetStart), ...t },
  { t: tickFrac(PHASE_TICKS.nightStart), ...n },
  { t: tickFrac(PHASE_TICKS.sunriseStart), ...n },
];
const ORVALIS_LOOKS: readonly Look[] = [
  { t: 0, ...NASCER_O },
  { t: tickFrac(2400), ...MANHA_O },
  { t: tickFrac(6000), ...TARDE_O },
  { t: tickFrac(10500), ...TARDE_O },
  { t: tickFrac(PHASE_TICKS.sunsetStart), ...DOURADA_O },
  { t: tickFrac(13000), ...ENTARDECER_O },
  { t: tickFrac(PHASE_TICKS.nightStart), ...NOITE_O },
  { t: tickFrac(PHASE_TICKS.sunriseStart), ...NOITE_O },
  { t: tickFrac(23000), ...AMANHECER_O },
];
const LOOKS_BY: Record<SkyPalette, readonly Look[]> = { titan: looksOf(MANHA, TARDE, NOITE), orvalis: ORVALIS_LOOKS };

const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const ease = (k: number): number => k * k * (3 - 2 * k);

export interface Sky {
  zenith: RGB; mid: RGB; horizon: RGB; fog: RGB;
  /** Luz do dia (0,3 à noite … 1 à tarde): multiplica a luz das faces; a lanterna não depende dela. */
  ambient: number;
  /** Direção do sol (unitária) e opacidade do ponto (0 = escondido; só aparece com o sol alto). */
  sun: { dir: [number, number, number]; alpha: number };
  /** Cor da luz ambiente (multiplica `ambient`): quente de dia, fria de noite. */
  tint: RGB;
  /** Bruma direcional (ADR 0048): de onde vem a claridade (leste ao nascer, o Sol de dia, oeste ao pôr), a cor e a força (0–1) do halo largo e suave. */
  glowDir: [number, number, number]; glow: RGB; glowK: number;
  /** Lado oposto ao Sol: multiplicador de cor mais frio (ocre frio) e a força (0–1). */
  cool: RGB; coolK: number;
  /** Faixas finas de bruma baixa (0–1) e estrelas (0 de dia … 1 de madrugada, só perto do zênite). */
  haze: number; stars: number;
  /** Lua (ADR 0118): oposta ao Sol, com a fase do dia (0 = cheia … 4 = nova, ciclo de 8 dias da Wiki). Some com a chuva. */
  moon: { dir: [number, number, number]; alpha: number; phase: number };
  /** Chuva (0–1) já aplicada nas cores, na luz e nos astros. */
  rain: number;
  /** Nuvens (ADR 0220): cor (sRGB 0–1) e opacidade da camada, pela hora e pela chuva. */
  cloud: { color: RGB; alpha: number };
  /** Estrelas (ADR 0220): giro do céu em radianos (o céu inteiro gira com o dia, nascendo a leste) e `rich` = três brilhos e mais estrelas (só no Orvalis). */
  starSky: { rot: number; rich: boolean };
  /** Cor e tamanho relativo do disco do Sol (ADR 0220): quente e maior perto do horizonte. */
  sunLook: { color: RGB; scale: number };
}

/** Fase da lua do dia `days` (0 cheia, 1 minguante gibosa, 2 quarto minguante, 3 minguante crescente, 4 nova, 5 crescente, 6 quarto crescente, 7 crescente gibosa). */
export const moonPhaseOf = (days: number): number => (Number.isInteger(days) && days >= 0 ? days % 8 : 0);
/**
 * Arco do Sol pela Wiki (ADR 0220, só no Orvalis): o disco fica acima do horizonte de 22 300 a 13 702 (15 402 ticks, meio-dia em 6 000): `u` de 0 (nasce a leste) a 1 (some a oeste);
 * fora disso passa de 1 (abaixo do horizonte). O arco do Titã segue o de sempre (nasce no tick 0, põe-se no 12 000).
 */
const SUN_RISE_TICK = 22300, SUN_SPAN_TICKS = 15402;
const wikiArc = (frac: number): number => ((((frac * DAY_TICKS - SUN_RISE_TICK) % DAY_TICKS) + DAY_TICKS) % DAY_TICKS) / SUN_SPAN_TICKS;
/** Posição do disco no céu para a fração do dia `frac`: nasce a leste, culmina a pino e se põe a oeste durante os 12 000 ticks em que está acima do horizonte. */
function arcDir(frac: number, wiki = false): { dir: [number, number, number]; up: boolean; elev: number } {
  const u = wiki ? wikiArc(frac) : frac / tickFrac(PHASE_TICKS.sunsetStart), up = u >= 0 && u <= 1;
  const elev = up ? Math.sin(Math.PI * u) : -0.2, az = Math.PI * Math.min(1, Math.max(0, u));
  const d: [number, number, number] = [Math.cos(az), Math.max(elev, -0.2) + 0.05, -0.35], m = Math.hypot(d[0], d[1], d[2]);
  return { dir: [d[0] / m, d[1] / m, d[2] / m], up, elev };
}

const unit = (x: number, y: number, z: number): [number, number, number] => { const m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; };
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
/** Mistura em [0, 1] com suavização (0 antes de `a`, 1 depois de `b`). */
const smooth = (a: number, b: number, v: number): number => ease(clamp01((v - a) / (b - a)));
const PEACH = hex(0xf09a68), AMBER = hex(0xe08a3c), COPPER = hex(0xc2622a);
const COOL: RGB = [0.86, 0.93, 1.06];
/** Onde o dia, em ticks, está: usado pelas curvas da claridade direcional. */
const SUNSET = PHASE_TICKS.sunsetStart, NIGHT = PHASE_TICKS.nightStart, SUNRISE = PHASE_TICKS.sunriseStart;

/** Aparência do céu na fração `frac` (0–1) do dia: interpolação suave e contínua, inclusive na virada da meia-noite. */
export function skyAt(frac: number, palette: SkyPalette = 'titan', rain = 0, days = 0, storm = 0): Sky {
  const LOOKS = LOOKS_BY[palette];
  const f = ((frac % 1) + 1) % 1;
  // acha o par de momentos que cerca f (o último liga ao primeiro do dia seguinte)
  let i = LOOKS.length - 1;
  for (let k = 0; k < LOOKS.length; k++) if (f >= LOOKS[k].t) i = k;
  const a = LOOKS[i], b = LOOKS[(i + 1) % LOOKS.length];
  const span = ((b.t - a.t) + 1) % 1 || 1;
  const k = ease((((f - a.t) + 1) % 1) / span);
  // sol: está no horizonte a leste no tick 0, passa a pino no 6 000 e se põe a oeste no 12 000 (começo do pôr do sol)
  const ov = palette === 'orvalis';
  const u = ov ? wikiArc(f) : f / tickFrac(PHASE_TICKS.sunsetStart);
  const up = u >= 0 && u <= 1;
  const elev = up ? Math.sin(Math.PI * u) : -0.2;
  const az = Math.PI * Math.min(1, Math.max(0, u));
  const d: [number, number, number] = [Math.cos(az), Math.max(elev, -0.2) + 0.05, -0.35];
  const m = Math.hypot(d[0], d[1], d[2]);
  // claridade direcional: nasce a leste, acompanha o Sol de dia e guarda o poente (oeste) ao pôr do sol; some devagar na noite e volta a leste antes do nascer
  const T = f * DAY_TICKS;
  let glowK: number, glowDir: [number, number, number], glow: RGB;
  if (T < SUNSET) { glowK = 0.55 + 0.45 * (1 - elev); glowDir = unit(d[0] / m, d[1] / m, d[2] / m); glow = mix(PEACH, AMBER, smooth(0, 3000, T)); }
  else if (T < NIGHT) { glowK = 1 - 0.7 * smooth(SUNSET, NIGHT, T); glowDir = unit(-1, -0.05, -0.35); glow = mix(AMBER, COPPER, smooth(SUNSET, NIGHT, T)); }
  else if (T < SUNRISE) { glowK = 0.3 - 0.26 * smooth(NIGHT, 16500, T); glowDir = unit(-1, -0.05, -0.35); glow = COPPER; }
  else { glowK = 0.04 + 0.96 * smooth(SUNRISE, DAY_TICKS, T); glowDir = unit(1, -0.05, -0.35); glow = mix(COPPER, PEACH, smooth(SUNRISE, DAY_TICKS, T)); }
  const dayK = T < SUNSET ? 1 : T < NIGHT ? 1 - smooth(SUNSET, NIGHT, T) * 0.7 : T < SUNRISE ? 0.3 - 0.2 * smooth(NIGHT, 16500, T) : 0.1 + 0.9 * smooth(SUNRISE, DAY_TICKS, T);
  const stars = T < NIGHT ? 0 : T < 15600 ? smooth(NIGHT, 15600, T) : T < 21000 ? 1 : T < 22600 ? 1 - smooth(21000, 22600, T) : 0;
  const r = clamp01(rain), moon = arcDir((f + 0.5) % 1, ov);
  // Orvalis (ADR 0220): os astros aparecem desde o horizonte (o Titã os mostra só altos, atrás da bruma)
  const sunA = ov ? clamp01(elev / 0.08) : Math.min(1, Math.max(0, (elev - 0.55) / 0.2)), moonA = ov ? clamp01(moon.elev / 0.08) : Math.min(1, Math.max(0, (moon.elev - 0.35) / 0.2));
  const low = 1 - clamp01(elev / 0.45), amb = (a.ambient + (b.ambient - a.ambient) * k);
  const warm = T < 6000 ? 1 - smooth(0, 1800, T) : T < SUNRISE ? smooth(10500, 12000, T) * (1 - smooth(13000, 13800, T)) : smooth(22200, 23000, T);
  const lum = 0.35 + 0.65 * clamp01((amb - 0.22) / 0.78), nightK = 1 - clamp01((amb - 0.22) / 0.4);
  const base: RGB = mix(mix([lum, lum, lum], [1.0 * lum, 0.62 * lum, 0.46 * lum], warm * 0.8), [0.3, 0.34, 0.52], nightK * 0.75);
  const cloudColor = mix(base, [0.75 * lum, 0.75 * lum, 0.77 * lum], r);
  const st = clamp01(storm) * r, dim = (c: RGB): RGB => [c[0] * (1 - STORM_DIM * st), c[1] * (1 - STORM_DIM * st), c[2] * (1 - STORM_DIM * st)]; // tempestade (ADR 0223): só a cor do céu e das nuvens escurece; a luz (`ambient`) segue 12/15
  const grey = (c: RGB, kk: number): RGB => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return dim(mix(c, [l * 0.85, l * 0.88, l * 0.92], kk * r)); }; // chuva: o céu perde a cor (cinza frio)
  return {
    tint: mix(a.tint, b.tint, k), glowDir, glow: grey(glow, 0.4), glowK: glowK * (1 - 0.4 * r), cool: COOL, coolK: 0.65 * dayK, haze: 0.45 + 0.55 * dayK, stars: stars * (1 - r),
    zenith: grey(mix(a.zenith, b.zenith, k), 0.8), mid: grey(mix(a.mid, b.mid, k), 0.8), horizon: grey(mix(a.horizon, b.horizon, k), 0.75), fog: grey(mix(a.fog, b.fog, k), 0.8),
    ambient: (a.ambient + (b.ambient - a.ambient) * k) * (1 - (1 - RAIN_SKY_FACTOR) * r),
    sun: { dir: [d[0] / m, d[1] / m, d[2] / m], alpha: (up ? sunA : 0) * (1 - r) },
    moon: { dir: moon.dir, alpha: (moon.up ? moonA : 0) * (1 - r), phase: moonPhaseOf(days) },
    rain: r,
    starSky: { rot: 2 * Math.PI * f, rich: ov },
    cloud: { color: mix(cloudColor, [0.1 * lum, 0.1 * lum, 0.12 * lum], STORM_CLOUD * st), alpha: Math.min(1, 0.92 - 0.2 * nightK + 0.08 * r + 0.08 * st) },
    sunLook: { color: mix([1, 0.97, 0.86], [1, 0.62, 0.34], ov ? low * low : 0), scale: ov ? 1 + 0.45 * low : 1 },
  };
}

/** Nome do período (só para mostrar na tela): as quatro fases do Minecraft, com o dia dividido em manhã e tarde. */
export function phaseName(frac: number): string {
  const t = Math.round((((frac % 1) + 1) % 1) * DAY_TICKS * 1e6) / 1e6; // arredonda o ruído de ponto flutuante nas fronteiras exatas
  if (t >= PHASE_TICKS.sunriseStart) return 'nascer do sol';
  if (t >= PHASE_TICKS.nightStart) return 'noite';
  if (t >= PHASE_TICKS.sunsetStart) return 'pôr do sol';
  return t < 4000 ? 'manhã' : 'tarde';
}

/**
 * Cor da bruma baixa (o horizonte) olhando na direção horizontal (`dx`, `dz`) — a mesma conta que o shader do céu faz na altura 0. A névoa do terreno usa esta cor, então a costa
 * distante some na cor do céu **daquele lado** (mais clara e quente na direção do Sol, mais fria e escura no lado oposto).
 */
export function horizonAt(sky: Sky, dx: number, dz: number): RGB {
  const m = Math.hypot(dx, dz) || 1;
  const gd = (dx / m) * sky.glowDir[0] + (dz / m) * sky.glowDir[2]; // projeção horizontal, sem a altura (olhando para o horizonte)
  const gh = Math.max(0, gd) / (Math.hypot(sky.glowDir[0], sky.glowDir[2]) || 1);
  const cool = clamp01(sky.coolK * (1 - gh) * 0.5);
  const base = mix(sky.fog, [sky.fog[0] * sky.cool[0], sky.fog[1] * sky.cool[1], sky.fog[2] * sky.cool[2]], cool);
  const w = sky.glowK * (0.2 * gh * gh * gh + 0.35 * gh * gh * gh * gh * gh * gh);
  return [Math.min(1, base[0] + sky.glow[0] * w), Math.min(1, base[1] + sky.glow[1] * w), Math.min(1, base[2] + sky.glow[2] * w)];
}

// ---- Saturno (raro) ----
/** Fração dos dias em que Saturno aparece (~1 em cada 8) e meia-largura, em fração do dia, da janela em que fica à vista (~14 s de jogo para cada lado do pico). */
export const SATURN_DAY_CHANCE = 0.12;
const SATURN_WINDOW = 0.0035;
const h32 = (a: number, b: number): number => { let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
/**
 * Quanto de Saturno aparece (0–1) no dia número `day` da partida `seed`, na fração `frac`: em ~12% dos dias há **uma janela curta** em plena luz do dia (a bruma o encobre o resto do tempo);
 * o pico fica numa hora do dia que varia de dia para dia. Determinístico (testes e reabrir o jogo dão o mesmo), puro e sem Math.random.
 */
export function saturnVisibility(day: number, frac: number, seed: number): number {
  if (h32(seed, day) >= SATURN_DAY_CHANCE) return 0;
  const peak = 0.1 + 0.34 * h32(seed ^ 0x5a17, day + 7); // sempre de dia (ticks 2 400–10 560)
  const dist = Math.abs(((frac - peak + 1.5) % 1) - 0.5);
  return Math.exp(-((dist / SATURN_WINDOW) ** 2));
}
