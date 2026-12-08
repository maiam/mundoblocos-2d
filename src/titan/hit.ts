import type { Body } from './physics';
/** Invulnerabilidade e recuo de golpe (ADR 0188). Puro, sem dependências: lido por combat.ts e pelos mobs. */
/** Invulnerabilidade após dano (ADR 0188, Wiki: 10 tiques): dentro da janela só vale o que passa do último dano (a diferença); fora, vale tudo. */
export const INVULN_S = 0.5;
export function invulnDamage(sinceHurtS: number, lastDamage: number, damage: number): number {
  if (sinceHurtS >= INVULN_S) return damage;
  return Math.max(0, damage - lastDamage);
}
/** Recuo horizontal (m/s) ao golpear e ao ser golpeado, e impulso vertical curto; números adaptados (a Wiki não os dá em m/s). */
export const KNOCK_SPEED = 6, KNOCK_UP = 0.15;
/** Velocidade de recuo `{kx, kz}` que afasta `(tx, tz)` de `(fromX, fromZ)`; sem direção, nenhum. */
export function knockFrom(fromX: number, fromZ: number, tx: number, tz: number, speed = KNOCK_SPEED): { kx: number; kz: number } {
  const dx = tx - fromX, dz = tz - fromZ, m = Math.hypot(dx, dz);
  return m < 1e-6 ? { kx: 0, kz: 0 } : { kx: (dx / m) * speed, kz: (dz / m) * speed };
}
/** Empurra o corpo de um mob para longe de quem bateu (`from`); sem origem, nada. O recuo decai em `physics.stepOnce` (`Body.kx/kz`). */
export function knockMob(b: Body, fromX?: number, fromZ?: number, scale = 1): void {
  if (fromX === undefined || fromZ === undefined) return;
  const k = knockFrom(fromX, fromZ, b.x, b.z, KNOCK_SPEED * scale);
  b.kx = k.kx; b.kz = k.kz;
  if (b.onGround) { b.vy = Math.max(b.vy, 3.2); b.onGround = false; } // o pulinho do recuo (≈ 0,15 m)
}
