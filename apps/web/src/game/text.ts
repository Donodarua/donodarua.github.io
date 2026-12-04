// Portuguese text for game events and phases.
import type { EndReason, GameEvent, GameState, Phase } from '@dono-da-rua/game-core';

export const money = (value: number) => `D$ ${value.toLocaleString('pt-BR')}`;

export function spaceName(state: GameState, index: number): string {
  return state.ruleset.board.spaces[index]?.name ?? `casa ${index}`;
}

export function playerName(state: GameState, id: string | null): string {
  if (id === null) return 'o banco';
  return state.players.find((p) => p.id === id)?.name ?? '?';
}

export const PHASE_LABEL: Record<Phase, string> = {
  gameOver: 'Fim de jogo',
  debt: 'Acertando dívidas',
  auction: 'Leilão',
  trade: 'Negociação',
  buyDecision: 'Decidindo a compra',
  awaitingRoll: 'Hora de rolar os dados',
  awaitingEndTurn: 'Fim da vez',
};

export const END_REASON: Record<EndReason, string> = {
  lastStanding: 'Todos os outros faliram.',
  shortMode: 'Acabaram as rodadas do modo curto: venceu o maior patrimônio.',
  overtime: 'Fim da Hora Extra: venceu o maior patrimônio.',
};

const REASON: Record<string, string> = {
  rent: 'de aluguel',
  tax: 'de imposto',
  card: 'pela carta',
  jailFine: 'de fiança',
  purchase: 'na compra',
  auction: 'no leilão',
  build: 'na construção',
  unmortgage: 'para desfazer a hipoteca',
  interest: 'de juros',
  debt: 'da dívida',
};

export function describeEvent(state: GameState, event: GameEvent): string {
  const name = (id: string | null) => playerName(state, id);
  switch (event.type) {
    case 'diceRolled':
      return `🎲 ${name(event.playerId)} tirou ${event.dice[0]} e ${event.dice[1]}.`;
    case 'moved':
      return `${name(event.playerId)} foi para ${spaceName(state, event.to)}.`;
    case 'passedStart':
      return `${name(event.playerId)} passou pela Largada e recebeu ${money(event.amount)}.`;
    case 'wentToJail':
      return `🚔 ${name(event.playerId)} foi para a prisão.`;
    case 'leftJail':
      return `${name(event.playerId)} saiu da prisão.`;
    case 'paid':
      return `${name(event.from)} pagou ${money(event.amount)} ${REASON[event.reason] ?? ''} ${
        event.to === null ? 'ao banco' : `a ${name(event.to)}`
      }.`;
    case 'received':
      return `${name(event.playerId)} recebeu ${money(event.amount)}.`;
    case 'debtCreated':
      return `⚠️ ${name(event.debtor)} está devendo ${money(event.amount)} a ${name(event.creditor)}.`;
    case 'cardDrawn': {
      const card = state.ruleset.decks[event.deck].find((c) => c.id === event.cardId);
      return `🃏 ${event.deck === 'luck' ? 'Sorte' : 'Revés'}: ${card?.text ?? ''}`;
    }
    case 'propertyBought':
      return `🏠 ${name(event.playerId)} comprou ${spaceName(state, event.space)} por ${money(event.price)}.`;
    case 'soldToBank':
      return `🏦 ${name(event.playerId)} vendeu ${spaceName(state, event.space)} ao banco por ${money(event.amount)}.`;
    case 'auctionStarted':
      return `🔨 ${name(event.seller)} leiloa ${spaceName(state, event.space)} (lance mínimo ${money(event.minBid)}).`;
    case 'biddingEnded':
      return `🔨 Lances encerrados: ${name(event.highBidder)} ofereceu ${money(event.amount)}.`;
    case 'bidPlaced':
      return `${name(event.playerId)} deu lance de ${money(event.amount)}.`;
    case 'bidPassed':
      return `${name(event.playerId)} desistiu do leilão.`;
    case 'auctionEnded':
      return event.winner
        ? `🔨 ${name(event.winner)} comprou ${spaceName(state, event.space)} de ${name(event.seller)} por ${money(event.amount)}.`
        : `🔨 ${spaceName(state, event.space)} continua com ${name(event.seller)}.`;
    case 'built':
      return `🏗️ ${name(event.playerId)} construiu em ${spaceName(state, event.space)} (nível ${event.level}).`;
    case 'buildingSold':
      return `${name(event.playerId)} vendeu uma construção em ${spaceName(state, event.space)}.`;
    case 'mortgaged':
      return `${name(event.playerId)} hipotecou ${spaceName(state, event.space)}.`;
    case 'unmortgaged':
      return `${name(event.playerId)} desfez a hipoteca de ${spaceName(state, event.space)}.`;
    case 'bankrupt':
      return `💥 ${name(event.playerId)} faliu.`;
    case 'tradeProposed':
      return `🤝 ${name(event.from)} fez uma proposta a ${name(event.to)}.`;
    case 'tradeAccepted':
      return `🤝 Negócio fechado entre ${name(event.from)} e ${name(event.to)}.`;
    case 'tradeRejected':
      return `${name(event.to)} recusou a proposta.`;
    case 'tradeCancelled':
      return `${name(event.from)} cancelou a proposta.`;
    case 'turnStarted':
      return `▶️ Vez de ${name(event.playerId)} (rodada ${event.round}).`;
    case 'overtimeProposed':
      return `⏱️ ${name(event.playerId)} propôs a Hora Extra.`;
    case 'overtimeVoted':
      return `${name(event.playerId)} ${event.accept ? 'aceitou' : 'recusou'} a Hora Extra.`;
    case 'overtimeStarted':
      return `⏱️ Hora Extra! Prejuízos multiplicados até a rodada ${event.endsAtRound}.`;
    case 'overtimeRejected':
      return `A Hora Extra foi recusada.`;
    case 'gameOver':
      return `🏆 Fim de jogo! Vitória de ${event.winners.map(name).join(' e ')}.`;
  }
}
