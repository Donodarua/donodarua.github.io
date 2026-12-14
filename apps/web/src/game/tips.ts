// First-game tips: short hints that show up once, at the moment they are useful.
import { debtsOf, getPhase, ownsWholeGroup, type GameState } from '@dono-da-rua/game-core';

export interface Tip {
  id: string;
  text: string;
}

export const TIPS = {
  welcome: 'Na sua vez, role os dados (ou aperte Espaço no computador). Toque numa casa do tabuleiro para ver o preço e o aluguel.',
  buy: 'Casa livre: compre pelo preço da tabela ou pague ao banco o aluguel base (5% do preço). Quem compra passa a cobrar aluguel.',
  group: 'Você tem um grupo de cor completo! O aluguel dobra, e em 🏠 Propriedades você já pode construir casas e hotel.',
  debt: 'Sem dinheiro para pagar? Em 🏠 Propriedades você vende construções, hipoteca ou vende ao banco. Também dá para leiloar ou negociar a dívida.',
  auction: 'Leilão: dê um lance maior que o atual ou passe. Quem passa sai do leilão. No fim, o dono aceita ou recusa o maior lance.',
  jail: 'Na prisão: tente tirar dados iguais, use uma carta de saída ou, depois de 2 rodadas, pague a fiança.',
  trade: 'Dica: em 🤝 Negociar você propõe trocas de dinheiro, imóveis e cartas com qualquer jogador, na sua vez.',
} as const;

export type TipId = keyof typeof TIPS;

/** The tip for this moment that was not seen yet, or null. */
export function nextTip(state: GameState, myId: string, seen: readonly string[]): Tip | null {
  if (state.status !== 'playing') return null;
  const me = state.players.find((p) => p.id === myId);
  if (!me || me.bankrupt) return null;
  const phase = getPhase(state);
  const myTurn = state.players[state.currentPlayer]?.id === myId;
  const fresh = (id: TipId): Tip | null => (seen.includes(id) ? null : { id, text: TIPS[id] });

  if (phase === 'debt' && debtsOf(state, myId) > 0) return fresh('debt');
  if (phase === 'auction' && state.auction && !state.auction.closed && state.auction.bidders.includes(myId)) return fresh('auction');
  if (phase === 'buyDecision' && myTurn) return fresh('buy');
  if (myTurn && me.inJail) return fresh('jail');
  const groups = new Set<string>();
  for (const space of state.ruleset.board.spaces) if (space.kind === 'property') groups.add(space.group);
  if ([...groups].some((g) => ownsWholeGroup(state, myId, g))) return fresh('group');
  if (myTurn && phase === 'awaitingRoll') return fresh('welcome');
  if (myTurn && phase === 'awaitingEndTurn' && state.round >= 3) return fresh('trade');
  return null;
}
