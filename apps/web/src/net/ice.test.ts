import { describe, expect, it } from 'vitest';
import { hasRelay, iceServers, STUN_URLS, turnServers } from './ice';

describe('ICE servers', () => {
  it('always has the public STUN servers and never the dead PeerJS relays', () => {
    const servers = iceServers({});
    expect(servers).toEqual([{ urls: STUN_URLS }]);
    expect(JSON.stringify(servers)).not.toContain('peerjs.com');
    expect(hasRelay({})).toBe(false);
  });

  it('adds the TURN relay from the build settings', () => {
    const env = {
      VITE_TURN_URLS: ' turn:relay.example:80 , turns:relay.example:443?transport=tcp ,',
      VITE_TURN_USERNAME: 'user',
      VITE_TURN_CREDENTIAL: 'pass',
    };
    expect(turnServers(env)).toEqual([
      { urls: ['turn:relay.example:80', 'turns:relay.example:443?transport=tcp'], username: 'user', credential: 'pass' },
    ]);
    expect(iceServers(env)).toHaveLength(2);
    expect(hasRelay(env)).toBe(true);
  });

  it('ignores incomplete or malformed settings', () => {
    expect(turnServers({ VITE_TURN_URLS: 'turn:relay.example:80', VITE_TURN_USERNAME: 'user' })).toEqual([]);
    expect(turnServers({ VITE_TURN_URLS: 'https://relay.example', VITE_TURN_USERNAME: 'u', VITE_TURN_CREDENTIAL: 'p' })).toEqual([]);
    expect(turnServers({ VITE_TURN_URLS: '', VITE_TURN_USERNAME: 'u', VITE_TURN_CREDENTIAL: 'p' })).toEqual([]);
  });
});
