/**
 * Partículas de quebra de bloco (ADR 0177). Puro: sem THREE, sem DOM, sem `Math.random()` (o `rng` é injetado).
 * A Wiki só diz que a partícula `block` usa um pedaço aleatório da textura do bloco quebrado e colide com sólidos;
 * contagem, tamanho, vida e gravidade abaixo são adaptações do Orvalis (a confirmar no aparelho). Só execução: fora do save e da rede.
 */
import type { ParticleFlavor } from './toolFx';

export const BREAK_COUNT = 14; // pedaços na rajada final (64 na v0.271.0, 27 na primeira redução; o dono pediu metade da conclusão) por bloco quebrado
export const MINE_COUNT = 2; // pedaços por golpe enquanto se minera
export const PARTICLE_SIZE = 0.12; // lado do quadrado, em metros (a textura do bloco tem 1 m)
export const PARTICLE_LIFE_MIN = 0.5;
export const PARTICLE_LIFE_MAX = 1;
export const PARTICLE_GRAVITY = 20; // m/s², um pouco abaixo da queda do jogador (32)
export const PARTICLE_BOUNCE = 0.3; // fração da velocidade que sobra ao bater no chão
export const MAX_PARTICLES = 400;
/** Faísca (ADR 0196): menor e mais veloz que o pedaço, vive pouco, quase não cai e brilha laranja. */
export const SPARK_SIZE = 0.45, SPARK_LIFE_MIN = 0.2, SPARK_LIFE_MAX = 0.4, SPARK_GRAVITY = 0.3, SPARK_BOUNCE = 0.5;
export const SPARK_TINT: readonly [number, number, number] = [2.6, 1.5, 0.6];
/** O recorte da textura é uma de 4 × 4 partes do tile (`SUB` por lado). */
export const TEXTURE_SUB = 4;

export interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number;
  /** Tile do atlas de terreno e a parte (0 .. SUB − 1) sorteada em cada eixo. */
  tile: number; su: number; sv: number;
  /** Luz do céu (0–1) e nível de luz de bloco (0–15) da célula do bloco, fixados no nascimento. */
  sky: number; glow: number;
  /** Opcionais (ADR 0196; ausente = 1): tamanho, gravidade e quique relativos, e cor que multiplica a textura (faísca). */
  size?: number; grav?: number; bounce?: number; tint?: readonly [number, number, number];
}

type Rng = () => number;
type Cell = { x: number; y: number; z: number };
export interface Lit { sky: number; glow: number }

/** Sabor da ferramenta e se faísca (rocha/gelo) numa rajada; sem ele, tudo como antes (ADR 0177). */
export interface BurstFx { flavor: ParticleFlavor; sparks: boolean }

function applyFlavor(list: Particle[], f: ParticleFlavor): void {
  for (const p of list) {
    p.vx *= f.speed; p.vy *= f.speed; p.vz *= f.speed; p.life *= f.life;
    if (f.size !== 1) p.size = f.size;
    if (f.gravity !== 1) p.grav = f.gravity;
    if (f.bounce !== 1) p.bounce = f.bounce;
  }
}

/** Faíscas saindo da face `n` (na rajada final, de dentro do bloco para cima): rápidas, pequenas e brilhantes. */
function sparks(rng: Rng, cell: Cell, n: readonly [number, number, number], count: number, tile: number, inside: boolean): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const u = rng(), v = rng();
    const px = inside ? 0.2 + u * 0.6 : n[0] ? (n[0] > 0 ? 1.02 : -0.02) : u, py = inside ? 0.5 : n[1] ? (n[1] > 0 ? 1.02 : -0.02) : v, pz = inside ? 0.2 + v * 0.6 : n[2] ? (n[2] > 0 ? 1.02 : -0.02) : (n[0] ? v : u);
    out.push({
      x: cell.x + px, y: cell.y + py, z: cell.z + pz,
      vx: n[0] * 2.5 + (rng() - 0.5) * 4, vy: 1 + rng() * 2.5 + n[1] * 1.5, vz: n[2] * 2.5 + (rng() - 0.5) * 4,
      age: 0, life: SPARK_LIFE_MIN + rng() * (SPARK_LIFE_MAX - SPARK_LIFE_MIN),
      tile, su: Math.floor(rng() * TEXTURE_SUB), sv: Math.floor(rng() * TEXTURE_SUB), sky: 1, glow: 12,
      size: SPARK_SIZE, grav: SPARK_GRAVITY, bounce: SPARK_BOUNCE, tint: SPARK_TINT,
    });
  }
  return out;
}

/** Rajada final: `BREAK_COUNT` pedaços saindo de pontos sorteados dentro do bloco, para fora e um pouco para cima. */
export function burstBreak(rng: Rng, cell: Cell, tile: number, lit: Lit, fx?: BurstFx): Particle[] {
  const out: Particle[] = [];
  const n = Math.max(1, Math.round(BREAK_COUNT * (fx?.flavor.count ?? 1)));
  for (let i = 0; i < n; i++) {
    const lx = 0.1 + rng() * 0.8, ly = 0.1 + rng() * 0.8, lz = 0.1 + rng() * 0.8;
    out.push({
      x: cell.x + lx, y: cell.y + ly, z: cell.z + lz,
      vx: (lx - 0.5) * 4 + (rng() - 0.5) * 1.2, vy: (ly - 0.5) * 2 + 1 + rng() * 1.5, vz: (lz - 0.5) * 4 + (rng() - 0.5) * 1.2,
      age: 0, life: PARTICLE_LIFE_MIN + rng() * (PARTICLE_LIFE_MAX - PARTICLE_LIFE_MIN),
      tile, su: Math.floor(rng() * TEXTURE_SUB), sv: Math.floor(rng() * TEXTURE_SUB), sky: lit.sky, glow: lit.glow,
    });
  }
  if (fx) { applyFlavor(out, fx.flavor); if (fx.sparks) out.push(...sparks(rng, cell, [0, 1, 0], fx.flavor.sparksBreak, tile, true)); }
  return out;
}

/** Golpe enquanto se minera: poucos pedaços saindo da face apontada (`n` = normal da face). */
export function burstMine(rng: Rng, cell: Cell, n: readonly [number, number, number], tile: number, lit: Lit, fx?: BurstFx): Particle[] {
  const out: Particle[] = [];
  const count = Math.max(1, Math.round(MINE_COUNT * (fx?.flavor.count ?? 1)));
  for (let i = 0; i < count; i++) {
    const u = rng(), v = rng(); // posição sobre a face
    const px = n[0] ? (n[0] > 0 ? 1.02 : -0.02) : u, py = n[1] ? (n[1] > 0 ? 1.02 : -0.02) : (n[0] || n[2] ? v : u), pz = n[2] ? (n[2] > 0 ? 1.02 : -0.02) : v;
    out.push({
      x: cell.x + px, y: cell.y + py, z: cell.z + pz,
      vx: n[0] * 1.2 + (rng() - 0.5) * 1.2, vy: 0.6 + rng() * 1.2 + n[1] * 0.8, vz: n[2] * 1.2 + (rng() - 0.5) * 1.2,
      age: 0, life: PARTICLE_LIFE_MIN + rng() * (PARTICLE_LIFE_MAX - PARTICLE_LIFE_MIN),
      tile, su: Math.floor(rng() * TEXTURE_SUB), sv: Math.floor(rng() * TEXTURE_SUB), sky: lit.sky, glow: lit.glow,
    });
  }
  if (fx) { applyFlavor(out, fx.flavor); if (fx.sparks) out.push(...sparks(rng, cell, n, fx.flavor.sparksMine, tile, false)); }
  return out;
}

/** Avança `dt` s: gravidade, deslocamento com colisão por eixo contra `solid(x, y, z)` (células inteiras) e remoção dos vencidos. Devolve a lista nova, no máximo `MAX_PARTICLES` (os mais velhos saem primeiro). */
export function stepParticles(list: Particle[], dt: number, solid: (x: number, y: number, z: number) => boolean): Particle[] {
  const out: Particle[] = [];
  for (const p of list) {
    p.age += dt;
    if (p.age >= p.life) continue;
    p.vy -= PARTICLE_GRAVITY * (p.grav ?? 1) * dt;
    const bounce = PARTICLE_BOUNCE * (p.bounce ?? 1);
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    if (!solid(Math.floor(nx), Math.floor(p.y), Math.floor(p.z))) p.x = nx; else p.vx = -p.vx * bounce;
    if (!solid(Math.floor(p.x), Math.floor(ny), Math.floor(p.z))) p.y = ny; else { p.vy = -p.vy * bounce; p.vx *= 0.7; p.vz *= 0.7; }
    if (!solid(Math.floor(p.x), Math.floor(p.y), Math.floor(nz))) p.z = nz; else p.vz = -p.vz * bounce;
    out.push(p);
  }
  return out.length > MAX_PARTICLES ? out.slice(out.length - MAX_PARTICLES) : out;
}

/** Tamanho no fim da vida: encolhe nos últimos 30 % para sumir sem estalo. */
export const particleScale = (p: Particle): number => Math.min(1, (1 - p.age / p.life) / 0.3);
