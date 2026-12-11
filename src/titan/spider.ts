import { hash2 } from '../world/random';
import { stepBody } from './physics';
import { isSolid, T } from './voxel';
import type { TitanVolume } from './volume';
import type { Fauna, FaunaKind } from './fauna';
import type { FlyEnv } from './flyers';

/**
 * Aranha e Aranha-da-caverna (ADR 0249; Minecraft Wiki: Spider e Cave Spider). Fauna **ambiente das profundezas da Costa**: nasce no escuro do salão da grande caverna (`TerrainGen.inHall`, ADR 0248) em volta de quem joga,
 * some ao se afastar e nunca vai ao save nem ao gerador (como a cobra, ADR 0238, e os voadores, ADR 0206). Vida, dano e caixa são os da Wiki (Aranha 16 / 2 / 1,4 × 0,9 m; da caverna 12 / 2 / 0,7 × 0,5 m);
 * **hostil quando a luz da célula dela é ≤ `darkMax`** (a Wiki: hostil no escuro, neutra no claro, só revida); sem veneno e sem escalada (decisão do dono, ADR 0116). Velocidades e intervalos são adaptações
 * (a Wiki só dá o atributo 0,3 e a perseguição fica abaixo da caminhada do jogador, 4,3 m/s). Puro e sem `Math.random()` (sorteios por `hash2`): testável em Node.
 */
export const isSpider = (k: FaunaKind): boolean => k === 'aranha' || k === 'aranhaCaverna' || k === 'rainha';

/**
 * **Rainha das Aranhas** (ADR 0251; chefe da câmara do Labirinto, ADR 0250): vida 100, dano 6 a cada 1,5 s, caixa 2,2 × 1,2 m; hostil mesmo no claro, vê a 20 m, **presa à câmara por uma coleira** (`leash` m do centro: solta o jogador e volta).
 * O molde é o do Grunho (`grunho.ts`); números adaptados (a Wiki não tem esta criatura). Nasce por `tickAmbient` quando há jogador perto da câmara e volta `respawnS` s depois de abatida.
 */
export const QUEEN = { hp: 100, width: 2.2, height: 1.2, biteRange: 2.4, damage: 6, biteGapS: 1.5, chaseSpeed: 3.6, sight: 20, leash: 14, respawnS: 600, awake: 40, minSpawnDist: 12, rageS: 30 } as const;

/**
 * **Hiena** (ADR 0255; invenção do Orvalis, sem Wiki): vive no salão e no labirinto da caverna, **agressiva mesmo no claro** e com a vida, o dano e a mordida da **aranha comum** (decisão do dono: iguais às da `SPIDER.aranha`).
 * Usa o mesmo passo da aranha (`stepSpider`) sem ser aranha (`isSpider` é falso: não solta Fio/Olho nem entra na contagem das aranhas). Solta Carne de Hiena e rende XP.
 */
export const isHyena = (k: FaunaKind): boolean => k === 'hiena';
export const HYENA = { hp: 16, width: 0.9, height: 1.1, biteRange: 1.5 } as const; // vida e alcance = aranha comum; caixa do desenho (adaptação)

export const SPIDER = {
  aranha: { hp: 16, width: 1.4, height: 0.9, biteRange: 1.5 },
  aranhaCaverna: { hp: 12, width: 0.7, height: 0.5, biteRange: 1.0 },
  damage: 2, biteGapS: 1,           // dano da Wiki (Fácil/Normal 2); intervalo adaptado
  walk: 1.2, chaseSpeed: 3.9,        // passeio e perseguição (m/s)
  wander: 5,                         // raio do passeio em volta de `home`
  darkMax: 7,                        // luz (a maior entre o céu e a de bloco) ≤ isto na célula da aranha = hostil
  sight: 16, loseRange: 24, keepS: 3, rageS: 20, // vê a 16 m (Wiki); revida por `rageS` s depois de ferida
  spawnLightMax: 3,                  // nasce no escuro (a Wiki pede luz 0; folga para uma tocha longe)
} as const;

const WALK_REF = 4.3; // a caminhada do jogador (physics.ts): o `stepBody` lê a entrada como fração dela
const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z

/** A luz da célula: a maior entre a do céu e a de bloco (a Wiki mede a luz total). */
export const spiderLight = (vol: TitanVolume, x: number, y: number, z: number): number => Math.max(vol.skyLight(x, y, z), vol.light(x, y, z));

function pickGoal(f: Fauna, vol: TitanVolume): { x: number; z: number } {
  const k0 = Math.floor(f.clock * 0.37) + 1, y = Math.floor(f.body.y + 0.01);
  for (let i = 0; i < 8; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = SPIDER.wander * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, cx = Math.floor(x), cz = Math.floor(z);
    if (isSolid(vol.get(cx, y - 1, cz)) && vol.get(cx, y - 1, cz) !== T.LAKE && vol.get(cx, y, cz) === T.AIR && vol.get(cx, y + 1, cz) === T.AIR) return { x, z };
  }
  return { x: f.body.x, z: f.body.z };
}

/** Um passo da aranha: no escuro e com o jogador à vista, persegue e morde; ferida, persegue quem a feriu; senão passeia. `bite` = mordeu nesta passada (o chamador aplica o dano em quem está perto). */
export function stepSpider(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.baby) f.baby = false;
  if (f.bite !== undefined && f.bite > 0) f.bite -= dt;
  const b = f.body, pl = env.player, queen = f.kind === 'rainha', hyena = isHyena(f.kind), K = queen ? QUEEN : hyena ? HYENA : SPIDER[f.kind as 'aranha' | 'aranhaCaverna'];
  const dark = queen || hyena || spiderLight(vol, Math.floor(b.x), Math.floor(b.y + 0.1), Math.floor(b.z)) <= SPIDER.darkMax;
  const d = pl ? Math.hypot(b.x - pl.x, b.z - pl.z) : Infinity;
  const sight = queen ? QUEEN.sight : SPIDER.sight, leashed = queen && Math.hypot(b.x - f.home.x, b.z - f.home.z) > QUEEN.leash;
  const sees = !!pl && dark && !leashed && d <= sight && Math.abs(b.y - pl.y) < 6;
  if (sees && f.phase !== 'chase') { f.phase = 'chase'; f.rage = SPIDER.keepS; }
  let dirX = 0, dirZ = 0, speed = 0, bite = false, jump = false;
  const walkTo = (tx: number, tz: number, mps: number): void => {
    const dx = tx - b.x, dz = tz - b.z, dd = Math.hypot(dx, dz);
    if (dd < 1e-6) return;
    dirX = dx / dd; dirZ = dz / dd; speed = mps / WALK_REF; f.yaw = faunaYaw(dirX, dirZ);
  };
  if (f.phase === 'chase') {
    if (sees) f.rage = Math.max(f.rage ?? 0, SPIDER.keepS);
    f.rage = (f.rage ?? 0) - dt;
    if (!pl || f.rage <= 0 || d > SPIDER.loseRange || leashed) { f.phase = 'wander'; f.rage = 0; f.target = undefined; if (!queen) f.home = { x: b.x, z: b.z }; f.pause = 0; f.goal = queen ? { x: f.home.x, z: f.home.z } : { x: b.x, z: b.z }; }
    else {
      walkTo(pl.x, pl.z, queen ? QUEEN.chaseSpeed : SPIDER.chaseSpeed);
      jump = b.onGround && Math.hypot(b.vx, b.vz) < 0.3; // parada diante de um degrau: pula
      if (d < K.biteRange && Math.abs(b.y - pl.y) < 1.4 && (f.bite ?? 0) <= 0) { bite = true; f.bite = queen ? QUEEN.biteGapS : SPIDER.biteGapS; }
    }
  } else {
    if (f.phase === 'panic') f.phase = 'wander';
    if (f.pause > 0) { f.pause -= dt; f.stuck = 0; }
    else if (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.4 || f.stuck > 5) { f.pause = 1.5 + 3 * hash2(f.seed, Math.floor(f.clock), 5); f.goal = pickGoal(f, vol); f.stuck = 0; }
    else { walkTo(f.goal.x, f.goal.z, SPIDER.walk); f.stuck += dt; }
  }
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05, bite };
}

/**
 * Onde a aranha nasce: célula de ar no salão da caverna (`gen.inHall`) sobre chão sólido (nunca o lago), com mais um bloco de ar em cima e luz ≤ `spawnLightMax`.
 * Procura de `y0 + 10` até `y0 − 10` na coluna; `y` é a célula do bicho; `null` se não serve (ou se o terreno não tem salão).
 */
export function findSpiderSpot(vol: TitanVolume, x: number, z: number, y0: number, lightMax: number = SPIDER.spawnLightMax): number | null {
  const inHall = vol.gen.inHall;
  if (!inHall) return null;
  for (let y = Math.floor(y0) + 10; y >= Math.floor(y0) - 10; y--) {
    const below = vol.get(x, y - 1, z);
    if (!isSolid(below) || below === T.LAKE) continue;
    if (vol.get(x, y, z) !== T.AIR || vol.get(x, y + 1, z) !== T.AIR || !inHall.call(vol.gen, x, y, z)) return null; // o primeiro chão da coluna decide
    return spiderLight(vol, x, y, z) <= lightMax ? y : null;
  }
  return null;
}
