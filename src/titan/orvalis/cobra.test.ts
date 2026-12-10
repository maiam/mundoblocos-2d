import { describe, expect, it } from 'vitest';
import { AMBIENT, tickAmbient } from '../ambient';
import { BREED_FOOD, FAUNA_KINDS, biteOf, faunaLoot, faunaPose, faunaToData, hurtFauna, isAmbient, newFauna, revides, stepFauna } from '../fauna';
import { FLYER } from '../flyers';
import { MemoryTitanStorage } from '../save';
import { openSession, type TitanSession } from '../session';
import { SNAKE, findSnakeSpot, isSnake } from '../snake';
import { T } from '../voxel';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './generator';

/** Cobra pequena (ADR 0238): ambiente de floresta, só revida; mordida e intervalo do morcego; sem espólio nem save. */
const open = async () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (sd, v) => new OrvalisGenerator(sd, v));
/** Um piso de pedra de 15 × 15 com ar por cima, sobre uma coluna de grama qualquer. */
function field(s: TitanSession): [number, number, number] {
  for (let x = 20; x < 90; x++) for (let z = 20; z < 90; z++) for (let y = 120; y > 60; y--) {
    if (s.volume.get(x, y, z) !== T.GRASS) continue;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) { s.volume.set(x + dx, y, z + dz, T.GRASS); for (let dy = 1; dy <= 3; dy++) s.volume.set(x + dx, y + dy, z + dz, T.AIR); }
    return [x, y + 1, z];
  }
  throw new Error('sem grama');
}
const snakeAt = (x: number, y: number, z: number) => { const f = newFauna({ id: 'a-cobra', kind: 'cobra', x: Math.floor(x), y, z: Math.floor(z) }, 5); f.body.x = x; f.body.z = z; f.home = { x, z }; f.goal = { x, z }; f.pause = 0; return f; };

describe('cobra', () => {
  it('espécie ambiente que revida, com a mordida do morcego, sem espólio, sem cruzar e fora do save', () => {
    expect(isSnake('cobra')).toBe(true); expect(isAmbient('cobra')).toBe(true); expect(revides('cobra')).toBe(true); expect(revides('porco')).toBe(false);
    expect(SNAKE.damage).toBe(FLYER.morcego.damage); expect(SNAKE.biteGapS).toBe(FLYER.morcego.biteGapS); expect(SNAKE.biteRange).toBe(FLYER.morcego.biteRange); // decisão do dono
    expect(FAUNA_KINDS.cobra).toMatchObject({ name: 'Cobra', hp: 4, weight: 0 }); expect(biteOf('cobra')).toMatchObject({ damage: 1, hurt: 'cobra' }); expect(biteOf('morcego').hurt).toBe('morcego');
    expect(faunaLoot('cobra', 1, 1)).toEqual([]); expect(BREED_FOOD.cobra).toEqual([]);
    expect(faunaToData([snakeAt(1, 70, 1)])).toEqual([]);
  });

  it('sem ser ferida não ataca: passeia e se afasta de quem chega perto', async () => {
    const s = await open(), [x, y, z] = field(s), c = snakeAt(x + 0.5, y, z + 0.5);
    const pl = { x: x + 1.5, y, z: z + 0.5 }; let bites = 0;
    const d0 = Math.hypot(c.body.x - pl.x, c.body.z - pl.z);
    for (let t = 0; t < 8; t += 0.1) { const ev = stepFauna(c, s.volume, 0.1, { night: false, player: pl }); if (ev.bite) bites++; }
    expect(bites).toBe(0); expect(c.phase).toBe('wander');
    expect(Math.hypot(c.body.x - pl.x, c.body.z - pl.z)).toBeGreaterThan(d0);
  });

  it('ferida, persegue e morde: 1 de dano, no máximo 1 por segundo, e desiste ao fim da raiva', async () => {
    const s = await open(), [x, y, z] = field(s), c = snakeAt(x + 0.5, y, z + 0.5);
    const pl = { x: x + 1.2, y, z: z + 0.5 };
    expect(hurtFauna(c, 1, pl.x, pl.z).dead).toBe(false);
    expect(c.phase).toBe('chase'); expect(c.rage).toBe(SNAKE.rageS); expect(c.hp).toBe(3);
    const at: number[] = []; for (let i = 0; i < 100; i++) { const ev = stepFauna(c, s.volume, 0.05, { night: false, player: pl }); if (ev.bite) at.push(i * 0.05); } // 5 s
    expect(at.length).toBeGreaterThanOrEqual(4); expect(at.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(SNAKE.biteGapS - 0.06);
    c.rage = 0.1; for (let t = 0; t < 1; t += 0.1) stepFauna(c, s.volume, 0.1, { night: false, player: pl });
    expect(c.phase).toBe('wander'); // acabou a raiva
  });

  it('pose: ondula andando e fica quase parada em repouso', async () => {
    const c = snakeAt(1, 70, 1);
    expect(faunaPose(c, true).wave!.amp).toBeGreaterThan(faunaPose(c, false).wave!.amp);
    c.phase = 'chase'; expect(faunaPose(c, true).wave!.amp).toBeGreaterThan(0.4);
  });

  it('nasce no chão da floresta (grama com copa por cima), nunca a céu aberto; entra em `tickAmbient` e some longe', async () => {
    const s = await open(), [x, y, z] = field(s);
    expect(findSnakeSpot(s.volume, x, z, y)).toBeNull(); // céu aberto: luz 15
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) s.volume.set(x + dx, y + 3, z + dz, T.LEAVES_OAK);
    expect(findSnakeSpot(s.volume, x, z, y)).toBe(y); // sob a copa: luz 14
    // o anel de nascimento (10–30 m) é o do jogo: com a floresta só aqui, nasce quando o sorteio cai nela
    const list: ReturnType<typeof snakeAt>[] = []; const st = { acc: AMBIENT.everyS }, counter = { n: 0 };
    let tries = 0; while (!list.some((f) => f.kind === 'cobra') && tries++ < 400) tickAmbient(list, [{ x: x + 0.5, y, z: z + 0.5 }], s.volume, false, Math.random, counter, AMBIENT.everyS, st);
    expect(AMBIENT.snakeCap).toBe(3); expect(AMBIENT.snakeTotal).toBe(8);
    const far = [{ x: x + 500, y, z }]; st.acc = AMBIENT.everyS; tickAmbient(list, far, s.volume, false, Math.random, counter, AMBIENT.everyS, st);
    expect(list.filter((f) => f.kind === 'cobra' && Math.hypot(f.body.x - (x + 500), f.body.z - z) > AMBIENT.despawn)).toHaveLength(0); // as longe somem
  });
});
