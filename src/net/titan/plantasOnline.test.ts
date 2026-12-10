import { describe, expect, it } from 'vitest';
import { cropKey } from '../../titan/crops';
import { cropsFromData, cropsToData } from '../../titan/session';
import { T } from '../../titan/voxel';
import { TitanClient } from './client';
import { TitanLoopbackServer } from './loopback';
import { TITAN_CROPS_EVERY, TitanRoom } from './room';
import { TITAN_PROTOCOL_VERSION, type TitanServerMessage } from './protocol';

/** As plantas da sala mudam ao vivo para todos (ADR 0161, protocolo 12). */
const hello = (name: string) => ({ t: 'hello' as const, v: TITAN_PROTOCOL_VERSION, name, room: 102 });
const room = () => new TitanRoom(102, 'Orvalis 1', 128064, () => 0.5, 'orvalis', 'costa');
type Out = Array<{ to: number | 'all'; msg: TitanServerMessage }>;
const crops = (o: Out): Array<Extract<TitanServerMessage, { t: 'crops' }>> => o.filter((x) => x.msg.t === 'crops').map((x) => x.msg as Extract<TitanServerMessage, { t: 'crops' }>);

describe('plantas ao vivo na sala (ADR 0161)', () => {
  it('o protocolo é o 15; a primeira conferência só guarda a assinatura (quem entrou recebeu as plantas no welcome)', () => {
    expect(TITAN_PROTOCOL_VERSION).toBe(21);
    const r = room(); r.join(hello('Ana'));
    expect(crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out)).toHaveLength(0);
    expect(crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out)).toHaveLength(0); // nada mudou
  }, 30000);

  it('planta posta, crescida ou colhida chega a todos, uma vez por mudança, no formato do cabeçalho', () => {
    const r = room(); r.join(hello('Ana')); r.tick(TITAN_CROPS_EVERY + 0.01);
    const w = r.world, [x, y, z] = [3, 71, 14];
    w.volume.set(x, y - 1, z, T.FARMLAND_WET); w.volume.set(x, y, z, T.AIR);
    w.crops.set(cropKey(x, y, z), { x, y, z, age: 0, species: 'trigo' });
    let sent = crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out);
    expect(sent).toHaveLength(1); expect(sent[0].data).toEqual(cropsToData(w.crops)); expect(sent[0].data[cropKey(x, y, z)]).toEqual({ s: 'trigo', a: 0 });
    expect(crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out)).toHaveLength(0); // sem mudança, sem mensagem
    w.crops.get(cropKey(x, y, z))!.age = 3; // crescer
    sent = crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out); expect(sent).toHaveLength(1); expect(sent[0].data[cropKey(x, y, z)]).toEqual({ s: 'trigo', a: 3 });
    w.crops.delete(cropKey(x, y, z)); // colher
    sent = crops(r.tick(TITAN_CROPS_EVERY + 0.01) as Out); expect(sent).toHaveLength(1); expect(sent[0].data[cropKey(x, y, z)]).toBeUndefined(); expect(sent[0].data).toEqual(cropsToData(w.crops)); // a horta inicial da aldeia segue lá
  }, 30000);

  it('quem recebe lê com a validação do arquivo: planta sem solo ou com idade fora do limite é descartada', () => {
    const r = room(), w = r.world, [x, y, z] = [3, 71, 14];
    w.volume.set(x, y - 1, z, T.FARMLAND_WET); w.volume.set(x, y, z, T.AIR);
    const ok = cropsFromData({ [cropKey(x, y, z)]: { s: 'trigo', a: 2 } }, w.volume);
    expect([...ok.values()]).toEqual([{ x, y, z, age: 2, species: 'trigo' }]);
    expect(cropsFromData({ [cropKey(x, y, z)]: { s: 'trigo', a: 99 }, [cropKey(9, 71, 9)]: { s: 'trigo', a: 1 }, lixo: 5 }, w.volume).size).toBe(0);
    expect(cropsFromData(null, w.volume).size).toBe(0);
  }, 30000);

  it('o aparelho refaz as plantas da sessão local quando a sala as muda, e avisa a tela', async () => {
    const srv = new TitanLoopbackServer(() => 0.5), r = srv.rooms.get(102)!, w = r.world, [x, y, z] = [3, 71, 14];
    w.volume.set(x, y - 1, z, T.FARMLAND_WET); w.volume.set(x, y, z, T.AIR);
    const c = new TitanClient(srv.connect()); let onWorld = 0; c.events.onWorld = () => { onWorld++; };
    await c.connect('Ana', 102);
    srv.tick(TITAN_CROPS_EVERY + 0.01); // a primeira conferência só guarda a assinatura
    expect(c.session.crops.has(cropKey(x, y, z))).toBe(false); const antes = onWorld;
    w.crops.set(cropKey(x, y, z), { x, y, z, age: 2, species: 'trigo' });
    srv.tick(TITAN_CROPS_EVERY + 0.01); for (let i = 0; i < 6; i++) await Promise.resolve();
    expect(c.session.crops.get(cropKey(x, y, z))).toEqual({ x, y, z, age: 2, species: 'trigo' }); expect(onWorld).toBeGreaterThan(antes);
    w.crops.delete(cropKey(x, y, z)); srv.tick(TITAN_CROPS_EVERY + 0.01); for (let i = 0; i < 6; i++) await Promise.resolve();
    expect(c.session.crops.has(cropKey(x, y, z))).toBe(false);
  }, 30000);
});
