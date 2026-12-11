import { hash2 } from '../world/random';
import { invulnDamage, knockMob } from './hit';
import { newBody, stepBody, type Body } from './physics';
import { isSolid, T } from './voxel';
import type { TitanVolume } from './volume';
import { Item } from './items';
import { FLYER, isFlyer, stepFlyer, type FlyEnv } from './flyers';
import { isSnake, SNAKE, stepSnake } from './snake';
import { HYENA, isHyena, isSpider, QUEEN, SPIDER, stepSpider } from './spider';
import { FISH, SHARK, isFish, isShark, stepFish } from './aquatic';
import { CAT_MAX_PER_OWNER, CRITTER, isCritter, stepCritter } from './critters';

/**
 * Fauna de fazenda do Orvalis em voxel (ADR 0124): porco, vaca, ovelha e galinha. Animais **passivos** (passeiam, fogem ao levar dano, soltam espólio), à parte dos Farejadores do Titã (`creature.ts`,
 * hostis e presos à toca). Regras da Minecraft Wiki (ADR 0116): vida, caixa de colisão/acerto (Java), grupos de 4 em grama na geração, pesos 12/10/10/8, fuga ao ser ferido e espólio por espécie.
 * Puro, sem DOM e sem `Math.random()` (sorteios por `hash2` da seed): testável em Node. Estado só de execução: não vai ao save.
 */
export type FaunaKind = 'porco' | 'vaca' | 'ovelha' | 'galinha' | 'passaro' | 'morcego' | 'cobra' | 'aranha' | 'aranhaCaverna' | 'rainha' | 'salmao' | 'esquilo' | 'gato' | 'hiena' | 'tubarao';

export interface FaunaSpecies {
  name: string;
  /** Vida (Wiki, Java): porco e vaca 10, ovelha 8, galinha 4. */
  hp: number;
  /** Caixa de acerto da Wiki (Java), em m: largura (lados iguais) × altura. É o que a mira e o golpe leem, não o desenho. */
  width: number;
  height: number;
  /** Passeio e fuga em m/s (a Wiki dá só o atributo, sem m/s: valores provisórios). */
  walk: number;
  /** Fator da fuga sobre o passeio (a Wiki: pânico 1,25×; galinha 1,4×). */
  panic: number;
  /** Peso na tabela de geração (Wiki, Planície: ovelha 12, galinha 10, porco 10, vaca 8). */
  weight: number;
}

export const FAUNA_KINDS: Readonly<Record<FaunaKind, FaunaSpecies>> = {
  porco: { name: 'Porco', hp: 10, width: 0.9, height: 0.9, walk: 1.3, panic: 1.25, weight: 10 },
  vaca: { name: 'Vaca', hp: 10, width: 0.9, height: 1.4, walk: 1.1, panic: 1.25, weight: 8 },
  ovelha: { name: 'Ovelha', hp: 8, width: 0.9, height: 1.3, walk: 1.2, panic: 1.25, weight: 12 },
  galinha: { name: 'Galinha', hp: 4, width: 0.4, height: 0.7, walk: 1.3, panic: 1.4, weight: 10 },
  // Voadores (ADR 0206): fauna ambiente, nascem em volta de quem joga (`flyers.ts`), não entram na geração por chunk nem no save; `walk` = voo em m/s.
  passaro: { name: 'Passarinho', hp: 4, width: 0.3, height: 0.3, walk: 3.2, panic: 1.7, weight: 0 },
  morcego: { name: 'Morcego', hp: 6, width: 0.5, height: 0.9, walk: 3.5, panic: 1.3, weight: 0 }, // Wiki (Bat): vida 6, caixa 0,5 × 0,9
  cobra: { name: 'Cobra', hp: SNAKE.hp, width: SNAKE.width, height: SNAKE.height, walk: SNAKE.walk, panic: 1, weight: 0 }, // ADR 0238: ambiente de floresta no chão (`snake.ts`); não é da Wiki
  // Aranhas (ADR 0249, Wiki): ambiente das profundezas da Costa (`spider.ts`); vida e caixa da Wiki
  aranha: { name: 'Aranha', hp: SPIDER.aranha.hp, width: SPIDER.aranha.width, height: SPIDER.aranha.height, walk: SPIDER.walk, panic: 1, weight: 0 },
  aranhaCaverna: { name: 'Aranha-da-caverna', hp: SPIDER.aranhaCaverna.hp, width: SPIDER.aranhaCaverna.width, height: SPIDER.aranhaCaverna.height, walk: SPIDER.walk, panic: 1, weight: 0 },
  salmao: { name: 'Salmão', hp: FISH.salmao.hp, width: FISH.salmao.width, height: FISH.salmao.height, walk: FISH.salmao.swim, panic: 1, weight: 0 }, // ADR 0255: peixe ambiente (`aquatic.ts`); vida da Wiki
  esquilo: { name: 'Esquilo', hp: CRITTER.esquilo.hp, width: CRITTER.esquilo.width, height: CRITTER.esquilo.height, walk: CRITTER.esquilo.walk, panic: 1, weight: 0 }, // ADR 0255: ambiente de floresta e vila (`critters.ts`)
  gato: { name: 'Gato', hp: CRITTER.gato.hp, width: CRITTER.gato.width, height: CRITTER.gato.height, walk: CRITTER.gato.walk, panic: 1, weight: 0 }, // ADR 0255: só na vila; vida e caixa da Wiki
  hiena: { name: 'Hiena', hp: HYENA.hp, width: HYENA.width, height: HYENA.height, walk: SPIDER.walk, panic: 1, weight: 0 }, // ADR 0255: da caverna, vida e dano da aranha comum
  tubarao: { name: 'Tubarão', hp: SHARK.hp, width: SHARK.width, height: SHARK.height, walk: SHARK.swim, panic: 1, weight: 0 }, // ADR 0255: água funda, vida e dano da Rainha
  rainha: { name: 'Rainha das Aranhas', hp: QUEEN.hp, width: QUEEN.width, height: QUEEN.height, walk: SPIDER.walk, panic: 1, weight: 0 }, // ADR 0251: chefe da câmara do labirinto
};
export const FAUNA_ORDER: readonly FaunaKind[] = ['ovelha', 'galinha', 'porco', 'vaca'];

/** Geração (Wiki, "Mob spawning"): grupos de 4 por geração de chunk; cada membro a ±4 do ponto do grupo. */
export const GROUP_SIZE = 4;
export const GROUP_SPREAD = 4;
/**
 * Probabilidade de grupo por chunk de 16 × 16. **v4 (ADR 0124, decisão do dono): 0,1, a da Wiki.** A v3 usou 0,4 (adaptação por não haver geração contínua) e segue assim nas partidas que a abriram na v3.
 */
export const GROUP_CHANCE = 0.1;
export const GROUP_CHANCE_V3 = 0.4;
export const groupChanceFor = (version: number): number => (version >= 4 ? GROUP_CHANCE : GROUP_CHANCE_V3);
/** Fuga depois do golpe (s). */
export const PANIC_S = 5;
/** Segundos que o morcego atacado persegue quem o feriu (ADR 0206, aprovado: 10 s). */
export const BAT_RAGE_S = 10;
/** Fauna **ambiente**: nasce em volta de quem joga e nunca vai ao save nem ao gerador — os voadores (ADR 0206) e a cobra (ADR 0238). */
export const isAmbient = (k: FaunaKind): boolean => isFlyer(k) || isSnake(k) || isSpider(k) || isFish(k) || isCritter(k) || isHyena(k);
/** O animal revida se ferido em vez de fugir: o morcego (ADR 0206) e a cobra (ADR 0238). */
export const revides = (k: FaunaKind): boolean => k === 'morcego' || isSnake(k) || isSpider(k) || isHyena(k) || isShark(k);
/** A mordida de quem revida: dano, tipo do aviso de dano na rede e a frase. A cobra tem a mordida do morcego (decisão do dono). */
export const biteOf = (k: FaunaKind): { damage: number; hurt: 'morcego' | 'cobra' | 'aranha' | 'rainha' | 'hiena' | 'tubarao'; msg: string } => isShark(k) ? { damage: SHARK.damage, hurt: 'tubarao', msg: 'O tubarão te mordeu.' } : isHyena(k) ? { damage: SPIDER.damage, hurt: 'hiena', msg: 'A hiena te mordeu.' } : k === 'rainha' ? { damage: QUEEN.damage, hurt: 'rainha', msg: 'A Rainha das Aranhas te mordeu.' } : isSpider(k) ? { damage: SPIDER.damage, hurt: 'aranha', msg: k === 'aranha' ? 'A aranha te mordeu.' : 'A aranha-da-caverna te mordeu.' } : isSnake(k) ? { damage: SNAKE.damage, hurt: 'cobra', msg: 'A cobra te mordeu.' } : { damage: FLYER.morcego.damage, hurt: 'morcego', msg: 'O morcego te mordeu.' };
const WALK_REF = 4.3; // a caminhada do jogador (physics.ts): o `stepBody` lê a entrada como fração dela
const WANDER_RADIUS = 6;
const SPAWN_MIN_Y = 64; // acima da água (superfície do lago em Y = 64)

/**
 * Reprodução (ADR 0125, Minecraft Wiki "Breeding"): alimentar um adulto com a comida da espécie o põe em **amor** por `LOVE_S` s; dois adultos da mesma espécie em amor a até `MATE_RANGE` m andam um até o outro e,
 * ao se encostarem, nasce um **filhote** entre eles e os pais descansam `BREED_COOLDOWN_S` s. O filhote cresce em `GROW_S` s (alimentar corta 10 % do que falta), tem a metade da caixa e da vida e não solta espólio.
 * Adaptações: sem XP (o Orvalis não tem) e teto de `MAX_FAUNA` animais vivos (a Wiki não tem).
 */
export const LOVE_S = 30;
export const BREED_COOLDOWN_S = 300;
export const GROW_S = 1200;
export const GROW_FEED = 0.1;
export const MATE_RANGE = 8;
export const MATE_TOUCH = 1.2;
export const MAX_FAUNA = 200;
export const BABY_SCALE = 0.5;
/** Comida de cada espécie (Wiki: vaca e ovelha trigo; porco cenoura, batata ou beterraba; galinha sementes). A beterraba entrou com a cultura (ADR 0127); as outras sementes da galinha (abóbora, melancia…) ainda não são cultura do Orvalis. */
export const BREED_FOOD: Readonly<Record<FaunaKind, readonly number[]>> = {
  porco: [Item.CENOURA, Item.BATATA, Item.BETERRABA],
  vaca: [Item.TRIGO],
  ovelha: [Item.TRIGO],
  passaro: [], morcego: [], cobra: [], aranha: [], aranhaCaverna: [], rainha: [], salmao: [], esquilo: [], gato: [Item.SALMAO_CRU], hiena: [], tubarao: [], // o gato cruza só domesticado e do mesmo dono, com salmão cru (ADR 0259); voadores e a cobra não cruzam (Wiki: morcego não se reproduz; ADR 0206)
  galinha: [Item.SEMENTE_TRIGO, Item.SEMENTE_BETERRABA, Item.SEMENTE_ABOBORA, Item.SEMENTE_MELANCIA], // Wiki: sementes de trigo, beterraba, abóbora e melancia (ADR 0160, Fase 4)
};
export const isBreedFood = (kind: FaunaKind, item: number | undefined | null): boolean => !!item && BREED_FOOD[kind].includes(item);

export interface FaunaSpec { id: string; kind: FaunaKind; x: number; y: number; z: number }
interface FaunaSource { world: string; version: number; seed: number; inRegion(x: number, z: number): boolean; column(x: number, z: number): { top: number }; blockAt(x: number, y: number, z: number): number; /** Animais fixos da criação (mapa feito à mão, ADR 0142). */ farmFauna?: ReadonlyArray<{ id: string; kind: FaunaKind; x: number; y: number; z: number }> }

/** Só o Orvalis a partir da v3 tem fauna de fazenda. */
export const hasFauna = (g: { world: string; version: number }): boolean => g.world === 'orvalis' && g.version >= 3;

/**
 * Animais da seed (função pura da seed): por chunk, enquanto o sorteio ficar abaixo de `groupChanceFor(versão)` (até 3 grupos), um grupo de `GROUP_SIZE` da espécie sorteada pelos pesos; cada membro vale se está
 * em grama, acima da água e com 2 blocos de ar em cima (sem árvore em cima). Nada depende da ordem de leitura.
 */
export function faunaSpecs(g: FaunaSource & { region: { min: number; max: number } }): FaunaSpec[] {
  if (!hasFauna(g)) return [];
  const chance = groupChanceFor(g.version), out: FaunaSpec[] = [], total = FAUNA_ORDER.reduce((a, k) => a + FAUNA_KINDS[k].weight, 0);
  for (let cx = Math.floor(g.region.min / 16); cx < Math.ceil(g.region.max / 16); cx++) for (let cz = Math.floor(g.region.min / 16); cz < Math.ceil(g.region.max / 16); cz++) {
    const key = Math.imul(cx + 64, 4093) + (cz + 64);
    for (let n = 0; n < 3 && hash2(g.seed, key, 9100 + n * 17) < chance; n++) {
      let pick = hash2(g.seed, key, 9101 + n * 17) * total, kind = FAUNA_ORDER[0];
      for (const k of FAUNA_ORDER) { pick -= FAUNA_KINDS[k].weight; if (pick < 0) { kind = k; break; } }
      const ox = cx * 16 + Math.floor(hash2(g.seed, key, 9102 + n * 17) * 16), oz = cz * 16 + Math.floor(hash2(g.seed, key, 9103 + n * 17) * 16);
      for (let m = 0; m < GROUP_SIZE; m++) {
        const x = ox + Math.floor(hash2(g.seed, key, 9200 + n * 31 + m * 2) * (2 * GROUP_SPREAD + 1)) - GROUP_SPREAD, z = oz + Math.floor(hash2(g.seed, key, 9201 + n * 31 + m * 2) * (2 * GROUP_SPREAD + 1)) - GROUP_SPREAD;
        if (!g.inRegion(x, z)) continue;
        const top = g.column(x, z).top;
        if (top < SPAWN_MIN_Y || g.blockAt(x, top, z) !== T.GRASS || g.blockAt(x, top + 1, z) !== T.AIR || g.blockAt(x, top + 2, z) !== T.AIR) continue;
        out.push({ id: `f${cx}_${cz}_${n}_${m}`, kind, x, y: top + 1, z });
      }
    }
  }
  for (const f of g.farmFauna ?? []) out.push({ id: f.id, kind: f.kind, x: f.x, y: f.y, z: f.z }); // a criação do mapa, além dos grupos espalhados
  return out;
}

/** `roost` = pousado/dormindo/pendurado (só voadores); `chase` = morcego atacado, atrás de quem o feriu. */
export type FaunaPhase = 'wander' | 'panic' | 'roost' | 'chase';
export interface Fauna {
  id: string;
  kind: FaunaKind;
  body: Body;
  /** Giro do modelo em torno de Y (`rotation.y`): o modelo olha para −Z com 0. Ver `faunaYaw`. */
  yaw: number;
  phase: FaunaPhase;
  /** Segundos na fase atual. */
  t: number;
  home: { x: number; z: number };
  goal: { x: number; z: number };
  pause: number;
  stuck: number;
  hp: number;
  /** Segundos desde o último golpe (recuo curto na pose). */
  hurt: number;
  /** Último dano levado (janela de invulnerabilidade, ADR 0188); só de execução. */
  lastDmg?: number;
  /** De onde veio o golpe: a fuga corre no sentido contrário. */
  from: { x: number; z: number };
  clock: number;
  seed: number;
  /** Voadores (ADR 0206), só de execução: altitude do destino, poleiro/teto, segundos de revide, intervalo da mordida e marca de saída (some sem espólio). */
  gy?: number; roost?: { x: number; y: number; z: number }; rage?: number; bite?: number; gone?: boolean; /** Segundos procurando poleiro/teto sem achar: passado `lostS`, o voador some. */ lost?: number; /** Sala: id do jogador que feriu o morcego (o revide é nele, ADR 0206); sem ele, o mais perto. */ target?: string;
  /** Filhote (ADR 0125): metade da caixa e da vida, sem espólio, cresce em `grow` s. */
  baby: boolean;
  /** Segundos que faltam para o filhote virar adulto (0 num adulto). */
  grow: number;
  /** Segundos que faltam do modo de amor (0 = não está em amor). */
  love: number;
  /** Segundos de descanso depois de cruzar (0 = pode cruzar). */
  rest: number;
  /** Gato domesticado (ADR 0257): quem o domou (`'eu'` no jogo solo; na sala o nome do jogador em minúsculas, que persiste, ADR 0258; no aparelho em sala, `'eu'` = meu e `'outro'` = de outro). Sem dono = selvagem. */
  owner?: string;
  /** Gato domesticado sentado: fica parado até alguém tocar de novo. */
  sit?: boolean;
}

export const faunaYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz); // a frente do modelo é −Z

export function newFauna(sp: FaunaSpec, seed: number): Fauna {
  const hx = sp.x + 0.5, hz = sp.z + 0.5, salt = [...sp.id].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);
  return { id: sp.id, kind: sp.kind, body: newBody(hx, sp.y, hz), yaw: hash2(seed, salt, 3) * Math.PI * 2, phase: 'wander', t: 0, home: { x: hx, z: hz }, goal: { x: hx, z: hz }, pause: 0.5 + 2 * hash2(seed, salt, 4), stuck: 0, hp: FAUNA_KINDS[sp.kind].hp, hurt: 99, from: { x: hx, z: hz }, clock: 0, seed: ((seed >>> 0) + salt) >>> 0, baby: false, grow: 0, love: 0, rest: 0 };
}

export const newFaunaFromSpecs = (specs: readonly FaunaSpec[], seed: number): Fauna[] => specs.map((sp) => newFauna(sp, seed));

function pickGoal(f: Fauna, vol: TitanVolume): { x: number; z: number } {
  const k0 = Math.floor(f.clock * 0.37) + 1, y = Math.floor(f.body.y + 0.01);
  for (let i = 0; i < 8; i++) {
    const a = hash2(f.seed, k0 + i * 31, 11) * Math.PI * 2, r = WANDER_RADIUS * (0.3 + 0.7 * hash2(f.seed, k0 + i * 31, 23));
    const x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r, cx = Math.floor(x), cz = Math.floor(z);
    if (isSolid(vol.get(cx, y - 1, cz)) && vol.get(cx, y - 1, cz) !== T.LAKE && vol.get(cx, y, cz) === T.AIR && vol.get(cx, y + 1, cz) === T.AIR) return { x, z };
  }
  return { x: f.body.x, z: f.body.z };
}

/** Um passo do animal: passeia em volta de `home` (anda, para e farejando outro ponto) ou, ferido, foge no sentido oposto ao do golpe. Devolve se está andando (som e pose). */
export function stepFauna(f: Fauna, vol: TitanVolume, dt: number, env?: FlyEnv): { moving: boolean; bite?: boolean } {
  if (isFlyer(f.kind)) return stepFlyer(f, vol, dt, env ?? { night: false, player: null });
  if (isSnake(f.kind)) return stepSnake(f, vol, dt, env ?? { night: false, player: null });
  if (isSpider(f.kind) || isHyena(f.kind)) return stepSpider(f, vol, dt, env ?? { night: false, player: null });
  if (isCritter(f.kind)) return stepCritter(f, vol, dt, env ?? { night: false, player: null });
  if (isFish(f.kind)) return stepFish(f, vol, dt, env ?? { night: false, player: null });
  const K = FAUNA_KINDS[f.kind];
  f.clock += dt; f.t += dt; f.hurt += dt;
  if (f.love > 0) f.love = Math.max(0, f.love - dt);
  if (f.rest > 0) f.rest = Math.max(0, f.rest - dt);
  if (f.baby) { f.grow -= dt; if (f.grow <= 0) { f.baby = false; f.grow = 0; f.hp = FAUNA_KINDS[f.kind].hp; } } // cresceu: vida de adulto
  const b = f.body;
  let dirX = 0, dirZ = 0, speed = 0;
  const walkTo = (tx: number, tz: number, mps: number): void => {
    const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return;
    dirX = dx / d; dirZ = dz / d; speed = mps / WALK_REF; f.yaw = faunaYaw(dirX, dirZ);
  };
  if (f.phase === 'panic') {
    if (f.t >= PANIC_S) { f.home = { x: b.x, z: b.z }; f.pause = 0.8; f.phase = 'wander'; f.t = 0; }
    else {
      const away = Math.atan2(b.z - f.from.z, b.x - f.from.x) + (hash2(f.seed, Math.floor(f.clock * 1.4), 41) - 0.5) * 1.2; // foge sem linha reta perfeita: desvia um pouco a cada ~0,7 s
      walkTo(b.x + Math.cos(away) * 4, b.z + Math.sin(away) * 4, K.walk * K.panic);
    }
  } else if (f.pause > 0) { f.pause -= dt; f.stuck = 0; }
  else if (Math.hypot(b.x - f.goal.x, b.z - f.goal.z) < 0.4 || f.stuck > 5) { f.pause = 1.5 + 3 * hash2(f.seed, Math.floor(f.clock), 5); f.goal = pickGoal(f, vol); f.stuck = 0; }
  else { walkTo(f.goal.x, f.goal.z, K.walk); f.stuck += dt; }
  stepBody(vol, b, { dirX: dirX * speed, dirZ: dirZ * speed, jump: false }, dt);
  return { moving: speed > 0 && Math.hypot(b.vx, b.vz) > 0.05 };
}

/** Golpe levado: tira vida, entra em fuga (de onde veio o golpe) e devolve se morreu. */
export function hurtFauna(f: Fauna, damage: number, fromX: number, fromZ: number, knock = 1): { dead: boolean; dealt: number } {
  const dealt = invulnDamage(f.hurt, f.lastDmg ?? 0, damage);
  if (dealt <= 0) return { dead: false, dealt: 0 }; // janela de invulnerabilidade (ADR 0188)
  f.lastDmg = damage; knockMob(f.body, fromX, fromZ, knock);
  f.hp = Math.max(0, f.hp - dealt);
  f.hurt = 0; f.t = 0; f.from = { x: fromX, z: fromZ };
  if (revides(f.kind)) { f.phase = 'chase'; f.rage = isShark(f.kind) ? SHARK.rageS : isSpider(f.kind) || isHyena(f.kind) ? SPIDER.rageS : isSnake(f.kind) ? SNAKE.rageS : BAT_RAGE_S; f.roost = undefined; } // o morcego (ADR 0206) e a cobra (ADR 0238) não fogem: revidam
  else { f.phase = 'panic'; f.roost = undefined; }
  return { dead: f.hp <= 0, dealt };
}

/** Caixa de acerto da Wiki em volta do animal: centrada nos pés (x, z), de y a y + altura. */
export const faunaBox = (f: Fauna): { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number } => {
  const K = FAUNA_KINDS[f.kind], k = f.baby ? BABY_SCALE : 1, h = (K.width * k) / 2;
  return { x0: f.body.x - h, y0: f.body.y, z0: f.body.z - h, x1: f.body.x + h, y1: f.body.y + K.height * k, z1: f.body.z + h };
};

export interface AabbBox { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
/** Distância (m) em que o raio entra na caixa, ou `null` se não a acerta (método das lajes). Compartilhado com a mira do Grunho (ADR 0147). */
export function rayAabb(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, bx: AabbBox): number | null {
  let t0 = 0, t1 = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, bx.x0, bx.x1], [oy, dy, bx.y0, bx.y1], [oz, dz, bx.z0, bx.z1]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return null; continue; }
    let a = (lo - o) / d, c = (hi - o) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return null;
  }
  return t0;
}

/**
 * Animal na mira: o raio do olhar contra a caixa de acerto de cada animal até `reach` m, escondido por bloco mais perto (`blockDist`); vence o mais perto. Sem ajuda de mira: a caixa da Wiki é a regra.
 */
export function faunaAim(list: readonly Fauna[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, blockDist = Infinity): { index: number; dist: number } | null {
  let best: { index: number; dist: number } | null = null;
  list.forEach((f, index) => {
    const t0 = rayAabb(ox, oy, oz, dx, dy, dz, faunaBox(f));
    if (t0 === null || t0 > reach || t0 >= blockDist) return;
    if (!best || t0 < best.dist) best = { index, dist: t0 };
  });
  return best;
}

/** Espólio por espécie (Wiki): porco 1–3 carne; vaca 0–2 couro e 1–3 carne; ovelha 1 lã e 1–2 carneiro; galinha 0–2 penas e 1 frango. `roll` = qualquer inteiro estável do abate. */
export function faunaLoot(kind: FaunaKind, seed: number, roll: number, baby = false): Array<{ item: number; count: number }> {
  if (baby) return []; // o filhote não solta nada (Wiki)
  const r = (i: number, lo: number, hi: number): number => lo + Math.floor(hash2(seed, roll, 700 + i) * (hi - lo + 1));
  const out: Array<{ item: number; count: number }> = [];
  const add = (item: number, count: number): void => { if (count > 0) out.push({ item, count }); };
  if (kind === 'morcego' || kind === 'cobra') return out; // Wiki: o morcego não solta nada; a cobra também não (ADR 0238)
  if (kind === 'rainha') { add(Item.FIO, r(3, 6, 10)); add(Item.OLHO_ARANHA, r(4, 2, 4)); return out; } // ADR 0251: espólio garantido do chefe
  if (isSpider(kind)) { add(Item.FIO, r(2, 0, 2)); if (hash2(seed, roll, 711) < 1 / 3) add(Item.OLHO_ARANHA, 1); return out; } // Wiki: Fio 0–2; Olho de Aranha 1/3 (só no abate pelo jogador, que é o único que chama isto) (ADR 0249)
  if (isShark(kind)) { add(Item.CARNE_TUBARAO, r(6, 1, 3)); return out; } // ADR 0255: 1–3 Carnes de Tubarão (cruas)
  if (isHyena(kind)) { add(Item.CARNE_HIENA, r(5, 1, 2)); return out; } // ADR 0255: 1–2 Carnes de Hiena (cruas)
  if (isCritter(kind)) return out; // esquilo e gato não soltam nada (decisão do dono, ADR 0255)
  if (kind === 'salmao') { add(Item.SALMAO_CRU, 1); return out; } // Wiki: 1 salmão cru (ADR 0255)
  if (kind === 'passaro') { if (hash2(seed, roll, 710) < 0.5) add(Item.PENA, 1); return out; } // ADR 0206: 50 % de 1 Pena
  if (kind === 'porco') add(Item.PORCO_CRU, r(0, 1, 3));
  else if (kind === 'vaca') { add(Item.COURO, r(0, 0, 2)); add(Item.BOVINA_CRUA, r(1, 1, 3)); }
  else if (kind === 'ovelha') { add(Item.LA, 1); add(Item.CARNEIRO_CRU, r(0, 1, 2)); }
  else { add(Item.PENA, r(0, 0, 2)); add(Item.FRANGO_CRU, 1); }
  return out;
}

/** Pose das partes (rad): pernas em diagonais, cabeça que abaixa e sobe, asas da galinha batendo na fuga e recuo curto ao levar um golpe. Pura do estado. */
export interface FaunaPose { legs: [number, number, number, number]; headPitch: number; headYaw: number; wing: number; bob: number; /** Morcego pendurado de cabeça para baixo (ADR 0206): o desenho vira o modelo e o prende ao teto. */ hang?: boolean; /** Clarão de dano 0..1 (ADR 0192): o modelo fica avermelhado enquanto > 0. */ flash?: number; /** Ondulação da cobra (ADR 0238): fase (rad) e amplitude (rad) do giro de cada peça da cadeia. */ wave?: { t: number; amp: number } }
export function faunaPose(f: Fauna, moving: boolean): FaunaPose {
  if (isFlyer(f.kind)) return flyerPose(f, moving);
  if (isSnake(f.kind)) { const flinch = f.hurt < 0.3 ? 1 - f.hurt / 0.3 : 0, chase = f.phase === 'chase'; return { legs: [0, 0, 0, 0], headPitch: chase ? -0.15 : 0, headYaw: Math.sin(f.clock * 1.1 + f.seed) * (moving ? 0.1 : 0.3), wing: 0, bob: 0, flash: flinch, wave: { t: f.clock * (chase ? 11 : 7), amp: moving ? (chase ? 0.55 : 0.4) : 0.08 } }; } // cobra (ADR 0238): a cadeia ondula no renderer
  if (isFish(f.kind)) { const flinch = f.hurt < 0.3 ? 1 - f.hurt / 0.3 : 0, fast = f.phase === 'panic' || f.phase === 'chase'; return { legs: [0, 0, 0, 0], headPitch: 0, headYaw: 0, wing: 0, bob: 0, flash: flinch, wave: { t: f.clock * (fast ? 16 : 8), amp: moving ? (fast ? 0.7 : 0.4) : 0.12 } }; } // peixe (ADR 0255): a cauda ondula no renderer
  if (f.sit && !moving) return { legs: [0, 0, 0, 0], headPitch: -0.12 + Math.sin(f.clock * 0.8 + f.seed) * 0.05, headYaw: Math.sin(f.clock * 0.5 + f.seed) * 0.2, wing: 0, bob: -0.12, flash: f.hurt < 0.3 ? 1 - f.hurt / 0.3 : 0 }; // gato sentado (ADR 0257): o corpo desce e a cabeça sobe
  const c = f.clock, flinch = f.hurt < 0.3 ? 1 - f.hurt / 0.3 : 0, panic = f.phase === 'panic';
  const run = panic || ((isSpider(f.kind) || isHyena(f.kind)) && f.phase === 'chase'), w = c * (run ? 13 : 7), amp = moving ? (run ? 0.9 : 0.55) : 0;
  const s = Math.sin(w) * amp, o = -s;
  return {
    legs: [s, o, o, s], // frente-e, trás-e, frente-d, trás-d: o par em diagonal anda junto
    headPitch: (moving ? 0 : 0.1 + Math.sin(c * 1.3 + f.seed) * 0.18) - 0.4 * flinch, // parado, pasta: a cabeça desce e sobe
    headYaw: Math.sin(c * 0.9 + f.seed) * (moving ? 0.1 : 0.25),
    wing: panic && f.kind === 'galinha' ? 0.9 + Math.sin(c * 30) * 0.5 : 0,
    bob: moving ? Math.abs(Math.sin(w)) * 0.02 : 0,
    flash: flinch,
  };
}

/** Pose dos voadores (ADR 0206): asas batendo no voo, dobradas pousado; o morcego pendurado fica de cabeça para baixo. */
function flyerPose(f: Fauna, moving: boolean): FaunaPose {
  const c = f.clock, flinch = f.hurt < 0.3 ? 1 - f.hurt / 0.3 : 0, roost = f.phase === 'roost', bat = f.kind === 'morcego';
  const wing = roost ? 0 : 0.85 + Math.sin(c * (bat ? 17 : 26)) * 0.55;
  return { legs: [0, 0, 0, 0], headPitch: roost ? 0 : 0.15 + Math.sin(c * 2.1 + f.seed) * 0.1, headYaw: roost ? Math.sin(c * 0.4 + f.seed) * (bat ? 0.5 : 0.35) : 0, wing, bob: moving && !roost ? Math.sin(c * (bat ? 17 : 26)) * 0.02 : 0, hang: bat && roost, flash: flinch };
}

/** Vida máxima do animal (o filhote tem a metade, arredondada para cima). */
export const maxHp = (f: Fauna): number => (f.baby ? Math.ceil(FAUNA_KINDS[f.kind].hp / 2) : FAUNA_KINDS[f.kind].hp);

/** Cria um filhote parado entre os pais. */
export function newBaby(a: Fauna, b: Fauna, n: number): Fauna {
  const x = (a.body.x + b.body.x) / 2, z = (a.body.z + b.body.z) / 2;
  const f = newFauna({ id: `${a.id}~${n}`, kind: a.kind, x: Math.floor(x), y: a.body.y, z: Math.floor(z) }, a.seed);
  f.body.x = x; f.body.z = z; f.body.y = Math.max(a.body.y, b.body.y);
  f.baby = true; f.grow = GROW_S; f.hp = maxHp(f);
  if (a.kind === 'gato') f.owner = a.owner; // o gatinho nasce domesticado, do mesmo dono (ADR 0259)
  return f;
}

export type FeedResult = { ok: true; effect: 'love' | 'grow' } | { ok: false; reason: 'food' | 'love' | 'rest' | 'full' };
/** Alimenta o animal com `item`. Filhote: corta 10 % do que falta para crescer. Adulto: entra em amor, se não está em amor nem descansando. Só consome a comida quem devolve `ok`. */
export function feedFauna(f: Fauna, item: number): FeedResult {
  if (!isBreedFood(f.kind, item)) return { ok: false, reason: 'food' };
  if (f.baby) { f.grow = Math.max(0, f.grow * (1 - GROW_FEED)); return { ok: true, effect: 'grow' }; }
  if (f.love > 0) return { ok: false, reason: 'love' };
  if (f.rest > 0) return { ok: false, reason: 'rest' };
  f.love = LOVE_S;
  return { ok: true, effect: 'love' };
}

/**
 * Passo da reprodução da lista: quem está em amor procura o parceiro da mesma espécie mais perto (até `MATE_RANGE` m) e vai até ele; ao se encostarem (`MATE_TOUCH`) nasce o filhote, os dois saem do amor
 * e descansam. O filhote segue o adulto da espécie mais perto quando está a mais de 2,5 m. Devolve os recém-nascidos (já na lista); com `MAX_FAUNA` animais, não nasce mais ninguém.
 */
export function tickBreeding(list: Fauna[], counter: { n: number }): Fauna[] {
  const born: Fauna[] = [];
  const dist = (a: Fauna, b: Fauna): number => Math.hypot(a.body.x - b.body.x, a.body.z - b.body.z);
  for (const a of list) {
    if (a.baby || a.love <= 0 || a.phase === 'panic') continue;
    let mate: Fauna | null = null;
    for (const b of list) if (b !== a && !b.baby && b.kind === a.kind && (a.kind !== 'gato' || (a.owner !== undefined && a.owner === b.owner)) && b.love > 0 && b.phase !== 'panic' && Math.abs(b.body.y - a.body.y) < 2 && (!mate || dist(a, b) < dist(a, mate))) mate = b;
    if (!mate || dist(a, mate) > MATE_RANGE) continue;
    if (dist(a, mate) <= MATE_TOUCH) {
      if (list.length + born.length >= MAX_FAUNA) continue;
      if (a.kind === 'gato' && list.reduce((n, c) => n + (c.kind === 'gato' && c.owner === a.owner ? 1 : 0), 0) + born.filter((c) => c.kind === 'gato' && c.owner === a.owner).length >= CAT_MAX_PER_OWNER) continue; // teto de gatos por dono (ADR 0259)
      const baby = newBaby(a, mate, counter.n++);
      a.love = 0; mate.love = 0; a.rest = BREED_COOLDOWN_S; mate.rest = BREED_COOLDOWN_S;
      born.push(baby);
    } else { a.goal = { x: mate.body.x, z: mate.body.z }; a.pause = 0; a.stuck = 0; }
  }
  for (const f of list) {
    if (!f.baby) continue;
    let adult: Fauna | null = null;
    for (const b of list) if (!b.baby && b.kind === f.kind && dist(f, b) <= 12 && (!adult || dist(f, b) < dist(f, adult))) adult = b;
    if (adult && dist(f, adult) > 2.5) { f.goal = { x: adult.body.x, z: adult.body.z }; f.pause = 0; f.stuck = 0; }
  }
  list.push(...born);
  return born;
}

/**
 * Fauna no save (ADR 0126): instantâneo opcional do cabeçalho (`header.fauna`). **Presente (mesmo vazio) = a população da partida, no lugar da seed**; ausente (saves antigos) = a população da seed.
 * Grava id, espécie, posição, vida, filhote (`b`), segundos que faltam para crescer (`g`) e descanso (`r`); o modo de amor (30 s) não vai.
 */
export interface FaunaData { id: string; k: FaunaKind; x: number; y: number; z: number; hp: number; b?: 1; g?: number; r?: number; /** Gato domesticado (ADR 0257): sentado. O dono é sempre o jogador do save. */ o?: 1 | string; s?: 1 }
const r2 = (n: number): number => Math.round(n * 100) / 100;
export const faunaToData = (list: readonly Fauna[]): FaunaData[] => list.filter((f) => !isAmbient(f.kind) || (f.kind === 'gato' && f.owner !== undefined)).map((f) => ({ id: f.id, k: f.kind, x: r2(f.body.x), y: r2(f.body.y), z: r2(f.body.z), hp: f.hp, ...(f.baby ? { b: 1 as const, g: r2(f.grow) } : {}), ...(f.rest > 0 ? { r: r2(f.rest) } : {}), ...(f.kind === 'gato' && f.owner !== undefined ? { o: f.owner === 'eu' ? 1 as const : f.owner, ...(f.sit ? { s: 1 as const } : {}) } : {}) }));

/** Lê `header.fauna` com cuidado (save de fora): descarta o que não é um animal válido; sem o campo devolve `null` (vale a seed). Vida, crescimento e descanso são limitados; no máximo `MAX_FAUNA`. */
export function faunaFromData(raw: unknown, seed: number, inRegion: (x: number, z: number) => boolean): Fauna[] | null {
  if (!Array.isArray(raw)) return null;
  const out: Fauna[] = [], ids = new Set<string>(), num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  for (const d of raw as Partial<FaunaData>[]) {
    if (out.length >= MAX_FAUNA) break;
    if (!d || typeof d.id !== 'string' || d.id.length > 64 || ids.has(d.id) || !(d.k && d.k in FAUNA_KINDS) || !num(d.x) || !num(d.y) || !num(d.z) || !inRegion(Math.floor(d.x), Math.floor(d.z))) continue;
    const f = newFauna({ id: d.id, kind: d.k, x: Math.floor(d.x), y: Math.floor(d.y), z: Math.floor(d.z) }, seed);
    f.body.x = d.x; f.body.y = d.y; f.body.z = d.z;
    if (d.b === 1) { f.baby = true; f.grow = num(d.g) ? Math.min(GROW_S, Math.max(1, d.g)) : GROW_S; }
    f.hp = num(d.hp) ? Math.min(maxHp(f), Math.max(1, Math.round(d.hp))) : maxHp(f);
    if (d.k === 'gato' && (d.o === 1 || (typeof d.o === 'string' && d.o.length > 0 && d.o.length <= 40))) { f.owner = d.o === 1 ? 'eu' : (d.o as string); if (d.s === 1) f.sit = true; } // o gato domesticado volta ao dono do save (ADR 0257)
    else if (isAmbient(d.k)) continue; // o resto da fauna ambiente nunca vai ao save
    if (num(d.r)) f.rest = Math.min(BREED_COOLDOWN_S, Math.max(0, d.r));
    ids.add(d.id); out.push(f);
  }
  return out;
}
