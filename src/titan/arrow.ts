import { faunaBox, rayAabb, type AabbBox } from './fauna';
import { grunhoAlive, GRUNHO } from './grunho';
import { hitSphere } from './creature';
import type { TitanSession } from './session';
import type { TitanVolume } from './volume';
import { isSolid } from './voxel';

/**
 * Flechas do arco (ADR 0190): projétil com gravidade, sem DOM nem sorteio. Números da Wiki como base (flecha com carga cheia = 60 m/s, dano 6, gravidade 20 m/s²) e **adaptações do Orvalis**: a carga
 * é o tempo desde o último disparo (toque dispara; não há segurar), tiro na cabeça +50 %, a flecha some ao bater (sem ficar cravada).
 */
export const ARROW_GRAVITY = 20;
export const ARROW_MAX_SPEED = 60;
export const ARROW_MAX_DAMAGE = 6;
/** Tempo para a carga encher (s) e carga mínima para disparar (Wiki: 0,1 de força ≈ 0,15 da barra). */
export const BOW_DRAW_S = 1, BOW_MIN_PROGRESS = 0.15;
export const HEADSHOT_MULT = 1.5, HEADSHOT_FROM = 0.75; // a faixa de cima (25 %) da caixa
export const ARROW_LIFE_S = 6;
/** Força do disparo para o progresso `p` da barra (Wiki: (p² + 2p) / 3, no máximo 1). */
export const bowPower = (p: number): number => Math.min(1, (p * p + 2 * p) / 3);
export const bowProgress = (sinceS: number): number => Math.min(1, Math.max(0, sinceS / BOW_DRAW_S));

export interface Arrow { id: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; /** Quem atirou (id do jogador na sala; `eu` no aparelho). */ owner: string; /** Dano na saída (já escalado pela força). */ dmg: number }
export type ArrowTargetKind = 'fauna' | 'grunho' | 'creature';
export interface ArrowTarget { kind: ArrowTargetKind; index: number; box: AabbBox }

/** Flecha nova em `(x, y, z)` na direção `(dx, dy, dz)` (qualquer tamanho) com a força `power` (0..1). */
export function newArrow(id: string, owner: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, power: number): Arrow {
  const m = Math.hypot(dx, dy, dz) || 1, v = ARROW_MAX_SPEED * power;
  return { id, owner, x, y, z, vx: (dx / m) * v, vy: (dy / m) * v, vz: (dz / m) * v, age: 0, dmg: ARROW_MAX_DAMAGE * power };
}

/** Caixas de acerto dos alvos vivos da sessão (animais de fazenda, Grunhos e Farejadores). */
export function arrowTargets(s: TitanSession): ArrowTarget[] {
  const out: ArrowTarget[] = [];
  s.fauna.forEach((f, index) => { if (f.hp > 0) out.push({ kind: 'fauna', index, box: faunaBox(f) }); });
  s.grunhos.forEach((g, index) => { if (grunhoAlive(g)) { const h = GRUNHO.width / 2; out.push({ kind: 'grunho', index, box: { x0: g.body.x - h, y0: g.body.y, z0: g.body.z - h, x1: g.body.x + h, y1: g.body.y + GRUNHO.height, z1: g.body.z + h } }); } });
  s.creatures.forEach((f, index) => { if (f.hp > 0) { const c = hitSphere(f); out.push({ kind: 'creature', index, box: { x0: c.x - c.r, y0: c.y - c.r, z0: c.z - c.r, x1: c.x + c.r, y1: c.y + c.r, z1: c.z + c.r } }); } });
  return out;
}

export interface ArrowStep { state: 'fly' | 'block' | 'hit' | 'gone'; target?: ArrowTarget; headshot?: boolean }

/** Avança a flecha `dt` s: gravidade, depois o trecho percorrido contra os alvos e os blocos sólidos. Devolve o que houve (o chamador aplica o dano e tira a flecha se não for `fly`). */
export function stepArrow(a: Arrow, dt: number, vol: TitanVolume, targets: readonly ArrowTarget[]): ArrowStep {
  a.age += dt;
  if (a.age > ARROW_LIFE_S) return { state: 'gone' };
  a.vy -= ARROW_GRAVITY * dt;
  const dx = a.vx * dt, dy = a.vy * dt, dz = a.vz * dt, len = Math.hypot(dx, dy, dz);
  if (len < 1e-9) return { state: 'fly' };
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let best: { t: number; target: ArrowTarget } | null = null;
  for (const target of targets) {
    const t = rayAabb(a.x, a.y, a.z, ux, uy, uz, target.box);
    if (t !== null && t <= len && (!best || t < best.t)) best = { t, target };
  }
  let tBlock = Infinity;
  for (let d = 0; d <= len; d += 0.25) { // amostras a cada 0,25 m: o bloco mais perto no trecho
    if (isSolid(vol.get(Math.floor(a.x + ux * d), Math.floor(a.y + uy * d), Math.floor(a.z + uz * d)))) { tBlock = d; break; }
  }
  if (best && best.t <= tBlock) {
    const hy = a.y + uy * best.t, b = best.target.box;
    a.x += ux * best.t; a.y = hy; a.z += uz * best.t;
    return { state: 'hit', target: best.target, headshot: hy >= b.y0 + (b.y1 - b.y0) * HEADSHOT_FROM };
  }
  if (tBlock !== Infinity) return { state: 'block' };
  a.x += dx; a.y += dy; a.z += dz;
  return { state: 'fly' };
}
