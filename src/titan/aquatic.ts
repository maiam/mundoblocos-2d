import { hash2 } from '../world/random';
import { isLiquidCell, isSolid } from './voxel';
import type { TitanVolume } from './volume';
import type { Fauna, FaunaKind } from './fauna';
import type { FlyEnv } from './flyers';
import { KNOCK_DECAY } from './physics';
import { QUEEN } from './spider';

/**
 * Peixes do Orvalis (ADR 0255): fauna **ambiente** aquática, como os voadores (ADR 0206): nasce em volta de quem joga na água (`ambient.ts`), some ao se afastar e **nunca vai ao save nem ao gerador**.
 * Nadam em 3D dentro de células líquidas (`isLiquidCell`, nunca `=== T.LAKE`); fora d'água caem e somem em `FISH.dryS` s sem espólio. O Salmão (Wiki, Salmon: vida 3, caixa 0,7 × 0,4, cardume de 1 a 5)
 * é passivo e **foge** de quem chega a `FISH.salmao.shy` m; vive em rios, lagos e mar. Puro e sem `Math.random()` (sorteios por `hash2`): testável em Node.
 */
export const isFish = (k: FaunaKind): boolean => k === 'salmao' || k === 'tubarao';
export const isShark = (k: FaunaKind): boolean => k === 'tubarao';

/**
 * **Tubarão** (ADR 0255; invenção do Orvalis, sem Wiki): da água funda do mar **e dos lagos**; **agressivo** com quem estiver ao alcance da vista, vida e dano da **Rainha das Aranhas**
 * (100 / 6, mordida a cada 1,5 s) por decisão do dono. Só se move dentro d'água (quem sai para a terra a mais de `biteRange` da margem fica a salvo); ferido, revida por `rageS` s.
 * Solta Carne de Tubarão e rende XP. Nasce raro (`AMBIENT.shark*`) e longe de quem joga.
 */
export const SHARK = {
  seaRadius: 12, seaMin: 7, // só no mar (ADR 0259): água aberta num raio de 12 m em pelo menos 7 de 8 direções (lago pequeno não conta)
  hp: QUEEN.hp, width: 1.2, height: 1.0,
  swim: 1.6, chase: 3.6, wander: 8,          // m/s e m: a perseguição fica abaixo do nado do jogador sprintando? não: o jogador nada a 2,2 — ele alcança, mas sai da água para se salvar
  sight: 20, loseRange: 30, keepS: 3, rageS: 30,
  biteRange: 2.4, damage: QUEEN.damage, biteGapS: QUEEN.biteGapS,
  spawnDepth: 4,                              // profundidade mínima de água para nascer (mar e lagos)
} as const;

export const FISH = {
  salmao: { hp: 3, width: 0.6, height: 0.5, swim: 1.4, flee: 3.4, shy: 5, wander: 5 }, // m/s e m
  dryS: 4,            // segundos fora d'água até sumir (a Wiki: o salmão sufoca)
  fall: 12,           // gravidade fora d'água (m/s²)
  pauseS: 1.2,        // pausa média entre destinos
  schoolMax: 5,       // membros do cardume por nascimento (a Wiki: grupos de 1 a 5)
  spawnDepth: 2,      // profundidade mínima de água para nascer (células)
} as const;

const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z (o mesmo de `fauna.ts`)

/** O peixe (centro da caixa) está numa célula líquida e fora de sólido? */
const wet = (vol: TitanVolume, x: number, y: number, z: number): boolean => isLiquidCell(vol.get(Math.floor(x), Math.floor(y), Math.floor(z)));

function pickGoal(f: Fauna, vol: TitanVolume, r0: number): { x: number; y: number; z: number } | null {
  const k0 = Math.floor(f.clock * 0.37) + 1;
  for (let i = 0; i < 8; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = r0 * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, y = f.body.y + (hash2(f.seed, k0 + i * 31, 37) - 0.5) * 3;
    if (wet(vol, x, y + 0.25, z)) return { x, y, z };
  }
  return null;
}

/** Um passo do peixe: nada para um destino em volta de `home`, foge de quem chega perto e, ferido, foge no sentido oposto ao do golpe. Fora d'água cai. Devolve se está nadando. */
export function stepFish(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  const shark = isShark(f.kind), K = shark ? { ...FISH.salmao, ...SHARK, flee: SHARK.chase, shy: 0 } : FISH.salmao, b = f.body, pl = env.player;
  if (f.bite !== undefined && f.bite > 0) f.bite -= dt;
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.baby) f.baby = false;
  const inWater = wet(vol, b.x, b.y + K.height / 2, b.z);
  b.inLiquid = inWater;
  if (!inWater) { // encalhou: cai, e some depois de `dryS` s
    f.lost = (f.lost ?? 0) + dt;
    if (f.lost > FISH.dryS) f.gone = true;
    b.vy -= FISH.fall * dt; const ny = b.y + b.vy * dt;
    let land: number | null = null; // varre as células da queda: o passo pode cruzar mais de uma (sem atravessar o chão)
    for (let cy = Math.floor(b.y); cy >= Math.floor(ny) && land === null; cy--) if (isSolid(vol.get(Math.floor(b.x), cy, Math.floor(b.z)))) land = cy + 1;
    if (land !== null) { b.y = Math.max(ny, land); b.vy = 0; } else b.y = ny;
    return { moving: false };
  }
  f.lost = 0; b.vy = 0;
  let dx = 0, dy = 0, dz = 0, mps = 0, bite = false;
  const near = pl ? Math.hypot(b.x - pl.x, b.y - pl.y, b.z - pl.z) : Infinity;
  if (shark) { // tubarão: vê quem está ao alcance e persegue até `loseRange` ou até a raiva acabar; morde a cada `biteGapS`
    const sees = !!pl && near <= SHARK.sight;
    if (sees && f.phase !== 'chase') { f.phase = 'chase'; f.rage = SHARK.keepS; }
    if (f.phase === 'chase') {
      if (sees) f.rage = Math.max(f.rage ?? 0, SHARK.keepS);
      f.rage = (f.rage ?? 0) - dt;
      if (!pl || f.rage <= 0 || near > SHARK.loseRange) { f.phase = 'wander'; f.rage = 0; f.target = undefined; f.home = { x: b.x, z: b.z }; f.goal = { x: b.x, z: b.z }; f.gy = b.y; f.pause = 1; }
      else {
        dx = pl.x - b.x; dy = pl.y + 0.6 - (b.y + K.height / 2); dz = pl.z - b.z; mps = SHARK.chase;
        if (near < SHARK.biteRange && (f.bite ?? 0) <= 0) { bite = true; f.bite = SHARK.biteGapS; }
      }
    }
  }
  if (shark && f.phase === 'chase') { /* já decidiu o rumo */ }
  else if (f.phase === 'panic') {
    if (f.t >= 4) { f.phase = 'wander'; f.home = { x: b.x, z: b.z }; f.goal = { x: b.x, z: b.z }; f.gy = b.y; f.pause = 0.5; f.t = 0; }
    else { dx = b.x - f.from.x; dz = b.z - f.from.z; mps = K.flee; }
  } else if (near < K.shy) { dx = b.x - pl!.x; dy = (b.y - pl!.y) * 0.4; dz = b.z - pl!.z; mps = K.flee; f.home = { x: b.x, z: b.z }; f.pause = 0; }
  else if (f.pause > 0) f.pause -= dt;
  else {
    const gy = f.gy ?? b.y;
    if (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.4 && Math.abs(b.y - gy) < 0.4 || f.stuck > 5) {
      f.pause = FISH.pauseS * (0.5 + hash2(f.seed, Math.floor(f.clock), 5)); f.stuck = 0;
      const g = pickGoal(f, vol, K.wander);
      if (g) { f.goal = { x: g.x, z: g.z }; f.gy = g.y; }
    } else { dx = f.goal.x - b.x; dy = gy - b.y; dz = f.goal.z - b.z; mps = K.swim; f.stuck += dt; }
  }
  const d = Math.hypot(dx, dy, dz);
  if (d < 1e-6 || mps <= 0) return { moving: false, bite };
  const sx = (dx / d) * mps * dt, sy = (dy / d) * mps * dt, sz = (dz / d) * mps * dt;
  if (Math.hypot(dx, dz) > 1e-6) f.yaw = faunaYaw(dx, dz);
  let moved = false;
  // cada eixo só anda se o centro da caixa continua dentro d'água (nunca atravessa sólido nem sai pela superfície)
  const cy = K.height / 2;
  if (wet(vol, b.x + sx, b.y + cy, b.z)) { b.x += sx; moved = true; }
  if (wet(vol, b.x, b.y + cy, b.z + sz)) { b.z += sz; moved = true; }
  if (wet(vol, b.x, b.y + sy, b.z) && wet(vol, b.x, b.y + sy + K.height, b.z)) { b.y += sy; moved = true; }
  if (!moved) f.stuck += dt;
  if (b.kx || b.kz) { // recuo do golpe: só dentro d'água
    const kx = (b.kx ?? 0) * dt, kz = (b.kz ?? 0) * dt;
    if (wet(vol, b.x + kx, b.y + cy, b.z)) b.x += kx;
    if (wet(vol, b.x, b.y + cy, b.z + kz)) b.z += kz;
    const dec = Math.pow(KNOCK_DECAY, dt); b.kx = (b.kx ?? 0) * dec; b.kz = (b.kz ?? 0) * dec;
    if (Math.abs(b.kx) < 0.05) b.kx = 0; if (Math.abs(b.kz) < 0.05) b.kz = 0;
  }
  return { moving: moved, bite };
}

/**
 * Onde o peixe nasce: coluna de água com pelo menos `minDepth` células abertas ao ar por cima; devolve o Y dos pés (`below` células abaixo da superfície) ou `null`.
 * Procura de `y0 + 12` até `y0 − 12` na coluna; o primeiro líquido encontrado é a superfície.
 */
export function findWaterSpot(vol: TitanVolume, x: number, z: number, y0: number, minDepth: number, below: number): number | null {
  for (let y = Math.floor(y0) + 12; y >= Math.floor(y0) - 12; y--) {
    if (!isLiquidCell(vol.get(x, y, z))) continue;
    if (isLiquidCell(vol.get(x, y + 1, z))) return null; // não é a superfície (água sob água ou planta aquática por cima)
    let depth = 0;
    while (isLiquidCell(vol.get(x, y - depth, z)) && depth < 64) depth++;
    return depth >= minDepth ? y - Math.min(below, depth - 1) : null;
  }
  return null;
}

/** O ponto (x, y, z) é mar aberto (ADR 0259): em pelo menos `SHARK.seaMin` de 8 direções há água na mesma altura a `SHARK.seaRadius` m. */
export function isOpenSea(vol: TitanVolume, x: number, y: number, z: number): boolean {
  let n = 0;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (isLiquidCell(vol.get(Math.floor(x + Math.cos(a) * SHARK.seaRadius), y, Math.floor(z + Math.sin(a) * SHARK.seaRadius)))) n++; }
  return n >= SHARK.seaMin;
}
