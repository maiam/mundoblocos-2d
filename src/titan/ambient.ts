import { type Fauna, type FaunaKind, isAmbient, newFauna } from './fauna';
import { findCritterSpot } from './critters';
import { FISH, SHARK, findWaterSpot, isOpenSea } from './aquatic';
import { findSnakeSpot, isSnake } from './snake';
import { findSpiderSpot, isSpider, QUEEN } from './spider';
import { FLYER, findLeafPerch, isBatRoost, isFlyer } from './flyers';
import type { TitanVolume } from './volume';

/**
 * Fauna ambiente (ADR 0206): passarinhos e morcegos **nascem em volta de quem joga** e somem ao se afastar (a Wiki: o morcego é o único mob ambiente, desaparece a mais de 32 blocos). Não vão ao save
 * nem à geração por chunk (`faunaToData` os ignora): a mesma regra vale no jogo solo e na sala. Puro: o sorteio vem de `rng` (a sala e o jogo passam o deles) e o relógio, de `dt`.
 */
export const AMBIENT = {
  everyS: 2,
  birdCap: 4,       // passarinhos por jogador (a 48 m)
  batCap: 6,        // morcegos por jogador (a 48 m; ADR 0252: eram 3)
  snakeCap: 3,      // cobras por jogador (a 48 m; ADR 0238)
  snakeTotal: 8,    // teto de cobras vivas na sala
  spiderCap: 6,     // aranhas por jogador (a 48 m; ADR 0249; eram 3 na ADR 0252)
  spiderTotal: 16,  // teto de aranhas vivas na sala (eram 8)
  caveSpiderShare: 0.35, // fração das aranhas que são da caverna
  hyenaCap: 3,      // hienas por jogador (a 48 m; ADR 0255), só no salão e no labirinto
  hyenaTotal: 8, hyenaChance: 0.5,
  squirrelCap: 4,   // esquilos por jogador (a 48 m; ADR 0255)
  squirrelTotal: 12, squirrelChance: 0.3,
  catTotal: 3,      // gatos vivos na sala (só na vila)
  catChance: 0.2, catRange: 40, // o gato nasce na vila quando alguém está a esta distância dela (m)
  sharkCap: 1,      // tubarões por jogador (a 48 m; ADR 0255), raros
  sharkTotal: 3, sharkChance: 0.15, sharkNear: 16, // nascem a pelo menos `sharkNear` m de quem joga
  fishCap: 8,       // peixes por jogador (a 48 m; ADR 0255)
  fishTotal: 24,    // teto de peixes vivos na sala
  fishChance: 0.5,
  total: 32,        // teto de voadores vivos na sala (eram 24)
  near: 10, far: 30, // anel de nascimento (m)
  count: 48,         // raio da contagem
  despawn: 56,       // some depois disto, de todos os jogadores
  birdChance: 0.6, batChance: 0.7, snakeChance: 0.25, spiderChance: 0.7,
  tries: 6,
  caveTries: 16,    // sorteios de lugar para morcego e aranha: o salão e o labirinto são estreitos perto de quem joga (ADR 0252)
  villageMargin: 3, // os voadores não nascem nem ficam dentro do muro da vila + esta folga (m)
} as const;

/** `queenWait` = segundos até a Rainha voltar depois de abatida (ADR 0251); só de execução. */
/** A célula está na vila (caixa do muro) com folga: lá os passarinhos e morcegos não nascem nem ficam (ADR 0252). */
const inVillage = (vol: TitanVolume, x: number, z: number): boolean => { const v = vol.gen.village; return !!v && x >= v.x0 - AMBIENT.villageMargin && x <= v.x1 + AMBIENT.villageMargin && z >= v.z0 - AMBIENT.villageMargin && z <= v.z1 + AMBIENT.villageMargin; };

export interface AmbientState { acc: number; queenWait?: number }
type P3 = { x: number; y: number; z: number };

/** Nasce de vez em quando um passarinho (de dia, numa árvore), um morcego (num teto escuro) e uma cobra (no chão da floresta) perto de cada jogador; tira os que sumiram ou ficaram longe. Devolve quantos nasceram. */
export function tickAmbient(list: Fauna[], players: readonly P3[], vol: TitanVolume, night: boolean, rng: () => number, counter: { n: number }, dt: number, st: AmbientState): number {
  st.acc += dt;
  if (st.acc < AMBIENT.everyS) return 0;
  st.acc = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i];
    if (!isAmbient(f.kind)) continue;
    if (f.kind === 'rainha' && f.gone) st.queenWait = QUEEN.respawnS; // abatida: volta em 10 min
    if (isFlyer(f.kind) && inVillage(vol, f.body.x, f.body.z)) { list.splice(i, 1); continue; } // voo sobre a cerca da vila some (ADR 0252)
    if (f.kind === 'gato' && f.owner !== undefined) continue; // gato domesticado não some (ADR 0257)
    if (f.gone || !players.some((p) => Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.despawn)) list.splice(i, 1);
  }
  let born = 0, fish = list.reduce((n, f) => n + (f.kind === 'salmao' ? 1 : 0), 0);
  st.queenWait = Math.max(0, (st.queenWait ?? 0) - AMBIENT.everyS);
  const qs = vol.gen.queen;
  if (qs && st.queenWait <= 0 && !list.some((f) => f.kind === 'rainha')) { // a Rainha (ADR 0251): nasce na câmara com jogador por perto, mas a mais de `minSpawnDist` dela
    const dists = players.map((p) => Math.hypot(p.x - qs.x, p.z - qs.z)), near = dists.some((d) => d <= QUEEN.awake && Math.abs(players[dists.indexOf(d)].y - qs.y) < 8);
    if (near && dists.every((d) => d > QUEEN.minSpawnDist)) { list.push(spawn(counter, 'rainha', qs.x, qs.y, qs.z, rng)); born++; }
  }
  let total = list.reduce((n, f) => n + (isFlyer(f.kind) ? 1 : 0), 0), snakes = list.reduce((n, f) => n + (isSnake(f.kind) ? 1 : 0), 0), spiders = list.reduce((n, f) => n + (isSpider(f.kind) && f.kind !== 'rainha' ? 1 : 0), 0);
  for (const p of players) {
    if (snakes < AMBIENT.snakeTotal && list.reduce((n, f) => n + (isSnake(f.kind) && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0) < AMBIENT.snakeCap && rng() < AMBIENT.snakeChance) { // cobra na floresta (ADR 0238), de dia e de noite
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        const y = findSnakeSpot(vol, x, z, p.y);
        if (y === null) continue;
        list.push(spawn(counter, 'cobra', x + 0.5, y, z + 0.5, rng)); born++; snakes++;
        break;
      }
    }
    if (vol.gen.inHall && spiders < AMBIENT.spiderTotal && list.reduce((n, f) => n + (isSpider(f.kind) && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0) < AMBIENT.spiderCap && rng() < AMBIENT.spiderChance) { // aranhas no salão da caverna (ADR 0249)
      for (let t = 0; t < AMBIENT.caveTries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        const y = findSpiderSpot(vol, x, z, p.y);
        if (y === null) continue;
        list.push(spawn(counter, rng() < AMBIENT.caveSpiderShare ? 'aranhaCaverna' : 'aranha', x + 0.5, y, z + 0.5, rng)); born++; spiders++;
        break;
      }
    }
    const sq = list.reduce((n, f) => n + (f.kind === 'esquilo' ? 1 : 0), 0);
    if (sq < AMBIENT.squirrelTotal && list.reduce((n, f) => n + (f.kind === 'esquilo' && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0) < AMBIENT.squirrelCap && rng() < AMBIENT.squirrelChance) { // esquilo na floresta e na vila (ADR 0255)
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        const y = findCritterSpot(vol, x, z, p.y, inVillage(vol, x, z));
        if (y === null) continue;
        list.push(spawn(counter, 'esquilo', x + 0.5, y, z + 0.5, rng)); born++;
        break;
      }
    }
    const vil = vol.gen.village;
    if (vil && rng() < AMBIENT.catChance && list.reduce((n, f) => n + (f.kind === 'gato' && f.owner === undefined ? 1 : 0), 0) < AMBIENT.catTotal && Math.hypot(p.x - (vil.x0 + vil.x1) / 2, p.z - (vil.z0 + vil.z1) / 2) <= AMBIENT.catRange + (vil.x1 - vil.x0) / 2) { // gato só dentro do muro da vila (ADR 0255)
      for (let t = 0; t < AMBIENT.caveTries; t++) {
        const x = vil.x0 + Math.floor(rng() * (vil.x1 - vil.x0 + 1)), z = vil.z0 + Math.floor(rng() * (vil.z1 - vil.z0 + 1));
        if (Math.hypot(x - p.x, z - p.z) > AMBIENT.count || Math.hypot(x - p.x, z - p.z) < AMBIENT.near) continue;
        const y = findCritterSpot(vol, x, z, p.y, true);
        if (y === null) continue;
        list.push(spawn(counter, 'gato', x + 0.5, y, z + 0.5, rng)); born++;
        break;
      }
    }
    if (list.reduce((n, f) => n + (f.kind === 'tubarao' ? 1 : 0), 0) < AMBIENT.sharkTotal && list.reduce((n, f) => n + (f.kind === 'tubarao' && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0) < AMBIENT.sharkCap && rng() < AMBIENT.sharkChance) { // tubarão na água funda do mar e dos lagos (ADR 0255)
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.sharkNear + rng() * (AMBIENT.far - AMBIENT.sharkNear), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        if (inVillage(vol, x, z)) continue;
        const y = findWaterSpot(vol, x, z, p.y, SHARK.spawnDepth, 2);
        if (y === null || !isOpenSea(vol, x, y, z)) continue; // só no mar (ADR 0259)
        list.push(spawn(counter, 'tubarao', x + 0.5, y + 0.1, z + 0.5, rng)); born++;
        break;
      }
    }
    if (fish < AMBIENT.fishTotal && list.reduce((n, f) => n + (f.kind === 'salmao' ? 1 : 0), 0) < AMBIENT.fishCap && rng() < AMBIENT.fishChance) { // cardume de salmões na água (ADR 0255): de 1 a 5 juntos
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        if (inVillage(vol, x, z) || findWaterSpot(vol, x, z, p.y, FISH.spawnDepth, 1) === null) continue;
        const n = Math.min(1 + Math.floor(rng() * FISH.schoolMax), AMBIENT.fishCap - list.reduce((c, f) => c + (f.kind === 'salmao' && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0));
        for (let i = 0; i < n && fish < AMBIENT.fishTotal; i++) { // cada um perto do ponto do cardume, onde houver água
          const sx = x + Math.floor((rng() - 0.5) * 5), sz = z + Math.floor((rng() - 0.5) * 5), y = findWaterSpot(vol, sx, sz, p.y, FISH.spawnDepth, 1);
          if (y === null) continue;
          list.push(spawn(counter, 'salmao', sx + 0.5, y + 0.1, sz + 0.5, rng)); born++; fish++;
        }
        break;
      }
    }
    if (vol.gen.inHall && list.reduce((n, f) => n + (f.kind === 'hiena' ? 1 : 0), 0) < AMBIENT.hyenaTotal && list.reduce((n, f) => n + (f.kind === 'hiena' && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0) < AMBIENT.hyenaCap && rng() < AMBIENT.hyenaChance) { // hienas no salão da caverna (ADR 0255): agressivas, nascem mesmo com luz
      for (let t = 0; t < AMBIENT.caveTries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        const y = findSpiderSpot(vol, x, z, p.y, 15);
        if (y === null) continue;
        list.push(spawn(counter, 'hiena', x + 0.5, y, z + 0.5, rng)); born++;
        break;
      }
    }
    if (total >= AMBIENT.total) break;
    const around = (kind: string): number => list.reduce((n, f) => n + (f.kind === kind && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0);
    if (!night && around('passaro') < AMBIENT.birdCap && rng() < AMBIENT.birdChance) {
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near);
        const perch = findLeafPerch(vol, p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 4);
        if (!perch || inVillage(vol, perch.x, perch.z)) continue;
        list.push(spawn(counter, 'passaro', perch.x, perch.y + 1.5, perch.z, rng)); born++; total++;
        break;
      }
    }
    if (around('morcego') < AMBIENT.batCap && rng() < AMBIENT.batChance) {
      for (let t = 0; t < AMBIENT.caveTries; t++) {
        const a = rng() * Math.PI * 2, r = 6 + rng() * (AMBIENT.far - 6), x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
        for (let y = Math.floor(p.y) + 12; y >= Math.floor(p.y) - 12; y--) {
          if (!isBatRoost(vol, x, y, z)) continue;
          const f = spawn(counter, 'morcego', x + 0.5, y + 1 - FLYER.morcego.height, z + 0.5, rng);
          if (!night) { f.phase = 'roost'; f.roost = { x: x + 0.5, y: y + 1, z: z + 0.5 }; } // de dia já nasce pendurado
          list.push(f); born++; total++; t = 99;
          break;
        }
      }
    }
  }
  return born;
}

function spawn(counter: { n: number }, kind: FaunaKind, x: number, y: number, z: number, rng: () => number): Fauna {
  const id = `a${counter.n++}`;
  const f = newFauna({ id, kind, x: Math.floor(x), y, z: Math.floor(z) }, Math.floor(rng() * 0x7fffffff));
  f.body.x = x; f.body.y = y; f.body.z = z; f.home = { x, z }; f.goal = { x, z };
  return f;
}

