import { useSyncExternalStore } from 'react';
import type { Session, SessionView } from '../net/session';

export function useSession(session: Session): SessionView {
  return useSyncExternalStore(session.subscribe, session.getView, session.getView);
}
