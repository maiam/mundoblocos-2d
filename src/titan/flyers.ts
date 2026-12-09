import { hash2 } from '../world/random';
import { isSolid, isGlass, isLeaves, T } from './voxel';
import type { TitanVolume } from './volume';
import type { Fauna, FaunaKind } from './fauna';

/**
 * Voadores do Orvalis (ADR 0206): **passarinho** (voa de dia, pousa e dorme nas folhas à noite) e **morcego** (de dia fica pendurado no teto de um lugar escuro, à noite voa; não ataca, mas
 * revida se for ferido). Fauna **ambiente**: nascem em volta de quem joga (`ambient.ts`), somem ao se afastar, nunca vão ao save. Puro e sem `Math.random()` (sorteios por `hash2` do `seed`).
 * O morcego segue a Minecraft Wiki (Bat: vida 6, caixa 0,5 × 0,9, pendura-se sob bloco sólido, foge se alguém chega perto, luz ≤ 3, sem espólio); o passarinho é original do Orvalis.
 */
export const isFlyer = (k: FaunaKind): boolean => k === 'passaro' || k === 'morcego';

/** Cor do passarinho (ADR 0207): 0 azul, 1 amarelo, fixa pelo id — todos os aparelhos veem a mesma. */
export const birdVariant = (id: string): 0 | 1 => ([...id].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 11) >>> 3) & 1 ? 1 : 0;

/** O que o voador precisa saber do mundo no passo: se é noite e onde está o jogador mais perto (a sala escolhe o mais perto de cada voador). */
export interface FlyEnv { night: boolean; player: { x: number; y: number; z: number } | null }

export const FLYER = {
  passaro: { height: 0.3, wander: 10, minAlt: 1.5, maxAlt: 5, fear: 3.5, sleepFear: 2, perchRadius: 14, restS: [4, 9] as const, lostS: 20 },
  morcego: { height: 0.9, wander: 6, minAlt: 1, maxAlt: 5, disturb: 3, roostRadius: 24, skyMax: 3, biteGapS: 1, biteRange: 1.1, damage: 1, loseRange: 16, chaseSpeed: 4.8, lostS: 20, panicS: 8 },
} as const;
const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z (o mesmo de `fauna.ts`)
const PERCH_RETRY_S = 5;
const FOREVER = 1e9;

type P3 = { x: number; y: number; z: number };

const free = (vol: TitanVolume, x: number, y: number, z: number): boolean => !isSolid(vol.get(Math.floor(x), Math.floor(y), Math.floor(z)));
const fits = (vol: TitanVolume, x: number, y: number, z: number, h: number): boolean => free(vol, x, y + 0.05, z) && free(vol, x, y + h / 2, z) && free(vol, x, y + h - 0.05, z);

/** Primeira superfície sólida (ou água) abaixo de `y`, até `down` m: a altura do chão da coluna, ou `null`. */
function groundBelow(vol: TitanVolume, x: number, y: number, z: number, down = 24): number | null {
  const cx = Math.floor(x), cz = Math.floor(z);
  for (let cy = Math.floor(y); cy > Math.floor(y) - down; cy--) if (vol.get(cx, cy, cz) !== T.AIR && !isFlyThrough(vol.get(cx, cy, cz))) return cy + 1;
  return null;
}
const isFlyThrough = (id: number): boolean => !isSolid(id) && id !== T.LAKE;

/** Anda até o ponto a `speed` m/s sem atravessar bloco: tenta o passo inteiro, depois cada eixo; devolve se saiu do lugar. */
function flyTo(f: Fauna, vol: TitanVolume, t: P3, speed: number, dt: number, h: number): boolean {
  const b = f.body, dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, d = Math.hypot(dx, dy, dz);
  if (d < 1e-6) return false;
  const k = Math.min(speed * dt, d) / d, sx = dx * k, sy = dy * k, sz = dz * k;
  if (Math.hypot(dx, dz) > 0.05) f.yaw = faunaYaw(dx, dz);
  for (const [mx, my, mz] of [[sx, sy, sz], [sx, 0, sz], [sx, sy, 0], [0, sy, sz], [sx, 0, 0], [0, 0, sz], [0, sy, 0]] as const) {
    if (mx === 0 && my === 0 && mz === 0) continue;
    if (fits(vol, b.x + mx, b.y + my, b.z + mz, h)) { b.x += mx; b.y += my; b.z += mz; return true; }
  }
  return false;
}

/** Ponto de voo livre perto de `f.home`: a uma altura entre `minAlt` e `maxAlt` acima do chão da coluna. */
function pickAirGoal(f: Fauna, vol: TitanVolume, radius: number, minAlt: number, maxAlt: number, h: number): P3 {
  const k0 = Math.floor(f.clock * 0.37) + 1;
  for (let i = 0; i < 6; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = radius * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, g = groundBelow(vol, x, f.body.y + 8, z);
    if (g === null) continue;
    const y = g + minAlt + hash2(f.seed, k0 + i * 31, 37) * (maxAlt - minAlt);
    if (fits(vol, x, y, z, h)) return { x, y, z };
  }
  return { x: f.body.x, y: f.body.y, z: f.body.z };
}

/** Folha de árvore com ar em cima: o poleiro do passarinho (pés no topo da folha). A mais perto de (x, y, z) em `radius` m; `null` sem nenhuma. */
export function findLeafPerch(vol: TitanVolume, x: number, y: number, z: number, radius: number = FLYER.passaro.perchRadius): P3 | null {
  let best: P3 | null = null, bd = Infinity;
  const cx = Math.floor(x), cz = Math.floor(z), cy = Math.floor(y);
  for (let dx = -radius; dx <= radius; dx += 2) for (let dz = -radius; dz <= radius; dz += 2) {
    const d0 = Math.hypot(dx, dz);
    if (d0 > radius || d0 >= bd) continue;
    for (let yy = cy + 12; yy >= cy - 12; yy--) {
      if (isLeaves(vol.get(cx + dx, yy, cz + dz)) && vol.get(cx + dx, yy + 1, cz + dz) === T.AIR && vol.get(cx + dx, yy + 2, cz + dz) === T.AIR) {
        const d = Math.hypot(dx, dz, (yy - cy) * 0.5);
        if (d < bd) { bd = d; best = { x: cx + dx + 0.5, y: yy + 1, z: cz + dz + 0.5 }; }
        break;
      }
    }
  }
  return best;
}

/** Célula escura sob um teto sólido (Wiki: luz ≤ 3, bloco sólido por cima, ao menos 1,5 de ar): `y` é a face de baixo do teto, de onde o morcego pende. */
export const isBatRoost = (vol: TitanVolume, cx: number, cy: number, cz: number): boolean => {
  if (vol.get(cx, cy, cz) !== T.AIR || vol.get(cx, cy - 1, cz) !== T.AIR) return false;
  const c = vol.get(cx, cy + 1, cz);
  return isSolid(c) && !isLeaves(c) && !isGlass(c) && c !== T.LAKE && vol.skyLight(cx, cy, cz) <= FLYER.morcego.skyMax;
};
export function findBatRoost(vol: TitanVolume, x: number, y: number, z: number, radius: number = FLYER.morcego.roostRadius): P3 | null {
  let best: P3 | null = null, bd = Infinity;
  const cx = Math.floor(x), cz = Math.floor(z), cy = Math.floor(y);
  for (let dx = -radius; dx <= radius; dx += 2) for (let dz = -radius; dz <= radius; dz += 2) {
    const d0 = Math.hypot(dx, dz);
    if (d0 > radius || d0 >= bd) continue;
    for (let yy = cy + 12; yy >= cy - 12; yy--) {
      if (isBatRoost(vol, cx + dx, yy, cz + dz)) {
        const d = Math.hypot(dx, dz, yy - cy);
        if (d < bd) { bd = d; best = { x: cx + dx + 0.5, y: yy + 1, z: cz + dz + 0.5 }; }
        break;
      }
    }
  }
  return best;
}

const dist2d = (f: Fauna, p: P3): number => Math.hypot(f.body.x - p.x, f.body.z - p.z);

/** Um passo de um voador (passarinho ou morcego). `bite` = o morcego mordeu nesta passada (o chamador aplica o dano em quem está perto). */
export function stepFlyer(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.baby) f.baby = false;
  return f.kind === 'passaro' ? stepBird(f, vol, dt, env) : stepBat(f, vol, dt, env);
}

function stepBird(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean } {
  const K = FLYER.passaro, b = f.body, h = K.height, pl = env.player;
  const near = pl ? Math.hypot(b.x - pl.x, b.z - pl.z) < (f.pause > 1e6 ? K.sleepFear : K.fear) && Math.abs(b.y - pl.y) < 4 : false;
  const scare = (): void => { f.phase = 'panic'; f.t = 0; f.roost = undefined; if (pl) f.from = { x: pl.x, z: pl.z }; };
  if (f.phase === 'roost') {
    if (near) { scare(); return { moving: true }; }
    if (!env.night && f.pause > 1e6) f.pause = hash2(f.seed, Math.floor(f.clock), 61) * 8; // amanheceu: cada um acorda no seu tempo
    f.pause -= dt;
    if (f.pause <= 0) { f.phase = 'wander'; f.roost = undefined; f.home = { x: b.x, z: b.z }; f.goal = { x: b.x, z: b.z }; f.gy = b.y + 2; f.stuck = 0; }
    else return { moving: false };
  }
  if (f.phase === 'panic') {
    if (f.t >= 5) { f.phase = 'wander'; f.home = { x: b.x, z: b.z }; f.gy = undefined; f.goal = { x: b.x, z: b.z }; f.pause = 0; }
    else {
      const a = Math.atan2(b.z - f.from.z, b.x - f.from.x) + (hash2(f.seed, Math.floor(f.clock * 2), 41) - 0.5) * 1.2, g = groundBelow(vol, b.x, b.y + 8, b.z) ?? b.y;
      flyTo(f, vol, { x: b.x + Math.cos(a) * 5, y: Math.min(g + 6, b.y + 2.5), z: b.z + Math.sin(a) * 5 }, 5.5, dt, h);
      return { moving: true };
    }
  }
  // wander: voo livre de dia; à noite procura a folha onde dormir
  if (env.night && !f.roost) {
    if (f.pause > 0) f.pause -= dt;
    else {
      const p = findLeafPerch(vol, b.x, b.y, b.z);
      if (p) { f.roost = p; f.lost = 0; } else { f.pause = PERCH_RETRY_S; f.lost = (f.lost ?? 0) + PERCH_RETRY_S; if (f.lost >= K.lostS) f.gone = true; }
    }
    if (!f.roost) return { moving: true }; // sem poleiro por enquanto: paira onde está (não se afasta da árvore que talvez esteja a vista)
  }
  if (f.roost) {
    const r = f.roost;
    if (dist2d(f, r) < 0.3 && Math.abs(b.y - r.y) < 0.4) {
      b.x = r.x; b.y = r.y; b.z = r.z; f.phase = 'roost'; f.pause = env.night ? FOREVER : K.restS[0] + hash2(f.seed, Math.floor(f.clock), 67) * (K.restS[1] - K.restS[0]);
      return { moving: false };
    }
    flyTo(f, vol, { x: r.x, y: r.y, z: r.z }, 3.2, dt, h);
    return { moving: true };
  }
  if (!env.night && Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.8 && Math.abs(b.y - (f.gy ?? b.y)) < 0.8) { // chegou: às vezes descansa numa folha, senão segue
    f.goal = { x: b.x, z: b.z }; f.gy = undefined;
    if (hash2(f.seed, Math.floor(f.clock) + 7, 53) < 0.3) { const p = findLeafPerch(vol, b.x, b.y, b.z, 10); if (p) { f.roost = p; return { moving: true }; } }
  }
  if (f.gy === undefined || (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.8 && Math.abs(b.y - f.gy) < 0.8) || f.stuck > 6) {
    const g = pickAirGoal(f, vol, K.wander, K.minAlt, K.maxAlt, h);
    f.goal = { x: g.x, z: g.z }; f.gy = g.y; f.stuck = 0;
  }
  const moved = flyTo(f, vol, { x: f.goal.x, y: f.gy, z: f.goal.z }, 3.2, dt, h);
  f.stuck = moved ? Math.max(0, f.stuck - dt) : f.stuck + dt * 2;
  return { moving: true };
}

function stepBat(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  const K = FLYER.morcego, b = f.body, h = K.height, pl = env.player;
  if (f.bite !== undefined && f.bite > 0) f.bite -= dt;
  if (f.pause > 0 && f.phase !== 'roost') f.pause -= dt;
  const flyOff = (): void => { f.phase = 'wander'; f.roost = undefined; f.pause = K.panicS; f.home = { x: b.x, z: b.z }; f.gy = undefined; f.stuck = 0; };
  if (f.phase === 'roost') { // pendurado: acorda se alguém chega perto, se anoitece ou se o teto some (Wiki)
    const r = f.roost;
    const ceil = r ? isSolid(vol.get(Math.floor(r.x), Math.floor(r.y), Math.floor(r.z))) : false;
    if (!r || !ceil || env.night || (pl && Math.hypot(b.x - pl.x, b.z - pl.z) < K.disturb && Math.abs(b.y - pl.y) < 3)) { if (pl && r) f.from = { x: pl.x, z: pl.z }; flyOff(); if (!r || !ceil) f.pause = 3; }
    else { b.y = r.y - h; return { moving: false }; }
  }
  if (f.phase === 'chase') {
    f.rage = (f.rage ?? 0) - dt;
    const tgt = pl, d = tgt ? Math.hypot(b.x - tgt.x, b.z - tgt.z) : Infinity;
    if (!tgt || f.rage <= 0 || d > K.loseRange) { f.phase = 'wander'; f.rage = 0; f.target = undefined; f.home = { x: b.x, z: b.z }; f.gy = undefined; f.pause = 2; }
    else {
      const wob = Math.sin(f.clock * 9) * 0.35;
      flyTo(f, vol, { x: tgt.x, y: tgt.y + 0.9 + wob, z: tgt.z }, K.chaseSpeed, dt, h);
      let bite = false;
      if (Math.hypot(b.x - tgt.x, b.z - tgt.z) < K.biteRange && Math.abs(b.y + h / 2 - (tgt.y + 0.9)) < 1.4 && (f.bite ?? 0) <= 0) { bite = true; f.bite = K.biteGapS; }
      return { moving: true, bite };
    }
  }
  if (f.phase === 'panic') f.phase = 'wander';
  // de dia procura um teto escuro onde se pendurar; à noite voa solto em volta do ponto onde está
  if (!env.night && f.pause <= 0 && !f.roost) {
    const r = findBatRoost(vol, b.x, b.y, b.z);
    if (r) { f.roost = r; f.lost = 0; } else { f.pause = PERCH_RETRY_S; f.lost = (f.lost ?? 0) + PERCH_RETRY_S; if (f.lost >= K.lostS) f.gone = true; }
  }
  if (f.roost && !env.night) {
    const r = f.roost;
    if (Math.hypot(b.x - r.x, b.z - r.z) < 0.35 && Math.abs(b.y + h - r.y) < 0.5) { b.x = r.x; b.z = r.z; b.y = r.y - h; f.phase = 'roost'; return { moving: false }; }
    if (!flyTo(f, vol, { x: r.x, y: r.y - h, z: r.z }, K.chaseSpeed * 0.8, dt, h)) f.roost = undefined; // caminho fechado: tenta de novo mais tarde
    return { moving: true };
  }
  if (f.roost && env.night) f.roost = undefined;
  if (f.gy === undefined || Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.7 && Math.abs(b.y - f.gy) < 0.7 || f.stuck > 1.6) {
    const g = pickAirGoal(f, vol, K.wander, K.minAlt, K.maxAlt, h);
    f.goal = { x: g.x, z: g.z }; f.gy = g.y; f.stuck = 0; f.home = { x: (f.home.x * 3 + b.x) / 4, z: (f.home.z * 3 + b.z) / 4 };
  }
  const moved = flyTo(f, vol, { x: f.goal.x, y: f.gy, z: f.goal.z }, K.chaseSpeed * 0.75 + Math.sin(f.clock * 5) * 0.6, dt, h);
  f.stuck = moved ? f.stuck + dt * 0.4 : f.stuck + dt * 2;
  return { moving: true };
}
