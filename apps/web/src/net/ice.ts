// ICE servers for the WebRTC connections (game data and voice).
//
// STUN finds each player's public address, which is enough when at least one side's network
// allows direct connections. Many phone carriers and home providers (CGNAT) do not, and then the
// traffic must go through a TURN relay. PeerJS's own free TURN servers (eu-0/us-0.turn.peerjs.com)
// no longer exist, so the relay comes from a free account set at build time:
//   VITE_TURN_URLS        comma-separated, e.g. "turn:a.example:80,turns:a.example:443?transport=tcp"
//   VITE_TURN_USERNAME
//   VITE_TURN_CREDENTIAL
// They end up in the public page anyway (every browser needs them), so they are not secrets in the
// strict sense; keeping them out of the repository just avoids casual reuse.

export interface TurnEnv {
  VITE_TURN_URLS?: string | undefined;
  VITE_TURN_USERNAME?: string | undefined;
  VITE_TURN_CREDENTIAL?: string | undefined;
}

/** Free public STUN servers, checked working on 2026-12-19. */
export const STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun.cloudflare.com:3478',
  'stun:global.stun.twilio.com:3478',
];

/** TURN entries from the build settings, or an empty list when they are missing or incomplete. */
export function turnServers(env: TurnEnv): RTCIceServer[] {
  const urls = (env.VITE_TURN_URLS ?? '')
    .split(',')
    .map((url) => url.trim())
    .filter((url) => /^turns?:/.test(url));
  const username = env.VITE_TURN_USERNAME?.trim();
  const credential = env.VITE_TURN_CREDENTIAL?.trim();
  if (urls.length === 0 || !username || !credential) return [];
  return [{ urls, username, credential }];
}

export function iceServers(env: TurnEnv): RTCIceServer[] {
  return [{ urls: STUN_URLS }, ...turnServers(env)];
}

/** Whether this build can relay traffic for players whose networks block direct connections. */
export function hasRelay(env: TurnEnv): boolean {
  return turnServers(env).length > 0;
}
