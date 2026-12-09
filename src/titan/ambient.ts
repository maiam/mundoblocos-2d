import { type Fauna, newFauna } from './fauna';
import { FLYER, findLeafPerch, isBatRoost, isFlyer } from './flyers';
import type { TitanVolume } from './volume';

/**
 * Fauna ambiente (ADR 0206): passarinhos e morcegos **nascem em volta de quem joga** e somem ao se afastar (a Wiki: o morcego é o único mob ambiente, desaparece a mais de 32 blocos). Não vão ao save
 * nem à geração por chunk (`faunaToData` os ignora): a mesma regra vale no jogo solo e na sala. Puro: o sorteio vem de `rng` (a sala e o jogo passam o deles) e o relógio, de `dt`.
 */
export const AMBIENT = {
  everyS: 2,
  birdCap: 4,       // passarinhos por jogador (a 48 m)
  batCap: 3,        // morcegos por jogador (a 48 m)
  total: 24,        // teto de voadores vivos na sala
  near: 10, far: 30, // anel de nascimento (m)
  count: 48,         // raio da contagem
  despawn: 56,       // some depois disto, de todos os jogadores
  birdChance: 0.6, batChance: 0.35,
  tries: 6,
} as const;

export interface AmbientState { acc: number }
type P3 = { x: number; y: number; z: number };

/** Nasce de vez em quando um passarinho (de dia, numa árvore) e um morcego (num teto escuro) perto de cada jogador; tira os que sumiram ou ficaram longe. Devolve quantos nasceram. */
export function tickAmbient(list: Fauna[], players: readonly P3[], vol: TitanVolume, night: boolean, rng: () => number, counter: { n: number }, dt: number, st: AmbientState): number {
  st.acc += dt;
  if (st.acc < AMBIENT.everyS) return 0;
  st.acc = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i];
    if (!isFlyer(f.kind)) continue;
    if (f.gone || !players.some((p) => Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.despawn)) list.splice(i, 1);
  }
  let born = 0;
  let total = list.reduce((n, f) => n + (isFlyer(f.kind) ? 1 : 0), 0);
  for (const p of players) {
    if (total >= AMBIENT.total) break;
    const around = (kind: string): number => list.reduce((n, f) => n + (f.kind === kind && Math.hypot(f.body.x - p.x, f.body.z - p.z) <= AMBIENT.count ? 1 : 0), 0);
    if (!night && around('passaro') < AMBIENT.birdCap && rng() < AMBIENT.birdChance) {
      for (let t = 0; t < AMBIENT.tries; t++) {
        const a = rng() * Math.PI * 2, r = AMBIENT.near + rng() * (AMBIENT.far - AMBIENT.near);
        const perch = findLeafPerch(vol, p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 4);
        if (!perch) continue;
        list.push(spawn(counter, 'passaro', perch.x, perch.y + 1.5, perch.z, rng)); born++; total++;
        break;
      }
    }
    if (around('morcego') < AMBIENT.batCap && rng() < AMBIENT.batChance) {
      for (let t = 0; t < AMBIENT.tries + 2; t++) {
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

function spawn(counter: { n: number }, kind: 'passaro' | 'morcego', x: number, y: number, z: number, rng: () => number): Fauna {
  const id = `a${counter.n++}`;
  const f = newFauna({ id, kind, x: Math.floor(x), y, z: Math.floor(z) }, Math.floor(rng() * 0x7fffffff));
  f.body.x = x; f.body.y = y; f.body.z = z; f.home = { x, z }; f.goal = { x, z };
  return f;
}

