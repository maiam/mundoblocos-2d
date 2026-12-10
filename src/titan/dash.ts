/** Esquiva do jogador (ADR 0189): impulso curto na direção do movimento, com invulnerabilidade só enquanto dura e recarga. Puro; o impulso entra por `Body.kx/kz` (decai em `physics`). */
export const DASH_KNOCK_SPEED = 20; // m/s iniciais (decaem por KNOCK_DECAY: ≈ 3 m no total)
export const DASH_INVULN_S = 0.3;
export const DASH_COOLDOWN_S = 2;
export interface DashState { /** Fim da invulnerabilidade (ms). */ until: number; /** Quando a esquiva volta (ms). */ readyAt: number }
export const newDash = (): DashState => ({ until: 0, readyAt: 0 });
export const dashReady = (d: DashState, nowMs: number): boolean => nowMs >= d.readyAt;
export const dashActive = (d: DashState, nowMs: number): boolean => nowMs < d.until;
/** Começa a esquiva (se a recarga acabou) e devolve o impulso `{kx, kz}` na direção `(dx, dz)` (já normalizada ou não); `null` = ainda em recarga ou sem direção. */
export function startDash(d: DashState, nowMs: number, dx: number, dz: number, cooldownMult = 1): { kx: number; kz: number } | null {
  const m = Math.hypot(dx, dz);
  if (!dashReady(d, nowMs) || m < 1e-6) return null;
  d.until = nowMs + DASH_INVULN_S * 1000; d.readyAt = nowMs + DASH_COOLDOWN_S * cooldownMult * 1000;
  return { kx: (dx / m) * DASH_KNOCK_SPEED, kz: (dz / m) * DASH_KNOCK_SPEED };
}
