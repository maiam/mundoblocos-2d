import type { TerrainGen } from './terrain';
import { LightEngine, lightKey } from './light';
import { SkyLight, type SkyKind } from './skylight';
import { CORAL_KINDS, TRAPDOOR_KINDS, WOOD_DOOR_KINDS, FENCE_KINDS, GATE_KINDS, WOOD_STAIR_KINDS, fenceId, fenceMaskFor, isFence, isGateOpen, tallBoxes, woodOf, isLeaves, isLog, isCampfire, isTorch, isSapling, isSmallPlant, isWaterPlant, isWall, MURETA_KINDS, wallId, wallMaskFor, blockBoxes, blockHeight, blockSpan, type CellBox, chunkKey, chunkOf, columnIndex, blocksLight, isLadder, isMarco, isOccupied, isSolid, isTarget, isWorkbench, localOf, lightLevelOf, modelOf, type ModelKindName, sectionOf, T, T_MAX, unpackIndex, Y_MAX, Y_MIN } from './voxel';

/**
 * Volume do Titã: base gerada (pura) + edições do jogador por chunk (ADR 0039). Fonte de verdade da leitura, da colisão e da edição.
 *
 * Edições: ausência = a base; entrada = o id gravado (0 = remoção explícita para ar). Devolver a célula ao que a base diz **apaga** a
 * entrada — assim o líquido da bacia reaparece quando se retira o sólido que o deslocou, e a remoção de um bloco da praia permanece.
 */
export class TitanVolume {
  /** Edições por chunk: índice da célula na coluna → id. */
  private readonly edits = new Map<string, Map<number, number>>();
  /** Chunks com edição ainda não gravada → revisão da última edição (sobe a cada `set` que muda o chunk). */
  private readonly dirty = new Map<string, number>();
  private chunkRev = 0;
  /** Lanternas colocadas (as únicas fontes de luz) e o mapa de luz calculado sob demanda. */
  private readonly lanterns = new Map<number, [number, number, number]>();
  /** Todos os emissores de luz de bloco (lanterna e braseiro aceso, `lightLevelOf`): `[x, y, z, nível]`. As lanternas também ficam em `lanterns`, que desenha o modelo delas. */
  private readonly emitters = new Map<number, [number, number, number, number]>();
  /** Luz incremental em 4 bits por célula (ver `light.ts`); `ready` só depois da primeira consulta (cálculo completo sob demanda). */
  private readonly light$ = new LightEngine((x, y, z) => blocksLight(this.get(x, y, z)), (x, y, z) => this.markLightCell(x, y, z), (x, z) => this.gen.inRegion(x, z));
  /** Medição opcional do tempo de cada atualização do mapa de luz (ms): cálculo completo e cada edição. */
  onLightMs: ((ms: number) => void) | null = null;
  /** Seções cuja luz mudou (só luz, sem edição de bloco), a refazer com orçamento por quadro. Chave numérica → `"cx,sy,cz"`. */
  private readonly lightTouched = new Set<number>();
  /** Chunks (e seções) tocados desde a última coleta pelo renderer. */
  private readonly touched = new Set<string>();
  /** Seções cuja luz mudou (refazer sem pressa, com orçamento). */
  private readonly lightOnly = new Set<string>();
  /** Revisão de cada seção: sobe a cada edição (descarta malhas antigas). */
  private readonly rev = new Map<string, number>();

  constructor(readonly gen: TerrainGen) {
    for (const l of gen.lights ?? []) this.emitters.set(lightKey(l.x, l.y, l.z), [l.x, l.y, l.z, lightLevelOf(l.id)]); // as tochas que o gerador põe nas casas (ADR 0158); quebrar uma a apaga por `updateLight`
    for (const c of gen.camps ?? []) this.emitters.set(lightKey(c.x, c.y, c.z), [c.x, c.y, c.z, lightLevelOf(T.CAMPFIRE)]); // a Fogueira que o gerador põe em cada acampamento acende o mapa (ADR 0147); quebrá-la a apaga por `updateLight`
  }

  get seed(): number { return this.gen.seed; }

  /** Voxel efetivo (base + edições). Fora de Y: rocha-mãe abaixo, ar acima. */
  get(x: number, y: number, z: number): number {
    if (y < Y_MIN) return T.BEDROCK;
    if (y > Y_MAX) return T.AIR;
    const e = this.edits.get(chunkKey(chunkOf(x), chunkOf(z)));
    if (e) {
      const v = e.get(columnIndex(localOf(x), y, localOf(z)));
      if (v !== undefined) return v;
    }
    return this.gen.blockAt(x, y, z);
  }

  /** Voxel da base, ignorando edições. */
  base(x: number, y: number, z: number): number { return y < Y_MIN ? T.BEDROCK : y > Y_MAX ? T.AIR : this.gen.blockAt(x, y, z); }

  /** Colisão: sólido, mais uma parede invisível em volta da região de teste e a rocha-mãe. */
  solidForBody(x: number, y: number, z: number): boolean {
    if (!this.gen.inRegion(x, z)) return true;
    return isSolid(this.get(x, y, z));
  }

  /** Altura sólida da célula para o corpo do jogador (0–1; a parede invisível em volta da região conta como cubo inteiro). */
  bodyHeight(x: number, y: number, z: number): number {
    if (!this.gen.inRegion(x, z)) return 1;
    return blockHeight(this.get(x, y, z));
  }

  /** Caixas sólidas da célula (degrau e cadeira, ADR 0101) para o corpo, ou null (a parede invisível em volta da região é cubo inteiro). */
  bodyBoxes(x: number, y: number, z: number): readonly CellBox[] | null {
    if (!this.gen.inRegion(x, z)) return null;
    const id = this.get(x, y, z);
    if (isGateOpen(id)) return null; // o portão aberto só é alvo da mira, não colide (ADR 0140)
    const own = blockBoxes(id), tall = tallBoxes(this.get(x, y - 1, z)); // cerca e portão fechado colidem até 1,5 m: a célula de cima leva a metade de baixo das caixas
    if (own) return tall ? [...own, ...tall] : own;
    return tall && !isSolid(id) ? tall : null;
  }

  /** Faixa `[baixo, topo]` ocupada na célula para o corpo (a parede invisível em volta da região conta como cubo inteiro). */
  bodySpan(x: number, y: number, z: number): readonly [number, number] {
    if (!this.gen.inRegion(x, z)) return [0, 1];
    return blockSpan(this.get(x, y, z));
  }

  /** Pode quebrar esta célula? Editável e alvo da mira (sólido ou lanterna); rocha-mãe e líquido não. */
  breakable(x: number, y: number, z: number): boolean {
    return this.editable(x, y, z) && isTarget(this.get(x, y, z));
  }

  /** Pode editar esta célula? Dentro da região e do domínio Y, e nunca a rocha-mãe (Y = −64). */
  editable(x: number, y: number, z: number): boolean {
    return this.gen.inRegion(x, z) && y > Y_MIN && y <= Y_MAX;
  }

  /** Gancho de edição (ADR 0104): a sala do servidor o usa para repassar cada célula mudada aos jogadores. Fora da sala fica nulo. */
  onSet: ((x: number, y: number, z: number, id: number) => void) | null = null;

  // ---- Fluxo da água (ADR 0218; só de execução, fora do save; `titan/water.ts`) ----
  /** Células de água em fluxo (chave "x,y,z" → nível 1–8); a água de `T.LAKE` fora daqui é fonte. */
  readonly flow = new Map<string, number>();
  /** Células a reavaliar pelo fluxo. */
  readonly waterPending = new Map<string, [number, number, number]>();
  waterScanned = false;
  waterAcc = 0;
  queueWater(x: number, y: number, z: number): void { if (this.waterPending.size < 6000) this.waterPending.set(`${x},${y},${z}`, [x, y, z]); }
  /** Fontes postas por edição (balde, buraco ao lado do lago): ao reabrir, voltam a fluir. */
  waterSeedsFromEdits(): Array<[number, number, number]> {
    const out: Array<[number, number, number]> = [];
    for (const [key, cells] of this.edits) {
      const [cx, cz] = key.split(',').map(Number);
      for (const [idx, id] of cells) if (id === T.LAKE) { const u = unpackIndex(idx); out.push([cx * 16 + u.lx, u.y, cz * 16 + u.lz]); }
    }
    return out;
  }
  /** Torna fonte uma célula de fluxo (balde despejado nela). */
  makeSource(x: number, y: number, z: number): boolean {
    if (!this.flow.delete(`${x},${y},${z}`)) return false;
    this.queueWater(x, y, z);
    return true;
  }

  // ---- Mudas e árvores crescidas (ADR 0217) ----
  /** Mudas postas (chave "x,y,z"), mantidas por `set`; ao reabrir um arquivo vêm das edições (`saplingsFromEdits`). Só de execução. */
  readonly saplings = new Map<string, [number, number, number]>();
  saplingScanned = false;
  /** Folhas **crescidas de uma muda** (chave "x,y,z"): decaem como as geradas (ADR 0217); vão no save (`header.grown`). */
  readonly grownLeaves = new Set<string>();
  saplingsFromEdits(): Array<[number, number, number]> {
    const out: Array<[number, number, number]> = [];
    for (const [key, cells] of this.edits) {
      const [cx, cz] = key.split(',').map(Number);
      for (const [idx, id] of cells) if (isSapling(id)) { const u = unpackIndex(idx); out.push([cx * 16 + u.lx, u.y, cz * 16 + u.lz]); }
    }
    return out;
  }

  // ---- Decaimento das folhas (ADR 0167; só de execução, fora do save; `titan/leaves.ts`) ----
  /** Folhas geradas a vigiar (chave "x,y,z"). */
  readonly leafWatch = new Map<string, [number, number, number]>();
  /** Se as toras já cortadas de um arquivo reaberto já foram lidas. */
  leafScanned = false;
  private leafPending: number[] = [];
  /** Posições (x, y, z achatadas) de toras e folhas retiradas desde a última chamada. */
  takeLeafPending(): number[] { const p = this.leafPending; this.leafPending = []; return p; }
  /** Onde uma tora ou folha da base foi retirada por edição (para vigiar as folhas ao reabrir). */
  leafSeedsFromEdits(): Array<[number, number, number]> {
    const out: Array<[number, number, number]> = [];
    for (const [key, cells] of this.edits) {
      const [cx, cz] = key.split(',').map(Number);
      for (const [idx, id] of cells) {
        if (isLog(id) || isLeaves(id)) continue;
        const u = unpackIndex(idx), x = cx * 16 + u.lx, z = cz * 16 + u.lz, b = this.gen.blockAt(x, u.y, z);
        if (isLog(b) || isLeaves(b)) out.push([x, u.y, z]);
      }
    }
    return out;
  }

  /** Grava `id` na célula respeitando a regra de edição. Devolve se algo mudou. */
  set(x: number, y: number, z: number, id: number): boolean {
    if (!this.editable(x, y, z)) return false;
    if (isWall(id)) id = wallId(wallMaskFor((a, b, c) => this.get(a, b, c), x, y, z)); // a mureta nasce já ligada aos vizinhos (ADR 0110)
    if (isFence(id)) id = fenceId(woodOf(id), fenceMaskFor((a, b, c) => this.get(a, b, c), x, y, z)); // a cerca nasce já ligada aos vizinhos (ADR 0140)
    const cx = chunkOf(x), cz = chunkOf(z);
    const key = chunkKey(cx, cz);
    const idx = columnIndex(localOf(x), y, localOf(z));
    const baseId = this.gen.blockAt(x, y, z);
    let e = this.edits.get(key);
    const current = e?.get(idx) ?? baseId;
    if (current === id) return false;
    if (id === baseId) {
      e?.delete(idx);
      if (e && e.size === 0) this.edits.delete(key);
    } else {
      if (!e) { e = new Map(); this.edits.set(key, e); }
      e.set(idx, id);
    }
    this.dirty.set(key, ++this.chunkRev);
    if (((isLog(current) && !isLog(id)) || (isLeaves(current) && !isLeaves(id) && !isLog(id))) && this.leafPending.length < 6000) this.leafPending.push(x, y, z); // tora ou folha saiu: as folhas ao redor podem perder o apoio (ADR 0167)
    if (this.flow.size) this.flow.delete(`${x},${y},${z}`); // edição de fora zera o fluxo da célula (o `tickWater` o regrava depois do `set`)
    if (current === T.LAKE || id === T.LAKE || [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => this.get(x + a, y + b, z + c) === T.LAKE)) {
      this.queueWater(x, y, z);
      for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) this.queueWater(x + a, y + b, z + c);
    }
    if (this.grownLeaves.size && !isLeaves(id)) this.grownLeaves.delete(`${x},${y},${z}`); // a folha crescida saiu (ADR 0217)
    if (isSapling(id)) this.saplings.set(`${x},${y},${z}`, [x, y, z]); else if (isSapling(current)) this.saplings.delete(`${x},${y},${z}`);
    this.markSections(x, y, z);
    this.updateLight(x, y, z, current, id);
    this.onSet?.(x, y, z, id);
    this.refreshWalls(x, y, z);
    return true;
  }

  /** Mureta vizinha (ADR 0110): depois de qualquer mudança na célula, as muretas dos quatro lados refazem a máscara de conexão (a edição passa por `set`, então a sala também repassa). */
  private refreshWalls(x: number, y: number, z: number): void {
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = x + dx, nz = z + dz, n = this.get(nx, y, nz);
      if (isWall(n) && n !== wallId(wallMaskFor((a, b, c) => this.get(a, b, c), nx, y, nz))) this.set(nx, y, nz, n); // `set` normaliza o id
      else if (isFence(n) && n !== fenceId(woodOf(n), fenceMaskFor((a, b, c) => this.get(a, b, c), nx, y, nz))) this.set(nx, y, nz, n); // a cerca vizinha (também por portão que abre, gira ou some)
    }
  }

  /**
   * Remove o sólido da célula: na bacia, a célula volta a ser líquida; fora dela, vira ar (remoção explícita se a base era sólida) — **salvo** se uma das quatro células vizinhas **do mesmo nível**
   * é líquido: então o espaço se enche de líquido (ADR 0099). Só vale para sólido removido (lanterna, escada e esteira não enchem).
   */
  remove(x: number, y: number, z: number): boolean {
    const baseId = this.gen.blockAt(x, y, z), before = this.get(x, y, z);
    const floods = baseId !== T.LAKE && isSolid(before) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => this.get(x + dx, y, z + dz) === T.LAKE);
    return this.set(x, y, z, baseId === T.LAKE || floods || isWaterPlant(before) ? T.LAKE : T.AIR); // planta aquática removida: a água ocupa o lugar (ADR 0135)
  }

  /** Coloca um sólido na célula (ar ou líquido; o líquido é deslocado, mas continua na base para voltar depois). */
  place(x: number, y: number, z: number, id: number): boolean {
    if (!isSolid(id) && id !== T.LANTERN && !isMarco(id) && id !== T.MAT && !isLadder(id) && !isTorch(id) && !isCampfire(id) && !isSmallPlant(id)) return false;
    if (isOccupied(this.get(x, y, z))) return false;
    return this.set(x, y, z, id);
  }

  /** A seção da célula e as vizinhas do outro lado da borda (a malha de uma depende da outra): `"cx,sy,cz"`. */
  private sectionsAround(x: number, y: number, z: number): string[] {
    const cx = chunkOf(x), cz = chunkOf(z), sy = sectionOf(y);
    const lx = localOf(x), lz = localOf(z), ly = y - Y_MIN - sy * 16;
    const out = [`${cx},${sy},${cz}`];
    const add = (dcx: number, dsy: number, dcz: number): void => { const s = sy + dsy; if (s >= 0 && s < 24) out.push(`${cx + dcx},${s},${cz + dcz}`); };
    if (lx === 0) add(-1, 0, 0);
    if (lx === 15) add(1, 0, 0);
    if (lz === 0) add(0, 0, -1);
    if (lz === 15) add(0, 0, 1);
    if (ly === 0) add(0, -1, 0);
    if (ly === 15) add(0, 1, 0);
    return out;
  }

  /** Marca as seções ao redor para refazer a malha (também quando só o nível do fluxo muda, ADR 0234). */
  markSections(x: number, y: number, z: number): void {
    for (const k of this.sectionsAround(x, y, z)) {
      this.touched.add(k);
      this.rev.set(k, (this.rev.get(k) ?? 0) + 1);
    }
  }

  /** Células editadas onde o gerador tem ar (obra posta por quem joga), com o id atual (ADR 0212: a vila adota obras de arquivos antigos). */
  editedOverAir(): Array<[number, number, number, number]> {
    const out: Array<[number, number, number, number]> = [];
    for (const [key, cells] of this.edits) {
      const [cx, cz] = key.split(',').map(Number);
      for (const [idx, id] of cells) { const u = unpackIndex(idx), x = cx * 16 + u.lx, z = cz * 16 + u.lz; if (id !== T.AIR && id !== T.LAKE && this.gen.blockAt(x, u.y, z) === T.AIR) out.push([x, u.y, z, id]); }
    }
    return out;
  }
  /** Seções com edição (e as vizinhas das bordas): entram na fila inicial do renderer, mesmo acima do relevo natural (ex.: construção em Y = 150 ao reabrir). */
  editedSections(): string[] {
    const out = new Set<string>();
    for (const [key, cells] of this.edits) {
      const [cx, cz] = key.split(',').map(Number);
      for (const idx of cells.keys()) { const u = unpackIndex(idx); for (const k of this.sectionsAround(cx * 16 + u.lx, u.y, cz * 16 + u.lz)) out.add(k); }
    }
    return [...out];
  }

  sectionRevision(cx: number, sy: number, cz: number): number { return this.rev.get(`${cx},${sy},${cz}`) ?? 0; }

  /** Seções tocadas por edições desde a última chamada (`"cx,sy,cz"`). */
  takeTouched(): string[] {
    const out = [...this.touched];
    this.touched.clear();
    for (const k of out) this.lightOnly.delete(k); // já vão ser refeitas agora: não repetem na fila de só-luz
    return out;
  }

  /** Seções em que **só a luz** mudou (sem edição de bloco): a malha pode esperar uns quadros. As já devolvidas por `takeTouched` não repetem. */
  takeLightTouched(): string[] {
    const out = [...this.lightOnly];
    this.lightOnly.clear();
    return out;
  }

  // ---- Persistência ----

  /**
   * Chunks sujos, cada um com a **revisão** do instante da cópia (as edições vão copiadas: edições posteriores não entram nesta gravação).
   * Depois da confirmação, `markClean` limpa só a revisão confirmada.
   */
  dirtyChunks(): Array<{ cx: number; cz: number; rev: number; edits: Array<[number, number]> }> {
    return [...this.dirty].map(([key, rev]) => {
      const [cx, cz] = key.split(',').map(Number);
      let edits = [...(this.edits.get(key) ?? [])] as Array<[number, number]>;
      if (this.flow.size) edits = edits.filter(([idx]) => { const u = unpackIndex(idx); return !this.flow.has(`${cx * 16 + u.lx},${u.y},${cz * 16 + u.lz}`); }); // a água em fluxo não vai ao save (ADR 0218)
      return { cx, cz, rev, edits };
    });
  }

  /** Marca como gravada a revisão confirmada; um chunk editado de novo durante a gravação (revisão maior) continua pendente. */
  markClean(saved: Array<{ cx: number; cz: number; rev: number }>): void {
    for (const k of saved) { const key = chunkKey(k.cx, k.cz); if (this.dirty.get(key) === k.rev) this.dirty.delete(key); }
  }
  get hasDirty(): boolean { return this.dirty.size > 0; }

  /** Reaplica as edições gravadas sobre a base (na retomada). Entradas fora do domínio são descartadas. */
  load(chunks: Array<{ cx: number; cz: number; edits: Array<[number, number]> }>): void {
    for (const c of chunks) {
      const m = new Map<number, number>();
      for (const [idx, id] of c.edits) if (Number.isInteger(idx) && idx >= 0 && idx < 384 * 256 && Number.isInteger(id) && id >= 0 && id <= T_MAX) m.set(idx, id);
      if (m.size) this.edits.set(chunkKey(c.cx, c.cz), m);
      for (const [idx, id] of m) { const md = modelOf(id); if (md) { const u = unpackIndex(idx); const x = c.cx * 16 + u.lx, z = c.cz * 16 + u.lz; this.models[md.kind].set(lightKey(x, u.y, z), [x, u.y, z, md.turn]); } }
      for (const [idx, id] of m) { const lv = lightLevelOf(id); if (!lv) continue; const u = unpackIndex(idx); const x = c.cx * 16 + u.lx, z = c.cz * 16 + u.lz; this.emitters.set(lightKey(x, u.y, z), [x, u.y, z, lv]); if (id === T.LANTERN) this.lanterns.set(lightKey(x, u.y, z), [x, u.y, z]); }
    }
    this.light$.ready = false; // a luz é calculada por inteiro na primeira consulta
    this.lanternVersion++;
    this.modelVersion++;
  }

  // ---- Luz de lanterna ----
  /** Modelos 3D colocados (mesa, Marco de Margem, Painel de Junco): o renderer desenha uma instância por célula; `modelVersion` muda a cada peça posta, retirada ou carregada. */
  private readonly models: Record<ModelKindName, Map<number, [number, number, number, number]>> = { florDenteDeLeao: new Map(), florPapoula: new Map(), florOrquidea: new Map(), florMargarida: new Map(), cogumeloVermelho: new Map(), cogumeloAzul: new Map(), teia: new Map(), mudaCarvalho: new Map(), mudaCerejeira: new Map(), mudaBetula: new Map(), workbench: new Map(), marco: new Map(), painel: new Map(), escada: new Map(), bau: new Map(), bauO: new Map(), bauC: new Map(), bauB: new Map(), cama: new Map(), camaPalha: new Map(), camaBranca: new Map(), camaPalhaCerejeira: new Map(), camaBrancaCerejeira: new Map(), camaPalhaBetula: new Map(), camaBrancaBetula: new Map(), braseiro: new Map(), braseiroAceso: new Map(), degrau: new Map(), degrauPedra: new Map(), cadeira: new Map(), porta: new Map(), tocha: new Map(), tochaParede: new Map(), fogueira: new Map(), ervaMarinha: new Map(), ervaAlta: new Map(), ervaAltaTopo: new Map(), alga: new Map(), algaTopo: new Map(), ...Object.fromEntries(CORAL_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(WOOD_STAIR_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(FENCE_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(WOOD_DOOR_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(TRAPDOOR_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(GATE_KINDS.map((k) => [k, new Map()])), ...Object.fromEntries(MURETA_KINDS.map((k) => [k, new Map()])) } as Record<ModelKindName, Map<number, [number, number, number, number]>>;
  modelVersion = 0;
  /** Cada peça: `[x, y, z, giro]` (giro 0–3 em quartos de volta ao redor de Y; o painel usa 0 = ao longo de X e 1 = ao longo de Z). */
  /** Registra um modelo que vem do **gerador** (a flora marinha, ADR 0135), descoberto quando a seção é malhada: os modelos editados entram por `set` e pelo carregamento; os da base, só aqui. Idempotente. */
  registerModelCell(x: number, y: number, z: number, id: number): void {
    const md = modelOf(id);
    if (!md) return;
    const key = lightKey(x, y, z), m = this.models[md.kind];
    if (m.has(key)) return;
    m.set(key, [x, y, z, md.turn]);
    this.modelVersion++;
  }
  modelCells(kind: ModelKindName): Array<[number, number, number, number]> { return [...this.models[kind].values()]; }
  workbenchCells(): Array<[number, number, number, number]> { return this.modelCells('workbench'); }
  /** Há uma Mesa de Trabalho nesta célula? */
  isWorkbench(x: number, y: number, z: number): boolean { return isWorkbench(this.get(x, y, z)); }
  /** Muda a cada lanterna posta ou retirada (o renderer refaz as instâncias só então). */
  lanternVersion = 0;
  /** Há algum emissor de luz de bloco (lanterna ou braseiro aceso)? Sem emissor a malha não calcula o brilho. */
  get hasLanterns(): boolean { return this.emitters.size > 0; }
  lanternCells(): Array<[number, number, number]> { return [...this.lanterns.values()]; }

  /**
   * Luz do céu (ADR 0123): 0–15 por célula, nas regras da Wiki (céu aberto 15, filtros −1, lados e para cima −1 por célula). O primeiro uso faz a conta inteira da região (o céu das colunas; o mundo gerado
   * não tem cavernas) e cada edição que muda a classe da célula (opaco, filtro, transparente) refaz só a vizinhança (`SkyLight.update`). Fora da região vale 15.
   */
  skyLight(x: number, y: number, z: number): number {
    return (this.sky ??= this.buildSky()).at(x, y, z);
  }
  private sky: SkyLight | null = null;
  /** Sobe a cada mudança real do céu depois de calculado: o renderer relê o céu das plantas (que não passam pelas instâncias de modelo). */
  skyRev = 0;
  private static skyKind(id: number): SkyKind { return blocksLight(id) ? 2 : isLeaves(id) || id === T.LAKE || isWaterPlant(id) ? 1 : 0; }
  private buildSky(): SkyLight {
    const r = this.gen.region, sky = new SkyLight({ kind: (x, y, z) => TitanVolume.skyKind(this.get(x, y, z)), x0: r.min, x1: r.max, z0: r.min, z1: r.max, yMin: Y_MIN, yMax: Y_MAX });
    const edited: Array<[number, number, number]> = [];
    for (const c of this.dirtyChunks()) for (const [idx] of c.edits) { const u = unpackIndex(idx); edited.push([c.cx * 16 + u.lx, u.y, c.cz * 16 + u.lz]); }
    sky.compute((x, z) => this.gen.column(x, z).top, edited);
    return sky;
  }

  /** Nível de luz (0–15) da célula. O primeiro uso faz o cálculo completo; depois a luz é mantida de forma incremental. */
  light(x: number, y: number, z: number): number {
    if (!this.emitters.size) return 0;
    if (!this.light$.ready) {
      const t0 = this.onLightMs ? performance.now() : 0;
      this.light$.rebuild(this.emitters.values());
      this.onLightMs?.(performance.now() - t0);
    }
    return this.light$.get(x, y, z);
  }

  /**
   * Atualiza a luz depois de uma edição já aplicada (`before` → `after`): só propaga o que muda, e cada célula cuja luz mudou marca a sua seção
   * (e as vizinhas das bordas) para refazer a malha. Antes de o mapa existir (nada desenhado ainda) não há o que atualizar.
   */
  private updateLight(x: number, y: number, z: number, before: number, after: number): void {
    const key = lightKey(x, y, z);
    const mBefore = modelOf(before), mAfter = modelOf(after);
    if (mBefore) { this.models[mBefore.kind].delete(key); this.modelVersion++; }
    if (mAfter) { this.models[mAfter.kind].set(key, [x, y, z, mAfter.turn]); this.modelVersion++; }
    const wasLantern = before === T.LANTERN, isLantern = after === T.LANTERN;
    if (wasLantern && !isLantern) { this.lanterns.delete(key); this.lanternVersion++; }
    if (isLantern && !wasLantern) { this.lanterns.set(key, [x, y, z]); this.lanternVersion++; }
    if (this.sky && TitanVolume.skyKind(before) !== TitanVolume.skyKind(after)) { let moved = false; this.sky.update(x, y, z, (cx, cy, cz) => { moved = true; this.markLightCell(cx, cy, cz); }); this.flushLightTouched(); if (moved) { this.modelVersion++; this.skyRev++; } } // o céu só muda quando a célula muda de classe; as seções das células que mudaram refazem a malha (ADR 0123)
    const lvBefore = lightLevelOf(before), lvAfter = lightLevelOf(after);
    if (lvBefore !== lvAfter) { if (lvAfter) this.emitters.set(key, [x, y, z, lvAfter]); else this.emitters.delete(key); }
    if (!this.light$.ready) return;
    const t0 = this.onLightMs ? performance.now() : 0;
    // ordem: emissor que sai, sólido que entra ou sai, emissor que entra (o braseiro aceso é sólido e emissor: um emissor novo não pode ser apagado pelo sólido que o acompanha)
    if (lvBefore && !lvAfter) this.light$.sourceRemoved(x, y, z);
    const solidBefore = blocksLight(before), solidAfter = blocksLight(after);
    if (!solidBefore && solidAfter) this.light$.blockPlaced(x, y, z);
    else if (solidBefore && !solidAfter) this.light$.blockRemoved(x, y, z);
    if (lvAfter && lvAfter !== lvBefore) this.light$.sourceAdded(x, y, z, lvAfter);
    this.flushLightTouched();
    this.onLightMs?.(performance.now() - t0);
  }

  /** Uma célula mudou de nível de luz: as faces dos sólidos vizinhos leem esse valor, então a seção dela e as vizinhas da borda refazem a malha. */
  private markLightCell(x: number, y: number, z: number): void {
    const cx = x >> 4, cz = z >> 4, yy = y - Y_MIN, sy = yy >> 4, lx = x & 15, lz = z & 15, ly = yy & 15;
    const add = (dcx: number, dsy: number, dcz: number): void => { const s = sy + dsy; if (s >= 0 && s < 24) this.lightTouched.add(((cx + dcx + 2048) * 4096 + (cz + dcz + 2048)) * 32 + s); };
    add(0, 0, 0);
    if (lx === 0) add(-1, 0, 0);
    if (lx === 15) add(1, 0, 0);
    if (lz === 0) add(0, 0, -1);
    if (lz === 15) add(0, 0, 1);
    if (ly === 0) add(0, -1, 0);
    if (ly === 15) add(0, 1, 0);
  }

  /** Passa as seções de luz alteradas para a revisão de malha (a revisão sobe; a lista de só-luz fica para o renderer pegar com orçamento). */
  private flushLightTouched(): void {
    for (const n of this.lightTouched) {
      const s = n & 31, rest = Math.floor(n / 32), cz = (rest % 4096) - 2048, cx = Math.floor(rest / 4096) - 2048;
      const k = `${cx},${s},${cz}`;
      this.rev.set(k, (this.rev.get(k) ?? 0) + 1);
      this.lightOnly.add(k);
    }
    this.lightTouched.clear();
  }

  /** Quantas edições o volume guarda (testes e diagnóstico). */
  get editCount(): number { let n = 0; for (const m of this.edits.values()) n += m.size; return n; }
}
