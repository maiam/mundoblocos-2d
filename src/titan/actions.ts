import { CAT_GIFT, giftFor } from './critters';
import { tickWater } from './water';
import { applyHeroBonuses, awardCrop, awardFish, awardOre, bonusOf } from './progress';
import { hoeResult, shovelResult } from './soil';
import { poisonOf, isMilkBucket, bedItemOf, blockOfItem, dropCountOf, foodOf, bucketEmptied, bucketFilled, isBoatItem, isBow, isBucket, isBucketEmpty, isHoe, isPick, isShovel, Item, ITEM_NAMES, itemOfBlock, maxStack } from './items';
import type { Drop } from './save';
import { newBobber, rollFish } from './fishing';
import { watchCoral } from './coral';
import { BOAT_NAMES, BOAT_REACH, BOAT_Y, boatFits, boatSeat, boatWater, newBoatId } from './boat';
import { hash2 } from '../world/random';
import { NUT_REGROW_S, NUT_YIELD } from './nuts';
import { resolveSlabPlacement } from './slabs';
import { accepts, type FurnaceSlot, type FurnaceState, furnaceKey, newFurnace, rulesOf } from './furnace';
import { canSleep, tickFrac, WAKE_TICKS } from './sky';
import { clearWeather, hasWeather } from './weather';
import { grunhoNearBed } from './grunho';
import { leafLoot } from './leaves';
import { isSapling, isMushroom, isFlower, flowerSoil, isCobweb, isSmallPlant, mushroomSoil, saplingSoil, orvalisChestId, isOrvalisChest, chestWood, bedWood, isCoralBlock, isCoralFan, isCoralPlant, isWaterPlant, carpentryId, carpentryTurnFacing, furnaceId, isFurnace, isLeaves, isWallTorch, wallTorchId, wallTorchTurn, blockBoxes, doorId, doorRight, doorToggled, doorTurn, isDoor, isDoorHingeRight, isDoorOpen, isDoorUpper, BED_HEIGHT, bedFootId, bedHeadId, bedPartnerOffset, bedTurn, bedTurnFacing, bedColor, blockSpan, chestId, chestTurnFacing, isBed, isBedFoot, isBrazier, isChest, isFull, isLadder, isMat, isSlabBottom, isWoodStair, woodOf, woodStairId, gateId, gateTurn, isGate, isGateOpen, isSolid as isSolidBlock, doorFamily, isTrapdoor, isTrapdoorOpen, trapdoorId, trapdoorToggled, stairId, chairId, ladderFacing, ladderId, ladderTurn, ladderTurnOf, isCopperVein, isAmberVein, isSolid, isVein, LAKE_LAST_Y, marcoId, marcoTurnFacing, panelIdFacing, T, BLOCK_NAMES, workbenchId, workbenchTurnFacing, Y_MIN } from './voxel';
import { BODY_HALF, BODY_HEIGHT, canPlaceAt, EYE_HEIGHT, newBody, type Hit } from './physics';
import { BOW_MIN_PROGRESS, bowPower, bowProgress, newArrow } from './arrow';
import type { TitanSession } from './session';
import { applyPoison, eat, revive } from './vitals';
import { maxDurability, wearCost, type WearAction } from './wear';
import { type Inventory, SLOTS } from './inventory';
import { applyDisplace, planDisplace, settleDrops, stepDrops } from './drops';
import { type ChestState, chestPut, chestRoom, chestSlotsOf, newChest } from './chest';
import { isOre, metalBlockDrops, oreDropFor } from './oreDrops';
import { isGarden, isStem, STEM_MAX_AGE, type Species, cropKey, gardenSpeciesOf, harvestOf, isRipe, parseCropId, plantableSoil, seedOf, soilKindFor, wildSeedAt } from './crops';

/**
 * Ações do jogador no mundo (ADR 0040): quebrar, colocar e recolher à mão. Sem DOM. Cada ação valida espaço **antes** de mudar qualquer coisa
 * (tudo ou nada) e muda mundo e inventário juntos, para o save sempre gravar os dois no mesmo instante.
 */
export interface ActionResult { ok: boolean; msg?: string; /** Golpe que acertou (ADR 0189): dano efetivo, crítico e abate, para o marcador de acerto. */ hit?: { damage: number; crit: boolean; dead: boolean }; /** A ferramenta na mão quebrou nesta ação (toca o estilhaço; ADR 0067). */ broken?: boolean; /** Porta: ficou aberta (true) ou fechada (false) depois do uso (ADR 0102). */ open?: boolean }
const FULL: ActionResult = { ok: false, msg: 'Mochila cheia' };
/** Fragmentos de cobre que um veio solta (provisório, ADR 0063). */
export const COPPER_YIELD = 2;
/** Brasas de um Veio de Âmbar (ADR 0073): 1 ou 2, decidido pela célula (o mesmo número sempre). */
export const amberYield = (x: number, y: number, z: number): 1 | 2 => (hash2(0xa3b2, x * 31 + z, y) < 0.5 ? 1 : 2);

/** Recolhe um fragmento de superfície à mão: 1 lasca = 1 fragmento. Mochila cheia: a lasca fica no lugar. */
export function collectItem(s: TitanSession, id: string): ActionResult {
  if (id.startsWith('bt:')) return pickBoat(s, id.slice(3)); // o bote vazio se recolhe segurando (ADR 0137)
  if (id.startsWith('reed:')) return collectReed(s, id);
  if (id.startsWith('nut:')) return collectNut(s, id);
  if (id.startsWith('crop:')) return collectCrop(s, id);
  const it = s.volume.gen.surfaceItems.find((i) => i.id === id) ?? s.volume.gen.dryReeds.find((i) => i.id === id) ?? s.volume.gen.plates.find((i) => i.id === id); // lasca legada (v1/v2), haste seca (v7) ou placa de carapaça (v8)
  if (!it || s.collected.has(id)) return { ok: false };
  const item: number = it.item; // 5 = fragmento de rocha, 6 = de gelo, 19 = haste seca, 25 = placa de carapaça (os ids de item do catálogo)
  if (!s.inventory.canAdd(item)) return FULL;
  s.inventory.add(item);
  s.collected.add(id);
  s.collectedRev++;
  return { ok: true };
}

/**
 * Colhe uma planta cultivada adulta (ADR 0083): o junco úmido rende 2 mudas e volta à fase "crescendo"; o ressecado rende 2 hastes secas e volta a muda. A planta nunca é arrancada.
 * Tudo ou nada: sem espaço na mochila, nada muda. Planta ainda crescendo: só avisa.
 */
function collectCrop(s: TitanSession, id: string): ActionResult {
  const p = parseCropId(id), crop = p ? s.crops.get(cropKey(p[0], p[1], p[2])) : undefined;
  const kind = crop ? soilKindFor(crop.species, s.volume.get(crop.x, crop.y - 1, crop.z)) : null;
  if (!crop || !kind) return { ok: false };
  if (isStem(crop.species)) return { ok: false, msg: crop.dir === undefined ? (crop.age >= STEM_MAX_AGE ? 'O caule está maduro: o fruto vem logo' : 'Ainda está crescendo') : 'O fruto está ao lado: quebre-o' }; // o caule não se colhe (ADR 0128)
  if (!isRipe(crop.species, kind, crop.age)) {
    if (!isGarden(crop.species)) return { ok: false, msg: 'Ainda está crescendo' };
    // planta imatura da horta (Wiki, ADR 0144): colher a arranca e rende 1 item da própria semente (1 cenoura, 1 batata, 1 semente de trigo…); só a madura rebrota
    const back = seedOf(crop.species);
    if (!s.inventory.canAdd(back, 1)) return FULL;
    s.inventory.add(back, 1);
    s.crops.delete(cropKey(crop.x, crop.y, crop.z));
    s.metaRev++;
    return { ok: true, msg: `Planta arrancada: 1 ${ITEM_NAMES[back]?.toLowerCase() ?? 'semente'}` };
  }
  const h = harvestOf(crop.species, kind);
  const cell = (Math.imul(crop.x, 73856093) ^ Math.imul(crop.z, 83492791)) | 0, salt = crop.y + s.days * 1009 + Math.floor(s.time * 1000);
  const base = h.countMax ? h.count + Math.floor(hash2(s.seed, cell, salt + 77) * (h.countMax - h.count + 1)) : h.count; // cenoura e batata: 1–4 (Wiki, dono em 02/12/2026)
  const count = base + (hash2(s.seed, cell, salt + 991) < bonusOf(s.hero).cropExtraChance ? 1 : 0); // título de Colheita: chance de 1 item a mais (ADR 0243)
  // colheita de qualquer planta madura (ADR 0159: opção C aprovada, estendida ao junco e à noz pelo dono): a planta sai e o produto e as sementes caem no chão, como a quebra de um bloco
  const key = `${crop.x},${crop.y},${crop.z}:s${s.days}:${Math.floor(s.time * 1000)}`;
  s.crops.delete(cropKey(crop.x, crop.y, crop.z));
  restDrop(s, `colheita:${key}`, h.item, crop.x, crop.y, crop.z, count);
  let extraN = 0;
  if (h.extra) { // além do produto, sementes sorteadas (beterraba: 1–4, Wiki)
    extraN = h.extra.min + Math.floor(hash2(s.seed, cell, salt) * (h.extra.max - h.extra.min + 1));
    restDrop(s, `colheita-semente:${key}`, h.extra.item, crop.x, crop.y, crop.z, extraN);
  }
  s.metaRev++;
  awardCrop(s, h.label); // XP da colheita madura (ADR 0239)
  return { ok: true, msg: `${count} ${h.label}${extraN ? ` e ${extraN} ${extraN > 1 ? 'sementes' : 'semente'}` : ''} no chão` };
}

/** A célula de cima do bloco apontado está livre para uma planta (ar, sem item, planta ou pilha solta)? */
/** A comida na mão que também é semente (cenoura, batata, tomate e a noz) se planta quando o toque cai em terra de cultivo livre; senão o toque come (ADR 0144). */
export function canPlantHeld(s: TitanSession, hit: Hit, item: number): boolean {
  const mush = blockOfItem(item);
  if (mush !== null && isMushroom(mush)) { // cogumelo (ADR 0237): planta onde a célula de fora do toque está livre e tem apoio firme embaixo; senão o toque come
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    return !hit.item && s.volume.get(x, y, z) === T.AIR && mushroomSoil(s.volume.get(x, y - 1, z)) && !s.items.at(x, y, z);
  }
  const garden = gardenSpeciesOf(item);
  return !!garden && hit.ny === 1 && !hit.item && plantableSoil(garden, s.volume.get(hit.x, hit.y, hit.z)) && plantSpotFree(s, hit);
}

function plantSpotFree(s: TitanSession, hit: Hit): boolean {
  const x = hit.x, y = hit.y + 1, z = hit.z;
  const busy = s.items.at(x, y, z) || [...s.drops.values()].some((d) => d.x === x && d.y === y && d.z === z);
  return s.volume.get(x, y, z) === T.AIR && !busy && !s.crops.has(cropKey(x, y, z));
}

/** A Noz na mão se planta aqui? Só no topo da areia ocre com a célula de cima livre; senão o toque come (ADR 0083). */
export const canPlantNut = (s: TitanSession, hit: Hit): boolean => hit.ny === 1 && !hit.item && plantableSoil('noz', s.volume.get(hit.x, hit.y, hit.z)) && plantSpotFree(s, hit);

/** Planta a muda (junco de vidro: úmida dá junco de vidro, ocre dá ressecado) ou a Noz (só na ocre) no topo de uma areia. Gasta 1; a célula de cima precisa estar livre. */
function plantCrop(s: TitanSession, hit: Hit, slot: number, species: Species): ActionResult {
  if (hit.ny !== 1 || !plantableSoil(species, s.volume.get(hit.x, hit.y, hit.z))) return { ok: false, msg: gardenSpeciesOf(seedOf(species)) ? 'Isto se planta no topo da terra arada' : 'A muda se planta no topo da areia' };
  if (!plantSpotFree(s, hit)) return { ok: false };
  const x = hit.x, y = hit.y + 1, z = hit.z;
  s.crops.set(cropKey(x, y, z), { x, y, z, age: 0, species });
  s.inventory.consume(slot);
  s.metaRev++;
  return { ok: true };
}

/**
 * Planta uma cultura da horta na célula `(x, y, z)` (o solo é `y − 1`) com a semente da `inv` (a do jogador ou a bolsa de um NPC; ADR 0160, Fase 3). Mesmas regras do plantio do jogador:
 * terra arada, célula de cima livre (sem planta nem item solto). Gasta 1 semente; `false` e nada muda se algo falta.
 */
export function plantGardenAt(s: TitanSession, inv: Inventory, x: number, y: number, z: number, species: Species): boolean {
  if (!isGarden(species) || !plantableSoil(species, s.volume.get(x, y - 1, z)) || !plantSpotFree(s, { x, y: y - 1, z, nx: 0, ny: 1, nz: 0 })) return false;
  const seed = seedOf(species), slot = [...Array(SLOTS).keys()].find((i) => inv.get(i)?.item === seed);
  if (slot === undefined || !inv.consume(slot)) return false;
  s.crops.set(cropKey(x, y, z), { x, y, z, age: 0, species });
  s.metaRev++;
  return true;
}

/** A célula tem piso firme para uma esteira? O bloco de baixo precisa ocupar a célula até o topo (cubo inteiro, laje superior ou dupla). */
export const matSupported = (s: TitanSession, x: number, y: number, z: number): boolean => isSolid(s.volume.get(x, y - 1, z)) && blockSpan(s.volume.get(x, y - 1, z))[1] >= 1;

/** O bloco de apoio de uma escada foi quebrado: cada escada presa à face dele (a frente aponta para fora da célula) cai como item solto. */
function releaseLadders(s: TitanSession, x: number, y: number, z: number): void {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const id = s.volume.get(x + dx, y, z + dz), [fx, fz] = isLadder(id) ? ladderFacing(ladderTurn(id)) : [0, 0];
    if (isLadder(id) && fx === dx && fz === dz && s.volume.remove(x + dx, y, z + dz)) spillBlock(s, Item.ESCADA, 1, x + dx, y, z + dz);
  }
}

/** A tocha em pé precisa do topo de um cubo (ou de uma laje superior) embaixo; a de parede, da lateral de um cubo inteiro. Folhas não servem (Wiki, ADR 0121). */
export const torchTopSupport = (id: number): boolean => isSolid(id) && !isLeaves(id) && blockSpan(id)[1] >= 1;
export const torchSideSupport = (id: number): boolean => isFull(id) && !isLeaves(id);

/** O bloco de um apoio foi quebrado: a tocha em pé logo acima e as de parede presas a ele caem como item solto (Wiki: a tocha solta-se quando o apoio some). */
function releaseTorches(s: TitanSession, x: number, y: number, z: number): void {
  const drop = (tx: number, ty: number, tz: number): void => { if (s.volume.remove(tx, ty, tz)) spillBlock(s, Item.TOCHA, 1, tx, ty, tz); };
  if (s.volume.get(x, y + 1, z) === T.TORCH) drop(x, y + 1, z);
  if (s.volume.get(x, y + 1, z) === T.CAMPFIRE) { if (s.volume.remove(x, y + 1, z)) spillBlock(s, Item.FOGUEIRA, 1, x, y + 1, z); } // a Fogueira também cai sem o apoio (ADR 0146)
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const id = s.volume.get(x + dx, y, z + dz);
    if (isWallTorch(id)) { const [fx, fz] = ladderFacing(wallTorchTurn(id)); if (fx === dx && fz === dz) drop(x + dx, y, z + dz); } // a chama aponta para longe do apoio
  }
}

/**
 * Botes (ADR 0137). Com o bote na mão, o toque na superfície da água o põe lá (o casco precisa caber só em água, sem outro bote em cima); tocar no bote embarca; pular desembarca; segurar num bote vazio o recolhe como item.
 */
export function placeBoat(s: TitanSession, hit: Hit, slot: number, kind: number): ActionResult {
  const v = s.volume, x = hit.x + 0.5, z = hit.z + 0.5;
  if (hit.item || !boatWater(v, x, z)) return { ok: false, msg: 'O bote se põe na superfície da água' };
  if (!boatFits(v, x, z, s.yaw)) return { ok: false, msg: 'Falta água para o bote' };
  if (s.boats.length >= 64 || s.boats.some((b) => Math.hypot(b.x - x, b.z - z) < 1.6)) return { ok: false, msg: 'Já há um bote aqui' };
  s.boats.push({ id: newBoatId(s.boats), kind, x, y: BOAT_Y, z, yaw: s.yaw });
  s.inventory.consume(slot);
  s.metaRev++;
  return { ok: true, msg: BOAT_NAMES[kind] };
}

/** Embarca no bote `id`, se está ao alcance e o jogador não está em outro. */
export function mountBoat(s: TitanSession, id: string): ActionResult {
  const b = s.boats.find((e) => e.id === id);
  if (!b || s.boatRide) return { ok: false };
  if (Math.hypot(b.x - s.body.x, b.z - s.body.z) > BOAT_REACH + 1.5) return { ok: false, msg: 'Longe demais do bote' };
  s.boatRide = { id, speed: 0 };
  const p = boatSeat(b);
  s.body.x = p.x; s.body.y = p.y; s.body.z = p.z; s.body.vx = s.body.vy = s.body.vz = 0; s.body.inLiquid = false; s.body.onGround = true;
  return { ok: true, msg: 'A bordo · W e S remam, A e D giram, pular desembarca' };
}

/** Desembarca: o jogador sai da cabine para cima do bote (e cai na água, se for o caso). */
export function dismountBoat(s: TitanSession): void {
  const ride = s.boatRide, b = ride && s.boats.find((e) => e.id === ride.id);
  s.boatRide = null;
  if (b) { s.body.x = b.x; s.body.z = b.z; s.body.y = b.y + 0.6; s.body.vx = s.body.vy = s.body.vz = 0; }
}

/** Recolhe o bote vazio: volta como item (ou cai ao lado se a mochila está cheia). */
export function pickBoat(s: TitanSession, id: string): ActionResult {
  const i = s.boats.findIndex((e) => e.id === id), b = s.boats[i];
  if (!b) return { ok: false };
  if (s.boatRide?.id === id) return { ok: false, msg: 'Desça antes de recolher o bote' };
  const item = Item.BOTE_CARVALHO + b.kind;
  s.boats.splice(i, 1);
  s.metaRev++;
  if (s.inventory.canAdd(item, 1)) s.inventory.add(item, 1);
  else { let n = 0; while (s.drops.has(`m:bote:${n}`)) n++; restDrop(s, `m:bote:${n}`, item, b.x, LAKE_LAST_Y + 1, b.z, 1); }
  return { ok: true, msg: BOAT_NAMES[b.kind] };
}

/**
 * Flora marinha (ADR 0135). Erva marinha e alga se plantam **dentro da água**, na célula vizinha da face apontada: a célula precisa ser água (com mais água em cima, para o jogador nunca abrir buraco na superfície) e ter piso — cubo
 * inteiro para a erva marinha; cubo inteiro ou outra alga para a alga, que se estende para cima (a ponta vira corpo). Plantar gasta 1 item.
 */
function placeWaterPlant(s: TitanSession, hit: Hit, slot: number, block: number): ActionResult {
  const kelp = block === T.KELP, label = kelp ? 'A alga' : isCoralPlant(block) || isCoralFan(block) ? (isCoralFan(block) ? 'A gorgônia' : 'O coral') : 'A erva marinha';
  const v = s.volume, x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  if (hit.item || !v.editable(x, y, z) || v.get(x, y, z) !== T.LAKE || v.get(x, y + 1, z) !== T.LAKE) return { ok: false, msg: `${label} se planta dentro da água, sob a superfície` };
  const below = v.get(x, y - 1, z);
  if (!(isFull(below) || (kelp && (below === T.KELP || below === T.KELP_TOP)))) return { ok: false, msg: 'Precisa de um piso firme' };
  if (!v.set(x, y, z, kelp ? T.KELP_TOP : block)) return { ok: false };
  if (kelp && below === T.KELP_TOP) v.set(x, y - 1, z, T.KELP); // a ponta anterior vira corpo
  s.inventory.consume(slot);
  return { ok: true };
}

/** O apoio de uma planta aquática sumiu: as plantas empilhadas acima caem como item (a alga em coluna, a erva alta pela metade de cima); quebrar a metade de cima da erva alta leva também a de baixo. */
function releaseWaterPlants(s: TitanSession, x: number, y: number, z: number, was: number): void {
  if (was === T.SEAGRASS_TALL_TOP && s.volume.get(x, y - 1, z) === T.SEAGRASS_TALL && s.volume.remove(x, y - 1, z)) spillBlock(s, Item.ERVA_MARINHA, 1, x, y - 1, z);
  for (let yy = y + 1; isWaterPlant(s.volume.get(x, yy, z)); yy++) {
    const item = itemOfBlock(s.volume.get(x, yy, z));
    if (!s.volume.remove(x, yy, z)) break;
    if (item !== null) spillBlock(s, item, 1, x, yy, z);
  }
}

/** O apoio de uma muda ou de um cogumelo foi quebrado (ADR 0217, 0237): a planta sai do lugar e cai como item solto. */
function releaseSapling(s: TitanSession, x: number, y: number, z: number): void {
  const id = s.volume.get(x, y, z), item = isSmallPlant(id) ? itemOfBlock(id) : null;
  if (item === null || !s.volume.remove(x, y, z)) return;
  spillBlock(s, item, 1, x, y, z);
}

/** Passo do fluxo da água sobre a sessão (ADR 0218): a água leva tocha, esteira e muda como item e arranca a planta cultivada. Devolve se algo mudou. */
export function stepWater(s: TitanSession, dt: number): boolean {
  return tickWater(s.volume, dt, {
    crop: (x, y, z) => s.crops.has(cropKey(x, y, z)),
    washed: (x, y, z, id) => { if (id === 0) releaseCrop(s, x, y, z); else { const item = itemOfBlock(id); if (item !== null) spillBlock(s, item, 1, x, y, z); } },
  });
}

/** O piso de uma esteira foi quebrado: a esteira sai do lugar e cai como item solto. */
function releaseMat(s: TitanSession, x: number, y: number, z: number): void {
  if (!isMat(s.volume.get(x, y, z)) || !s.volume.remove(x, y, z)) return;
  spillBlock(s, Item.ESTEIRA, 1, x, y, z);
}

/** Coloca a cama de Junco (ADR 0090): o pé na célula apontada e a cabeceira uma adiante, no sentido do olhar; as duas precisam estar livres e sobre piso firme. */
function placeBed(s: TitanSession, hit: Hit, slot: number, color = -1, wood = 0): ActionResult {
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz, turn = bedTurnFacing(s.yaw), [fx, fz] = ladderFacing(turn), hx = x + fx, hz = z + fz;
  const occupied = s.items; // só as lascas legadas barram; o item solto é deslocado (ADR 0098)
  for (const [cx, cz] of [[x, z], [hx, hz]]) {
    if (!matSupported(s, cx, y, cz)) return { ok: false, msg: 'A cama precisa de piso firme nas duas células' };
    if (!canPlaceAt(s.volume, s.body, cx, y, cz, occupied, [0, BED_HEIGHT])) return { ok: false };
  }
  const plan = planDisplace(s, [[x, y, z], [hx, y, hz]]); // item solto nas células da cama vai para o lado (ADR 0098)
  if (!plan) return { ok: false, msg: 'Há um item no local e não há espaço ao lado para ele' };
  if (!s.volume.place(x, y, z, bedFootId(turn, color, wood))) return { ok: false };
  if (!s.volume.place(hx, y, hz, bedHeadId(turn, color, wood))) { s.volume.remove(x, y, z); return { ok: false }; }
  applyDisplace(s, plan);
  s.inventory.consume(slot);
  return { ok: true };
}

/** Quebrar qualquer metade tira a cama inteira e devolve uma cama como item solto. */
function breakBed(s: TitanSession, x: number, y: number, z: number): ActionResult {
  const id = s.volume.get(x, y, z);
  if (!isBed(id) || !s.volume.breakable(x, y, z)) return { ok: false };
  const [dx, dz] = bedPartnerOffset(id), px = x + dx, pz = z + dz, color = bedColor(id);
  s.volume.remove(x, y, z);
  if (isBed(s.volume.get(px, y, pz)) && bedTurn(s.volume.get(px, y, pz)) === bedTurn(id)) s.volume.remove(px, y, pz);
  const fx = isBedFoot(id) ? x : px, fz = isBedFoot(id) ? z : pz;
  spillBlock(s, color < 0 ? Item.CAMA : bedItemOf(bedWood(id), color), 1, fx, y, fz); // a cama devolvida é a da mesma cor e madeira (ADR 0153 e 0187)
  return { ok: true };
}

/** Dobradiça automática (ADR 0102): padrão à esquerda; se a porta vizinha da esquerda (mesmo giro) tem a dobradiça à esquerda, a nova prende à direita e as duas abrem simétricas. */
export function doorHingeFor(v: TitanSession['volume'], x: number, y: number, z: number, turn: number): boolean {
  const [rx, rz] = doorRight(turn), left = v.get(x - rx, y, z - rz);
  return isDoor(left) && !isDoorUpper(left) && doorTurn(left) === turn && !isDoorHingeRight(left);
}

/** Porta de Junco (ADR 0102): ocupa a célula e a de cima; a frente fica voltada para quem a põe, a folha rente à borda dele; precisa de piso firme e das duas células livres. */
function placeDoor(s: TitanSession, hit: Hit, slot: number, family = 0): ActionResult {
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz, turn = marcoTurnFacing(s.yaw);
  if (!matSupported(s, x, y, z)) return { ok: false, msg: 'A porta precisa de piso firme' };
  if (!canPlaceAt(s.volume, s.body, x, y, z, s.items, [0, 1])) return { ok: false };
  if (!canPlaceAt(s.volume, s.body, x, y + 1, z, s.items, [0, 1])) return { ok: false, msg: 'Falta espaço em cima para a porta' };
  const plan = planDisplace(s, [[x, y, z], [x, y + 1, z]]);
  if (!plan) return { ok: false, msg: 'Há um item no local e não há espaço ao lado para ele' };
  const hinge = doorHingeFor(s.volume, x, y, z, turn);
  if (!s.volume.place(x, y, z, doorId(turn, hinge, false, false, family))) return { ok: false };
  if (!s.volume.place(x, y + 1, z, doorId(turn, hinge, false, true, family))) { s.volume.remove(x, y, z); return { ok: false }; }
  applyDisplace(s, plan);
  s.inventory.consume(slot);
  return { ok: true };
}

/** Quebrar qualquer metade tira a porta inteira e devolve uma porta como item solto. */
function breakDoor(s: TitanSession, x: number, y: number, z: number): ActionResult {
  const id = s.volume.get(x, y, z);
  if (!isDoor(id) || !s.volume.breakable(x, y, z)) return { ok: false };
  const ly = isDoorUpper(id) ? y - 1 : y;
  for (const yy of [ly, ly + 1]) if (isDoor(s.volume.get(x, yy, z))) s.volume.remove(x, yy, z);
  const fam = doorFamily(id);
  spillBlock(s, fam === 0 ? Item.PORTA_JUNCO : Item.PORTA_CARVALHO + fam - 1, 1, x, ly, z);
  return { ok: true };
}

/**
 * Abrir ou fechar a porta (ADR 0102): troca as duas metades de uma vez; uma porta dupla (a vizinha do lado livre, mesmo giro e dobradiça oposta) acompanha. Fechar não vale com o corpo
 * dentro da faixa da folha (o jogador não fica preso na porta).
 */
/** Portão de madeira (ADR 0140): abre **para longe** de quem o usa (o giro é a direção do vão) e não abre se algo sólido ocupa a célula para onde as folhas recolhem; fechado, o corpo não pode estar no painel. */
function useGate(s: TitanSession, x: number, y: number, z: number, id: number): ActionResult {
  const b = s.body, turn = gateTurn(id), wood = woodOf(id);
  if (isGateOpen(id)) { // fechar: o painel de 4 px ocupa o meio da célula
    const cb = blockBoxes(gateId(wood, turn, false))?.[0];
    if (cb && b.x + BODY_HALF > x + cb[0] && b.x - BODY_HALF < x + cb[3] && b.z + BODY_HALF > z + cb[2] && b.z - BODY_HALF < z + cb[5] && b.y < y + 1.5 && b.y + BODY_HEIGHT > y) return { ok: false, msg: 'Tem alguém no caminho' };
    s.volume.set(x, y, z, gateId(wood, turn, false));
    return { ok: true, open: false };
  }
  const [fx, fz] = ladderFacing(turn), side = (b.x - (x + 0.5)) * fx + (b.z - (z + 0.5)) * fz; // quem está do lado do giro faz o portão abrir para o lado contrário
  const t = side > 0 ? (turn + 2) % 4 : turn, [ox, oz] = ladderFacing(t);
  if (isSolidBlock(s.volume.get(x + ox, y, z + oz))) return { ok: false, msg: 'O portão não abre: tem algo no caminho' }; // Wiki: não abre se há bloco na meia célula do vão
  s.volume.set(x, y, z, gateId(wood, t, true));
  return { ok: true, open: true };
}

/** Alçapão (ADR 0141): abre e fecha na hora; não troca de estado com o corpo dentro da caixa nova (o jogador não fica preso). */
function useTrapdoor(s: TitanSession, x: number, y: number, z: number, id: number): ActionResult {
  const next = trapdoorToggled(id), b = s.body;
  for (const cb of blockBoxes(next) ?? []) if (b.x + BODY_HALF > x + cb[0] && b.x - BODY_HALF < x + cb[3] && b.z + BODY_HALF > z + cb[2] && b.z - BODY_HALF < z + cb[5] && b.y < y + cb[4] && b.y + BODY_HEIGHT > y + cb[1]) return { ok: false, msg: 'Tem alguém no caminho' };
  s.volume.set(x, y, z, next);
  return { ok: true, open: isTrapdoorOpen(next) };
}

export function useDoor(s: TitanSession, x: number, y: number, z: number): ActionResult {
  const id = s.volume.get(x, y, z);
  if (isGate(id)) return useGate(s, x, y, z, id);
  if (isTrapdoor(id)) return useTrapdoor(s, x, y, z, id);
  if (!isDoor(id)) return { ok: false };
  const ly = isDoorUpper(id) ? y - 1 : y, lo = s.volume.get(x, ly, z);
  if (!isDoor(lo) || isDoorUpper(lo) || !isDoor(s.volume.get(x, ly + 1, z))) return { ok: false };
  const closing = isDoorOpen(lo);
  if (closing) { // a folha fechada ocupa a faixa rente à borda: o corpo não pode estar nela
    const cb = blockBoxes(doorToggled(lo))?.[0], b = s.body;
    if (cb && b.x + BODY_HALF > x + cb[0] && b.x - BODY_HALF < x + cb[3] && b.z + BODY_HALF > z + cb[2] && b.z - BODY_HALF < z + cb[5] && b.y < ly + 2 && b.y + BODY_HEIGHT > ly) return { ok: false, msg: 'Tem alguém no caminho da porta' };
  }
  const flip = (cx: number, cz: number): void => { for (const yy of [ly, ly + 1]) { const d = s.volume.get(cx, yy, cz); if (isDoor(d) && isDoorOpen(d) === closing) s.volume.set(cx, yy, cz, doorToggled(d)); } };
  flip(x, z);
  const [rx, rz] = doorRight(doorTurn(lo)), sgn = isDoorHingeRight(lo) ? -1 : 1, px = x + sgn * rx, pz = z + sgn * rz, pd = s.volume.get(px, ly, pz);
  if (isDoor(pd) && !isDoorUpper(pd) && doorTurn(pd) === doorTurn(lo) && isDoorHingeRight(pd) !== isDoorHingeRight(lo)) flip(px, pz);
  return { ok: true, open: !closing };
}

/**
 * Usar a cama (ADR 0090): guarda o **ponto de retorno** (o pé da cama) e, **à noite**, dorme até o amanhecer (o relógio do dia pula para logo depois do nascer do sol; passar da meia-noite soma um dia).
 * De dia só marca o ponto de retorno.
 */
export function useBed(s: TitanSession, x: number, y: number, z: number, sleep = true): ActionResult {
  const id = s.volume.get(x, y, z);
  if (!isBed(id)) return { ok: false };
  const [dx, dz] = bedPartnerOffset(id), footX = isBedFoot(id) ? x : x + dx, footZ = isBedFoot(id) ? z : z + dz;
  s.spawn = { x: footX, y, z: footZ };
  s.metaRev++;
  if (!canSleep(s.time, s.weather.raining && hasWeather(s.volume.gen.world))) return { ok: true, msg: 'Ponto de retorno marcado. Só se dorme à noite.' };
  if (grunhoNearBed(s.grunhos, x, y, z)) return { ok: true, msg: 'Ponto de retorno marcado. Não dá para dormir: há um Grunho por perto.' }; // Wiki, adaptada (ADR 0153)
  if (!sleep) return { ok: true, msg: 'Ponto de retorno marcado.' }; // na sala a noite só passa com todos na cama (ADR 0104): quem deita só marca o ponto
  const wake = tickFrac(WAKE_TICKS);
  if (s.time > wake) s.days++;
  s.time = wake;
  clearWeather(s.weather); // dormir limpa o tempo, sem mexer no cronômetro (Wiki)
  const gifts = catGifts(s, { x: footX, y, z: footZ }, 'eu', Math.random);
  return { ok: true, msg: gifts ? 'Você dormiu até o amanhecer. Seu gato deixou um presente.' : 'Você dormiu até o amanhecer. Ponto de retorno marcado.' };
}

/** Ao acordar (ADR 0258; Wiki "Cat"): cada gato de `owner` a até `CAT_GIFT.range` m da cama deixa um presente com chance `CAT_GIFT.chance`. Devolve quantos presentes caíram. */
export function catGifts(s: TitanSession, bed: { x: number; y: number; z: number }, owner: string, rng: () => number): number {
  let n = 0;
  for (const f of s.fauna) {
    if (f.kind !== 'gato' || f.owner !== owner || Math.hypot(f.body.x - bed.x, f.body.z - bed.z) > CAT_GIFT.range || Math.abs(f.body.y - bed.y) > 6) continue;
    if (rng() >= CAT_GIFT.chance) continue;
    restDrop(s, `presente:${f.id}:${s.days}`, giftFor(rng()), f.body.x, f.body.y, f.body.z, 1); n++;
  }
  return n;
}

/** Onde renascer: ao lado da cama do ponto de retorno (uma célula livre e firme em volta das duas), olhando para ela; `null` se não há ponto, a cama sumiu ou não há lugar (volta à chegada). */
export function bedSpawn(s: TitanSession): { x: number; y: number; z: number; yaw: number } | null {
  const p = s.spawn;
  if (!p || !isBedFoot(s.volume.get(p.x, p.y, p.z))) return null;
  const [fx, fz] = ladderFacing(bedTurn(s.volume.get(p.x, p.y, p.z))), cells = [[p.x, p.z], [p.x + fx, p.z + fz]];
  const isBedCell = (cx: number, cz: number): boolean => cells.some(([a, b]) => a === cx && b === cz);
  for (const [cx, cz] of cells) for (const [dx, dz] of [[fz, fx], [-fz, -fx], [-fx, -fz], [fx, fz]]) { // primeiro os lados da cama, depois as pontas
    const nx = cx + dx, nz = cz + dz;
    if (isBedCell(nx, nz) || s.volume.get(nx, p.y, nz) !== T.AIR || s.volume.get(nx, p.y + 1, nz) !== T.AIR || !matSupported(s, nx, p.y, nz)) continue;
    return { x: nx + 0.5, y: p.y, z: nz + 0.5, yaw: Math.atan2(-(cx - nx), -(cz - nz)) };
  }
  return null;
}

/** O apoio de uma planta cultivada foi quebrado: ela some e devolve a muda como item solto. */
function releaseCrop(s: TitanSession, x: number, y: number, z: number): void {
  const crop = s.crops.get(cropKey(x, y, z));
  if (!crop) return;
  s.crops.delete(cropKey(x, y, z));
  s.metaRev++;
  const n = isStem(crop.species) ? Math.floor(hash2(s.seed, (Math.imul(x, 73856093) ^ Math.imul(z, 83492791)) | 0, y + s.days * 1009 + Math.floor(s.time * 1000)) * 4) : 1; // caule quebrado: 0–3 sementes (Wiki, ADR 0128); as outras plantas devolvem a muda
  if (n > 0) dropShard(s, seedOf(crop.species), x, y, z, n);
}

/** Junco de vidro à mão (ADR 0045): 1 junco = 1 item; mochila cheia deixa a planta no lugar. A planta recolhida não volta (o id fica em `collected`, que já vai no save). */
function collectReed(s: TitanSession, id: string): ActionResult {
  const m = /^reed:(-?\d+),(-?\d+),(-?\d+)$/.exec(id);
  if (!m || s.items.at(Number(m[1]), Number(m[2]), Number(m[3])) !== id) return { ok: false };
  if (!s.inventory.canAdd(Item.GLASS_REED)) return FULL;
  s.inventory.add(Item.GLASS_REED);
  s.collected.add(id);
  s.collectedRev++;
  return { ok: true };
}

/**
 * Colhe uma planta de Noz de Duna (ADR 0060): rende `NUT_YIELD` nozes de uma vez e a planta passa a rebrotar (`regrow`, `NUT_REGROW_S` s de jogo ativo). Só colhe se as 4 couberem na mochila
 * (tudo ou nada); a planta colhida continua no mundo, sem frutos.
 */
function collectNut(s: TitanSession, id: string): ActionResult {
  if (s.regrow.has(id) || !/^nut:(-?\d+),(-?\d+),(-?\d+)$/.test(id)) return { ok: false };
  const m = /^nut:(-?\d+),(-?\d+),(-?\d+)$/.exec(id)!;
  if (s.items.at(Number(m[1]), Number(m[2]), Number(m[3])) !== id) return { ok: false };
  if (!s.inventory.canAdd(Item.NOZ, NUT_YIELD)) return FULL;
  s.inventory.add(Item.NOZ, NUT_YIELD);
  s.regrow.set(id, NUT_REGROW_S);
  s.collectedRev++;
  return { ok: true, msg: `${NUT_YIELD} nozes colhidas` };
}

/** Come uma unidade do item do espaço (ADR 0060): precisa ser comida e a fome não pode estar cheia. Muda fome e inventário juntos. */
export function eatFromSlot(s: TitanSession, slot: number): ActionResult {
  const stack = s.inventory.get(slot);
  if (stack && isMilkBucket(stack.item)) { s.inventory.replace(slot, Item.BALDE_MADEIRA); return { ok: true, msg: 'Você bebeu o leite' }; } // ADR 0208: o Orvalis não tem efeitos; só devolve o balde vazio (mantém o desgaste)
  const food = stack ? foodOf(stack.item) : null;
  if (!stack || !food) return { ok: false };
  if (!eat(s.vitals, food)) return { ok: false, msg: 'Sem fome agora' };
  const poison = poisonOf(stack.item); // veneno do alimento (ADR 0254)
  s.inventory.consume(slot);
  if (poison > 0) { applyPoison(s.vitals, poison); return { ok: true, msg: 'Você foi envenenado' }; }
  return { ok: true };
}

/**
 * Braseiro como bloco com estado (ADR 0068): o estado (`session.furnaces`) nasce na primeira vez que se abre ou se mexe no braseiro. Mover entre mochila e espaços é **tudo ou nada**
 * e atualiza as duas pontas juntas.
 */
export function furnaceAt(s: TitanSession, x: number, y: number, z: number): FurnaceState | null {
  const id = s.volume.get(x, y, z);
  if (!rulesOf(id)) return null; // Braseiro (Titã) ou Fornalha (Orvalis, ADR 0120): o mesmo estado, regras do bloco
  const k = furnaceKey(x, y, z);
  let f = s.furnaces.get(k);
  if (!f) { f = newFurnace(); s.furnaces.set(k, f); s.metaRev++; }
  return f;
}

/** Leva a pilha do espaço da mochila para a entrada ou o combustível: só item que serve; espaço vazio recebe tudo, o mesmo item soma até o limite, outro item não troca. */
export function furnaceMoveIn(s: TitanSession, x: number, y: number, z: number, slot: 'input' | 'fuel', invSlot: number): ActionResult {
  const f = furnaceAt(s, x, y, z), st = s.inventory.get(invSlot);
  if (!f || !st) return { ok: false };
  const rules = rulesOf(s.volume.get(x, y, z))!;
  if (!accepts(slot, st.item, rules.station)) return { ok: false, msg: slot === 'fuel' ? 'Isso não queima' : rules.station === 'furnace' ? 'A fornalha não cozinha isso' : 'O braseiro não cozinha isso' };
  const cur = f[slot];
  if (cur && cur.item !== st.item) return { ok: false, msg: 'O espaço já tem outro item' };
  const room = maxStack(st.item) - (cur?.count ?? 0), n = Math.min(room, st.count);
  if (n <= 0) return { ok: false, msg: 'O espaço está cheio' };
  f[slot] = { item: st.item, count: (cur?.count ?? 0) + n };
  for (let i = 0; i < n; i++) s.inventory.consume(invSlot);
  s.metaRev++;
  return { ok: true };
}

/** Tira a pilha de um espaço do braseiro para a mochila (tudo ou nada: sem espaço para ela, nada muda). */
export function furnaceTakeOut(s: TitanSession, x: number, y: number, z: number, slot: FurnaceSlot): ActionResult {
  const f = furnaceAt(s, x, y, z), st = f?.[slot];
  if (!f || !st) return { ok: false };
  if (!s.inventory.canAdd(st.item, st.count)) return FULL;
  s.inventory.add(st.item, st.count);
  f[slot] = null;
  s.metaRev++;
  return { ok: true };
}

/**
 * Baú de Rocha e Junco (ADR 0089): o conteúdo (18 espaços) é estado da sessão, criado na primeira vez que se abre. Guardar e retirar são **tudo ou nada** e mudam mochila e baú juntos.
 */
export function chestAt(s: TitanSession, x: number, y: number, z: number): ChestState | null {
  const id = s.volume.get(x, y, z);
  if (!isChest(id)) return null;
  const k = furnaceKey(x, y, z);
  let c = s.chests.get(k);
  if (!c) { c = newChest(chestSlotsOf(id)); s.chests.set(k, c); }
  return c;
}

/** Guarda a pilha inteira do espaço `invSlot` (hotbar ou mochila) no baú. Sem espaço para ela inteira, nada muda. */
export function chestMoveIn(s: TitanSession, x: number, y: number, z: number, invSlot: number): ActionResult {
  const c = chestAt(s, x, y, z), st = s.inventory.get(invSlot);
  if (!c || !st || invSlot >= SLOTS) return { ok: false };
  if (chestRoom(c, st.item) < st.count) return { ok: false, msg: 'Baú cheio' };
  const taken = s.inventory.take(invSlot)!;
  chestPut(c, taken);
  s.metaRev++;
  return { ok: true };
}

/** Tira a pilha do espaço `slot` do baú para a mochila (tudo ou nada: sem espaço para ela, fica). */
export function chestTakeOut(s: TitanSession, x: number, y: number, z: number, slot: number): ActionResult {
  const c = chestAt(s, x, y, z), st = c && Number.isInteger(slot) && slot >= 0 && slot < c.length ? c[slot] : null;
  if (!c || !st) return { ok: false };
  if (!s.inventory.canAdd(st.item, st.count)) return FULL;
  s.inventory.add(st.item, st.count, st.wear ?? 0);
  c[slot] = null;
  s.metaRev++;
  return { ok: true };
}

/** Quebrar o baú **cospe o conteúdo** no chão (uma pilha por espaço ocupado) e apaga o estado. */
function spillChest(s: TitanSession, x: number, y: number, z: number): void {
  const k = furnaceKey(x, y, z), c = s.chests.get(k);
  if (!c) return;
  const ry = y; // o conteúdo cai por gravidade (ADR 0098)
  c.forEach((st, n) => {
    if (!st) return;
    const id = `k:${x},${y},${z}:${n}`;
    s.drops.set(id, { id, item: st.item, ...(st.count > 1 ? { count: st.count } : {}), ...(st.wear ? { wear: st.wear } : {}), x, y: ry, z });
    s.dropsRev++;
  });
  s.chests.delete(k); s.metaRev++;
}

/** Quebrar o braseiro **cospe o conteúdo** no chão (entrada, combustível e saída) e apaga o estado. */
function spillFurnace(s: TitanSession, x: number, y: number, z: number): void {
  const k = furnaceKey(x, y, z), f = s.furnaces.get(k);
  if (!f) return;
  const ry = y;
  (['input', 'fuel', 'output'] as const).forEach((slot, n) => {
    const st = f[slot];
    if (!st) return;
    const id = `f:${x},${y},${z}:${n}`;
    s.drops.set(id, { id, item: st.item, ...(st.count > 1 ? { count: st.count } : {}), x, y: ry, z });
    s.dropsRev++;
  });
  s.furnaces.delete(k); s.metaRev++;
}

/** Botão de quebrar/recolher no alvo: fragmento de superfície → coleta; bloco ou lanterna → volta como item, se couber. */
/**
 * Desgasta a ferramenta do espaço escolhido pela ação feita (ADR 0067). Sem ferramenta na mão ou ação sem custo: nada. Quebrou → o espaço fica vazio e o resultado diz isso.
 * O combate chama com `{ type: 'attack' }`.
 */
export function wearHeldTool(s: TitanSession, action: WearAction): { broken: boolean; name?: string } {
  const held = s.inventory.get(s.selected);
  if (!held) return { broken: false };
  const cost = wearCost(held.item, action);
  const r = cost > 0 ? s.inventory.damage(s.selected, cost) : null;
  return r?.broken ? { broken: true, name: ITEM_NAMES[held.item] } : { broken: false };
}

/** Botão de quebrar/recolher no alvo: quebrar bloco **desgasta** a ferramenta na mão (picareta −1, adaga −2; recolhimento instantâneo não gasta). */
export function breakOrCollect(s: TitanSession, hit: Hit): ActionResult {
  if (hit.item) return collectItem(s, hit.item);
  const block = s.volume.get(hit.x, hit.y, hit.z);
  const r = breakOrCollectBlock(s, hit);
  if (!r.ok) return r;
  const w = wearHeldTool(s, { type: 'break_block', block });
  return w.broken ? { ...r, broken: true, msg: `${w.name} quebrou` } : r;
}

function breakOrCollectBlock(s: TitanSession, hit: Hit): ActionResult {
  if (hit.item) return collectItem(s, hit.item);
  const { x, y, z } = hit;
  if (!s.volume.breakable(x, y, z)) return { ok: false };
  if (isCobweb(s.volume.get(x, y, z))) return s.volume.remove(x, y, z) ? { ok: true } : { ok: false }; // teia (ADR 0253): some e não deixa nada
  if (isBed(s.volume.get(x, y, z))) return breakBed(s, x, y, z); // as duas metades saem juntas (ADR 0090)
  if (isDoor(s.volume.get(x, y, z))) return breakDoor(s, x, y, z); // idem a porta (ADR 0102)
  if (isCopperVein(s.volume.get(x, y, z))) { // veio de cobre (ADR 0063): só com picareta na mão; solta fragmentos no chão, nunca o bloco
    if (!isPick(s.inventory.get(s.selected)?.item)) return { ok: false, msg: 'Só pó nos dedos. Falta uma picareta.' };
    const reed0 = s.items.at(x, y + 1, z);
    if (!s.volume.remove(x, y, z)) return { ok: false };
    dropShard(s, Item.COPPER_SHARD, x, y, z, COPPER_YIELD);
    releaseReed(s, reed0, x, y + 1, z);
    return { ok: true };
  }
  if (isAmberVein(s.volume.get(x, y, z))) { // veio de âmbar (ADR 0073): só com picareta; solta 1–2 brasas (pelo hash da célula, sempre o mesmo número)
    if (!isPick(s.inventory.get(s.selected)?.item)) return { ok: false, msg: 'Só pó nos dedos. Falta uma picareta.' };
    const reed0 = s.items.at(x, y + 1, z);
    if (!s.volume.remove(x, y, z)) return { ok: false };
    dropShard(s, Item.EMBER, x, y, z, amberYield(x, y, z));
    releaseReed(s, reed0, x, y + 1, z);
    return { ok: true };
  }
  const reed = s.items.at(x, y + 1, z); // junco que se apoia neste bloco: sem o apoio ele cai como item
  if (s.volume.get(x, y, z) === T.EMBER) {
    // depósito de brasa: rende só a brasa, solta no chão (como a lasca do veio); o minério some e não se recria
    if (!s.volume.remove(x, y, z)) return { ok: false };
    dropShard(s, Item.EMBER, x, y, z);
    releaseReed(s, reed, x, y + 1, z);
    return { ok: true };
  }
  const item = itemOfBlock(s.volume.get(x, y, z));
  if (item === null) return { ok: false };
  const count = s.volume.get(x, y, z) === T.MELON ? 3 + Math.floor(hash2(s.seed, (Math.imul(x, 73856093) ^ Math.imul(z, 83492791)) | 0, y) * 5) : dropCountOf(s.volume.get(x, y, z)); // a laje dupla devolve 2 lajes; a melancia, 3–7 fatias (Wiki, ADR 0128; pelo hash da célula, sempre o mesmo número)
  const block = s.volume.get(x, y, z);
  const direct = item === Item.LANTERN; // a lanterna é o item-chave: vai direto para a mochila e, se não couber, fica no lugar (nunca cai em precipício ou água)
  if (direct && !s.inventory.canAdd(item, count)) return FULL;
  if (!s.volume.remove(x, y, z)) return { ok: false };
  if (direct) s.inventory.add(item, count);
  else if (isLeaves(block)) dropLeafLoot(s, x, y, z, block); // ADR 0216: a folha não solta o bloco; sorteia maçã e graveto (Wiki)
  else if (block === T.GLASS) { /* Wiki: o vidro não solta nada (só com Toque Suave, que o Orvalis não tem; ADR 0150) */ }
  else if (!metalBlockDrops(block, s.inventory.get(s.selected)?.item)) { /* Wiki: bloco de metal sem a picareta do nível certo não solta nada (ADR 0230) */ }
  else if (isOre(block)) { const d = oreDropFor(block, s.inventory.get(s.selected)?.item, x, y, z); if (d) { spillBlock(s, d.item, d.count, x, y, z); awardOre(s, block, BLOCK_NAMES[block] ?? 'Minério'); } } // Wiki: minério só solta com a picareta certa (carvão qualquer uma; cobre e ferro, pedra ou melhor; ADR 0122 e 0226)
  else spillBlock(s, item, count, x, y, z); // ADR 0082: o bloco comum cai no chão e é recolhido por proximidade
  if (block === T.GRASS) { const seed = wildSeedAt(x, y, z); if (seed !== null) spillBlock(s, seed, 1, x, y, z); } // semente silvestre da grama (ADR 0113)
  if (isBrazier(block) || isFurnace(block)) spillFurnace(s, x, y, z); // o conteúdo do braseiro ou da fornalha cai no chão
  if (isChest(block)) spillChest(s, x, y, z); // e o do baú (ADR 0089)
  // veio natural: além do bloco inteiro, solta uma lasca garantida onde estava. O veio some do mapa (a edição grava ar); recolocar rocha/gelo põe o bloco comum,
  // que não solta nada — a fonte não se recria. O id da lasca vem da célula do veio, então não há como soltar duas vezes.
  if (isVein(block)) dropShard(s, block === T.VEIN_ROCK ? 5 : 6, x, y, z);
  releaseReed(s, reed, x, y + 1, z);
  releaseCrop(s, x, y + 1, z);
  releaseMat(s, x, y + 1, z);
  releaseSapling(s, x, y + 1, z);
  releaseLadders(s, x, y, z);
  releaseTorches(s, x, y, z);
  releaseWaterPlants(s, x, y, z, block); // a flora marinha sobre o bloco quebrado (ou acima da alga quebrada) cai (ADR 0135)
  if (isBed(s.volume.get(x, y + 1, z))) breakBed(s, x, y + 1, z); // o piso da cama sumiu
  if (isDoor(s.volume.get(x, y + 1, z))) breakDoor(s, x, y + 1, z); // e o da porta (a metade de baixo está logo acima)
  return { ok: true };
}

/** O bloco de baixo foi quebrado: o junco que estava em cima vira um item solto (a planta é recolhida, como se tivesse sido colhida). */
function releaseReed(s: TitanSession, id: string | null, x: number, y: number, z: number): void {
  if (!id || !id.startsWith('reed:') || s.collected.has(id)) return;
  s.collected.add(id);
  s.collectedRev++;
  dropShard(s, Item.GLASS_REED, x, y, z);
}

/** Pousa uma pilha solta com id próprio na célula de `(x, y, z)` (desce até o apoio): espólio de animal abatido (ADR 0069). */
export function restDrop(s: TitanSession, id: string, item: number, x: number, y: number, z: number, count: number): void {
  if (count < 1 || s.drops.has(id)) return;
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  s.drops.set(id, { id, item, ...(count > 1 ? { count } : {}), x: cx, y: cy, z: cz }  /* cai por gravidade (ADR 0098) */);
  s.dropsRev++;
}

/** Pousa uma lasca perto do ponto de quebra: na célula do veio, descendo até o primeiro apoio sólido. */
function dropShard(s: TitanSession, item: number, x: number, y: number, z: number, count = 1): void {
  const id = `v:${x},${y},${z}`;
  if (s.drops.has(id)) return;
  s.drops.set(id, { id, item, ...(count > 1 ? { count } : {}), x, y, z }); // cai por gravidade (ADR 0098)
  s.dropsRev++;
}

/** Atraso de coleta de um item recém-solto (ADR 0082) e tempo de vida de um drop de bloco, em segundos de jogo ativo. */
export const PICKUP_DELAY_S = 0.5; // 10 ticks da Wiki (ADR 0131)
export const DROP_LIFE_S = 300;

/** O bloco quebrado cai como item solto no centro da célula (ADR 0082): id `b:x,y,z:n` único, atraso de coleta e relógio de vida só de execução (`session.dropFx`). */
function spillBlock(s: TitanSession, item: number, count: number, x: number, y: number, z: number): void {
  let n = 0;
  while (s.drops.has(`b:${x},${y},${z}:${n}`)) n++;
  const id = `b:${x},${y},${z}:${n}`;
  s.drops.set(id, { id, item, ...(count > 1 ? { count } : {}), x, y, z }); // cai por gravidade (ADR 0098)
  s.dropFx.set(id, { delay: PICKUP_DELAY_S, age: 0 });
  s.dropsRev++;
}

/** O que a folha em (x, y, z) solta ao sumir (quebrada ou decaída): maçã e graveto por `leafLoot`, como itens soltos no lugar (ADR 0216). */
export function dropLeafLoot(s: TitanSession, x: number, y: number, z: number, id: number): void {
  for (const [item, count] of leafLoot(s.seed, x, y, z, id)) spillBlock(s, item, count, x, y, z);
}

/** A flecha que erra e crava num bloco (ADR 0192) cai como item solto na última célula livre dela, com atraso de coleta e relógio de vida como o drop de bloco. */
export function dropArrow(s: TitanSession, x: number, y: number, z: number): void {
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  if (cy < -64 || cy > 319) return;
  spillBlock(s, Item.FLECHA, 1, cx, cy, cz);
}

/**
 * Fusão (ADR 0131, adaptação da caixa 0,5 × 0,25 × 0,5 da Wiki ao um-item-por-célula): dois itens **iguais**, sem desgaste, **repousando na mesma célula** e da mesma classe de sumiço viram uma entrada só,
 * se a soma couber na pilha máxima. Fica o de menos idade (mais tempo restante, como a Wiki) e o maior atraso de coleta. Devolve se algo se fundiu.
 */
export function mergeDrops(s: TitanSession): boolean {
  const cells = new Map<string, Drop[]>();
  for (const d of s.drops.values()) {
    if (d.wear || s.dropFx.get(d.id)?.fy !== undefined) continue;
    const k = `${d.x},${d.y},${d.z},${d.item},${everLasts(d.id) ? 1 : 0}`, l = cells.get(k);
    if (l) l.push(d); else cells.set(k, [d]);
  }
  let merged = false;
  for (const l of cells.values()) {
    if (l.length < 2) continue;
    const cap = maxStack(l[0].item), age = (d: Drop): number => s.dropFx.get(d.id)?.age ?? 0;
    l.sort((a, b) => age(a) - age(b) || (a.id < b.id ? -1 : 1));
    let keep = l[0];
    for (let i = 1; i < l.length; i++) {
      const o = l[i], sum = (keep.count ?? 1) + (o.count ?? 1);
      if (sum > cap) { keep = o; continue; }
      const kf = s.dropFx.get(keep.id), of = s.dropFx.get(o.id);
      if (kf && of) kf.delay = Math.max(kf.delay, of.delay);
      keep = { ...keep, count: sum };
      s.drops.set(keep.id, keep);
      s.drops.delete(o.id); s.dropFx.delete(o.id); s.dropsRev++; merged = true;
    }
  }
  return merged;
}
const PICKUP_RADIUS = 1.425; // alcance da Wiki (página de discussão; ADR 0131)
/** A pilha solta ao morrer (`d:`) é a exceção do sumiço de 5 min (ADR 0131): sem aviso de local nem perigos, sumir seria punitivo demais. */
const everLasts = (id: string): boolean => id.startsWith('d:');
/**
 * Coleta por proximidade (ADR 0044): toda lasca solta dentro de 1,25 m (horizontal) dos pés e a uma altura alcançável entra na mochila, uma a uma; se não couber,
 * fica no lugar e `full` avisa. Lascas sem apoio (o bloco de baixo foi quebrado) descem antes. Tudo muda inventário e lasca juntos (um único `dropsRev`).
 */
export function collectNearby(s: TitanSession, px: number, py: number, pz: number, dt = 0): { collected: number; full: boolean; moved: boolean } {
  let collected = 0, full = false, moved = dt > 0 ? stepDrops(s, dt) : settleDrops(s); // gravidade (ADR 0098); sem dt (testes), pousa na hora
  if (mergeDrops(s)) moved = true; // fusão de itens iguais na mesma célula (ADR 0131)
  for (const d of [...s.drops.values()]) {
    let fx = s.dropFx.get(d.id);
    if (!fx && !everLasts(d.id)) { fx = { delay: 0, age: 0 }; s.dropFx.set(d.id, fx); } // item vindo do save: sem atraso, vida de 5 min a contar daqui (a Wiki pausa o relógio fora do jogo)
    if (fx) { // todo item solto (menos a pilha da morte) tem relógio: atraso de coleta e sumiço depois de 5 min (ADR 0131)
      fx.delay = Math.max(0, fx.delay - dt); fx.age += dt;
      if (!everLasts(d.id) && fx.age >= DROP_LIFE_S) { s.drops.delete(d.id); s.dropFx.delete(d.id); s.dropsRev++; moved = true; continue; }
      if (fx.delay > 0) continue;
    }
    const dd = s.drops.get(d.id)!;
    if (Math.hypot(dd.x + 0.5 - px, dd.z + 0.5 - pz) > PICKUP_RADIUS || py > dd.y + 1.5 || py + 1.8 < dd.y) continue;
    const item = dd.item, count = dd.count ?? 1; // o id do item é o próprio campo (5 = fragmento de rocha, 6 = de gelo, 11 = brasa; pilha de morte: qualquer item e `count`)
    if (!s.inventory.canAdd(item, count)) { full = true; continue; }
    s.inventory.add(item, count, dd.wear ?? 0);
    s.drops.delete(dd.id);
    s.dropFx.delete(dd.id);
    s.dropsRev++;
    collected++;
  }
  return { collected, full, moved };
}

/** Coloca o item do espaço `slot` da hotbar na célula adjacente à face apontada. Gasta 1; fragmentos e cápsula não se colocam. */
/**
 * Balde de Cobre (ADR 0091): vazio, o toque numa célula do lago (mira com `liquid`) a recolhe, **só a de cima da coluna** (sem buraco de ar no meio da água) — a célula vira ar e o balde vem cheio;
 * cheio, o toque numa face despeja o líquido na célula vizinha, que precisa estar livre e **abaixo da superfície** (Y ≤ `LAKE_LAST_Y`): o líquido só existe na altura do lago. O líquido não escorre
 * (nenhuma simulação de fluxo): o que se despeja fica onde caiu e o que se recolhe deixa uma cavidade. Recolocar sólido sobre o líquido o desloca, como no lago original.
 */
function useBucket(s: TitanSession, hit: Hit, slot: number): ActionResult {
  const stack = s.inventory.get(slot);
  if (!stack) return { ok: false };
  const v = s.volume;
  if (isBucketEmpty(stack.item)) {
    if (v.get(hit.x, hit.y, hit.z) !== T.LAKE) return { ok: false, msg: 'Aponte o balde para o lago' };
    if (v.flow.has(`${hit.x},${hit.y},${hit.z}`)) return { ok: false, msg: 'O balde só recolhe a fonte, não a água que corre' }; // ADR 0218 (Wiki)
    if (!v.set(hit.x, hit.y, hit.z, T.AIR)) return { ok: false };
    const name = ITEM_NAMES[stack.item];
    s.inventory.replace(slot, bucketFilled(stack.item));
    if (s.inventory.damage(slot, maxDurability(stack.item) === null ? 0 : 1)?.broken) return { ok: true, broken: true, msg: `${name} quebrou` }; // balde de madeira: −1 por encher (ADR 0205)
    return { ok: true, msg: 'Balde cheio' };
  }
  if (!hit.item && v.get(hit.x, hit.y, hit.z) === T.LAKE && v.makeSource(hit.x, hit.y, hit.z)) { // despejar na água que corre a torna fonte (ADR 0218)
    s.inventory.replace(slot, bucketEmptied(stack.item));
    return { ok: true, msg: 'Líquido despejado' };
  }
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  if (hit.item || !v.editable(x, y, z) || v.get(x, y, z) !== T.AIR) return { ok: false, msg: 'Aqui não dá para despejar' };
  const occupied = s.items.at(x, y, z) ?? [...s.drops.values()].find((d) => d.x === x && d.y === y && d.z === z)?.id ?? null;
  if (occupied || !v.set(x, y, z, T.LAKE)) return { ok: false, msg: 'Aqui não dá para despejar' };
  s.inventory.replace(slot, bucketEmptied(stack.item));
  return { ok: true, msg: 'Líquido despejado' };
}

/**
 * Vara de pesca (ADR 0133): sem linha, o toque na água lança a boia na superfície; com a linha lançada, o toque recolhe — se o peixe fisgou (`phase` = `bite`) ele vem para a mochila (ou cai ao lado da boia se não
 * couber) e a vara gasta 1 uso; antes da fisgada só recolhe a linha, sem gasto (Wiki).
 */
export function reelIn(s: TitanSession, slot: number, rng: () => number = Math.random): ActionResult {
  const f = s.fishing;
  s.fishing = null;
  s.dropsRev++; // a boia some do desenho
  if (!f || f.phase !== 'bite') return { ok: true, msg: 'Linha recolhida' };
  const fish = rollFish(rng);
  awardFish(s, ITEM_NAMES[fish] ?? 'Peixe'); // XP da pesca (ADR 0239)
  if (s.inventory.canAdd(fish, 1)) s.inventory.add(fish, 1);
  else { let n = 0; while (s.drops.has(`f:${f.x},${f.y},${f.z}:${n}`)) n++; restDrop(s, `f:${f.x},${f.y},${f.z}:${n}`, fish, f.x, f.y, f.z, 1); }
  const w = s.inventory.damage(slot, 1);
  return w?.broken ? { ok: true, broken: true, msg: `Pescou: ${ITEM_NAMES[fish]} · a vara quebrou` } : { ok: true, msg: `Pescou: ${ITEM_NAMES[fish]}` };
}
function useRod(s: TitanSession, hit: Hit, slot: number, rng: () => number = Math.random): ActionResult {
  if (s.fishing) return reelIn(s, slot, rng);
  const v = s.volume;
  if (hit.item || v.get(hit.x, hit.y, hit.z) !== T.LAKE) return { ok: false, msg: 'Lance a vara na água' };
  let y = hit.y;
  while (v.get(hit.x, y + 1, hit.z) === T.LAKE) y++; // a boia fica na superfície da coluna
  if (v.get(hit.x, y + 1, hit.z) !== T.AIR) return { ok: false, msg: 'Falta espaço livre sobre a água' };
  s.fishing = newBobber(hit.x, y + 1, hit.z, rng, bonusOf(s.hero).fishWaitMult); // título de Pesca encurta a espera (ADR 0243)
  s.dropsRev++; // a boia aparece no desenho
  return { ok: true, msg: 'Vara lançada' };
}

/** Enxada e pá no toque sobre a face de cima do solo (ADR 0112): a enxada ara (terra, grama, caminho; úmida se há água ao alcance) e a pá abre caminho na grama e na terra; gasta 1 de durabilidade. */
function useSoilTool(s: TitanSession, hit: Hit, hoe: boolean): ActionResult {
  const { x, y, z } = hit;
  if (hit.item || hit.ny !== 1 || !s.volume.editable(x, y, z)) return { ok: false, msg: hoe ? 'A enxada ara a face de cima da terra' : 'A pá abre caminho na face de cima da grama' };
  const block = s.volume.get(x, y, z), to = hoe ? hoeResult(s.volume, block, x, y, z) : shovelResult(block);
  if (to === null) return { ok: false, msg: hoe ? 'Aqui não dá para arar' : 'Aqui não dá para abrir caminho' };
  if (s.volume.get(x, y + 1, z) !== T.AIR) return { ok: false, msg: 'Falta espaço livre em cima' };
  if (!s.volume.set(x, y, z, to)) return { ok: false };
  const w = wearHeldTool(s, { type: 'use' });
  return w.broken ? { ok: true, broken: true, msg: `${w.name} quebrou` } : { ok: true };
}

/** Coloca o item do espaço `slot`; o bloco de coral vivo posto sem água em volta começa a morrer (ADR 0136). */
export function placeFromSlot(s: TitanSession, hit: Hit, slot: number): ActionResult {
  const held = s.inventory.get(slot)?.item, block = held ? blockOfItem(held) : null;
  const r = placeFromSlotCore(s, hit, slot);
  if (r.ok && block !== null && isCoralBlock(block)) watchCoral(s, hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz);
  return r;
}

function placeFromSlotCore(s: TitanSession, hit: Hit, slot: number): ActionResult {
  const stack = s.inventory.get(slot);
  if (!stack) return { ok: false };
  if (isHoe(stack.item) || isShovel(stack.item)) return useSoilTool(s, hit, isHoe(stack.item)); // arar e abrir caminho (ADR 0112)
  if (isBoatItem(stack.item)) return placeBoat(s, hit, slot, stack.item - Item.BOTE_CARVALHO); // bote na água (ADR 0137)
  { const wp = blockOfItem(stack.item); if (wp !== null && (stack.item === Item.ERVA_MARINHA || stack.item === Item.ALGA || isCoralPlant(wp) || isCoralFan(wp))) return placeWaterPlant(s, hit, slot, wp === T.KELP ? T.KELP : wp); } // flora marinha e corais (ADR 0135, 0136)
  if (stack.item === Item.VARA_PESCA) return useRod(s, hit, slot); // lançar e recolher a linha (ADR 0133)
  if (isBucket(stack.item)) return useBucket(s, hit, slot); // o balde recolhe e despeja líquido (ADR 0091)
  if (stack.item === Item.NOZ && canPlantNut(s, hit)) return plantCrop(s, hit, slot, 'noz'); // a noz se planta no topo da areia ocre (ADR 0083)
  const garden = gardenSpeciesOf(stack.item); // a horta (ADR 0113): semente de trigo, cenoura, batata e tomate se plantam no topo da terra arada; cenoura, batata e tomate, onde não dá para plantar, se comem
  if (garden && hit.ny === 1 && !hit.item && plantableSoil(garden, s.volume.get(hit.x, hit.y, hit.z)) && plantSpotFree(s, hit)) return plantCrop(s, hit, slot, garden);
  if (garden && !foodOf(stack.item)) return { ok: false, msg: 'A semente se planta no topo da terra arada' };
  if ((foodOf(stack.item) || isMilkBucket(stack.item)) && !canPlantHeld(s, hit, stack.item)) return eatFromSlot(s, slot); // comida na mão: o toque come (não se coloca); o cogumelo se planta quando há onde (ADR 0237)
  if (stack.item === Item.GLASS_REED) return plantCrop(s, hit, slot, 'junco'); // a muda se planta (ADR 0083)
  let block = blockOfItem(stack.item);
  if (block === null) return { ok: false, msg: 'Este item não se coloca' };
  if (isDoor(block)) return placeDoor(s, hit, slot, doorFamily(block)); // a porta ocupa duas células na vertical (ADR 0102)
  if (isBedFoot(block)) return placeBed(s, hit, slot, bedColor(block), Math.max(0, bedWood(block))); // a cama ocupa duas células (ADR 0090)
  if (block === T.LADDER) { // escada (ADR 0088): prende-se à lateral de um cubo inteiro e a frente aponta para fora dele
    if (hit.ny !== 0 || hit.item) return { ok: false, msg: 'A escada se prende à lateral de um bloco' };
    if (!isFull(s.volume.get(hit.x, hit.y, hit.z))) return { ok: false, msg: 'A escada precisa de um bloco inteiro atrás' };
    block = ladderId(ladderTurnOf(hit.nx, hit.nz));
  } else if (block === T.TORCH) { // Tocha (ADR 0121): em pé sobre o topo de um cubo ou presa à lateral de um cubo inteiro; de baixo e sobre folhas, não
    const base = s.volume.get(hit.x, hit.y, hit.z);
    if (hit.item || hit.ny < 0) return { ok: false, msg: 'A tocha não se prende por baixo' };
    if (hit.ny > 0) { if (!torchTopSupport(base)) return { ok: false, msg: 'A tocha precisa de um apoio firme' }; }
    else if (!torchSideSupport(base)) return { ok: false, msg: 'A tocha precisa de um bloco inteiro para se prender' };
    else block = wallTorchId(ladderTurnOf(hit.nx, hit.nz));
  } else if (block === T.CAMPFIRE) { // Fogueira (ADR 0146): só em pé sobre o topo de um cubo firme
    const base = s.volume.get(hit.x, hit.y, hit.z);
    if (hit.item || hit.ny <= 0 || !torchTopSupport(base)) return { ok: false, msg: 'A fogueira precisa de um chão firme' };
  } else if (block === T.WORKBENCH) block = workbenchId(workbenchTurnFacing(s.yaw)); // a frente da mesa fica voltada para o jogador (ADR 0052)
  else if (block === T.MARCO) block = marcoId(marcoTurnFacing(s.yaw)); // idem o Marco de Margem (ADR 0058)
  else if (block === T.PAINEL) block = panelIdFacing(s.yaw); // o painel corre de través ao olhar
  else if (block === T.REED_STAIR) block = stairId(marcoTurnFacing(s.yaw)); // a frente (o lado baixo) fica voltada para o jogador: giro 0 = frente em +Z (ADR 0101)
  else if (block === T.STONE_STAIR) block = stairId(marcoTurnFacing(s.yaw), true); // Degrau de Pedra: mesma regra do de junco (ADR 0109)
  else if (isTrapdoor(block)) block = trapdoorId(woodOf(block), marcoTurnFacing(s.yaw), false, hit.ny < 0 || (hit.ny === 0 && (hit.hy ?? 0) >= 0.5)); // metade de cima: face de baixo de um bloco ou metade de cima de uma lateral (ADR 0141)
  else if (isGate(block)) block = gateId(woodOf(block), marcoTurnFacing(s.yaw), false); // o painel corre de través ao olhar; abre para longe de quem o usa (ADR 0140)
  else if (isWoodStair(block)) block = woodStairId(woodOf(block), marcoTurnFacing(s.yaw)); // Degrau de Madeira: mesma regra (ADR 0139)
  else if (block === T.REED_CHAIR) block = chairId(marcoTurnFacing(s.yaw));
  else if (block === T.FURNACE) block = furnaceId(carpentryTurnFacing(s.yaw), false); // a frente da Fornalha fica voltada para o jogador, sempre apagada (ADR 0120)
  else if (block === T.CARPENTRY) block = carpentryId(carpentryTurnFacing(s.yaw)); // a frente da Mesa de Carpintaria fica voltada para o jogador (ADR 0107)
  else if (isOrvalisChest(block)) block = orvalisChestId(chestTurnFacing(s.yaw), chestWood(block)); // o Baú de Carvalho do Orvalis (ADR 0158): o mesmo giro
  else if (block === T.CHEST) block = chestId(chestTurnFacing(s.yaw)); // a frente do baú (o fecho) fica voltada para o jogador (ADR 0089)
  if (isSlabBottom(block)) { // laje (ADR 0056; a de junco, ADR 0100; a de pedra, ADR 0108): inferior, superior ou fusão em laje dupla conforme a face e a altura clicadas
    const r = resolveSlabPlacement(s.volume.get(hit.x, hit.y, hit.z), hit.ny, hit.hy, block);
    if (r.merge) {
      // funde na célula apontada: a metade que falta não pode invadir o corpo do jogador
      const target = s.volume.get(hit.x, hit.y, hit.z);
      const added: readonly [number, number] = isSlabBottom(target) ? [0.5, 1] : [0, 0.5];
      const b = s.body;
      const overlap = hit.x + 1 > b.x - BODY_HALF && hit.x < b.x + BODY_HALF && hit.z + 1 > b.z - BODY_HALF && hit.z < b.z + BODY_HALF && hit.y + added[1] > b.y + 1e-4 && hit.y + added[0] < b.y + BODY_HEIGHT;
      if (overlap || !s.volume.editable(hit.x, hit.y, hit.z) || !s.volume.set(hit.x, hit.y, hit.z, r.block)) return { ok: false };
      s.inventory.consume(slot);
      return { ok: true };
    }
    block = r.block;
  }
  const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
  if (isSapling(block) && !saplingSoil(s.volume.get(x, y - 1, z))) return { ok: false, msg: 'A muda precisa de grama ou terra' }; // ADR 0217
  if (isFlower(block) && !flowerSoil(s.volume.get(x, y - 1, z))) return { ok: false, msg: 'A flor precisa de grama ou terra' }; // ADR 0260
  if (isMushroom(block) && !mushroomSoil(s.volume.get(x, y - 1, z))) return { ok: false, msg: 'O cogumelo precisa de um bloco firme embaixo' }; // ADR 0237
  if (block === T.MAT && !matSupported(s, x, y, z)) return { ok: false, msg: 'A esteira precisa de piso firme' }; // ADR 0085: face superior sólida embaixo
  const occupied = s.items; // só as lascas legadas barram; o item solto é deslocado (ADR 0098)
  if (!canPlaceAt(s.volume, s.body, x, y, z, occupied, blockSpan(block))) return { ok: false };
  const plan = planDisplace(s, [[x, y, z]]); // item solto na célula vai para uma vizinha livre e cai de lá (ADR 0098)
  if (!plan) return { ok: false, msg: 'Há um item no local e não há espaço ao lado para ele' };
  if (!s.volume.place(x, y, z, block)) return { ok: false };
  applyDisplace(s, plan);
  s.inventory.consume(slot);
  return { ok: true };
}

/**
 * Morte (ADR 0059): todos os itens (hotbar, mochila e grades) caem numa pilha por espaço **onde o jogador morreu** (descem até o primeiro apoio; no lago ficam no fundo) e o jogador renasce
 * na chegada com vida, fome e ar cheios. As pilhas se recolhem por proximidade como as lascas e vão no save (`header.drops`). Devolve quantas pilhas caíram.
 */
export function dieAndRespawn(s: TitanSession): number {
  const x = Math.floor(s.body.x), y = Math.max(Y_MIN + 2, Math.floor(s.body.y)), z = Math.floor(s.body.z);
  const stacks = s.inventory.takeAll();
  const ry = y; // a pilha da morte cai por gravidade; na água, afunda (ADR 0098)
  stacks.forEach((st, n) => {
    const id = `d:${x},${ry},${z}:${n}`;
    s.drops.set(id, { id, item: st.item, ...(st.count > 1 ? { count: st.count } : {}), ...(st.wear ? { wear: st.wear } : {}), x, y: ry, z }); // a ferramenta desgastada leva o desgaste
  });
  if (stacks.length) s.dropsRev++;
  s.selected = Math.min(s.selected, 8);
  const a = bedSpawn(s) ?? s.volume.gen.arrival; // a cama do ponto de retorno, se ainda houver lugar ao lado dela (ADR 0090)
  s.body = newBody(a.x, a.y, a.z);
  s.yaw = a.yaw; s.pitch = -0.12;
  revive(s.vitals);
  applyHeroBonuses(s); s.vitals.health = s.vitals.maxHealth; // renasce com a vida máxima que o Vigor deu (ADR 0240)
  return stacks.length;
}


/**
 * Disparo do arco (ADR 0190): precisa do arco na mão e de uma Flecha na mochila; a força vem do tempo desde o último disparo (`bowPower`/`bowProgress`), gasta 1 flecha e 1 de durabilidade. A flecha
 * entra em `s.arrows` (quem simula é o jogo solo ou a sala). `sinceS` = segundos desde o último disparo de quem atira.
 */
export function shootBow(s: TitanSession, dir: { x: number; y: number; z: number }, sinceS: number, owner: string, id: string): ActionResult {
  const held = s.inventory.get(s.selected);
  if (!held || !isBow(held.item)) return { ok: false };
  const p = bowProgress(sinceS);
  if (p < BOW_MIN_PROGRESS) return { ok: false };
  let slot = -1; for (let i = 0; i < SLOTS; i++) if (s.inventory.get(i)?.item === Item.FLECHA) { slot = i; break; }
  if (slot < 0) return { ok: false, msg: 'Sem flechas' };
  s.inventory.consume(slot);
  const w = wearHeldTool(s, { type: 'use' });
  s.arrows.push(newArrow(id, owner, s.body.x + dir.x * 0.6, s.body.y + EYE_HEIGHT + dir.y * 0.6, s.body.z + dir.z * 0.6, dir.x, dir.y, dir.z, bowPower(p)));
  return { ok: true, ...(w.broken ? { broken: true, msg: `${w.name} quebrou` } : {}) };
}
