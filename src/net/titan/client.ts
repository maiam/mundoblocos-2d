import { chestFromData, chestSlotsOf } from '../../titan/chest';
import { applyHeroBonuses, heroEventsFromWire, heroFromData } from '../../titan/progress';
import type { Farejador } from '../../titan/creature';
import type { Boat } from '../../titan/boat';
import { FAUNA_KINDS, type Fauna, maxHp } from '../../titan/fauna';
import type { Grunho } from '../../titan/grunho';
import { NPCS, newNpc, type Npc } from '../../titan/npc';
import { BRAZIER_RULES, furnaceFromData, rulesOf } from '../../titan/furnace';
import { Inventory } from '../../titan/inventory';
import { newBody } from '../../titan/physics';
import { orvalisGeneratorFor } from '../../titan/orvalis/generator';
import { cropsFromData, generatorFor, resume, type TitanSession } from '../../titan/session';
import { vitalsFromData, vitalsToData } from '../../titan/vitals';
import type { TitanTransport } from './loopback';
import { TITAN_PROTOCOL_VERSION, type TitanAction, type TitanPlayerInfo, type TitanServerMessage, type WireBoat, type WireCreature, type WireFauna, type WireGrunho, type WireHit, type WireNpc } from './protocol';

/**
 * Lado do aparelho numa sala do Titã (ADR 0104, fatia B). Sem DOM: recebe um `TitanTransport` (loopback nos testes, WebSocket no navegador).
 * A sessão local nasce do `welcome` (o mundo da sala como está) e depois só **espelha** a sala: edições (`edits`), itens soltos (`drops`), hora (`time`), bolsa (`bag`/`applied`) e jogadores.
 * Ação de mundo não roda aqui: vai em `act` e só vale quando a sala devolve `applied` (o aparelho não prevê o resultado).
 */
export interface ApplyResult { ok: boolean; msg?: string; open?: boolean; hit?: { damage: number; crit: boolean; dead: boolean } }
export interface TitanClientEvents {
  /** O mundo mudou (células editadas ou itens soltos): o desenho refaz o que depende disso. */
  onWorld?: () => void;
  /** A bolsa foi trocada pela da sala. */
  onBag?: () => void;
  /** Lista de jogadores remotos mudou. */
  onPlayers?: () => void;
  /** Um Farejador acertou este jogador (o aparelho tira a vida). */
  /** Acerto de flecha do próprio jogador (ADR 0190). */
  onHitmark?: (damage: number, headshot: boolean, dead: boolean) => void;
  /** Um NPC fala ao jogador (ADR 0210). */
  onSay?: (npc: string, text: string) => void;
  /** Raio da tempestade (ADR 0222): só desenhar e tocar o trovão. */
  onBolt?: (s: { x: number; y: number; z: number }) => void;
  onHurt?: (damage: number, kind: 'pequeno' | 'grande' | 'grunho' | 'morcego' | 'cobra' | 'aranha' | 'rainha' | 'hiena' | 'tubarao', fromX?: number, fromZ?: number, knock?: number) => void;
  /** Renasceu depois de morrer (posição e vida já trocadas na sessão). */
  onRespawn?: () => void;
  /** Baús ou braseiros mudaram (outro jogador mexeu, ou o braseiro andou). */
  onContainers?: () => void;
  /** A boia de pesca mudou (lançada, recolhida, fisgada ou solta; ADR 0138, entrega C). */
  onBobber?: (e?: 'bite' | 'lost') => void;
  /** Os botes da sala mudaram (colocar, recolher, pilotar): o desenho os refaz. */
  onBoats?: () => void;
  /** Conexão fechada ou erro da sala. */
  onClose?: (reason: string) => void;
}

export class TitanClient {
  session!: TitanSession;
  id = 0;
  /** Jogadores remotos (sem o próprio), por id. */
  readonly remotes = new Map<number, TitanPlayerInfo>();
  events: TitanClientEvents = {};
  private seq = 0;
  private readonly waiting = new Map<number, { resolve: (r: ApplyResult) => void; timer: ReturnType<typeof setTimeout> }>();
  private welcome: ((s: TitanSession) => void) | null = null;
  private failed: ((reason: string) => void) | null = null;
  private eating = false;

  constructor(private readonly transport: TitanTransport) {
    transport.onMessage = (m) => this.receive(m);
    transport.onClose = () => this.connectionEnded('Conexão encerrada');
  }

  private connectionEnded(reason: string): void {
    for (const pending of this.waiting.values()) {
      clearTimeout(pending.timer);
      pending.resolve({ ok: false, msg: reason });
    }
    this.waiting.clear();
    this.failed?.(reason);
    this.events.onClose?.(reason);
  }

  /** Entra na sala e resolve com a sessão local (mundo da sala). Rejeita com a mensagem de erro da sala. */
  connect(name: string, room: number, skin?: number): Promise<TitanSession> {
    return new Promise((resolve, reject) => {
      this.welcome = resolve; this.failed = (why) => reject(new Error(why)); // rejeita sempre com `Error` (a interface lê `.message`)
      this.transport.send(JSON.stringify({ t: 'hello', v: TITAN_PROTOCOL_VERSION, name, room, ...(skin !== undefined ? { skin } : {}) }));
    });
  }

  close(): void { this.transport.close(); }

  sendState(): void {
    if (this.eating) return;
    const s = this.session, b = s.body;
    this.transport.send(JSON.stringify({ t: 'state', s: { x: b.x, y: b.y, z: b.z, yaw: s.yaw, pitch: s.pitch, sel: s.selected }, v: vitalsToData(s.vitals) }));
  }

  /** Manda a ação e espera a resposta da sala. */
  act(a: TitanAction): Promise<ApplyResult> {
    return new Promise((resolve) => {
      const seq = ++this.seq;
      const timer = setTimeout(() => {
        this.connectionEnded('A sala não confirmou a ação. Reconecte para atualizar a bolsa.');
        this.transport.close();
      }, 8000);
      this.waiting.set(seq, { resolve, timer });
      this.transport.send(JSON.stringify({ t: 'act', seq, a }));
    });
  }
  place(hit: WireHit, slot: number): Promise<ApplyResult> { return this.act({ k: 'place', hit, slot }); }
  breakAt(hit: WireHit): Promise<ApplyResult> { return this.act({ k: 'break', hit }); }
  use(x: number, y: number, z: number): Promise<ApplyResult> { return this.act({ k: 'use', x, y, z }); }

  chestIn(x: number, y: number, z: number, slot: number): Promise<ApplyResult> { return this.act({ k: 'chest', x, y, z, op: 'in', slot }); }
  chestOut(x: number, y: number, z: number, i: number): Promise<ApplyResult> { return this.act({ k: 'chest', x, y, z, op: 'out', i }); }
  furnaceIn(x: number, y: number, z: number, kind: 'input' | 'fuel', slot: number): Promise<ApplyResult> { return this.act({ k: 'furnace', x, y, z, op: 'in', kind, slot }); }
  furnaceOut(x: number, y: number, z: number, kind: 'input' | 'fuel' | 'output'): Promise<ApplyResult> { return this.act({ k: 'furnace', x, y, z, op: 'out', kind }); }
  /** Animais de fazenda que andam (da última mensagem `fauna`): o desenho usa para a pose (ADR 0138). */
  readonly faunaMoving = new Map<string, boolean>();
  /** Quem anda entre os Grunhos espelhados (ADR 0147). */
  readonly grunhoMoving = new Map<string, boolean>();
  /** Quem anda entre os NPCs espelhados (ADR 0152). */
  readonly npcMoving = new Map<string, boolean>();
  /** `?goap=1`: o que cada NPC por perto está fazendo pelo GOAP (ADR 0160, Fase 5); sem entrada = rota de trabalho. */
  readonly npcGoal = new Map<string, string>();
  /** Golpe no animal de fazenda `id` com o item da mão; ou alimentá-lo com a comida da mão (ADR 0138). */
  strikeFauna(id: string, crit = false): Promise<ApplyResult> { return this.act({ k: 'strikeFauna', id, ...(crit ? { c: 1 as const } : {}) }); }
  /** Golpe num Grunho (ADR 0147): o servidor confere alcance e pausa, aplica o dano e solta a Clava, se sair. */
  /** Disparo do arco na direção do olhar (ADR 0190). */
  shoot(dx: number, dy: number, dz: number): Promise<ApplyResult> { return this.act({ k: 'shoot', dx, dy, dz }); }
  strikeGrunho(id: string, crit = false): Promise<ApplyResult> { return this.act({ k: 'strikeGrunho', id, ...(crit ? { c: 1 as const } : {}) }); }
  feedFauna(id: string): Promise<ApplyResult> { return this.act({ k: 'feedFauna', id }); }
  /** Embarca no bote `id` e desembarca (a sala confere o alcance e se o bote está vazio; ADR 0138, entrega C). */
  mountBoat(id: string): Promise<ApplyResult> { return this.act({ k: 'mountBoat', id }); }
  dismountBoat(): Promise<ApplyResult> { return this.act({ k: 'dismountBoat' }); }
  /** Quem pilota manda a posição do bote em que está (a sala confere e repassa). */
  sendBoat(): void {
    const s = this.session, ride = s.boatRide, b = ride && s.boats.find((e) => e.id === ride.id);
    if (b) this.transport.send(JSON.stringify({ t: 'boat', b: { x: +b.x.toFixed(3), z: +b.z.toFixed(3), r: +b.yaw.toFixed(4) } }));
  }
  /** Golpe no Farejador `id`. */
  strike(id: string, crit = false): Promise<ApplyResult> { return this.act({ k: 'strike', id, ...(crit ? { c: 1 as const } : {}) }); }
  /** Morreu: manda a vida zerada e pede o renascer (a sala solta as pilhas). */
  die(): Promise<ApplyResult> { this.sendState(); return this.act({ k: 'die' }); }

  async eat(slot: number): Promise<ApplyResult> {
    if (this.eating) return { ok: false };
    this.eating = true;
    try { return await this.act({ k: 'eat', slot }); }
    finally { this.eating = false; }
  }

  private setBag(data: unknown): void {
    const inv = this.session.inventory, next = Inventory.fromData(data), rev = inv.rev + 1;
    Object.assign(inv, next);
    inv.rev = rev;
    this.events.onBag?.();
  }

  /** Espelha os botes da sala (ADR 0138, entrega C): atualiza no lugar por id; o bote em que este jogador está segue a posição local, salvo se a sala o puxou para longe (recusou a posição). */
  private mirrorBoats(list: WireBoat[]): void {
    const s = this.session;
    if (!s) return;
    const byId = new Map(s.boats.map((b) => [b.id, b]));
    const next: Boat[] = list.map((w) => {
      const old = byId.get(w.id), mine = s.boatRide?.id === w.id;
      if (old && mine && Math.hypot(old.x - w.x, old.z - w.z) <= 1.5) return old;
      return { id: w.id, kind: w.k, x: w.x, y: w.y, z: w.z, yaw: w.r };
    });
    s.boats = next;
    if (s.boatRide && !next.some((b) => b.id === s.boatRide!.id)) s.boatRide = null; // o bote sumiu
    this.events.onBoats?.();
  }

  /** Espelha a fauna de fazenda de perto (ADR 0138): atualiza no lugar por id, cria os novos e tira os que sumiram; o relógio da animação segue sozinho entre as mensagens. */
  private mirrorFauna(list: WireFauna[]): void {
    const s = this.session;
    if (!s) return;
    const byId = new Map(s.fauna.map((f) => [f.id, f]));
    const next: Fauna[] = [];
    this.faunaMoving.clear();
    for (const w of list) {
      let f = byId.get(w.id);
      if (!f) f = { id: w.id, kind: w.k, body: newBody(w.x, w.y, w.z), yaw: w.yaw, phase: w.ph, t: 0, home: { x: w.x, z: w.z }, goal: { x: w.x, z: w.z }, pause: 0, stuck: 0, hp: w.hp, hurt: w.hu, from: { x: w.x, z: w.z }, clock: w.c, seed: ([...w.id].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7) % 628) / 100, baby: !!w.b, grow: 0, love: 0, rest: 0 };
      f.body.x = w.x; f.body.y = w.y; f.body.z = w.z;
      f.yaw = w.yaw; f.phase = w.ph; f.baby = !!w.b; f.hp = Math.min(w.hp, maxHp(f)); f.hurt = w.hu; f.love = w.l ? 1 : 0;
      f.owner = w.o === 1 ? 'eu' : w.o === 2 ? 'outro' : undefined; f.sit = !!w.s; // gato domesticado (ADR 0257)
      if (!FAUNA_KINDS[f.kind]) continue;
      this.faunaMoving.set(f.id, !!w.m);
      next.push(f);
    }
    s.fauna = next;
  }

  /** Espelha os Grunhos de perto (ADR 0147): atualiza no lugar por id (a mira guarda o índice), cria os novos e tira os que sumiram (os abatidos não vão na lista). */
  private mirrorGrunhos(list: WireGrunho[]): void {
    const s = this.session;
    if (!s) return;
    const byId = new Map(s.grunhos.map((g) => [g.id, g]));
    const next: Grunho[] = [];
    this.grunhoMoving.clear();
    for (const w of list) {
      let g = byId.get(w.id);
      if (!g) g = { id: w.id, camp: { x: w.x, z: w.z }, body: newBody(w.x, w.y, w.z), yaw: w.yaw, phase: w.ph, t: 0, home: { x: w.x, z: w.z }, goal: { x: w.x, z: w.z }, pause: 0, stuck: 0, hp: w.hp, hurt: w.hu, cooldown: 0, swing: w.sw, hitDone: true, target: null, deadFor: 0, clock: w.c, seed: [...w.id].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7) };
      g.body.x = w.x; g.body.y = w.y; g.body.z = w.z;
      g.yaw = w.yaw; g.phase = w.ph; g.hp = w.hp; g.swing = w.sw; g.hurt = w.hu; g.clock = w.c; g.lunge = w.lu ?? -1;
      this.grunhoMoving.set(g.id, !!w.m);
      next.push(g);
    }
    s.grunhos = next;
  }

  /** Espelha os NPCs de perto (ADR 0152): atualiza no lugar por id (a mira guarda o índice), cria os novos e tira os que sumiram. */
  private mirrorNpcs(list: WireNpc[]): void {
    const s = this.session;
    if (!s) return;
    const byId = new Map(s.npcs.map((n) => [n.id, n]));
    const next: Npc[] = [];
    this.npcMoving.clear(); this.npcGoal.clear();
    for (const w of list) {
      let n = byId.get(w.id);
      if (!n) { if (!NPCS[w.def]) continue; n = newNpc({ id: w.id, def: w.def, x: w.x, y: w.y, z: w.z, route: [] }, s.seed); }
      n.body.x = w.x; n.body.y = w.y; n.body.z = w.z;
      n.yaw = w.yaw; n.phase = w.ph; n.t = w.t; n.clock = w.c;
      this.npcMoving.set(n.id, !!w.m); if (w.g) this.npcGoal.set(n.id, w.g); const gm = w.g?.match(/^(\w+):(\w*) /); n.goal = gm ? { kind: gm[1], sp: gm[2] } : undefined; n.held = w.h === undefined ? undefined : w.h || null;
      next.push(n);
    }
    s.npcs = next;
  }

  /** Espelha os Farejadores da sala: atualiza no lugar por id (a mira guarda o índice), cria os novos e tira os que sumiram. */
  private mirrorCreatures(list: WireCreature[]): void {
    const s = this.session;
    if (!s) return;
    const byId = new Map(s.creatures.map((f) => [f.id, f]));
    const next: Farejador[] = [];
    for (const w of list) {
      let f = byId.get(w.id);
      if (!f) f = { id: w.id, kind: w.kind, body: newBody(w.x, w.y, w.z), yaw: w.yaw, phase: w.phase, t: w.t, home: { x: w.x, z: w.z }, goal: { x: w.x, z: w.z }, pause: 0, cooldown: 0, stuck: 0, hp: w.hp, aggro: w.aggro, hurt: w.hurt, clock: w.clock, seed: 0 };
      f.body.x = w.x; f.body.y = w.y; f.body.z = w.z; f.body.vx = w.vx; f.body.vz = w.vz;
      f.yaw = w.yaw; f.phase = w.phase; f.t = w.t; f.hp = w.hp; f.hurt = w.hurt; f.clock = w.clock; f.aggro = w.aggro;
      next.push(f);
    }
    s.creatures = next;
  }

  /** Espelha os níveis da água em fluxo (ADR 0244): só a altura do desenho; a água em si chega pelas edições. */
  private applyFlow(set: ReadonlyArray<readonly number[]>, del: ReadonlyArray<readonly number[]>): void {
    const v = this.session?.volume; if (!v) return;
    for (const c of set.slice(0, 20000)) { const [x, y, z, lv] = c as [number, number, number, number]; if (![x, y, z, lv].every(Number.isFinite) || !(lv >= 1 && lv <= 8)) continue; v.flow.set(`${x},${y},${z}`, lv); v.markSections(x, y, z); }
    for (const c of del.slice(0, 20000)) { const [x, y, z] = c as [number, number, number]; if (v.flow.delete(`${x},${y},${z}`)) v.markSections(x, y, z); }
  }
  private receive(m: TitanServerMessage): void {
    switch (m.t) {
      case 'welcome': {
        const gen = m.header.world === 'orvalis' ? orvalisGeneratorFor(m.header.seed, m.header.generatorVersion) : generatorFor(m.header.seed, m.header.generatorVersion);
        if (!gen) { this.failed?.('Esta versão do jogo não tem o gerador da sala.'); return; }
        const s = resume(gen, { header: m.header, chunks: m.chunks });
        s.body = newBody(m.you.x, m.you.y, m.you.z); s.yaw = m.you.yaw; s.pitch = m.you.pitch; s.selected = m.you.sel;
        s.vitals = vitalsFromData(m.you.vitals); s.spawn = m.you.spawn;
        if (m.flow) this.applyFlow(m.flow, []); // a água em fluxo no momento da entrada (ADR 0244)
        s.hero = heroFromData(m.you.hero); applyHeroBonuses(s); // o personagem é da sala (ADR 0241): o aparelho só espelha
        Object.assign(s.inventory, Inventory.fromData(m.you.bag));
        s.fauna = []; s.boatRide = null; s.fishing = null; // a fauna chega pela mensagem `fauna`; os botes vêm no cabeçalho e depois por `boats`; a boia, por `bobber` (ADR 0138)
        s.creatures = []; s.respawn.clear(); // os bichos da sala chegam na fatia C; o aparelho não os simula
        s.npcs = []; // os NPCs são da sala: só chegam os de perto pela mensagem `npcs` (ADR 0152)
        s.grunhos = []; // os Grunhos são da sala: só chegam os de perto pela mensagem `grunhos` (ADR 0147)
        this.session = s; this.id = m.id;
        for (const p of m.players) this.remotes.set(p.id, p);
        this.welcome?.(s); this.welcome = null; this.failed = null;
        return;
      }
      case 'error': this.failed?.(m.message); this.events.onClose?.(m.message); return;
      case 'joined': this.remotes.set(m.p.id, m.p); this.events.onPlayers?.(); return;
      case 'left': this.remotes.delete(m.id); this.events.onPlayers?.(); return;
      case 'players': for (const p of m.list) if (p.id !== this.id) this.remotes.set(p.id, p); this.events.onPlayers?.(); return;
      case 'edits': {
        const v = this.session?.volume;
        if (!v) return;
        for (const [x, y, z, id] of m.cells) v.set(x, y, z, id);
        this.events.onWorld?.();
        return;
      }
      case 'flow': { if (this.session) this.applyFlow(m.s, m.d); return; } // a altura da água em fluxo (ADR 0244)
      case 'crops': { if (this.session) { this.session.crops = cropsFromData(m.data, this.session.volume); this.events.onWorld?.(); } return; } // as plantas da sala (ADR 0161)
      case 'drops': {
        const s = this.session;
        if (!s) return;
        s.drops.clear();
        for (const d of m.drops) { s.drops.set(d.id, d); if (!s.dropFx.has(d.id)) s.dropFx.set(d.id, { delay: 0, age: 0 }); }
        for (const id of [...s.dropFx.keys()]) if (!s.drops.has(id)) s.dropFx.delete(id);
        s.dropsRev++;
        this.events.onWorld?.();
        return;
      }
      case 'creatures': this.mirrorCreatures(m.list); return;
      case 'fauna': this.mirrorFauna(m.list); return;
      case 'grunhos': this.mirrorGrunhos(m.list); return;
      case 'npcs': this.mirrorNpcs(m.list); return;
      case 'boats': this.mirrorBoats(m.list); return;
      case 'bobber': if (this.session) { this.session.fishing = m.b ? { x: m.b.x, y: m.b.y, z: m.b.z, phase: m.b.bite ? 'bite' : 'wait', t: 0 } : null; this.events.onBobber?.(m.e); } return;
      case 'hitmark': this.events.onHitmark?.(m.d, !!m.c, !!m.k); return;
      case 'say': this.events.onSay?.(m.npc, String(m.text).slice(0, 160)); return;
      case 'arrows': if (this.session) this.session.arrows = m.list.map((a) => ({ ...a, age: 0, owner: '', dmg: 0 })); return;
      case 'hurt': this.events.onHurt?.(m.damage, m.kind, m.fx, m.fz, m.kn); return;
      case 'chest': if (this.session) { { const [cx, cy, cz] = m.key.split(',').map(Number); this.session.chests.set(m.key, chestFromData(m.data, chestSlotsOf(this.session.volume.get(cx, cy, cz)))); } this.events.onContainers?.(); } return;
      case 'furnaces': {
        if (!this.session) return;
        this.session.furnaces.clear();
        for (const [k, d] of Object.entries(m.data)) { const [fx, fy, fz] = k.split(',').map(Number); this.session.furnaces.set(k, furnaceFromData(d, rulesOf(this.session.volume.get(fx, fy, fz)) ?? BRAZIER_RULES)); } // braseiro ou fornalha: as regras são do bloco
        this.events.onContainers?.();
        return;
      }
      case 'respawn': {
        const s = this.session;
        if (!s) return;
        s.body = newBody(m.x, m.y, m.z); s.yaw = m.yaw; s.pitch = -0.12;
        Object.assign(s.vitals, vitalsFromData(m.vitals)); applyHeroBonuses(s);
        this.events.onRespawn?.();
        return;
      }
      case 'time': if (this.session) { this.session.time = m.time; this.session.days = m.days; this.session.weather.raining = m.rain; this.session.weather.thunder = !!m.thunder; } return;
      case 'bolt': if (Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.z)) this.events.onBolt?.({ x: m.x, y: m.y, z: m.z }); return;
      case 'bag': if (this.session) this.setBag(m.bag); return;
      case 'hero': { // nível, XP e atributos mudaram na sala (ADR 0241): troca o personagem e enfileira os avisos que o jogo mostra
        const s = this.session;
        if (!s) return;
        s.hero = heroFromData(m.d); applyHeroBonuses(s);
        s.heroFx.push(...heroEventsFromWire(m.fx)); if (s.heroFx.length > 32) s.heroFx.splice(0, s.heroFx.length - 32);
        return;
      }
      case 'applied': {
        if (this.session) {
          if (m.fed) Object.assign(this.session.vitals, m.fed);
          this.setBag(m.bag);
        }
        const done = this.waiting.get(m.seq);
        this.waiting.delete(m.seq);
        if (done) clearTimeout(done.timer);
        done?.resolve({ ok: m.ok, ...(m.msg ? { msg: m.msg } : {}), ...(m.open !== undefined ? { open: m.open } : {}), ...(m.hit ? { hit: { damage: m.hit.d, crit: !!m.hit.c, dead: !!m.hit.k } } : {}) });
        return;
      }
    }
  }
}
