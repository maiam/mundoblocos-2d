import './landing.css';
import { PLAY_URL } from './gate';
import { createScene, paintText, sceneScale } from './scene';

/**
 * Landing do Orvalis (ADR 0182): cena pixel art montada com os tiles do jogo, título "ORVALIS" e o botão **Jogar**, que leva ao mundo (`?mundo=orvalis3d`).
 * Sem lógica de jogo: o mundo só é carregado depois do clique (navegação normal), então a landing não baixa o motor.
 */
export function showLanding(root: HTMLElement): void {
  document.body.classList.add('landing-on');
  const page = document.createElement('main');
  page.className = 'landing';
  page.innerHTML = `
    <canvas class="landing-scene" aria-hidden="true"></canvas>
    <div class="landing-box">
      <h1 class="landing-title" aria-label="Orvalis"><canvas></canvas></h1>
      <p class="landing-sub">Uma ilha de campos, bosques de sakura e rios, cercada de mar.</p>
      <a class="landing-play" role="button" href="${PLAY_URL}" aria-label="Jogar"><canvas></canvas></a>
    </div>`;
  root.replaceChildren(page);
  const sceneCv = page.querySelector<HTMLCanvasElement>('.landing-scene')!;
  const titleCv = page.querySelector<HTMLCanvasElement>('.landing-title canvas')!;
  const playCv = page.querySelector<HTMLCanvasElement>('.landing-play canvas')!;
  paintText(titleCv, 'ORVALIS', '#ffe9a8', '#e8a043', '#3a2418');
  paintText(playCv, 'JOGAR', '#ffffff', '#cfe9c4', '#2b4a22');

  /** Escala inteira para a arte ficar nítida: o título ocupa até ~70 % da largura e ~28 % da altura. */
  const layout = (): void => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const st = Math.max(2, Math.min(Math.floor(vw * 0.7 / titleCv.width), Math.floor(vh * 0.28 / titleCv.height), 14));
    titleCv.style.width = `${titleCv.width * st}px`; titleCv.style.height = `${titleCv.height * st}px`;
    const sp = Math.max(2, Math.min(Math.floor(vh * 0.07 / playCv.height), 6));
    playCv.style.width = `${playCv.width * sp}px`; playCv.style.height = `${playCv.height * sp}px`;
  };

  const img = new Image();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  void import('../render/art/titan').then((m) => {
    img.onload = () => {
      const scene = createScene(sceneCv, img);
      const fit = (): void => { const k = sceneScale(window.innerHeight); scene.resize(Math.ceil(window.innerWidth / k), Math.ceil(window.innerHeight / k)); sceneCv.style.width = `${Math.ceil(window.innerWidth / k) * k}px`; sceneCv.style.height = `${Math.ceil(window.innerHeight / k) * k}px`; layout(); };
      fit();
      window.addEventListener('resize', () => { fit(); scene.draw(performance.now()); });
      if (reduce) { scene.draw(0); return; }
      const loop = (t: number): void => { scene.draw(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    };
    img.src = m.titanAtlasUrl;
  });
  layout();
  window.addEventListener('resize', layout);
}
