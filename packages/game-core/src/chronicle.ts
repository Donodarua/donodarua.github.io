// The game's diary, kept in the state for the retrospective shown when the game ends:
// net worth round by round, money paid and received, and the notable moments.
import { netWorth } from './helpers';
import type { GameEvent, GameState, PaymentReason, PlayerId, TradeAssets } from './types';

export interface ChronicleRent {
  from: PlayerId;
  to: PlayerId;
  amount: number;
  round: number;
}

export interface ChronicleDeal {
  /** Who got the better side of the deal. */
  winner: PlayerId;
  other: PlayerId;
  /** Value received minus value given, by table prices. */
  gain: number;
  properties: number[];
  round: number;
}

export interface Chronicle {
  /** Net worth of every player at the start of each round (index 0 = round 1), and at the end. */
  worth: Record<PlayerId, number[]>;
  rentPaid: Record<PlayerId, number>;
  rentReceived: Record<PlayerId, number>;
  /** Everything paid as a loss: rent, taxes, fines, cards, base rent to the bank (not purchases). */
  lost: Record<PlayerId, number>;
  doubles: Record<PlayerId, number>;
  jail: Record<PlayerId, number>;
  biggestRent: ChronicleRent | null;
  bestDeal: ChronicleDeal | null;
}

/** Payments that are a loss (not something bought). Debts come from rent, taxes or cards. */
const LOSS_REASONS: ReadonlySet<PaymentReason> = new Set(['rent', 'tax', 'card', 'jailFine', 'debt']);

/** Jail-free cards count at this value when comparing a deal. */
const JAIL_CARD_VALUE = 500;

export function emptyChronicle(state: GameState): Chronicle {
  const zero = () => Object.fromEntries(state.players.map((p) => [p.id, 0]));
  return {
    worth: Object.fromEntries(state.players.map((p) => [p.id, [netWorth(state, p.id)]])),
    rentPaid: zero(),
    rentReceived: zero(),
    lost: zero(),
    doubles: zero(),
    jail: zero(),
    biggestRent: null,
    bestDeal: null,
  };
}

/** Table value of one side of a trade. */
export function assetsValue(state: GameState, assets: TradeAssets): number {
  let total = assets.money + assets.jailFreeCards * JAIL_CARD_VALUE;
  for (const index of assets.properties) {
    const space = state.ruleset.board.spaces[index];
    if (space && 'price' in space) total += space.price;
  }
  return total;
}

const add = (record: Record<PlayerId, number>, id: PlayerId, amount: number) => {
  record[id] = (record[id] ?? 0) + amount;
};

/** Updates the diary with the events of one action (called by the engine, after the action). */
export function recordChronicle(state: GameState, events: readonly GameEvent[]): void {
  const chronicle = (state.chronicle ??= emptyChronicle(state));
  for (const event of events) {
    switch (event.type) {
      case 'paid':
        if (LOSS_REASONS.has(event.reason)) add(chronicle.lost, event.from, event.amount);
        if (event.reason === 'rent' && event.to) {
          add(chronicle.rentPaid, event.from, event.amount);
          add(chronicle.rentReceived, event.to, event.amount);
          if (!chronicle.biggestRent || event.amount > chronicle.biggestRent.amount) {
            chronicle.biggestRent = { from: event.from, to: event.to, amount: event.amount, round: state.round };
          }
        }
        break;
      case 'diceRolled':
        if (event.dice[0] === event.dice[1]) add(chronicle.doubles, event.playerId, 1);
        break;
      case 'wentToJail':
        add(chronicle.jail, event.playerId, 1);
        break;
      case 'tradeAccepted': {
        // `give` went from `from` to `to`; the debt relief counts as money for `from`.
        const fromGets = assetsValue(state, event.receive) + (event.debtRelief ?? 0);
        const toGets = assetsValue(state, event.give);
        const gain = Math.abs(fromGets - toGets);
        const winner = fromGets >= toGets ? event.from : event.to;
        if (gain > 0 && (!chronicle.bestDeal || gain > chronicle.bestDeal.gain)) {
          chronicle.bestDeal = {
            winner,
            other: winner === event.from ? event.to : event.from,
            gain,
            properties: [...event.give.properties, ...event.receive.properties],
            round: state.round,
          };
        }
        break;
      }
      default:
        break;
    }
  }
  // One net worth point per round, plus the final one when the game ends.
  for (const player of state.players) {
    const series = (chronicle.worth[player.id] ??= []);
    const wanted = state.status === 'finished' ? state.round + 1 : state.round;
    while (series.length < wanted) series.push(netWorth(state, player.id));
    if (state.status === 'finished') series[series.length - 1] = netWorth(state, player.id);
  }
}

export interface Highlight {
  id: 'biggestRent' | 'bestDeal' | 'unlucky' | 'landlord' | 'doubles' | 'jailbird';
  playerId: PlayerId;
  /** Second player involved, if any. */
  otherId?: PlayerId;
  amount: number;
}

/** The notable moments of a finished (or running) game, for the retrospective. */
export function highlights(state: GameState): Highlight[] {
  const chronicle = state.chronicle;
  if (!chronicle) return [];
  const result: Highlight[] = [];
  const top = (record: Record<PlayerId, number>): [PlayerId, number] | null => {
    const entries = Object.entries(record).filter(([, v]) => v > 0);
    if (entries.length === 0) return null;
    return entries.reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  };
  if (chronicle.biggestRent) {
    const r = chronicle.biggestRent;
    result.push({ id: 'biggestRent', playerId: r.to, otherId: r.from, amount: r.amount });
  }
  if (chronicle.bestDeal) {
    const d = chronicle.bestDeal;
    result.push({ id: 'bestDeal', playerId: d.winner, otherId: d.other, amount: d.gain });
  }
  const landlord = top(chronicle.rentReceived);
  if (landlord) result.push({ id: 'landlord', playerId: landlord[0], amount: landlord[1] });
  const unlucky = top(chronicle.lost);
  if (unlucky) result.push({ id: 'unlucky', playerId: unlucky[0], amount: unlucky[1] });
  const doubles = top(chronicle.doubles);
  if (doubles) result.push({ id: 'doubles', playerId: doubles[0], amount: doubles[1] });
  const jail = top(chronicle.jail);
  if (jail) result.push({ id: 'jailbird', playerId: jail[0], amount: jail[1] });
  return result;
}
