import { useEffect, useRef, useState } from 'react';
import { CHAT_MAX_LENGTH } from '../net/protocol';
import type { Session, SessionView } from '../net/session';
import { Avatar, PlayerName } from './PlayerCard';

interface ChatProps {
  view: SessionView;
  session: Session;
  open: boolean;
  onClose: () => void;
}

export function ChatPanel({ view, session, open, onClose }: ChatProps) {
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (open) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [open, view.chat.length]);

  if (!open) return null;
  const profileOf = (id: string) => view.lobby?.players.find((p) => p.id === id)?.profile;

  return (
    <div className="fixed inset-x-0 bottom-16 z-20 mx-auto flex max-h-[60dvh] max-w-lg flex-col rounded-t-2xl border border-stone-700 bg-stone-900 shadow-2xl">
      <header className="flex items-center justify-between border-b border-stone-800 px-4 py-2">
        <h2 className="font-bold">💬 Chat da sala</h2>
        <button type="button" onClick={onClose} className="min-h-11 px-3 text-stone-400" aria-label="Fechar chat">
          ✕
        </button>
      </header>
      <ol ref={list} className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
        {view.chat.length === 0 && <li className="text-center text-sm text-stone-500">Ninguém falou nada ainda.</li>}
        {view.chat.map((message) => {
          if (message.system) {
            return (
              <li key={message.id} className="rounded-xl bg-emerald-950/70 px-3 py-2 text-center text-sm text-emerald-100">
                {message.text}
              </li>
            );
          }
          const profile = profileOf(message.playerId);
          const mine = message.playerId === view.myId;
          return (
            <li key={message.id} className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              {profile && <Avatar profile={profile} size={28} />}
              <div className={`max-w-[75%] rounded-2xl px-3 py-1.5 ${mine ? 'bg-amber-400 text-stone-900' : 'bg-stone-800'}`}>
                {!mine && profile && <PlayerName profile={profile} className="block text-xs" />}
                <p className="text-sm break-words whitespace-pre-wrap">{message.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <form
        className="flex gap-2 border-t border-stone-800 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) {
            session.sendChat(text);
            setText('');
          }
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={CHAT_MAX_LENGTH}
          placeholder="Escreva uma mensagem"
          className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-stone-600 bg-stone-800 px-3 outline-none focus:border-amber-400"
        />
        <button type="submit" className="min-h-11 rounded-xl bg-amber-400 px-4 font-bold text-stone-900">
          Enviar
        </button>
      </form>
    </div>
  );
}
