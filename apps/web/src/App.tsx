import { useEffect, useMemo, useRef, useState } from 'react';
import { GuestSession } from './net/guest-session';
import { HostSession } from './net/host-session';
import { PeerTransport } from './net/peer-transport';
import { normalizeRoomCode } from './net/room-code';
import type { Session } from './net/session';
import { browserStore, loadHostRoom, loadIdentity } from './net/storage';
import { emptyProfile, loadProfile, saveProfile } from './profile/storage';
import type { Profile } from './profile/types';
import { Home } from './screens/Home';
import { ProfileScreen } from './screens/Profile';
import { Room } from './screens/Room';

interface ActiveRoom {
  session: Session;
  host: HostSession | null;
  transport: PeerTransport;
}

function codeFromUrl(): string {
  const raw = new URLSearchParams(window.location.search).get('sala') ?? '';
  return normalizeRoomCode(raw) ?? '';
}

function setUrlCode(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set('sala', code);
  else url.searchParams.delete('sala');
  window.history.replaceState(null, '', url);
}

export function App() {
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [editing, setEditing] = useState(false);
  const [room, setRoom] = useState<ActiveRoom | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const initialCode = useMemo(codeFromUrl, []);
  const savedRoom = room ? null : loadHostRoom(browserStore);
  const autoJoined = useRef(false);

  // After a reload, go straight back to the room this browser was already in.
  useEffect(() => {
    if (autoJoined.current || !profile || !initialCode) return;
    autoJoined.current = true;
    if (savedRoom?.code === initialCode) openHost(true);
    else if (loadIdentity(browserStore, initialCode)) join(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!profile || editing) {
    return (
      <ProfileScreen
        initial={profile ?? emptyProfile()}
        onCancel={profile ? () => setEditing(false) : undefined}
        onSave={(next) => {
          saveProfile(next);
          setProfile(next);
          setEditing(false);
          room?.session.updateProfile(next);
        }}
      />
    );
  }

  const openHost = (resume: boolean) => {
    const saved = resume ? loadHostRoom(browserStore) : null;
    const transport = new PeerTransport();
    const host = new HostSession({
      transport,
      store: browserStore,
      profile,
      ...(saved ? { resume: saved } : {}),
    });
    const unsubscribe = host.subscribe(() => {
      const { code, status } = host.getView();
      if (status === 'open' && code) {
        setUrlCode(code);
        unsubscribe();
      }
    });
    void host.start();
    setNotice(null);
    setRoom({ session: host, host, transport });
  };

  const join = (code: string) => {
    const transport = new PeerTransport();
    const guest = new GuestSession({ transport, store: browserStore, profile, code });
    void guest.start();
    setUrlCode(code);
    setNotice(null);
    setRoom({ session: guest, host: null, transport });
  };

  const leave = () => {
    room?.session.leave();
    setUrlCode(null);
    setRoom(null);
  };

  if (room) {
    return (
      <Room
        session={room.session}
        host={room.host}
        transport={room.transport}
        onLeave={leave}
        onEditProfile={() => setEditing(true)}
      />
    );
  }

  return (
    <Home
      profile={profile}
      initialCode={initialCode}
      savedRoomCode={savedRoom?.code ?? null}
      notice={notice}
      onEditProfile={() => setEditing(true)}
      onCreate={() => openHost(false)}
      onResume={() => openHost(true)}
      onJoin={join}
    />
  );
}
