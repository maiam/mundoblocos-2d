import { describe, expect, it } from 'vitest';
import { TitanRoom } from '../../net/titan/room';
import { woodStairId, isBed, isCraftingTable, isFurnace, isFence, isSlabBottom, isStair, T, bedFootId, bedHeadId, fenceId, furnaceId } from '../voxel';
import { COSTA_GENERATOR_VERSION, CostaGenerator, orvalisGeneratorFor } from './generator';

/** Mobília das casas (ADR 0156): camas, mesas (cerca + laje), cadeiras (degraus), Mesa de Carpintaria e Fornalha. */
describe('mobília das casas da aldeia (ADR 0156)', () => {
  const gen = new CostaGenerator(128064), v103 = new CostaGenerator(128064, 103), v102 = new CostaGenerator(128064, 102);

  it('v104: Casa 1 com 2 camas, fornalha, mesa com 3 cadeiras; Casa 3 com cama, Mesa de Carpintaria e mesa; Casa 2 com mesa entre as camas', () => {
    expect(COSTA_GENERATOR_VERSION).toBe(114);
    expect(isFurnace(gen.blockAt(-11, 71, 23))).toBe(true); expect(gen.blockAt(-11, 71, 23)).toBe(furnaceId(0, false));
    expect(gen.blockAt(-11, 71, 28)).toBe(bedFootId(0, 0)); expect(gen.blockAt(-11, 71, 29)).toBe(bedHeadId(0, 0)); expect(gen.blockAt(-9, 71, 28)).toBe(bedFootId(0, 1)); expect(gen.blockAt(-9, 71, 29)).toBe(bedHeadId(0, 1));
    for (const [x, z] of [[-6, 26], [0, 26], [16, 8]]) { expect(gen.blockAt(x, 71, z)).toBe(fenceId(0, 0)); expect(isFence(gen.blockAt(x, 71, z))).toBe(true); expect(isSlabBottom(gen.blockAt(x, 72, z))).toBe(true); expect(gen.blockAt(x, 72, z)).toBe(T.SLAB_OAK); }
    for (const [x, z, t] of [[-7, 26, 1], [-5, 26, 3], [-6, 25, 0], [0, 25, 0], [0, 27, 2], [15, 8, 1], [16, 7, 0], [17, 8, 3]]) { const id = gen.blockAt(x, 71, z); expect(isStair(id)).toBe(true); expect(id).toBe(woodStairId(0, t)); }
    expect(isCraftingTable(gen.blockAt(17, 71, 10))).toBe(true); expect(isBed(gen.blockAt(13, 71, 7))).toBe(true); expect(isBed(gen.blockAt(13, 71, 6))).toBe(true);
    // as camas dos NPCs seguem onde estavam; o Celeiro fica vazio
    expect(gen.blockAt(0, 71, 29)).toBe(bedFootId(2, 0)); expect(gen.blockAt(0, 71, 23)).toBe(bedFootId(0, 1));
    for (let x = 22; x <= 26; x++) for (let z = 7; z <= 10; z++) for (const y of [71, 72]) expect(gen.blockAt(x, y, z)).toBe(T.AIR);
  });

  it('o vão da porta e o caminho dos NPCs até as camas ficam livres', () => {
    for (const [x, z] of [[2, 26], [2, 27], [2, 25], [2, 24], [1, 24], [1, 28], [2, 28], [1, 23], [-8, 23], [-8, 24], [13, 8], [14, 8]]) for (const y of [71, 72]) expect(gen.blockAt(x, y, z), `${x},${y},${z}`).toBe(T.AIR);
  });

  it('v103 e v102 não ganham a mobília nova (só a v103 tem as camas dos NPCs)', () => {
    expect(v103.blockAt(-11, 71, 23)).toBe(T.AIR); expect(v103.blockAt(0, 71, 26)).toBe(T.AIR); expect(v103.blockAt(0, 71, 29)).toBe(bedFootId(2, 0));
    expect(v102.blockAt(0, 71, 26)).toBe(T.AIR); expect(v102.blockAt(0, 71, 29)).toBe(T.AIR);
    expect(orvalisGeneratorFor(1, 103)?.version).toBe(103); expect(orvalisGeneratorFor(1, 104)?.version).toBe(104);
  });

  it('a sala 102 abre o arquivo da v103 (e da v102) e recusa o da v101', () => {
    const r = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'), snap = r.snapshot();
    for (const v of [103, 102]) { const r2 = new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa'); expect(r2.restore({ ...snap, header: { ...snap.header, generatorVersion: v } })).toBe(true); expect(r2.world.volume.gen.version).toBe(COSTA_GENERATOR_VERSION); }
    expect(new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa').restore({ ...snap, header: { ...snap.header, generatorVersion: 101 } })).toBe(false);
  }, 30000); // a sala em memória simula centenas de passos: sob a carga da Verificação passava de 5 s
});
