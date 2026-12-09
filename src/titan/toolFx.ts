import { toolOf, type ToolKind } from './items';
import type { BurstFx } from './particles';

/**
 * Assinatura de cada ferramenta (ADR 0196): gesto da mão (`render/heldPose.ts`), rastro no ar, som e partículas.
 * Puro (sem THREE, sem DOM, sem `Math.random()`): a tabela abaixo é a única fonte dos números; o jogo, o renderer e o som só a leem.
 * Efeito só do próprio jogador (fora do save e da rede); a Wiki não define nada disso, são adaptações do Orvalis (a confirmar no aparelho).
 */
export type FxKind = ToolKind;

/** Efeito do item na mão, ou `null` (mão vazia, bloco, comida…: sem assinatura). A adaga do Titã usa a da espada. */
export function fxOf(item: number | null | undefined): FxKind | null {
  const t = toolOf(item);
  return t ? t.kind : null;
}

/** Rastro de ar do golpe: um crescente achatado na tela da mão (espaço de câmera da mão, −Z à frente). */
export interface TrailSpec {
  /** Centro do arco (m), distância à frente (`z`, negativo) e giro do plano em graus. */
  x: number; y: number; z: number; rot: number;
  /** Raio médio (m), espessura máxima (m), início e extensão do arco em graus (0° = direita, anti-horário). */
  r: number; w: number; start: number; len: number;
  /** Cor (0xRRGGBB), cor do golpe crítico e opacidade máxima. */
  color: number; crit: number; alpha: number;
}

/** Sabor das partículas de quebra por ferramenta; `1` em tudo = o comportamento de antes (ADR 0177). */
export interface ParticleFlavor {
  /** Multiplicadores da contagem, do tamanho, da velocidade, da vida, da gravidade e do quique. */
  count: number; size: number; speed: number; life: number; gravity: number; bounce: number;
  /** Faíscas extras por golpe e na rajada final (só sobre rocha e gelo: `sparksOn`). */
  sparksMine: number; sparksBreak: number;
}

export interface ToolFxSpec {
  trail: TrailSpec;
  particles: ParticleFlavor;
}

const P = (o: Partial<ParticleFlavor>): ParticleFlavor => ({ count: 1, size: 1, speed: 1, life: 1, gravity: 1, bounce: 1, sparksMine: 0, sparksBreak: 0, ...o });

/** A tabela. Picareta: arco vertical que faísca na rocha; machado: leque largo e lascas grandes; pá: arco baixo e torrões sem quique; enxada: risco curto e poeira; espada: meia-lua lateral; clava: arco curto e grosso; arco: fio fino. */
export const TOOL_FX: Readonly<Record<FxKind, ToolFxSpec>> = {
  pick: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 80, r: 0.26, w: 0.075, start: 30, len: 120, color: 0xe6edf7, crit: 0xffd36a, alpha: 0.55 }, particles: P({ size: 1.1, sparksMine: 2, sparksBreak: 6 }) },
  axe: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 35, r: 0.29, w: 0.165, start: 20, len: 150, color: 0xf2ead2, crit: 0xffd36a, alpha: 0.5 }, particles: P({ count: 1.5, size: 1.5, speed: 1.1, life: 1.15 }) },
  shovel: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: -20, r: 0.22, w: 0.105, start: 210, len: 110, color: 0xd9c8a4, crit: 0xffd36a, alpha: 0.55 }, particles: P({ size: 1.3, speed: 0.8, gravity: 1.2, bounce: 0 }) },
  hoe: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 0, r: 0.17, w: 0.1, start: 215, len: 80, color: 0xcdbb98, crit: 0xffd36a, alpha: 0.55 }, particles: P({ count: 2, size: 0.65, speed: 0.7, life: 0.7, gravity: 0.4 }) },
  sword: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 0, r: 0.3, w: 0.105, start: 30, len: 120, color: 0xffffff, crit: 0xffd36a, alpha: 0.65 }, particles: P({}) },
  dagger: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 0, r: 0.24, w: 0.075, start: 30, len: 110, color: 0xffffff, crit: 0xffd36a, alpha: 0.6 }, particles: P({}) },
  club: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 55, r: 0.22, w: 0.225, start: 30, len: 100, color: 0xe8dcc0, crit: 0xffd36a, alpha: 0.45 }, particles: P({ size: 1.2, speed: 1.1 }) },
  bow: { trail: { x: 0.04, y: -0.04, z: -0.5, rot: 0, r: 0.22, w: 0.03, start: 60, len: 60, color: 0xf2f0e4, crit: 0xffd36a, alpha: 0.4 }, particles: P({}) },
};

/** Material onde a ferramenta faísca: só rocha e gelo (e nunca areia). */
export const sparksOn = (material: string | null | undefined): boolean => material === 'rock' || material === 'ice';

/** Sabor das partículas da ferramenta `fx` ao quebrar sobre `material` (faísca só em rocha e gelo); `undefined` sem ferramenta = comportamento de antes. */
export function burstFxOf(fx: FxKind | null | undefined, material: string | null | undefined): BurstFx | undefined {
  return fx ? { flavor: TOOL_FX[fx].particles, sparks: sparksOn(material) } : undefined;
}

/** Segmentos do crescente. */
export const TRAIL_SEGMENTS = 20;

/** Opacidade do rastro no progresso `p` (0–1) do golpe: nasce em 0,1, pico em 0,4 e some até 0,8. Zero fora disso. */
export function trailAlpha(p: number): number {
  if (p <= 0.1 || p >= 0.8) return 0;
  return p < 0.4 ? (p - 0.1) / 0.3 : (0.8 - p) / 0.4;
}

/** Quanto do arco já foi riscado no progresso `p`: cresce de 0 a 1 em p = 0 → 0,6 (ease-out) e fica. */
export function trailReach(p: number): number {
  if (p <= 0) return 0;
  const u = Math.min(1, p / 0.6);
  return Math.sin(u * Math.PI / 2);
}

/** Malha plana do crescente (centro na origem, plano XY): faixa de `TRAIL_SEGMENTS` quadriláteros, espessura `w · sin(tπ)` (afina nas pontas). Posições (x, y, z = 0) e índices dos triângulos. */
export function crescent(spec: Pick<TrailSpec, 'r' | 'w' | 'start' | 'len'>, n = TRAIL_SEGMENTS): { positions: number[]; indices: number[] } {
  const positions: number[] = [], indices: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (spec.start + spec.len * t) * Math.PI / 180, half = spec.w * Math.sin(t * Math.PI) / 2;
    positions.push(Math.cos(a) * (spec.r - half), Math.sin(a) * (spec.r - half), 0, Math.cos(a) * (spec.r + half), Math.sin(a) * (spec.r + half), 0);
    if (i < n) { const k = i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return { positions, indices };
}

/** Uma camada de som sintetizado (Web Audio, sem arquivos; `gameAudio.ts` as toca com variação de tom): tom que desliza ou ruído filtrado. `at` = atraso em s. */
export type SoundLayer =
  | { k: 'tone'; at?: number; f0: number; f1: number; dur: number; type: 'sine' | 'square' | 'sawtooth' | 'triangle'; vol: number; lp?: number }
  | { k: 'noise'; at?: number; dur: number; f: number; to?: number; q: number; vol: number; type?: 'bandpass' | 'lowpass' | 'highpass'; att?: number };

export interface ToolSound {
  /** Sopro do ar no começo de cada golpe (mineração e combate). */
  swish: readonly SoundLayer[];
  /** Impacto no animal ou no Grunho (some do `playStrike` genérico quando houver). */
  strike: readonly SoundLayer[];
  /** Camada extra sobre o golpe seco do bloco, por material (`any` vale para os que não têm entrada própria). */
  hit: Readonly<Partial<Record<'rock' | 'sand' | 'ice' | 'any', readonly SoundLayer[]>>>;
}

const N = (o: Omit<Extract<SoundLayer, { k: 'noise' }>, 'k'>): SoundLayer => ({ k: 'noise', ...o });
const TN = (o: Omit<Extract<SoundLayer, { k: 'tone' }>, 'k'>): SoundLayer => ({ k: 'tone', ...o });
const TINK: readonly SoundLayer[] = [TN({ f0: 2600, f1: 1900, dur: 0.06, type: 'square', vol: 0.1, lp: 6000 }), TN({ at: 0.01, f0: 3900, f1: 3000, dur: 0.04, type: 'sine', vol: 0.06 })];
const SHING: readonly SoundLayer[] = [TN({ f0: 2200, f1: 1300, dur: 0.12, type: 'sawtooth', vol: 0.14, lp: 7000 }), N({ dur: 0.08, f: 4000, q: 0.8, vol: 0.14, type: 'highpass' })];

/** Receitas de som por ferramenta (ADR 0196). Picareta: "tink" metálico na rocha e no gelo, abafado na areia; machado: "thunk" oco; pá: raspão; enxada: baque macio; espada: "shing"; clava: baque grave; arco: já tem o estalo do disparo. */
export const TOOL_SOUND: Readonly<Record<FxKind, ToolSound>> = {
  pick: { swish: [N({ dur: 0.08, f: 2600, to: 1800, q: 0.8, vol: 0.09, att: 0.01 })], strike: [], hit: { rock: TINK, ice: TINK, sand: [N({ dur: 0.08, f: 500, q: 0.7, vol: 0.08, type: 'lowpass' })] } },
  axe: { swish: [N({ dur: 0.17, f: 900, to: 400, q: 0.7, vol: 0.14, att: 0.03 })], strike: [], hit: { any: [TN({ f0: 240, f1: 120, dur: 0.09, type: 'triangle', vol: 0.3 }), N({ dur: 0.1, f: 400, q: 0.8, vol: 0.2, type: 'lowpass' })] } },
  shovel: { swish: [N({ dur: 0.15, f: 700, to: 350, q: 0.7, vol: 0.11, type: 'lowpass', att: 0.04 })], strike: [], hit: { any: [N({ dur: 0.15, f: 1100, to: 600, q: 0.7, vol: 0.16, att: 0.02 }), N({ at: 0.03, dur: 0.08, f: 300, q: 0.8, vol: 0.12, type: 'lowpass' })] } },
  hoe: { swish: [N({ dur: 0.1, f: 1300, to: 800, q: 0.8, vol: 0.09, att: 0.01 })], strike: [], hit: { any: [N({ dur: 0.1, f: 700, q: 0.8, vol: 0.15, type: 'lowpass' }), TN({ f0: 100, f1: 60, dur: 0.08, type: 'triangle', vol: 0.2 })] } },
  sword: { swish: [N({ dur: 0.11, f: 3400, to: 1800, q: 1.2, vol: 0.13, att: 0.015 }), TN({ f0: 1400, f1: 700, dur: 0.08, type: 'sine', vol: 0.05 })], strike: SHING, hit: {} },
  dagger: { swish: [N({ dur: 0.09, f: 3800, to: 2200, q: 1.2, vol: 0.11, att: 0.012 })], strike: SHING, hit: {} },
  club: { swish: [N({ dur: 0.22, f: 450, to: 250, q: 0.6, vol: 0.18, att: 0.05 })], strike: [TN({ f0: 120, f1: 45, dur: 0.16, type: 'triangle', vol: 0.4 }), N({ dur: 0.14, f: 250, q: 0.7, vol: 0.3, type: 'lowpass' })], hit: { any: [TN({ f0: 110, f1: 60, dur: 0.1, type: 'triangle', vol: 0.3 })] } },
  bow: { swish: [], strike: [], hit: {} },
};
