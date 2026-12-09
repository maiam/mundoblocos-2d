import * as THREE from 'three';
import type { RGB } from '../titan/sky';

/**
 * Nuvens do Orvalis (ADR 0220): **um plano só**, em Y = `CLOUD_Y` (192,33, o nível da Wiki), que acompanha o olho em x/z mas é amostrado em **coordenadas do mundo** — então
 * as nuvens ficam paradas no céu quando o jogador anda e só derivam, para oeste, com o tempo. A máscara é `orvalis-nuvens.webp` (64 × 64, 1 px = `CELL` blocos, `Nearest`, repete);
 * a hora e a chuva entram só como cor e opacidade (uniforms, `skyAt(...).cloud`). Nenhuma malha é refeita; some em volta do horizonte (`FADE_*`) para não ter borda dura.
 */
export const CLOUD_Y = 192.33;
/** Blocos por pixel da máscara (a Wiki: nuvens de 8 a 16 blocos) e velocidade da deriva para oeste (blocos por segundo). */
export const CLOUD_CELL = 8;
export const CLOUD_DRIFT = 1.6;
/** Distância horizontal (m) em que começam a sumir e em que somem. */
const FADE_NEAR = 170, FADE_FAR = 360;
const SIZE = 900;
/** Espessura (ADR 0221): 3 camadas de plano com 1,3 bloco de intervalo (a Wiki: 4 blocos), a de baixo mais escura (barriga cinza) e a de cima clara. */
const LAYERS: ReadonlyArray<{ dy: number; tone: number }> = [{ dy: 0, tone: 0.78 }, { dy: 1.3, tone: 0.9 }, { dy: 2.6, tone: 1 }];

const VERT = /* glsl */ `
varying vec2 vXZ;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FRAG = /* glsl */ `
uniform sampler2D uMask;
uniform vec3 uColor, uEye;
uniform float uFlash;
uniform float uAlpha, uShift, uTone, uCell, uNear, uFar;
varying vec2 vXZ;
void main() {
  vec2 uv = vec2(vXZ.x + uShift, vXZ.y) / (uCell * 64.0);
  vec4 t = texture2D(uMask, uv);
  float fade = 1.0 - smoothstep(uNear, uFar, distance(vXZ, uEye.xz));
  float a = t.a * uAlpha * fade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor * t.r * uTone + vec3(0.7, 0.75, 1.0) * uFlash * 0.6 * t.r, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class CloudLayer {
  readonly mesh: THREE.Group;
  private readonly u: Record<string, THREE.IUniform>;
  private readonly tmp = new THREE.Color();

  constructor(mask: HTMLImageElement) {
    const tex = new THREE.Texture(mask);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
    this.u = {
      uMask: { value: tex }, uColor: { value: new THREE.Color(1, 1, 1) }, uEye: { value: new THREE.Vector3() },
      uFlash: { value: 0 }, uAlpha: { value: 0.9 }, uShift: { value: 0 }, uCell: { value: CLOUD_CELL }, uNear: { value: FADE_NEAR }, uFar: { value: FADE_FAR },
    };
    const geo = new THREE.PlaneGeometry(SIZE, SIZE); geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Group(); this.mesh.visible = false;
    for (const L of LAYERS) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...this.u, uTone: { value: L.tone } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.y = L.dy; m.frustumCulled = false; m.renderOrder = -0.5; this.mesh.add(m);
    }
  }

  /** Clarão do raio (0–1): as nuvens acendem por dentro. */
  setFlash(v: number): void { this.u.uFlash.value = v; }

  /** Cor sRGB e opacidade da hora (de `skyAt(...).cloud`). */
  setLook(color: RGB, alpha: number): void { this.tmp.setRGB(color[0], color[1], color[2], THREE.SRGBColorSpace); (this.u.uColor.value as THREE.Color).copy(this.tmp); this.u.uAlpha.value = alpha; }

  /** Posiciona o plano sob o olho (x/z) e avança a deriva (`t` em segundos). `visible` falso esconde tudo (isométrica, mergulho). */
  update(eye: { x: number; y: number; z: number }, t: number, visible: boolean): void {
    this.mesh.visible = visible;
    if (!visible) return;
    this.mesh.position.set(eye.x, CLOUD_Y, eye.z);
    (this.u.uEye.value as THREE.Vector3).set(eye.x, eye.y, eye.z);
    this.u.uShift.value = t * CLOUD_DRIFT; // amostra em x + t·v: o padrão anda para −x (oeste)
  }
}
