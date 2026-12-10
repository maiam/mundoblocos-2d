import { hash2 } from '../world/random';
import { stepBody } from './physics';
import { isSolid, T } from './voxel';
import type { TitanVolume } from './volume';
import type { Fauna, FaunaKind } from './fauna';
import type { FlyEnv } from './flyers';

/**
 * Cobra pequena do Orvalis (ADR 0238; invenção do Orvalis: a Minecraft Wiki não tem cobra). Fauna **ambiente de floresta**, como o morcego (ADR 0206): nasce em volta de quem joga (`ambient.ts`), some ao se afastar
 * e nunca vai ao save nem ao gerador. **Só ataca revidando**: sem ser ferida, passeia e se afasta devagar de quem chega perto; ferida, persegue quem a feriu por `rageS` s e morde (`damage`, a cada `biteGapS`
 * s, a `biteRange` m) — mordida e intervalo são os do morcego (decisão do dono). Sem veneno e sem espólio. Puro e sem `Math.random()` (sorteios por `hash2`): testável em Node.
 */
export const isSnake = (k: FaunaKind): boolean => k === 'cobra';

export const SNAKE = {
  hp: 4, width: 0.7, height: 0.35,
  walk: 1.1,        // passeio (m/s)
  shy: 3, shyWalk: 1.5, // a menos de `shy` m de quem chega, afasta-se a `shyWalk` m/s (devagar: o jogador anda a 4,3)
  chaseSpeed: 2.9,  // perseguição (m/s): mais lenta que quem foge
  wander: 5,        // raio do passeio em volta de `home`
  biteGapS: 1, biteRange: 1.1, damage: 1, // os do morcego (`FLYER.morcego`)
  rageS: 20, loseRange: 14, // segundos de revide e distância em que desiste
  skyMax: 14,       // floresta: luz do céu no chão ≤ 14 (copa de folhas por cima)
} as const;

const WALK_REF = 4.3; // a caminhada do jogador (physics.ts): o `stepBody` lê a entrada como fração dela
const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z (o mesmo de `fauna.ts`)

function pickGoal(f: Fauna, vol: TitanVolume): { x: number; z: number } {
  const k0 = Math.floor(f.clock * 0.37) + 1, y = Math.floor(f.body.y + 0.01);
  for (let i = 0; i < 8; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = SNAKE.wander * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, cx = Math.floor(x), cz = Math.floor(z);
    if (isSolid(vol.get(cx, y - 1, cz)) && vol.get(cx, y - 1, cz) !== T.LAKE && vol.get(cx, y, cz) === T.AIR && vol.get(cx, y + 1, cz) === T.AIR) return { x, z };
  }
  return { x: f.body.x, z: f.body.z };
}

/** Um passo da cobra: revida (`chase`) se ferida, senão passeia e se afasta de quem chega perto. `bite` = mordeu nesta passada (o chamador aplica o dano em quem está perto). */
export function stepSnake(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.baby) f.baby = false;
  if (f.bite !== undefined && f.bite > 0) f.bite -= dt;
  const b = f.body, pl = env.player;
  let dirX = 0, dirZ = 0, speed = 0, bite = false;
  const walkTo = (tx: number, tz: number, mps: number): void => {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return;
    dirX = dx / d; dirZ = dz / d; speed = mps / WALK_REF; f.yaw = faunaYaw(dirX, dirZ);
  };
  if (f.phase === 'chase') {
    f.rage = (f.rage ?? 0) - dt;
    const d = pl ? Math.hypot(b.x - pl.x, b.z - pl.z) : Infinity;
    if (!pl || f.rage <= 0 || d > SNAKE.loseRange) { f.phase = 'wander'; f.rage = 0; f.target = undefined; f.home = { x: b.x, z: b.z }; f.pause = 2; f.goal = { x: b.x, z: b.z }; }
    else {
      walkTo(pl.x, pl.z, SNAKE.chaseSpeed);
      if (d < SNAKE.biteRange && Math.abs(b.y - pl.y) < 1.2 && (f.bite ?? 0) <= 0) { bite = true; f.bite = SNAKE.biteGapS; }
    }
  } else {
    if (f.phase === 'panic') f.phase = 'wander';
    if (pl && Math.hypot(b.x - pl.x, b.z - pl.z) < SNAKE.shy && Math.abs(b.y - pl.y) < 2) { walkTo(b.x + (b.x - pl.x), b.z + (b.z - pl.z), SNAKE.shyWalk); f.home = { x: b.x, z: b.z }; }
    else if (f.pause > 0) { f.pause -= dt; f.stuck = 0; }
    else if (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.4 || f.stuck > 5) { f.pause = 1.5 + 3 * hash2(f.seed, Math.floor(f.clock), 5); f.goal = pickGoal(f, vol); f.stuck = 0; }
    else { walkTo(f.goal.x, f.goal.z, SNAKE.walk); f.stuck += dt; }
  }
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump: false }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05, bite };
}

/**
 * Onde a cobra nasce (ambiente de floresta): célula de ar sobre grama, com mais um bloco de ar em cima e a luz do céu ≤ `SNAKE.skyMax` (copa por cima). `y` é a célula do bicho; `null` se não serve.
 * Procura de `y0 + 12` até `y0 − 12` na coluna.
 */
export function findSnakeSpot(vol: TitanVolume, x: number, z: number, y0: number): number | null {
  for (let y = Math.floor(y0) + 12; y >= Math.floor(y0) - 12; y--) {
    if (vol.get(x, y - 1, z) !== T.GRASS) continue;
    if (vol.get(x, y, z) !== T.AIR || vol.get(x, y + 1, z) !== T.AIR) return null; // o primeiro chão de grama da coluna decide
    return vol.skyLight(x, y, z) <= SNAKE.skyMax ? y : null;
  }
  return null;
}
