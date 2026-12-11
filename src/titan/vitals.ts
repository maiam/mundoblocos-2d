/**
 * Vida, fome e ar do jogador (ADR 0059), no modelo do Minecraft: três contadores ligados. Sem DOM, sem aleatoriedade, testável em Node; `dt` em segundos.
 * Vida 0–20 (10 corações de 2 pontos; meio coração = 1); fome 0–20 + saturação 0–20 (nunca acima da fome) + exaustão 0–4; ar 0–15 s (10 bolhas de 1,5 s).
 *
 * **Fome ligada** (ADR 0060, `HUNGER_ENABLED = true`) desde que o Titã tem comida (Noz de Duna): vale a regra do Minecraft (regeneração por fome ≥ 18, exaustão → saturação → fome, inanição).
 * A inanição **não mata** (para em `STARVATION_FLOOR` pontos, como na dificuldade normal): decisão provisória. Desligada (testes, `hungerEnabled = false`), fome e saturação ficam fixas em 20 e 5,
 * a exaustão não corre e a vida regenera a 1 ponto por `REGEN_NO_FOOD_S`.
 */
export const HUNGER_ENABLED = true;
/** Inanição (fome 0) tira vida só até este mínimo: passar fome nunca derruba o jogador. */
export const STARVATION_FLOOR = 1;
/**
 * Exaustão (4 = 1 ponto de saturação, depois de fome) por atividade, os valores da Minecraft Wiki (ADR 0130): andar não custa; correr 0,1 por metro; pular 0,05 (correndo, 0,2); quebrar bloco 0,005; atacar 0,1; levar dano 0,1.
 * Regenerar custa 6 por ponto (mais abaixo). Valem nos dois mundos (o motor é o mesmo).
 */
export const EXHAUSTION = { walkPerBlock: 0, sprintPerBlock: 0.1, jump: 0.05, sprintJump: 0.2, breakBlock: 0.005, attack: 0.1, damageTaken: 0.1 } as const;
/** Corrida só com fome acima disto (Wiki: acaba se a fome cai a 6 ou menos). */
export const SPRINT_MIN_HUNGER = 6;
export const MAX_HEALTH = 20, MAX_HUNGER = 20, MAX_AIR = 15;
/** Teto da vida máxima com o Vigor (ADR 0240: 20 + 10 pontos); o arquivo e a rede nunca passam disso. */
export const MAX_HEALTH_CAP = 30;
/** Sem comida no jogo: 1 ponto de vida a cada tanto (segundos). */
export const REGEN_NO_FOOD_S = 1.5;
/** Recuperação do ar: 15 s em 2 s fora d'água. */
export const AIR_RECOVERY_PER_S = MAX_AIR / 2;
/** Queda: dano = ⌈altura − 3⌉ pontos (quedas de até 3 blocos não machucam). */
export const SAFE_FALL = 3;
/** Escudo regenerável (ADR 0191, adaptação do Orvalis; a Wiki não tem): absorve o dano antes da vida, volta `SHIELD_REGEN_PER_S` por segundo depois de `SHIELD_DELAY_S` sem dano. */
export const SHIELD_MAX = 10, SHIELD_DELAY_S = 5, SHIELD_REGEN_PER_S = 2;

/** Veneno (ADR 0254; Wiki: Veneno I = 1 ponto a cada 1,25 s, 5 s do Olho de Aranha = 4 pontos; nunca mata: para em `STARVATION_FLOOR`; ignora o escudo). */
export const POISON = { intervalS: 1.25, damage: 1 } as const;

export interface PlayerVitals {
  health: number; maxHealth: number;
  hunger: number; maxHunger: number; saturation: number; exhaustion: number;
  air: number; maxAir: number;
  regenTimer: number; starveTimer: number; drownTimer: number;
  /** Escudo (só de execução, fora do save e da rede) e segundos desde o último dano levado. */
  shield: number; shieldTimer: number;
  /** Segundos de veneno que faltam (só de execução, fora do save) e o relógio do próximo ponto. */
  poison: number; poisonTimer: number;
}

export const newVitals = (): PlayerVitals => ({ health: MAX_HEALTH, maxHealth: MAX_HEALTH, hunger: MAX_HUNGER, maxHunger: MAX_HUNGER, saturation: 5, exhaustion: 0, air: MAX_AIR, maxAir: MAX_AIR, regenTimer: 0, starveTimer: 0, drownTimer: 0, shield: SHIELD_MAX, shieldTimer: 0, poison: 0, poisonTimer: 0 });

export const isDead = (v: PlayerVitals): boolean => v.health <= 0;
/** Dano em pontos de vida (nunca abaixo de 0). */
export function damage(v: PlayerVitals, points: number): void { if (points > 0) v.health = Math.max(0, v.health - points); }
/** Pode correr? Com a fome ligada, só com mais de `SPRINT_MIN_HUNGER` de fome (ADR 0130). */
export const canSprint = (v: PlayerVitals, hungerEnabled: boolean = HUNGER_ENABLED): boolean => !hungerEnabled || v.hunger > SPRINT_MIN_HUNGER;
/** Dano levado de um golpe ou de uma queda: tira vida e soma a exaustão de levar dano (a inanição e o afogamento usam `damage`, sem ela). */
export function hurt(v: PlayerVitals, points: number, hungerEnabled: boolean = HUNGER_ENABLED): number {
  if (!(points > 0)) return 0;
  const absorbed = Math.min(v.shield, points);
  v.shield -= absorbed; v.shieldTimer = 0; // levar dano, mesmo todo absorvido, adia a regeneração do escudo
  damage(v, points - absorbed); addExhaustion(v, EXHAUSTION.damageTaken, hungerEnabled);
  return absorbed;
}
/** Dano de uma queda de `height` blocos: ⌈altura − 3⌉ (0 se ≤ 3). */
export const fallDamage = (height: number): number => (height > SAFE_FALL ? Math.ceil(height - SAFE_FALL - 1e-9) : 0);
/** Cansaço da ação: soma exaustão (só com a fome ligada). */
export function addExhaustion(v: PlayerVitals, amount: number, hungerEnabled: boolean = HUNGER_ENABLED): void { if (hungerEnabled && amount > 0) v.exhaustion += amount; }
/** Comer: soma fome (até o máximo) e saturação (nunca acima da fome). Devolve se algo mudou; fome cheia não come. */
export function eat(v: PlayerVitals, food: { hunger: number; saturation: number }): boolean {
  if (v.hunger >= v.maxHunger) return false;
  v.hunger = Math.min(v.maxHunger, v.hunger + food.hunger);
  v.saturation = Math.min(v.hunger, v.saturation + food.saturation);
  return true;
}
/** Envenena por `seconds` (soma à duração restante; nunca encurta). */
export function applyPoison(v: PlayerVitals, seconds: number): void { if (seconds > 0) { if (v.poison <= 0) v.poisonTimer = 0; v.poison = Math.max(v.poison, seconds); } }
/** Renasce: vida, fome e ar cheios, contadores zerados. */
export function revive(v: PlayerVitals): void { Object.assign(v, newVitals()); }

/** Um passo da simulação. `isHeadUnderwater` = olhos dentro do líquido. */
export function updatePlayerVitals(v: PlayerVitals, dt: number, isHeadUnderwater: boolean, hungerEnabled: boolean = HUNGER_ENABLED): void {
  if (dt <= 0) return;
  v.shieldTimer += dt; // escudo (ADR 0191): depois de `SHIELD_DELAY_S` sem dano, volta aos poucos
  if (v.shieldTimer >= SHIELD_DELAY_S && v.shield < SHIELD_MAX) v.shield = Math.min(SHIELD_MAX, v.shield + SHIELD_REGEN_PER_S * dt);
  if (v.poison > 0) { // veneno (ADR 0254): 1 ponto a cada `POISON.intervalS`, nunca abaixo de `STARVATION_FLOOR`
    const t = Math.min(dt, v.poison); v.poison -= t; v.poisonTimer += t;
    while (v.poisonTimer >= POISON.intervalS) { v.poisonTimer -= POISON.intervalS; if (v.health > STARVATION_FLOOR) damage(v, Math.min(POISON.damage, v.health - STARVATION_FLOOR)); }
    if (v.poison <= 0) { v.poison = 0; v.poisonTimer = 0; }
  }
  // 1. ar: 15 s de fôlego; sem ar, 2 pontos (1 coração) por segundo; fora d'água enche em 2 s
  if (isHeadUnderwater) {
    v.air = Math.max(0, v.air - dt);
    if (v.air === 0) {
      v.drownTimer += dt;
      while (v.drownTimer >= 1) { v.drownTimer -= 1; damage(v, 2); }
    }
  } else {
    v.drownTimer = 0;
    v.air = Math.min(v.maxAir, v.air + dt * AIR_RECOVERY_PER_S);
  }
  // 2. exaustão → saturação → fome (só com comida no jogo)
  if (hungerEnabled) {
    while (v.exhaustion >= 4) {
      v.exhaustion -= 4;
      if (v.saturation > 0) v.saturation = Math.max(0, v.saturation - 1);
      else if (v.hunger > 0) v.hunger = Math.max(0, v.hunger - 1);
    }
    v.saturation = Math.min(v.saturation, v.hunger);
  } else { v.hunger = v.maxHunger; v.saturation = 5; v.exhaustion = 0; }
  // 3. regeneração: fome ≥ 18 (regenerar custa exaustão); sem comida no jogo, ritmo fixo e grátis
  if (v.health > 0 && v.health < v.maxHealth && v.hunger >= 18) {
    const interval = !hungerEnabled ? REGEN_NO_FOOD_S : v.hunger === v.maxHunger && v.saturation > 0 ? 0.5 : 4;
    v.regenTimer += dt;
    while (v.regenTimer >= interval && v.health < v.maxHealth) {
      v.regenTimer -= interval;
      v.health = Math.min(v.maxHealth, v.health + 1);
      if (hungerEnabled) v.exhaustion += 6;
    }
  } else v.regenTimer = 0;
  // 4. inanição: fome 0 → 1 ponto a cada 4 s
  if (hungerEnabled && v.hunger === 0 && v.health > 0) {
    v.starveTimer += dt;
    while (v.starveTimer >= 4) { v.starveTimer -= 4; if (v.health > STARVATION_FLOOR) damage(v, Math.min(1, v.health - STARVATION_FLOOR)); }
  } else v.starveTimer = 0;
}

/** Estado gravado no save (só o que precisa sobreviver à reabertura). */
export interface VitalsData { health: number; hunger: number; saturation: number; air: number }
export const vitalsToData = (v: PlayerVitals): VitalsData => ({ health: v.health, hunger: v.hunger, saturation: v.saturation, air: v.air });
/** Lê o gravado com limites; ausente ou estragado = tudo cheio. Vida 0 gravada (morreu e fechou) volta com 1 ponto: o jogo nunca abre morto. */
export function vitalsFromData(d: unknown): PlayerVitals {
  const v = newVitals();
  if (!d || typeof d !== 'object') return v;
  const o = d as Partial<VitalsData>;
  const num = (x: unknown, max: number, min = 0): number | null => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : null);
  v.health = num(o.health, MAX_HEALTH_CAP, 1) ?? v.health; // `applyHeroBonuses` reduz ao máximo real depois
  v.hunger = num(o.hunger, MAX_HUNGER) ?? v.hunger;
  v.saturation = Math.min(v.hunger, num(o.saturation, MAX_HUNGER) ?? v.saturation);
  v.air = num(o.air, MAX_AIR) ?? v.air;
  return v;
}
