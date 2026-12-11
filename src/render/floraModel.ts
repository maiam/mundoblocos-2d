import { CORAL_KINDS } from '../titan/voxel';
import type { ModelData } from './art/titan';

/**
 * Modelos da flora marinha do Orvalis (ADR 0135), sem arquivo: dois planos cruzados na diagonal da célula (como a planta do Minecraft), com a textura de 16 × 16 da célula do atlas de itens (a mesma `hotbarTex`).
 * Células do atlas: 115 = erva marinha baixa, 119 = erva alta (base), 120 = erva alta (topo), 121 = alga (corpo), 122 = alga (ponta); as quatro últimas **não são itens**, só a textura. O material tem `alphaTest` e `DoubleSide`.
 */
export const FLORA_CELLS: Readonly<Record<string, number>> = { florDenteDeLeao: 258, florPapoula: 259, florOrquidea: 260, florMargarida: 261, cogumeloVermelho: 249, cogumeloAzul: 250, teia: 253, mudaCarvalho: 194, mudaCerejeira: 195, mudaBetula: 196, ervaMarinha: 115, ervaAlta: 119, ervaAltaTopo: 120, alga: 121, algaTopo: 122, ...Object.fromEntries(CORAL_KINDS.map((k, i) => [k, 123 + i])) }; // corais (ADR 0136): coral0–9 = células 123–132, leques coral10–19 = 133–142
export type FloraKind = string;
/** Altura do desenho: a erva baixa fica a 80 % da célula; o resto enche a célula. */
const HEIGHT: Record<string, number> = { florDenteDeLeao: 0.8, florPapoula: 0.8, florOrquidea: 0.8, florMargarida: 0.8, teia: 1, cogumeloVermelho: 0.55, cogumeloAzul: 0.55, ervaMarinha: 0.8, ervaAlta: 1, ervaAltaTopo: 1, alga: 1, algaTopo: 1 }; // corais e leques: 0,9
const H = 0.46; // meia diagonal: o plano vai quase de canto a canto, sem sair da célula
/** Cogumelos (ADR 0237): tufo pequeno (plano de 0,71 m na diagonal e 0,39 m de altura, texel quadrado) em vez de encher a célula. */
/** Flores (ADR 0260): o mesmo tufo de 0,71 m na diagonal; o desenho usa as 13 linhas de baixo (0,8 da célula do atlas), então a flor tem 0,57 m. */
const HALF: Record<string, number> = { cogumeloVermelho: 0.25, cogumeloAzul: 0.25, florDenteDeLeao: 0.25, florPapoula: 0.25, florOrquidea: 0.25, florMargarida: 0.25 };
const RISE: Record<string, number> = { cogumeloVermelho: 0.39, cogumeloAzul: 0.39, florDenteDeLeao: 0.57, florPapoula: 0.57, florOrquidea: 0.57, florMargarida: 0.57 };

/** UV da célula `item` (4 colunas × `rows` linhas) para o ponto (u, v) do sprite, v = 1 no alto: o mesmo mapeamento do item na mão. */
const cellUv = (item: number, rows: number, u: number, v: number): [number, number] => [(((item - 1) % 4) + u) / 4, 1 - ((((item - 1) / 4) | 0) + (1 - v)) / rows];

export function floraModel(kind: FloraKind, rows: number): ModelData {
  const item = FLORA_CELLS[kind], h = HEIGHT[kind] ?? 0.9, half = HALF[kind] ?? H, rise = RISE[kind] ?? h, pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const [ax, az] of [[1, 1], [1, -1]] as const) { // dois planos: as duas diagonais da célula
    const b = pos.length / 3;
    pos.push(-half * ax, 0, -half * az, half * ax, 0, half * az, half * ax, rise, half * az, -half * ax, rise, -half * az);
    for (let i = 0; i < 4; i++) nrm.push(0, 1, 0);
    uv.push(...cellUv(item, rows, 0, 0), ...cellUv(item, rows, 1, 0), ...cellUv(item, rows, 1, h), ...cellUv(item, rows, 0, h));
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { size: [1, 1, 1], pos, nrm, uv, idx };
}
