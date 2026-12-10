import * as THREE from 'three';

/**
 * Luz do céu nas entidades (ADR 0245, dívida do ADR 0123): animais, NPCs, Grunho, jogadores da sala, itens soltos e a mão não têm o atributo `sky` do terreno, então o nível do céu da célula em que
 * estão (0–15, `TitanVolume.skyLight`) vira um fator que escurece a cor de vértice (`color`) ou a cor do material, na mesma curva do terreno (`céu^1,4`). Só visual, fora do save e da rede.
 */
export const ENTITY_SKY_EXP = 1.4;
/** Piso do fator: a entidade nunca some no escuro total (o terreno tem 5 % absolutos; aqui o fator multiplica a luz do dia). */
export const ENTITY_SKY_FLOOR = 0.18;

/** Fator 0,18–1 do nível de céu 0–15 (a curva do `patchDayLight`, com piso). */
export function skyFactor(level: number): number {
  const s = Math.min(1, Math.max(0, level / 15));
  return Math.max(Math.pow(s, ENTITY_SKY_EXP), ENTITY_SKY_FLOOR);
}

interface Tint { base: Float32Array | null; level: number }

/**
 * Aplica o nível de céu às malhas: na primeira vez cada malha ganha uma cópia própria da geometria (os animais de um mesmo pool dividem a geometria) e guarda as cores originais; depois só
 * regrava o atributo `color` quando o nível (ou o escurecimento `dim` do dia, 0–1, para quem não usa o `uAmbient`) muda.
 */
export function tintMeshes(meshes: readonly THREE.Mesh[], level: number, dim = 1): void {
  const q = Math.round(Math.min(1, Math.max(0, dim)) * 32), key = level * 64 + q, f = skyFactor(level) * (q / 32);
  for (const m of meshes) {
    let t = m.userData.skyTint as Tint | undefined;
    if (!t) {
      m.geometry = m.geometry.clone();
      const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
      t = { base: col ? Float32Array.from(col.array as ArrayLike<number>) : null, level: -1 };
      m.userData.skyTint = t;
    }
    if (!t.base || t.level === key) continue;
    t.level = key;
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute, a = col.array as Float32Array;
    for (let i = 0; i < a.length; i++) a[i] = t.base[i] * f;
    col.needsUpdate = true;
  }
}
