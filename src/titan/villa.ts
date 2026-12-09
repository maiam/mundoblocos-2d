import { blockToolOf } from './breaking';
import type { Inventory } from './inventory';
import { isTool, toolOf } from './items';
import { craft, RECIPES } from './recipes';
import { isCampfire, isCraftingTable, isOpenable, isTorch, isWallTorch, T } from './voxel';
import type { TitanVolume } from './volume';

/**
 * A vila e os moradores (ADR 0210, puro, sem DOM): construir **dentro do muro** desagrada os NPCs — o mais perto corre até quem construiu e avisa; o Tomé desfaz o que um jogador pôs ali.
 * A vila é a caixa do muro (`TerrainGen.village`, só a Aldeia da Costa). Nenhum NPC sai dela. Todo número aqui (`VILLA`); nunca valor solto no jogo ou na sala.
 */
export interface Village { x0: number; z0: number; x1: number; z1: number }
export const VILLA = {
  /** Segundos entre dois avisos ao mesmo jogador. */ warnCooldownS: 20,
  /** Quanto o NPC corre mais que anda. */ runMul: 2.6,
  /** Distância (m) a que o NPC para de quem avisa. */ warnReachM: 1.6,
  /** Desiste de chegar (e avisa de longe) depois destes segundos. */ giveUpS: 20,
  /** Tomé: segundos entre duas quebras, alcance (m) e tempo máximo tentando um bloco. */ breakEveryS: 2, breakReachM: 2.2, breakGiveUpS: 15,
  /** Folga (m) para dentro do muro nos alvos. */ margin: 1.5,
  /** A partir de quantos avisos ao mesmo jogador a fala é a firme (ADR 0213). */ firmFromWarning: 3,
  /** Alcance (m) da bancada para fabricar. */ stationReachM: 3,
} as const;

/** A posição (em m) está no interior da vila (as células do muro ficam em `x0`/`x1`/`z0`/`z1`)? */
export const inVillage = (v: Village, x: number, z: number): boolean => x >= v.x0 + 1 && x < v.x1 && z >= v.z0 + 1 && z < v.z1;
/** Leva o ponto para dentro da vila (com folga): o alvo de um NPC nunca fica fora. */
export const clampToVillage = (v: Village, x: number, z: number): { x: number; z: number } => ({
  x: Math.min(v.x1 - VILLA.margin, Math.max(v.x0 + 1 + VILLA.margin, x)),
  z: Math.min(v.z1 - VILLA.margin, Math.max(v.z0 + 1 + VILLA.margin, z)),
});
/** Tocha, tocha de parede e fogueira são bem-vindas (iluminam a vila); o resto é construção. */
export const isBuildingBlock = (id: number): boolean => id !== T.AIR && !isTorch(id) && !isWallTorch(id) && !isCampfire(id);

/** Falas de aviso por NPC (do dono: "não querem ele construindo dentro da vila"). */
export const WARN_LINES: Readonly<Record<string, readonly string[]>> = {
  bento: ['Ei! Aqui dentro da vila não se constrói, forasteiro!', 'Pare com isso! Não queremos construção nenhuma dentro do muro.'],
  amelia: ['Ei, você! Não queremos obras dentro da vila!', 'Por favor, construa lá fora. Aqui dentro a gente não quer.'],
  tome: ['Ei! Nada de construir na vila! Eu mesmo desfaço isso!', 'Isso não fica aqui! A vila não quer construção sua.'],
  gaspar: ['Alto lá. Construir dentro da vila não é permitido.', 'Recolha isso. A vila não aceita obra de fora.'],
};
/** O 3º aviso em diante, ao mesmo jogador (ADR 0213): mais firme. */
export const FIRM_WARN_LINES: Readonly<Record<string, readonly string[]>> = {
  bento: ['Basta! A coroa não admite mais obra nenhuma aqui dentro.'],
  amelia: ['É a última vez. Depois disso, o Tomé desfaz tudo.'],
  tome: ['Eu avisei! Já estou indo desfazer.'],
  gaspar: ['Última vez. Depois disso, o Tomé desfaz tudo.'],
};
export const warnLine = (npcId: string, seed: number, firm = false): string => { const l = (firm ? FIRM_WARN_LINES[npcId] : undefined) ?? WARN_LINES[npcId] ?? WARN_LINES.gaspar; return l[Math.abs(seed) % l.length]; };
/** Falas do que o morador faz (ADR 0213), por `kind`; escolhidas pela semente. */
export const DEED_LINES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  tome: {
    undo: ['Isso não ficava aqui. Desculpe, é a regra da vila.', 'Desfeito! O material volta para o chão, pode pegar.'],
    craft: ['Peguei emprestado o seu método: tábua mais haste e pronto.', 'Essa ferramenta ainda está quentinha de carpintaria.'],
  },
  gaspar: {
    craft: ['A espada gastou. Hora da bancada, que ninguém faz ronda sem ela.', 'Pedra e haste: o resto é paciência.'],
    night: ['Noite fechada. Quem ficar fora do muro, fica por conta própria.', 'Os grunhos já acordaram. Eu também.'],
  },
};
export const deedLine = (npcId: string, kind: string, seed: number): string | null => { const l = DEED_LINES[npcId]?.[kind]; return l ? l[Math.abs(seed) % l.length] : null; };

/** Os blocos postos por jogadores dentro da vila (o que o Tomé desfaz) e o relógio dos avisos. Vai ao arquivo da sala (`toData`), fora do protocolo. */
export class VillageWatch {
  readonly placed = new Map<string, { x: number; y: number; z: number }>();
  private readonly warned = new Map<number, number>();
  /** Quantos avisos cada jogador já levou (ADR 0213: do 3º em diante a fala é a firme). */
  private readonly strikes = new Map<number, number>();
  constructor(readonly box: Village) {}
  private key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  /** Registra um bloco posto por um jogador; só vale dentro da vila e se for construção. */
  note(x: number, y: number, z: number, id: number): boolean {
    if (!inVillage(this.box, x + 0.5, z + 0.5) || !isBuildingBlock(id)) return false;
    this.placed.set(this.key(x, y, z), { x, y, z });
    return true;
  }
  /** Adota obras já feitas (arquivo antigo): só construção, dentro da vila, que não seja porta, portão ou alçapão (o NPC as abre e fecha). */
  adopt(cells: ReadonlyArray<readonly [number, number, number, number]>): void { for (const [x, y, z, id] of cells) if (!isOpenable(id)) this.note(x, y, z, id); }
  clear(x: number, y: number, z: number): void { this.placed.delete(this.key(x, y, z)); }
  /** Pode avisar este jogador agora (e marca)? No máximo um aviso a cada `warnCooldownS`. */
  canWarn(playerId: number, clock: number): boolean {
    const last = this.warned.get(playerId);
    if (last !== undefined && clock - last < VILLA.warnCooldownS) return false;
    this.warned.set(playerId, clock); this.strikes.set(playerId, (this.strikes.get(playerId) ?? 0) + 1);
    return true;
  }
  /** O aviso que acabou de ser marcado para este jogador é o firme (3º ou mais)? */
  firm(playerId: number): boolean {
    return (this.strikes.get(playerId) ?? 0) >= VILLA.firmFromWarning;
  }
  nearest(x: number, z: number): { x: number; y: number; z: number } | null {
    let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
    for (const c of this.placed.values()) { const d = Math.hypot(c.x + 0.5 - x, c.z + 0.5 - z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  toData(): Array<[number, number, number]> { return [...this.placed.values()].map((c) => [c.x, c.y, c.z]); }
  fromData(d: unknown): void {
    this.placed.clear();
    if (!Array.isArray(d)) return;
    for (const c of d.slice(0, 4096)) if (Array.isArray(c) && c.length === 3 && c.every((n) => Number.isInteger(n))) this.placed.set(this.key(c[0], c[1], c[2]), { x: c[0], y: c[1], z: c[2] });
  }
}

const TIER_RANK: Record<string, number> = { wood: 1, rock: 2, copper: 3 };
/** O espaço da bolsa com a melhor ferramenta **certa** para o bloco (a mesma regra do jogador: `blockToolOf`), ou `null`. */
export function bestToolSlot(bag: Inventory, block: number): number | null {
  const need = blockToolOf(block);
  if (!need) return null;
  let best: number | null = null, rank = 0;
  for (let i = 0; i < 36; i++) { const s = bag.get(i), t = s ? toolOf(s.item) : null; if (t && t.kind === need && (TIER_RANK[t.tier] ?? 0) > rank) { rank = TIER_RANK[t.tier] ?? 0; best = i; } }
  return best;
}
/** Há uma bancada de carpintaria a `stationReachM` m dos pés? Devolve a célula mais perto. */
export function tableNear(vol: TitanVolume, x: number, y: number, z: number, reach: number = VILLA.stationReachM): { x: number; y: number; z: number } | null {
  let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
  const r = Math.ceil(reach);
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let dy = -1; dy <= 2; dy++) {
    const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy, cz = Math.floor(z) + dz;
    if (!isCraftingTable(vol.get(cx, cy, cz))) continue;
    const d = Math.hypot(cx + 0.5 - x, cz + 0.5 - z); if (d <= reach && d < bd) { bd = d; best = { x: cx, y: cy, z: cz }; }
  }
  return best;
}
/**
 * Fabrica, pelas mesmas receitas e pela mesma `Inventory.tryCraft` do jogador, uma ferramenta do tipo certo para o bloco (a de nível maior que a bolsa permitir). Só com a bancada ao alcance
 * (`atTable`): sem ela, as receitas de ferramenta recusam como recusariam ao jogador. Devolve o item fabricado ou `null`.
 */
export function craftToolFor(bag: Inventory, block: number, atTable: boolean): number | null {
  const need = blockToolOf(block);
  if (!need) return null;
  const options = RECIPES.filter((r) => r.world === 'orvalis' && isTool(r.result.item) && toolOf(r.result.item)?.kind === need).sort((a, b) => (TIER_RANK[toolOf(b.result.item)!.tier] ?? 0) - (TIER_RANK[toolOf(a.result.item)!.tier] ?? 0));
  for (const r of options) if (craft(bag, r, atTable ? 'workbench' : null).ok) return r.result.item;
  return null;
}
/** Fabrica o item pedido (por receita) se a bolsa permitir e ainda não o tem; usado para o Gaspar repor a espada. */
export function craftItem(bag: Inventory, item: number, atTable: boolean): boolean {
  for (let i = 0; i < 36; i++) if (bag.get(i)?.item === item) return false;
  const r = RECIPES.find((q) => q.world === 'orvalis' && q.result.item === item);
  return !!r && craft(bag, r, atTable ? 'workbench' : null).ok;
}
