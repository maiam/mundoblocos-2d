/**
 * Efeitos do fogo da Fogueira e das Tochas do Orvalis (ADR 0199). Puro: sem THREE, sem DOM, sem `Math.random()` (o `rng` é injetado).
 * A Wiki dá a Fogueira com fagulhas, brasas e fumaça (a fumaça sobe ~10 blocos) e o som `block.campfire.crackle` sorteado enquanto acesa
 * (alcance 16); a tocha só tem fagulha e fumaça. Taxas, tamanhos, vidas e o volume por distância abaixo são adaptações do Orvalis (a Wiki não os dá).
 * Só execução: fora do save e da rede (cada aparelho gera os seus). Reaproveita o `Particle` de `particles.ts` (recorte de um tile do terreno com `tint`).
 */
import { SPARK_TINT, type Particle, type Lit } from './particles';

export type FireKind = 'campfire' | 'torch';

export interface FireSpec {
  /** Fagulhas e fumaça por segundo (esperança; o sorteio é por quadro). */
  sparkRate: number; smokeRate: number;
  /** Altura (m, dentro da célula) em que nascem e espalhamento horizontal. */
  sparkY: number; smokeY: number; spread: number;
  smokeLife: [number, number]; smokeSize: number;
}

export const FIRE_FX: Readonly<Record<FireKind, FireSpec>> = {
  campfire: { sparkRate: 7, smokeRate: 2.4, sparkY: 0.5, smokeY: 0.95, spread: 0.22, smokeLife: [2.4, 3.6], smokeSize: 1.5 },
  torch: { sparkRate: 1.4, smokeRate: 0.9, sparkY: 0.85, smokeY: 1.0, spread: 0.05, smokeLife: [1.2, 1.9], smokeSize: 0.9 },
};

/** Só emite perto da câmera (m) e só enquanto há espaço no teto de partículas (a quebra de bloco tem prioridade). */
export const FIRE_FX_RANGE = 22, FIRE_FX_MAX_LIVE = 300;
export const SMOKE_TINT: readonly [number, number, number] = [0.45, 0.45, 0.48];
const SPARK_LIFE: [number, number] = [0.5, 1.0];

/** Quantas nascem em `dt`: a parte inteira de `rate × dt` mais 1 com a probabilidade da fração (a média fica certa em qualquer taxa de quadros). */
export const spawnCount = (rate: number, dt: number, rng: () => number): number => { const e = rate * dt; return Math.floor(e) + (rng() < e - Math.floor(e) ? 1 : 0); };

/** Partículas do quadro de uma fonte de fogo na célula `cell`; `tile` = tile do terreno que dá a cor-base (pedra: cinza que o `tint` escurece ou esquenta). */
export function fireParticles(rng: () => number, kind: FireKind, cell: { x: number; y: number; z: number }, dt: number, tile: number, lit: Lit): Particle[] {
  const f = FIRE_FX[kind], out: Particle[] = [];
  const at = (y: number): [number, number, number] => [cell.x + 0.5 + (rng() - 0.5) * 2 * f.spread, cell.y + y, cell.z + 0.5 + (rng() - 0.5) * 2 * f.spread];
  for (let i = spawnCount(f.sparkRate, dt, rng); i > 0; i--) {
    const [x, y, z] = at(f.sparkY + rng() * 0.25);
    out.push({
      x, y, z, vx: (rng() - 0.5) * 0.5, vy: 0.9 + rng() * 0.9, vz: (rng() - 0.5) * 0.5,
      age: 0, life: SPARK_LIFE[0] + rng() * (SPARK_LIFE[1] - SPARK_LIFE[0]), tile, su: Math.floor(rng() * 4), sv: Math.floor(rng() * 4), sky: 1, glow: 15,
      size: 0.4, grav: -0.02, bounce: 0, tint: SPARK_TINT,
    });
  }
  for (let i = spawnCount(f.smokeRate, dt, rng); i > 0; i--) {
    const [x, y, z] = at(f.smokeY);
    out.push({
      x, y, z, vx: (rng() - 0.5) * 0.25, vy: 0.5 + rng() * 0.4, vz: (rng() - 0.5) * 0.25,
      age: 0, life: f.smokeLife[0] + rng() * (f.smokeLife[1] - f.smokeLife[0]), tile, su: Math.floor(rng() * 4), sv: Math.floor(rng() * 4), sky: lit.sky, glow: Math.min(lit.glow, 6),
      size: f.smokeSize, grav: -0.045, bounce: 0, tint: SMOKE_TINT,
    });
  }
  return out;
}

/** Crepitar (Wiki: sorteado enquanto a fogueira está acesa, alcance 16): tempo até o próximo estalo e o volume (0–1) pela distância à fogueira mais próxima. */
export const CRACKLE_RANGE = 16, CRACKLE_GAP: [number, number] = [0.5, 2.4];
export const crackleGap = (rng: () => number): number => CRACKLE_GAP[0] + rng() * (CRACKLE_GAP[1] - CRACKLE_GAP[0]);
export const crackleGain = (dist: number): number => (dist >= CRACKLE_RANGE ? 0 : Math.pow(1 - dist / CRACKLE_RANGE, 1.5));
