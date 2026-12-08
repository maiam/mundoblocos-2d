import './landing.css';
import { PLAY_URL } from './gate';
import { createFrame, createScene, FRAME_H, FRAME_W, paintText, sceneScale } from './scene';
import { loadPersonagem, PERSONAGENS, savePersonagem } from './personagens';

/**
 * Landing do Orvalis (ADR 0182): cena pixel art montada com os tiles do jogo, título "ORVALIS" e o botão **Jogar**, que leva ao mundo (`?mundo=orvalis3d`).
 * Abaixo dele, **Personagem** (ADR 0183) abre a escolha de um dos 6 personagens: nomes empilhados à esquerda e o quadro com o personagem à direita.
 * Sem lógica de jogo: o mundo só é carregado depois do clique (navegação normal), então a landing não baixa o motor.
 */
export function showLanding(root: HTMLElement): void {
  document.body.classList.add('landing-on');
  const page = document.createElement('main');
  page.className = 'landing';
  page.innerHTML = `
    <canvas class="landing-scene" aria-hidden="true"></canvas>
    <div class="landing-box" data-view="home">
      <h1 class="landing-title" aria-label="Orvalis"><canvas></canvas></h1>
      <p class="landing-sub">Uma ilha de campos, bosques de sakura e rios, cercada de mar.</p>
      <div class="landing-actions">
        <a class="landing-play" role="button" href="${PLAY_URL}" aria-label="Jogar"><canvas></canvas></a>
        <button class="landing-play landing-alt" type="button" aria-label="Personagem"><canvas></canvas></button>
      </div>
    </div>
    <div class="landing-chars" hidden>
      <h2 class="landing-chars-title" aria-label="Personagem"><canvas></canvas></h2>
      <div class="landing-chars-body">
        <ul class="landing-names" role="listbox" aria-label="Personagens"></ul>
        <div class="landing-frame-wrap">
          <div class="landing-frame"><canvas></canvas></div>
          <p class="landing-role"><strong></strong><span></span></p>
        </div>
      </div>
      <button class="landing-play landing-alt landing-back" type="button" aria-label="Voltar"><canvas></canvas></button>
    </div>`;
  root.replaceChildren(page);
  const sceneCv = page.querySelector<HTMLCanvasElement>('.landing-scene')!;
  const titleCv = page.querySelector<HTMLCanvasElement>('.landing-title canvas')!;
  const playCv = page.querySelector<HTMLCanvasElement>('a.landing-play canvas')!;
  paintText(titleCv, 'ORVALIS', '#ffe9a8', '#e8a043', '#3a2418');
  paintText(playCv, 'JOGAR', '#ffffff', '#cfe9c4', '#2b4a22');
  const homeBox = page.querySelector<HTMLElement>('.landing-box')!, chars = page.querySelector<HTMLElement>('.landing-chars')!;
  const altCv = page.querySelector<HTMLCanvasElement>('button.landing-alt:not(.landing-back) canvas')!;
  const backCv = page.querySelector<HTMLCanvasElement>('.landing-back canvas')!;
  const charTitleCv = page.querySelector<HTMLCanvasElement>('.landing-chars-title canvas')!;
  const frameCv = page.querySelector<HTMLCanvasElement>('.landing-frame canvas')!;
  paintText(altCv, 'PERSONAGEM', '#ffffff', '#dfe4e8', '#2f3a44');
  paintText(backCv, 'VOLTAR', '#ffffff', '#dfe4e8', '#2f3a44');
  paintText(charTitleCv, 'PERSONAGEM', '#ffe9a8', '#e8a043', '#3a2418');
  let selected = loadPersonagem();
  const list = page.querySelector<HTMLUListElement>('.landing-names')!;
  const nameCvs: HTMLCanvasElement[] = [], items: HTMLButtonElement[] = [];
  PERSONAGENS.forEach((pj, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), cv = document.createElement('canvas');
    b.type = 'button'; b.className = 'landing-name'; b.setAttribute('role', 'option'); b.setAttribute('aria-label', pj.nome[0] + pj.nome.slice(1).toLowerCase());
    b.append(cv); li.append(b); list.append(li); nameCvs.push(cv); items.push(b);
    b.addEventListener('click', () => select(i));
  });
  const role = page.querySelector<HTMLElement>('.landing-role')!;
  const paintNames = (): void => PERSONAGENS.forEach((pj, i) => {
    const on = i === selected;
    paintText(nameCvs[i], (on ? '> ' : '  ') + pj.nome, on ? '#ffe9a8' : '#ffffff', on ? '#e8a043' : '#cfe0f2', on ? '#3a2418' : '#1d3e73');
    items[i].setAttribute('aria-selected', String(on)); items[i].classList.toggle('on', on);
  });
  const select = (i: number): void => {
    selected = (i + PERSONAGENS.length) % PERSONAGENS.length; savePersonagem(selected); paintNames(); layout();
    role.querySelector('strong')!.textContent = PERSONAGENS[selected].nome[0] + PERSONAGENS[selected].nome.slice(1).toLowerCase();
    role.querySelector('span')!.textContent = PERSONAGENS[selected].oficio;
    items[selected].focus({ preventScroll: true });
  };
  const open = (on: boolean): void => {
    homeBox.hidden = on; chars.hidden = !on; layout();
    if (on) select(selected); else page.querySelector<HTMLElement>('button.landing-alt:not(.landing-back)')!.focus({ preventScroll: true });
  };
  page.querySelector('button.landing-alt:not(.landing-back)')!.addEventListener('click', () => open(true));
  page.querySelector('.landing-back')!.addEventListener('click', () => open(false));
  window.addEventListener('keydown', (e) => {
    if (chars.hidden) return;
    if (e.key === 'Escape') open(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); select(selected + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); select(selected - 1); }
  });

  /** Escala inteira para a arte ficar nítida: o título ocupa até ~70 % da largura e ~28 % da altura. */
  const layout = (): void => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const st = Math.max(2, Math.min(Math.floor(vw * 0.7 / titleCv.width), Math.floor(vh * 0.28 / titleCv.height), 14));
    titleCv.style.width = `${titleCv.width * st}px`; titleCv.style.height = `${titleCv.height * st}px`;
    const sp = Math.max(2, Math.min(Math.floor(vh * 0.07 / playCv.height), 6));
    for (const cv of [playCv, altCv]) { cv.style.width = `${cv.width * sp}px`; cv.style.height = `${cv.height * sp}px`; }
    // tela de personagens: nomes em escala que cabe 6 linhas em ~58 % da altura; quadro até ~64 % da altura
    const sn = Math.max(2, Math.min(Math.floor(vh * 0.58 / (6 * (nameCvs[0].height + 3))), 6));
    for (const cv of nameCvs) { cv.style.width = `${cv.width * sn}px`; cv.style.height = `${cv.height * sn}px`; }
    const sf = Math.max(2, Math.min(Math.floor(vh * 0.62 / FRAME_H), Math.floor(vw * 0.36 / FRAME_W), 6));
    frameCv.style.width = `${FRAME_W * sf}px`; frameCv.style.height = `${FRAME_H * sf}px`;
    const sc = Math.max(2, Math.min(Math.floor(vh * 0.09 / charTitleCv.height), 5));
    charTitleCv.style.width = `${charTitleCv.width * sc}px`; charTitleCv.style.height = `${charTitleCv.height * sc}px`;
    const sb = Math.max(2, Math.min(Math.floor(vh * 0.06 / backCv.height), 4));
    backCv.style.width = `${backCv.width * sb}px`; backCv.style.height = `${backCv.height * sb}px`;
  };

  const img = new Image(), skins = new Image();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  void import('../render/art/titan').then((m) => {
    skins.src = m.orvalisPersonagensUrl;
    img.onload = () => {
      const scene = createScene(sceneCv, img);
      const frame = createFrame(frameCv, img, skins);
      const fit = (): void => { const k = sceneScale(window.innerHeight); scene.resize(Math.ceil(window.innerWidth / k), Math.ceil(window.innerHeight / k)); sceneCv.style.width = `${Math.ceil(window.innerWidth / k) * k}px`; sceneCv.style.height = `${Math.ceil(window.innerHeight / k) * k}px`; layout(); };
      fit();
      const paint = (t: number): void => { scene.draw(t); if (!chars.hidden && skins.complete) frame.draw(t, selected); };
      window.addEventListener('resize', () => { fit(); paint(performance.now()); });
      if (reduce) { paint(0); chars.addEventListener('click', () => paint(0)); return; }
      const loop = (t: number): void => { paint(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    };
    img.src = m.titanAtlasUrl;
  });
  paintNames();
  layout();
  window.addEventListener('resize', layout);
}
