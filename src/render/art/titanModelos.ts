// Modelos 3D só do Titã (ADR 0163): este módulo é um import dinâmico (`import('./art/titanModelos')`) feito só com `?mundo=titan`, para o Orvalis não baixar ~2 MB de JSON.
import type { TitaModels } from './titan';
import lantern from '../../assets/titan-lantern.json';
import escada from '../../assets/titan-escada.json';
import cama from '../../assets/titan-cama.json';
import braseiro from '../../assets/titan-braseiro.json';
import braseiroAceso from '../../assets/titan-braseiro-aceso.json';
import bauTampa from '../../assets/titan-bau-tampa.json';
import painel from '../../assets/titan-painel.json';
import nozPlanta from '../../assets/titan-noz-planta.json';
import nozFrutos from '../../assets/titan-noz-frutos.json';
import farejador from '../../assets/titan-farejador.json';
export const titaModels = { lantern, escada, cama, braseiro, braseiroAceso, bauTampa, painel, nozPlanta, nozFrutos, farejador } as unknown as TitaModels;
