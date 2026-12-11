import { hash2 } from '../world/random';
import { stepBody } from './physics';
import { isLiquidCell, isSolid, T } from './voxel';
import type { TitanVolume } from './volume';
import type { Fauna, FaunaKind } from './fauna';
import type { FlyEnv } from './flyers';

/**
 * Esquilo e gato do Orvalis (ADR 0255; invenções do Orvalis: a Minecraft Wiki não tem esquilo, e o gato dela é domesticável, o que fica de fora). Fauna **ambiente** terrestre, passiva e sem espólio:
 * nasce em volta de quem joga (`ambient.ts`), some ao se afastar e **nunca vai ao save**. O **esquilo** vive na floresta e também anda pela vila e entra nas casas pelas portas abertas;
 * o **gato** só vive na vila (nunca sai da caixa do muro, `TerrainGen.village`). Ambos fogem de quem chega a `shy` m (a Wiki: o gato sem dono foge a 7 blocos) e, feridos, fogem de onde veio o golpe.
 * Puro e sem `Math.random()` (sorteios por `hash2`): testável em Node.
 */
export const isCritter = (k: FaunaKind): boolean => k === 'esquilo' || k === 'gato';

/** Gato domesticado (ADR 0257; Wiki "Cat": peixe cru doma com 1/3 de chance, o domesticado segue o dono e senta): números só aqui. */
export const TAME = { chance: 1 / 3, follow: 12, teleportTries: 8, stay: 2.2, run: 1.6, walk: 1.5, fish: [108] as readonly number[] } as const; // m (seguir/ficar perto) e m/s; `fish` = salmão cru (Item.SALMAO_CRU)
/** Presente do gato (ADR 0258; Wiki "Cat": ao acordar, gato domesticado por perto traz um presente): chance por gato e pesos (Fio 251, Pena 91, Couro 89); números só aqui. */
export const CAT_GIFT = { range: 10, chance: 0.7, table: [{ item: 251, w: 5 }, { item: 91, w: 3 }, { item: 89, w: 2 }] as ReadonlyArray<{ item: number; w: number }> } as const;
/** O item do presente para um sorteio `roll` ∈ [0,1) (puro). */
export function giftFor(roll: number): number {
  const total = CAT_GIFT.table.reduce((a, g) => a + g.w, 0); let r = roll * total;
  for (const g of CAT_GIFT.table) { r -= g.w; if (r < 0) return g.item; }
  return CAT_GIFT.table[0].item;
}
/** Reprodução do gato (ADR 0259): no máximo tantos gatos por dono (adultos e filhotes). */
export const CAT_MAX_PER_OWNER = 4;
export const isTamed = (f: Fauna): boolean => f.kind === 'gato' && f.owner !== undefined;
/** Salmão cru na mão e gato selvagem: o toque tenta domar. */
export const canTame = (f: Fauna | undefined, item: number | undefined): boolean => !!f && f.kind === 'gato' && f.owner === undefined && !!item && TAME.fish.includes(item);
/** Gato domesticado por `owner`: o toque senta ou levanta (nunca golpeia). */
export const canPet = (f: Fauna | undefined, owner: string): boolean => !!f && isTamed(f) && f.owner === owner;
/** Tenta domar: o peixe é gasto sempre (quem chama), o sorteio é `roll` ∈ [0,1) (puro). */
export function tryTame(f: Fauna, owner: string, roll: number): boolean {
  if (f.kind !== 'gato' || f.owner !== undefined) return false;
  if (roll >= TAME.chance) return false;
  f.owner = owner; f.sit = false; f.phase = 'wander'; f.pause = 0;
  return true;
}

export const CRITTER = {
  esquilo: { hp: 4, width: 0.4, height: 0.5, walk: 1.2, flee: 3.6, shy: 4, wander: 7 },     // m/s e m (adaptação; sem Wiki)
  gato: { hp: 10, width: 0.6, height: 0.7, walk: 1.1, flee: 3.6, shy: 7, wander: 7 },       // vida e caixa da Wiki (Cat); foge a 7 blocos
  panicS: 4,            // segundos de fuga depois de um golpe
  skyMax: 14,           // floresta: luz do céu no chão ≤ 14 (copa por cima), como a cobra
} as const;

const FAUNA_KINDS_HP = (f: Fauna): number => CRITTER[f.kind as 'esquilo' | 'gato'].hp; // vida de adulto ao crescer
const WALK_REF = 4.3; // a caminhada do jogador (physics.ts)
const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z

type Box = { x0: number; z0: number; x1: number; z1: number };
const inBox = (b: Box, x: number, z: number): boolean => x >= b.x0 && x <= b.x1 + 1 && z >= b.z0 && z <= b.z1 + 1;
/** O gato fica dentro da caixa da vila; o esquilo não tem limite. */
const leash = (f: Fauna, vol: TitanVolume): Box | null => (f.kind === 'gato' && f.owner === undefined ? vol.gen.village ?? null : null);
const clampTo = (b: Box, x: number, z: number): { x: number; z: number } => ({ x: Math.min(Math.max(x, b.x0 + 0.5), b.x1 + 0.5), z: Math.min(Math.max(z, b.z0 + 0.5), b.z1 + 0.5) });

function pickGoal(f: Fauna, vol: TitanVolume): { x: number; z: number } {
  const K = CRITTER[f.kind as 'esquilo' | 'gato'], box = leash(f, vol), k0 = Math.floor(f.clock * 0.37) + 1, y = Math.floor(f.body.y + 0.01);
  for (let i = 0; i < 8; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = K.wander * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, cx = Math.floor(x), cz = Math.floor(z);
    if (box && !inBox(box, x, z)) continue;
    const below = vol.get(cx, y - 1, cz);
    if (isSolid(below) && !isLiquidCell(below) && vol.get(cx, y, cz) === T.AIR && vol.get(cx, y + 1, cz) === T.AIR) return { x, z };
  }
  return { x: f.body.x, z: f.body.z };
}

/** Um passo do esquilo ou do gato: passeia em volta de `home`, foge de quem chega perto e, ferido, foge no sentido oposto ao do golpe. Nunca morde. */
export function stepCritter(f: Fauna, vol: TitanVolume, dt: number, env: FlyEnv): { moving: boolean; bite?: boolean } {
  const K = CRITTER[f.kind as 'esquilo' | 'gato'], b = f.body, pl = env.player, box = leash(f, vol);
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.love > 0) f.love = Math.max(0, f.love - dt);
  if (f.rest > 0) f.rest = Math.max(0, f.rest - dt);
  if (f.baby) { f.grow -= dt; if (f.grow <= 0) { f.baby = false; f.grow = 0; f.hp = FAUNA_KINDS_HP(f); } } // o filhote cresce (o esquilo e o gato selvagens nunca nascem filhotes)
  let dirX = 0, dirZ = 0, speed = 0;
  const walkTo = (tx: number, tz: number, mps: number): void => {
    if (box) { const c = clampTo(box, tx, tz); tx = c.x; tz = c.z; } // o gato nunca passa do muro: foge até o canto da vila
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    dirX = dx / d; dirZ = dz / d; speed = mps / WALK_REF; f.yaw = faunaYaw(dirX, dirZ);
  };
  if (f.owner !== undefined) { // domesticado (ADR 0257): sentado fica parado; senão segue o dono até `stay` m (a pé, correndo se longe) e nunca foge dele
    if (f.sit) { stepBody(vol, b, { dirX: 0, dirZ: 0, jump: false }, dt); return { moving: false }; }
    if (f.love > 0 && (f.goal.x !== b.x || f.goal.z !== b.z) && Math.hypot(b.x - f.goal.x, b.z - f.goal.z) > 0.5) walkTo(f.goal.x, f.goal.z, TAME.walk * K.walk); // em amor: vai até o parceiro (`tickBreeding` põe o destino)
    else if (pl) {
      const d = Math.hypot(pl.x - b.x, pl.z - b.z);
      if (d > TAME.follow) { // longe demais (Wiki: o gato domesticado teleporta até o dono): aparece perto dele, num chão livre
        for (let i = 0; i < TAME.teleportTries; i++) {
          const a = hash2(f.seed, Math.floor(f.clock * 7) + i * 13, 41) * Math.PI * 2, x = Math.floor(pl.x + Math.cos(a) * 2.5), z = Math.floor(pl.z + Math.sin(a) * 2.5), y = findCritterSpot(vol, x, z, pl.y, true);
          if (y !== null) { b.x = x + 0.5; b.y = y; b.z = z + 0.5; b.vx = 0; b.vy = 0; b.vz = 0; f.stuck = 0; return { moving: false }; }
        }
      }
      if (d > TAME.stay && Math.abs(b.y - pl.y) < 6) { walkTo(pl.x, pl.z, d > 5 ? TAME.run * K.walk * 2 : TAME.walk * K.walk); f.stuck += dt; }
      else f.stuck = 0;
    }
    const jump = speed > 0 && Math.hypot(b.vx, b.vz) < 0.05 && b.onGround && f.stuck > 1.5;
    stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump }, dt);
    return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05 };
  }
  if (f.phase === 'panic') {
    if (f.t >= CRITTER.panicS) { f.home = { x: b.x, z: b.z }; f.pause = 0.8; f.phase = 'wander'; f.t = 0; }
    else walkTo(b.x + (b.x - f.from.x) * 4, b.z + (b.z - f.from.z) * 4, K.flee);
  } else if (pl && Math.hypot(b.x - pl.x, b.z - pl.z) < K.shy && Math.abs(b.y - pl.y) < 3) {
    walkTo(b.x + (b.x - pl.x) * 4, b.z + (b.z - pl.z) * 4, K.flee); f.home = { x: b.x, z: b.z }; f.pause = 0;
  } else if (f.pause > 0) { f.pause -= dt; f.stuck = 0; }
  else if (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.4 || f.stuck > 5) { f.pause = 1.5 + 3 * hash2(f.seed, Math.floor(f.clock), 5); f.goal = pickGoal(f, vol); f.stuck = 0; }
  else { walkTo(f.goal.x, f.goal.z, K.walk); f.stuck += dt; }
  const jump = speed > 0 && Math.hypot(b.vx, b.vz) < 0.05 && b.onGround && f.stuck > 1.5; // um degrau de 1 bloco: o `stepBody` pula sozinho só o do jogador
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05 };
}

/** Chão onde o esquilo nasce: célula de ar sobre grama com mais um bloco de ar; na floresta (luz do céu ≤ `skyMax`) ou, com `anySky`, em qualquer lugar (dentro da vila). `y` é a célula do bicho. */
export function findCritterSpot(vol: TitanVolume, x: number, z: number, y0: number, anySky: boolean): number | null {
  for (let y = Math.floor(y0) + 12; y >= Math.floor(y0) - 12; y--) {
    const below = vol.get(x, y - 1, z);
    if (!isSolid(below) || isLiquidCell(below)) continue;
    if (below !== T.GRASS && !anySky) continue; // copa de folhas: segue para o chão de grama
    if (vol.get(x, y, z) !== T.AIR || vol.get(x, y + 1, z) !== T.AIR) return null; // o primeiro chão da coluna decide
    return anySky || vol.skyLight(x, y, z) <= CRITTER.skyMax ? y : null;
  }
  return null;
}
