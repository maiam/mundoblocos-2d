import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ENTITY_SKY_FLOOR, skyFactor, tintMeshes } from './entityLight';

describe('luz do céu nas entidades (ADR 0245)', () => {
  it('fator: 1 no céu aberto, piso no escuro, monótono', () => {
    expect(skyFactor(15)).toBe(1);
    expect(skyFactor(0)).toBe(ENTITY_SKY_FLOOR);
    for (let l = 1; l <= 15; l++) expect(skyFactor(l)).toBeGreaterThanOrEqual(skyFactor(l - 1));
    expect(skyFactor(99)).toBe(1);
  });
  it('tintMeshes copia a geometria uma vez e escala a cor original sem acumular', () => {
    const shared = new THREE.BufferGeometry();
    shared.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    shared.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9).fill(0.8), 3));
    const a = new THREE.Mesh(shared), b = new THREE.Mesh(shared);
    tintMeshes([a], 0); tintMeshes([a], 0); tintMeshes([a], 15);
    expect(a.geometry).not.toBe(shared);
    expect((a.geometry.getAttribute('color').array as Float32Array)[0]).toBeCloseTo(0.8, 5); // voltou ao céu aberto sem perder a base
    tintMeshes([b], 0);
    expect((b.geometry.getAttribute('color').array as Float32Array)[0]).toBeCloseTo(0.8 * ENTITY_SKY_FLOOR, 5);
    expect((shared.getAttribute('color').array as Float32Array)[0]).toBeCloseTo(0.8, 5); // a geometria compartilhada não é tocada
    tintMeshes([b], 15, 0.5); expect((b.geometry.getAttribute('color').array as Float32Array)[0]).toBeCloseTo(0.4, 5); // dim do dia
  });
});
