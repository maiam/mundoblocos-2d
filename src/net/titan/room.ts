import { stepWater, dropLeafLoot, dismountBoat, mountBoat, breakOrCollect, chestAt, chestMoveIn, chestTakeOut, collectNearby, dieAndRespawn, eatFromSlot, shootBow, furnaceMoveIn, furnaceTakeOut, placeFromSlot, useBed, useDoor, type ActionResult } from '../../titan/actions';
import { tickArrows } from '../../titan/combat';
import { applyArmor } from '../../titan/armor';
const NO_ARMOR = { get: () => null, damage: () => null }; // alvo sem inventário (saiu da sala): dano sem armadura
import { ATTACK_REACH, attackCooldownOf, attackProgress, comboStep, MIN_STRIKE_GAP_S, attackCreature, attackFauna, attackGrunho, tickRespawn } from '../../titan/combat';
import { isBreedFood, biteOf, type Fauna, isAmbient, newFauna, revides, stepFauna, tickBreeding } from '../../titan/fauna';
import { grunhoAlive, grunhoNearBed, stepGrunho, type Grunho } from '../../titan/grunho';
import { feedHeld, stepFeed } from '../../titan/goapFeed';
import { farmHeld, stepFarm } from '../../titan/goapFarm';
import { endErrand, npcBagsFromData, npcBagsToData, npcInside, stepNpc, type Npc } from '../../titan/npc';
import { bestToolSlot, clampToVillage, craftItem, craftToolFor, tableNear, deedLine, VILLA, VillageWatch, warnLine } from '../../titan/villa';
import { breakTotalMs, blockToolOf, toolAdvantage } from '../../titan/breaking';

import { isBrazier, isCraftingTable, isFurnace, isDoor, isDoorOpen } from '../../titan/voxel';
import { feedFaunaFromSlot, milkFaunaFromSlot, petCat } from '../../titan/faunaFeed';
import { canPet } from '../../titan/critters';
import { Item } from '../../titan/items';
import { chestToData } from '../../titan/chest';
import { stepFarejador, type Farejador } from '../../titan/creature';
import { furnaceToData } from '../../titan/furnace';
import { stepDrops } from '../../titan/drops';
import { TitanGenerator } from '../../titan/generator';
import { BOAT_MAX_SPEED, boatFits, boatSeat } from '../../titan/boat';
import { stepFishing } from '../../titan/fishing';
import { CostaGenerator, COSTA_GENERATOR_VERSION, isCostaVersion, OrvalisGenerator, orvalisGeneratorFor } from '../../titan/orvalis/generator';
import { stepCoral } from '../../titan/coral';
import type { VoxelWorld } from '../../titan/terrain';
import { newLightning, stepLightning, type LightningState } from '../../titan/lightning';
import { craftFor, takeBenchFor, CRAFT_MESSAGES, recipeById, type Station } from '../../titan/recipes';
import { Inventory, type InventoryData } from '../../titan/inventory';
import { EYE_HEIGHT, newBody, type Hit } from '../../titan/physics';
import type { ChunkRecord, TitanHeader } from '../../titan/save';
import { tickLeaves } from '../../titan/leaves';
import { tickSaplings } from '../../titan/saplings';
import { tickMushrooms } from '../../titan/mushrooms';
import { cropsToData, fresh, generatorFor, headerOf, columnTop, isRaining, isStorming, resume, tickCrops, tickFurnaces, tickRegrow, tickWeather, type TitanSession } from '../../titan/session';
import { advanceDay, canSleep, isNightTime } from '../../titan/sky';
import { catGifts } from '../../titan/actions';
import { tickAmbient } from '../../titan/ambient';
import { applyHeroBonuses, type HeroData, heroFromData, heroSignature, heroToData, newHero, spendPoint } from '../../titan/progress';
import { isDead, newVitals, vitalsFromData, vitalsToData, type PlayerVitals, type VitalsData } from '../../titan/vitals';
import { isBed, isOpenable } from '../../titan/voxel';
import { sanitizeTitanName, TITAN_MAX_PLAYERS, TITAN_PROTOCOL_VERSION, type Edit, type TitanClientMessage, type TitanPlayerInfo, type TitanServerMessage, type WireBoat, type WireCreature, type WireFauna, type WireGrunho, type WireNpc } from './protocol';

/**
 * Sala do Titã (ADR 0104): mundo cooperativo de sobrevivência, **autoritativo**. Pura (sem DOM): roda o mesmo `TitanVolume` e as mesmas regras de `titan/actions.ts` que o jogo solo.
 * Cada jogador ganha uma **visão** da sessão (`playerView`): o mundo (volume, baús, braseiros, plantas, itens soltos, relógio) é compartilhado; corpo, bolsa, vida e ponto de retorno são dele.
 * Mesma forma de uso da `Room` do mundo principal: `join/leave/handle/tick/snapshot/restore`, devolvendo mensagens com destinatário.
 */
export type TitanOutgoing = { to: number | 'all' | { except: number }; msg: TitanServerMessage };
/** Alcance de uma ação de mundo, do olho do jogador ao centro da célula (m); mais folgado que o do jogo para absorver o atraso de rede. */
export const TITAN_ROOM_REACH = 8;
/** Intervalo da posição dos jogadores (s) e da hora (s). */
export const TITAN_PLAYERS_EVERY = 0.1, TITAN_TIME_EVERY = 30;
export const TITAN_SNAPSHOT_VERSION = 1;
/** Farejadores (ADR 0074): só os a até `SIM_RADIUS` m de algum jogador (ou em ação) são simulados; os a até `SHOW_RADIUS` vão aos aparelhos (10×/s). */
export const TITAN_SIM_RADIUS = 56, TITAN_SHOW_RADIUS = 64, TITAN_CREATURES_EVERY = 0.1, TITAN_FURNACES_EVERY = 1, TITAN_CROPS_EVERY = 0.5, TITAN_FLOW_EVERY = 0.5;
/** Fauna de fazenda do Orvalis (ADR 0138): simula a até 48 m de algum jogador (a mesma distância do aparelho), manda a cada jogador os 40 mais próximos a até 64 m, a cada 0,2 s; a posição vai ao disco a cada minuto. */
/** Grunhos (ADR 0147): simulam a até 48 m de algum jogador (ou em perseguição), vão a quem está a até 64 m (os 40 mais próximos), a cada 0,15 s. */
/** NPCs (ADR 0152): simulam a até 48 m de algum jogador e vão a quem está a até 64 m, a cada 0,15 s. */
export const TITAN_NPC_SIM_RADIUS = 48, TITAN_NPC_SHOW_RADIUS = 64, TITAN_NPC_EVERY = 0.15;
export const TITAN_GRUNHO_SIM_RADIUS = 48, TITAN_GRUNHO_SHOW_RADIUS = 64, TITAN_GRUNHO_SHOW_MAX = 40, TITAN_GRUNHO_EVERY = 0.15;
export const TITAN_FAUNA_SIM_RADIUS = 48, TITAN_FAUNA_SHOW_RADIUS = 64, TITAN_FAUNA_SHOW_MAX = 40, TITAN_FAUNA_EVERY = 0.2, TITAN_FAUNA_SAVE_EVERY = 60;
/** Distância máxima do olho ao centro do animal para um golpe valer (alcance do jogo + folga de rede). */
export const TITAN_STRIKE_REACH = ATTACK_REACH + 2;

interface Player { id: number; name: string; /** Skin escolhida (ADR 0244). */ skin?: number; view: TitanSession; /** Última assinatura do personagem mandada ao jogador (ADR 0241). */ heroSig: string; moved: boolean; /** Última vez (relógio da sala) que golpeou um animal. */ struckAt: number; /** Último disparo do arco (relógio da sala, ADR 0190). */ shotAt: number; /** Golpes seguidos do combo (ADR 0189). */ combo: number; /** Cama onde deitou esperando a noite passar (`null` = acordado). */ bed: { x: number; y: number; z: number } | null; /** Última mensagem `boat` de quem pilota (relógio da sala), para conferir a velocidade. */ lastBoatAt: number }
interface SavedPlayer { x: number; y: number; z: number; yaw: number; pitch: number; sel: number; bag: unknown; vitals: VitalsData; spawn: { x: number; y: number; z: number } | null; known: string[]; /** Nível, XP e atributos (ADR 0241); ausente = nível 1. */ hero?: HeroData }
export interface TitanRoomSnapshot { v: number; header: TitanHeader; chunks: ChunkRecord[]; players: Record<string, SavedPlayer>; /** 1 = a fauna do cabeçalho é a da sala (ADR 0138, entrega B); ausente = arquivo antigo, a fauna volta à da seed. */ fauna?: 1; /** Bolsas dos NPCs por `id` (ADR 0160, Fase 2); ausente = arquivo antigo, cada NPC volta ao `kit`. */ npcBags?: Record<string, InventoryData>; /** Blocos postos por jogadores dentro da vila (ADR 0210), `[x, y, z]`; ausente = nenhum. */ villa?: Array<[number, number, number]> }

/**
 * Visão de um jogador: herda o mundo da sessão da sala e tem corpo, bolsa, vida, seleção, ponto de retorno e receitas próprios. Os contadores que as ações incrementam (`time`, `days`,
 * `dropsRev`, `metaRev`, `collectedRev`) escrevem direto no mundo (uma ação de uma visão nunca cria cópia divergente do relógio ou das revisões).
 */
export function playerView(world: TitanSession, own: Partial<TitanSession>): TitanSession {
  const v = Object.create(world) as TitanSession;
  Object.assign(v, own);
  for (const k of ['time', 'days', 'dropsRev', 'metaRev', 'collectedRev'] as const) {
    Object.defineProperty(v, k, { get: () => world[k], set: (x: number) => { world[k] = x; }, enumerable: true, configurable: true });
  }
  return v;
}

export class TitanRoom {
  world: TitanSession;
  private readonly players = new Map<number, Player>();
  private readonly saved = new Map<string, SavedPlayer>();
  private nextId = 1;
  private pending: Edit[] = [];
  private lastDropsRev = 0;
  private sincePlayers = 0;
  private sinceTime = 0;
  private sinceCreatures = 0;
  private sinceFurnaces = 0;
  private sinceCrops = 0;
  /** Assinatura das plantas na última conferência (ADR 0161): `null` até a primeira, que só a guarda (quem entrou já recebeu as plantas no `welcome`). */
  private cropsSig: string | null = null;
  /** Níveis da água em fluxo já mandados aos jogadores (ADR 0244) e o relógio da conferência. */
  private flowSent = new Map<string, number>();
  private sinceFlow = 0;
  private pendingFlow: TitanServerMessage | null = null;
  /** Diferença entre o fluxo da sala e o que já foi mandado; `null` se nada mudou. */
  private flowDiff(): TitanServerMessage | null {
    const flow = this.world.volume.flow, s: Array<[number, number, number, number]> = [], d: Array<[number, number, number]> = [];
    for (const [key, lv] of flow) if (this.flowSent.get(key) !== lv) { const [x, y, z] = key.split(',').map(Number) as [number, number, number]; s.push([x, y, z, lv]); this.flowSent.set(key, lv); }
    for (const key of [...this.flowSent.keys()]) if (!flow.has(key)) { const [x, y, z] = key.split(',').map(Number) as [number, number, number]; d.push([x, y, z]); this.flowSent.delete(key); }
    return s.length || d.length ? { t: 'flow', s, d } : null;
  }
  private clock = 0;
  private arrowSeq = 0;
  private hadArrows = false;
  private timeDirty = false;
  private lightning!: LightningState; // criado no construtor (`rand` é parâmetro dele)
  private sinceFauna = 0;
  private lastBoatsSig = '[]';
  private sinceFaunaSave = 0;
  private readonly faunaMoving = new Map<string, boolean>();
  private readonly grunhoMoving = new Map<string, boolean>();
  private sinceGrunhos = 0;
  private readonly npcMoving = new Map<string, boolean>();
  private sinceNpcs = 0;
  private readonly faunaCounter = { n: 0 };
  /** Voadores ambiente (ADR 0206): contador de ids e relógio do sorteio; só de execução. */
  private readonly ambientCounter = { n: 0 };
  private readonly ambientState = { acc: 0 };
  /** A vila e o que jogadores construíram nela (ADR 0210); `null` sem vila (só a Aldeia da Costa tem). */
  private villa: VillageWatch | null = null;
  /** Captura as células postas durante uma ação `place` (para avisar e para o Tomé desfazer). */
  private placing: Array<[number, number, number, number]> | null = null;
  /** Segundos até o NPC poder começar outra quebra/fabricação (Tomé). */
  private readonly npcCool = new Map<string, number>();
  private readonly npcModes = new Map<string, string>();

  /** `kind` = o mundo da sala (ADR 0138): o Titã ou o Orvalis em voxel, cada um com o gerador, os itens e as regras dele. A fauna de fazenda é da sala (entrega B); a pesca e os botes ainda não (entrega C). */
  constructor(readonly id: number, readonly name: string, readonly seed: number, private readonly rand: () => number = Math.random, readonly kind: VoxelWorld = 'titan', readonly terrain?: 'costa') {
    this.lightning = newLightning(rand);
    this.world = fresh(kind === 'orvalis' ? (terrain === 'costa' ? new CostaGenerator(seed) : new OrvalisGenerator(seed)) : new TitanGenerator(seed));
    this.hook();
  }

  private hook(): void {
    this.world.volume.onSet = (x, y, z, id) => { this.pending.push([x, y, z, id]); this.placing?.push([x, y, z, id]); };
    const vb = this.world.volume.gen.village; this.villa = vb ? new VillageWatch(vb) : null;
    this.lastDropsRev = this.world.dropsRev;
  }

  get playerCount(): number { return this.players.size; }
  /** Quantos jogadores há (o servidor lê `room.size`, como na `Room` do mundo principal). */
  get size(): number { return this.players.size; }
  /** Há algo novo para gravar em disco (o servidor grava quando `dirty`; `snapshot()` limpa). */
  dirty = false;
  playerNames(): string[] { return [...this.players.values()].map((p) => p.name); }
  viewOf(id: number): TitanSession | undefined { return this.players.get(id)?.view; }

  private info(p: Player): TitanPlayerInfo { const b = p.view.body; return { id: p.id, name: p.name, lv: p.view.hero.level, ...(p.skin !== undefined ? { sk: p.skin } : {}), x: b.x, y: b.y, z: b.z, yaw: p.view.yaw, pitch: p.view.pitch, sel: p.view.selected }; }

  join(hello: Extract<TitanClientMessage, { t: 'hello' }>): { id: number | null; out: TitanOutgoing[] } {
    const err = (code: 'version' | 'full' | 'name', message: string): { id: null; out: TitanOutgoing[] } => ({ id: null, out: [{ to: 0 as never, msg: { t: 'error', code, message } }] });
    if (hello.v !== TITAN_PROTOCOL_VERSION) return err('version', 'Versão do jogo diferente da do servidor.');
    const name = sanitizeTitanName(hello.name);
    if (!name) return err('name', 'Nome inválido.');
    if (this.players.size >= TITAN_MAX_PLAYERS) return err('full', 'Sala cheia.');
    if ([...this.players.values()].some((p) => p.name.toLowerCase() === name.toLowerCase())) return err('name', 'Já há alguém com esse nome na sala.');
    const sv = this.saved.get(name.toLowerCase()), a = this.world.volume.gen.arrival;
    const inventory = sv ? Inventory.fromData(sv.bag) : Inventory.starting();
    const view = playerView(this.world, {
      body: newBody(sv?.x ?? a.x, sv?.y ?? a.y, sv?.z ?? a.z), yaw: sv?.yaw ?? a.yaw, pitch: sv?.pitch ?? -0.12, selected: sv?.sel ?? 0, inventory,
      vitals: sv ? vitalsFromData(sv.vitals) : newVitals(), hero: heroFromData(sv?.hero), heroFx: [], spawn: sv?.spawn ?? null, known: new Set(sv?.known ?? []), fishing: null, boatRide: null, // a pesca e o bote em que se está são de cada jogador (ADR 0138, entrega C)
    });
    applyHeroBonuses(view); // Vigor: vida máxima do personagem salvo (ADR 0241)
    const p: Player = { id: this.nextId++, name, ...(hello.skin !== undefined ? { skin: hello.skin } : {}), view, heroSig: heroSignature(view.hero), moved: false, struckAt: -1e9, shotAt: -1e9, combo: 0, bed: null, lastBoatAt: -1e9 };
    this.players.set(p.id, p);
    const header = headerOf(this.world);
    delete header.fauna; // a fauna chega pela mensagem `fauna`, só a de perto (ADR 0138)
    const chunks: ChunkRecord[] = this.world.volume.dirtyChunks().map(({ cx, cz, edits }) => ({ cx, cz, edits }));
    const me = this.info(p);
    return { id: p.id, out: [
      { to: p.id, msg: { t: 'welcome', id: p.id, header, chunks, ...(this.world.volume.flow.size ? { flow: [...this.world.volume.flow].map(([key, lv]) => [...key.split(',').map(Number), lv] as [number, number, number, number]) } : {}), players: [...this.players.values()].filter((o) => o !== p).map((o) => this.info(o)), you: { x: me.x, y: me.y, z: me.z, yaw: me.yaw, pitch: me.pitch, sel: me.sel, bag: inventory.toData(), vitals: vitalsToData(view.vitals as PlayerVitals), spawn: view.spawn, hero: heroToData(view.hero) } } },
      { to: { except: p.id }, msg: { t: 'joined', p: me } },
    ] };
  }

  leave(id: number): TitanOutgoing[] {
    const p = this.players.get(id);
    if (!p) return [];
    dismountBoat(p.view); // quem sai do jogo desce do bote (o bote fica)
    this.keep(p);
    this.dirty = true; // a bolsa e a posição de quem saiu vão para o arquivo
    this.players.delete(id);
    const rest = [...this.players.values()]; // quem ficou já estava todo na cama: a noite passa
    if (rest.length && rest.every((o) => o.bed) && canSleep(this.world.time, isRaining(this.world))) { const o = rest[0]; useBed(o.view, o.bed!.x, o.bed!.y, o.bed!.z, true); for (const q of rest) catGifts(q.view, q.bed!, q.name.toLowerCase(), this.rand); for (const q of rest) q.bed = null; this.timeDirty = true; }
    return [{ to: 'all', msg: { t: 'left', id } }];
  }

  private keep(p: Player): void {
    const b = p.view.body;
    this.saved.set(p.name.toLowerCase(), { x: b.x, y: b.y, z: b.z, yaw: p.view.yaw, pitch: p.view.pitch, sel: p.view.selected, bag: p.view.inventory.toData(), vitals: vitalsToData(p.view.vitals), spawn: p.view.spawn, known: [...p.view.known], hero: heroToData(p.view.hero) });
  }

  /** Tudo que um jogador manda; depois, se o personagem dele mudou (XP, nível, ponto gasto), a mensagem `hero` vai junto (ADR 0241). */
  handle(id: number, m: TitanClientMessage): TitanOutgoing[] {
    const out = this.handleCore(id, m), p = this.players.get(id);
    if (p) out.push(...this.heroMsgs(p));
    return out;
  }

  /** `hero` a quem teve o personagem alterado desde a última vez (a assinatura compara o que a ficha mostra) ou tem avisos de XP pendentes. */
  private heroMsgs(p: Player): TitanOutgoing[] {
    const h = p.view.hero, sig = heroSignature(h);
    if (sig === p.heroSig && !p.view.heroFx.length) return [];
    p.heroSig = sig;
    return [{ to: p.id, msg: { t: 'hero', d: heroToData(h), ...(p.view.heroFx.length ? { fx: p.view.heroFx.splice(0, 16) } : {}) } }];
  }

  private handleCore(id: number, m: TitanClientMessage): TitanOutgoing[] {
    const p = this.players.get(id);
    if (!p) return [];
    switch (m.t) {
      case 'state': {
        const b = p.view.body, s = m.s;
        if (!this.world.volume.gen.inRegion(Math.floor(s.x), Math.floor(s.z))) return [];
        b.x = s.x; b.y = s.y; b.z = s.z; p.view.yaw = s.yaw; p.view.pitch = s.pitch; p.view.selected = s.sel; p.moved = true;
        if (m.v) { const q = p.view.vitals, c = (x: number, max: number): number => Math.min(max, Math.max(0, x)); q.health = c(m.v.health, q.maxHealth); q.hunger = c(m.v.hunger, q.maxHunger); q.saturation = Math.min(q.hunger, c(m.v.saturation, q.maxHunger)); q.air = c(m.v.air, q.maxAir); } // vida, fome e ar vêm do aparelho (que simula o corpo); vida 0 vale (morreu)
        if (p.bed && Math.hypot(b.x - (p.bed.x + 0.5), b.z - (p.bed.z + 0.5)) > 3) p.bed = null; // saiu da cama: não conta mais para a noite
        return [];
      }
      case 'boat': { // quem pilota manda a posição do bote: a sala confere o casco na água e a velocidade e só então a aceita (ADR 0138, entrega C)
        const ride = p.view.boatRide, boat = ride ? this.world.boats.find((e) => e.id === ride.id) : undefined;
        if (!ride || !boat) return [];
        const dt = Math.max(0.02, Math.min(1, this.clock - p.lastBoatAt)); p.lastBoatAt = this.clock;
        const { x, z, r } = m.b;
        if (Math.hypot(x - boat.x, z - boat.z) > BOAT_MAX_SPEED * 1.5 * dt + 0.6 || !boatFits(this.world.volume, x, z, r)) { this.lastBoatsSig = ''; return []; } // recusado: o próximo tick manda a posição certa
        boat.x = x; boat.z = z; boat.yaw = r;
        const seat = boatSeat(boat), body = p.view.body; body.x = seat.x; body.y = seat.y; body.z = seat.z; p.moved = true;
        return [];
      }
      case 'act': return this.act(p, m.seq, m.a);
      default: return [];
    }
  }

  private act(p: Player, seq: number, a: Extract<TitanClientMessage, { t: 'act' }>['a']): TitanOutgoing[] {
    const v = p.view, b = v.body, out: TitanOutgoing[] = [];
    const cell = 'hit' in a ? a.hit : 'x' in a ? a : 'station' in a ? a.station : null;
    let r: ActionResult = { ok: false, msg: 'Longe demais' };
    const fishBefore = v.fishing ? { ...v.fishing } : null;
    const near = !cell || Math.hypot(cell.x + 0.5 - b.x, cell.y + 0.5 - (b.y + EYE_HEIGHT), cell.z + 0.5 - b.z) <= TITAN_ROOM_REACH;
    if (near) {
      r = { ok: false };
      switch (a.k) {
        case 'spend': r = spendPoint(v.hero, a.attr) ? { ok: true } : { ok: false, msg: 'Sem pontos de atributo' }; if (r.ok) applyHeroBonuses(v); break; // ADR 0241
        case 'place': this.placing = []; r = placeFromSlot(v, a.hit, a.slot); { const placed = this.placing; this.placing = null; if (r.ok) this.afterPlace(p, placed); } break;
        case 'break': r = this.boatRidden(a.hit.item) ? { ok: false, msg: 'Há alguém a bordo' } : breakOrCollect(v, a.hit); if (r.ok && !a.hit.item) this.villa?.clear(a.hit.x, a.hit.y, a.hit.z); break; // o bote com piloto não se recolhe; quebrar a própria obra é livre (ADR 0210)
        case 'use': r = this.useCell(p, a.x, a.y, a.z); break;
        case 'chest': {
          r = a.op === 'in' ? chestMoveIn(v, a.x, a.y, a.z, a.slot) : chestTakeOut(v, a.x, a.y, a.z, a.i);
          const c = chestAt(v, a.x, a.y, a.z);
          if (c) out.push({ to: 'all', msg: { t: 'chest', key: `${a.x},${a.y},${a.z}`, data: chestToData(c) } });
          break;
        }
        case 'furnace': {
          r = a.op === 'in' ? furnaceMoveIn(v, a.x, a.y, a.z, a.kind, a.slot) : furnaceTakeOut(v, a.x, a.y, a.z, a.kind);
          out.push(this.furnacesMsg());
          break;
        }
        case 'strike': r = this.strike(p, a.id, a.c === 1); break;
        case 'mountBoat': r = this.occupied(p, a.id) ? { ok: false, msg: 'Bote ocupado' } : mountBoat(v, a.id); if (r.ok) p.lastBoatAt = this.clock; break;
        case 'dismountBoat': dismountBoat(v); r = { ok: true }; break;
        case 'strikeFauna': r = this.strikeFauna(p, a.id, a.c === 1); break;
        case 'shoot': { const since = this.clock - p.shotAt, r0 = shootBow(v, { x: a.dx, y: a.dy, z: a.dz }, since, String(p.id), `a:${p.id}:${this.arrowSeq++}`); if (r0.ok) p.shotAt = this.clock; r = r0; break; }
        case 'strikeGrunho': r = this.strikeGrunho(p, a.id, a.c === 1); break;
        case 'feedFauna': r = this.feedFauna(p, a.id); break;
        case 'die': r = this.die(p, out); break;
        case 'moveItem': r = { ok: v.inventory.move(a.from, a.to), msg: undefined }; break;
        case 'closeCraft': {
          v.inventory.returnCraft();
          const left = v.inventory.returnBench();
          r = { ok: true, ...(left ? { msg: 'Sem espaço: os itens ficam na grade 3 × 3' } : {}) };
          break;
        }
        case 'eat': r = eatFromSlot(v, a.slot); break;
        case 'craft':
        case 'takeBench': {
          const block = cell ? v.volume.get(cell.x, cell.y, cell.z) : 0;
          const at: Station | null = isCraftingTable(block) ? 'workbench' : isBrazier(block) ? 'brazier' : isFurnace(block) ? 'furnace' : null;
          if (cell && !at) { r = { ok: false, msg: 'A estação sumiu' }; break; }
          const recipe = a.k === 'craft' ? recipeById(a.recipe) : v.inventory.benchRecipe();
          if (!recipe || (recipe.world ?? 'titan') !== v.volume.gen.world) { r = { ok: false, msg: 'Receita indisponível' }; break; }
          const result = a.k === 'craft' ? craftFor(v, recipe, at).reason : takeBenchFor(v, at);
          r = result === 'ok' ? { ok: true } : { ok: false, msg: result === 'full' ? CRAFT_MESSAGES.full : result === 'station' ? CRAFT_MESSAGES.station : CRAFT_MESSAGES.missing };
          break;
        }
      }
    }
    if (!!v.fishing !== !!fishBefore || v.fishing?.phase !== fishBefore?.phase) out.push(this.bobberMsg(p)); // a boia lançada ou recolhida: só o dono a vê (ADR 0138, entrega C)
    this.dirty = true;
    return [{ to: p.id, msg: { t: 'applied', seq, ok: r.ok, ...(r.ok && a.k === 'eat' ? { fed: { hunger: v.vitals.hunger, saturation: v.vitals.saturation, ...(v.vitals.poison > 0 ? { poison: v.vitals.poison } : {}) } } : {}), ...(r.msg ? { msg: r.msg } : {}), ...(r.open !== undefined ? { open: r.open } : {}), ...(r.hit && r.hit.damage > 0 ? { hit: { d: Math.round(r.hit.damage * 10) / 10, ...(r.hit.crit ? { c: 1 as const } : {}), ...(r.hit.dead ? { k: 1 as const } : {}) } } : {}), bag: v.inventory.toData() } }, ...out, ...this.flush()];
  }

  // ---- A vila (ADR 0210) ----

  /** Depois de um jogador pôr bloco: o que é obra dentro da vila vira alvo do Tomé, e o NPC mais perto corre a avisar (no máximo 1 aviso por `warnCooldownS` por jogador). */
  private afterPlace(p: Player, placed: ReadonlyArray<readonly [number, number, number, number]>): void {
    const vil = this.villa;
    if (!vil) return;
    let built = false;
    for (const [x, y, z, id] of placed) if (vil.note(x, y, z, id)) built = true;
    if (!built || !vil.canWarn(p.id, this.clock)) return;
    const b = p.view.body;
    const cand = this.world.npcs.filter((n) => n.phase !== 'sleep' && !n.errand && npcInside(n, vil.box)).sort((m, n2) => Math.hypot(m.body.x - b.x, m.body.z - b.z) - Math.hypot(n2.body.x - b.x, n2.body.z - b.z))[0];
    if (!cand) return;
    const t = clampToVillage(vil.box, b.x, b.z);
    cand.errand = { kind: 'warn', x: t.x, z: t.z, reach: VILLA.warnReachM, t: 0, waited: 0, arrived: false, to: p.id, line: warnLine(cand.def.id, Math.floor(this.clock * 1000), vil.firm(p.id)) };
  }

  /** O morador diz uma fala do que faz a quem está perto (16 m); sem fala para o `kind`, nada (ADR 0213). */
  private sayDeed(n: Npc, kind: string, out: TitanOutgoing[]): void {
    const text = deedLine(n.def.id, kind, Math.floor(this.clock * 1000));
    if (!text) return;
    for (const p of this.players.values()) if (Math.hypot(p.view.body.x - n.body.x, p.view.body.z - n.body.z) <= 16) out.push({ to: p.id, msg: { t: 'say', npc: n.def.id, text } });
  }

  /** A visão de um NPC: a mesma `TitanSession` que o jogador usa nas ações, com a bolsa e o corpo dele (as regras são as mesmas de `actions.ts`, ADR 0210). */
  private npcView(n: Npc, selected: number): TitanSession { return playerView(this.world, { body: n.body, yaw: n.yaw, pitch: 0, selected, inventory: n.bag, vitals: newVitals(), hero: newHero(), heroFx: [] }); }

  /** O que o NPC faz a cada passo além do roteiro: concluir o aviso e o Tomé desfazer obra de jogador (ir à bancada se faltar ferramenta, quebrar com a certa; o item cai no chão). */
  private villageWork(n: Npc, dt: number, out: TitanOutgoing[]): void {
    const vil = this.villa, e = n.errand;
    if (!vil) return;
    this.npcCool.set(n.id, Math.max(0, (this.npcCool.get(n.id) ?? 0) - dt));
    const vol = this.world.volume;
    if (e) {
      if (e.kind === 'warn') {
        if ((e.arrived && e.t >= 0.5) || e.waited >= VILLA.giveUpS) {
          if (e.to !== undefined && e.line && this.players.has(e.to)) out.push({ to: e.to, msg: { t: 'say', npc: n.def.id, text: e.line } });
          endErrand(n);
        }
      } else if (e.kind === 'craft') {
        if (e.arrived && e.t >= 1) { const at = !!tableNear(vol, n.body.x, n.body.y, n.body.z); if (e.want) craftItem(n.bag, e.want, at); else craftToolFor(n.bag, e.cell ? vol.get(e.cell.x, e.cell.y, e.cell.z) : 0, at); this.dirty = true; this.npcCool.set(n.id, 0.5); if (!e.want) this.sayDeed(n, 'craft', out); endErrand(n); }
        else if (e.waited >= VILLA.breakGiveUpS) { endErrand(n); }
      } else if (e.cell) {
        const { x, y, z } = e.cell, block = vol.get(x, y, z);
        if (block === 0 || !vil.placed.has(`${x},${y},${z}`)) { endErrand(n); return; } // já não está lá: acabou
        const slot = bestToolSlot(n.bag, block), item = slot === null ? undefined : n.bag.get(slot)?.item, total = breakTotalMs('block', block, toolAdvantage(item, block));
        if (e.waited >= VILLA.breakGiveUpS || total === null) { vil.clear(x, y, z); endErrand(n); return; } // não dá para quebrar: deixa para lá
        if (e.arrived && e.t * 1000 >= total) {
          if (slot !== null) n.bag.move(slot, 0);
          const hotbar = [...Array(9).keys()].find((i) => !n.bag.get(i)) ?? 8, sel = slot !== null ? 0 : hotbar;
          breakOrCollect(this.npcView(n, sel), { x, y, z, nx: 0, ny: 1, nz: 0 } as Hit);
          vil.clear(x, y, z); this.dirty = true; this.npcCool.set(n.id, VILLA.breakEveryS); this.sayDeed(n, 'undo', out); endErrand(n);
        }
      }
      return;
    }
    const prevMode = this.npcModes.get(n.id); this.npcModes.set(n.id, n.mode);
    if (n.def.work === 'guard' && n.mode === 'sleep' && prevMode !== undefined && prevMode !== 'sleep') this.sayDeed(n, 'night', out); // vai dormir: a fala da noite
    if (n.def.work === 'guard' && n.mode !== 'sleep' && n.phase !== 'sleep' && n.phase !== 'talk' && (this.npcCool.get(n.id) ?? 0) <= 0 && npcInside(n, vil.box)) { // o Gaspar repõe a espada se a bolsa ficou sem (mesmas receitas do jogador; precisa da bancada)
      const has = (it: number): boolean => [...Array(36).keys()].some((i) => n.bag.get(i)?.item === it);
      if (!has(Item.ESPADA_PEDRA) && !has(Item.ESPADA_MADEIRA)) {
        this.npcCool.set(n.id, 30);
        if (tableNear(vol, n.body.x, n.body.y, n.body.z)) { if (craftItem(n.bag, Item.ESPADA_PEDRA, true) || craftItem(n.bag, Item.ESPADA_MADEIRA, true)) this.dirty = true; }
        else { const t = this.findTable(); if (t) { n.errand = { kind: 'craft', x: t.x + 0.5, z: t.z + 0.5, reach: VILLA.stationReachM - 0.5, t: 0, waited: 0, arrived: false, want: Item.ESPADA_PEDRA }; this.sayDeed(n, 'craft', out); return; } }
      }
    }
    if (n.def.work !== 'inspect' || n.mode === 'sleep' || n.phase === 'sleep' || n.phase === 'talk' || (this.npcCool.get(n.id) ?? 0) > 0 || !npcInside(n, vil.box)) return;
    const c = vil.nearest(n.body.x, n.body.z);
    if (!c) return;
    const block = vol.get(c.x, c.y, c.z);
    if (block === 0) { vil.clear(c.x, c.y, c.z); return; }
    if (blockToolOf(block) && bestToolSlot(n.bag, block) === null) { // sem a ferramenta certa: fabrica na bancada (as mesmas receitas do jogador), indo até ela se preciso
      const here = tableNear(vol, n.body.x, n.body.y, n.body.z), table = here ?? this.findTable();
      if (here) { craftToolFor(n.bag, block, true); this.dirty = true; }
      else if (table) { n.errand = { kind: 'craft', x: table.x + 0.5, z: table.z + 0.5, reach: VILLA.stationReachM - 0.5, t: 0, waited: 0, arrived: false, cell: c }; return; }
    }
    n.errand = { kind: 'break', x: c.x + 0.5, z: c.z + 0.5, reach: VILLA.breakReachM, t: 0, waited: 0, arrived: false, cell: c };
  }

  /** A bancada de carpintaria da vila (a primeira achada no andar da aldeia). */
  private findTable(): { x: number; y: number; z: number } | null {
    const vil = this.villa;
    if (!vil) return null;
    const { x0, z0, x1, z1 } = vil.box, a = this.world.volume.gen.arrival;
    for (let y = a.y - 2; y <= a.y + 6; y++) for (let z = z0 + 1; z < z1; z++) for (let x = x0 + 1; x < x1; x++) if (isCraftingTable(this.world.volume.get(x, y, z))) return { x, y, z };
    return null;
  }

  /** Porta abre/fecha; cama marca o ponto de retorno e, à noite, a noite só passa quando **todos** da sala estão na cama (o relógio é de todos). */
  private useCell(p: Player, x: number, y: number, z: number): ActionResult {
    const id = this.world.volume.get(x, y, z);
    if (isOpenable(id)) return useDoor(p.view, x, y, z);
    if (!isBed(id)) return { ok: false };
    const r = useBed(p.view, x, y, z, false);
    if (!canSleep(this.world.time, isRaining(this.world))) return r;
    if (grunhoNearBed(this.world.grunhos, x, y, z)) return { ok: true, msg: 'Ponto de retorno marcado. Não dá para dormir: há um Grunho por perto.' }; // Wiki, adaptada (ADR 0153)
    p.bed = { x, y, z };
    const asleep = [...this.players.values()].filter((o) => o.bed).length, total = this.players.size;
    if (asleep < total) return { ok: true, msg: `Na cama: ${asleep} de ${total}. A noite passa quando todos dormirem.` };
    const w = useBed(p.view, x, y, z, true); // todos deitados: o relógio vai ao amanhecer
    for (const o of this.players.values()) if (o.bed) catGifts(o.view, o.bed, o.name.toLowerCase(), this.rand); // os gatos de quem dormiu trazem presentes (ADR 0258)
    for (const o of this.players.values()) o.bed = null;
    this.timeDirty = true;
    return { ok: true, msg: w.msg };
  }

  /** Pausa mínima entre golpes (`MIN_STRIKE_GAP_S`) e a carga da barra pelo relógio da sala (ADR 0188); `null` = cedo demais. O crítico é declarado pelo aparelho (a sala não vê sprint nem queda) e só vale com a barra quase cheia. */
  private strikeOpts(p: Player, crit: boolean): { progress: number; crit: boolean; knock: number } | null {
    const since = this.clock - p.struckAt;
    if (since < MIN_STRIKE_GAP_S - 0.05) return null;
    const c = comboStep(since, p.combo); p.combo = c.combo; p.struckAt = this.clock;
    return { progress: attackProgress(since, attackCooldownOf(p.view.inventory.get(p.view.selected)?.item)), crit, knock: c.knock };
  }

  /** Golpe num Farejador pelo id: alcance, pausa entre golpes (0,6 s por jogador) e as regras de `titan/combat.ts`. */
  private strike(p: Player, id: string, crit = false): ActionResult {
    const idx = this.world.creatures.findIndex((c) => c.id === id), f = this.world.creatures[idx], b = p.view.body;
    if (!f) return { ok: false };
    if (Math.hypot(f.body.x - b.x, f.body.y - (b.y + EYE_HEIGHT), f.body.z - b.z) > TITAN_STRIKE_REACH) return { ok: false, msg: 'Longe demais' };
    const o = this.strikeOpts(p, crit); if (!o) return { ok: false };
    const r = attackCreature(p.view, idx, o);
    this.sinceCreatures = TITAN_CREATURES_EVERY; // o próximo tick manda a lista nova
    return { ok: r.ok, ...(r.msg ? { msg: r.msg } : {}), ...(r.ok ? { hit: { damage: r.damage, crit: !!r.crit, dead: r.dead } } : {}) };
  }

  /** Alguém pilota o bote `id`? (O recolher e o embarcar de outro jogador valem só com o bote vazio.) */
  private occupied(except: Player, id: string): boolean { for (const o of this.players.values()) if (o !== except && o.view.boatRide?.id === id) return true; return false; }
  /** O alvo da ação é um bote (`bt:<id>`) com piloto? */
  private boatRidden(item: string | undefined): boolean { return !!item && item.startsWith('bt:') && [...this.players.values()].some((o) => o.view.boatRide?.id === item.slice(3)); }

  /** A boia do jogador (lançada, com ou sem fisgada) ou `null` quando não há; `e` diz o evento que a causou. */
  private bobberMsg(p: Player, e?: 'bite' | 'lost'): TitanOutgoing {
    const f = p.view.fishing;
    return { to: p.id, msg: { t: 'bobber', b: f ? { x: f.x, y: f.y, z: f.z, bite: f.phase === 'bite' ? 1 : 0 } : null, ...(e ? { e } : {}) } };
  }

  /** Todos os botes da sala (com o id de quem pilota). */
  private wireBoats(): WireBoat[] {
    const rider = new Map<string, number>();
    for (const o of this.players.values()) if (o.view.boatRide) rider.set(o.view.boatRide.id, o.id);
    return this.world.boats.map((b) => ({ id: b.id, k: b.kind, x: Math.round(b.x * 100) / 100, y: Math.round(b.y * 100) / 100, z: Math.round(b.z * 100) / 100, r: Math.round(b.yaw * 100) / 100, d: rider.get(b.id) ?? 0 }));
  }

  /** Animal de fazenda pelo id, ao alcance de `p` (o olho até o centro do corpo). */
  /** Golpe num Grunho (ADR 0147): alcance, pausa entre golpes e `attackGrunho` (a Clava de Madeira, se sair, cai no chão da sala; o goblin passa a perseguir quem bateu). */
  private strikeGrunho(p: Player, id: string, crit = false): ActionResult {
    const idx = this.world.grunhos.findIndex((e) => e.id === id), g = this.world.grunhos[idx], b = p.view.body;
    if (!g || !grunhoAlive(g)) return { ok: false };
    if (Math.hypot(g.body.x - b.x, g.body.y + 0.7 - (b.y + EYE_HEIGHT), g.body.z - b.z) > TITAN_STRIKE_REACH) return { ok: false, msg: 'Longe demais' };
    const o = this.strikeOpts(p, crit); if (!o) return { ok: false };
    const r = attackGrunho(p.view, idx, String(p.id), o);
    this.sinceGrunhos = TITAN_GRUNHO_EVERY; // o próximo tick manda a lista nova
    return { ok: r.ok, ...(r.msg ? { msg: r.msg } : {}), ...(r.ok ? { hit: { damage: r.damage, crit: !!r.crit, dead: r.dead } } : {}) };
  }

  private wireNpc(n: Npc): WireNpc {
    const heldOf = (m: Npc): number | null | undefined => (m.farm ? farmHeld(m) : m.feed ? feedHeld(m) : undefined); // objeto na mão pelo GOAP (ADR 0160, Fase 5)
    const r2 = (v: number): number => Math.round(v * 100) / 100;
    return { id: n.id, def: n.def.id, x: r2(n.body.x), y: r2(n.body.y), z: r2(n.body.z), yaw: r2(n.yaw), ph: n.phase, t: r2(n.t), m: this.npcMoving.get(n.id) ? 1 : 0, c: r2(n.clock), ...(heldOf(n) !== undefined ? { h: heldOf(n) ?? 0 } : {}), ...(n.fm?.act ? { g: `${n.fm.act.kind}:${n.fm.act.sp} (${n.fm.act.phase})` } : {}) };
  }

  private wireGrunho(g: Grunho): WireGrunho {
    const r2 = (v: number): number => Math.round(v * 100) / 100;
    return { id: g.id, x: r2(g.body.x), y: r2(g.body.y), z: r2(g.body.z), yaw: r2(g.yaw), ph: g.phase === 'dead' ? 'wander' : g.phase, hp: g.hp, sw: g.swing < 0 ? -1 : r2(g.swing), hu: Math.round(Math.min(g.hurt, 9) * 10) / 10, m: this.grunhoMoving.get(g.id) ? 1 : 0, c: r2(g.clock), ...((g.lunge ?? -1) >= 0 ? { lu: r2(g.lunge!) } : {}) };
  }

  private faunaNear(p: Player, id: string): { idx: number; f: Fauna } | null {
    const idx = this.world.fauna.findIndex((e) => e.id === id), f = this.world.fauna[idx], b = p.view.body;
    return f && Math.hypot(f.body.x - b.x, f.body.y - (b.y + EYE_HEIGHT), f.body.z - b.z) <= TITAN_STRIKE_REACH ? { idx, f } : null;
  }

  /** Golpe num animal de fazenda (ADR 0138): alcance, pausa entre golpes e `attackFauna` (o espólio cai no chão da sala). */
  private strikeFauna(p: Player, id: string, crit = false): ActionResult {
    if (!this.world.fauna.some((e) => e.id === id)) return { ok: false };
    const hit = this.faunaNear(p, id);
    if (!hit) return { ok: false, msg: 'Longe demais' };
    const o = this.strikeOpts(p, crit); if (!o) return { ok: false };
    const r = attackFauna(p.view, hit.idx, o);
    if (r.ok && revides(hit.f.kind)) hit.f.target = String(p.id); // o morcego (ADR 0207) e a cobra (ADR 0238) revidam em quem os feriu
    this.sinceFauna = TITAN_FAUNA_EVERY; // o próximo tick manda a lista nova
    return { ok: r.ok, ...(r.msg ? { msg: r.msg } : {}), ...(r.ok ? { hit: { damage: r.damage, crit: !!r.crit, dead: r.dead } } : {}) };
  }

  /** Alimenta um animal com a comida da mão (ADR 0125 e 0138): só gasta se tem efeito. */
  private feedFauna(p: Player, id: string): ActionResult {
    if (!this.world.fauna.some((e) => e.id === id)) return { ok: false };
    const hit = this.faunaNear(p, id);
    if (!hit) return { ok: false, msg: 'Longe demais' };
    const me = p.name.toLowerCase(), r = canPet(hit.f, me) && !isBreedFood(hit.f.kind, p.view.inventory.get(p.view.selected)?.item) ? petCat(p.view, hit.idx, me) : p.view.inventory.get(p.view.selected)?.item === Item.BALDE_MADEIRA ? milkFaunaFromSlot(p.view, hit.idx) : feedFaunaFromSlot(p.view, hit.idx, me, this.rand); // balde vazio na vaca: ordenha (ADR 0208)
    this.sinceFauna = TITAN_FAUNA_EVERY;
    return { ok: r.ok, ...(r.msg ? { msg: r.msg } : {}) };
  }

  private wireFauna(f: Fauna, viewer: string): WireFauna {
    const r2 = (v: number): number => Math.round(v * 100) / 100;
    return { id: f.id, k: f.kind, x: r2(f.body.x), y: r2(f.body.y), z: r2(f.body.z), yaw: r2(f.yaw), ph: f.phase, b: f.baby ? 1 : 0, hp: f.hp, l: f.love > 0 ? 1 : 0, m: this.faunaMoving.get(f.id) ? 1 : 0, hu: Math.round(Math.min(f.hurt, 9) * 10) / 10, c: r2(f.clock), ...(f.owner !== undefined ? { o: f.owner === viewer ? 1 as const : 2 as const, ...(f.sit ? { s: 1 as const } : {}) } : {}) };
  }

  /** Morte: só vale com a vida zerada no último `state`; solta as pilhas, renasce e manda o renascer. */
  private die(p: Player, out: TitanOutgoing[]): ActionResult {
    if (!isDead(p.view.vitals)) return { ok: false, msg: 'Ainda vivo' };
    dieAndRespawn(p.view);
    p.bed = null;
    const b = p.view.body;
    out.push({ to: p.id, msg: { t: 'respawn', x: b.x, y: b.y, z: b.z, yaw: p.view.yaw, vitals: vitalsToData(p.view.vitals) } });
    return { ok: true };
  }

  private furnacesMsg(): TitanOutgoing { return { to: 'all', msg: { t: 'furnaces', data: Object.fromEntries([...this.world.furnaces].map(([k, f]) => [k, furnaceToData(f)])) } }; }

  private wire(f: Farejador): WireCreature {
    const r = (n: number): number => Math.round(n * 1000) / 1000;
    return { id: f.id, kind: f.kind, x: r(f.body.x), y: r(f.body.y), z: r(f.body.z), vx: r(f.body.vx), vz: r(f.body.vz), yaw: r(f.yaw), phase: f.phase, t: r(f.t), hp: f.hp, hurt: r(f.hurt), clock: r(f.clock), aggro: r(f.aggro) };
  }

  /** Repassa o que mudou no mundo (células editadas e itens soltos) a todos os jogadores. */
  private flush(): TitanOutgoing[] {
    const out: TitanOutgoing[] = [];
    if (this.pending.length) { out.push({ to: 'all', msg: { t: 'edits', cells: this.pending } }); this.pending = []; }
    const boats = this.wireBoats(), sig = JSON.stringify(boats);
    if (sig !== this.lastBoatsSig) { this.lastBoatsSig = sig; out.push({ to: 'all', msg: { t: 'boats', list: boats } }); this.dirty = true; } // os botes mudaram (colocar, recolher, embarcar, pilotar); vão ao disco com o snapshot
    if (this.world.dropsRev !== this.lastDropsRev) { this.lastDropsRev = this.world.dropsRev; out.push({ to: 'all', msg: { t: 'drops', drops: [...this.world.drops.values()] } }); }
    return out;
  }

  tick(dt: number): TitanOutgoing[] {
    const w = this.world, out: TitanOutgoing[] = [];
    const before = w.time;
    w.time = advanceDay(w.time, dt);
    if (w.time < before) w.days++;
    if (tickWeather(w, dt, this.rand)) { this.timeDirty = true; this.dirty = true; } // a chuva liga ou desliga: todos recebem na próxima mensagem de hora e o save guarda
    const strike = stepLightning(this.lightning, dt, isStorming(w), this.rand, [...this.players.values()].map((p) => ({ x: p.view.body.x, z: p.view.body.z })), (x, z) => columnTop(w.volume, x, z));
    if (strike) out.push({ to: 'all', msg: { t: 'bolt', ...strike } }); // o raio é da sala (ADR 0222): todos veem; o aparelho só desenha e toca o trovão
    this.clock += dt;
    if (tickFurnaces(w, dt)) this.dirty = true;
    if (tickRegrow(w, dt)) this.dirty = true;
    stepDrops(w, dt);
    if (tickLeaves(w.volume, dt, this.rand, (x, y, z, id) => dropLeafLoot(w, x, y, z, id))) this.dirty = true; // folha gerada sem tora ao alcance some também na sala (ADR 0167); a edição segue pelo `onSet`
    if (stepWater(w, dt)) this.dirty = true; // a água corre também na sala (ADR 0218); as edições seguem pelo `onSet`
    if (w.coralWatch.size && stepCoral(w, dt)) this.dirty = true; // o bloco de coral vivo sem água morre também na sala (ADR 0136)
    const n = Math.max(1, this.players.size);
    for (const p of this.players.values()) {
      const b = p.view.body;
      if (tickCrops(w, dt / n, this.rand, { x: b.x, z: b.z })) this.dirty = true;
      if (tickSaplings(w, dt / n, this.rand, { x: b.x, z: b.z })) this.dirty = true; // a muda vira árvore também na sala (ADR 0217)
      if (tickMushrooms(w, dt / n, this.rand, { x: b.x, z: b.z })) this.dirty = true; // e o cogumelo se espalha (ADR 0237)
      const c = collectNearby(p.view, b.x, b.y, b.z, dt);
      if (c.collected) this.dirty = true;
      if (c.collected) out.push({ to: p.id, msg: { t: 'bag', bag: p.view.inventory.toData() } });
    }
    // Farejadores (ADR 0061/0074): simulam perto de algum jogador; quem é acertado recebe `hurt`
    tickRespawn(w, dt);
    const list = [...this.players.values()];
    if (list.length) {
      for (const f of w.creatures) {
        let near: Player | null = null, nd = Infinity;
        for (const p of list) { const d = Math.hypot(f.body.x - p.view.body.x, f.body.z - p.view.body.z); if (d < nd) { nd = d; near = p; } }
        if (!near || (f.phase === 'wander' && nd > TITAN_SIM_RADIUS)) continue;
        const ev = stepFarejador(f, w.volume, { x: near.view.body.x, y: near.view.body.y, z: near.view.body.z }, dt);
        if (ev.hit) out.push({ to: near.id, msg: { t: 'hurt', damage: applyArmor(near.view.inventory, ev.damage).damage, kind: f.kind, fx: f.body.x, fz: f.body.z } });
      }
    }
    if (w.arrows.length || this.hadArrows) { // flechas (ADR 0190): a sala as simula; quem atirou recebe o marcador de acerto
      const hits = tickArrows(w, dt, (owner) => this.players.get(Number(owner))?.view ?? null);
      for (const h of hits) out.push({ to: Number(h.owner), msg: { t: 'hitmark', d: Math.round(h.damage * 10) / 10, ...(h.headshot ? { c: 1 as const } : {}), ...(h.dead ? { k: 1 as const } : {}) } });
      if (hits.length) { this.sinceFauna = TITAN_FAUNA_EVERY; this.sinceGrunhos = TITAN_GRUNHO_EVERY; this.sinceCreatures = TITAN_CREATURES_EVERY; }
      const r2 = (n: number): number => Math.round(n * 100) / 100;
      out.push({ to: 'all', msg: { t: 'arrows', list: w.arrows.map((a) => ({ id: a.id, x: r2(a.x), y: r2(a.y), z: r2(a.z), vx: r2(a.vx), vy: r2(a.vy), vz: r2(a.vz) })) } });
      this.hadArrows = w.arrows.length > 0;
    }
    for (const p of list) { // pesca (ADR 0133, 0138): a espera e a fisgada correm no servidor; só o dono recebe a boia
      if (!p.view.fishing) continue;
      const ev = stepFishing(p.view, dt, this.rand);
      if (ev === 'bite') out.push(this.bobberMsg(p, 'bite')); else if (ev === 'lost') out.push(this.bobberMsg(p, 'lost'));
    }
    const night = isNightTime(w.time);
    if (list.length && this.kind === 'orvalis' && tickAmbient(w.fauna, list.map((p) => ({ x: p.view.body.x, y: p.view.body.y, z: p.view.body.z })), w.volume, night, this.rand, this.ambientCounter, dt, this.ambientState)) this.sinceFauna = TITAN_FAUNA_EVERY; // passarinhos e morcegos nascem perto de quem joga (ADR 0206)
    if (list.length && w.fauna.length) { // fauna de fazenda (ADR 0124, 0138): passeia perto de algum jogador e foge ao ser ferida; nascer e crescer valem aqui
      for (const f of w.fauna) {
        let nd = Infinity, np: Player | null = null;
        for (const p of list) { const d = Math.hypot(f.body.x - p.view.body.x, f.body.z - p.view.body.z); if (d < nd) { nd = d; np = p; } }
        if (f.phase === 'wander' && nd > TITAN_FAUNA_SIM_RADIUS && f.owner === undefined) continue; // o gato domesticado sempre simula, para voltar ao dono (ADR 0258)
        const ev = stepFauna(f, w.volume, dt, isAmbient(f.kind) ? { night, player: (() => { const t = f.owner !== undefined ? (list.find((q) => q.name.toLowerCase() === f.owner) ?? null) : ((f.target ? list.find((q) => String(q.id) === f.target) : null) ?? np); return t ? { x: t.view.body.x, y: t.view.body.y, z: t.view.body.z } : null; })() } : undefined);
        this.faunaMoving.set(f.id, ev.moving);
        if (ev.bite) { const t = (f.target ? list.find((q) => String(q.id) === f.target) : null) ?? np; if (t) { const bt = biteOf(f.kind); out.push({ to: t.id, msg: { t: 'hurt', damage: applyArmor(t.view.inventory, bt.damage).damage, kind: bt.hurt, fx: f.body.x, fz: f.body.z } }); } } // o morcego ferido revida em quem o feriu (ADR 0206 e 0207)
      }
      if (tickBreeding(w.fauna, this.faunaCounter).length) { this.dirty = true; w.metaRev++; }
      this.sinceFaunaSave += dt;
      if (this.sinceFaunaSave >= TITAN_FAUNA_SAVE_EVERY) { this.sinceFaunaSave = 0; this.dirty = true; } // a posição dos animais vai ao disco de minuto em minuto
    }
    if (list.length && w.grunhos.length) { // Grunhos (ADR 0147): simulam perto de algum jogador (ou em perseguição); quem é acertado recebe `hurt`
      const targets = list.map((p) => ({ id: String(p.id), x: p.view.body.x, y: p.view.body.y, z: p.view.body.z }));
      for (const g of w.grunhos) {
        if (g.phase === 'wander' && !targets.some((t) => Math.hypot(g.body.x - t.x, g.body.z - t.z) <= TITAN_GRUNHO_SIM_RADIUS)) continue;
        const ev = stepGrunho(g, w.volume, dt, targets);
        this.grunhoMoving.set(g.id, ev.moving);
        for (const h of ev.hits) out.push({ to: Number(h.target), msg: { t: 'hurt', damage: applyArmor(this.players.get(Number(h.target))?.view.inventory ?? NO_ARMOR, h.damage).damage, kind: 'grunho', fx: g.body.x, fz: g.body.z, ...(h.knock && h.knock !== 1 ? { kn: h.knock } : {}) } });
      }
    }
    if (list.length && w.npcs.length) { // NPCs (ADR 0152): simulam perto de algum jogador; não sofrem dano nem são alvo do Grunho
      const players = list.map((p) => ({ x: p.view.body.x, y: p.view.body.y, z: p.view.body.z }));
      for (const n of w.npcs) {
        if (!list.some((p) => Math.hypot(n.body.x - p.view.body.x, n.body.z - p.view.body.z) <= TITAN_NPC_SIM_RADIUS)) continue;
        this.npcMoving.set(n.id, stepNpc(n, w.volume, dt, { frac: w.time, players, npcs: w.npcs, village: this.villa?.box, farm: (nn, d) => (nn.farm ? stepFarm : stepFeed)(w, nn, d, () => { this.dirty = true; }), door: (x, y, z, open) => { const id = w.volume.get(x, y, z); if (isDoor(id) && isDoorOpen(id) !== open) { useDoor(w, x, y, z); this.dirty = true; } } }).moving); // roteiro do dia (ADR 0155): a hora, os jogadores e as portas
        this.villageWork(n, dt, out);
      }
    }
    this.sinceNpcs += dt;
    if (this.sinceNpcs >= TITAN_NPC_EVERY && list.length && w.npcs.length) {
      this.sinceNpcs = 0;
      for (const p of list) {
        const near = w.npcs.filter((n) => Math.hypot(n.body.x - p.view.body.x, n.body.z - p.view.body.z) <= TITAN_NPC_SHOW_RADIUS);
        out.push({ to: p.id, msg: { t: 'npcs', list: near.map((n) => this.wireNpc(n)) } });
      }
    }
    this.sinceGrunhos += dt;
    if (this.sinceGrunhos >= TITAN_GRUNHO_EVERY && list.length && w.grunhos.length) {
      this.sinceGrunhos = 0;
      for (const p of list) {
        const near = w.grunhos.filter(grunhoAlive).map((g) => ({ g, d: Math.hypot(g.body.x - p.view.body.x, g.body.z - p.view.body.z) })).filter((e) => e.d <= TITAN_GRUNHO_SHOW_RADIUS).sort((a, b) => a.d - b.d).slice(0, TITAN_GRUNHO_SHOW_MAX);
        out.push({ to: p.id, msg: { t: 'grunhos', list: near.map((e) => this.wireGrunho(e.g)) } });
      }
    }
    this.sinceFauna += dt;
    if (this.sinceFauna >= TITAN_FAUNA_EVERY && list.length && w.fauna.length) {
      this.sinceFauna = 0;
      for (const p of list) {
        const near = w.fauna.map((f) => ({ f, d: Math.hypot(f.body.x - p.view.body.x, f.body.z - p.view.body.z) })).filter((e) => e.d <= TITAN_FAUNA_SHOW_RADIUS).sort((a, b) => a.d - b.d).slice(0, TITAN_FAUNA_SHOW_MAX);
        out.push({ to: p.id, msg: { t: 'fauna', list: near.map((e) => this.wireFauna(e.f, p.name.toLowerCase())) } });
      }
    }
    this.sinceCreatures += dt; this.sinceFurnaces += dt;
    if (this.sinceCreatures >= TITAN_CREATURES_EVERY && list.length) {
      this.sinceCreatures = 0;
      const shown = w.creatures.filter((f) => list.some((p) => Math.hypot(f.body.x - p.view.body.x, f.body.z - p.view.body.z) <= TITAN_SHOW_RADIUS));
      out.push({ to: 'all', msg: { t: 'creatures', list: shown.map((f) => this.wire(f)) } });
    }
    this.sinceCrops += dt;
    if (this.sinceCrops >= TITAN_CROPS_EVERY && list.length) { // as plantas mudam ao vivo para todos (ADR 0161): plantar, crescer, colher (jogador ou NPC)
      this.sinceCrops = 0;
      const data = cropsToData(w.crops), sig = JSON.stringify(data);
      if (this.cropsSig !== null && sig !== this.cropsSig) out.push({ to: 'all', msg: { t: 'crops', data } });
      this.cropsSig = sig;
    }
    this.sinceFlow += dt;
    if (this.sinceFlow >= TITAN_FLOW_EVERY && list.length) { this.sinceFlow = 0; this.pendingFlow = this.flowDiff(); } // a altura da água em fluxo chega a todos (ADR 0244)
    if (this.sinceFurnaces >= TITAN_FURNACES_EVERY && w.furnaces.size) { this.sinceFurnaces = 0; out.push(this.furnacesMsg()); }
    if (this.timeDirty) { this.timeDirty = false; out.push({ to: 'all', msg: { t: 'time', time: w.time, days: w.days, rain: isRaining(w), thunder: w.weather.thunder } }); }
    this.sincePlayers += dt; this.sinceTime += dt;
    if (this.sincePlayers >= TITAN_PLAYERS_EVERY && this.players.size) {
      this.sincePlayers = 0;
      const moved = [...this.players.values()].filter((p) => p.moved);
      for (const p of moved) p.moved = false;
      if (moved.length) out.push({ to: 'all', msg: { t: 'players', list: moved.map((p) => this.info(p)) } });
    }
    if (this.sinceTime >= TITAN_TIME_EVERY) { this.sinceTime = 0; out.push({ to: 'all', msg: { t: 'time', time: w.time, days: w.days, rain: isRaining(w), thunder: w.weather.thunder } }); }
    for (const p of this.players.values()) out.push(...this.heroMsgs(p)); // XP de flechas e do que a sala simula (ADR 0241)
    const fl = this.pendingFlow; this.pendingFlow = null; // o fluxo vai depois das edições, que zeram o nível da célula
    return [...out, ...this.flush(), ...(fl ? [{ to: 'all' as const, msg: fl }] : [])];
  }

  /** Estado para gravar: cabeçalho do mundo (mesmo formato do save local), chunks editados e os jogadores por nome (quem está na sala entra com o estado atual). */
  snapshot(): TitanRoomSnapshot {
    this.dirty = false;
    for (const p of this.players.values()) this.keep(p);
    return { v: TITAN_SNAPSHOT_VERSION, fauna: 1, header: headerOf(this.world), chunks: this.world.volume.dirtyChunks().map(({ cx, cz, edits }) => ({ cx, cz, edits })), players: Object.fromEntries(this.saved), ...(this.world.npcs.length ? { npcBags: npcBagsToData(this.world.npcs) } : {}), ...(this.villa ? { villa: this.villa.toData() } : {}) };
  }

  /** Restaura uma sala vazia a partir de um `snapshot`; devolve `false` (sem mudar nada) se a seed ou o gerador não batem. */
  restore(snap: TitanRoomSnapshot): boolean {
    if (!snap || snap.v !== TITAN_SNAPSHOT_VERSION || !snap.header || snap.header.seed !== this.seed || this.players.size) return false;
    if ((snap.header.world ?? 'titan') !== this.kind) return false; // o arquivo da sala é de outro mundo
    if (this.kind === 'orvalis' && ((snap.header.generatorVersion >= 102 && isCostaVersion(snap.header.generatorVersion)) !== (this.terrain === 'costa'))) return false; // arquivo de outro terreno (o da Aldeia da Costa só abre na sala dela, ADR 0142)
    const gen0 = this.kind === 'orvalis' ? orvalisGeneratorFor(snap.header.seed, snap.header.generatorVersion) : generatorFor(snap.header.seed, snap.header.generatorVersion);
    if (!gen0) return false;
    const migrate = this.kind === 'orvalis' && this.terrain === 'costa' && snap.header.generatorVersion < COSTA_GENERATOR_VERSION; // arquivo de Costa antigo sobe para a versão atual (ADR 0160): as edições ficam, os NPCs ganham o GOAP e a criação o mínimo de 2 por espécie
    const header = migrate ? { ...snap.header, generatorVersion: COSTA_GENERATOR_VERSION } : snap.header;
    const gen = migrate ? orvalisGeneratorFor(snap.header.seed, COSTA_GENERATOR_VERSION) : gen0;
    if (!gen) return false;
    this.world = resume(gen, { header, chunks: snap.chunks });
    if (migrate && snap.fauna) topUpPens(this.world.fauna, (gen as { farmFauna?: Parameters<typeof topUpPens>[1] }).farmFauna ?? [], gen.seed);
    if (this.kind === 'orvalis' && !snap.fauna) this.world.fauna = fresh(gen).fauna; // arquivo da entrega A (sem fauna da sala): a fauna volta à da seed
    npcBagsFromData(this.world.npcs, snap.npcBags); // as bolsas dos NPCs (ADR 0160, Fase 2)
    this.saved.clear();
    for (const [k, v] of Object.entries(snap.players ?? {})) this.saved.set(k, v);
    this.pending = [];
    this.hook();
    this.villa?.fromData(snap.villa); // as obras de jogadores na vila (ADR 0210)
    if (this.villa && snap.villa === undefined) this.villa.adopt(this.world.volume.editedOverAir()); // arquivo sem registro (antes da v0.305.0): o que foi posto sobre ar vira obra (ADR 0212)
    this.dirty = false;
    return true;
  }
}

/** Migração de uma Costa antiga (ADR 0160): completa os cercados até o mínimo de 2 por espécie (`farmFauna` da versão atual), contando os animais que já estão no cercado (ids de nascimento e mortes não importam). */
export function topUpPens(fauna: Fauna[], specs: ReadonlyArray<{ id: string; kind: string; x: number; y: number; z: number }>, seed: number): void {
  const groups = new Map<string, typeof specs[number][]>();
  for (const sp of specs) { const key = sp.id.replace(/_\d+$/, ''); groups.set(key, [...(groups.get(key) ?? []), sp]); }
  for (const g of groups.values()) {
    const x0 = Math.min(...g.map((p) => p.x)) - 4, x1 = Math.max(...g.map((p) => p.x)) + 5, z0 = Math.min(...g.map((p) => p.z)) - 4, z1 = Math.max(...g.map((p) => p.z)) + 5;
    let have = fauna.filter((f) => f.hp > 0 && f.kind === g[0].kind && f.body.x >= x0 && f.body.x <= x1 && f.body.z >= z0 && f.body.z <= z1).length;
    for (const sp of g) if (have < 2 && !fauna.some((f) => f.id === sp.id)) { fauna.push(newFauna(sp as Parameters<typeof newFauna>[0], seed)); have++; }
  }
}
