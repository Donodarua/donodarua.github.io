// Classic "Dono da Rua" cards. Source: REGRAS.md, Anexo B.
import type { CardDefinition, DeckKind } from '../types';

const luck: CardDefinition[] = [
  { id: 'luck-01', text: 'Você achou uma nota esquecida no bolso da jaqueta. Receba 500.', effect: { type: 'receive', amount: 500 } },
  { id: 'luck-02', text: 'Seu vídeo do gato tocando pandeiro viralizou. Receba 1.000.', effect: { type: 'receive', amount: 1_000 } },
  { id: 'luck-03', text: 'Você ganhou o bolão da firma! Receba 1.500.', effect: { type: 'receive', amount: 1_500 } },
  { id: 'luck-04', text: 'A restituição do imposto caiu na conta. Receba 1.000.', effect: { type: 'receive', amount: 1_000 } },
  { id: 'luck-05', text: 'Hoje é seu aniversário! Receba 200 de cada jogador.', effect: { type: 'receiveFromEach', amount: 200 } },
  { id: 'luck-06', text: 'Você vendeu o sofá velho pela internet. Receba 500.', effect: { type: 'receive', amount: 500 } },
  {
    id: 'luck-07',
    text: 'Uma tia-avó que você nem conhecia deixou uma herança. Receba 2.000.',
    effect: { type: 'receive', amount: 2_000 },
  },
  {
    id: 'luck-08',
    text: 'Dia de pagamento! Avance até a Largada e receba 3.000 (com o bônus de parar nela).',
    effect: { type: 'advanceTo', space: 0 },
  },
  {
    id: 'luck-09',
    text: 'O trem chegou na hora certa. Avance até a estação de metrô mais próxima.',
    effect: { type: 'advanceToNearest', kind: 'transit' },
  },
  {
    id: 'luck-10',
    text: 'Um amigo rico te deu carona no conversível. Avance até a Avenida Diamante.',
    effect: { type: 'advanceTo', space: 37 },
  },
  { id: 'luck-11', text: 'Tem roda de samba hoje! Avance até o Largo do Chorinho.', effect: { type: 'advanceTo', space: 19 } },
  { id: 'luck-12', text: 'Você pegou um atalho pela praça. Avance 3 casas.', effect: { type: 'moveBy', steps: 3 } },
  { id: 'luck-13', text: 'O vizinho advogado te deve um favor. Saída livre da prisão: guarde esta carta.', effect: { type: 'jailFree' } },
  { id: 'luck-14', text: 'Você ganhou o prêmio de vizinho nota 10. Receba 1.000.', effect: { type: 'receive', amount: 1_000 } },
  { id: 'luck-15', text: 'O dinheiro de volta das compras do mês caiu na conta. Receba 300.', effect: { type: 'receive', amount: 300 } },
  { id: 'luck-16', text: 'Seu bolo de fubá ganhou o concurso do bairro. Receba 800.', effect: { type: 'receive', amount: 800 } },
  {
    id: 'luck-17',
    text: 'Um vizinho te ofereceu carona de patinete. Escolha: avance 2 casas ou receba 300 pela gentileza de recusar.',
    effect: {
      type: 'choice',
      options: [
        { label: 'Avançar 2 casas', effect: { type: 'moveBy', steps: 2 } },
        { label: 'Receber 300', effect: { type: 'receive', amount: 300 } },
      ],
    },
  },
  {
    id: 'luck-18',
    text: 'Você virou síndico do prédio! Cobre 300 do jogador mais perto, à sua frente.',
    effect: { type: 'collectFromAhead', amount: 300 },
  },
  {
    id: 'luck-19',
    text: 'Sua rua ganhou ciclovia nova e os imóveis valorizaram. Receba 100 por imóvel que você tiver.',
    effect: { type: 'receivePerProperty', amount: 100 },
  },
];

const setback: CardDefinition[] = [
  { id: 'setback-01', text: 'Multa por estacionar na calçada. Pague 300.', effect: { type: 'pay', amount: 300 } },
  { id: 'setback-02', text: 'O cano estourou no apartamento. Pague 1.000.', effect: { type: 'pay', amount: 1_000 } },
  { id: 'setback-03', text: 'Consulta de emergência no dentista. Pague 500.', effect: { type: 'pay', amount: 500 } },
  {
    id: 'setback-04',
    text: 'Fiscalização de obras na cidade. Pague 250 por casa e 1.000 por hotel que você tiver.',
    effect: { type: 'repairs', perHouse: 250, perHotel: 1_000 },
  },
  {
    id: 'setback-05',
    text: 'Taxa de manutenção dos imóveis. Pague 400 por casa e 1.150 por hotel que você tiver.',
    effect: { type: 'repairs', perHouse: 400, perHotel: 1_150 },
  },
  {
    id: 'setback-06',
    text: 'Você foi pego dançando no meio do trânsito. Vá para a prisão, sem passar pela Largada.',
    effect: { type: 'goToJail' },
  },
  { id: 'setback-07', text: 'Você esqueceu de pagar o condomínio. Pague 1.500.', effect: { type: 'pay', amount: 1_500 } },
  {
    id: 'setback-08',
    text: 'Você prometeu um churrasco para a turma. Pague 200 a cada jogador.',
    effect: { type: 'payEach', amount: 200 },
  },
  { id: 'setback-09', text: 'Você esqueceu a carteira em casa. Volte 3 casas.', effect: { type: 'moveBy', steps: -3 } },
  { id: 'setback-10', text: 'O celular caiu na privada. Pague 800.', effect: { type: 'pay', amount: 800 } },
  { id: 'setback-11', text: 'O seguro do carro venceu. Pague 1.200.', effect: { type: 'pay', amount: 1_200 } },
  { id: 'setback-12', text: 'Você pegou o ônibus errado. Avance até o Beco do Gato Preto.', effect: { type: 'advanceTo', space: 1 } },
  {
    id: 'setback-13',
    text: 'Seu primo é advogado e resolve tudo. Saída livre da prisão: guarde esta carta.',
    effect: { type: 'jailFree' },
  },
  { id: 'setback-14', text: 'Três assinaturas de streaming que você nem usa. Pague 300.', effect: { type: 'pay', amount: 300 } },
  { id: 'setback-15', text: 'O pneu da bicicleta furou. Pague 150.', effect: { type: 'pay', amount: 150 } },
  { id: 'setback-16', text: 'A mensalidade da academia que você nunca frequenta. Pague 400.', effect: { type: 'pay', amount: 400 } },
  {
    id: 'setback-17',
    text: 'O guarda te parou na blitz. Escolha: pague 500 de multa ou volte 3 casas para buscar o documento.',
    effect: {
      type: 'choice',
      options: [
        { label: 'Pagar 500', effect: { type: 'pay', amount: 500 } },
        { label: 'Voltar 3 casas', effect: { type: 'moveBy', steps: -3 } },
      ],
    },
  },
  {
    id: 'setback-18',
    text: 'Você bateu no carro da frente. Pague 300 ao jogador mais perto, à sua frente.',
    effect: { type: 'payToAhead', amount: 300 },
  },
  {
    id: 'setback-19',
    text: 'Chegou o carnê do imposto dos imóveis. Pague 100 por imóvel que você tiver.',
    effect: { type: 'payPerProperty', amount: 100 },
  },
];

export const CLASSIC_DECKS: Record<DeckKind, readonly CardDefinition[]> = { luck, setback };
