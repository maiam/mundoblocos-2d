import * as THREE from 'three';
import { tintMeshes } from './entityLight';
import type { FaunaKind, FaunaPose } from '../titan/fauna';

/**
 * Fauna de fazenda do Orvalis (ADR 0124): modelos em **caixas articuladas** do pacote Mobs64px (`fazenda-modelos.json`: tamanho, pivô, deslocamento e UV de cada parte; frente = −Z, 16 unidades
 * por bloco). Um atlas UV de 64 × 64 por animal, sempre com filtro vizinho mais próximo. A geometria e a textura são compartilhadas; cada animal tem a sua hierarquia de juntas, animada pela
 * `FaunaPose` pura (pernas, cabeça, asas). Sem rig, sem GLB. Luz do dia pelo mesmo `patchDayLight` do resto (atributos `color` e `glow`).
 */
export interface FazendaPart {
  id: string;
  parent: string | null;
  sizePx: [number, number, number];
  pivotPx: [number, number, number];
  meshOffsetPx: [number, number, number];
  restEulerRad: [number, number, number];
  uvPx: Record<'+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z', [number, number, number, number]>;
}
export interface FazendaModels { textureSize: [number, number]; boxGeometryFaceOrder: string[]; mobs: Record<string, { parts: FazendaPart[] }> }
/** Chave de textura: o passarinho amarelo é o mesmo modelo do azul com outro atlas (ADR 0207). */
export type FazendaKey = FaunaKind | 'passaroAmarelo';
const modelOf = (k: FazendaKey): FaunaKind => (k === 'passaroAmarelo' ? 'passaro' : k);
export interface FazendaItem { kind: FaunaKind; /** Cor do passarinho: 1 = amarelo (padrão azul). */ variant?: number; x: number; y: number; z: number; yaw: number; pose: FaunaPose; /** Filhote: metade do tamanho (padrão 1). */ scale?: number }

interface Rig { group: THREE.Group; joints: Map<string, THREE.Group>; meshes: THREE.Mesh[]; flashed: boolean }
const PX = 1 / 16;

/** Geometria de uma parte: `BoxGeometry` com os retângulos UV do pacote (x, y, largura, altura em px, do canto superior esquerdo) e os atributos `color`/`glow` que o shader do dia lê. */
export function partGeometry(p: FazendaPart, order: readonly string[], size: readonly [number, number]): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(p.sizePx[0] * PX, p.sizePx[1] * PX, p.sizePx[2] * PX);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  order.forEach((face, fi) => {
    const [x, y, w, h] = p.uvPx[face as keyof FazendaPart['uvPx']];
    for (let a = fi * 4; a < fi * 4 + 4; a++) uv.setXY(a, (x + uv.getX(a) * w) / size[0], 1 - (y + (1 - uv.getY(a)) * h) / size[1]);
  });
  uv.needsUpdate = true;
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}

export class FazendaView {
  /** Nível de céu (0–15) de uma posição; ligado pelo renderer (ADR 0245). Sem ele os animais ficam com a luz do dia inteira. */
  light: ((x: number, y: number, z: number) => number) | null = null;
  private readonly mats = {} as Record<FazendaKey, THREE.MeshBasicMaterial>;
  /** Cópia avermelhada de cada material, para o clarão de dano (ADR 0192). */
  private readonly flashMats = {} as Record<FazendaKey, THREE.MeshBasicMaterial>;
  private readonly geos: Record<string, THREE.BufferGeometry> = {};
  private readonly rests = {} as Record<FazendaKey, Map<string, [number, number, number]>>;
  private readonly pool: Record<FazendaKey, Rig[]> = { porco: [], vaca: [], ovelha: [], galinha: [], passaro: [], passaroAmarelo: [], morcego: [], cobra: [], aranha: [], aranhaCaverna: [], rainha: [], salmao: [], esquilo: [], gato: [], hiena: [], tubarao: [] };

  constructor(private readonly scene: THREE.Scene, private readonly models: FazendaModels, images: Record<FazendaKey, HTMLImageElement>, patch: (m: THREE.MeshBasicMaterial) => void) {
    for (const kind of Object.keys(this.pool) as FazendaKey[]) {
      const tex = new THREE.Texture(images[kind]);
      tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = true; tex.needsUpdate = true;
      const m = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, fog: true });
      patch(m);
      this.mats[kind] = m;
      const fm = m.clone(); patch(fm); fm.color.setRGB(1, 0.35, 0.35); this.flashMats[kind] = fm;
      this.rests[kind] = new Map(models.mobs[modelOf(kind)].parts.map((p) => [p.id, p.restEulerRad]));
      for (const p of models.mobs[modelOf(kind)].parts) this.geos[`${modelOf(kind)}/${p.id}`] = partGeometry(p, models.boxGeometryFaceOrder, models.textureSize);
    }
  }

  private make(kind: FazendaKey): Rig {
    const group = new THREE.Group(), joints = new Map<string, THREE.Group>(), meshes: THREE.Mesh[] = [];
    for (const p of this.models.mobs[modelOf(kind)].parts) {
      const j = new THREE.Group();
      j.position.set(p.pivotPx[0] * PX, p.pivotPx[1] * PX, p.pivotPx[2] * PX);
      j.rotation.set(...p.restEulerRad);
      const mesh = new THREE.Mesh(this.geos[`${modelOf(kind)}/${p.id}`], this.mats[kind]);
      mesh.position.set(p.meshOffsetPx[0] * PX, p.meshOffsetPx[1] * PX, p.meshOffsetPx[2] * PX);
      mesh.frustumCulled = false;
      j.add(mesh); meshes.push(mesh);
      (p.parent ? joints.get(p.parent)! : group).add(j);
      joints.set(p.id, j);
    }
    this.scene.add(group);
    return { group, joints, meshes, flashed: false };
  }

  /** Desenha a lista (pés, giro e pose de cada animal); o que sobra no pool some. */
  set(list: readonly FazendaItem[]): void {
    const used: Record<FazendaKey, number> = { porco: 0, vaca: 0, ovelha: 0, galinha: 0, passaro: 0, passaroAmarelo: 0, morcego: 0, cobra: 0, aranha: 0, aranhaCaverna: 0, rainha: 0, salmao: 0, esquilo: 0, gato: 0, hiena: 0, tubarao: 0 };
    for (const it of list) {
      const key: FazendaKey = it.kind === 'passaro' && it.variant === 1 ? 'passaroAmarelo' : it.kind, pool = this.pool[key], i = used[key]++;
      const rig = pool[i] ?? (pool[i] = this.make(key));
      rig.group.visible = true;
      rig.group.position.set(it.x, it.y + it.pose.bob, it.z);
      rig.group.rotation.set(it.pose.hang ? Math.PI : 0, it.yaw, 0, 'YXZ'); // o morcego pendurado fica de cabeça para baixo, preso ao teto (ADR 0206)
      rig.group.scale.setScalar(it.scale ?? 1);
      this.pose(key, rig, it.pose);
      if (this.light) tintMeshes(rig.meshes, this.light(Math.floor(it.x), Math.floor(it.y + 0.5), Math.floor(it.z)));
      const fl = (it.pose.flash ?? 0) > 0;
      if (fl !== rig.flashed) { rig.flashed = fl; for (const m of rig.meshes) m.material = fl ? this.flashMats[key] : this.mats[key]; }
    }
    for (const kind of Object.keys(this.pool) as FazendaKey[]) for (let i = used[kind]; i < this.pool[kind].length; i++) this.pool[kind][i].group.visible = false;
  }

  /** Pernas (frente-e, trás-e, frente-d, trás-d; a galinha usa `perna_e/d` nas da frente), cabeça (cabeceio e giro) e asas, em torno do repouso de cada junta. */
  private pose(kind: FazendaKey, rig: Rig, pose: FaunaPose): void {
    const rest = this.rests[kind];
    const set = (id: string, dx: number, dy: number, dz: number): void => { const j = rig.joints.get(id), r = rest.get(id); if (j && r) j.rotation.set(r[0] + dx, r[1] + dy, r[2] + dz); };
    set('pata_frente_e', pose.legs[0], 0, 0); set('pata_tras_e', pose.legs[1], 0, 0); set('pata_frente_d', pose.legs[2], 0, 0); set('pata_tras_d', pose.legs[3], 0, 0);
    set('perna_e', pose.legs[0], 0, 0); set('perna_d', pose.legs[2], 0, 0);
    for (let i = 0; i < 8; i++) set(`pata${i + 1}`, 0, pose.legs[i % 4] * 0.5, 0); // aranhas (ADR 0249): oito patas, em pares alternados
    set('cabeca', pose.headPitch, pose.headYaw, 0);
    set('asa_e', 0, 0, -pose.wing); set('asa_d', 0, 0, pose.wing);
    if (pose.wave) { const { t, amp } = pose.wave; ['pescoco', 'cabeca', 'cauda1', 'cauda2', 'ponta'].forEach((id, i) => set(id, 0, amp * Math.sin(t - i * 0.9) * (i < 2 ? 0.7 : 1), 0)); set('lingua', Math.sin(t * 1.7) * 0.25, 0, 0); } // cobra (ADR 0238): cada peça da cadeia gira um pouco atrás da anterior
  }

  dispose(): void {
    for (const kind of Object.keys(this.pool) as FazendaKey[]) for (const r of this.pool[kind]) this.scene.remove(r.group);
  }
}
