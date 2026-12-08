import { describe, expect, it } from 'vitest';
import { GRUNHO, grunhoPose, newGrunho, stepGrunho } from './grunho';
import { MemoryTitanStorage } from './save';
import { openSession } from './session';
import { ORVALIS_GENERATOR_VERSION, OrvalisGenerator, orvalisGeneratorFor } from './orvalis/generator';
import { T } from './voxel';

/** Investida do Grunho (ADR 0193). */
const open = () => openSession(new MemoryTitanStorage(), 42, () => 1, orvalisGeneratorFor, ORVALIS_GENERATOR_VERSION, (s, v) => new OrvalisGenerator(s, v));

async function arena() {
  const s = await open(), vol = s.volume, x0 = Math.floor(s.body.x) + 40, z0 = Math.floor(s.body.z), y = 150;
  for (let x = x0 - 8; x <= x0 + 12; x++) for (let z = z0 - 6; z <= z0 + 6; z++) { vol.set(x, y - 1, z, T.STONE); for (let h = 0; h < 4; h++) vol.set(x, y + h, z, T.AIR); }
  const g = newGrunho({ id: 'g', x: x0, y, z: z0, campX: x0, campZ: z0 }, 42);
  return { s, vol, g, x0, z0, y };
}
const run = (g: ReturnType<typeof newGrunho>, vol: Awaited<ReturnType<typeof arena>>['vol'], t: number, tg: { id: string; x: number; y: number; z: number }) => {
  const hits: Array<{ damage: number; at: number }> = []; let clock = 0;
  for (let i = 0; i < Math.round(t / 0.02); i++) { clock += 0.02; for (const h of stepGrunho(g, vol, 0.02, [tg]).hits) hits.push({ damage: h.damage, at: clock }); }
  return hits;
};

describe('investida do Grunho', () => {
  it('constantes: a cada 3º ataque, aviso de 0,3 s, dano 4', () => {
    expect(GRUNHO.lungeEvery).toBe(3); expect(GRUNHO.lungeWindupS).toBe(0.3); expect(GRUNHO.lungeDamage).toBe(4);
  });
  it('dois golpes comuns de 3 e o terceiro ataque é a investida de 4, depois da pausa de aviso', async () => {
    const { vol, g, x0, z0, y } = await arena();
    const tg = { id: 'p', x: x0 + 1.2, y, z: z0 }; // ao alcance do golpe
    const hits = run(g, vol, 6, tg);
    const dmg = hits.map((h) => h.damage);
    expect(dmg.slice(0, 3)).toEqual([3, 3, 4]);
  });
  it('o aviso é visível (lunge > 0 e braços para o alto) antes de qualquer dano da investida', async () => {
    const { vol, g, x0, z0, y } = await arena();
    g.strikes = 2; g.phase = 'chase'; g.cooldown = 0; g.target = 'p';
    const tg = { id: 'p', x: x0 + 3, y, z: z0 };
    let warned = false, early = false;
    for (let i = 0; i < 60; i++) {
      const ev = stepGrunho(g, vol, 0.02, [tg]);
      if ((g.lunge ?? -1) > 0.1 && (g.lunge ?? -1) < GRUNHO.lungeWindupS) { warned = true; expect(grunhoPose(g, false).armR).toBeLessThan(-0.5); if (ev.hits.length) early = true; }
    }
    expect(warned).toBe(true); expect(early).toBe(false);
  });
  it('o salto cobre ~2,5 m e quem sai do caminho (esquiva) não leva dano', async () => {
    const { vol, g, x0, z0, y } = await arena();
    g.strikes = 2; g.phase = 'chase'; g.cooldown = 0; g.target = 'p';
    const far = { id: 'p', x: x0 + 3.4, y, z: z0 }, startX = g.body.x;
    for (let i = 0; i < 40; i++) { stepGrunho(g, vol, 0.02, [far]); if ((g.lunge ?? -1) >= GRUNHO.lungeWindupS) far.z = z0 + 5; } // esquivou para o lado
    const hits = run(g, vol, 0.5, far);
    expect(hits.filter((h) => h.damage === GRUNHO.lungeDamage)).toHaveLength(0);
    expect(g.body.x - startX).toBeGreaterThan(2.2); expect(g.body.x - startX).toBeLessThan(2.8);
  });
});

describe('recuo da investida', () => {
  it('o acerto da investida leva recuo maior que o comum (ADR 0194)', async () => {
    const { vol, g, x0, z0, y } = await arena();
    expect(GRUNHO.lungeKnock).toBeGreaterThan(1);
    g.strikes = 2; g.phase = 'chase'; g.cooldown = 0; g.target = 'p';
    const tg = { id: 'p', x: x0 + 1.2, y, z: z0 };
    const hs: Array<{ damage: number; knock?: number }> = [];
    for (let i = 0; i < 200; i++) for (const h of stepGrunho(g, vol, 0.02, [tg]).hits) hs.push(h);
    expect(hs.find((h) => h.damage === GRUNHO.lungeDamage)?.knock).toBe(GRUNHO.lungeKnock);
    expect(hs.filter((h) => h.damage === GRUNHO.damage).every((h) => h.knock === undefined)).toBe(true);
  });
});
