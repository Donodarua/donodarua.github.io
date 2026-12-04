import type { Session, SessionView } from '../net/session';

// Placeholder until step 4 (test game screen).
export function GameTest({ view }: { view: SessionView; session: Session }) {
  return <p className="text-center text-stone-300">Partida em andamento (rodada {view.game?.round}).</p>;
}
