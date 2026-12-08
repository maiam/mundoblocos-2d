/**
 * Personagens jogáveis (ADR 0183): 3 mulheres e 3 homens. A arte é uma skin de 64 × 64 por personagem (`scripts/make-orvalis-personagens.py`),
 * empilhadas no atlas `orvalis-personagens.webp` na **ordem desta lista** (linha i = personagem i). Puro (a escolha vai ao `localStorage`, com try/catch).
 */
export interface Personagem { id: string; nome: string; oficio: string; genero: 'f' | 'm'; /** cor da pele (piscar: cobre os olhos) */ pele: string }
export const PERSONAGENS: readonly Personagem[] = [
  { id: 'marisol', nome: 'MARISOL', oficio: 'Exploradora de trilhas e bosques', genero: 'f', pele: '#e9be96' },
  { id: 'iara', nome: 'IARA', oficio: 'Pescadora dos rios e do mar', genero: 'f', pele: '#9c6c4c' },
  { id: 'aurora', nome: 'AURORA', oficio: 'Viajante de longe, de passo leve', genero: 'f', pele: '#f8d6c0' },
  { id: 'caio', nome: 'CAIO', oficio: 'Lenhador de machado afiado', genero: 'm', pele: '#e0ac84' },
  { id: 'davi', nome: 'DAVI', oficio: 'Fazendeiro de mão boa na horta', genero: 'm', pele: '#f2caa2' },
  { id: 'heitor', nome: 'HEITOR', oficio: 'Ferreiro de forja e avental', genero: 'm', pele: '#704a36' },
];
export const SKIN_SIZE = 64;
export const STORAGE_KEY = 'orvalis.personagem';
export const indexOfPersonagem = (id: string | null | undefined): number => Math.max(0, PERSONAGENS.findIndex((p) => p.id === id));
export function loadPersonagem(): number {
  try { return indexOfPersonagem(localStorage.getItem(STORAGE_KEY)); } catch { return 0; }
}
export function savePersonagem(i: number): void {
  try { localStorage.setItem(STORAGE_KEY, PERSONAGENS[i]?.id ?? PERSONAGENS[0].id); } catch { /* sem armazenamento: a escolha vale só nesta tela */ }
}
/** Retângulos (x, y, w, h) do boneco de frente e de costas dentro da skin de 64 × 64: cabeça, tronco, braço dir./esq., perna dir./esq. e a posição de cada peça no boneco de 16 × 32. */
export type Part = readonly [sx: number, sy: number, w: number, h: number, dx: number, dy: number];
export const FRONT: readonly Part[] = [[8, 8, 8, 8, 4, 0], [20, 20, 8, 12, 4, 8], [44, 20, 4, 12, 0, 8], [36, 52, 4, 12, 12, 8], [4, 20, 4, 12, 4, 20], [20, 52, 4, 12, 8, 20]];
/** Olhos da frente da cabeça (x, y, w, h no boneco): cobertos com a cor da pele ao piscar. */
export const EYES: readonly (readonly [number, number, number, number])[] = [[5, 4, 2, 1], [9, 4, 2, 1]];
