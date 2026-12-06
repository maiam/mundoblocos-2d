import { describe, expect, it } from 'vitest';
import { COSTA_GENERATOR_VERSION } from '../../titan/orvalis/generator';
import { TitanRoom } from './room';

/** Arquivo antigo da sala 102 sobe para a Costa atual sem perder o que foi editado (ADR 0160). */
describe('Migração da sala 102', () => {
  it('sobe da v102 para a atual, mantém as edições, dá GOAP aos NPCs e completa a criação', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
    const x = 0, z = 0, y = 90;
    r.world.volume.set(x, y, z, 1); // uma edição do jogador
    const snap = r.snapshot();
    const data = (snap.header as unknown as { fauna?: Array<{ k: string }> });
    const old = { ...snap, header: { ...snap.header, generatorVersion: 102, fauna: (data.fauna ?? []).filter((f) => f.k !== 'galinha') } };
    const r2 = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
    expect(r2.restore(old as typeof snap)).toBe(true);
    expect(r2.world.volume.gen.version).toBe(COSTA_GENERATOR_VERSION);
    expect(r2.world.volume.get(x, y, z)).toBe(1);
    const [bento, amelia] = r2.world.npcs; expect(bento.farm).toBeTruthy(); expect(amelia.feed).toBeTruthy();
    expect(r2.world.fauna.filter((f) => f.kind === 'galinha').length).toBeGreaterThanOrEqual(2);
    expect(r2.snapshot().header.generatorVersion).toBe(COSTA_GENERATOR_VERSION); // o próximo salvamento já grava a versão nova
  }, 30000);
});
