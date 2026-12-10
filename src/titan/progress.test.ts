import { describe, expect, it } from 'vitest';
import { applyHeroBonuses, ATTR_CAP, awardCraft, bonusOf, pointsAt, pointsEarned, spendPoint, awardCrop, awardFish, awardKill, awardOre, awardXp, gainXp, heroFromData, heroToData, KILL_XP, MAX_LEVEL, newHero, scaledXp, xpToNext, type HeroHolder } from './progress';
import { T } from './voxel';

const holder = (): HeroHolder => ({ hero: newHero(), heroFx: [] });

describe('progresso (ADR 0239)', () => {
  it('a curva cresce e fecha no nível máximo', () => {
    expect(xpToNext(1)).toBe(60);
    expect(xpToNext(29)).toBe(620);
    expect(xpToNext(MAX_LEVEL)).toBe(0);
    let total = 0; for (let l = 1; l < MAX_LEVEL; l++) total += xpToNext(l);
    expect(total).toBe(9860); // 1 → 30
  });
  it('sobe vários níveis de uma vez e dá 1 ponto por nível', () => {
    const h = newHero();
    const ups = gainXp(h, 60 + 80 + 5);
    expect(ups).toEqual([2, 3]);
    expect(h.level).toBe(3); expect(h.xp).toBe(5); expect(h.points).toBe(2);
  });
  it('para no nível 30 e não acumula XP', () => {
    const h = newHero();
    gainXp(h, 1e6);
    expect(h.level).toBe(MAX_LEVEL); expect(h.xp).toBe(0); expect(h.points).toBe(pointsEarned(MAX_LEVEL)); expect(pointsEarned(MAX_LEVEL)).toBe(29 + 6); // 1 por nível + 1 em cada marco (5, 10 … 30)
    expect(gainXp(h, 500)).toEqual([]); expect(h.xp).toBe(0);
    const s = holder(); s.hero = h;
    expect(awardKill(s, 'grunho', 'Grunho')).toBe(0); expect(h.stats.kills).toBe(1); // conta na ficha, sem XP
  });
  it('o XP cai quando o jogador passa muito do alvo, com piso', () => {
    const r = KILL_XP.grunho; // nível 5, 24 XP
    expect(scaledXp(r, 1)).toBe(24); expect(scaledXp(r, 7)).toBe(24);
    expect(scaledXp(r, 8)).toBeLessThan(24); expect(scaledXp(r, 8)).toBeGreaterThan(scaledXp(r, 12));
    expect(scaledXp(r, 30)).toBe(Math.ceil(24 * 0.1));
    expect(scaledXp({ xp: 1, level: 1 }, 30)).toBe(1); // nunca zera
  });
  it('as ações concedem XP, contam na ficha e avisam a interface', () => {
    const s = holder();
    expect(awardKill(s, 'cobra', 'Cobra')).toBe(8);
    expect(awardOre(s, T.DIAMOND_ORE, 'Minério de Diamante')).toBe(24);
    expect(awardOre(s, T.STONE, 'Pedregulho')).toBe(0); // bloco comum não rende
    expect(awardCrop(s, 'Trigo')).toBe(3);
    expect(awardFish(s, 'Peixe')).toBe(4);
    expect(s.hero.stats).toEqual({ kills: 1, ores: 1, crops: 1, fish: 1, crafts: 0 });
    expect(s.heroFx.filter((e) => e.t === 'xp')).toHaveLength(4);
    expect(s.heroFx.some((e) => e.t === 'level')).toBe(false); // 39 XP < 60: ainda no nível 1
  });
  it('subir de nível gera o aviso de nível', () => {
    const s = holder();
    awardXp(s, { xp: 60, level: 1 }, 'teste');
    expect(s.heroFx).toEqual([{ t: 'xp', amount: 60, label: 'teste' }, { t: 'level', level: 2 }]);
  });
  it('ida e volta do save e validação de arquivo adulterado', () => {
    const h = newHero(); gainXp(h, 200); h.attrs.vigor = 1; h.points--; h.crafted.add("x"); h.stats.kills = 7;
    const back = heroFromData(JSON.parse(JSON.stringify(heroToData(h))));
    expect(back).toEqual(h);
    expect(heroFromData(undefined)).toEqual(newHero());
    expect(heroFromData({ lv: 'x', xp: -5, at: 'a' })).toEqual(newHero());
    const bad = heroFromData({ lv: 2, xp: 9999, pt: 99, at: [20, 20, 20], st: [1, 2, 3, 4] }); // pontos e atributos acima do ganho
    expect(bad.level).toBe(2); expect(bad.xp).toBeLessThan(xpToNext(2)); expect(bad.points).toBeLessThanOrEqual(1);
    expect(bad.attrs.vigor + bad.attrs.forca + bad.attrs.destreza + bad.points).toBeLessThanOrEqual(1);
  });
  it('o marco dá 1 ponto a mais a cada 5 níveis', () => {
    expect(pointsAt(2)).toBe(1); expect(pointsAt(5)).toBe(2); expect(pointsAt(30)).toBe(2);
    const h = newHero(); gainXp(h, 60 + 80 + 100 + 120); // níveis 2, 3, 4, 5
    expect(h.level).toBe(5); expect(h.points).toBe(1 + 1 + 1 + 2);
  });
  it('gastar ponto: precisa de ponto, respeita o teto por atributo e dá o bônus da tabela', () => {
    const h = newHero();
    expect(spendPoint(h, 'vigor')).toBe(false);
    h.points = 40;
    for (let i = 0; i < ATTR_CAP; i++) expect(spendPoint(h, 'forca')).toBe(true);
    expect(spendPoint(h, 'forca')).toBe(false); expect(h.attrs.forca).toBe(ATTR_CAP); expect(h.points).toBe(30);
    spendPoint(h, 'vigor'); spendPoint(h, 'vigor'); spendPoint(h, 'destreza');
    const b = bonusOf(h);
    expect(b.maxHealth).toBe(2); expect(b.damageMult).toBeCloseTo(1.2); expect(b.breakMult).toBeCloseTo(1.2); expect(b.speedMult).toBeCloseTo(1.01); expect(b.dashMult).toBeCloseTo(0.95);
    expect(bonusOf(newHero())).toEqual({ maxHealth: 0, damageMult: 1, breakMult: 1, speedMult: 1, dashMult: 1, oreBreakMult: 1, cropExtraChance: 0, fishWaitMult: 1 });
  });
  it('Vigor sobe a vida máxima da sessão sem encher a vida', () => {
    const s = { hero: newHero(), vitals: { maxHealth: 20, health: 15 } };
    s.hero.attrs.vigor = 4; applyHeroBonuses(s);
    expect(s.vitals.maxHealth).toBe(24); expect(s.vitals.health).toBe(15);
    s.hero.attrs.vigor = 0; applyHeroBonuses(s); s.vitals.health = 24; applyHeroBonuses(s);
    expect(s.vitals.maxHealth).toBe(20); expect(s.vitals.health).toBe(20);
  });
  it('a primeira fabricação de cada receita rende XP; repetir não', () => {
    const s = holder();
    expect(awardCraft(s, 'mesa', 'Mesa')).toBe(5); expect(awardCraft(s, 'mesa', 'Mesa')).toBe(0);
    expect(awardCraft(s, 'tocha', 'Tocha')).toBe(5);
    expect(s.hero.stats.crafts).toBe(2); expect([...s.hero.crafted]).toEqual(['mesa', 'tocha']);
    expect(heroFromData(JSON.parse(JSON.stringify(heroToData(s.hero)))).crafted).toEqual(new Set(['mesa', 'tocha']));
  });
});

describe('profissões e títulos (ADR 0242)', () => {
  it('título por contagem, falta para o próximo e aviso ao subir', async () => {
    const m = await import('./progress');
    expect(m.titleOf('ores', 0)).toBe('Garimpeiro'); expect(m.titleOf('ores', 10)).toBe('Minerador'); expect(m.titleOf('ores', 9999)).toBe('Senhor da Rocha');
    expect(m.toNextRank('ores', 4)).toBe(6); expect(m.toNextRank('ores', 300)).toBe(0); expect(m.titleOf('crafts', 5)).toBe('');
    const s = { hero: m.newHero(), heroFx: [] as import('./progress').HeroEvent[] };
    for (let i = 0; i < 10; i++) m.awardOre(s, T.COAL_ORE, 'x');
    const t = s.heroFx.filter((e) => e.t === 'title');
    expect(t).toEqual([{ t: 'title', label: 'Minerador' }]);
    expect(m.heroEventsFromWire([{ t: 'title', label: 'Minerador' }, { t: 'title', label: '' }])).toEqual([{ t: 'title', label: 'Minerador' }]);
  });
});

describe('bônus de profissão (ADR 0243)', () => {
  it('sobem com o título, sem bônus no primeiro e com teto no último', async () => {
    const m = await import('./progress');
    const h = m.newHero(); let b = m.bonusOf(h);
    expect([b.oreBreakMult, b.cropExtraChance, b.fishWaitMult, b.damageMult]).toEqual([1, 0, 1, 1]);
    h.stats = { kills: 999, ores: 999, crops: 999, fish: 999, crafts: 0 }; b = m.bonusOf(h);
    expect(b.oreBreakMult).toBeCloseTo(1.08); expect(b.cropExtraChance).toBeCloseTo(0.2); expect(b.fishWaitMult).toBeCloseTo(0.88); expect(b.damageMult).toBeCloseTo(1.04);
  });
  it('a espera da pesca encolhe pelo multiplicador', async () => {
    const { newBobber } = await import('./fishing');
    expect(newBobber(0, 0, 0, () => 0.5, 0.88).t).toBeCloseTo(newBobber(0, 0, 0, () => 0.5).t * 0.88);
  });
});
