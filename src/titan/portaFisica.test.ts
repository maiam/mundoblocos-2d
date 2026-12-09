import { describe, expect, it } from 'vitest';
import { useDoor } from './actions';
import { BODY_HALF, newBody, stepBody } from './physics';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { DOOR_THICK, T, doorId } from './voxel';

/** Colisão contra caixas finas (ADR 0224): o corpo encosta na face real da folha, nunca na grade das células. */
const Y = 150;
const setup = async () => {
  const s = await openSession(new MemoryTitanStorage(), 42, () => 1, undefined, 2);
  const a = s.volume.gen.arrival, X0 = Math.floor(a.x) + 6, Z0 = Math.floor(a.z) + 6;
  for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) { s.volume.set(X0 + dx, Y - 1, Z0 + dz, T.DARK_ROCK); for (let yy = Y; yy < Y + 4; yy++) s.volume.set(X0 + dx, yy, Z0 + dz, T.AIR); }
  for (let k = -4; k <= 4; k++) if (k !== 0) for (let yy = Y; yy < Y + 3; yy++) s.volume.set(X0 + k, yy, Z0, T.STONE);
  const door = (open: boolean, hingeRight = false) => { s.volume.set(X0, Y, Z0, doorId(0, hingeRight, open, false, 1)); s.volume.set(X0, Y + 1, Z0, doorId(0, hingeRight, open, true, 1)); };
  return { s, X0, Z0, door };
};
const walk = (s: Awaited<ReturnType<typeof setup>>['s'], b: ReturnType<typeof newBody>, dx: number, dz: number, n = 80) => { for (let i = 0; i < n; i++) stepBody(s.volume, b, { dirX: dx, dirZ: dz, jump: false }, 0.05); };

describe('porta: o corpo encosta na folha, sem teleporte nem salto', () => {
  it('fechada: de dentro da célula, para rente à face da folha e não recua', async () => {
    const { s, X0, Z0, door } = await setup();
    door(false);
    const b = newBody(X0 + 0.5, Y, Z0 + 0.4); walk(s, b, 0, 0, 5); walk(s, b, 0, 1);
    expect(b.z - Z0).toBeCloseTo(1 - DOOR_THICK - BODY_HALF, 2); expect(b.y).toBeCloseTo(Y, 2);
  });
  it('fechada: de fora, para rente à face de trás da folha, sem sobrar vão de uma célula', async () => {
    const { s, X0, Z0, door } = await setup();
    door(false);
    const b = newBody(X0 + 0.5, Y, Z0 - 1.5); walk(s, b, 0, 0, 5); walk(s, b, 0, 1);
    expect(b.z - Z0).toBeCloseTo(1 - DOOR_THICK - BODY_HALF, 2);
  });
  it('aberta: atravessa pelo meio nos dois sentidos; no lado da dobradiça a folha barra o corpo rente à face', async () => {
    const { s, X0, Z0, door } = await setup();
    door(true);
    for (const dz of [1, -1]) { const b = newBody(X0 + 0.6, Y, Z0 + 0.5 - dz * 3); walk(s, b, 0, 0, 5); walk(s, b, 0, dz); expect((b.z - (Z0 + 0.5)) * dz).toBeGreaterThan(2); }
    const c = newBody(X0 + 0.4, Y, Z0 - 2.5); walk(s, c, 0, 0, 5); walk(s, c, 0, 1); // o corpo (0,1–0,7) pega a folha (0–0,1875): para na boca do vão
    expect(c.z - Z0).toBeCloseTo(-BODY_HALF, 2);
  });
  it('porta que abre em cima do corpo: o jogador sai andando, sem ficar preso nem ser lançado', async () => {
    const { s, X0, Z0, door } = await setup();
    door(false);
    const b = newBody(X0 + 0.25, Y, Z0 + 0.4); walk(s, b, 0, 0, 5);
    expect(useDoor(s, X0, Y, Z0).open).toBe(true);
    walk(s, b, 1, 0, 20);
    expect(b.x - X0).toBeGreaterThan(0.45); expect(b.y).toBeCloseTo(Y, 2);
  });
});
