import { T, wallTorchId } from '../voxel';

/**
 * **Entrada da mina na montanha da Costa** (ADR 0247, `COSTA_GENERATOR_VERSION` 118; entrega 1 da grande caverna da sala 102): um túnel de 5 × 4 blocos que sai do portal de pedra ao norte da vila
 * (eixo X = 7, o do Portão norte), desce 1 bloco a cada `run` e termina na antecâmara. A entrega 2 abre o piso da antecâmara para a grande caverna. Regra **pura**: só números e a altura do chão na boca.
 * O mapa é o de `costaData.ts`; aqui nada é sorteado.
 */
export const MINE = {
  /** Largura interna do túnel (X) e altura livre (blocos). */
  x0: 5, x1: 9, height: 4,
  /** Boca (primeiro Z do túnel, ao norte do portão) e fim da rampa; a antecâmara começa logo depois. */
  zMouth: -10, zRampEnd: -30, run: 2,
  /** O portal de pedra (dois blocos de profundidade). */
  portalZ: [-15, -14] as readonly [number, number],
  /** Antecâmara: caixa e altura livre. */
  chamber: { x0: 2, x1: 12, z0: -41, z1: -31, height: 6 },
  /** Tochas de parede: de quanto em quanto Z, a partir de `torchFirst`, alternando os lados. */
  torchFirst: -16, torchEvery: 5,
  /** Trilha de terra batida do Portão norte (z = −1) até a boca. */
  trail: { x0: 6, x1: 8, z0: -9, z1: -2 },
  /** Folga em volta, em blocos, em que não há árvore nem gruta (ADR 0209). */
  clear: 4,
} as const;

export interface MineTorch { x: number; y: number; z: number; id: number }
export interface Mine {
  /** Y do piso (primeira célula livre) na coluna Z da rampa ou da antecâmara. */
  floorAt(z: number): number;
  /** A célula está dentro do espaço escavado (túnel ou antecâmara)? */
  carved(x: number, y: number, z: number): boolean;
  /** Bloco construído (portal, piso, tocha) na célula, ou 0 para deixar o terreno. */
  blockAt(x: number, y: number, z: number): number;
  /** Todas as tochas de parede (o `TitanVolume` as acende por `TerrainGen.lights`). */
  readonly torches: readonly MineTorch[];
  /** A coluna (x, z) está na área da mina, com a folga de `margin`? */
  inArea(x: number, z: number, margin?: number): boolean;
  /** A coluna está na trilha do portão à boca? */
  onTrail(x: number, z: number): boolean;
}

/** `groundY`: o Y do chão natural na boca (coluna x = 7, z = `MINE.zMouth`). */
export function buildMine(groundY: number): Mine {
  const { x0, x1, height, zMouth, zRampEnd, run, portalZ, chamber: ch } = MINE;
  const chamberFloor = groundY - Math.floor((zMouth - zRampEnd) / run);
  const floorAt = (z: number): number => (z <= zRampEnd ? chamberFloor : groundY - Math.floor((zMouth - z) / run));
  const inRamp = (x: number, z: number): boolean => x >= x0 && x <= x1 && z >= zRampEnd && z <= zMouth;
  const inChamber = (x: number, z: number): boolean => x >= ch.x0 && x <= ch.x1 && z >= ch.z0 && z <= ch.z1;
  const torches: MineTorch[] = [];
  for (let z = MINE.torchFirst, n = 0; z > zRampEnd; z -= MINE.torchEvery, n++) torches.push(n % 2 === 0 ? { x: x0, y: floorAt(z) + 2, z, id: wallTorchId(1) } : { x: x1, y: floorAt(z) + 2, z, id: wallTorchId(3) }); // a chama vira para dentro
  for (const z of [-34, -38]) torches.push({ x: ch.x0, y: chamberFloor + 2, z, id: wallTorchId(1) }, { x: ch.x1, y: chamberFloor + 2, z, id: wallTorchId(3) });
  const torchAt = new Map(torches.map((t) => [`${t.x},${t.y},${t.z}`, t.id]));
  const carved = (x: number, y: number, z: number): boolean => {
    if (inRamp(x, z)) { const f = floorAt(z); return y >= f && y < f + height; }
    return inChamber(x, z) && y >= chamberFloor && y < chamberFloor + ch.height;
  };
  return {
    floorAt, carved, torches,
    blockAt(x, y, z) {
      const t = torchAt.get(`${x},${y},${z}`);
      if (t) return t;
      if (carved(x, y, z)) return T.AIR;
      if (z >= portalZ[0] && z <= portalZ[1]) { // o portal: dois pilares e a verga de tijolo de pedra
        const f = floorAt(z);
        if ((x === x0 - 1 || x === x1 + 1) && y >= f && y <= f + height) return T.STONE_BRICK;
        if (x >= x0 && x <= x1 && y === f + height) return T.STONE_BRICK;
      }
      if (y === chamberFloor - 1 && inChamber(x, z)) return T.STONE_SMOOTH; // piso da antecâmara
      if (inRamp(x, z) && y === floorAt(z) - 1) return T.PATH; // piso do túnel: terra batida
      return 0;
    },
    inArea: (x, z, m = MINE.clear) => x >= Math.min(ch.x0, x0) - m && x <= Math.max(ch.x1, x1) + m && z >= ch.z0 - m && z <= zMouth + m,
    onTrail: (x, z) => x >= MINE.trail.x0 && x <= MINE.trail.x1 && z >= MINE.trail.z0 && z <= MINE.trail.z1,
  };
}
