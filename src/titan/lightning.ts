/**
 * Raios da tempestade do Orvalis (ADR 0222). Puro e sem DOM; o sorteio (`rng`) entra de fora. A Wiki sorteia 1/100 000 por chunk por tick e põe o raio no bloco mais alto da coluna;
 * como aqui o mundo é pequeno e quem joga vê poucos chunks, o sorteio é **adaptado**: um intervalo exponencial (média `meanGapS`) e a coluna sorteada em volta de um jogador.
 * Só visual e som (sem dano nem fogo, decisão do dono). O trovão é sintetizado e chega com atraso pela distância (adaptação: a Wiki não dá o atraso).
 */
export const LIGHTNING = { meanGapS: 25, minGapS: 6, minDist: 12, maxDist: 80, flashS: 0.35, boltS: 0.3, soundMps: 200, soundMaxDelayS: 5, flashFloor: 0.35, flashRange: 150 } as const;

export interface Strike { x: number; y: number; z: number }
export interface LightningState { timer: number }

/** Intervalo até o próximo raio: mínimo + cauda exponencial (média `meanGapS`). */
export const nextGap = (rng: () => number): number => LIGHTNING.minGapS + -Math.log(1 - Math.min(0.999, rng())) * (LIGHTNING.meanGapS - LIGHTNING.minGapS);
export const newLightning = (rng: () => number): LightningState => ({ timer: nextGap(rng) });

/**
 * Passa `dt` segundos; com tempestade e ao menos um jogador, devolve o raio quando o cronômetro vence (x/z em torno de um jogador sorteado, y = topo da coluna `topY`).
 * Sem tempestade o cronômetro para (o próximo raio não vem de imediato quando ela volta).
 */
export function stepLightning(st: LightningState, dt: number, storm: boolean, rng: () => number, centers: ReadonlyArray<{ x: number; z: number }>, topY: (x: number, z: number) => number): Strike | null {
  if (!storm || !centers.length) return null;
  st.timer -= dt;
  if (st.timer > 0) return null;
  st.timer = nextGap(rng);
  const c = centers[Math.floor(rng() * centers.length) % centers.length], a = rng() * Math.PI * 2, d = LIGHTNING.minDist + Math.sqrt(rng()) * (LIGHTNING.maxDist - LIGHTNING.minDist);
  const x = Math.floor(c.x + Math.cos(a) * d), z = Math.floor(c.z + Math.sin(a) * d);
  return { x, y: topY(x, z), z };
}

/** Atraso (s) do trovão a `dist` metros. */
export const thunderDelay = (dist: number): number => Math.min(LIGHTNING.soundMaxDelayS, Math.max(0, dist) / LIGHTNING.soundMps);
/** Volume do trovão (0–1) a `dist` metros. */
export const thunderGain = (dist: number): number => 1 / (1 + Math.max(0, dist) / 80);
/** Força do clarão (0–1) para quem está a `dist` metros: o céu todo clareia, mais forte perto. */
export const flashStrength = (dist: number): number => Math.max(LIGHTNING.flashFloor, 1 - Math.max(0, dist) / LIGHTNING.flashRange);
/** Brilho do clarão `t` segundos depois do raio: dois estouros e uma queda (0–1). */
export function flashLevel(t: number): number {
  if (t < 0 || t >= LIGHTNING.flashS) return 0;
  if (t < 0.07) return 1;
  if (t < 0.12) return 0.25;
  if (t < 0.19) return 0.85;
  return 0.85 * (1 - (t - 0.19) / (LIGHTNING.flashS - 0.19));
}

/** Zigue-zague do raio de `top` a `bottom` em `n` trechos: pontos (x, y, z) determinísticos pela posição do raio (todos os aparelhos veem o mesmo). */
export function boltPath(s: Strike, top: number, n = 12): Array<[number, number, number]> {
  let h = (Math.imul(s.x | 0, 73856093) ^ Math.imul(s.z | 0, 19349663) ^ 0x9e3779b9) >>> 0;
  const r = (): number => { h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 0; return h / 4294967296; };
  const pts: Array<[number, number, number]> = [];
  let x = s.x + 0.5 + (r() - 0.5) * 24, z = s.z + 0.5 + (r() - 0.5) * 24; // começa deslocado na nuvem
  for (let i = 0; i <= n; i++) {
    const k = i / n, y = top + (s.y - top) * k, pull = k * k; // a ponta converge para o ponto de impacto
    pts.push([x + (s.x + 0.5 - x) * pull, y, z + (s.z + 0.5 - z) * pull]);
    x += (r() - 0.5) * 7; z += (r() - 0.5) * 7;
  }
  pts[n] = [s.x + 0.5, s.y, s.z + 0.5];
  return pts;
}
