import { CROP_SIM_RADIUS, CROP_TICK_MEAN_S } from './crops';
import type { TitanSession } from './session';
import { isMushroom, mushroomSoil, T } from './voxel';

/**
 * Espalhamento dos cogumelos (ADR 0237, entrega B; Minecraft Wiki "Red Mushroom"): a cada random tick (`CROP_TICK_MEAN_S`) o cogumelo tem `spread` de chance de pôr uma cópia numa célula vizinha (±1 em cada eixo),
 * se houver menos de `cap` do mesmo tipo na caixa de 9 × 9 × 3 em volta dele. O alvo precisa de ar, apoio firme (`mushroomSoil`) e **luz ≤ `lightMax`** (luz do céu e de bloco; sem podzol nem micélio, que a Wiki isenta, o Orvalis não os tem).
 * Sem estado novo: as plantas são as do `modelCells` (as geradas e as postas); a cópia é uma edição comum. Só o servidor ou o jogo solo chamam (a sala espelha pelo `onSet`).
 */
export const MUSHROOM = { spread: 0.04, cap: 5, lightMax: 12, rx: 4, ry: 1 } as const;
const KINDS = ['cogumeloVermelho', 'cogumeloAzul'] as const;

/** A luz da célula (a maior entre a do céu e a de bloco) deixa o cogumelo nascer ali? */
export const mushroomLightOk = (s: TitanSession, x: number, y: number, z: number): boolean => Math.max(s.volume.skyLight(x, y, z), s.volume.light(x, y, z)) <= MUSHROOM.lightMax;

/** Quantos cogumelos do mesmo `id` há na caixa de 9 × 9 × 3 centrada em (x, y, z). */
export function mushroomsAround(s: TitanSession, x: number, y: number, z: number, id: number): number {
  let n = 0;
  for (let dy = -MUSHROOM.ry; dy <= MUSHROOM.ry; dy++) for (let dz = -MUSHROOM.rx; dz <= MUSHROOM.rx; dz++) for (let dx = -MUSHROOM.rx; dx <= MUSHROOM.rx; dx++) if (s.volume.get(x + dx, y + dy, z + dz) === id) n++;
  return n;
}

/** Random ticks dos cogumelos: passa `dt` s de jogo ativo; cada um a até `CROP_SIM_RADIUS` m do viajante sorteia em média a cada `CROP_TICK_MEAN_S` s. Devolve se algum se espalhou. */
export function tickMushrooms(s: TitanSession, dt: number, rng: () => number, near: { x: number; z: number }): boolean {
  const v = s.volume, pTick = 1 - Math.exp(-dt / CROP_TICK_MEAN_S);
  let changed = false;
  for (const kind of KINDS) {
    for (const [x, y, z] of v.modelCells(kind)) {
      if (Math.hypot(x + 0.5 - near.x, z + 0.5 - near.z) > CROP_SIM_RADIUS || rng() >= pTick || rng() >= MUSHROOM.spread) continue;
      const id = v.get(x, y, z);
      if (!isMushroom(id) || mushroomsAround(s, x, y, z, id) >= MUSHROOM.cap) continue;
      const tx = x + Math.floor(rng() * 3) - 1, ty = y + Math.floor(rng() * 3) - 1, tz = z + Math.floor(rng() * 3) - 1;
      if (v.get(tx, ty, tz) !== T.AIR || !mushroomSoil(v.get(tx, ty - 1, tz)) || !mushroomLightOk(s, tx, ty, tz) || s.items.at(tx, ty, tz) || !v.editable(tx, ty, tz)) continue;
      if (v.set(tx, ty, tz, id)) changed = true;
    }
  }
  return changed;
}
