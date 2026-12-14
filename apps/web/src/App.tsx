import type { CareerRecord } from '@dono-da-rua/game-core';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AchievementToast } from './components/AchievementToast';
import { ConfirmHost } from './components/ConfirmDialog';
import { trackCareer } from './game/career-tracker';
import { GuestSession } from './net/guest-session';
import { HostSession } from './net/host-session';
import { PeerTransport } from './net/peer-transport';
import { normalizeRoomCode } from './net/room-code';
import type { Session } from './net/session';
import { browserStore, loadHostRoom, loadIdentity } from './net/storage';
import { emptyProfile, loadCareer, loadProfile, saveCareer, saveProfile } from './profile/storage';
import type { Profile } from './profile/types';
import { UpdateBanner } from './pwa/UpdateBanner';
import type { GameRecording } from './net/recording';
import { Home } from './screens/Home';
// Screens most visits never open load on demand.
const Replay = lazy(() => import('./screens/Replay').then((m) => ({ default: m.Replay })));
const ProfileScreen = lazy(() => import('./screens/Profile').then((m) => ({ default: m.ProfileScreen })));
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
  const [career, setCareerState] = useState<CareerRecord>(loadCareer);
  const careerRef = useRef(career);
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile(careerRef.current.achievements));
  const [toasts, setToasts] = useState<string[]>([]);
  const nextToast = useCallback(() => setToasts((queue) => queue.slice(1)), []);
  const setCareer = (record: CareerRecord) => {
    careerRef.current = record;
    saveCareer(record);
    setCareerState(record);
  };
  const [editing, setEditing] = useState(false);
  const [room, setRoom] = useState<ActiveRoom | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [replay, setReplay] = useState<GameRecording | null>(null);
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

  // Statistics and achievements follow the room's game while this browser is in it.
  const session = room?.session ?? null;
  useEffect(() => {
    if (!session) return;
    return trackCareer(session, {
      getRecord: () => careerRef.current,
      onChange: (record, unlocked) => {
        careerRef.current = record;
        saveCareer(record);
        setCareerState(record);
        if (unlocked.length > 0) setToasts((queue) => [...queue, ...unlocked]);
      },
    });
  }, [session]);

  const toast = (
    <>
      <AchievementToast queue={toasts} onDone={nextToast} />
      <UpdateBanner inRoom={room !== null} />
      <ConfirmHost />
    </>
  );

  if (!profile || editing) {
    return (
      <Suspense fallback={<Loading />}>
        <ProfileScreen
          initial={profile ?? emptyProfile()}
          career={career}
          onCancel={profile ? () => setEditing(false) : undefined}
          onSave={(next) => {
            saveProfile(next);
            setProfile(next);
            setEditing(false);
            room?.session.updateProfile(next, careerRef.current.achievements);
          }}
          onImport={(next, record) => {
            setCareer(record);
            saveProfile(next);
            setProfile(next);
            setEditing(false);
            room?.session.updateProfile(next, record.achievements);
          }}
        />
        {toast}
      </Suspense>
    );
  }

  const openHost = (resume: boolean) => {
    const saved = resume ? loadHostRoom(browserStore) : null;
    const transport = new PeerTransport();
    const host = new HostSession({
      transport,
      store: browserStore,
      profile,
      achievements: careerRef.current.achievements,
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
    const guest = new GuestSession({ transport, store: browserStore, profile, achievements: careerRef.current.achievements, code });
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

  if (replay) {
    return (
      <Suspense fallback={<Loading />}>
        <Replay recording={replay} onClose={() => setReplay(null)} />
      </Suspense>
    );
  }

  if (room) {
    return (
      <>
        <Room session={room.session} host={room.host} transport={room.transport} onLeave={leave} onEditProfile={() => setEditing(true)} />
        {toast}
      </>
    );
  }

  return (
    <>
      <Home
        profile={profile}
        career={career}
        initialCode={initialCode}
        savedRoomCode={savedRoom?.code ?? null}
        notice={notice}
        onEditProfile={() => setEditing(true)}
        onCreate={() => openHost(false)}
        onResume={() => openHost(true)}
        onJoin={join}
        onReplay={setReplay}
      />
      {toast}
    </>
  );
}

function Loading() {
  return <p className="p-6 text-center text-stone-400">Carregando...</p>;
}
