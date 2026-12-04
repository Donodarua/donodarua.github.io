// Live auction of a player's property: the space, the highest bid, whose turn it is to bid,
// quick raise buttons, and at the end the owner's accept / reject.
import type { ActionBody, GameState } from '@dono-da-rua/game-core';
import { useState } from 'react';
import { spaceIcon } from '../../game/board-style';
import type { PlayerLook } from '../../game/players';
import { money, playerName } from '../../game/text';
import { BottomSheet } from '../BottomSheet';

const RAISES = [10, 50, 100, 500];

interface AuctionSheetProps {
  state: GameState;
  myId: string;
  looks: Map<string, PlayerLook>;
  act: (body: ActionBody) => void;
  onClose: () => void;
}

export function AuctionSheet({ state, myId, looks, act, onClose }: AuctionSheetProps) {
  const [custom, setCustom] = useState('');
  const auction = state.auction;
  if (!auction) return null;
  const space = state.ruleset.board.spaces[auction.space];
  const me = state.players.find((p) => p.id === myId);
  const turnId = auction.bidders[auction.turn] ?? null;
  const myTurn = turnId === myId;
  const inIt = auction.bidders.includes(myId);
  const isSeller = auction.seller === myId;
  const min = Math.max(auction.minBid, auction.highBid + 1);
  const base = auction.highBidder ? auction.highBid : auction.minBid;
  // Before the first bid the buttons start at the minimum; then they raise the current bid.
  const options = auction.highBidder ? RAISES.map((r) => base + r) : [base, ...RAISES.slice(1).map((r) => base + r)];

  const bid = (amount: number) => {
    act({ type: 'bid', amount });
    setCustom('');
  };

  return (
    <BottomSheet title={<span>🔨 Leilão</span>} open onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="rounded-xl bg-stone-800 p-3 text-center">
          <p className="text-lg font-bold">
            {space && spaceIcon(space)} {space?.name}
          </p>
          <p className="text-xs text-stone-400">
            Dono: {isSeller ? 'você' : playerName(state, auction.seller)}
            {space && 'price' in space && ` · tabela ${money(space.price)}`} · mínimo {money(auction.minBid)}
          </p>
          <p className="mt-2 text-3xl font-bold text-amber-300">{auction.highBidder ? money(auction.highBid) : '—'}</p>
          <p className="text-sm text-stone-300">
            {auction.highBidder ? `Maior lance: ${playerName(state, auction.highBidder)}` : 'Ninguém deu lance ainda'}
          </p>
        </div>

        {!auction.closed && (
          <div className="flex flex-wrap justify-center gap-2 text-sm">
            {auction.bidders.map((id) => {
              const look = looks.get(id);
              return (
                <span
                  key={id}
                  className={`rounded-full px-3 py-1 ${id === turnId ? 'bg-amber-400 font-bold text-stone-900' : 'bg-stone-800'}`}
                >
                  {look?.pawn} {look?.name}
                </span>
              );
            })}
          </div>
        )}

        {auction.closed ? (
          isSeller ? (
            <div className="flex flex-col gap-2">
              <p className="text-center text-sm text-stone-300">
                Vender para {playerName(state, auction.highBidder)} por {money(auction.highBid)}?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => act({ type: 'decideAuction', accept: true })}
                  className="min-h-11 rounded-xl bg-amber-400 font-bold text-stone-900"
                >
                  Aceitar
                </button>
                <button
                  type="button"
                  onClick={() => act({ type: 'decideAuction', accept: false })}
                  className="min-h-11 rounded-xl bg-red-900 font-semibold"
                >
                  Recusar
                </button>
              </div>
            </div>
          ) : (
            <p className="text-center text-sm text-stone-400">
              Lances encerrados. Esperando {playerName(state, auction.seller)} aceitar ou recusar.
            </p>
          )
        ) : myTurn ? (
          <div className="flex flex-col gap-2">
            <p className="text-center text-sm text-stone-300">
              Sua vez de dar lance · você tem {money(me?.cash ?? 0)}
            </p>
            <div className="grid grid-cols-4 gap-2">
              {options.map((amount, i) => (
                <button
                  key={amount}
                  type="button"
                  disabled={(me?.cash ?? 0) < amount}
                  onClick={() => bid(amount)}
                  className="min-h-11 rounded-xl bg-stone-700 text-sm font-semibold disabled:opacity-30"
                >
                  {!auction.highBidder && i === 0 ? 'Mínimo' : `+${amount - base}`}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (Number(custom) >= min) bid(Number(custom));
              }}
            >
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                placeholder={`Outro valor (mín. ${min})`}
                className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-stone-600 bg-stone-800 px-3 outline-none focus:border-amber-400"
              />
              <button type="submit" className="min-h-11 rounded-xl bg-amber-400 px-4 font-bold text-stone-900">
                Dar lance
              </button>
            </form>
            <button type="button" onClick={() => act({ type: 'passBid' })} className="min-h-11 rounded-xl bg-red-900 font-semibold">
              Desistir do leilão
            </button>
          </div>
        ) : (
          <p className="text-center text-sm text-stone-400">
            {isSeller
              ? `Você é o dono. Agora: ${playerName(state, turnId)}.`
              : inIt
                ? `Esperando o lance de ${playerName(state, turnId)}...`
                : `Você está fora. Agora: ${playerName(state, turnId)}.`}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
