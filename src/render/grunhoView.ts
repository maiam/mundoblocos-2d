import * as THREE from 'three';
import { tintMeshes } from './entityLight';
import { extrudeMask, itemMask } from '../titan/extrude';
import type { GrunhoPose } from '../titan/grunho';

/**
 * Grunho Casca-Rachada articulado (ADR 0147; corpo Guardião do pacote do Drive, ADR 0151): peças em malha com juntas em unidades de 1/16 de bloco, atlas UV de 256 × 512 (UV de cada face como veio do pacote, frente = −Z, filtro vizinho mais próximo), hierarquia: corpo → pernas, braços (a clava no braço direito) e cabeça (orelhas, pontas, mechaiz).
 * A pose (pernas e braço esquerdo andando, braço da clava no golpe, cabeça) vem pura de `grunhoPose`.
 */
const PX = 1 / 16;
/** Peça em malha do Guardião (ADR 0151): posições em 1/16 de bloco relativas ao pivô, UV do atlas de 256 × 512 como vieram do pacote. */
/** `sprite`: peça que é o ícone de um item extrudado (a clava, ADR 0097) em vez de malha pronta; `rectPx` = onde o ícone está no atlas; `sizePx` = lado do sprite em 1/16 de bloco. */
export interface GrunhoSprite { item: number; rectPx: [number, number, number, number]; sizePx: number; /** Objeto de mão (ADR 0160, Fase 5): só aparece quando `pose.held` é o item dele (NPCs; a clava do Grunho não leva a marca e fica sempre). */ hand?: boolean }
export interface GrunhoPart { id: string; parent: string | null; pivotPx: [number, number, number]; restEulerRad: [number, number, number]; pos: number[]; uv: number[]; idx: number[]; sprite?: GrunhoSprite }
export interface GrunhoModels { textureSize: [number, number]; mobs: Record<string, { parts: GrunhoPart[] }> }

/**
 * Malha da peça-sprite (a clava): o ícone do item extrudado (`extrudeMask`, espessura 1/16 do lado), com o **cabo (canto de baixo à esquerda do ícone) na origem** e o sprite de pé no plano do braço apontando para a frente (−Z)
 * e para cima; as UVs apontam para o ícone dentro do atlas do Grunho.
 */
export function spriteMesh(s: GrunhoSprite, atlas: readonly [number, number]): { pos: number[]; uv: number[]; idx: number[] } {
  const m = itemMask(s.item);
  if (!m) throw new Error(`máscara do item ${s.item} ausente (itemMasks.json)`);
  const e = extrudeMask(m.mask, m.w, m.h, 1 / 16);
  let x0 = m.w, y1 = -1; // canto de baixo à esquerda dos pixels opacos
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.mask[y * m.w + x]) { x0 = Math.min(x0, x); y1 = Math.max(y1, y); }
  const bx = x0 / m.w - 0.5, by = 0.5 - (y1 + 1) / m.h, [rx, ry, rw, rh] = s.rectPx, pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < e.pos.length; i += 3) {
    const X = (e.pos[i] - bx) * s.sizePx, Y = (e.pos[i + 1] - by) * s.sizePx, Z = e.pos[i + 2] * s.sizePx;
    pos.push(Z, Y, -X); // gira 90° em Y: o +x do sprite vira −Z (a frente do goblin)
  }
  for (let i = 0; i < e.uv.length; i += 2) uv.push((rx + e.uv[i] * rw) / atlas[0], 1 - (ry + (1 - e.uv[i + 1]) * rh) / atlas[1]);
  return { pos, uv, idx: e.idx };
}

function partGeometry(p: GrunhoPart, atlas: readonly [number, number]): THREE.BufferGeometry {
  if (p.sprite) { const m = spriteMesh(p.sprite, atlas); p = { ...p, ...m }; }
  const g = new THREE.BufferGeometry(), n = p.pos.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.pos.map((v) => v * PX)), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.uv), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setIndex(p.idx);
  return g;
}
export interface GrunhoItem { x: number; y: number; z: number; yaw: number; pose: GrunhoPose }
interface Rig { group: THREE.Group; joints: Map<string, THREE.Group>; meshes: THREE.Mesh[]; flashed: boolean }

export class GrunhoView {
  /** Nível de céu (0–15) de uma posição; ligado pelo renderer (ADR 0245). */
  light: ((x: number, y: number, z: number) => number) | null = null;
  private readonly mat: THREE.MeshBasicMaterial;
  /** Cópia avermelhada para o clarão de dano (ADR 0192). */
  private readonly flashMat: THREE.MeshBasicMaterial;
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly rests = new Map<string, [number, number, number]>();
  private readonly pool: Rig[] = [];
  /** Peças de mão (id → item): ligadas e desligadas por `pose.held`. */
  private readonly hands = new Map<string, number>();

  constructor(private readonly scene: THREE.Scene, private readonly models: GrunhoModels, image: HTMLImageElement, patch: (m: THREE.MeshBasicMaterial) => void, private readonly key = 'grunho') {
    const tex = new THREE.Texture(image);
    tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = true; tex.needsUpdate = true;
    this.mat = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, fog: true });
    patch(this.mat);
    this.flashMat = this.mat.clone(); patch(this.flashMat); this.flashMat.color.setRGB(1, 0.35, 0.35);
    for (const p of models.mobs[key].parts) { this.geos.set(p.id, partGeometry(p, models.textureSize)); this.rests.set(p.id, p.restEulerRad); if (p.sprite?.hand) this.hands.set(p.id, p.sprite.item); }
  }

  private make(): Rig {
    const group = new THREE.Group(), joints = new Map<string, THREE.Group>(), meshes: THREE.Mesh[] = [];
    for (const p of this.models.mobs[this.key].parts) {
      const j = new THREE.Group();
      j.position.set(p.pivotPx[0] * PX, p.pivotPx[1] * PX, p.pivotPx[2] * PX);
      j.rotation.set(...p.restEulerRad);
      const mesh = new THREE.Mesh(this.geos.get(p.id)!, this.mat);
      mesh.frustumCulled = false;
      j.add(mesh); meshes.push(mesh);
      (p.parent ? joints.get(p.parent)! : group).add(j);
      joints.set(p.id, j);
    }
    this.scene.add(group);
    return { group, joints, meshes, flashed: false };
  }

  /** Desenha a lista (pés, giro e pose de cada goblin); o que sobra no pool some. */
  set(list: readonly GrunhoItem[]): void {
    list.forEach((it, i) => {
      const rig = this.pool[i] ?? (this.pool[i] = this.make());
      rig.group.visible = true;
      rig.group.rotation.order = 'YXZ'; // deitado (ADR 0155): primeiro de costas (x), depois o giro em Y; a cabeça aponta para o sentido do giro (o corpo olha para −Z em pé, e para cima deitado)
      rig.group.position.set(it.x, it.y + it.pose.bob + (it.pose.lie ? 0.22 : 0), it.z);
      rig.group.rotation.set(it.pose.lie ? Math.PI / 2 : 0, it.yaw, 0);
      const set = (id: string, dx: number, dy: number, dz: number): void => { const j = rig.joints.get(id), r = this.rests.get(id); if (j && r) j.rotation.set(r[0] + dx, r[1] + dy, r[2] + dz); };
      set('perna_e', it.pose.legs[0], 0, 0); set('perna_d', it.pose.legs[1], 0, 0);
      set('braco_e', it.pose.armL, 0, 0); set('braco_d', it.pose.armR, 0, 0);
      set('cabeca', it.pose.headPitch, it.pose.headYaw, 0);
      if (this.light) tintMeshes(rig.meshes, this.light(Math.floor(it.x), Math.floor(it.y + 0.5), Math.floor(it.z)));
      const fl = (it.pose.flash ?? 0) > 0;
      if (fl !== rig.flashed) { rig.flashed = fl; for (const m of rig.meshes) m.material = fl ? this.flashMat : this.mat; }
      for (const [id, item] of this.hands) { const j = rig.joints.get(id); if (j) j.visible = it.pose.held === item; } // só o objeto da ação do momento
    });
    for (let i = list.length; i < this.pool.length; i++) this.pool[i].group.visible = false;
  }

  dispose(): void { for (const r of this.pool) this.scene.remove(r.group); }
}
