import type { SurfaceMaterial } from './sounds';
import { TOOL_SOUND, type FxKind, type SoundLayer } from './toolFx';

/**
 * Som do Titã (ADR 0054), **sintetizado na hora** com a Web Audio API: nenhum arquivo de áudio, latência zero e variação aleatória a cada evento.
 * Só navegador (usa `AudioContext`); sem suporte ou bloqueado, tudo é silêncio — nunca lança erro para o jogo.
 * Cobre rocha, areia e gelo (golpe seco e quebra), colocar bloco (por material), lanterna (colocar e recolher), coleta de item e passos por superfície.
 * O ruído branco de 1 s é gerado uma vez e reaproveitado; um ganho mestre (0,6) evita estourar com vários sons seguidos.
 * iOS/Safari só liberam o som dentro de um gesto: `unlock()` cria e retoma o contexto no primeiro toque/tecla (ver `titanGame.ts`). `muted` silencia tudo.
 */
export const HIT_INTERVAL_MS = 250; // golpe seco durante as rachaduras
const MASTER_VOLUME = 0.6;

type AudioCtor = typeof AudioContext;

export class GameSoundSynthesizer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private failed = false;
  /** Silenciado pelo jogador (botão do menu). */
  muted = false;

  /** Cria (uma vez) e retoma o contexto. Chame de dentro de um gesto do jogador. Devolve se há som disponível. */
  unlock(): boolean {
    if (this.failed) return false;
    try {
      if (!this.ctx) {
        const Ctor: AudioCtor | undefined = typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
        if (!Ctor) { this.failed = true; return false; }
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = MASTER_VOLUME;
        this.master.connect(this.ctx.destination);
        const rate = this.ctx.sampleRate;
        const buffer = this.ctx.createBuffer(1, rate, rate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < rate; i++) data[i] = Math.random() * 2 - 1;
        this.noise = buffer;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    } catch {
      this.failed = true; // navegador sem áudio ou bloqueado: o jogo segue mudo
      return false;
    }
  }

  /** Prepara um som: devolve o instante inicial, ou `null` se estiver mudo/sem áudio. Todo som passa por aqui e por um `try` (nunca quebra o jogo). */
  private begin(): number | null {
    if (this.muted || !this.unlock() || !this.ctx) return null;
    return this.ctx.currentTime;
  }
  private safe(fn: (now: number) => void): void {
    const now = this.begin();
    if (now === null) return;
    try { fn(now); } catch { /* sem som */ }
  }

  // ---- Chuva (ADR 0118) ----
  private rainGain: GainNode | null = null;
  /** Ruído filtrado em laço, no volume da chuva (0–1). Só depois do primeiro gesto (`unlock`); mudo ou sem chuva = silêncio. */
  setRain(level: number): void {
    try {
      if (!this.ctx || !this.noise || !this.master) return; // ainda sem gesto: sem som
      if (!this.rainGain) {
        if (level <= 0.001) return;
        const src = this.ctx.createBufferSource(), hp = this.ctx.createBiquadFilter(), lp = this.ctx.createBiquadFilter();
        this.rainGain = this.ctx.createGain(); this.rainGain.gain.value = 0;
        src.buffer = this.noise; src.loop = true;
        hp.type = 'highpass'; hp.frequency.value = 700; lp.type = 'lowpass'; lp.frequency.value = 7000;
        src.connect(hp); hp.connect(lp); lp.connect(this.rainGain); this.rainGain.connect(this.master); src.start();
      }
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : Math.max(0, Math.min(1, level)) * 0.22, this.ctx.currentTime, 0.4);
    } catch { /* sem som */ }
  }

  // ---- Despacho por material ----
  playHit(material: SurfaceMaterial, progress = 0): void {
    if (material === 'sand') this.playSandHit(progress); else if (material === 'ice') this.playIceHit(progress); else this.playRockHit(progress);
  }
  playBreak(material: SurfaceMaterial): void {
    if (material === 'sand') this.playSandBreak(); else if (material === 'ice') this.playIceBreak(); else this.playRockBreak();
  }

  // ---- Rocha ----
  playRockHit(progress = 0): void {
    this.safe((now) => {
      const j = 0.9 + Math.random() * 0.2;
      this.tone(now, (130 + clamp01(progress) * 45) * j, 42, 0.055, 'triangle', 0.35);
      this.burst(now, 0.05, 1800 * j, 2.2, 0.22);
    });
  }
  playRockBreak(): void {
    this.safe((now) => {
      const j = 0.88 + Math.random() * 0.24;
      this.tone(now, 145 * j, 34, 0.11, 'sawtooth', 0.42, 420);
      this.burst(now, 0.14, 1650 * j, 1.4, 0.45);
      this.burst(now + 0.025, 0.09, 2400 * j, 2.5, 0.28);
      this.burst(now + 0.055, 0.11, 1100 * j, 1.8, 0.24);
      this.burst(now, 0.22, 260, 0.9, 0.38, 'lowpass');
    });
  }

  // ---- Areia: farfalhar de grãos, sem impacto grave ----
  playSandHit(progress = 0): void {
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      this.burst(now, 0.08, (2600 + clamp01(progress) * 600) * j, 1.1, 0.24, 'bandpass', 0.015);
    });
  }
  playSandBreak(): void {
    this.safe((now) => {
      const j = 0.9 + Math.random() * 0.2;
      this.burst(now, 0.18, 2200 * j, 0.9, 0.38, 'bandpass', 0.02);
      this.burst(now + 0.04, 0.24, 3400 * j, 1.4, 0.28, 'highpass', 0.03);
      this.tone(now, 85 * j, 38, 0.09, 'sine', 0.2);
    });
  }

  // ---- Gelo: estalo agudo e "tins" cristalinos ----
  playIceHit(progress = 0): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.12, f = (1400 + clamp01(progress) * 500) * j;
      this.tone(now, f, f * 0.65, 0.045, 'sine', 0.22);
      this.burst(now, 0.035, 4200 * j, 3.5, 0.18, 'highpass');
    });
  }
  playIceBreak(): void {
    this.safe((now) => {
      const j = 0.9 + Math.random() * 0.2;
      this.burst(now, 0.14, 3200 * j, 1.2, 0.42, 'highpass');
      this.burst(now + 0.03, 0.12, 4800 * j, 2.0, 0.3, 'bandpass');
      [1950, 2680, 3420].forEach((f, i) => this.tone(now + i * 0.022, f * j, f * j * 0.85, 0.09, 'sine', 0.18));
    });
  }

  // ---- Colocar bloco (timbre por material) ----
  playBlockPlace(material: SurfaceMaterial = 'rock'): void {
    this.safe((now) => {
      const j = 0.93 + Math.random() * 0.14;
      if (material === 'sand') {
        this.tone(now, 95 * j, 45, 0.07, 'sine', 0.32);
        this.burst(now, 0.09, 2100 * j, 1.2, 0.26, 'bandpass', 0.01);
      } else if (material === 'ice') {
        this.tone(now, 240 * j, 90, 0.06, 'triangle', 0.35);
        this.tone(now + 0.01, 1850 * j, 1400 * j, 0.06, 'sine', 0.18);
        this.burst(now, 0.05, 3500 * j, 2.5, 0.2, 'highpass');
      } else {
        this.tone(now, 165 * j, 52, 0.075, 'triangle', 0.45);
        this.burst(now, 0.055, 1150 * j, 1.8, 0.28);
      }
    });
  }

  // ---- Lanterna ----
  playLanternPlace(): void {
    this.safe((now) => {
      this.tone(now, 180, 65, 0.06, 'triangle', 0.32);
      this.tone(now + 0.015, 1320, 1280, 0.14, 'sine', 0.16);
      this.tone(now + 0.025, 2640, 2590, 0.11, 'sine', 0.1);
      this.burst(now + 0.02, 0.14, 900, 1.5, 0.16, 'bandpass', 0.03);
    });
  }
  /** Subir de nível (ADR 0239): três notas ascendentes e um brilho, curto e sem arquivo. */
  playLevelUp(): void {
    this.safe((now) => {
      this.tone(now, 523, 523, 0.12, 'triangle', 0.26);
      this.tone(now + 0.11, 659, 659, 0.12, 'triangle', 0.26);
      this.tone(now + 0.22, 784, 784, 0.28, 'triangle', 0.3);
      this.tone(now + 0.22, 1568, 1568, 0.3, 'sine', 0.1);
    });
  }
  playLanternPickup(): void {
    this.safe((now) => {
      this.tone(now, 520, 880, 0.08, 'sine', 0.24);
      this.tone(now + 0.035, 1480, 1960, 0.1, 'sine', 0.15);
      this.burst(now, 0.05, 2400, 2.2, 0.14, 'bandpass');
    });
  }

  /** Balde de Cobre (ADR 0095): recolher, a água entra num gole que sobe (ruído filtrado subindo e duas bolhas curtas). */
  playWaterScoop(): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.14;
      this.burst(now, 0.26, 700 * j, 2.2, 0.22, 'bandpass', 0.05);
      this.tone(now + 0.03, 360 * j, 760 * j, 0.09, 'sine', 0.16);
      this.tone(now + 0.12, 520 * j, 1040 * j, 0.08, 'sine', 0.12);
      this.burst(now + 0.14, 0.14, 1800 * j, 1.4, 0.08, 'bandpass', 0.02);
    });
  }
  // ---- Leite (ADR 0208) ----
  /** Ordenha: dois esguichos de ruído filtrado batendo no fundo do balde, cada vez mais cheio (tom sobe). */
  playMilk(): void {
    this.safe((now) => {
      const j = 0.95 + Math.random() * 0.1;
      for (let i = 0; i < 4; i++) { this.burst(now + i * 0.13, 0.07, (900 + i * 160) * j, 3, 0.12, 'bandpass', 0.01); this.tone(now + i * 0.13 + 0.01, (300 + i * 50) * j, (260 + i * 50) * j, 0.06, 'sine', 0.08); }
    });
  }
  /** Beber: três goles graves e curtos. */
  playDrink(): void {
    this.safe((now) => {
      const j = 0.95 + Math.random() * 0.1;
      for (let i = 0; i < 3; i++) this.tone(now + i * 0.22, 210 * j, 120 * j, 0.14, 'sine', 0.16);
      this.burst(now, 0.5, 600 * j, 1.6, 0.05, 'bandpass', 0.05);
    });
  }
  // ---- Voadores (ADR 0207) ----
  /** Pio do passarinho: 2–4 notas curtas que sobem e caem; o amarelo (canário) é mais agudo e trina. `gain` (0–1) vem da distância. */
  playBirdChirp(gain: number, yellow = false): void {
    if (gain <= 0.01) return;
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.18, n = 2 + Math.floor(Math.random() * 3), base = (yellow ? 3300 : 2500) * j;
      for (let i = 0; i < n; i++) {
        const t = now + i * (yellow ? 0.075 : 0.11), up = i % 2 === 0;
        this.tone(t, base * (up ? 1 : 1.35), base * (up ? 1.5 : 0.95), yellow ? 0.05 : 0.07, 'sine', 0.13 * gain);
        if (yellow) this.tone(t + 0.02, base * 1.9, base * 2.4, 0.03, 'sine', 0.05 * gain);
      }
    });
  }
  /** Guincho do morcego (Wiki: volume baixo, tom 0,76–1,14): dois silvos agudos e finos. */
  playBatSqueak(gain: number): void {
    if (gain <= 0.01) return;
    this.safe((now) => {
      const j = 0.76 + Math.random() * 0.38;
      this.tone(now, 7600 * j, 4600 * j, 0.07, 'triangle', 0.07 * gain);
      this.tone(now + 0.1, 6800 * j, 5200 * j, 0.05, 'triangle', 0.05 * gain);
    });
  }
  /** Farfalhar de asas: ruído grave curto a cada batida (o morcego, de membrana, mais surdo). */
  playWingFlap(gain: number, bat = false): void {
    if (gain <= 0.01) return;
    this.safe((now) => { this.burst(now, bat ? 0.07 : 0.045, bat ? 420 : 900, 0.7, 0.05 * gain, 'lowpass', 0.006); });
  }
  /** Voador ferido: o passarinho dá um pio agudo e curto; o morcego, um guincho que despenca. */
  playFlyerHurt(kind: 'passaro' | 'morcego'): void {
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      if (kind === 'passaro') this.tone(now, 3800 * j, 1800 * j, 0.09, 'square', 0.1, 4200);
      else { this.tone(now, 8200 * j, 2600 * j, 0.12, 'triangle', 0.12); this.burst(now, 0.05, 3000, 1, 0.06, 'bandpass'); }
    });
  }

  /** Trovão (ADR 0222): estalo seco só se for perto, depois um estrondo grave que rola; chega `delay` s depois do clarão e fica mais baixo com a distância (`gain` 0–1). */
  playThunder(delay: number, gain: number): void {
    if (gain <= 0.01) return;
    this.safe((now) => {
      const t = now + Math.max(0, delay), g = Math.min(1, gain);
      if (g > 0.5) this.burst(t, 0.09, 2600, 0.9, 0.35 * g, 'bandpass', 0.001);
      this.burst(t + 0.03, 1.6 + 1.4 * g, 170, 0.7, 0.55 * g, 'lowpass', 0.04, 70);
      this.burst(t + 0.5, 1.8, 120, 0.7, 0.3 * g, 'lowpass', 0.2, 55);
      this.tone(t, 70, 32, 1.8 + g, 'sine', 0.22 * g);
    });
  }
  /** Crepitar da Fogueira (ADR 0199; a Wiki sorteia `block.campfire.crackle` enquanto acesa): 2–4 estalos secos e curtos de ruído filtrado, com tom e intervalo sorteados; `gain` (0–1) vem da distância. */
  playCrackle(gain: number): void {
    if (gain <= 0.01) return;
    this.safe((now) => {
      const n = 2 + Math.floor(Math.random() * 3);
      let t = now;
      for (let i = 0; i < n; i++) {
        t += 0.015 + Math.random() * 0.07;
        this.burst(t, 0.012 + Math.random() * 0.03, 1500 + Math.random() * 3200, 2.4, (0.05 + Math.random() * 0.06) * gain, 'bandpass', 0.001);
      }
      this.burst(now, 0.1, 380 + Math.random() * 200, 1.1, 0.03 * gain, 'lowpass', 0.01); // o abafado de brasa por baixo
    });
  }
  /** Despejar: um fio de água que cai (ruído mais longo e descendo) e um glub grave no fim. */
  playWaterPour(): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.14;
      this.burst(now, 0.38, 1500 * j, 1.2, 0.2, 'bandpass', 0.03);
      this.burst(now + 0.08, 0.3, 900 * j, 1.8, 0.16, 'bandpass', 0.05);
      this.tone(now + 0.3, 520 * j, 210 * j, 0.12, 'sine', 0.2);
    });
  }

  /** Baú de Rocha e Junco (ADR 0096): a tampa de junco range ao abrir (serra grave que sobe devagar, filtrada) e um estalo seco de trama. */
  /** Porta de Junco (ADR 0102): abrir range (varredura de ruído e um rangido de tom que sobe); fechar bate seco (tom grave curto e estalo). */
  playDoor(open: boolean): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.14;
      if (open) { this.burst(now, 0.22, 520 * j, 3, 0.1, 'bandpass', 0.04); this.tone(now, 210 * j, 330 * j, 0.2, 'sawtooth', 0.04, 900); }
      else { this.tone(now, 150 * j, 70 * j, 0.1, 'sine', 0.2); this.burst(now + 0.02, 0.07, 1200 * j, 1.2, 0.12, 'bandpass', 0.002); }
    });
  }
  playChestOpen(): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.12;
      this.tone(now, 150 * j, 330 * j, 0.32, 'sawtooth', 0.12, 700);
      this.tone(now + 0.04, 230 * j, 410 * j, 0.24, 'triangle', 0.08, 900);
      this.burst(now + 0.02, 0.2, 1300 * j, 1.6, 0.07, 'bandpass', 0.05);
      this.burst(now + 0.3, 0.05, 2000 * j, 1.5, 0.1, 'bandpass', 0.005);
    });
  }
  /** Fechar a tampa: uma batida surda de rocha e junco, com um rastro curto de trama. */
  playChestClose(): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.12;
      this.tone(now, 130 * j, 55 * j, 0.14, 'triangle', 0.3, 500);
      this.burst(now, 0.1, 700 * j, 1.1, 0.2, 'lowpass', 0.004);
      this.burst(now + 0.03, 0.12, 1700 * j, 1.5, 0.07, 'bandpass', 0.01);
    });
  }
  /** Dormir (ADR 0096): uma nota grave e macia que afunda enquanto a tela escurece. */
  playSleepDown(): void {
    this.safe((now) => {
      this.tone(now, 330, 196, 0.75, 'sine', 0.16, 900);
      this.tone(now + 0.08, 247, 147, 0.7, 'sine', 0.1, 700);
    });
  }
  /** Acordar: três notas suaves que sobem (um amanhecer), de longe. */
  playWake(): void {
    this.safe((now) => {
      this.tone(now, 392, 392, 0.5, 'sine', 0.1, 1800);
      this.tone(now + 0.22, 523, 523, 0.5, 'sine', 0.1, 2200);
      this.tone(now + 0.44, 659, 659, 0.9, 'sine', 0.11, 2600);
      this.burst(now + 0.5, 0.8, 3200, 0.8, 0.025, 'highpass', 0.3);
    });
  }

  // ---- Dano ----
  playHurt(): void {
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      this.tone(now, 170 * j, 55, 0.13, 'triangle', 0.4);
      this.burst(now, 0.09, 420, 0.8, 0.3, 'lowpass');
    });
  }

  // ---- Coleta de item ou lasca ----
  playItemPickup(): void {
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.22;
      this.tone(now, 440 * j, 980 * j, 0.065, 'sine', 0.26);
    });
  }

  /** Comer (ADR 0060): duas mordidas secas de casca, com um estalo grave no fim. */
  playEat(): void {
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      this.burst(now, 0.05, 2200 * j, 1.4, 0.2, 'bandpass', 0.01);
      this.burst(now + 0.11, 0.06, 1700 * j, 1.2, 0.22, 'bandpass', 0.01);
      this.tone(now + 0.2, 220 * j, 140 * j, 0.09, 'triangle', 0.14);
    });
  }

  /** Raspar de pata na areia (Farejador de Duna em aviso, ADR 0061): ruído áspero curto e grave. */
  playScrape(): void {
    this.safe((now) => {
      const j = 0.9 + Math.random() * 0.2;
      this.burst(now, 0.16, 1500 * j, 0.7, 0.2, 'bandpass', 0.02);
      this.burst(now + 0.05, 0.12, 700 * j, 0.9, 0.16, 'lowpass', 0.01);
    });
  }

  /** Golpe no animal (ADR 0069): pancada seca e grave com um estalo curto. */
  playStrike(fx?: FxKind | null): void {
    const layers = fx ? TOOL_SOUND[fx].strike : [];
    if (layers.length) { this.playLayers(layers); return; } // espada, adaga e clava têm o impacto próprio (ADR 0196)
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      this.tone(now, 180 * j, 70 * j, 0.1, 'triangle', 0.3);
      this.burst(now, 0.07, 1300 * j, 0.8, 0.22, 'bandpass', 0.003);
    });
  }

  /** Sopro do ar no começo de cada golpe da ferramenta `fx` (ADR 0196); sem receita = silêncio. */
  playSwish(fx: FxKind | null | undefined): void { if (fx) this.playLayers(TOOL_SOUND[fx].swish); }
  /** Camada da ferramenta sobre o golpe seco do bloco (ADR 0196): "tink" da picareta na rocha, "thunk" do machado, raspão da pá… */
  playToolHit(fx: FxKind | null | undefined, material: SurfaceMaterial): void {
    if (!fx) return;
    const h = TOOL_SOUND[fx].hit;
    this.playLayers(h[material] ?? h.any ?? []);
  }
  /** Toca as camadas de uma receita, com a mesma variação aleatória de tom dos outros sons. */
  private playLayers(layers: readonly SoundLayer[]): void {
    if (!layers.length) return;
    this.safe((now) => {
      const j = 0.92 + Math.random() * 0.16;
      for (const l of layers) {
        const t = now + (l.at ?? 0);
        if (l.k === 'tone') this.tone(t, l.f0 * j, l.f1 * j, l.dur, l.type, l.vol, l.lp);
        else this.burst(t, l.dur, l.f * j, l.q, l.vol, l.type ?? 'bandpass', l.att ?? 0.003, l.to === undefined ? undefined : l.to * j);
      }
    });
  }

  /** Marcador de acerto (ADR 0189): estalo agudo curto; o crítico soa mais alto e o abate fecha com um tom grave. */
  playHitMark(crit: boolean, dead: boolean): void {
    this.safe((now) => {
      this.tone(now, crit ? 1500 : 1000, crit ? 1900 : 1200, 0.05, 'square', crit ? 0.16 : 0.1, 5000);
      if (dead) this.tone(now + 0.04, 260, 120, 0.16, 'triangle', 0.22);
    });
  }

  /** Disparo do arco (ADR 0190): estalo de corda e sopro da flecha. */
  playBowShot(): void {
    this.safe((now) => {
      this.tone(now, 320, 140, 0.07, 'triangle', 0.28);
      this.burst(now + 0.02, 0.16, 2400, 0.7, 0.18, 'bandpass', 0.005);
    });
  }

  /** Esquiva (ADR 0189): sopro curto. */
  playDash(): void {
    this.safe((now) => { this.burst(now, 0.18, 1800, 0.6, 0.25, 'bandpass', 0.01); });
  }

  /** Ferramenta quebrou (ADR 0067): estalo seco, estilhaços e um tom que cai. */
  playToolBreak(): void {
    this.safe((now) => {
      const j = 0.94 + Math.random() * 0.12;
      this.burst(now, 0.05, 3200 * j, 0.9, 0.26, 'highpass', 0.002);
      this.burst(now + 0.04, 0.16, 2400 * j, 1.2, 0.2, 'bandpass', 0.004);
      this.burst(now + 0.09, 0.12, 1700 * j, 1.4, 0.14, 'bandpass', 0.004);
      this.tone(now + 0.02, 520 * j, 150 * j, 0.22, 'triangle', 0.16);
    });
  }

  // ---- Passos por superfície ----
  playFootstep(material: SurfaceMaterial = 'rock'): void {
    this.safe((now) => {
      const j = 0.88 + Math.random() * 0.24;
      if (material === 'sand') {
        this.burst(now, 0.11, 1900 * j, 1.0, 0.16, 'bandpass', 0.02);
        this.tone(now, 70 * j, 38, 0.05, 'sine', 0.12);
      } else if (material === 'ice') {
        this.tone(now, 210 * j, 85, 0.04, 'triangle', 0.16);
        this.burst(now, 0.05, 3600 * j, 2.8, 0.13, 'highpass');
      } else {
        this.tone(now, 115 * j, 46, 0.045, 'triangle', 0.2);
        this.burst(now, 0.045, 950 * j, 1.6, 0.12);
      }
    });
  }

  // ---- Síntese ----
  private tone(start: number, f0: number, f1: number, duration: number, type: OscillatorType, volume: number, lowpass?: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + duration);
    g.gain.setValueAtTime(volume, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    if (lowpass) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpass, start);
      osc.connect(lp).connect(g).connect(this.master);
    } else osc.connect(g).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  }

  /** Rajada de ruído filtrado: sobe em `attack` s e decai exponencialmente, a partir de um ponto aleatório do ruído (nunca soa igual). */
  private burst(start: number, duration: number, freq: number, q: number, volume: number, type: BiquadFilterType = 'bandpass', attack = 0.003, freqTo?: number): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    filter.type = type;
    filter.frequency.setValueAtTime(freq, start);
    if (freqTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), start + duration);
    filter.Q.setValueAtTime(q, start);
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(volume, start + attack);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter).connect(g).connect(this.master);
    src.start(start, Math.random() * 0.5, duration + 0.02);
  }
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export const gameAudio = new GameSoundSynthesizer();
