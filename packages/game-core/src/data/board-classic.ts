// Classic "Dono da Rua" board. Source: REGRAS.md, Anexo A.
import type { BoardDefinition, Space } from '../types';

function property(
  name: string,
  group: string,
  price: number,
  rents: [number, number, number, number, number, number],
  buildCost: number,
): Space {
  return { kind: 'property', name, group, price, rents, buildCost };
}

const spaces: Space[] = [
  { kind: 'start', name: 'Largada' },
  property('Beco do Gato Preto', 'marrom', 600, [20, 100, 300, 900, 1_600, 2_500], 500),
  { kind: 'card', name: 'Revés', deck: 'setback' },
  property('Viela da Goteira', 'marrom', 600, [40, 200, 600, 1_800, 3_200, 4_500], 500),
  { kind: 'tax', name: 'Imposto de Renda', amount: 2_000 },
  { kind: 'transit', name: 'Metrô Linha Norte', price: 2_000 },
  property('Rua do Varal', 'azul-claro', 1_000, [60, 300, 900, 2_700, 4_000, 5_500], 500),
  { kind: 'card', name: 'Sorte', deck: 'luck' },
  property('Travessa da Fofoca', 'azul-claro', 1_000, [60, 300, 900, 2_700, 4_000, 5_500], 500),
  property('Ladeira do Tropeço', 'azul-claro', 1_200, [80, 400, 1_000, 3_000, 4_500, 6_000], 500),
  { kind: 'jail', name: 'Prisão / Só Visitando' },
  property('Rua da Feira Livre', 'rosa', 1_400, [100, 500, 1_500, 4_500, 6_250, 7_500], 1_000),
  { kind: 'utility', name: 'Companhia Força e Luz', price: 1_500 },
  property('Largo do Pastel', 'rosa', 1_400, [100, 500, 1_500, 4_500, 6_250, 7_500], 1_000),
  property('Avenida do Camelô', 'rosa', 1_600, [120, 600, 1_800, 5_000, 7_000, 9_000], 1_000),
  { kind: 'transit', name: 'Metrô Linha Leste', price: 2_000 },
  property('Praça do Coreto', 'laranja', 1_800, [140, 700, 2_000, 5_500, 7_500, 9_500], 1_000),
  { kind: 'card', name: 'Revés', deck: 'setback' },
  property('Rua dos Boêmios', 'laranja', 1_800, [140, 700, 2_000, 5_500, 7_500, 9_500], 1_000),
  property('Largo do Chorinho', 'laranja', 2_000, [160, 800, 2_200, 6_000, 8_000, 10_000], 1_000),
  { kind: 'freeParking', name: 'Parada Livre' },
  property('Avenida dos Ipês', 'vermelho', 2_200, [180, 900, 2_500, 7_000, 8_750, 10_500], 1_500),
  { kind: 'card', name: 'Sorte', deck: 'luck' },
  property('Rua do Cinema', 'vermelho', 2_200, [180, 900, 2_500, 7_000, 8_750, 10_500], 1_500),
  property('Praça da Catedral', 'vermelho', 2_400, [200, 1_000, 3_000, 7_500, 9_250, 11_000], 1_500),
  { kind: 'transit', name: 'Metrô Linha Sul', price: 2_000 },
  property('Rua das Galerias', 'amarelo', 2_600, [220, 1_100, 3_300, 8_000, 9_750, 11_500], 1_500),
  property('Boulevard do Café', 'amarelo', 2_600, [220, 1_100, 3_300, 8_000, 9_750, 11_500], 1_500),
  { kind: 'utility', name: 'Companhia Águas da Cidade', price: 1_500 },
  property('Alameda dos Arquitetos', 'amarelo', 2_800, [240, 1_200, 3_600, 8_500, 10_250, 12_000], 1_500),
  { kind: 'goToJail', name: 'Vá para a Prisão' },
  property('Avenida Beira-Mar', 'verde', 3_000, [260, 1_300, 3_900, 9_000, 11_000, 12_750], 2_000),
  property('Alameda das Palmeiras', 'verde', 3_000, [260, 1_300, 3_900, 9_000, 11_000, 12_750], 2_000),
  { kind: 'card', name: 'Revés', deck: 'setback' },
  property('Morro do Mirante', 'verde', 3_200, [280, 1_500, 4_500, 10_000, 12_000, 14_000], 2_000),
  { kind: 'transit', name: 'Metrô Linha Oeste', price: 2_000 },
  { kind: 'card', name: 'Sorte', deck: 'luck' },
  property('Avenida Diamante', 'azul-escuro', 3_500, [350, 1_750, 5_000, 11_000, 13_000, 15_000], 2_000),
  { kind: 'tax', name: 'Taxa de Luxo', amount: 1_000 },
  property('Ilha dos Magnatas', 'azul-escuro', 4_000, [500, 2_000, 6_000, 14_000, 17_000, 20_000], 2_000),
];

export const CLASSIC_BOARD: BoardDefinition = {
  spaces,
  transitRents: [250, 500, 1_000, 2_000],
  utilityMultipliers: [40, 100],
};
