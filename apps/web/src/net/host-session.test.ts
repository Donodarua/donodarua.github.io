import { afterEach, describe, expect, it, vi } from 'vitest';
import { decideBotAction, publicState, replayGame } from '@dono-da-rua/game-core';
import { DEFAULT_PROFILE } from '../profile/catalog';
import type { Profile } from '../profile/types';
import { GuestSession } from './guest-session';
import { HostSession } from './host-session';
import { MemoryNetwork } from './memory-transport';
import { loadHostRoom, memoryStore, type KeyValueStore } from './storage';

const profile = (name: string, extra: Partial<Profile> = {}): Profile => ({ ...DEFAULT_PROFILE, name, ...extra });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let cleanup: (() => void)[] = [];
afterEach(() => {
  cleanup.forEach((fn) => fn());
  cleanup = [];
  vi.useRealTimers();
});

async function openHost(network: MemoryNetwork, store: KeyValueStore = memoryStore()) {
  const host = new HostSession({ transport: network.transport(), store, profile: profile('Ana') });
  await host.start();
  cleanup.push(() => host.leave());
  return host;
}

async function join(
  network: MemoryNetwork,
  code: string,
  name: string,
  store: KeyValueStore = memoryStore(),
  extra: Partial<Profile> = {},
) {
  const guest = new GuestSession({ transport: network.transport(), store, profile: profile(name, extra), code });
  await guest.start();
  await flush();
  cleanup.push(() => guest.leave());
  return guest;
}

describe('HostSession', () => {
  it('opens a room with a 6-character code and the host as first player', async () => {
    const host = await openHost(new MemoryNetwork());
    const view = host.getView();
    expect(view.status).toBe('open');
    expect(view.code).toMatch(/^[2-9A-Z]{6}$/);
    expect(view.lobby?.players.map((p) => p.profile.name)).toEqual(['Ana']);
  });

  it('a guest joins and everyone sees the same lobby', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    expect(guest.getView().status).toBe('open');
    expect(guest.getView().myId).not.toBeNull();
    expect(guest.getView().lobby).toEqual(host.getView().lobby);
    expect(host.getView().lobby?.players.map((p) => p.profile.name)).toEqual(['Ana', 'Beto']);
  });

  it('a guest that comes back gets the same player id', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const store = memoryStore();
    const first = await join(network, host.getView().code, 'Beto', store);
    const id = first.getView().myId;
    first.leave();
    await flush();
    expect(host.getView().lobby?.players[1]?.online).toBe(false);

    const again = await join(network, host.getView().code, 'Beto', store);
    expect(again.getView().myId).toBe(id);
    expect(host.getView().lobby?.players).toHaveLength(2);
    expect(host.getView().lobby?.players[1]?.online).toBe(true);
  });

  it('refuses a 7th player', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    for (const name of ['B', 'C', 'D', 'E', 'F']) await join(network, host.getView().code, name);
    const seventh = await join(network, host.getView().code, 'G');
    expect(seventh.getView().status).toBe('rejected');
    expect(seventh.getView().notice).toContain('cheia');
  });

  it('after the start only known players can come back, and they get the game', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const store = memoryStore();
    const beto = await join(network, host.getView().code, 'Beto', store);
    host.startGame();
    beto.leave();
    await flush();

    const stranger = await join(network, host.getView().code, 'Caio');
    expect(stranger.getView().status).toBe('rejected');
    const back = await join(network, host.getView().code, 'Beto', store);
    expect(back.getView().game).toEqual(publicState(host.getView().game!));
  });

  it('needs at least 2 players to start', async () => {
    const host = await openHost(new MemoryNetwork());
    host.startGame();
    expect(host.getView().game).toBeNull();
    expect(host.getView().error).toContain('2 jogadores');
  });

  it('runs actions through the rules engine and sends the state to everyone', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    host.act({ type: 'roll' });
    await flush();
    expect(host.getView().error).toBeNull();
    expect(guest.getView().game).toEqual(publicState(host.getView().game!));
    expect(guest.getView().log.some((e) => e.type === 'diceRolled')).toBe(true);
  });

  it('goes back to the lobby only after the game is over, for everyone', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    await flush();
    host.backToLobby();
    expect(host.getView().game).not.toBeNull();

    // Finishing a real game takes many turns; mark the host's game as over instead.
    const internal = host as unknown as { game: { status: string } };
    internal.game.status = 'finished';
    host.backToLobby();
    await flush();
    expect(host.getView().game).toBeNull();
    expect(host.getView().lobby?.started).toBe(false);
    expect(guest.getView().game).toBeNull();
    host.startGame();
    await flush();
    expect(guest.getView().game?.status).toBe('playing');
  });

  it('refuses an action from a player out of turn, only to that player', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    guest.act({ type: 'roll' });
    await flush();
    expect(guest.getView().error).toBe('Não é a sua vez.');
    expect(host.getView().error).toBeNull();
  });

  it('ignores a player id sent by the guest (no playing for someone else)', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    const hostId = host.getView().myId;
    guest.act({ type: 'roll', playerId: hostId } as never);
    await flush();
    expect(guest.getView().error).toBe('Não é a sua vez.');
    expect(host.getView().game?.turn.hasRolled).toBe(false);
  });

  it('relays chat and sends the history to whoever joins later', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const beto = await join(network, host.getView().code, 'Beto');
    beto.sendChat('  oi gente  ');
    await flush();
    host.sendChat('bem-vindo!');
    await flush();
    expect(host.getView().chat.map((m) => m.text)).toEqual(['oi gente', 'bem-vindo!']);
    expect(beto.getView().chat).toEqual(host.getView().chat);

    const caio = await join(network, host.getView().code, 'Caio');
    expect(caio.getView().chat.map((m) => m.text)).toEqual(['oi gente', 'bem-vindo!']);
  });

  it('relays quick reactions during the game, with a cooldown and only known emojis', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const beto = await join(network, host.getView().code, 'Beto');
    beto.react('😂');
    await flush();
    expect(host.getView().reactions).toEqual([]); // not before the game starts

    host.startGame();
    beto.react('😂');
    beto.react('🔥'); // too soon
    beto.react('<b>');
    host.react('👏');
    await flush();
    const sent = host.getView().reactions.map((r) => r.emoji);
    expect(sent).toEqual(['👏', '😂']); // the guest's arrives a moment later
    expect(beto.getView().reactions).toEqual(host.getView().reactions);
    expect(host.getView().reactions[1]?.playerId).toBe(beto.getView().myId);
  });

  it('accepts unlocked items from players who have the achievement', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const code = host.getView().code;
    const locked = await join(network, code, 'Beto', memoryStore(), { frameId: 'gold' });
    expect(locked.getView().status).toBe('rejected');

    const guest = new GuestSession({
      transport: network.transport(),
      store: memoryStore(),
      profile: profile('Caio', { frameId: 'gold' }),
      achievements: ['first-win'],
      code,
    });
    await guest.start();
    await flush();
    cleanup.push(() => guest.leave());
    expect(guest.getView().status).toBe('open');

    guest.updateProfile(profile('Caio', { frameId: 'rainbow' }), ['first-win']);
    await flush();
    expect(guest.getView().error).toBe('Item ainda bloqueado (Moldura).');
  });

  it('refuses an invalid profile', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, '');
    expect(guest.getView().status).toBe('rejected');
    expect(host.getView().lobby?.players).toHaveLength(1);
  });

  it('gives a free color when the chosen one is taken', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    await join(network, host.getView().code, 'Beto', memoryStore(), { colorId: 'red' });
    const colors = host.getView().lobby?.players.map((p) => p.profile.colorId);
    expect(colors).toEqual(['red', 'blue']);
  });

  it('lets the host configure the game before it starts', async () => {
    const host = await openHost(new MemoryNetwork());
    host.updateConfig({ startingMoney: 20_000, overtime: { rounds: 5 } });
    expect(host.getView().lobby?.config.startingMoney).toBe(20_000);
    expect(host.getView().lobby?.config.overtime.rounds).toBe(5);
    host.updateConfig({ startingMoney: -1 });
    expect(host.getView().error).toBe('Configuração inválida.');
  });

  it('saves the room so a reloaded host continues the same game', async () => {
    const network = new MemoryNetwork();
    const store = memoryStore();
    const host = await openHost(network, store);
    await join(network, host.getView().code, 'Beto');
    host.startGame();
    host.act({ type: 'roll' });
    const code = host.getView().code;
    const game = host.getView().game;
    (host as unknown as { transport: { destroy(): void } }).transport.destroy();

    const saved = loadHostRoom(store);
    expect(saved?.code).toBe(code);
    const reopened = new HostSession({ transport: network.transport(), store, profile: profile('Ana'), resume: saved! });
    await reopened.start();
    cleanup.push(() => reopened.leave());
    expect(reopened.getView().code).toBe(code);
    expect(reopened.getView().game).toEqual(game);
    expect(reopened.getView().lobby?.players.map((p) => p.profile.name)).toEqual(['Ana', 'Beto']);
  });
});

describe('GuestSession', () => {
  it('shows "host lost" when pings stop and reconnects when the host is back', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    const network = new MemoryNetwork();
    const store = memoryStore();
    const host = new HostSession({ transport: network.transport(), store, profile: profile('Ana') });
    await host.start();
    const guest = new GuestSession({
      transport: network.transport(),
      store: memoryStore(),
      profile: profile('Beto'),
      code: host.getView().code,
    });
    await guest.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(guest.getView().status).toBe('open');

    // Pings keep the guest happy.
    await vi.advanceTimersByTimeAsync(15_000);
    expect(guest.getView().status).toBe('open');

    // The host tab freezes: no more pings, but the connection is still "open".
    const seen: string[] = [];
    guest.subscribe(() => seen.push(guest.getView().status));
    clearInterval((host as unknown as { heartbeat: ReturnType<typeof setInterval> }).heartbeat);
    await vi.advanceTimersByTimeAsync(12_000);
    expect(seen).toContain('hostLost');

    // The host comes back with the same room.
    (host as unknown as { transport: { destroy(): void } }).transport.destroy();
    const reopened = new HostSession({ transport: network.transport(), store, profile: profile('Ana'), resume: loadHostRoom(store)! });
    await reopened.start();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(guest.getView().status).toBe('open');
    expect(reopened.getView().lobby?.players).toHaveLength(2);

    guest.leave();
    reopened.leave();
  });
});

describe('HostSession state sync and recording', () => {
  it('guests never get the dice generator nor the order of the decks', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    const hostConnection = network.peers.get(host.getView().myPeerId!)!.connections[0]!;
    const sent: string[] = [];
    const original = hostConnection.send.bind(hostConnection);
    hostConnection.send = (message: unknown) => {
      sent.push(JSON.stringify(message));
      original(message);
    };
    host.startGame();
    host.act({ type: 'roll' });
    await flush();
    const game = host.getView().game!;
    expect(game.rngState).not.toBe(0);
    const order = JSON.stringify(game.decks.luck);
    expect(order).not.toBe(JSON.stringify([...game.decks.luck].sort())); // the real deck is shuffled
    for (const message of sent) {
      expect(message).not.toContain(order);
      expect(message).not.toContain(`"rngState":${game.rngState}`);
    }
    expect(guest.getView().game?.rngState).toBe(0);
  });

  it('sends patches after the first state, and the guest ends with the same game', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    const hostConnection = network.peers.get(host.getView().myPeerId!)!.connections[0]!;
    const sent: string[] = [];
    const original = hostConnection.send.bind(hostConnection);
    hostConnection.send = (message: unknown) => {
      sent.push((message as { t: string }).t);
      original(message);
    };
    host.startGame();
    host.act({ type: 'roll' });
    await flush();
    expect(sent).toContain('state');
    expect(sent).toContain('patch');
    expect(guest.getView().game).toEqual(publicState(host.getView().game!));
  });

  it('a guest that misses a patch asks for the whole state again', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    const guest = await join(network, host.getView().code, 'Beto');
    host.startGame();
    await flush();
    const hostConnection = network.peers.get(host.getView().myPeerId!)!.connections[0]!;
    const original = hostConnection.send.bind(hostConnection);
    let dropped = false;
    hostConnection.send = (message: unknown) => {
      if (!dropped && (message as { t: string }).t === 'patch') {
        dropped = true;
        return;
      }
      original(message);
    };
    host.act({ type: 'roll' }); // this patch is lost
    await flush();
    // Any valid next move: the guest sees a gap in the versions and asks for the whole state.
    const next = decideBotAction(host.getView().game!, host.getView().myId!, { level: 'medium' })!;
    host.act(next);
    expect(host.getView().error).toBeNull();
    await flush();
    await flush();
    expect(dropped).toBe(true);
    expect(guest.getView().game).toEqual(publicState(host.getView().game!));
  });

  it('records the game so it can be replayed to the same state', async () => {
    const network = new MemoryNetwork();
    const host = await openHost(network);
    await join(network, host.getView().code, 'Beto');
    host.startGame();
    host.act({ type: 'roll' });
    const recording = host.getRecording()!;
    expect(recording.actions.length).toBe(1);
    const steps = replayGame(recording.initial, recording.actions);
    expect(steps.at(-1)!.state).toEqual(host.getView().game);
  });
});
