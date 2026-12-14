import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROFILE } from '../profile/catalog';
import type { Profile } from '../profile/types';
import { botProfile, BOT_NAMES } from './bots';
import { GuestSession } from './guest-session';
import { HostSession } from './host-session';
import { MemoryNetwork } from './memory-transport';
import { loadHostRoom, memoryStore, type KeyValueStore } from './storage';

const profile = (name: string): Profile => ({ ...DEFAULT_PROFILE, name });

let cleanup: (() => void)[] = [];
afterEach(() => {
  cleanup.forEach((fn) => fn());
  cleanup = [];
  vi.useRealTimers();
});

function fakeTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
}

/** `idleSec` null: these tests wait on purpose, so the idle takeover (12.2) is off unless asked. */
async function openHost(network: MemoryNetwork, store: KeyValueStore = memoryStore(), idleSec: number | null = null) {
  const host = new HostSession({
    transport: network.transport(),
    store,
    profile: profile('Ana'),
    botDelay: () => 100,
  });
  await host.start();
  host.setIdleTakeover(idleSec);
  cleanup.push(() => host.leave());
  return host;
}

async function join(network: MemoryNetwork, code: string, name: string, store: KeyValueStore = memoryStore()) {
  const guest = new GuestSession({ transport: network.transport(), store, profile: profile(name), code });
  await guest.start();
  await vi.advanceTimersByTimeAsync(0);
  cleanup.push(() => guest.leave());
  return guest;
}

describe('botProfile', () => {
  it('picks a name and a pawn nobody in the room uses', () => {
    const used = BOT_NAMES.slice(0, -1).map((name) => ({ ...DEFAULT_PROFILE, name, pawnId: 'car' }));
    const bot = botProfile(used, () => 0);
    expect(bot.name).toBe(BOT_NAMES.at(-1));
    expect(bot.pawnId).not.toBe('car');
  });
});

describe('bots in the room', () => {
  it('the host adds, changes and removes bots before the game', async () => {
    fakeTimers();
    const host = await openHost(new MemoryNetwork());
    host.addBot('hard');
    const bot = host.getView().lobby?.players[1];
    expect(bot).toMatchObject({ bot: 'hard', online: true, isHost: false });
    host.setBotLevel(bot!.id, 'easy');
    expect(host.getView().lobby?.players[1]?.bot).toBe('easy');
    host.removeBot(bot!.id);
    expect(host.getView().lobby?.players).toHaveLength(1);
  });

  it('no more than 6 players counting bots', async () => {
    fakeTimers();
    const host = await openHost(new MemoryNetwork());
    for (let i = 0; i < 6; i++) host.addBot('easy');
    expect(host.getView().lobby?.players).toHaveLength(6);
    expect(host.getView().error).toContain('cheia');
  });

  it('bots play their turns on their own and hand the turn back', async () => {
    fakeTimers();
    const host = await openHost(new MemoryNetwork());
    host.addBot('medium');
    host.addBot('medium');
    host.startGame();
    const game = host.getView().game!;
    expect(game.players.map((p) => p.isBot)).toEqual([false, true, true]);

    host.act({ type: 'roll' });
    const after = host.getView().game!;
    if (after.pendingBuy !== null) host.act({ type: 'declineBuy' });
    while (host.getView().game!.debts.length > 0 || host.getView().game!.turn.canRollAgain) {
      const state = host.getView().game!;
      if (state.debts.length > 0) host.act({ type: 'declareBankruptcy' });
      else host.act({ type: 'roll' });
      if (host.getView().game!.pendingBuy !== null) host.act({ type: 'declineBuy' });
    }
    if (host.getView().game!.status === 'playing') host.act({ type: 'endTurn' });

    await vi.advanceTimersByTimeAsync(60_000);
    const state = host.getView().game!;
    if (state.status === 'playing') {
      expect(state.currentPlayer).toBe(0);
      expect(state.round).toBeGreaterThanOrEqual(2);
    }
  });

  it('a restarted host keeps its bots', async () => {
    fakeTimers();
    const network = new MemoryNetwork();
    const store = memoryStore();
    const host = await openHost(network, store);
    host.addBot('hard');
    (host as unknown as { transport: { destroy(): void } }).transport.destroy();
    const reopened = new HostSession({ transport: network.transport(), store, profile: profile('Ana'), resume: loadHostRoom(store)! });
    await reopened.start();
    cleanup.push(() => reopened.leave());
    expect(reopened.getView().lobby?.players[1]?.bot).toBe('hard');
  });
});

describe('stand-in bot for someone who dropped (REGRAS.md 12.1)', () => {
  async function gameWithGuest() {
    fakeTimers();
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const store = memoryStore();
    const guest = await join(network, host.getView().code, 'Beto', store);
    host.startGame();
    await vi.advanceTimersByTimeAsync(0);
    return { network, host, guest, store };
  }

  const beto = (host: HostSession) => host.getView().lobby!.players[1]!;

  it('counts down, then a bot plays for them', async () => {
    const { host, guest } = await gameWithGuest();
    guest.leave();
    await vi.advanceTimersByTimeAsync(0);
    expect(beto(host)).toMatchObject({ online: false, substitute: false });
    expect(beto(host).takeoverAt).toBe(Date.now() + 60_000);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(beto(host).substitute).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(beto(host)).toMatchObject({ substitute: true, takeoverAt: null });

    // Ana plays her turn; then the bot plays Beto's.
    let state = host.getView().game!;
    while (state.status === 'playing' && state.currentPlayer === 0) {
      const phase = state.debts.length > 0 ? 'debt' : state.pendingBuy !== null ? 'buy' : null;
      if (phase === 'debt') host.act({ type: 'declareBankruptcy' });
      else if (phase === 'buy') host.act({ type: 'declineBuy' });
      else if (!state.turn.hasRolled || state.turn.canRollAgain) host.act({ type: 'roll' });
      else host.act({ type: 'endTurn' });
      state = host.getView().game!;
    }
    await vi.advanceTimersByTimeAsync(30_000);
    state = host.getView().game!;
    if (state.status === 'playing') expect(state.currentPlayer).toBe(0);
  });

  it('the person takes back control as soon as they return', async () => {
    const { network, host, guest, store } = await gameWithGuest();
    guest.leave();
    await vi.advanceTimersByTimeAsync(61_000);
    expect(beto(host).substitute).toBe(true);

    await join(network, host.getView().code, 'Beto', store);
    expect(beto(host)).toMatchObject({ online: true, substitute: false, takeoverAt: null });
  });

  it('with "never", the game just waits', async () => {
    const { host, guest } = await gameWithGuest();
    host.setTakeover(null);
    guest.leave();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(beto(host)).toMatchObject({ online: false, substitute: false, takeoverAt: null });
  });

  it('the other guests see the countdown on their own clock', async () => {
    fakeTimers();
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const betoView = await join(network, host.getView().code, 'Beto');
    const caio = await join(network, host.getView().code, 'Caio');
    host.startGame();
    await vi.advanceTimersByTimeAsync(3_000); // a ping sets the clock offset
    caio.leave();
    await vi.advanceTimersByTimeAsync(0);
    const seen = betoView.getView().lobby?.players[2]?.takeoverAt ?? 0;
    expect(Math.abs(seen - (Date.now() + 60_000))).toBeLessThan(50);
  });
});

describe('idle takeover (REGRAS.md 12.2)', () => {
  async function gameWithGuest() {
    fakeTimers();
    const network = new MemoryNetwork();
    const host = await openHost(network, memoryStore(), 30);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    await vi.advanceTimersByTimeAsync(0);
    return { host, guest };
  }
  const lobbyPlayer = (host: HostSession, i: number) => host.getView().lobby!.players[i]!;

  it('after 30 s without playing, a bot plays for the person', async () => {
    const { host } = await gameWithGuest();
    expect(host.getView().game!.currentPlayer).toBe(0); // Ana (the host) plays first
    await vi.advanceTimersByTimeAsync(29_000);
    expect(lobbyPlayer(host, 0).idle).toBe(false);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(lobbyPlayer(host, 0).idle).toBe(true);
    await vi.advanceTimersByTimeAsync(20_000);
    // The bot rolled for Ana and the game went on.
    expect(host.getView().game!.players[0]!.position !== 0 || host.getView().game!.currentPlayer !== 0).toBe(true);
  });

  it('touching the screen resets the clock and takes control back', async () => {
    const { host } = await gameWithGuest();
    await vi.advanceTimersByTimeAsync(20_000);
    host.markActive();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(lobbyPlayer(host, 0).idle).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(lobbyPlayer(host, 0).idle).toBe(true);
    host.markActive();
    expect(lobbyPlayer(host, 0).idle).toBe(false);
  });

  it('a guest who touches the screen tells the host', async () => {
    const { host, guest } = await gameWithGuest();
    // Ana plays her turn so the game waits for Beto.
    while (host.getView().game!.currentPlayer === 0 && host.getView().game!.status === 'playing') {
      const state = host.getView().game!;
      if (state.debts.length > 0) host.act({ type: 'declareBankruptcy' });
      else if (state.pendingBuy !== null) host.act({ type: 'declineBuy' });
      else if (!state.turn.hasRolled || state.turn.canRollAgain) host.act({ type: 'roll' });
      else host.act({ type: 'endTurn' });
    }
    await vi.advanceTimersByTimeAsync(31_000);
    expect(lobbyPlayer(host, 1).idle).toBe(true);
    guest.markActive();
    await vi.advanceTimersByTimeAsync(0);
    expect(lobbyPlayer(host, 1).idle).toBe(false);
  });

  it('with "never", the game waits', async () => {
    const { host } = await gameWithGuest();
    host.setIdleTakeover(null);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(lobbyPlayer(host, 0).idle).toBe(false);
    expect(host.getView().game!.turn.hasRolled).toBe(false);
  });
});

describe('closed deals in the chat', () => {
  it('the chat says who bought what', async () => {
    fakeTimers();
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    await vi.advanceTimersByTimeAsync(0);
    const [ana, beto] = host.getView().game!.players;
    // Give Beto a property directly (test setup), then Ana buys it.
    (host as unknown as { game: { properties: { owner: string | null }[] } }).game.properties[1]!.owner = beto!.id;
    host.act({
      type: 'proposeTrade',
      to: beto!.id,
      give: { money: 900, properties: [], jailFreeCards: 0 },
      receive: { money: 0, properties: [1], jailFreeCards: 0 },
    });
    guest.act({ type: 'acceptTrade' });
    await vi.advanceTimersByTimeAsync(0);
    const last = guest.getView().chat.at(-1)!;
    expect(last.system).toBe(true);
    expect(last.text).toMatch(new RegExp(`^🤝 Negócio fechado: ${ana!.name} comprou .+ de ${beto!.name} por D\\$ 900\\.$`));
  });
});
