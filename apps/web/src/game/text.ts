// Portuguese text for game events and phases.
import type { CityEvent, EndReason, GameEvent, GameState, Phase, TradeAssets } from '@dono-da-rua/game-core';
import { GROUP_LABELS } from './board-style';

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
  cardChoice: 'Escolhendo a opção da carta',
  buyDecision: 'Decidindo a compra',
  awaitingRoll: 'Hora de rolar os dados',
  awaitingEndTurn: 'Fim da vez',
};

export const END_REASON: Record<EndReason, string> = {
  lastStanding: 'Todos os outros faliram.',
  shortMode: 'Acabaram as rodadas do modo curto: venceu o maior patrimônio.',
  overtime: 'Fim da Hora Extra: venceu o maior patrimônio.',
};

const PAID_REASON: Record<string, string> = {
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

const RECEIVED_REASON: Record<string, string> = {
  card: 'pela carta',
  freeParking: 'na Parada Livre',
  mortgage: 'da hipoteca',
  buildingSold: 'pela construção vendida',
  bankSale: 'pela venda ao banco',
};

/** Money coming in is a gain (green); money going out, or a setback, is a loss (red). */
export type Tone = 'gain' | 'loss';
export type EventPart = string | { text: string; tone: Tone };

const gain = (text: string): EventPart => ({ text, tone: 'gain' });
const loss = (text: string): EventPart => ({ text, tone: 'loss' });

/** The event as text pieces, some of them colored. */
export function describeEventParts(state: GameState, event: GameEvent): EventPart[] {
  const name = (id: string | null) => playerName(state, id);
  switch (event.type) {
    case 'diceRolled':
      return [`${name(event.playerId)} tirou ${event.dice[0]} e ${event.dice[1]}.`];
    case 'moved':
      return [`${name(event.playerId)} foi para ${spaceName(state, event.to)}.`];
    case 'passedStart':
      return event.bonus
        ? [gain(`${name(event.playerId)} parou na Largada e recebeu ${money(event.amount)} (bônus de ${money(event.bonus)}).`)]
        : [gain(`${name(event.playerId)} passou pela Largada e recebeu ${money(event.amount)}.`)];
    case 'wentToJail':
      return [loss(`${name(event.playerId)} foi para a prisão.`)];
    case 'leftJail':
      return [`${name(event.playerId)} saiu da prisão.`];
    case 'paid': {
      const reason = PAID_REASON[event.reason];
      const paid = loss(`${name(event.from)} pagou ${money(event.amount)}`);
      const middle = reason ? ` ${reason} ` : ' ';
      return event.to === null ? [paid, `${middle}ao banco.`] : [paid, `${middle}a `, gain(name(event.to)), '.'];
    }
    case 'received': {
      const reason = RECEIVED_REASON[event.reason];
      return [gain(`${name(event.playerId)} recebeu ${money(event.amount)}${reason ? ` ${reason}` : ''}.`)];
    }
    case 'debtCreated':
      return [loss(`${name(event.debtor)} está devendo ${money(event.amount)}`), ` a ${name(event.creditor)}.`];
    case 'cardDrawn': {
      const card = state.ruleset.decks[event.deck].find((c) => c.id === event.cardId);
      return [event.deck === 'luck' ? gain('Sorte:') : loss('Revés:'), ` ${card?.text ?? ''}`];
    }
    case 'propertyBought':
      return [`${name(event.playerId)} comprou ${spaceName(state, event.space)} por ${money(event.price)}.`];
    case 'soldToBank':
      return [`${name(event.playerId)} vendeu ${spaceName(state, event.space)} ao banco por ${money(event.amount)}.`];
    case 'auctionStarted':
      return [`${name(event.seller)} leiloa ${spaceName(state, event.space)} (lance mínimo ${money(event.minBid)}).`];
    case 'biddingEnded':
      return [`Lances encerrados: ${name(event.highBidder)} ofereceu ${money(event.amount)}.`];
    case 'bidPlaced':
      return [`${name(event.playerId)} deu lance de ${money(event.amount)}.`];
    case 'bidPassed':
      return [`${name(event.playerId)} desistiu do leilão.`];
    case 'auctionEnded':
      return event.winner
        ? [`${name(event.winner)} comprou ${spaceName(state, event.space)} de ${name(event.seller)} por ${money(event.amount)}.`]
        : [`${spaceName(state, event.space)} continua com ${name(event.seller)}.`];
    case 'built':
      return [`${name(event.playerId)} construiu em ${spaceName(state, event.space)} (nível ${event.level}).`];
    case 'buildingSold':
      return [`${name(event.playerId)} vendeu uma construção em ${spaceName(state, event.space)}.`];
    case 'mortgaged':
      return [`${name(event.playerId)} hipotecou ${spaceName(state, event.space)}.`];
    case 'unmortgaged':
      return [`${name(event.playerId)} desfez a hipoteca de ${spaceName(state, event.space)}.`];
    case 'bankrupt':
      return [loss(`${name(event.playerId)} faliu.`)];
    case 'tradeProposed':
      return [`${name(event.from)} fez uma proposta a ${name(event.to)}.`];
    case 'tradeAccepted':
      return [`Negócio fechado entre ${name(event.from)} e ${name(event.to)}.`];
    case 'tradeRejected':
      return [`${name(event.to)} recusou a proposta.`];
    case 'tradeCancelled':
      return [`${name(event.from)} cancelou a proposta.`];
    case 'debtForgiven':
      return [gain(`${name(event.creditor)} abateu ${money(event.amount)} da dívida de ${name(event.debtor)}.`)];
    case 'turnStarted':
      return [`Vez de ${name(event.playerId)} (rodada ${event.round}).`];
    case 'overtimeProposed':
      return [`${name(event.playerId)} propôs a Hora Extra.`];
    case 'overtimeVoted':
      return [`${name(event.playerId)} ${event.accept ? 'aceitou' : 'recusou'} a Hora Extra.`];
    case 'overtimeStarted':
      return [`Hora Extra! Prejuízos multiplicados até a rodada ${event.endsAtRound}.`];
    case 'overtimeRejected':
      return ['A Hora Extra foi recusada.'];
    case 'gameOver':
      return ['Fim de jogo! Vitória de ', gain(event.winners.map(name).join(' e ')), '.'];
    case 'cardChoice': {
      const card = [...state.ruleset.decks.luck, ...state.ruleset.decks.setback].find((c) => c.id === event.cardId);
      const label = card?.effect.type === 'choice' ? card.effect.options[event.option].label : `opção ${event.option + 1}`;
      return [`${name(event.playerId)} escolheu: ${label.toLowerCase()}.`];
    }
    case 'cityEventStarted':
      return [`Evento da cidade — ${cityEventTitle(event.event)}: ${cityEventText(event.event)}`];
    case 'cityEventEnded':
      return [`Acabou o evento da cidade: ${cityEventTitle(event.event)}.`];
  }
}

/** Short name of a city event (REGRAS.md 18). */
export function cityEventTitle(event: CityEvent): string {
  switch (event.id) {
    case 'festival':
      return 'Festival no bairro';
    case 'metroStrike':
      return 'Greve do metrô';
    case 'blackout':
      return 'Apagão na cidade';
    case 'taxHoliday':
      return 'Feriado de impostos';
    case 'bonus':
      return 'Mês do 13º';
  }
}

/** What the city event changes, until the next round. */
export function cityEventText(event: CityEvent): string {
  switch (event.id) {
    case 'festival':
      return `aluguel em dobro no grupo ${GROUP_LABELS[event.group] ?? event.group} até a próxima rodada.`;
    case 'metroStrike':
      return 'as estações de metrô não cobram aluguel até a próxima rodada.';
    case 'blackout':
      return 'as companhias não cobram aluguel até a próxima rodada.';
    case 'taxHoliday':
      return 'as casas de imposto não cobram nada até a próxima rodada.';
    case 'bonus':
      return 'passar pela Largada paga o dobro até a próxima rodada.';
  }
}

/** Plain text of the event (no colors). */
export function describeEvent(state: GameState, event: GameEvent): string {
  return describeEventParts(state, event)
    .map((part) => (typeof part === 'string' ? part : part.text))
    .join('');
}

/** "Rua A, Rua B e D$ 500": what one side handed over in a trade. Empty string if nothing. */
export function describeAssets(state: GameState, assets: TradeAssets): string {
  const items = assets.properties.map((i) => spaceName(state, i));
  if (assets.jailFreeCards > 0) {
    items.push(assets.jailFreeCards === 1 ? '1 carta de saída livre' : `${assets.jailFreeCards} cartas de saída livre`);
  }
  if (assets.money > 0) items.push(money(assets.money));
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

/** Chat line announcing a closed deal: who got what (REGRAS.md 10). */
export function describeClosedTrade(state: GameState, event: Extract<GameEvent, { type: 'tradeAccepted' }>): string {
  const from = playerName(state, event.from);
  const to = playerName(state, event.to);
  const gave = describeAssets(state, event.give);
  const got = describeAssets(state, event.receive);
  const onlyMoney = (a: TradeAssets) => a.money > 0 && a.properties.length === 0 && a.jailFreeCards === 0;

  if (event.debtRelief !== undefined) {
    return `🤝 Acordo de dívida: ${from} entregou ${gave} a ${to}, que abateu ${money(event.debtRelief)} da dívida.`;
  }
  // The common case: one side pays, the other hands over properties or cards.
  if (onlyMoney(event.give) && got) return `🤝 Negócio fechado: ${from} comprou ${got} de ${to} por ${money(event.give.money)}.`;
  if (onlyMoney(event.receive) && gave) return `🤝 Negócio fechado: ${to} comprou ${gave} de ${from} por ${money(event.receive.money)}.`;
  if (gave && got) return `🤝 Negócio fechado: ${from} deu ${gave} a ${to} e recebeu ${got}.`;
  if (gave) return `🤝 Negócio fechado: ${from} deu ${gave} a ${to}.`;
  return `🤝 Negócio fechado: ${to} deu ${got} a ${from}.`;
}
