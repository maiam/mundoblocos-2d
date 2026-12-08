/**
 * Quando a landing aparece (ADR 0182). Puro, sem DOM.
 * Só na raiz limpa do site: sem parâmetros (`?seed=`, `?mundo=`, `?sala=`… vão direto ao jogo) e fora de build com mundo fixo (`VITE_WORLD`, artefato).
 */
export const PLAY_URL = '?mundo=orvalis3d';
export function shouldShowLanding(search: string, fixed?: string): boolean {
  return !fixed && search.replace(/^\?/, '') === '';
}
