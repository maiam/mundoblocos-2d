import { liquidRowOffset, liquidRowsOf } from '../titan/liquidFrames';
import { FLORA_CELLS, floraModel } from './floraModel';
import * as THREE from 'three';
import { FOV_DEG, SPRINT_FOV_DEG } from '../titan/aim';
import { DIP_SINGLE, EquipAnim, HandAnim, SWING_S, type HandKind } from './heldPose';
import { extrudeMask, itemMask } from '../titan/extrude';
import { glowsInHand, heldBlockTiles, heldCategory } from '../titan/heldKinds';
import { orvalisBoatUrls, titanFarejadorRigUrl, EMPTY_TITA_MODELS, type TitaModels, titanMarcoModel, titanBauModel, titanDegrauPedraModel, titanDegrauMadeiraModels, titanPortaMadeiraModels, orvalisFazendaModelos, orvalisGrunhoModelos, orvalisBentoModelos, orvalisAmeliaModelos, orvalisTomeModelos, orvalisGasparModelos, orvalisPersonagensUrl, titanDegrauModel, titanCadeiraModel, titanWorkbenchModel, type LanternBatch, type ModelData } from './art/titan';
import type { Box } from '../titan/lantern';
import { meshSection, tileUV, warm, type MeshData } from '../titan/mesher';
import { EYE_HEIGHT } from '../titan/physics';
import { initialSections } from '../titan/sections';
import { isoCamera, ISO_DISTANCE, ISO_PITCH } from '../titan/iso';
import { horizonAt, skyAt, type Sky, type SkyPalette } from '../titan/sky';
import { SkyDome } from './titanSkyDome';
import type { TitanPerf } from '../titan/perf';
import type { TitanVolume } from '../titan/volume';
import { REED_COLUMNS, REED_VARIANTS, reedVariant } from '../titan/reeds';
import { CROP_FRAMES, GARDEN_FRAMES, GARDEN_MESHES, STEM_ATTACHED_COL } from '../titan/crops';
import { nutTurn } from '../titan/nuts';
import { loadFarejadorRig, type RigInstance, type RigTemplate } from './farejadorRig';
import { BoatView, type BoatDraw } from './boatView';
import { FazendaView, type FazendaItem, type FazendaKey, type FazendaModels } from './fazenda';
import { skyFactor, tintMeshes } from './entityLight';
import { GrunhoView, type GrunhoItem, type GrunhoModels } from './grunhoView';
import { eyeDepth, eyesSubmerged, stepUnderwater, underwaterFar, UNDERWATER_FOG_NEAR, type UnderwaterState } from '../titan/underwater';
import { fenceModelData, gateModelData } from './cercaModel';
import { bauOrvalisModels, bauOrvalisPivot } from './bauOrvalisModel';
import { camaOrvalisModel } from './camaOrvalisModel';
import { PARTS, partData, PX } from './personagemModel';
import { fireParticles, FIRE_FX_RANGE, FIRE_FX_MAX_LIVE, type FireKind } from '../titan/fireFx';
import { burstBreak, burstMine, stepParticles, particleScale, MAX_PARTICLES, PARTICLE_SIZE, TEXTURE_SUB, type BurstFx, type Particle } from '../titan/particles';
import { TOOL_FX, crescent, fxOf, trailAlpha, trailReach, TRAIL_SEGMENTS, type FxKind } from '../titan/toolFx';
import { DOOR_THICK, ORVALIS_BED_KINDS, TRAPDOOR_KINDS, WOOD_DOOR_KINDS, FENCE_KINDS, GATE_KINDS, MURETA_KINDS, WOOD_STAIR_KINDS, type ModelKindName, T, isSolid, tileForFace } from '../titan/voxel';
import { wallModelData } from './muretaModel';
import { doorAngle, doorMoving, doorPivot, DOOR_CLOSED_CENTER, stepDoor } from '../titan/doorPose';
import { lidIdle, stepLid } from '../titan/lid';
import { moonTexture } from './titanMoon';
import { CloudLayer, CLOUD_Y } from './titanClouds';
import { boltPath, flashLevel, LIGHTNING, type Strike } from '../titan/lightning';
import { fogueiraModel, tochaModels, FIRE_U0, FIRE_FRAME_U, FIRE_FRAMES } from './fogoModel';
import { RainLayer } from './titanRain';

/**
 * Renderer do Titã (ADR 0039): Three.js, câmera em primeira pessoa, uma `BufferGeometry` por seção de 16³ para o terreno opaco e outra para o
 * líquido, atlas compartilhado de pixels nítidos, sombreado fixo por face nos vértices, **luz do dia como uniform do shader** (ADR 0041: mudar a hora não
 * refaz malha e a luz da lanterna, no atributo `glow`, não depende dela), céu em degradê com sol e névoa que seguem a hora. Só **lê** o volume.
 * Malhas feitas no quadro (limite por quadro, mais perto primeiro); workers ficam para a otimização posterior (NEXT_STEPS).
 */
/** Alcance de render (blocos): a região de teste é pequena; a névoa começa em 70% e fecha antes da borda carregada. */
const RANGE = 64;
/** Textura de pixel art: sem filtro nem mipmaps. */
function pixelTexture(img: HTMLImageElement): THREE.Texture {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
/** Linhas do atlas de itens (4 colunas × 11 linhas de 32 px = 44 ids; 41 em uso, ADR 0102). */
const ITEM_ROWS = 66;
/** Brilho próprio da chama da tocha (0–1, antes do tom quente): a tocha também ilumina o que está em volta pelo motor de luz. */
const TORCH_GLOW = 0.6;
/** Brilho próprio da fogueira (ADR 0146): a arte tem contorno escuro e vermelhos fundos, então brilha mais que a tocha para a chama ler de dia. */
const CAMPFIRE_GLOW = 0.9;
/** Salto de um item recém-solto e voo até o jogador ao ser recolhido, em segundos (ADR 0082). */
const ITEM_HOP_S = 0.4, ITEM_FLY_S = 0.14;
const MESH_BUDGET_MS = 6;

/** Tamanho (m, a 270 m do olho) do sol e da lua com arte (Orvalis, ADR 0220). */
const ASTRO_SUN = 40, ASTRO_MOON = 30;

/** Luz do céu (0–15) a partir da qual a chuva começa a aparecer em volta do olho; abaixo disso (caverna, telhado) ela some (ADR 0252). */
const RAIN_SHELTER_MIN = 6;

export class TitanRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  private readonly scene = new THREE.Scene();
  private readonly opaqueMat: THREE.MeshBasicMaterial;
  private readonly glassMat: THREE.MeshBasicMaterial; // vidro (ADR 0150): o atlas de terreno, translúcido
  private readonly liquidMat: THREE.MeshBasicMaterial;
  private readonly liquidTex: THREE.Texture;
  /** Quadros de animação do líquido (ADR 0132): o atlas da água do Orvalis tem uma linha de 4 células por quadro; o do Titã, uma só (2 quadros por deslocamento em U). */
  private readonly liquidRows: number;
  private readonly liquidRowsIso: number;
  private readonly sections = new Map<string, { opaque?: THREE.Mesh; liquid?: THREE.Mesh; glass?: THREE.Mesh; rev: number }>();
  private readonly pending = new Set<string>();
  private readonly sky: SkyDome;
  private curSky!: Sky;
  private lastFogYaw = 1e9;
  private readonly sun: THREE.Sprite;
  /** Lua (ADR 0118): sprite com a textura da fase; 8 texturas criadas na primeira vez que cada fase aparece. */
  private readonly moon: THREE.Sprite;
  private readonly moonTex: Array<THREE.Texture | null> = new Array(8).fill(null);
  /** Arte do sol e das luas e camada de nuvens do Orvalis (ADR 0220). */
  private astroTex: THREE.Texture | null = null;
  private clouds: CloudLayer | null = null;
  /** Raio (ADR 0222): grupo de varetas finas desenhado por 0,3 s e clarão do céu; só de execução. */
  private readonly boltGroup = new THREE.Group();
  private boltAt = -1; private flashK = 0; private flashShown = 0;
  private readonly boltMat = new THREE.MeshBasicMaterial({ color: 0xeef2ff, fog: false, transparent: true, depthWrite: false });
  private readonly rainLayer = new RainLayer();
  private rainLevel = 0;
  /** 1 = a céu aberto, 0 = sob teto/caverna (a chuva some; ADR 0252). Suaviza a passagem. */
  private rainOpen = 1;
  /** Fração do céu aberto sobre o olho (1 = aberto): o som da chuva usa o mesmo fator. */
  get skyOpen(): number { return this.rainOpen; }
  /** Sobreposição de rachaduras sobre o bloco em quebra: uma caixa só, reaproveitada (nenhuma malha de chunk muda). */
  private readonly crack: THREE.Mesh;
  /** Partículas de quebra (ADR 0177): um quadrado voltado para a câmera por pedaço, geometria reescrita a cada quadro (≤ MAX_PARTICLES). */
  private particles: Particle[] = [];
  private readonly partGeo = new THREE.BufferGeometry();
  private readonly partMat: THREE.MeshBasicMaterial;
  private partMs = 0;
  private partRng: () => number = Math.random;
  private readonly crackTex: THREE.Texture;
  /** Luz do dia compartilhada pelos materiais do terreno (uniform do shader). */
  private readonly ambient = { value: new THREE.Vector3(1, 1, 1) };
  /** Luz da mão (ADR 0175): a do dia com piso `HAND_MIN_LIGHT` mais a luz de bloco da célula dos olhos; só os materiais da mão a leem. */
  private readonly handAmbient = { value: new THREE.Vector3(1, 1, 1) };
  private heldBlockMat: THREE.MeshBasicMaterial | null = null;
  /** Relevo do terreno (ADR 0156): direção do sol (mundo) e força; força 0 = desligado. */
  private readonly reliefSun = { value: new THREE.Vector3(0.6, 0.7, -0.35) };
  private readonly reliefK = { value: 0 };
  private readonly reliefNormals: { value: THREE.Texture | null } = { value: null };
  /** Luz do dia sem a atenuação submersa (a `ambient` é esta × o fator de profundidade). */
  private readonly ambientBase = new THREE.Vector3(1, 1, 1);
  private under: UnderwaterState = { mix: 0, adapt: 0 };
  private underDepth = 0;
  private lastRenderT = 0;
  /** Cor da névoa/fundo do céu do lado para onde a câmera olha (sem o mergulho). */
  private readonly skyFog = new THREE.Color(0xd2a066);
  private readonly waterFog = new THREE.Color(0x2b2742);
  /** 0 (fora d'água) a 1 (submerso): a interface desenha o véu de tela com isto. */
  get submersion(): number { return this.under.mix; }
  /** Modelos 3D colocados (mesa, Marco, Painel): uma `InstancedMesh` por modelo, atualizada quando `volume.modelVersion` muda. */
  private readonly modelMeshes = {} as Record<ModelKind, THREE.InstancedMesh>;
  private modelSeen = -1;
  /** Junco de Vidro: uma malha instanciada por silhueta (broto baixo, haste bifurcada, tufo aberto), cada uma com o seu terço do atlas. */
  private reedMeshes: THREE.InstancedMesh[] = [];
  /** Plantas de junco cultivadas (ADR 0083): uma malha instanciada por fase (coluna do atlas de cultivo). */
  private cropMeshes: THREE.InstancedMesh[] = [];
  private cropGeos: THREE.BufferGeometry[] = [];
  private cropMat!: THREE.MeshBasicMaterial;
  /** Horta do Orvalis (ADR 0113): uma malha instanciada por quadro do atlas da horta (espécie × fase), em faixas cruzadas em '#'. */
  private gardenMeshes: THREE.InstancedMesh[] = [];
  private gardenGeos: THREE.BufferGeometry[] = [];
  private gardenMat!: THREE.MeshBasicMaterial;
  private reedGeos: THREE.BufferGeometry[] = [];
  private reedMat!: THREE.MeshBasicMaterial;
  /** Planta da Noz de Duna (todas as plantas) e as nozes (só as maduras): duas malhas instanciadas do mesmo atlas. */
  private nutPlantMesh!: THREE.InstancedMesh;
  private nutFruitMesh!: THREE.InstancedMesh;
  /** Farejadores de Duna: um grupo de partes (tronco, cabeça, cauda, 4 patas) por animal, cada parte girando em torno do pivô; criados sob demanda (geometria e material compartilhados). */
  private farejadores: Array<{ group: THREE.Group; parts: Record<string, THREE.Mesh>; rig?: RigInstance }> = [];
  /** Rig do Farejador (ADR 0064): carrega em segundo plano na primeira vez que há animais; até lá valem as 7 partes. */
  private rigTemplate: RigTemplate | null = null;
  /** Botes do Orvalis (ADR 0137): modelos 3D estáticos, um por madeira, carregados na primeira vez que há bote. */
  private boatView: BoatView | null = null;
  private rigLoading = false;
  /** Fauna de fazenda do Orvalis (ADR 0124): só existe se o jogo passou as texturas (mundo do Orvalis). */
  private fazenda: FazendaView | null = null;
  private grunho: GrunhoView | null = null;
  private npcs: Record<string, GrunhoView> = {}; // NPCs da aldeia (o Bento e a Amélia, ADR 0152 e 0154): a mesma vista de malha por juntas do Grunho, uma por NPC (chave = o id da definição)
  /** Mão em primeira pessoa (ADR 0071): cena e câmera próprias, desenhadas por cima do mundo (a profundidade é limpa, a mão não entra em paredes). */
  private readonly handScene = new THREE.Scene();
  private readonly handCamera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.02, 10);
  private readonly held = new Map<number, THREE.Group | 'loading' | 'failed'>();
  private heldItem: number | null = null;
  /** Item na mão (ADR 0087): `heldKey` = id do item (0 = mão vazia); `shownKey` = o que está visível (durante a troca ainda o antigo); a troca afunda o velho e sobe o novo. */
  private heldKey = 0;
  private shownKey = 0;
  private heldInit = false;
  private readonly heldKinds = new Map<number, HandKind>();
  /** Assinatura (rastro, som) do item de cada chave da mão (ADR 0196); `null` = nenhuma. */
  private readonly heldFx = new Map<number, FxKind | null>();
  private trail: THREE.Mesh | null = null;
  private trailFx: FxKind | null = null;
  private trailCrit = false;
  private readonly equip = new EquipAnim();
  private heldFlatMat: THREE.MeshBasicMaterial | null = null;
  /** Material do item que brilha na mão (`glowsInHand`): sem luz do dia nem de bloco, cor cheia (ADR 0202). */
  private heldGlowMat: THREE.MeshBasicMaterial | null = null;
  private readonly handAnim = new HandAnim();
  private sprintFov = 0; // 0 = FOV normal; 1 = corrida (ADR 0076)
  private sprintOn = false;
  private lastFovMs = 0;
  /** Campo de visão atual da câmera do mundo (a corrida o abre `SPRINT_FOV_DEG` graus). */
  get fov(): number { return FOV_DEG + this.sprintFov * SPRINT_FOV_DEG; }
  /** Liga ou desliga o efeito de corrida (abre o FOV suavemente). */
  setSprint(on: boolean): void { this.sprintOn = on; }
  /** Tremor curto da câmera ao acertar ou ser acertado (ADR 0189): `amp` em radianos, decai em ~0,18 s; só na 1ª pessoa. */
  shake(amp: number): void { this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeAt = performance.now(); }
  private shakeAmp = 0; private shakeAt = 0;
  private handMove = { speed: 0, grounded: true, acting: false };
  private lastRenderMs = 0;
  private farejadorGeos = {} as Record<string, THREE.BufferGeometry>;
  private readonly tm: TitaModels; // modelos só do Titã (ADR 0163): vazios no Orvalis
  private farejadorMat!: THREE.MeshBasicMaterial;
  private readonly timeU = { value: 0 };
  private lanternStructure: THREE.InstancedMesh;
  private lanternCore: THREE.InstancedMesh;
  private lanternSeen = -1;
  private lastSky = -1;
  private frame = 0;
  /** Seções refeitas no quadro atual (medição). */
  private built = 0;
  private readonly itemSprites = new Map<string, { sprite: THREE.Sprite; baseY: number; ox: number; oz: number; born: number; cx: number; cz: number }>();
  /** Itens recolhidos que ainda voam até o jogador (~0,14 s) antes de sumir (ADR 0082). */
  private readonly flying: Array<{ sprite: THREE.Sprite; t0: number; x: number; y: number; z: number }> = [];
  private itemsLoaded = false; // a primeira lista (partida retomada) não "salta"; as seguintes sim
  private clock = 0;
  // ---- Vista isométrica 2:1 (ADR 0106) ----
  private mode: 'fp' | 'iso' = 'fp';
  private isoZoom = 1; // ADR 0164
  private readonly isoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, ISO_DISTANCE * 2 + 400);
  /** Texturas de cada vista: 16 px na primeira pessoa, 8 px na isométrica (o `material.map` troca; são objetos separados porque o tamanho da imagem muda). */
  private atlasTex!: THREE.Texture;
  private atlasTexIso: THREE.Texture | null = null;
  private liquidTexIso: THREE.Texture | null = null;
  private bufW = 1; private bufH = 1;
  /** Personagem escolhido (ADR 0184): corpo do jogador na isométrica e a silhueta que aparece por trás do terreno. */
  private avatar: THREE.Group | null = null;
  private avatarLimbs: Partial<Record<string, THREE.Group>> = {};
  private charIndex = 0; // linha da skin no atlas empilhado
  private skinMat: THREE.MeshBasicMaterial | null = null;
  private avatarPrev: { x: number; z: number } | null = null;
  private avatarAmp = 0; private avatarPhase = 0; // balanço de braços e pernas ao andar
  private readonly itemMats: Record<number, THREE.SpriteMaterial> = {};

  constructor(private readonly canvas: HTMLCanvasElement, private readonly volume: TitanVolume, atlas: HTMLImageElement, hotbarAtlas: HTMLImageElement, cracksAtlas: HTMLImageElement, lanternAtlas: HTMLImageElement, extra: { /** Mapa de normais do terreno (ADR 0233); sem ele não há relevo. */ normals?: HTMLImageElement; workbenchAtlas: HTMLImageElement; escadaAtlas: HTMLImageElement; bauAtlas: HTMLImageElement; camaAtlas: HTMLImageElement; braseiroAtlas: HTMLImageElement; juncoTile: HTMLImageElement; degrauPedra: HTMLImageElement; degrauMadeira: HTMLImageElement; cercaMadeira: HTMLImageElement; portaMadeira: HTMLImageElement; muretaPedra: HTMLImageElement; horta: HTMLImageElement; porta: HTMLImageElement; reed: HTMLImageElement; cultivo: HTMLImageElement; lake: HTMLImageElement; margemAtlas: HTMLImageElement; nozAtlas: HTMLImageElement; farejadorAtlas: HTMLImageElement; /** Fauna de fazenda do Orvalis (ADR 0124): um atlas UV de 64 × 64 por animal. */ /** Sol + 8 luas (144 × 16) e máscara das nuvens (64 × 64) do Orvalis (ADR 0220); sem eles (Titã) o céu é o de antes. */ astros?: HTMLImageElement; nuvens?: HTMLImageElement; fazenda?: Record<FazendaKey, HTMLImageElement>; grunho?: HTMLImageElement; bento?: HTMLImageElement; amelia?: HTMLImageElement; tome?: HTMLImageElement; gaspar?: HTMLImageElement; camas?: HTMLImageElement; bauO?: HTMLImageElement; fogo?: HTMLImageElement; /** Texturas de 8 px da vista isométrica (atlas de terreno e água; ADR 0106). */ iso?: { atlas: HTMLImageElement; lake: HTMLImageElement }; /** Modelos só do Titã (ADR 0163); ausentes no Orvalis. */ models?: TitaModels }, private readonly perf: TitanPerf | null = null) {
    this.tm = extra.models ?? EMPTY_TITA_MODELS;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene.background = new THREE.Color(0xd2a066);
    this.scene.fog = new THREE.Fog(0xd2a066, RANGE * 0.7, RANGE * 0.97);
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.05, 400);
    this.camera.rotation.order = 'YXZ';

    const tex = new THREE.Texture(atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.atlasTex = tex;
    if (extra.normals) { const nt = pixelTexture(extra.normals); nt.colorSpace = THREE.NoColorSpace; this.reliefNormals.value = nt; } // dado, não cor (ADR 0233)
    if (extra.iso) { this.atlasTexIso = pixelTexture(extra.iso.atlas); this.liquidTexIso = pixelTexture(extra.iso.lake); this.liquidTexIso.repeat.y = 1 / liquidRowsOf(extra.iso.lake); }
    this.opaqueMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true, alphaTest: 0.5 }); // recorte (ADR 0174): as folhas têm 30 % de furos; o resto do terreno é opaco
    patchDayLight(this.opaqueMat, this.ambient, { sky: true, relief: { sun: this.reliefSun, k: this.reliefK, normals: this.reliefNormals } });
    this.glassMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true, transparent: true, depthWrite: false });
    patchDayLight(this.glassMat, this.ambient, { sky: true });
    // o líquido tem atlas próprio de 16 px (Lago Escuro V2, ADR 0057, reduzido na ADR 0106: topo 1, topo 2, lateral, lateral) e alterna o quadro deslocando o UV em 1 célula (0,25); a face de cima aparece também por baixo
    this.liquidRows = liquidRowsOf(extra.lake); this.liquidRowsIso = extra.iso ? liquidRowsOf(extra.iso.lake) : 1;
    this.liquidTex = new THREE.Texture(extra.lake);
    this.liquidTex.repeat.y = 1 / this.liquidRows;
    this.liquidTex.colorSpace = THREE.SRGBColorSpace;
    this.liquidTex.magFilter = THREE.NearestFilter;
    this.liquidTex.minFilter = THREE.NearestFilter;
    this.liquidTex.generateMipmaps = false;
    this.liquidTex.needsUpdate = true;
    this.liquidMat = new THREE.MeshBasicMaterial({ map: this.liquidTex, vertexColors: true, fog: true, transparent: true, opacity: this.liquidRows > 1 ? 1 : 0.94, /* a água animada do Orvalis já traz o alfa na arte */ side: THREE.DoubleSide });
    patchDayLight(this.liquidMat, this.ambient, { sky: true });

    const htex = new THREE.Texture(hotbarAtlas);
    htex.colorSpace = THREE.SRGBColorSpace;
    htex.magFilter = THREE.NearestFilter;
    htex.minFilter = THREE.NearestFilter;
    htex.generateMipmaps = false;
    htex.needsUpdate = true;
    this.hotbarTex = htex;

    // céu: cúpula com shader (degradê, bruma direcional, faixas de bruma, estrelas e Saturno raro; ADR 0048) que acompanha a câmera
    this.sky = new SkyDome();
    this.scene.add(this.sky.mesh);
    // sol: um ponto quadrado (combina com os voxels), só aparece com o sol alto
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xfff0c8, fog: false, transparent: true, depthWrite: false }));
    this.sun.scale.set(16, 16, 1);
    if (extra.astros) { // Orvalis (ADR 0220): sol e luas com arte de 16 px (pixelados), maiores que o ponto do Titã; as nuvens vêm do mesmo ponto
      this.astroTex = new THREE.Texture(extra.astros);
      this.astroTex.colorSpace = THREE.SRGBColorSpace; this.astroTex.magFilter = THREE.NearestFilter; this.astroTex.minFilter = THREE.NearestFilter; this.astroTex.generateMipmaps = false; this.astroTex.needsUpdate = true;
      const sunTex = this.astroTex.clone(); sunTex.repeat.set(1 / 9, 1); sunTex.offset.set(0, 0); sunTex.needsUpdate = true;
      (this.sun.material as THREE.SpriteMaterial).map = sunTex; this.sun.renderOrder = -0.8;
    }
    if (extra.nuvens) { this.clouds = new CloudLayer(extra.nuvens); this.scene.add(this.clouds.mesh); }
    this.sun.visible = false;
    this.scene.add(this.sun);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, transparent: true, depthWrite: false }));
    this.moon.scale.set(this.astroTex ? ASTRO_MOON : 14, this.astroTex ? ASTRO_MOON : 14, 1);
    if (this.astroTex) this.moon.renderOrder = -0.8;
    this.moon.visible = false;
    this.scene.add(this.moon);
    this.scene.add(this.rainLayer.mesh);
    this.boltGroup.visible = false; this.scene.add(this.boltGroup);
    this.setSky(0.375);

    // rachaduras: caixa do tamanho do bloco (um pouco maior, com polygonOffset, para não cintilar sobre as faces), atlas de 10 estágios deslocado por estágio
    this.crackTex = new THREE.Texture(cracksAtlas);
    this.crackTex.colorSpace = THREE.SRGBColorSpace;
    this.crackTex.magFilter = THREE.NearestFilter;
    this.crackTex.minFilter = THREE.NearestFilter;
    this.crackTex.generateMipmaps = false;
    this.crackTex.repeat.set(0.1, 1);
    this.crackTex.needsUpdate = true;
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }));
    this.crack.visible = false;
    this.crack.matrixAutoUpdate = true;
    this.scene.add(this.crack);
    const pv = MAX_PARTICLES * 4, pidx = new Uint16Array(MAX_PARTICLES * 6);
    for (let i = 0; i < MAX_PARTICLES; i++) pidx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.partGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.partGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pv * 2), 2).setUsage(THREE.DynamicDrawUsage));
    this.partGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.partGeo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(pv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.partGeo.setIndex(new THREE.BufferAttribute(pidx, 1));
    this.partGeo.setDrawRange(0, 0);
    this.partMat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide }); // recorte: folhas e vidro têm furos
    patchDayLight(this.partMat, this.ambient);
    const partMesh = new THREE.Mesh(this.partGeo, this.partMat);
    partMesh.frustumCulled = false;
    this.scene.add(partMesh);

    // lanternas (ADR 0043): modelo 3D em duas instâncias (estrutura e núcleo âmbar), 2 chamadas de desenho para quantas houver; atlas com flipY = false (UV do glTF)
    const ltex = new THREE.Texture(lanternAtlas);
    ltex.colorSpace = THREE.SRGBColorSpace;
    ltex.magFilter = THREE.NearestFilter;
    ltex.minFilter = THREE.NearestFilter;
    ltex.generateMipmaps = false;
    ltex.flipY = false;
    ltex.needsUpdate = true;
    const lmat = new THREE.MeshBasicMaterial({ map: ltex, vertexColors: true, fog: true });
    patchDayLight(lmat, this.ambient);
    this.lanternStructure = new THREE.InstancedMesh(lanternGeometry(this.tm.lantern.structure, false), lmat, 16);
    this.lanternCore = new THREE.InstancedMesh(lanternGeometry(this.tm.lantern.core, true), lmat, 16);
    for (const m of [this.lanternStructure, this.lanternCore]) { m.count = 0; m.frustumCulled = false; this.scene.add(m); }

    // Mesa de Trabalho (ADR 0045): o mesmo modelo para todas as instâncias; `iGlow` por instância leva a luz de lanterna das células vizinhas (o terreno recebe a dele nos vértices)
    const wtex = new THREE.Texture(extra.workbenchAtlas);
    wtex.colorSpace = THREE.SRGBColorSpace;
    wtex.magFilter = THREE.NearestFilter;
    wtex.minFilter = THREE.NearestFilter;
    wtex.generateMipmaps = false;
    wtex.flipY = false;
    wtex.needsUpdate = true;
    const wmat = new THREE.MeshBasicMaterial({ map: wtex, vertexColors: true, fog: true });
    patchDayLight(wmat, this.ambient, { instGlow: true, instSky: true });
    // Marco de Margem e Painel de Junco (ADR 0058): atlas de 144 × 72 px compartilhado; mesma luz de lanterna por instância (`iGlow`) e luz do dia por uniform
    const mtex = new THREE.Texture(extra.margemAtlas);
    mtex.colorSpace = THREE.SRGBColorSpace;
    mtex.magFilter = THREE.NearestFilter;
    mtex.minFilter = THREE.NearestFilter;
    mtex.generateMipmaps = false;
    mtex.flipY = false;
    mtex.needsUpdate = true;
    const mmat = new THREE.MeshBasicMaterial({ map: mtex, vertexColors: true, fog: true });
    patchDayLight(mmat, this.ambient, { instGlow: true, instSky: true });
    // Escada de Junco (ADR 0088): cor-base de 256 px própria; a trama de junco pede os dois lados (DoubleSide)
    const etex = new THREE.Texture(extra.escadaAtlas);
    etex.colorSpace = THREE.SRGBColorSpace;
    etex.magFilter = THREE.NearestFilter;
    etex.minFilter = THREE.NearestFilter;
    etex.generateMipmaps = false;
    etex.flipY = false;
    etex.needsUpdate = true;
    const emat = new THREE.MeshBasicMaterial({ map: etex, vertexColors: true, fog: true, side: THREE.DoubleSide });
    patchDayLight(emat, this.ambient, { instGlow: true, instSky: true });
    // Baú de Rocha e Junco (ADR 0089): cor-base de 256 px própria
    const btex = new THREE.Texture(extra.bauAtlas);
    btex.colorSpace = THREE.SRGBColorSpace;
    btex.magFilter = THREE.NearestFilter;
    btex.minFilter = THREE.NearestFilter;
    btex.generateMipmaps = false;
    btex.flipY = false;
    btex.needsUpdate = true;
    const bmat = new THREE.MeshBasicMaterial({ map: btex, vertexColors: true, fog: true });
    patchDayLight(bmat, this.ambient, { instGlow: true, instSky: true });
    // Cama de Junco (ADR 0090): cor-base de 256 px própria; o modelo cobre as duas células
    const ctex2 = new THREE.Texture(extra.camaAtlas);
    ctex2.colorSpace = THREE.SRGBColorSpace;
    ctex2.magFilter = THREE.NearestFilter;
    ctex2.minFilter = THREE.NearestFilter;
    ctex2.generateMipmaps = false;
    ctex2.flipY = false;
    ctex2.needsUpdate = true;
    const camat = new THREE.MeshBasicMaterial({ map: ctex2, vertexColors: true, fog: true });
    patchDayLight(camat, this.ambient, { instGlow: true, instSky: true });
    // Braseiro de Rocha (ADR 0092): apagado e aceso dividem o atlas de 256 × 320 px; o aceso ganha brilho fixo (ver `syncModels`)
    const brtex = new THREE.Texture(extra.braseiroAtlas);
    brtex.colorSpace = THREE.SRGBColorSpace;
    brtex.magFilter = THREE.NearestFilter;
    brtex.minFilter = THREE.NearestFilter;
    brtex.generateMipmaps = false;
    brtex.flipY = false;
    brtex.needsUpdate = true;
    const brmat = new THREE.MeshBasicMaterial({ map: brtex, vertexColors: true, fog: true });
    patchDayLight(brmat, this.ambient, { instGlow: true, instSky: true });
    // Degrau e Cadeira de Junco (ADR 0101): a trama de 64 px repete por face (UV em metros)
    const jtex = new THREE.Texture(extra.juncoTile);
    jtex.colorSpace = THREE.SRGBColorSpace;
    jtex.magFilter = THREE.NearestFilter;
    jtex.minFilter = THREE.NearestFilter;
    jtex.wrapS = jtex.wrapT = THREE.RepeatWrapping;
    jtex.generateMipmaps = false;
    jtex.flipY = false;
    jtex.needsUpdate = true;
    const jmat = new THREE.MeshBasicMaterial({ map: jtex, vertexColors: true, fog: true });
    patchDayLight(jmat, this.ambient, { instGlow: true, instSky: true });
    // Degrau de Pedra (ADR 0109): tira de 3 tiles de 16 px (topo | frente | perfil), uma vez por face (sem repetição)
    const dtex = new THREE.Texture(extra.degrauPedra);
    dtex.colorSpace = THREE.SRGBColorSpace;
    dtex.magFilter = THREE.NearestFilter;
    dtex.minFilter = THREE.NearestFilter;
    dtex.generateMipmaps = false;
    dtex.flipY = false;
    dtex.needsUpdate = true;
    const dmat = new THREE.MeshBasicMaterial({ map: dtex, vertexColors: true, fog: true });
    patchDayLight(dmat, this.ambient, { instGlow: true, instSky: true });
    // Degrau de Madeira (ADR 0139): tira de 9 tiles (carvalho, cerejeira, bétula × topo | frente | perfil), uma vez por face
    const wdtex = new THREE.Texture(extra.degrauMadeira);
    wdtex.colorSpace = THREE.SRGBColorSpace;
    wdtex.magFilter = THREE.NearestFilter;
    wdtex.minFilter = THREE.NearestFilter;
    wdtex.generateMipmaps = false;
    wdtex.flipY = false;
    wdtex.needsUpdate = true;
    const wdmat = new THREE.MeshBasicMaterial({ map: wdtex, vertexColors: true, fog: true });
    patchDayLight(wdmat, this.ambient, { instGlow: true, instSky: true });
    // Cerca e Portão de madeira (ADR 0140): tira de 3 tábuas (carvalho | cerejeira | bétula); modelos por madeira × máscara/estado em `cercaModel.ts`
    const cetex = new THREE.Texture(extra.cercaMadeira);
    cetex.colorSpace = THREE.SRGBColorSpace;
    cetex.magFilter = THREE.NearestFilter;
    cetex.minFilter = THREE.NearestFilter;
    cetex.generateMipmaps = false;
    cetex.flipY = false;
    cetex.needsUpdate = true;
    const cemat = new THREE.MeshBasicMaterial({ map: cetex, vertexColors: true, fog: true });
    patchDayLight(cemat, this.ambient, { instGlow: true, instSky: true });
    // Porta e Alçapão de madeira (ADR 0141): tira 192 × 16 (por madeira: frente | verso | borda | alçapão); a arte tem margem transparente: `alphaTest`
    const pwtex = new THREE.Texture(extra.portaMadeira);
    pwtex.colorSpace = THREE.SRGBColorSpace;
    pwtex.magFilter = THREE.NearestFilter;
    pwtex.minFilter = THREE.NearestFilter;
    pwtex.generateMipmaps = false;
    pwtex.flipY = false;
    pwtex.needsUpdate = true;
    const pwmat = new THREE.MeshBasicMaterial({ map: pwtex, vertexColors: true, fog: true, side: THREE.DoubleSide, alphaTest: 0.5 });
    patchDayLight(pwmat, this.ambient, { instGlow: true, instSky: true });
    // Mureta de Pedra (ADR 0110): tira de 2 tiles de 16 px (topo | face); um modelo por máscara de conexão, gerado em `muretaModel.ts`
    const mtex2 = new THREE.Texture(extra.muretaPedra);
    mtex2.colorSpace = THREE.SRGBColorSpace;
    mtex2.magFilter = THREE.NearestFilter;
    mtex2.minFilter = THREE.NearestFilter;
    mtex2.generateMipmaps = false;
    mtex2.flipY = false;
    mtex2.needsUpdate = true;
    const mumat = new THREE.MeshBasicMaterial({ map: mtex2, vertexColors: true, fog: true });
    patchDayLight(mumat, this.ambient, { instGlow: true, instSky: true });
    // Porta de Junco (ADR 0102): a folha de 64 × 128 px, de frente; dois lados visíveis e a matriz espelha para a dobradiça à direita (por isso DoubleSide)
    const ptex = new THREE.Texture(extra.porta);
    ptex.colorSpace = THREE.SRGBColorSpace;
    ptex.magFilter = THREE.NearestFilter;
    ptex.minFilter = THREE.NearestFilter;
    ptex.generateMipmaps = false;
    ptex.flipY = false;
    ptex.needsUpdate = true;
    const pmat = new THREE.MeshBasicMaterial({ map: ptex, vertexColors: true, fog: true, side: THREE.DoubleSide });
    patchDayLight(pmat, this.ambient, { instGlow: true, instSky: true });
    // Tochas e Fogueira do Orvalis (ADR 0199): caixas + chama animada no shader (atlas `orvalis-fogo.webp` de 128 × 32); sem ele (Titã) as malhas existem, vazias, com o atlas de terreno de reserva
    const fogotex = new THREE.Texture(extra.fogo ?? atlas);
    fogotex.colorSpace = THREE.SRGBColorSpace; fogotex.magFilter = THREE.NearestFilter; fogotex.minFilter = THREE.NearestFilter; fogotex.generateMipmaps = false; fogotex.flipY = false; fogotex.needsUpdate = true;
    const tmat = new THREE.MeshBasicMaterial({ map: fogotex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide });
    patchDayLight(tmat, this.ambient, { instGlow: true, instSky: true, time: this.timeU, fire: true });
    const tocha = tochaModels();
    // Flora marinha (ADR 0135): planos cruzados com a textura do atlas de itens; recorte por alfa, dois lados
    const floraMat = new THREE.MeshBasicMaterial({ map: this.hotbarTex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide });
    patchDayLight(floraMat, this.ambient, { instGlow: true, instSky: true });
    const flora = (Object.keys(FLORA_CELLS) as ModelKind[]).map((k) => [k, floraModel(k, ITEM_ROWS), floraMat] as [ModelKind, ModelData, THREE.Material]);
    // Camas do Orvalis (ADR 0153 e 0185): atlas de 64 × 144 (cor × madeira); sem ele (Titã) as malhas existem, vazias, com o atlas de terreno de reserva
    const camtex = new THREE.Texture(extra.camas ?? atlas);
    camtex.colorSpace = THREE.SRGBColorSpace; camtex.magFilter = THREE.NearestFilter; camtex.minFilter = THREE.NearestFilter; camtex.generateMipmaps = false; camtex.flipY = false; camtex.needsUpdate = true;
    const camasmat = new THREE.MeshBasicMaterial({ map: camtex, vertexColors: true, fog: true });
    patchDayLight(camasmat, this.ambient, { instGlow: true, instSky: true });
    const bauotex = new THREE.Texture(extra.bauO ?? atlas); // Baú de Carvalho do Orvalis (ADR 0173 e 0187): atlas de 80 × 48 (3 madeiras)
    bauotex.colorSpace = THREE.SRGBColorSpace; bauotex.magFilter = THREE.NearestFilter; bauotex.minFilter = THREE.NearestFilter; bauotex.generateMipmaps = false; bauotex.flipY = false; bauotex.needsUpdate = true;
    const bauomat = new THREE.MeshBasicMaterial({ map: bauotex, vertexColors: true, fog: true, alphaTest: 0.5 });
    patchDayLight(bauomat, this.ambient, { instGlow: true, instSky: true });
    const bauO = bauOrvalisModels(0), bauC = bauOrvalisModels(1), bauB = bauOrvalisModels(2); // carvalho, cerejeira, bétula: uma linha de 16 px do atlas cada (ADR 0187)
    const batches: Array<[ModelKind, ModelData, THREE.Material]> = [...flora, ['tocha', tocha.standing, tmat], ['tochaParede', tocha.wall, tmat], ['fogueira', fogueiraModel(), tmat], ['porta', doorModelData(), pmat], ['workbench', titanWorkbenchModel, wmat], ['marco', titanMarcoModel, mmat], ['painel', this.tm.painel, mmat], ['escada', this.tm.escada, emat], ['bau', titanBauModel, bmat], ['bauTampa', this.tm.bauTampa, bmat], ['bauO', bauO.body, bauomat], ['bauOTampa', bauO.lid, bauomat], ['bauC', bauC.body, bauomat], ['bauCTampa', bauC.lid, bauomat], ['bauB', bauB.body, bauomat], ['bauBTampa', bauB.lid, bauomat], ['cama', this.tm.cama, camat], ...ORVALIS_BED_KINDS.map((k, c): [ModelKind, ModelData, THREE.Material] => [k, camaOrvalisModel(c & 1, c >> 1), camasmat]), ['braseiro', this.tm.braseiro, brmat], ['braseiroAceso', this.tm.braseiroAceso, brmat], ['degrau', titanDegrauModel, jmat], ['degrauPedra', titanDegrauPedraModel, dmat], ...WOOD_STAIR_KINDS.map((k, i): [ModelKind, ModelData, THREE.Material] => [k, titanDegrauMadeiraModels[(['carvalho', 'cerejeira', 'betula'] as const)[i]], wdmat]), ...FENCE_KINDS.map((k, i): [ModelKind, ModelData, THREE.Material] => [k, fenceModelData(i >> 4, i & 15), cemat]), ...GATE_KINDS.map((k, i): [ModelKind, ModelData, THREE.Material] => [k, gateModelData(i >> 1, (i & 1) === 1), cemat]), ...WOOD_DOOR_KINDS.map((k, i): [ModelKind, ModelData, THREE.Material] => [k, titanPortaMadeiraModels.portas[(['carvalho', 'cerejeira', 'betula'] as const)[i]], pwmat]), ...TRAPDOOR_KINDS.map((k, i): [ModelKind, ModelData, THREE.Material] => [k, titanPortaMadeiraModels.alcapoes[(['carvalho', 'cerejeira', 'betula'] as const)[(i / 3) | 0]][(['baixo', 'cima', 'aberto'] as const)[i % 3]], pwmat]), ...MURETA_KINDS.map((k, m): [ModelKind, ModelData, THREE.Material] => [k, wallModelData(m), mumat]), ['cadeira', titanCadeiraModel, jmat]];
    for (const [kind, model, material] of batches) {
      const mesh = new THREE.InstancedMesh(modelGeometry(model), material, 8);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.modelMeshes[kind] = mesh;
    }

    // Noz de Duna (ADR 0060): atlas de 144 × 36 px; planta e frutos em malhas separadas para a colhida perder só os frutos. Sem brilho de lanterna por instância (decoração baixa).
    const ntex = new THREE.Texture(extra.nozAtlas);
    ntex.colorSpace = THREE.SRGBColorSpace;
    ntex.magFilter = THREE.NearestFilter;
    ntex.minFilter = THREE.NearestFilter;
    ntex.generateMipmaps = false;
    ntex.flipY = false;
    ntex.needsUpdate = true;
    const nmat = new THREE.MeshBasicMaterial({ map: ntex, vertexColors: true, fog: true, side: THREE.DoubleSide });
    patchDayLight(nmat, this.ambient, { instSky: true });
    for (const [model, key] of [[this.tm.nozPlanta, 'nutPlantMesh'], [this.tm.nozFrutos, 'nutFruitMesh']] as const) {
      const mesh = new THREE.InstancedMesh(modelGeometry(model), nmat, 8);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this[key] = mesh;
    }

    // Farejador de Duna (ADR 0061): atlas de 224 × 36 px; uma malha por parte, em torno do pivô de cada uma
    const ftex = new THREE.Texture(extra.farejadorAtlas);
    ftex.colorSpace = THREE.SRGBColorSpace;
    ftex.magFilter = THREE.NearestFilter;
    ftex.minFilter = THREE.NearestFilter;
    ftex.generateMipmaps = false;
    ftex.flipY = false;
    ftex.needsUpdate = true;
    const fmat = new THREE.MeshBasicMaterial({ map: ftex, vertexColors: true, fog: true });
    patchDayLight(fmat, this.ambient, { instSky: true });
    this.farejadorMat = fmat;
    for (const [name, part] of Object.entries(this.tm.farejador.parts)) this.farejadorGeos[name] = modelGeometry(part);
    if (extra.fazenda) this.fazenda = new FazendaView(this.scene, orvalisFazendaModelos as unknown as FazendaModels, extra.fazenda, (m) => patchDayLight(m, this.ambient));
    if (extra.bento) this.npcs.bento = new GrunhoView(this.scene, orvalisBentoModelos as unknown as GrunhoModels, extra.bento, (m) => patchDayLight(m, this.ambient), 'bento');
    if (extra.amelia) this.npcs.amelia = new GrunhoView(this.scene, orvalisAmeliaModelos as unknown as GrunhoModels, extra.amelia, (m) => patchDayLight(m, this.ambient), 'amelia');
    if (extra.tome) this.npcs.tome = new GrunhoView(this.scene, orvalisTomeModelos as unknown as GrunhoModels, extra.tome, (m) => patchDayLight(m, this.ambient), 'tome');
    if (extra.gaspar) this.npcs.gaspar = new GrunhoView(this.scene, orvalisGasparModelos as unknown as GrunhoModels, extra.gaspar, (m) => patchDayLight(m, this.ambient), 'gaspar');
    if (extra.grunho) this.grunho = new GrunhoView(this.scene, orvalisGrunhoModelos as unknown as GrunhoModels, extra.grunho, (m) => patchDayLight(m, this.ambient)); // o mob inimigo (ADR 0147)

    // junco de vidro: duas faixas cruzadas por planta, balanço leve no shader (uTime), sem colisão (não existe no volume)
    const rtex = new THREE.Texture(extra.reed);
    rtex.colorSpace = THREE.SRGBColorSpace;
    rtex.magFilter = THREE.NearestFilter;
    rtex.minFilter = THREE.NearestFilter;
    rtex.generateMipmaps = false;
    rtex.needsUpdate = true;
    const rmat = new THREE.MeshBasicMaterial({ map: rtex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide });
    patchDayLight(rmat, this.ambient, { time: this.timeU, instSky: true });
    this.reedMat = rmat;
    for (let v = 0; v < REED_VARIANTS; v++) {
      const geo = reedGeometry(v);
      const mesh = new THREE.InstancedMesh(geo, rmat, 32);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.reedGeos.push(geo);
      this.reedMeshes.push(mesh);
    }

    // junco cultivado (ADR 0083): as mesmas faixas cruzadas do junco, com o atlas de cultivo (muda, crescendo, adulto, ressecado)
    const ctex = new THREE.Texture(extra.cultivo);
    ctex.colorSpace = THREE.SRGBColorSpace;
    ctex.magFilter = THREE.NearestFilter;
    ctex.minFilter = THREE.NearestFilter;
    ctex.generateMipmaps = false;
    ctex.needsUpdate = true;
    const cmat = new THREE.MeshBasicMaterial({ map: ctex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide });
    patchDayLight(cmat, this.ambient, { time: this.timeU, instSky: true });
    this.cropMat = cmat;
    for (let f = 0; f < CROP_FRAMES; f++) {
      const geo = reedGeometry(f, CROP_FRAMES);
      const mesh = new THREE.InstancedMesh(geo, cmat, 16);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.cropGeos.push(geo);
      this.cropMeshes.push(mesh);
    }
    // horta do Orvalis (ADR 0113): atlas de 49 quadros de 32 px (ADR 0143); faixas em '#' (como as plantações do Minecraft), sem repetição
    const gtex = new THREE.Texture(extra.horta);
    gtex.colorSpace = THREE.SRGBColorSpace;
    gtex.magFilter = THREE.NearestFilter;
    gtex.minFilter = THREE.NearestFilter;
    gtex.generateMipmaps = false;
    gtex.needsUpdate = true;
    this.gardenMat = new THREE.MeshBasicMaterial({ map: gtex, vertexColors: true, fog: true, alphaTest: 0.5, side: THREE.DoubleSide });
    patchDayLight(this.gardenMat, this.ambient, { time: this.timeU, instSky: true });
    for (let f = 0; f < GARDEN_MESHES; f++) {
      const geo = f < GARDEN_FRAMES ? gardenGeometry(f, GARDEN_FRAMES) : attachedStemGeometry(STEM_ATTACHED_COL + ((f - GARDEN_FRAMES) >> 2), (f - GARDEN_FRAMES) & 3, GARDEN_FRAMES); // caule conectado (ADR 0128): a placa aponta para o fruto
      const mesh = new THREE.InstancedMesh(geo, this.gardenMat, 16);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.gardenGeos.push(geo);
      this.gardenMeshes.push(mesh);
    }

    // fila inicial: todas as seções não vazias da região (4 × 4 chunks), da mais perto da chegada para fora
    for (const k of initialSections(this.volume)) this.pending.add(k);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  /** Refaz as instâncias das lanternas quando alguma foi posta ou retirada (ou o mapa foi carregado). Cresce a capacidade dobrando. */
  private syncLanterns(): void {
    if (this.lanternSeen === this.volume.lanternVersion) return;
    this.lanternSeen = this.volume.lanternVersion;
    const cells = this.volume.lanternCells();
    if (cells.length > this.lanternStructure.instanceMatrix.count) {
      const cap = Math.max(cells.length, this.lanternStructure.instanceMatrix.count * 2);
      for (const m of [this.lanternStructure, this.lanternCore]) {
        const n = new THREE.InstancedMesh(m.geometry, m.material, cap);
        n.frustumCulled = false;
        this.scene.remove(m);
        this.scene.add(n);
        if (m === this.lanternStructure) this.lanternStructure = n; else this.lanternCore = n;
      }
    }
    const mat = new THREE.Matrix4();
    cells.forEach(([x, y, z], i) => { mat.makeTranslation(x + 0.5, y, z + 0.5); this.lanternStructure.setMatrixAt(i, mat); this.lanternCore.setMatrixAt(i, mat); });
    this.lanternStructure.count = this.lanternCore.count = cells.length;
    this.lanternStructure.instanceMatrix.needsUpdate = this.lanternCore.instanceMatrix.needsUpdate = true;
  }

  /** Refaz as instâncias dos modelos 3D (mesa, Marco, Painel: postos, retirados, carregados) e o brilho de cada uma (maior luz de lanterna nas 6 células vizinhas). */
  private syncModels(force: boolean): void {
    if (!force && this.modelSeen === this.volume.modelVersion) return;
    this.modelSeen = this.volume.modelVersion;
    const mat = new THREE.Matrix4();
    for (const kind of ['workbench', 'marco', 'painel', 'escada', 'bau', 'bauO', 'bauC', 'bauB', 'cama', ...ORVALIS_BED_KINDS, 'braseiro', 'braseiroAceso', 'degrau', 'degrauPedra', ...WOOD_STAIR_KINDS, ...FENCE_KINDS, ...GATE_KINDS, ...WOOD_DOOR_KINDS, ...TRAPDOOR_KINDS, ...MURETA_KINDS, 'cadeira', 'porta', 'tocha', 'tochaParede', 'fogueira', ...(Object.keys(FLORA_CELLS) as ModelKindName[])] as const) {
      const cells = this.volume.modelCells(kind);
      for (const target of kind in LID_OF ? [kind, LID_OF[kind as keyof typeof LID_OF]] as ModelKind[] : [kind]) { // a tampa do baú é outra malha nas mesmas células (ADR 0093)
        let mesh = this.modelMeshes[target];
        if (cells.length > mesh.instanceMatrix.count) {
          const n = new THREE.InstancedMesh(mesh.geometry, mesh.material, Math.max(cells.length, mesh.instanceMatrix.count * 2));
          n.frustumCulled = false;
          this.scene.remove(mesh);
          this.scene.add(n);
          mesh = this.modelMeshes[target] = n;
        }
        const glow = new Float32Array(mesh.instanceMatrix.count * 3), skyI = new Float32Array(mesh.instanceMatrix.count).fill(1);
        if (isLidKind(target)) for (const [k, l] of [...this.lidIndex]) if (l.lid === target) this.lidIndex.delete(k); // cada baú limpa só as tampas do próprio tipo
        if (isDoorKind(target)) for (const [k, d] of [...this.doorIndex]) if (d.kind === target) this.doorIndex.delete(k);
        cells.forEach(([x, y, z, turn], i) => {
          if (isLidKind(target)) { this.lidIndex.set(lidKey(x, y, z), { i, x, y, z, turn, lid: target }); this.setLidMatrix(mesh, i, x, y, z, turn, this.lidAngles.get(lidKey(x, y, z)) ?? 0, target); }
          else if (isDoorKind(target)) { // o `turn` leva giro (0–3), abertura (bit 2) e dobradiça à direita (bit 3); a folha parte da abertura que já tinha (ADR 0102)
            const key = lidKey(x, y, z), open = (turn & 4) !== 0, d = { kind: target, i, x, y, z, turn: turn & 3, hingeRight: (turn & 8) !== 0, open };
            this.doorIndex.set(key, d);
            if (!this.doorAmt.has(key)) this.doorAmt.set(key, open ? 1 : 0);
            this.setDoorMatrix(mesh, d, this.doorAmt.get(key)!);
          }
          else { mat.makeRotationY(turn * Math.PI / 2).setPosition(x + 0.5, y, z + 0.5); mesh.setMatrixAt(i, mat); }
          let lv = 0, sk = this.volume.skyLight(x, y, z);
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { lv = Math.max(lv, this.volume.light(x + dx, y + dy, z + dz)); sk = Math.max(sk, this.volume.skyLight(x + dx, y + dy, z + dz)); }
          skyI[i] = sk / 15; // a instância vive no céu da própria célula ou da vizinhança (a mesa, opaca, enxerga o ar em volta)
          const w = Math.max(lv > 0 ? Math.pow(lv / 15, 1.3) * 0.7 : 0, kind === 'braseiroAceso' ? EMBER_GLOW : kind === 'fogueira' ? CAMPFIRE_GLOW : kind === 'tocha' || kind === 'tochaParede' ? TORCH_GLOW : 0); // o braseiro aceso e a tocha brilham sozinhos, de dia e de noite
          glow.set([w, w * 0.72, w * 0.38], i * 3);
        });
        mesh.geometry.setAttribute('iGlow', new THREE.InstancedBufferAttribute(glow, 3));
        mesh.geometry.setAttribute('iSky', new THREE.InstancedBufferAttribute(skyI, 1));
        mesh.count = cells.length;
        mesh.instanceMatrix.needsUpdate = true;
        if (isDoorKind(target)) for (const k of [...this.doorAmt.keys()]) if (!this.doorIndex.has(k)) this.doorAmt.delete(k); // porta que saiu: a próxima nasce no estado dela
      }
    }
  }

  // ---- Porta de Junco (ADR 0102) ----
  private readonly doorAmt = new Map<string, number>();
  private readonly doorIndex = new Map<string, { kind: DoorKind; i: number; x: number; y: number; z: number; turn: number; hingeRight: boolean; open: boolean }>();
  private doorTime = 0;
  /** Matriz da folha: posição da célula, giro, eixo da dobradiça e abertura (`doorPose`); com a dobradiça à direita o modelo (dobradiça à esquerda) é espelhado em x. */
  private setDoorMatrix(mesh: THREE.InstancedMesh, d: { i: number; x: number; y: number; z: number; turn: number; hingeRight: boolean }, amount: number): void {
    const [px, pz] = doorPivot(d.hingeRight), [cx, cz] = DOOR_CLOSED_CENTER, t = new THREE.Matrix4();
    const m = new THREE.Matrix4().makeTranslation(d.x + 0.5, d.y, d.z + 0.5);
    m.multiply(t.makeRotationY(d.turn * Math.PI / 2)).multiply(t.makeTranslation(px, 0, pz)).multiply(t.makeRotationY(doorAngle(d.hingeRight, amount))).multiply(t.makeTranslation(cx - px, 0, cz - pz));
    if (d.hingeRight) m.multiply(t.makeScale(-1, 1, 1));
    mesh.setMatrixAt(d.i, m);
  }
  private animateDoors(time: number): void {
    const dt = this.doorTime ? Math.min(0.1, time - this.doorTime) : 0;
    this.doorTime = time;
    const moved = new Set<THREE.InstancedMesh>();
    for (const [key, d] of this.doorIndex) {
      const mesh = this.modelMeshes[d.kind];
      const amt = this.doorAmt.get(key) ?? 0;
      if (!doorMoving(amt, d.open)) continue;
      const next = stepDoor(amt, d.open, dt);
      this.doorAmt.set(key, next);
      this.setDoorMatrix(mesh, d, next);
      moved.add(mesh);
    }
    for (const mesh of moved) mesh.instanceMatrix.needsUpdate = true;
  }
  /** Abertura visual da porta da célula (0 fechada, 1 aberta; testes de navegador). */
  doorAmount(x: number, y: number, z: number): number { return this.doorAmt.get(lidKey(x, y, z)) ?? 0; }
  /** Portas desenhadas (diagnóstico e testes de navegador). */
  get portaCount(): number { return this.modelMeshes.porta.count; }

  // ---- Tampa do baú (ADR 0093) ----
  private readonly lidAngles = new Map<string, number>();
  private readonly lidIndex = new Map<string, { i: number; x: number; y: number; z: number; turn: number; lid: ModelKind }>(); // `lid` = a malha da tampa (a do Titã ou a do baú do Orvalis de cada madeira, ADR 0158 e 0187)
  private openChest: string | null = null;
  private lidTime = 0;
  /** Matriz da tampa: a posição do baú, o giro, a dobradiça e a abertura (a frente sobe; a dobradiça fica atrás, em −z). */
  private setLidMatrix(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, turn: number, angle: number, lid: ModelKind = 'bauTampa'): void {
    const [px, py, pz] = lid !== 'bauTampa' ? bauOrvalisPivot : this.tm.bauTampa.pivot, t = new THREE.Matrix4();
    const m = new THREE.Matrix4().makeTranslation(x + 0.5, y, z + 0.5);
    m.multiply(t.makeRotationY(turn * Math.PI / 2)).multiply(t.makeTranslation(px, py, pz)).multiply(t.makeRotationX(-angle));
    mesh.setMatrixAt(i, m);
  }
  /** O baú cujo painel está aberto (a tampa abre) ou `null`; o que estava aberto fecha sozinho. */
  setOpenChest(cell: { x: number; y: number; z: number } | null): void {
    this.openChest = cell ? lidKey(cell.x, cell.y, cell.z) : null;
    if (this.openChest && !this.lidAngles.has(this.openChest)) this.lidAngles.set(this.openChest, 0);
  }
  /** Quantos baús estão com a tampa em movimento ou aberta (diagnóstico e testes de navegador). */
  get lidsActive(): number { return this.lidAngles.size; }
  lidAngle(x: number, y: number, z: number): number { return this.lidAngles.get(lidKey(x, y, z)) ?? 0; }
  private animateLids(time: number): void {
    const dt = this.lidTime ? time - this.lidTime : 0;
    this.lidTime = time;
    if (!this.lidAngles.size) return;
    for (const [key, angle] of [...this.lidAngles]) {
      const open = key === this.openChest, next = stepLid(angle, open, dt), cell = this.lidIndex.get(key);
      if (cell) this.setLidMatrix(this.modelMeshes[cell.lid], cell.i, cell.x, cell.y, cell.z, cell.turn, next, cell.lid);
      if (!open && lidIdle(next, false)) this.lidAngles.delete(key); else this.lidAngles.set(key, next);
    }
    for (const k of LID_KINDS) this.modelMeshes[k].instanceMatrix.needsUpdate = true;
  }

  /** Mesas desenhadas (diagnóstico e testes de navegador). */
  get workbenchCount(): number { return this.modelMeshes.workbench.count; }
  /** Marcos e Painéis desenhados (diagnóstico e testes de navegador). */
  get marcoCount(): number { return this.modelMeshes.marco.count; }
  get painelCount(): number { return this.modelMeshes.painel.count; }
  /** Escadas desenhadas (diagnóstico e testes de navegador). */
  get escadaCount(): number { return this.modelMeshes.escada.count; }
  /** Baús desenhados (diagnóstico e testes de navegador). */
  get bauCount(): number { return this.modelMeshes.bau.count; }
  /** Camas desenhadas (diagnóstico e testes de navegador). */
  get camaCount(): number { return this.modelMeshes.cama.count; }
  /** Braseiros desenhados, apagados e acesos (diagnóstico e testes de navegador). */
  get braseiroCount(): number { return this.modelMeshes.braseiro.count; }
  get braseiroAcesoCount(): number { return this.modelMeshes.braseiroAceso.count; }


  // ---- Luz do céu das plantas (ADR 0123, fase 3) ----
  private lastReeds: ReadonlyArray<{ x: number; y: number; z: number }> = [];
  private lastCrops: ReadonlyArray<{ x: number; y: number; z: number; frame: number }> = [];
  private lastNuts: ReadonlyArray<{ x: number; y: number; z: number; ripe: boolean; s?: number }> = [];
  private skySeen = 0;
  /** Luz do céu de cada instância de planta (a célula dela, 0–1): sob um teto ou numa caverna a planta escurece como o resto. */
  private setInstSky(mesh: THREE.InstancedMesh, cells: ReadonlyArray<{ x: number; y: number; z: number }>): void {
    const a = new Float32Array(mesh.instanceMatrix.count).fill(1);
    cells.forEach((c, i) => { a[i] = this.volume.skyLight(c.x, c.y, c.z) / 15; });
    mesh.geometry.setAttribute('iSky', new THREE.InstancedBufferAttribute(a, 1));
  }
  /** O céu mudou (uma edição abriu ou fechou luz): relê o céu das plantas desenhadas. */
  private refreshPlantSky(): void {
    if (this.skySeen === this.volume.skyRev) return;
    this.skySeen = this.volume.skyRev;
    this.setReeds(this.lastReeds); this.setCrops(this.lastCrops); this.setNuts(this.lastNuts);
  }

  /** Juncos de vidro: `list` = células de ar sobre areia úmida (o jogo filtra as que foram construídas). Silhueta, rotação e tamanho por planta, determinísticos pela posição. */
  setReeds(list: ReadonlyArray<{ x: number; y: number; z: number }>): void {
    this.lastReeds = list;
    const groups: Array<Array<{ x: number; y: number; z: number; f: number }>> = Array.from({ length: REED_VARIANTS }, () => []);
    for (const r of list) {
      const h = Math.sin(r.x * 12.9898 + r.z * 78.233) * 43758.5453, f = h - Math.floor(h);
      groups[reedVariant(r.x, r.z)].push({ ...r, f });
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    groups.forEach((g, v) => {
      let mesh = this.reedMeshes[v];
      if (g.length > mesh.instanceMatrix.count) {
        this.scene.remove(mesh);
        mesh = new THREE.InstancedMesh(this.reedGeos[v], this.reedMat, Math.max(g.length, mesh.instanceMatrix.count * 2));
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.reedMeshes[v] = mesh;
      }
      g.forEach((r, i) => {
        q.setFromAxisAngle(up, r.f * Math.PI);
        sc.set(0.85 + r.f * 0.3, 0.8 + ((r.f * 7) % 1) * 0.5, 0.85 + r.f * 0.3);
        m.compose(p.set(r.x + 0.5, r.y, r.z + 0.5), q, sc);
        mesh.setMatrixAt(i, m);
      });
      mesh.count = g.length;
      mesh.instanceMatrix.needsUpdate = true;
      this.setInstSky(mesh, g);
    });
  }

  /** Plantas de junco cultivadas de pé (ADR 0083): `frame` = coluna do atlas de cultivo. Giro fixo pela posição; a lista vazia esconde todas. */
  setCrops(list: ReadonlyArray<{ x: number; y: number; z: number; frame: number }>): void {
    this.lastCrops = list;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (let f = 0; f < CROP_FRAMES; f++) {
      const g = list.filter((c) => c.frame === f);
      let mesh = this.cropMeshes[f];
      if (g.length > mesh.instanceMatrix.count) {
        this.scene.remove(mesh);
        mesh = new THREE.InstancedMesh(this.cropGeos[f], this.cropMat, Math.max(g.length, mesh.instanceMatrix.count * 2));
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.cropMeshes[f] = mesh;
      }
      g.forEach((c, i) => {
        const h = Math.sin(c.x * 12.9898 + c.z * 78.233) * 43758.5453, r = h - Math.floor(h);
        q.setFromAxisAngle(up, r * Math.PI);
        m.compose(p.set(c.x + 0.5, c.y, c.z + 0.5), q, sc);
        mesh.setMatrixAt(i, m);
      });
      mesh.count = g.length;
      mesh.instanceMatrix.needsUpdate = true;
      this.setInstSky(mesh, g);
    }
    for (let f = 0; f < GARDEN_MESHES; f++) { // a horta: os quadros `CROP_FRAMES + f` (sem giro por posição: as faixas em '#' são simétricas)
      const g = list.filter((c) => c.frame === CROP_FRAMES + f);
      let mesh = this.gardenMeshes[f];
      if (g.length > mesh.instanceMatrix.count) {
        this.scene.remove(mesh);
        mesh = new THREE.InstancedMesh(this.gardenGeos[f], this.gardenMat, Math.max(g.length, mesh.instanceMatrix.count * 2));
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.gardenMeshes[f] = mesh;
      }
      g.forEach((c, i) => { m.compose(p.set(c.x + 0.5, c.y, c.z + 0.5), q.identity(), sc); mesh.setMatrixAt(i, m); });
      mesh.count = g.length;
      mesh.instanceMatrix.needsUpdate = true;
      this.setInstSky(mesh, g);
    }
  }

  /** Plantas de Noz de Duna de pé: a planta sempre, os frutos só nas maduras. Giro fixo pela posição. */
  setNuts(list: ReadonlyArray<{ x: number; y: number; z: number; ripe: boolean; s?: number }>): void {
    this.lastNuts = list;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const fill = (mesh: THREE.InstancedMesh, items: ReadonlyArray<{ x: number; y: number; z: number; s?: number }>): THREE.InstancedMesh => {
      if (items.length > mesh.instanceMatrix.count) {
        const n = new THREE.InstancedMesh(mesh.geometry, mesh.material, Math.max(items.length, mesh.instanceMatrix.count * 2));
        n.frustumCulled = false;
        this.scene.remove(mesh);
        this.scene.add(n);
        mesh = n;
      }
      items.forEach((n, i) => { q.setFromAxisAngle(up, nutTurn(n.x, n.z) * Math.PI * 2); m.compose(p.set(n.x + 0.5, n.y, n.z + 0.5), q, sc.setScalar(n.s ?? 1)); mesh.setMatrixAt(i, m); }); // `s` = tamanho do broto da noz plantada (ADR 0083)
      mesh.count = items.length;
      mesh.instanceMatrix.needsUpdate = true;
      this.setInstSky(mesh, items);
      return mesh;
    };
    this.nutPlantMesh = fill(this.nutPlantMesh, list);
    this.nutFruitMesh = fill(this.nutFruitMesh, list.filter((n) => n.ripe));
  }
  /** Farejadores de Duna: pés, giro (`rotation.y`), escala, rolagem de costas e pose das partes de cada animal; a lista vazia esconde todos. */
  // ---- Jogadores da sala (ADR 0104): boneco simples (corpo e cabeça) e o nome em cima ----
  private readonly remotes = new Map<number, { g: THREE.Group; label: string; skin?: number; limbs?: Record<string, THREE.Group>; meshes?: THREE.Mesh[]; prev?: { x: number; z: number }; phase: number; amp: number }>();
  /** Desenha os outros jogadores da sala; quem saiu da lista some. Posição é a dos pés; `yaw` do olhar. */
  setRemotePlayers(list: ReadonlyArray<{ id: number; name: string; x: number; y: number; z: number; yaw: number; /** Skin da landing (ADR 0244); ausente = boneco simples. */ skin?: number }>): void {
    const seen = new Set<number>();
    for (const p of list) {
      seen.add(p.id);
      let r = this.remotes.get(p.id);
      if (!r || r.label !== p.name || r.skin !== p.skin) {
        if (r) { this.scene.remove(r.g); }
        let g: THREE.Group, limbs: Record<string, THREE.Group> | undefined;
        const parts: THREE.Object3D[] = [];
        if (p.skin !== undefined) { ({ g, limbs } = this.buildSkinBody(p.skin, false)); } // a skin escolhida na landing (ADR 0244)
        else {
          g = new THREE.Group(); const hue = (p.id * 0.17) % 1;
          const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hue, 0.55, 0.55), fog: true });
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.28), mat); body.position.y = 0.75;
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0xe8c9a0, fog: true })); head.position.y = 1.42;
          const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0x222222 })); nose.position.set(0, 1.42, -0.19); // a frente do olhar (−Z com yaw 0)
          parts.push(body, head, nose);
        }
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48;
        const c = cv.getContext('2d')!; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#000b'; c.fillStyle = '#fff';
        c.strokeText(p.name, 128, 24); c.fillText(p.name, 128, 24);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); label.scale.set(1.6, 0.3, 1); label.position.y = 1.95;
        g.add(...parts, label);
        this.scene.add(g);
        const meshes: THREE.Mesh[] = []; if (limbs) g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === this.skinMat) meshes.push(m); });
        r = { g, label: p.name, skin: p.skin, limbs, meshes, phase: 0, amp: 0 };
        this.remotes.set(p.id, r);
      }
      if (r.limbs) { // balanço ao andar, como o avatar (ADR 0184)
        const moved = r.prev ? Math.hypot(p.x - r.prev.x, p.z - r.prev.z) : 0;
        r.prev = { x: p.x, z: p.z }; r.phase += Math.min(moved, 0.5) * 6; r.amp += ((moved > 0.002 ? 1 : 0) - r.amp) * 0.25;
        const sw = Math.sin(r.phase) * 0.7 * r.amp, L = r.limbs;
        if (L.armR) L.armR.rotation.x = sw; if (L.armL) L.armL.rotation.x = -sw; if (L.legR) L.legR.rotation.x = -sw; if (L.legL) L.legL.rotation.x = sw;
      }
      r.g.position.set(p.x, p.y, p.z);
      r.g.rotation.y = p.yaw;
      if (r.meshes?.length) tintMeshes(r.meshes, this.skyLevelAt(p.x, p.y + 1, p.z), Math.max(0.35, this.ambient.value.y)); // luz do céu e do dia no corpo (ADR 0245)
    }
    for (const [id, r] of [...this.remotes]) if (!seen.has(id)) { this.scene.remove(r.g); this.remotes.delete(id); }
  }

  /** Nível de céu (0–15) da célula do ponto, para a luz das entidades (ADR 0245). */
  private skyLevelAt(x: number, y: number, z: number): number { return this.volume.skyLight(Math.floor(x), Math.floor(y), Math.floor(z)); }

  /** Fauna de fazenda: pés, giro e pose de cada animal visível (a lista vazia esconde todos). */
  setFauna(list: readonly FazendaItem[]): void { if (this.fazenda) { this.fazenda.light ??= (x, y, z) => this.skyLevelAt(x, y, z); this.fazenda.set(list); } }
  /** Grunhos (mob inimigo, ADR 0147): pés, giro e pose de cada um visível (a lista vazia esconde todos). */
  setGrunhos(list: readonly GrunhoItem[]): void { if (this.grunho) { this.grunho.light ??= (x, y, z) => this.skyLevelAt(x, y, z); this.grunho.set(list); } }
  /** NPCs da aldeia (ADR 0152): pés, giro e pose de cada um visível (a lista vazia esconde todos). */
  setNpcs(groups: Readonly<Record<string, readonly GrunhoItem[]>>): void { for (const [def, view] of Object.entries(this.npcs)) { view.light ??= (x, y, z) => this.skyLevelAt(x, y, z); view.set(groups[def] ?? []); } }
  /** Flechas em voo (ADR 0190): uma haste fina por flecha, virada para a velocidade; o conjunto é reaproveitado entre quadros. */
  setArrows(list: ReadonlyArray<{ x: number; y: number; z: number; vx: number; vy: number; vz: number }>): void {
    if (!this.arrowGeo) { this.arrowGeo = new THREE.BoxGeometry(0.05, 0.05, 0.8); this.arrowMat = new THREE.MeshBasicMaterial({ color: 0xd9c9a0, fog: true }); }
    while (this.arrowMeshes.length < list.length) { const m = new THREE.Mesh(this.arrowGeo, this.arrowMat!); m.frustumCulled = false; this.scene.add(m); this.arrowMeshes.push(m); }
    this.arrowMeshes.forEach((m, i) => {
      const a = list[i]; m.visible = !!a;
      if (!a) return;
      m.position.set(a.x, a.y, a.z); m.lookAt(a.x + a.vx, a.y + a.vy, a.z + a.vz);
    });
  }
  private arrowGeo: THREE.BoxGeometry | null = null; private arrowMat: THREE.MeshBasicMaterial | null = null; private arrowMeshes: THREE.Mesh[] = [];

  /** Desenha os botes (madeira, posição e giro); a luz do dia é a do resto do mundo (ADR 0137). */
  setBoats(list: readonly BoatDraw[]): void {
    if (!this.boatView) {
      if (!list.length) return;
      this.boatView = new BoatView(this.scene, orvalisBoatUrls, (map) => { const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: true, side: THREE.DoubleSide }); patchDayLight(m, this.ambient); return m; });
    }
    this.boatView.set(list);
  }

  setFarejadores(list: ReadonlyArray<{ x: number; y: number; z: number; yaw: number; scale: number; pose: { bob: number; roll: number; headPitch: number; headYaw: number; tailYaw: number; legs: readonly number[] } }>): void {
    while (this.farejadores.length < list.length) {
      const group = new THREE.Group(), parts: Record<string, THREE.Mesh> = {};
      group.rotation.order = 'YXZ'; // gira em Y (rumo) e depois rola em X (eixo do comprimento: o modelo olha para −X)
      for (const [name, part] of Object.entries(this.tm.farejador.parts)) {
        const mesh = new THREE.Mesh(this.farejadorGeos[name], this.farejadorMat);
        mesh.position.set(part.pivot[0], part.pivot[1], part.pivot[2]);
        mesh.frustumCulled = false;
        parts[name] = mesh; group.add(mesh);
      }
      this.scene.add(group);
      this.farejadores.push({ group, parts });
    }
    if (list.length && !this.rigTemplate && !this.rigLoading) this.loadRig();
    this.farejadores.forEach((e, i) => {
      const s = list[i];
      if (this.rigTemplate && !e.rig) { e.rig = this.rigTemplate.make(); this.scene.add(e.rig.group); } // o molde chegou: este animal passa ao rig
      const active = e.rig ? e.rig.group : e.group;
      e.group.visible = !!s && !e.rig;
      if (e.rig) e.rig.group.visible = !!s;
      if (!s) return;
      active.scale.setScalar(s.scale);
      active.position.set(s.x, s.y + (s.pose.bob + 0.72 * Math.sin(s.pose.roll / 2)) * s.scale, s.z); // de costas o dorso fica no chão: sobe o centro para não afundar
      active.rotation.order = 'YXZ';
      active.rotation.set(s.pose.roll, s.yaw, 0);
      if (e.rig) { e.rig.apply(s.pose); return; }
      e.parts.cabeca.rotation.set(0, s.pose.headYaw, s.pose.headPitch);
      e.parts.cauda.rotation.set(0, s.pose.tailYaw, 0);
      (['pata_dd', 'pata_de', 'pata_td', 'pata_te'] as const).forEach((k, j) => e.parts[k].rotation.set(0, 0, s.pose.legs[j]));
    });
  }
  /** Carrega o GLB com rig uma vez (falha = continua nas 7 partes, sem tentar de novo). */
  private loadRig(): void {
    this.rigLoading = true;
    loadFarejadorRig(titanFarejadorRigUrl, (map) => {
      const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: true, side: THREE.DoubleSide });
      patchDayLight(m, this.ambient);
      return m;
    }).then((t) => { this.rigTemplate = t; }, (e) => { console.warn('Titã: rig do Farejador não carregou; ficam as 7 partes', e); });
  }
  /**
   * Item na mão (id do item ou null = mão vazia; ADR 0087): cada categoria tem a sua malha, feita uma vez e guardada: **modelo** (GLB: Adaga e Picareta de Rocha, ADRs 0071 e 0078), **bloco**
   * (cubo com as texturas do terreno), **item plano** e **ferramenta** (sprite extrudado a partir da máscara de `itemMasks.json`) e **mão vazia** (o braço). Trocar de item afunda o antigo e sobe o novo.
   */
  setHeld(item: number | null): void {
    if (this.heldInit && item === this.heldItem) return;
    const first = !this.heldInit, prev = this.heldKey;
    this.heldInit = true;
    this.heldItem = item;
    this.heldKey = item ?? 0;
    this.ensureHeld(item);
    if (first) this.shownKey = this.heldKey;
    else { if (!this.equip.active) this.shownKey = prev; this.equip.start(); }
  }
  private ensureHeld(item: number | null): void {
    const key = item ?? 0, cat = heldCategory(item, false); // arma, ferramenta e item são sprite extrudado (ADR 0097); `model` fica reservado às exceções em 3D (tridente, besta)
    const fx = fxOf(item);
    this.heldFx.set(key, fx);
    this.heldKinds.set(key, cat === 'hand' ? 'hand' : cat === 'block' ? 'block' : cat === 'tool' ? (fx === 'pick' ? 'pickaxe' : fx === 'axe' || fx === 'shovel' || fx === 'hoe' || fx === 'club' ? fx : fx === 'sword' || fx === 'dagger' ? 'sword' : 'tool') : 'flat');
    if (this.held.has(key)) return;
    const g = cat === 'hand' ? this.buildArm() : cat === 'block' ? this.buildBlock(item!) : this.buildFlat(item!, cat === 'tool');
    if (!g) { this.held.set(key, 'failed'); return; }
    g.visible = false;
    this.handScene.add(g);
    this.held.set(key, g);
  }
  /** Luz da mão: dia (`ambient`) com piso `HAND_MIN_LIGHT` + luz de bloco (lanterna, tocha, braseiro) da célula dos olhos, a mesma curva `warm` da malha (ADR 0175). */
  private updateHandLight(): void {
    const p = this.camera.position, w = warm(this.volume.light(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)));
    const a = this.ambient.value, m = HAND_MIN_LIGHT, k = skyFactor(this.skyLevelAt(p.x, p.y, p.z)); // o dia da mão também vale só onde o céu chega (ADR 0245)
    this.handAmbient.value.set(Math.max(a.x * k, m) + w, Math.max(a.y * k, m) + w * 0.72, Math.max(a.z * k, m) + w * 0.38);
  }
  /** Braço direito da mão vazia (4 × 12 × 4 px da skin: 0,25 × 0,75 × 0,25), com a base na origem para girar a partir do ombro. */
  private buildArm(): THREE.Group {
    const geo = new THREE.BoxGeometry(0.25, 0.75, 0.25);
    geo.translate(0, 0.375, 0);
    shadeHeld(geo, (nx, ny, nz) => Math.max(0.55, Math.min(1, 0.75 + 0.2 * ny + 0.1 * nx + 0.1 * nz)));
    const m = new THREE.MeshBasicMaterial({ color: 0xc4966c, vertexColors: true });
    patchDayLight(m, this.handAmbient);
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false;
    const g = new THREE.Group();
    g.add(mesh);
    return g;
  }
  /** Bloco cúbico na mão: cubo de 0,4 com as texturas do terreno (topo, lateral e base) e o sombreado fixo por face; gira 45° na pose para mostrar duas laterais e o topo. */
  private buildBlock(item: number): THREE.Group | null {
    const tiles = heldBlockTiles(item);
    if (!tiles) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    [tiles[1], tiles[1], tiles[0], tiles[2], tiles[1], tiles[1]].forEach((tile, f) => { // ordem do BoxGeometry: +x, −x, +y, −y, +z, −z
      const [u0, v0, u1, v1] = tileUV(tile);
      uv.setXY(f * 4, u0, v1); uv.setXY(f * 4 + 1, u1, v1); uv.setXY(f * 4 + 2, u0, v0); uv.setXY(f * 4 + 3, u1, v0);
    });
    shadeHeld(geo, (nx, ny, nz) => (ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : nx > 0.5 ? 0.86 : nx < -0.5 ? 0.66 : nz > 0.5 ? 0.78 : 0.7));
    // o terreno (`opaqueMat`) lê o atributo `sky` por vértice, que o bloco da mão não tem: sem ele valia 0 e o bloco saía a 5 % da luz (quase preto, ADR 0175). Material próprio, como o dos outros itens da mão.
    this.heldBlockMat ??= (() => { const mat = new THREE.MeshBasicMaterial({ map: this.atlasTex, vertexColors: true, alphaTest: 0.5 }); patchDayLight(mat, this.handAmbient); return mat; })();
    const mesh = new THREE.Mesh(geo, this.heldBlockMat);
    mesh.frustumCulled = false;
    const g = new THREE.Group();
    g.add(mesh);
    g.scale.setScalar(0.22);
    return g;
  }
  /**
   * Item plano ou ferramenta: o sprite do item vira malha 3D (frente, verso e bordas de 1/16, `extrudeMask`) com a textura do atlas de itens. A ferramenta tem o pivô no cabo (canto de baixo à
   * esquerda do sprite), como o `handheld` do Minecraft; o item plano gira pelo centro.
   */
  private buildFlat(item: number, handle: boolean): THREE.Group | null {
    const m = itemMask(item);
    if (!m) return null;
    const ex = extrudeMask(m.mask, m.w, m.h, 1 / 16), idx = item - 1, col = idx % 4, row = (idx / 4) | 0;
    const uv = ex.uv.map((v, i) => (i % 2 === 0 ? (col + v) / 4 : 1 - (row + (1 - v)) / ITEM_ROWS)); // sprite → célula do atlas de itens
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(ex.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(ex.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(ex.idx);
    shadeHeld(geo, (nx, ny, nz) => (Math.abs(nz) > 0.5 ? 0.95 : 0.62 + 0.25 * Math.max(0, ny) + 0.1 * nx));
    this.heldFlatMat ??= (() => { const mat = new THREE.MeshBasicMaterial({ map: this.hotbarTex, vertexColors: true, side: THREE.DoubleSide }); patchDayLight(mat, this.handAmbient); return mat; })();
    this.heldGlowMat ??= new THREE.MeshBasicMaterial({ map: this.hotbarTex, vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, glowsInHand(item) ? this.heldGlowMat : this.heldFlatMat);
    mesh.frustumCulled = false;
    if (handle) mesh.position.set(0.5, 0.5, 0); // o cabo (canto de baixo à esquerda do sprite) fica na origem: é o pivô do golpe
    const g = new THREE.Group();
    g.add(mesh);
    g.scale.setScalar(handle ? 0.34 : 0.28);
    return g;
  }
  /** Começa um golpe da mão (animação de `SWING_S`, com o afundamento do golpe isolado). */
  swingHand(crit = false): void { this.trailCrit = crit; this.handAnim.trigger(DIP_SINGLE); }
  /** Assinatura do item que a mão mostra agora (ADR 0196). */
  handFx(): FxKind | null { return this.heldFx.get(this.shownKey) ?? null; }
  /** Começou um golpe da mão desde a última chamada? (o jogo toca o sopro da ferramenta; zera ao ler) */
  takeSwing(): boolean { return this.handAnim.takeSwing(); }
  /** Estado do jogador para a mão: velocidade horizontal e chão (balanço ao andar) e `acting` (segurando para quebrar: o golpe se repete). */
  setHandMotion(speed: number, grounded: boolean, acting: boolean): void { this.handMove = { speed, grounded, acting }; }
  /** A mão tem modelo carregado e visível? (diagnóstico e testes de navegador.) */
  get heldVisible(): boolean { const g = this.held.get(this.shownKey); return !!g && typeof g !== 'string' && g.visible; }
  /** O Farejador usa o rig? (diagnóstico e testes de navegador.) */
  get farejadorRigAtivo(): boolean { return this.farejadores.some((e) => !!e.rig); }
  /** Plantas e nozes desenhadas (diagnóstico e testes de navegador). */
  get nutPlantCount(): number { return this.nutPlantMesh.count; }
  get nutFruitCount(): number { return this.nutFruitMesh.count; }

  /** Lanternas desenhadas (diagnóstico e testes de navegador). */
  get lanternCount(): number { return this.lanternStructure.count; }

  readonly resize = (): void => {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.bufW = w; this.bufH = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.handCamera.aspect = w / h;
    this.handCamera.updateProjectionMatrix();
  };

  // ---- Vista isométrica 2:1 (ADR 0106) ----
  get viewMode(): 'fp' | 'iso' { return this.mode; }
  /** Zoom da vista isométrica (1, 2, 3 ou 4; `ISO_ZOOMS`): blocos ampliados em escala inteira. */
  setIsoZoom(z: number): void { this.isoZoom = z; }
  private isoHalf = [0, 0];
  /** Troca a vista: na isométrica o buffer tem 1 pixel por pixel CSS e a tela o amplia **sem suavização** (blocos de 8 × 8 px de textura), o atlas e a água passam a ser os de 8 px e somem céu, sol, névoa e mão. */
  setViewMode(mode: 'fp' | 'iso'): void {
    if (mode === this.mode) return;
    this.mode = mode;
    const iso = mode === 'iso';
    this.renderer.setPixelRatio(iso ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.canvas.style.imageRendering = iso ? 'pixelated' : '';
    this.opaqueMat.map = iso && this.atlasTexIso ? this.atlasTexIso : this.atlasTex;
    this.glassMat.map = this.opaqueMat.map;
    this.partMat.map = this.opaqueMat.map;
    this.liquidMat.map = iso && this.liquidTexIso ? this.liquidTexIso : this.liquidTex;
    if (iso) { this.under = { mix: 0, adapt: 0 }; this.underDepth = 0; }
    if (iso && !this.avatar) this.avatar = this.buildAvatar();
    if (this.avatar) this.avatar.visible = iso;
    this.resize();
    this.applyUnderwater();
    this.lastFogYaw = 1e9; this.lastSky = -1; // refaz o fundo e a luz do céu no próximo quadro
  }

  private placeIsoCamera(eye: { x: number; y: number; z: number }, yaw: number): void {
    const cam = isoCamera([eye.x, eye.y - EYE_HEIGHT + 0.9, eye.z], yaw, this.bufW, this.bufH, true, this.isoZoom), c = this.isoCam;
    if (this.isoHalf[0] !== cam.halfW || this.isoHalf[1] !== cam.halfH) {
      this.isoHalf = [cam.halfW, cam.halfH];
      c.left = -cam.halfW; c.right = cam.halfW; c.top = cam.halfH; c.bottom = -cam.halfH; c.updateProjectionMatrix();
    }
    c.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    c.rotation.order = 'YXZ';
    c.rotation.set(-ISO_PITCH, yaw, 0);
  }

  /** Personagem escolhido (ADR 0184): o corpo da isométrica usa a skin dele (`personagemModel.ts`); atrás do terreno aparece a mesma figura em silhueta azul translúcida (só onde o teste de profundidade falha). */
  private buildAvatar(): THREE.Group {
    const { g, limbs } = this.buildSkinBody(this.charIndex, true);
    this.avatarLimbs = limbs;
    g.visible = false;
    return g;
  }

  /** Boneco voxel com a skin `index` (ADR 0184); `ghost` junta a silhueta azul atrás do terreno. Compartilhado pelo avatar da isométrica e pelos jogadores da sala (ADR 0244). */
  private buildSkinBody(index: number, ghost: boolean): { g: THREE.Group; limbs: Record<string, THREE.Group> } {
    if (!this.skinMat) {
      this.skinMat = new THREE.MeshBasicMaterial({ vertexColors: true, alphaTest: 0.5, fog: false });
      const img = new Image();
      img.onload = () => { if (this.skinMat) { this.skinMat.map = pixelTexture(img); this.skinMat.needsUpdate = true; } };
      img.src = orvalisPersonagensUrl;
    }
    const g = new THREE.Group(), limbs: Record<string, THREE.Group> = {};
    const ghostMat = ghost ? new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.6, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }) : null;
    for (const spec of PARTS) {
      const d = partData(spec, index), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(d.col, 3));
      geo.setIndex(d.idx);
      const pivot = new THREE.Group(); pivot.position.set(spec.x * PX, spec.y * PX, 0);
      pivot.add(new THREE.Mesh(geo, this.skinMat));
      if (ghostMat) { const gh = new THREE.Mesh(geo, ghostMat); gh.renderOrder = 10; pivot.add(gh); }
      g.add(pivot);
      limbs[spec.name] = pivot;
    }
    if (ghost) this.scene.add(g);
    return { g, limbs };
  }

  /** Escolhe o personagem (índice em `landing/personagens.ts`); refaz o corpo se ele já existe. */
  setCharacter(index: number): void {
    if (index === this.charIndex) return;
    this.charIndex = index;
    const old = this.avatar;
    if (!old) return;
    this.scene.remove(old);
    old.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === this.skinMat) m.geometry.dispose(); });
    this.avatar = this.buildAvatar(); this.avatar.visible = old.visible;
  }

  /** Onde o ponto do mundo `(x, y, z)` cai na tela, em px CSS do canvas (câmera da vista atual); `null` se estiver atrás da câmera. Para testes de navegador e diagnóstico. */
  screenOf(x: number, y: number, z: number): { x: number; y: number } | null {
    const cam = this.mode === 'iso' ? this.isoCam : this.camera;
    cam.updateMatrixWorld();
    const v = new THREE.Vector3(x, y, z).project(cam);
    if (v.z < -1 || v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * this.bufW, y: ((1 - v.y) / 2) * this.bufH };
  }

  /** Posição dos pés e a direção em que o boneco olha (mesma convenção do `yaw`: 0 = −Z). Só aparece na isométrica. */
  setAvatar(x: number, y: number, z: number, yaw: number): void {
    if (!this.avatar) return;
    this.avatar.position.set(x, y, z);
    this.avatar.rotation.y = yaw;
    const moved = this.avatarPrev ? Math.hypot(x - this.avatarPrev.x, z - this.avatarPrev.z) : 0; // balanço ao andar: a fase anda com a distância percorrida
    this.avatarPrev = { x, z };
    this.avatarPhase += Math.min(moved, 0.5) * 6;
    this.avatarAmp += ((moved > 0.002 ? 1 : 0) - this.avatarAmp) * 0.25;
    const sw = Math.sin(this.avatarPhase) * 0.7 * this.avatarAmp, L = this.avatarLimbs;
    if (L.armR) L.armR.rotation.x = sw;
    if (L.armL) L.armL.rotation.x = -sw;
    if (L.legR) L.legR.rotation.x = -sw;
    if (L.legL) L.legL.rotation.x = sw;
  }

  /** Fragmentos de superfície ainda no mundo (sprites do atlas da hotbar: rocha = índice 4, gelo = 5). Chamar de novo depois de uma coleta. */
  setItems(items: Array<{ id: string; item: number; x: number; y: number; z: number }>): void {
    const keep = new Set(items.map((i) => i.id));
    for (const [id, e] of this.itemSprites) if (!keep.has(id)) { this.flying.push({ sprite: e.sprite, t0: this.clock, x: e.sprite.position.x, y: e.sprite.position.y, z: e.sprite.position.z }); this.itemSprites.delete(id); }
    const fresh = this.itemsLoaded;
    this.itemsLoaded = true;
    for (const it of items) {
      const old = this.itemSprites.get(it.id);
      if (old) { // já existe: acompanha a queda (altura real) e o deslocamento de célula (ADR 0098)
        old.baseY = it.y + 0.32;
        if (old.cx !== it.x || old.cz !== it.z) { old.cx = it.x; old.cz = it.z; old.sprite.position.x = it.x + 0.5 + old.ox; old.sprite.position.z = it.z + 0.5 + old.oz; }
        continue;
      }
      const mat = this.itemMats[it.item] ??= this.spriteMaterial(it.item - 1);
      mat.color.setScalar(this.itemDim);
      const sprite = new THREE.Sprite(mat.clone()); // material próprio: a luz do céu escurece cada item pela célula dele (ADR 0245)
      sprite.scale.set(0.6, 0.6, 1);
      const baseY = it.y + 0.32;
      let h = 2166136261; for (let i = 0; i < it.id.length; i++) h = Math.imul(h ^ it.id.charCodeAt(i), 16777619);
      const ox = (((h >>> 0) % 1000) / 1000 - 0.5) * 0.36, oz = (((h >>> 10) % 1000) / 1000 - 0.5) * 0.36; // itens na mesma célula não se sobrepõem
      sprite.position.set(it.x + 0.5 + ox, baseY, it.z + 0.5 + oz);
      this.scene.add(sprite);
      this.itemSprites.set(it.id, { sprite, baseY, ox, oz, born: fresh ? this.clock : -1e9, cx: it.x, cz: it.z });
    }
  }

  private hotbarTex!: THREE.Texture;
  private spriteMaterial(index: number): THREE.SpriteMaterial {
    const tex = this.hotbarTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(0.25, 1 / ITEM_ROWS); // atlas de itens 4 × 13 (128 × 416 px, células de 32 px; ADR 0053, 0063, 0089)
    tex.offset.set((index % 4) * 0.25, 1 - (((index / 4) | 0) + 1) / ITEM_ROWS);
    return new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.4, fog: true });
  }

  /** Seções que ainda faltam (diagnóstico e testes de navegador). */
  get pendingSections(): number { return this.pending.size; }
  get meshedSections(): number { return this.sections.size; }

  private build(key: string): void {
    const [cx, sy, cz] = key.split(',').map(Number);
    const t0 = this.perf ? performance.now() : 0;
    const m = meshSection(this.volume, cx, sy, cz);
    const t1 = this.perf ? performance.now() : 0;
    const entry = this.sections.get(key) ?? { rev: 0 };
    for (const k of ['opaque', 'liquid', 'glass'] as const) {
      const old = entry[k];
      if (old) { this.scene.remove(old); old.geometry.dispose(); entry[k] = undefined; }
      const data = m[k];
      if (!data) continue;
      const mesh = new THREE.Mesh(toGeometry(data), k === 'opaque' ? this.opaqueMat : k === 'glass' ? this.glassMat : this.liquidMat);
      mesh.frustumCulled = true;
      mesh.matrixAutoUpdate = false;
      this.scene.add(mesh);
      entry[k] = mesh;
    }
    if (this.perf) { this.perf.record('mesh', t1 - t0); this.perf.record('geom', performance.now() - t1); this.perf.count('sections'); this.built++; }
    entry.rev = this.volume.sectionRevision(cx, sy, cz);
    if (entry.opaque || entry.liquid || entry.glass) this.sections.set(key, entry); else this.sections.delete(key);
  }

  /** Um quadro: câmera, malhas pendentes (mais perto primeiro, com orçamento de tempo) e desenho. */ // `_target` (a célula apontada) não desenha mais contorno (ADR 0186); a mira segue valendo para as ações
  render(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, _target: { x: number; y: number; z: number; box?: Box } | null, time: number): void {
    const fovGoal = this.sprintOn ? 1 : 0;
    if (this.sprintFov !== fovGoal) { // abre e fecha o campo de visão em ~0,15 s
      const now = performance.now(), dt = this.lastFovMs ? Math.min(0.1, (now - this.lastFovMs) / 1000) : 0.016;
      this.sprintFov += Math.sign(fovGoal - this.sprintFov) * Math.min(Math.abs(fovGoal - this.sprintFov), dt * 7);
      this.camera.fov = this.fov; this.camera.updateProjectionMatrix();
    }
    this.lastFovMs = performance.now();
    const iso = this.mode === 'iso';
    if (iso) this.placeIsoCamera(eye, yaw);
    else {
      this.camera.position.set(eye.x, eye.y, eye.z);
      let sp = 0, sy = 0;
      if (this.shakeAmp > 0) { const k = 1 - (performance.now() - this.shakeAt) / 180; if (k <= 0) this.shakeAmp = 0; else { sp = (Math.random() - 0.5) * 2 * this.shakeAmp * k; sy = (Math.random() - 0.5) * 2 * this.shakeAmp * k; } }
      this.camera.rotation.set(pitch + sp, yaw + sy, 0);
    }
    this.refreshPlantSky();
    this.sky.mesh.position.copy(iso ? this.isoCam.position : this.camera.position);
    this.sky.setTime(time);
    this.fogToward(yaw);
    if (!iso) this.updateUnderwater(eye, time); // na isométrica a câmera não está na água: sem mergulho
    this.sun.position.set(eye.x + this.sunDir[0] * 270, eye.y + this.sunDir[1] * 270, eye.z + this.sunDir[2] * 270);
    this.moon.position.set(eye.x + this.moonDir[0] * 270, eye.y + this.moonDir[1] * 270, eye.z + this.moonDir[2] * 270);
    this.clouds?.update(eye, time, !iso && this.under.mix < 0.6);
    this.updateBolt();
    const skyAtEye = this.volume.skyLight(Math.floor(eye.x), Math.floor(eye.y), Math.floor(eye.z)), openTarget = Math.max(0, Math.min(1, (skyAtEye - RAIN_SHELTER_MIN) / (15 - RAIN_SHELTER_MIN)));
    this.rainOpen += (openTarget - this.rainOpen) * 0.08; // a chuva só cai onde o céu aparece (sem ela na caverna ou sob telhado)
    this.rainLayer.update(eye, iso || this.under.mix > 0.6 ? 0 : this.rainLevel * this.rainOpen, time); // chuva só em primeira pessoa e fora d'água
    // edições aparecem no mesmo quadro (sem orçamento); só a geração inicial é repartida entre quadros
    this.built = 0;
    const tb = this.perf ? performance.now() : 0;
    // a seção editada aparece no mesmo quadro; as que só mudaram de luz entram na fila com orçamento (a luz da parede distante pode atrasar uns quadros)
    const urgent = this.volume.takeTouched();
    for (const k of urgent) { this.build(k); this.pending.delete(k); }
    for (const k of this.volume.takeLightTouched()) if (!urgent.includes(k)) this.pending.add(k);
    if (this.pending.size) {
      const px = eye.x / 16, pz = eye.z / 16, py = (eye.y + 64) / 16;
      const order = [...this.pending].map((k) => { const [cx, sy, cz] = k.split(',').map(Number); return { k, d: (cx + 0.5 - px) ** 2 + (cz + 0.5 - pz) ** 2 + (sy + 0.5 - py) ** 2 }; }).sort((a, b) => a.d - b.d);
      const t0 = performance.now();
      for (const { k } of order) {
        this.build(k);
        this.pending.delete(k);
        if (performance.now() - t0 > MESH_BUDGET_MS && this.frame > 1) break;
      }
    }
    this.syncLanterns();
    this.syncModels(this.built > 0);
    this.animateLids(time);
    this.animateDoors(time);
    this.timeU.value = time;
    let n = 0;
    this.clock = time;
    for (const e of this.itemSprites.values()) {
      const u = Math.min(1, (time - e.born) / ITEM_HOP_S); // salto de saída ao nascer (ADR 0082)
      e.sprite.position.y = e.baseY + 0.06 * Math.sin(time * 2 + n++) + (u < 1 ? 0.42 * Math.sin(Math.PI * u) + 0.18 * (1 - u) : 0);
      (e.sprite.material as THREE.SpriteMaterial).color.setScalar(this.itemDim * skyFactor(this.skyLevelAt(e.cx + 0.5, e.baseY, e.cz + 0.5)));
    }
    for (let i = this.flying.length - 1; i >= 0; i--) { // voo curto até a cintura do jogador e some
      const f = this.flying[i], t = Math.min(1, (time - f.t0) / ITEM_FLY_S);
      f.sprite.position.set(f.x + (eye.x - f.x) * t, f.y + (eye.y - 0.6 - f.y) * t, f.z + (eye.z - f.z) * t);
      f.sprite.scale.setScalar(0.6 * (1 - 0.7 * t));
      if (t >= 1) { this.scene.remove(f.sprite); this.flying.splice(i, 1); }
    }
    if (this.liquidRows > 1) this.liquidTex.offset.y = liquidRowOffset(time, this.liquidRows); // água do Orvalis: 8 quadros em loop (ADR 0132)
    else this.liquidTex.offset.x = (Math.floor(time / 0.7) % 2) * 0.25; // Lago do Titã: dois quadros de ondulação
    if (this.liquidTexIso) {
      if (this.liquidRowsIso > 1) this.liquidTexIso.offset.y = liquidRowOffset(time, this.liquidRowsIso);
      else this.liquidTexIso.offset.x = this.liquidTex.offset.x;
    }
    if (this.perf && this.built) this.perf.record('buildFrame', performance.now() - tb); // malha + geometria de todo o quadro
    const tr = this.perf ? performance.now() : 0;
    this.updateParticles(iso ? this.isoCam : this.camera);
    this.renderer.render(this.scene, iso ? this.isoCam : this.camera);
    const now = performance.now(), dt = this.lastRenderMs ? Math.min(0.1, (now - this.lastRenderMs) / 1000) : 0;
    this.lastRenderMs = now;
    const eq = this.equip.update(dt); // troca de item: afunda o velho e sobe o novo (ADR 0087)
    if (eq.swapped) this.shownKey = this.heldKey;
    const hand = this.held.get(this.shownKey);
    for (const g of this.held.values()) if (typeof g !== 'string') g.visible = g === hand;
    if (hand && typeof hand !== 'string' && !iso) { // na isométrica não há mão (o boneco é o jogador)
      this.updateHandLight();
      this.handAnim.kind = this.heldKinds.get(this.shownKey) ?? 'dagger';
      const hp = this.handAnim.update(dt, this.handMove.speed, this.handMove.grounded, this.handMove.acting);
      hand.position.set(hp.x, hp.y + eq.offset, hp.z); hand.rotation.set(hp.rx, hp.ry, hp.rz);
      this.updateTrail();
      this.renderer.autoClear = false; this.renderer.clearDepth(); this.renderer.render(this.handScene, this.handCamera); this.renderer.autoClear = true;
    }
    if (this.perf) this.perf.record(this.built ? 'drawAfterBuild' : 'draw', performance.now() - tr); // JS do desenho; no quadro com malha nova inclui o envio à GPU
    this.frame++;
  }

  /**
   * Aplica a hora (fração do dia, 0–1): luz ambiente do shader, cores do céu, névoa, fundo e sol. **Não refaz nenhuma malha** (a luz do dia é um uniform).
   * Só recalcula quando a hora mudou o bastante para aparecer (~0,25 s de jogo).
   */
  /** Paleta do céu do mundo (ADR 0105): o Orvalis tem céu azul. Troca-se antes do primeiro `setSky`. */
  private palette: SkyPalette = 'titan';
  private reliefOn = false; private reliefAlpha = 1;
  /** Liga/desliga o relevo do terreno (ADR 0156, `?relevo=1`). */
  setRelief(on: boolean): void { this.reliefOn = on && this.reliefNormals.value !== null; this.applyRelief(); } // sem mapa de normais não há relevo (ADR 0233)
  private applyRelief(): void { this.reliefK.value = this.reliefOn ? this.reliefAlpha : 0; }
  setPalette(p: SkyPalette): void { this.palette = p; this.lastSky = -1; }
  /** `rain` 0–1 (intensidade já suavizada pelo jogo) e `days` (fase da lua) entram no mesmo recálculo do céu (ADR 0118). */
  setSky(frac: number, rain = 0, days = 0, storm = 0): void {
    if (Math.abs(frac - this.lastSky) < 0.0005 && Math.abs(rain - this.lastRain) < 0.01 && days === this.lastDays && Math.abs(storm - this.lastStorm) < 0.01) return;
    this.lastSky = frac; this.lastRain = rain; this.lastDays = days; this.lastStorm = storm; this.rainLevel = rain;
    const sky = skyAt(frac, this.palette, rain, days, storm);
    this.curSky = sky;
    this.ambientBase.set(sky.ambient * sky.tint[0], sky.ambient * sky.tint[1], sky.ambient * sky.tint[2]); // luz do dia (quente de dia, fria de noite)
    this.sky.update(sky);
    this.lastFogYaw = 1e9; // a névoa se refaz no próximo quadro com a cor do céu daquele lado
    this.sun.visible = sky.sun.alpha > 0.01 && this.mode === 'fp';
    (this.sun.material as THREE.SpriteMaterial).opacity = sky.sun.alpha;
    this.sunDir = sky.sun.dir;
    if (this.astroTex) { // Orvalis: o disco esquenta (laranja) e cresce perto do horizonte; a lua usa o quadro da fase
      (this.sun.material as THREE.SpriteMaterial).color.setRGB(sky.sunLook.color[0], sky.sunLook.color[1], sky.sunLook.color[2], THREE.SRGBColorSpace);
      const ss = ASTRO_SUN * sky.sunLook.scale; this.sun.scale.set(ss, ss, 1);
    }
    this.clouds?.setLook(sky.cloud.color, sky.cloud.alpha);
    this.reliefSun.value.set(...(sky.sun.alpha > 0.01 ? sky.sun.dir : sky.moon.dir)); this.reliefAlpha = Math.max(sky.sun.alpha, 0.3); this.applyRelief();
    this.moonDir = sky.moon.dir;
    const mat = this.moon.material as THREE.SpriteMaterial;
    const tex = this.moonTex[sky.moon.phase] ??= this.astroTex ? this.moonFrame(sky.moon.phase) : moonTexture(sky.moon.phase);
    if (mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
    mat.opacity = sky.moon.alpha;
    this.moon.visible = sky.moon.alpha > 0.01 && this.mode === 'fp';
    // os fragmentos de superfície (sprites) escurecem com a noite, sem sumir
    const k = Math.max(0.4, sky.ambient);
    for (const m of Object.values(this.itemMats)) m.color.setScalar(k);
    this.itemDim = k;
    this.applyUnderwater(); // por último: o mergulho compõe por cima do céu da hora (ambiente, cúpula, sol)
  }

  /** Raio da tempestade (ADR 0222): zigue-zague da nuvem até o impacto (varetas de 0,35 m; as ramificações são do mesmo caminho) e clarão de força `k` (0–1). Só visual. */
  strike(s: Strike, k: number): void {
    for (const c of [...this.boltGroup.children]) { this.boltGroup.remove(c); (c as THREE.Mesh).geometry.dispose(); }
    const pts = boltPath(s, CLOUD_Y), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, len, 0.35), this.boltMat);
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize()); m.frustumCulled = false; m.renderOrder = 6;
      this.boltGroup.add(m);
    }
    this.boltAt = performance.now(); this.flashK = Math.max(0, Math.min(1, k));
  }
  private updateBolt(): void {
    if (this.boltAt < 0) return;
    const t = (performance.now() - this.boltAt) / 1000, lvl = flashLevel(t), flash = lvl * this.flashK, fp = this.mode === 'fp';
    this.boltGroup.visible = fp && t < LIGHTNING.boltS && lvl > 0.2;
    this.boltMat.opacity = Math.min(1, lvl + 0.15);
    this.sky.setFlash(flash); this.clouds?.setFlash(flash);
    if (flash > 0 || this.flashShown > 0) this.ambient.value.copy(this.ambientBase).multiplyScalar(1 + 0.7 * flash); // o terreno também acende um instante
    this.flashShown = flash;
    if (t >= LIGHTNING.flashS) { this.boltAt = -1; this.boltGroup.visible = false; }
  }

  /** Quadro `phase` (0–7) das luas do atlas de astros: textura que compartilha a imagem e só muda `offset`/`repeat`. */
  private moonFrame(phase: number): THREE.Texture {
    const t = this.astroTex!.clone(); t.repeat.set(1 / 9, 1); t.offset.set((1 + phase) / 9, 0); t.needsUpdate = true;
    return t;
  }

  /** Saturno: 0 (escondido) a 1 (no pico da janela rara). Só um número no shader do céu. */
  setSaturn(v: number): void { this.sky.setSaturn(v); }

  /** A névoa e o fundo ganham a cor do céu **do lado para onde a câmera olha** (a costa distante some na cor daquele lado do céu). Só refaz quando o olhar gira o bastante. */
  private fogToward(yaw: number): void {
    if (Math.abs(yaw - this.lastFogYaw) < 0.01 || !this.curSky) return;
    this.lastFogYaw = yaw;
    const c = horizonAt(this.curSky, -Math.sin(yaw), -Math.cos(yaw));
    const col = this.sky.tint(c);
    this.skyFog.copy(col);
    this.applyUnderwater();
  }

  /**
   * Compõe o céu do dia com o mergulho num ponto só (ADR 0057): cor de fundo e da névoa, `near`/`far` da névoa, luz ambiente por profundidade e a visibilidade da cúpula e do sol.
   * Só mexe em cores e números (sem recriar objetos nem trocar de shader), então entrar e sair da água não remalha nada. Fora d'água (mix = 0) é exatamente o céu da hora.
   */
  private applyUnderwater(): void {
    const mix = this.under.mix, fog = this.scene.fog as THREE.Fog, bg = this.scene.background as THREE.Color;
    bg.copy(this.skyFog).lerp(this.waterFog, mix);
    fog.color.copy(bg);
    fog.near = RANGE * 0.7 + (UNDERWATER_FOG_NEAR - RANGE * 0.7) * mix;
    fog.far = RANGE * 0.97 + (underwaterFar(this.under.adapt) - RANGE * 0.97) * mix;
    const f = 1; // a luz por profundidade agora vem da luz do céu (a água filtra 1 por bloco, ADR 0123): atenuar de novo pela câmera escureceria duas vezes; o brilho de lanterna (`glow`) fica de fora
    this.ambient.value.copy(this.ambientBase).multiplyScalar(f);
    const fp = this.mode === 'fp';
    if (!fp) { fog.near = 1e5; fog.far = 2e5; } // isométrica: sem névoa de distância (o fundo é a cor do céu)
    this.sky.mesh.visible = fp && mix < 0.6; // a cúpula e o sol não passam pela névoa: somem ao mergulhar (e não existem na isométrica)
    this.sun.visible = fp && !!this.curSky && this.curSky.sun.alpha > 0.01 && mix < 0.6;
    this.moon.visible = fp && !!this.curSky && this.curSky.moon.alpha > 0.01 && mix < 0.6;
  }

  /** Estado de imersão do quadro: olhos dentro do líquido (célula do olho), mistura de 150 ms e adaptação de 2 s. */
  private updateUnderwater(eye: { x: number; y: number; z: number }, time: number): void {
    const dt = Math.min(0.1, Math.max(0, time - this.lastRenderT));
    this.lastRenderT = time;
    const inWater = eyesSubmerged(eye.y, this.volume.get(Math.floor(eye.x), Math.floor(eye.y), Math.floor(eye.z)), T.LAKE);
    const before = this.under, next = stepUnderwater(before, inWater, dt);
    const depth = eyeDepth(eye.y, inWater);
    const changed = next.mix !== before.mix || next.adapt !== before.adapt || (next.mix > 0 && Math.abs(depth - this.underDepth) > 0.02);
    this.under = next;
    this.underDepth = depth;
    if (changed) this.applyUnderwater();
  }

  private sunDir: [number, number, number] = [0, 1, 0];
  private moonDir: [number, number, number] = [0, -1, 0];
  private lastRain = -1;
  private lastStorm = -1;
  private lastDays = -1;
  private itemDim = 1;

  /** Luz da célula para as partículas: céu (curva do terreno, piso 5 %) e luz de bloco no brilho. */
  private litAt(x: number, y: number, z: number): { sky: number; glow: number } {
    return { sky: Math.max(0.05, Math.pow(this.volume.skyLight(x, y, z) / 15, 1.4)), glow: this.volume.light(x, y, z) };
  }
  private addParticles(list: Particle[]): void {
    this.particles = this.particles.concat(list);
    if (this.particles.length > MAX_PARTICLES) this.particles = this.particles.slice(this.particles.length - MAX_PARTICLES);
  }
  /** Rastro de ar do golpe (ADR 0196): crescente translúcido na cena da mão, riscado conforme o golpe avança e apagado em seguida; só com assinatura de ferramenta. */
  private updateTrail(): void {
    const fx = this.heldFx.get(this.shownKey) ?? null, p = this.handAnim.swingElapsed / SWING_S;
    if (!fx || this.handAnim.swingElapsed < 0) { if (this.trail) this.trail.visible = false; this.trailCrit = false; return; }
    const spec = TOOL_FX[fx].trail, alpha = trailAlpha(p) * spec.alpha;
    if (alpha <= 0) { if (this.trail) this.trail.visible = false; return; }
    if (!this.trail) {
      this.trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      this.trail.frustumCulled = false; this.trail.renderOrder = 10;
      this.handScene.add(this.trail);
    }
    if (this.trailFx !== fx) { // forma própria de cada ferramenta (cria de novo só ao trocar)
      const c = crescent(spec);
      this.trail.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.positions, 3));
      g.setIndex(c.indices);
      this.trail.geometry = g; this.trailFx = fx;
    }
    const m = this.trail.material as THREE.MeshBasicMaterial;
    m.color.setHex(this.trailCrit ? spec.crit : spec.color); m.opacity = alpha;
    this.trail.position.set(spec.x, spec.y, spec.z); this.trail.rotation.set(0, 0, spec.rot * Math.PI / 180);
    this.trail.geometry.setDrawRange(0, Math.max(1, Math.round(trailReach(p) * TRAIL_SEGMENTS)) * 6);
    this.trail.visible = true;
  }
  /** Rajada de `BREAK_COUNT` pedaços da textura do bloco `block` que acabou de sair de `cell` (ADR 0177). */
  emitBreak(cell: { x: number; y: number; z: number }, block: number, fx: BurstFx | undefined = undefined): void {
    this.addParticles(burstBreak(this.partRng, cell, tileForFace(block, 'side', [1, 0, 0]), this.litAt(cell.x, cell.y, cell.z), fx));
  }
  /** Poucos pedaços saindo da face apontada a cada golpe enquanto se minera (ADR 0177). */
  emitMine(cell: { x: number; y: number; z: number }, n: readonly [number, number, number], block: number, fx: BurstFx | undefined = undefined): void {
    const face = n[1] > 0 ? 'top' : n[1] < 0 ? 'bottom' : 'side';
    this.addParticles(burstMine(this.partRng, cell, n, tileForFace(block, face, n), this.litAt(cell.x + n[0], cell.y + n[1], cell.z + n[2]), fx));
  }
  /** Fagulhas e fumaça da Fogueira e das Tochas perto da câmera (ADR 0199): só enquanto sobra espaço no teto de partículas; a cor-base é o tile da pedra (cinza que o `tint` escurece ou esquenta). */
  private emitFire(cam: THREE.Camera, dt: number): void {
    if (this.particles.length > FIRE_FX_MAX_LIVE) return;
    const tile = tileForFace(T.STONE, 'side', [1, 0, 0]), r2 = FIRE_FX_RANGE * FIRE_FX_RANGE;
    const kinds: Array<[ModelKindName, FireKind]> = [['fogueira', 'campfire'], ['tocha', 'torch'], ['tochaParede', 'torch']];
    for (const [model, kind] of kinds) {
      for (const [x, y, z] of this.volume.modelCells(model)) {
        const dx = x + 0.5 - cam.position.x, dy = y - cam.position.y, dz = z + 0.5 - cam.position.z;
        if (dx * dx + dy * dy + dz * dz > r2) continue;
        this.addParticles(fireParticles(this.partRng, kind, { x, y, z }, dt, tile, this.litAt(x, y, z)));
      }
    }
  }
  /** Número de partículas vivas (diagnóstico e testes de navegador). */
  particleCount(): number { return this.particles.length; }
  private updateParticles(cam: THREE.Camera): void {
    const now = performance.now(), dt = this.partMs ? Math.min(0.1, (now - this.partMs) / 1000) : 0;
    this.partMs = now;
    if (dt > 0) this.emitFire(cam, dt);
    if (!this.particles.length) { this.partGeo.setDrawRange(0, 0); return; }
    this.particles = stepParticles(this.particles, dt, (x, y, z) => isSolid(this.volume.get(x, y, z)));
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const pos = this.partGeo.getAttribute('position') as THREE.BufferAttribute, uv = this.partGeo.getAttribute('uv') as THREE.BufferAttribute;
    const col = this.partGeo.getAttribute('color') as THREE.BufferAttribute, glow = this.partGeo.getAttribute('glow') as THREE.BufferAttribute;
    const corners = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]] as const;
    this.particles.forEach((p, i) => {
      const [u0, v0, u1, v1] = tileUV(p.tile), du = (u1 - u0) / TEXTURE_SUB, dv = (v1 - v0) / TEXTURE_SUB;
      const h = PARTICLE_SIZE * 0.5 * particleScale(p) * (p.size ?? 1), w = warm(p.glow), tr = p.tint?.[0] ?? 1, tg = p.tint?.[1] ?? 1, tb = p.tint?.[2] ?? 1;
      for (let c = 0; c < 4; c++) {
        const [sx, sy, tu, tv] = corners[c], k = i * 4 + c;
        pos.setXYZ(k, p.x + (right.x * sx + up.x * sy) * h, p.y + (right.y * sx + up.y * sy) * h, p.z + (right.z * sx + up.z * sy) * h);
        uv.setXY(k, u0 + (p.su + tu) * du, v0 + (p.sv + tv) * dv);
        col.setXYZ(k, p.sky * tr, p.sky * tg, p.sky * tb);
        glow.setXYZ(k, w, w * 0.72, w * 0.38);
      }
    });
    pos.needsUpdate = uv.needsUpdate = col.needsUpdate = glow.needsUpdate = true;
    this.partGeo.setDrawRange(0, this.particles.length * 6);
  }

  /** Mostra as rachaduras (estágio 0–9) sobre a célula `cell`, ou as esconde (`null`): sai no mesmo quadro do cancelamento e não refaz malha. */
  setCrack(cell: { x: number; y: number; z: number } | null, stage = 0): void {
    if (!cell) { this.crack.visible = false; return; }
    this.crackTex.offset.x = Math.min(9, Math.max(0, stage)) * 0.1;
    this.crack.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    this.crack.visible = true;
  }

  /** Estado das rachaduras (diagnóstico e testes de navegador). */
  crackInfo(): { visible: boolean; stage: number; x: number; y: number; z: number } {
    return { visible: this.crack.visible, stage: Math.round(this.crackTex.offset.x / 0.1), x: this.crack.position.x - 0.5, y: this.crack.position.y - 0.5, z: this.crack.position.z - 0.5 };
  }

  /** Contadores da GPU para o painel de desempenho. */
  gpuStats(): { calls: number; triangles: number; geometries: number; textures: number; contextLost: boolean } {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, contextLost: this.renderer.getContext().isContextLost() };
  }

  /** Altura dos olhos a partir dos pés. */
  static eyeOf(b: { x: number; y: number; z: number }): { x: number; y: number; z: number } { return { x: b.x, y: b.y + EYE_HEIGHT, z: b.z }; }

  dispose(): void {
    window.removeEventListener('resize', this.resize);
    for (const e of this.sections.values()) { e.opaque?.geometry.dispose(); e.liquid?.geometry.dispose(); e.glass?.geometry.dispose(); }
    this.renderer.dispose();
  }
}

/** Geometria de um lote da lanterna: sombreado por face como o terreno (`color`) e brilho próprio (`glow`): o núcleo âmbar emite; a estrutura só recebe o calor da própria luz. */
function lanternGeometry(b: LanternBatch, core: boolean): THREE.BufferGeometry {
  const n = b.pos.length / 3, col = new Float32Array(n * 3), glow = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const nx = b.nrm[i * 3], ny = b.nrm[i * 3 + 1], nz = b.nrm[i * 3 + 2];
    const shade = ny > 0.5 ? 1 : ny < -0.5 ? 0.5 : nx > 0.5 ? 0.86 : nx < -0.5 ? 0.66 : nz > 0.5 ? 0.78 : 0.7; // mesmos fatores do terreno (mesher FACES)
    if (core) { glow.set([1.7, 1.15, 0.5], i * 3); } else { col.set([shade, shade, shade], i * 3); glow.set([0.28, 0.2, 0.1], i * 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
  g.setIndex(b.idx);
  return g;
}

/** Mesa de Trabalho: sombreado por face (mesmos fatores do terreno) e luz do dia no shader; o brilho de lanterna entra por instância (`iGlow`). UV do glTF (origem no canto superior esquerdo). */
type ModelKind = ModelKindName | 'bauTampa' | 'bauOTampa' | 'bauCTampa' | 'bauBTampa';
/** Cada baú tem a malha da tampa à parte, nas mesmas células (ADR 0093; os baús do Orvalis por madeira, ADR 0187). */
const LID_OF = { bau: 'bauTampa', bauO: 'bauOTampa', bauC: 'bauCTampa', bauB: 'bauBTampa' } as const;
const LID_KINDS = Object.values(LID_OF) as ModelKind[];
const isLidKind = (k: ModelKind): boolean => (LID_KINDS as string[]).includes(k);
/** Os tipos de modelo que são porta com folha animada (a de junco e as três de madeira, ADR 0141). */
type DoorKind = 'porta' | (typeof WOOD_DOOR_KINDS)[number];
const isDoorKind = (k: ModelKind): k is DoorKind => k === 'porta' || (WOOD_DOOR_KINDS as readonly string[]).includes(k);

/** Caixa da folha da Porta de Junco (ADR 0102): 1 × 2 × 3/16 m, base em y = 0, centrada em x e z; a folha de frente nas duas faces (a argola nos dois lados) e uma tira da moldura nos cantos. */
function doorModelData(): ModelData {
  const h = 0.5, d = DOOR_THICK / 2, H = 2, pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (p: number[][], n: number[], t: number[][]): void => { const b = pos.length / 3; p.forEach((v, i) => { pos.push(...v); nrm.push(...n); uv.push(...t[i]); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[-h, 0, d], [h, 0, d], [h, H, d], [-h, H, d]], [0, 0, 1], [[0, 1], [1, 1], [1, 0], [0, 0]]); // frente (u = x + 0,5 nas duas faces: a dobradiça fica do mesmo lado)
  quad([[h, 0, -d], [-h, 0, -d], [-h, H, -d], [h, H, -d]], [0, 0, -1], [[1, 1], [0, 1], [0, 0], [1, 0]]); // verso
  quad([[-h, 0, -d], [-h, 0, d], [-h, H, d], [-h, H, -d]], [-1, 0, 0], [[0.02, 1], [0.06, 1], [0.06, 0], [0.02, 0]]); // lados: a tira da moldura
  quad([[h, 0, d], [h, 0, -d], [h, H, -d], [h, H, d]], [1, 0, 0], [[0.94, 1], [0.98, 1], [0.98, 0], [0.94, 0]]);
  quad([[-h, H, d], [h, H, d], [h, H, -d], [-h, H, -d]], [0, 1, 0], [[0.2, 0.01], [0.8, 0.01], [0.8, 0.03], [0.2, 0.03]]);
  quad([[-h, 0, -d], [h, 0, -d], [h, 0, d], [-h, 0, d]], [0, -1, 0], [[0.2, 0.97], [0.8, 0.97], [0.8, 0.99], [0.2, 0.99]]);
  return { size: [1, H, DOOR_THICK], pos, nrm, uv, idx };
}
const lidKey = (x: number, y: number, z: number): string => `${x},${y},${z}`;
/** Brilho fixo do Braseiro aceso (ADR 0092), na mesma escala do brilho de lanterna por instância (`iGlow`). */
const EMBER_GLOW = 0.55;

/** Geometria de um modelo 3D de bloco (mesa, Marco, Painel): sombreado fixo por face na cor dos vértices, UV do glTF. */
function modelGeometry(m: ModelData): THREE.BufferGeometry {
  const n = m.pos.length / 3, col = new Float32Array(n * 3), glow = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const nx = m.nrm[i * 3], ny = m.nrm[i * 3 + 1], nz = m.nrm[i * 3 + 2];
    const shade = ny > 0.5 ? 1 : ny < -0.5 ? 0.5 : nx > 0.5 ? 0.86 : nx < -0.5 ? 0.66 : nz > 0.5 ? 0.78 : 0.7;
    col.set([shade, shade, shade], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
  g.setIndex(m.idx);
  return g;
}

/** Junco de vidro: duas faixas verticais cruzadas de 1 × 1 (base em y = 0, topo em y = 1: o balanço do shader cresce com a altura). `variant` escolhe o terço do atlas. */
function reedGeometry(variant: number, columns: number = REED_COLUMNS): THREE.BufferGeometry {
  const pos = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5];
  const u0 = variant / columns, u1 = (variant + 1) / columns; // o atlas tem uma coluna vazia depois das silhuetas
  const uv = [u0, 0, u1, 0, u1, 1, u0, 1, u0, 0, u1, 0, u1, 1, u0, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(8 * 3).fill(0.95), 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(new Array(8 * 3).fill(0.05), 3)); // o junco não some na noite: só um leve resto de luz
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return g;
}

/** Plantação em '#' (ADR 0113): quatro faixas de 1 × 1 a 1/4 de cada borda, a arte do quadro `frame` do atlas da horta (alfa recortado). */
function gardenGeometry(frame: number, columns: number): THREE.BufferGeometry {
  const a = 0.25, pos = [
    -0.5, 0, -a, 0.5, 0, -a, 0.5, 1, -a, -0.5, 1, -a,
    -0.5, 0, a, 0.5, 0, a, 0.5, 1, a, -0.5, 1, a,
    -a, 0, -0.5, -a, 0, 0.5, -a, 1, 0.5, -a, 1, -0.5,
    a, 0, -0.5, a, 0, 0.5, a, 1, 0.5, a, 1, -0.5,
  ];
  const u0 = frame / columns, u1 = (frame + 1) / columns, uv: number[] = [];
  for (let i = 0; i < 4; i++) uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(16 * 3).fill(0.95), 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(new Array(16 * 3).fill(0.05), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15]);
  return g;
}

/**
 * Caule conectado de abóbora ou melancia (ADR 0128): uma placa vertical, dupla face, no plano que contém a direção do fruto (0 = +x, 1 = −x, 2 = +z, 3 = −z). O desenho (coluna `col`) mostra o caule com o braço
 * para a direita; para a esquerda a placa se inverte e para ±z ela gira 90°. É a única exceção à regra de não girar textura por célula: é um sprite de planta, como o pacote de arte indica.
 */
function attachedStemGeometry(col: number, dir: number, columns: number): THREE.BufferGeometry {
  const along = dir < 2 ? 'x' : 'z', sign = dir % 2 === 0 ? 1 : -1, h = 0.5;
  const a = sign > 0 ? [-h, h] : [h, -h]; // o lado do braço do desenho cai do lado do fruto
  const p = (u: number, y: number): number[] => (along === 'x' ? [u, y, 0] : [0, y, u]);
  const pos = [...p(a[0], 0), ...p(a[1], 0), ...p(a[1], 1), ...p(a[0], 1)];
  const u0 = col / columns, u1 = (col + 1) / columns;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u1, 0, u1, 1, u0, 1], 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(4 * 3).fill(0.95), 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(new Array(4 * 3).fill(0.05), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function toGeometry(d: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(d.col, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(d.glow, 3));
  g.setAttribute('sky', new THREE.BufferAttribute(d.sky, 1));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Luz do dia no shader (ADR 0041): `cor final = textura × (sombreado das faces × luz do dia + brilho de lanterna)`. O sombreado vem em `color`, o brilho em `glow`
 * (atributo de cada vértice) e a luz do dia é um uniform: mudar a hora é só mudar o número, sem refazer nenhuma malha. Névoa, mapa de tons e espaço de cor seguem o
 * material do Three.js.
 */
/** Dá à malha o sombreado fixo por vértice (`color`, a partir da normal) e o brilho zero (`glow`) que o `patchDayLight` espera (a luz do dia é um uniform; ADR 0041). */
/** Piso da luz do dia na mão (0–1): o item de quem anda à noite ou na sombra continua legível; a luz de bloco soma por cima (ADR 0175). */
export const HAND_MIN_LIGHT = 0.45;
function shadeHeld(geo: THREE.BufferGeometry, shade: (nx: number, ny: number, nz: number) => number): void {
  const nrm = geo.getAttribute('normal'), n = nrm.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = shade(nrm.getX(i), nrm.getY(i), nrm.getZ(i)); col.set([v, v, v], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
}


/**
 * Relevo do terreno (ADR 0156), sem arte nova: a altura é o brilho do próprio texel; o gradiente entre texels vizinhos (nearest, sem suavizar) inclina a normal da face
 * (base tangente por derivadas de tela) e a diferença de iluminação do sol sobre a face plana entra como fator na cor. Só vale com `uRelief` > 0 e some junto com a luz do dia.
 */
const RELIEF_GLSL = `
#ifdef USE_MAP
if (uRelief > 0.0) {
  vec3 nt = texture2D(uNormals, vMapUv).xyz * 2.0 - 1.0; // normal pintada (espaço da tangente, +Y = para cima na textura; ADR 0233)
  vec3 dp1 = dFdx(vRelPos), dp2 = dFdy(vRelPos);
  vec2 du1 = dFdx(vMapUv), du2 = dFdy(vMapUv);
  vec3 Nf = normalize(cross(dp1, dp2));
  vec3 p2 = cross(dp2, Nf), p1 = cross(Nf, dp1);
  vec3 Tt = p2 * du1.x + p1 * du2.x, Bt = p2 * du1.y + p1 * du2.y;
  float im = inversesqrt(max(max(dot(Tt, Tt), dot(Bt, Bt)), 1e-12));
  Tt *= im; Bt *= im;
  vec3 Np = normalize(Nf * nt.z + nt.x * Tt + nt.y * Bt);
  vec3 Ls = normalize(mat3(viewMatrix) * normalize(uSunDir));
  float rel = clamp((dot(Np, Ls) - dot(Nf, Ls)) * uRelief, -0.32, 0.32);
  diffuseColor.rgb *= 1.0 + rel;
}
#endif
`;

function patchDayLight(mat: THREE.MeshBasicMaterial, ambient: { value: THREE.Vector3 }, opts: { instGlow?: boolean; time?: { value: number }; fire?: boolean; sky?: boolean; instSky?: boolean; relief?: { sun: { value: THREE.Vector3 }; k: { value: number }; normals: { value: THREE.Texture | null } } } = {}): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uAmbient = ambient;
    if (opts.relief) { sh.uniforms.uSunDir = opts.relief.sun; sh.uniforms.uRelief = opts.relief.k; sh.uniforms.uNormals = opts.relief.normals; }
    if (opts.time) sh.uniforms.uTime = opts.time;
    // chama animada (ADR 0199): nos vértices de `u ≥ FIRE_U0` o quadro do atlas muda com o tempo (um defasamento por instância) e o brilho da instância tremula levemente
    const fireUv = opts.fire ? `\n#ifdef USE_INSTANCING\nfloat fPh = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;\n#else\nfloat fPh = 0.0;\n#endif\nvMapUv.x += step(${FIRE_U0.toFixed(4)}, vMapUv.x) * floor(mod(uTime * 9.0 + fPh * 7.0, ${FIRE_FRAMES}.0)) * ${FIRE_FRAME_U.toFixed(5)};` : '';
    const fireGlow = opts.fire ? '\nvGlow *= 0.92 + 0.08 * sin(uTime * 17.0 + fPh * 5.0) * sin(uTime * 7.3 + fPh);' : '';
    const sway = opts.time && !opts.fire ? '\n#ifdef USE_INSTANCING\ntransformed.x += sin(uTime * 1.7 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.7) * 0.07 * position.y;\ntransformed.z += cos(uTime * 1.3 + instanceMatrix[3].z * 0.8) * 0.04 * position.y;\n#endif' : '';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 glow;\n${opts.instGlow ? 'attribute vec3 iGlow;\n' : ''}${opts.sky ? 'attribute float sky;\n' : ''}${opts.instSky ? 'attribute float iSky;\n' : ''}${opts.time ? 'uniform float uTime;\n' : ''}varying vec3 vGlow;${opts.sky || opts.instSky ? '\nvarying float vSky;' : ''}${opts.relief ? '\nvarying vec3 vRelPos;' : ''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>${fireUv}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${opts.relief ? '\nvRelPos = (modelViewMatrix * vec4(transformed, 1.0)).xyz;' : ''}\nvGlow = glow${opts.instGlow ? ' + iGlow' : ''};${fireGlow}${opts.sky ? '\nvSky = sky;' : opts.instSky ? '\nvSky = iSky;' : ''}${sway}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uAmbient;\nvarying vec3 vGlow;${opts.sky || opts.instSky ? '\nvarying float vSky;' : ''}${opts.relief ? '\nvarying vec3 vRelPos;\nuniform vec3 uSunDir;\nuniform float uRelief;\nuniform sampler2D uNormals;' : ''}`)
      // luz do céu (ADR 0123): a luz do dia vale só onde o céu chega (curva suave) e nunca cai de ~5 % (o escuro total da Wiki); a luz de bloco (`vGlow`) soma por cima
      .replace('#include <color_fragment>', (opts.relief ? RELIEF_GLSL : '') + (opts.sky || opts.instSky ? 'diffuseColor.rgb *= vColor.rgb * max(uAmbient * pow(clamp(vSky, 0.0, 1.0), 1.4), vec3(0.05)) + vGlow;' : 'diffuseColor.rgb *= vColor.rgb * uAmbient + vGlow;'));
  };
  mat.customProgramCacheKey = () => `titan-daylight${opts.instGlow ? '-ig' : ''}${opts.time ? (opts.fire ? '-fire' : '-sway') : ''}${opts.sky ? '-sky' : ''}${opts.instSky ? '-isky' : ''}${opts.relief ? '-rel' : ''}`;
}
