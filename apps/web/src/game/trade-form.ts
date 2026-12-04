// The trade form as the UI edits it, and its conversion to the engine's TradeOffer.
import { groupSpaces, ownedSpaces, type GameState, type Trade, type TradeOffer } from '@dono-da-rua/game-core';

export interface TradeForm {
  partner: string | null;
  /** Typed text, digits only. */
  giveMoney: string;
  askMoney: string;
  give: number[];
  ask: number[];
  giveCards: number;
  askCards: number;
  /** Mortgaged properties I receive and want to unmortgage right away. */
  unmortgage: number[];
}

export const EMPTY_FORM: TradeForm = {
  partner: null,
  giveMoney: '',
  askMoney: '',
  give: [],
  ask: [],
  giveCards: 0,
  askCards: 0,
  unmortgage: [],
};

const toInt = (text: string) => {
  const n = Number.parseInt(text.replace(/\D/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

export function formToOffer(form: TradeForm): TradeOffer {
  return {
    give: { money: toInt(form.giveMoney), properties: [...form.give], jailFreeCards: form.giveCards },
    receive: { money: toInt(form.askMoney), properties: [...form.ask], jailFreeCards: form.askCards },
    unmortgage: form.unmortgage.filter((i) => form.ask.includes(i)),
  };
}

export function isEmptyForm(form: TradeForm): boolean {
  const offer = formToOffer(form);
  const empty = (a: TradeOffer['give']) => a.money === 0 && a.properties.length === 0 && a.jailFreeCards === 0;
  return empty(offer.give) && empty(offer.receive);
}

/** A counterproposal starts from the received trade seen from the other side. */
export function counterForm(trade: Trade): TradeForm {
  return {
    partner: trade.from,
    giveMoney: trade.receive.money ? String(trade.receive.money) : '',
    askMoney: trade.give.money ? String(trade.give.money) : '',
    give: [...trade.receive.properties],
    ask: [...trade.give.properties],
    giveCards: trade.receive.jailFreeCards,
    askCards: trade.give.jailFreeCards,
    unmortgage: [],
  };
}

export function toggle(list: number[], index: number): number[] {
  return list.includes(index) ? list.filter((i) => i !== index) : [...list, index].sort((a, b) => a - b);
}

/** A player's spaces with the reason each one cannot be traded (null = can be traded). */
export function tradableSpaces(state: GameState, owner: string): { index: number; reason: string | null }[] {
  return ownedSpaces(state, owner).map((index) => {
    const space = state.ruleset.board.spaces[index];
    const built =
      space?.kind === 'property' && groupSpaces(state, space.group).some((i) => (state.properties[i]?.level ?? 0) > 0);
    return { index, reason: built ? 'tem construções no grupo' : null };
  });
}
