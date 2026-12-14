import { BOT_LEVELS, MAX_PLAYERS, MIN_PLAYERS } from '@dono-da-rua/game-core';
import { useState } from 'react';
import { HostStatus } from '../components/HostStatus';
import { PlayerCard } from '../components/PlayerCard';
import { RoomSettings } from '../components/RoomSettings';
import { BOT_LEVEL_LABEL, IDLE_CHOICES, TAKEOVER_CHOICES } from '../net/protocol';
import { inviteLink } from '../net/room-code';
import type { HostControls, SessionView } from '../net/session';

interface LobbyProps {
  view: SessionView;
  host: HostControls | null;
}

export function Lobby({ view, host }: LobbyProps) {
  const [copied, setCopied] = useState(false);
  const lobby = view.lobby;
  if (!lobby) return <p className="p-6 text-center text-stone-300">Entrando na sala...</p>;

  const link = inviteLink(view.code, window.location.href);
  const canShare = typeof navigator.share === 'function';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2_000);
    } catch {
      window.prompt('Copie o link da sala:', link);
    }
  };
  const share = () => {
    void navigator.share({ title: 'Dono da Rua', text: `Entra na minha sala do Dono da Rua! Código ${view.code}`, url: link }).catch(() => undefined);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-stone-800 p-4">
        <span className="text-xs font-bold tracking-wide text-stone-400 uppercase">Código da sala</span>
        <span className="font-mono text-4xl font-black tracking-[0.25em] text-amber-400">{view.code}</span>
        <div className="flex w-full gap-2">
          <button type="button" onClick={() => void copy()} className="min-h-11 flex-1 rounded-xl bg-stone-700 font-semibold">
            {copied ? '✅ Copiado' : '🔗 Copiar link'}
          </button>
          {canShare && (
            <button type="button" onClick={share} className="min-h-11 flex-1 rounded-xl bg-stone-700 font-semibold">
              📤 Compartilhar
            </button>
          )}
        </div>
      </section>

      {host && <HostStatus />}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">
          Jogadores ({lobby.players.length}/6)
        </h2>
        <ul className="flex flex-col gap-2">
          {lobby.players.map((player) => (
            <li key={player.id} className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-3">
              <PlayerCard profile={player.profile} online={player.online} isHost={player.isHost} isMe={player.id === view.myId} />
              {player.bot && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="rounded-full bg-sky-900 px-2 py-0.5 font-semibold text-sky-100">🤖 Bot</span>
                  {host ? (
                    <>
                      <select
                        value={player.bot}
                        onChange={(e) => host.setBotLevel(player.id, e.target.value as (typeof BOT_LEVELS)[number])}
                        aria-label="Nível do bot"
                        className="min-h-9 rounded-lg border-2 border-stone-600 bg-stone-900 px-2"
                      >
                        {BOT_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {BOT_LEVEL_LABEL[level]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => host.removeBot(player.id)}
                        className="ml-auto min-h-9 rounded-lg bg-stone-700 px-3 font-semibold"
                      >
                        Tirar
                      </button>
                    </>
                  ) : (
                    <span className="text-stone-300">{BOT_LEVEL_LABEL[player.bot]}</span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {host && (
        <section className="flex flex-col gap-2 rounded-2xl bg-stone-800 p-4">
          <h2 className="text-sm font-bold tracking-wide text-stone-300 uppercase">🤖 Adicionar bot</h2>
          <div className="grid grid-cols-3 gap-2">
            {BOT_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                disabled={lobby.players.length >= MAX_PLAYERS}
                onClick={() => host.addBot(level)}
                className="min-h-11 rounded-xl bg-stone-700 font-semibold disabled:opacity-40"
              >
                {BOT_LEVEL_LABEL[level]}
              </button>
            ))}
          </div>
          <p className="text-xs text-stone-400">
            Fácil compra quase tudo e nunca negocia. Médio compra com critério, constrói e aceita boas trocas. Difícil guarda
            reserva, bloqueia grupos e propõe trocas.
          </p>
        </section>
      )}

      <section className="flex flex-col gap-1 rounded-2xl bg-stone-800 p-4">
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm">Se alguém cair, o bot assume depois de</span>
          <select
            value={lobby.takeoverSec === null ? 'never' : String(lobby.takeoverSec)}
            disabled={!host}
            onChange={(e) => host?.setTakeover(e.target.value === 'never' ? null : Number(e.target.value))}
            className="min-h-9 rounded-lg border-2 border-stone-600 bg-stone-900 px-2 disabled:opacity-60"
          >
            {TAKEOVER_CHOICES.map((sec) => (
              <option key={String(sec)} value={sec === null ? 'never' : String(sec)}>
                {sec === null ? 'nunca' : sec < 60 ? `${sec} s` : `${sec / 60} min`}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-stone-400">Quem voltar com o mesmo navegador retoma o controle na hora.</p>
        <label className="mt-2 flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm">Se alguém demorar para jogar, o bot assume depois de</span>
          <select
            value={lobby.idleSec === null || lobby.idleSec === undefined ? 'never' : String(lobby.idleSec)}
            disabled={!host}
            onChange={(e) => host?.setIdleTakeover(e.target.value === 'never' ? null : Number(e.target.value))}
            className="min-h-9 rounded-lg border-2 border-stone-600 bg-stone-900 px-2 disabled:opacity-60"
          >
            {IDLE_CHOICES.map((sec) => (
              <option key={String(sec)} value={sec === null ? 'never' : String(sec)}>
                {sec === null ? 'nunca' : sec < 60 ? `${sec} s` : `${sec / 60} min`}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-stone-400">A pessoa retoma o controle assim que tocar na tela.</p>
      </section>

      <RoomSettings config={lobby.config} canEdit={host !== null} onChange={(overrides) => host?.updateConfig(overrides)} />

      {host ? (
        <button
          type="button"
          disabled={lobby.players.length < MIN_PLAYERS}
          onClick={() => host.startGame()}
          className="min-h-14 rounded-xl bg-amber-400 text-lg font-bold text-stone-900 disabled:opacity-40"
        >
          {lobby.players.length < MIN_PLAYERS ? 'Aguardando mais jogadores...' : 'Começar a partida'}
        </button>
      ) : (
        <p className="rounded-xl bg-stone-800 p-3 text-center text-stone-300">Aguardando o anfitrião começar a partida...</p>
      )}
    </div>
  );
}
