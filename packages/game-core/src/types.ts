// Core data types. Everything here must stay JSON-serializable: the host sends the
// whole GameState to the guests after every action.
import type { Chronicle } from './chronicle';

export type PlayerId = string;
export type DeckKind = 'luck' | 'setback';

// ---------------------------------------------------------------------------
// Ruleset (board + cards). Kept as data so other game modes can swap it.
// ---------------------------------------------------------------------------

export type Space =
  | { kind: 'start'; name: string }
  | {
      kind: 'property';
      name: string;
      group: string;
      price: number;
      /** [no buildings, 1 house, 2, 3, 4, hotel] */
      rents: readonly number[];
      buildCost: number;
    }
  | { kind: 'transit'; name: string; price: number }
  | { kind: 'utility'; name: string; price: number }
  | { kind: 'card'; name: string; deck: DeckKind }
  | { kind: 'tax'; name: string; amount: number }
  | { kind: 'jail'; name: string }
  | { kind: 'freeParking'; name: string }
  | { kind: 'goToJail'; name: string };

export type OwnableSpace = Extract<Space, { price: number }>;

export interface BoardDefinition {
  spaces: readonly Space[];
  /** Rent by how many transit spaces the owner has: index 0 = owns 1. */
  transitRents: readonly number[];
  /** Dice multiplier by how many utilities the owner has: index 0 = owns 1. */
  utilityMultipliers: readonly number[];
}

export type CardEffect =
  | { type: 'receive'; amount: number }
  | { type: 'pay'; amount: number }
  | { type: 'receiveFromEach'; amount: number }
  | { type: 'payEach'; amount: number }
  | { type: 'advanceTo'; space: number }
  | { type: 'advanceToNearest'; kind: 'transit' | 'utility' }
  | { type: 'moveBy'; steps: number }
  | { type: 'goToJail' }
  | { type: 'jailFree' }
  | { type: 'repairs'; perHouse: number; perHotel: number }
  /** The player picks one of two effects. */
  | { type: 'choice'; options: [CardOption, CardOption] }
  /** The nearest player ahead on the board pays this player. */
  | { type: 'collectFromAhead'; amount: number }
  /** This player pays the nearest player ahead on the board. */
  | { type: 'payToAhead'; amount: number }
  /** Receive this much per property owned. */
  | { type: 'receivePerProperty'; amount: number }
  /** Pay this much per property owned. */
  | { type: 'payPerProperty'; amount: number };

export interface CardOption {
  /** Button text, e.g. "Pagar 500". */
  label: string;
  effect: CardEffect;
}

export interface CardDefinition {
  id: string;
  text: string;
  effect: CardEffect;
}

export interface Ruleset {
  board: BoardDefinition;
  decks: Record<DeckKind, readonly CardDefinition[]>;
}

// ---------------------------------------------------------------------------
// Room configuration (chosen by the host when creating the room).
// ---------------------------------------------------------------------------

export interface HouseRules {
  freeParkingJackpot: boolean;
  doubleOnExactStart: boolean;
  noRentWhileOwnerJailed: boolean;
  /** Short mode: the game ends after this many rounds. null = off. */
  shortModeRounds: number | null;
  /** City events every few rounds (REGRAS.md 18). Absent in older configs = off. */
  cityEvents?: boolean;
}

export interface OvertimeConfig {
  enabled: boolean;
  rounds: number;
  multiplier: number;
}

export interface GameConfig {
  startingMoney: number;
  passStartAmount: number;
  /** Paid on top of passStartAmount when a move ends exactly on the start (REGRAS.md 9). */
  exactStartBonus: number;
  jailFine: number;
  houseRules: HouseRules;
  overtime: OvertimeConfig;
}

// ---------------------------------------------------------------------------
// Game state.
// ---------------------------------------------------------------------------

export interface Player {
  id: PlayerId;
  name: string;
  isBot: boolean;
  cash: number;
  position: number;
  inJail: boolean;
  /** Failed rolls while in jail during the current stay. */
  jailAttempts: number;
  /** Ids of the "get out of jail" cards held. They return to their deck when used. */
  jailFreeCards: string[];
  bankrupt: boolean;
}

export interface PropertyState {
  owner: PlayerId | null;
  /** 0 = no buildings, 1-4 = houses, 5 = hotel. */
  level: number;
  mortgaged: boolean;
}

export interface TurnState {
  hasRolled: boolean;
  canRollAgain: boolean;
  doublesInRow: number;
  lastDiceTotal: number;
}

export interface Debt {
  debtor: PlayerId;
  /** null = the bank. */
  creditor: PlayerId | null;
  amount: number;
  /** Bank payment that goes to the Free Parking pot (house rule). */
  toPot: boolean;
}

/** An owner auctions one of their properties; the other players bid. */
export interface Auction {
  /** Counts auctions in the game, so the UI can tell two auctions of the same space apart. */
  id: number;
  space: number;
  seller: PlayerId;
  /** The first bid must be at least this. */
  minBid: number;
  highBid: number;
  highBidder: PlayerId | null;
  /** Players still bidding, in turn order. */
  bidders: PlayerId[];
  /** Index in `bidders` of who must bid or pass now. */
  turn: number;
  /** Bidding is over; the seller accepts or rejects the highest bid. */
  closed: boolean;
}

export interface TradeAssets {
  money: number;
  properties: number[];
  jailFreeCards: number;
}

export interface Trade {
  from: PlayerId;
  to: PlayerId;
  /** What `from` gives. */
  give: TradeAssets;
  /** What `from` receives. */
  receive: TradeAssets;
  /**
   * Debt deal (REGRAS.md 11.1): `from` owes `to` and offers `give` to have this much of the
   * debt forgiven. `to` can only accept or reject.
   */
  debtRelief?: number;
}

export type OvertimeState =
  | { status: 'off' }
  | { status: 'voting'; votes: PlayerId[] }
  | { status: 'active'; endsAtRound: number };

export type EndReason = 'lastStanding' | 'shortMode' | 'overtime';

// ---------------------------------------------------------------------------
// City events (house rule, REGRAS.md 18).
// ---------------------------------------------------------------------------

export type CityEvent =
  /** Rent of one color group doubles. */
  | { id: 'festival'; group: string }
  /** Metro stations charge no rent. */
  | { id: 'metroStrike' }
  /** Companies charge no rent. */
  | { id: 'blackout' }
  /** Tax spaces charge nothing. */
  | { id: 'taxHoliday' }
  /** Passing the start pays double. */
  | { id: 'bonus' };

export type CityEventId = CityEvent['id'];

export interface ActiveCityEvent {
  event: CityEvent;
  /** The event ends when this round starts. */
  untilRound: number;
}

export interface GameState {
  /** Unique per game; lets each player's device count a game only once. */
  gameId: string;
  ruleset: Ruleset;
  config: GameConfig;
  players: Player[];
  /** One entry per board space; null for spaces that cannot be owned. */
  properties: (PropertyState | null)[];
  /** Card ids in draw order (index 0 = top). */
  decks: Record<DeckKind, string[]>;
  rngState: number;
  currentPlayer: number;
  round: number;
  turn: TurnState;
  pendingBuy: number | null;
  /** A drawn card that asks the player to choose (absent in older games). */
  pendingCard?: { playerId: PlayerId; cardId: string } | null;
  /** The city event going on now, if the house rule is on (REGRAS.md 18). */
  cityEvent?: ActiveCityEvent | null;
  auction: Auction | null;
  auctionsHeld: number;
  debts: Debt[];
  trade: Trade | null;
  overtime: OvertimeState;
  freeParkingPot: number;
  status: 'playing' | 'finished';
  winners: PlayerId[];
  endReason: EndReason | null;
  /** The game's diary for the retrospective (absent in games saved by older versions). */
  chronicle?: Chronicle;
}

export type Phase =
  | 'gameOver'
  | 'debt'
  | 'auction'
  | 'trade'
  | 'cardChoice'
  | 'buyDecision'
  | 'awaitingRoll'
  | 'awaitingEndTurn';

// ---------------------------------------------------------------------------
// Actions and results.
// ---------------------------------------------------------------------------

export interface TradeOffer {
  give: TradeAssets;
  receive: TradeAssets;
}

export type ActionBody =
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'declineBuy' }
  | { type: 'sellToBank'; space: number }
  | { type: 'startAuction'; space: number; minBid: number }
  | { type: 'bid'; amount: number }
  | { type: 'passBid' }
  | { type: 'decideAuction'; accept: boolean }
  | { type: 'build'; space: number }
  | { type: 'sellBuilding'; space: number }
  | { type: 'mortgage'; space: number }
  | { type: 'unmortgage'; space: number }
  | { type: 'payJailFine' }
  | { type: 'useJailCard' }
  | { type: 'endTurn' }
  | ({ type: 'proposeTrade'; to: PlayerId } & TradeOffer)
  | ({ type: 'counterTrade' } & TradeOffer)
  | { type: 'acceptTrade' }
  | { type: 'rejectTrade' }
  | { type: 'cancelTrade' }
  | { type: 'proposeDebtDeal'; to: PlayerId; properties: number[]; jailFreeCards: number; relief: number }
  | { type: 'payDebt' }
  | { type: 'declareBankruptcy' }
  | { type: 'proposeOvertime' }
  | { type: 'voteOvertime'; accept: boolean }
  | { type: 'chooseCard'; option: 0 | 1 };

export type Action = ActionBody & { playerId: PlayerId };
export type ActionType = Action['type'];

export type PaymentReason =
  | 'rent'
  | 'tax'
  | 'card'
  | 'jailFine'
  | 'purchase'
  | 'auction'
  | 'build'
  | 'unmortgage'
  | 'interest'
  | 'debt';

export type GameEvent =
  | { type: 'diceRolled'; playerId: PlayerId; dice: [number, number] }
  | { type: 'moved'; playerId: PlayerId; from: number; to: number }
  /** `amount` includes `bonus`, paid for stopping exactly on the start. */
  | { type: 'passedStart'; playerId: PlayerId; amount: number; bonus?: number }
  | { type: 'wentToJail'; playerId: PlayerId }
  | { type: 'leftJail'; playerId: PlayerId; how: 'doubles' | 'fine' | 'card' }
  | { type: 'paid'; from: PlayerId; to: PlayerId | null; amount: number; reason: PaymentReason }
  | { type: 'received'; playerId: PlayerId; amount: number; reason: 'card' | 'freeParking' | 'mortgage' | 'buildingSold' | 'bankSale' }
  | { type: 'debtCreated'; debtor: PlayerId; creditor: PlayerId | null; amount: number }
  | { type: 'cardDrawn'; playerId: PlayerId; deck: DeckKind; cardId: string }
  | { type: 'propertyBought'; playerId: PlayerId; space: number; price: number }
  | { type: 'soldToBank'; playerId: PlayerId; space: number; amount: number }
  | { type: 'auctionStarted'; space: number; seller: PlayerId; minBid: number }
  | { type: 'bidPlaced'; playerId: PlayerId; amount: number }
  | { type: 'bidPassed'; playerId: PlayerId }
  | { type: 'biddingEnded'; space: number; highBidder: PlayerId; amount: number }
  /** winner null: nobody bid, or the seller rejected the highest bid. */
  | { type: 'auctionEnded'; space: number; seller: PlayerId; winner: PlayerId | null; amount: number }
  | { type: 'built'; playerId: PlayerId; space: number; level: number }
  | { type: 'buildingSold'; playerId: PlayerId; space: number; level: number }
  | { type: 'mortgaged'; playerId: PlayerId; space: number }
  | { type: 'unmortgaged'; playerId: PlayerId; space: number }
  | { type: 'bankrupt'; playerId: PlayerId; creditor: PlayerId | null }
  | { type: 'tradeProposed'; from: PlayerId; to: PlayerId }
  /** `give` went from `from` to `to`; `receive` went the other way. */
  | { type: 'tradeAccepted'; from: PlayerId; to: PlayerId; give: TradeAssets; receive: TradeAssets; debtRelief?: number }
  | { type: 'tradeRejected'; from: PlayerId; to: PlayerId }
  | { type: 'tradeCancelled'; from: PlayerId; to: PlayerId }
  | { type: 'debtForgiven'; debtor: PlayerId; creditor: PlayerId; amount: number }
  | { type: 'turnStarted'; playerId: PlayerId; round: number }
  | { type: 'overtimeProposed'; playerId: PlayerId }
  | { type: 'overtimeVoted'; playerId: PlayerId; accept: boolean }
  | { type: 'overtimeStarted'; endsAtRound: number }
  | { type: 'overtimeRejected'; playerId: PlayerId }
  | { type: 'gameOver'; winners: PlayerId[]; reason: EndReason }
  | { type: 'cardChoice'; playerId: PlayerId; cardId: string; option: 0 | 1 }
  | { type: 'cityEventStarted'; event: CityEvent; untilRound: number }
  | { type: 'cityEventEnded'; event: CityEvent };

export interface GameError {
  code: string;
  /** Message for the UI, in Brazilian Portuguese. */
  message: string;
}

export type ActionResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: GameError };
