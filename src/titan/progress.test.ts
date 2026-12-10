import { describe, expect, it } from 'vitest';
import { awardCrop, awardFish, awardKill, awardOre, awardXp, gainXp, heroFromData, heroToData, KILL_XP, MAX_LEVEL, newHero, scaledXp, xpToNext, type HeroHolder } from './progress';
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
    expect(h.level).toBe(MAX_LEVEL); expect(h.xp).toBe(0); expect(h.points).toBe(MAX_LEVEL - 1);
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
    expect(s.hero.stats).toEqual({ kills: 1, ores: 1, crops: 1, fish: 1 });
    expect(s.heroFx.filter((e) => e.t === 'xp')).toHaveLength(4);
    expect(s.heroFx.some((e) => e.t === 'level')).toBe(false); // 39 XP < 60: ainda no nível 1
  });
  it('subir de nível gera o aviso de nível', () => {
    const s = holder();
    awardXp(s, { xp: 60, level: 1 }, 'teste');
    expect(s.heroFx).toEqual([{ t: 'xp', amount: 60, label: 'teste' }, { t: 'level', level: 2 }]);
  });
  it('ida e volta do save e validação de arquivo adulterado', () => {
    const h = newHero(); gainXp(h, 200); h.attrs.vigor = 1; h.points--; h.stats.kills = 7;
    const back = heroFromData(JSON.parse(JSON.stringify(heroToData(h))));
    expect(back).toEqual(h);
    expect(heroFromData(undefined)).toEqual(newHero());
    expect(heroFromData({ lv: 'x', xp: -5, at: 'a' })).toEqual(newHero());
    const bad = heroFromData({ lv: 2, xp: 9999, pt: 99, at: [20, 20, 20], st: [1, 2, 3, 4] }); // pontos e atributos acima do ganho
    expect(bad.level).toBe(2); expect(bad.xp).toBeLessThan(xpToNext(2)); expect(bad.points).toBeLessThanOrEqual(1);
    expect(bad.attrs.vigor + bad.attrs.forca + bad.attrs.destreza + bad.points).toBeLessThanOrEqual(1);
  });
});
