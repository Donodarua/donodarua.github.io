// Details of one board space: price, rent table, buildings, owner.
import { baseRent, mortgageValue, rentFor, type GameState } from '@dono-da-rua/game-core';
import { groupColor, GROUP_LABELS, propertyIcon, spaceIcon } from '../../game/board-style';
import type { PlayerLook } from '../../game/players';
import { money } from '../../game/text';
import { BottomSheet } from '../BottomSheet';

const LEVELS = ['Sem casas', '1 casa', '2 casas', '3 casas', '4 casas', 'Hotel'];

const ABOUT: Record<string, string> = {
  start: 'Quem passa por aqui recebe o bônus da Largada.',
  jail: 'Quem só está passando está apenas visitando.',
  freeParking: 'Descanso: nada acontece aqui.',
  goToJail: 'Quem cai aqui vai direto para a prisão, sem passar pela Largada.',
};

interface SpaceSheetProps {
  state: GameState;
  index: number | null;
  looks: Map<string, PlayerLook>;
  onClose: () => void;
}

export function SpaceSheet({ state, index, looks, onClose }: SpaceSheetProps) {
  const space = index === null ? undefined : state.ruleset.board.spaces[index];
  if (index === null || !space) return null;
  const prop = state.properties[index] ?? null;
  const owner = prop?.owner ? looks.get(prop.owner) : null;
  const board = state.ruleset.board;

  const title = (
    <span className="flex items-center gap-2">
      {space.kind === 'property' && (
        <span className="inline-block h-4 w-4 rounded" style={{ background: groupColor(space.group) }} aria-hidden />
      )}
      {spaceIcon(space) ?? propertyIcon(space)} {space.name}
    </span>
  );

  return (
    <BottomSheet title={title} open onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm">
        {'price' in space && (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Preço: <b>{money(space.price)}</b>
            </span>
            <span>
              Hipoteca: <b>{money(mortgageValue(space.price))}</b>
            </span>
            {!state.properties[index]?.owner && (
              <span>
                Aluguel sem dono: <b>{money(baseRent(space.price))}</b>
              </span>
            )}
            {space.kind === 'property' && (
              <span>
                Construção: <b>{money(space.buildCost)}</b> cada
              </span>
            )}
          </div>
        )}

        {prop && (
          <p className="rounded-lg bg-stone-800 px-3 py-2">
            {owner ? (
              <>
                Dono:{' '}
                <b style={{ color: owner.color }}>
                  {owner.pawn} {owner.name}
                </b>
                {prop.mortgaged && ' · hipotecada'}
                {prop.level > 0 && ` · ${LEVELS[prop.level]?.toLowerCase()}`}
                {!prop.mortgaged && space.kind !== 'utility' && (
                  <>
                    {' '}
                    · aluguel agora: <b>{money(rentFor(state, index, 0))}</b>
                  </>
                )}
              </>
            ) : (
              'Ainda à venda.'
            )}
          </p>
        )}

        {space.kind === 'property' && (
          <>
            <p className="text-stone-400">
              Grupo {GROUP_LABELS[space.group] ?? space.group}. Com o grupo completo, o aluguel sem casas dobra.
            </p>
            <table className="w-full">
              <tbody>
                {space.rents.map((rent, level) => (
                  <tr key={level} className={prop?.level === level && prop.owner ? 'font-bold text-amber-300' : ''}>
                    <td className="py-0.5">{LEVELS[level]}</td>
                    <td className="py-0.5 text-right">{money(rent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {space.kind === 'transit' && (
          <table className="w-full">
            <tbody>
              {board.transitRents.map((rent, i) => (
                <tr key={i}>
                  <td className="py-0.5">
                    Dono com {i + 1} {i === 0 ? 'linha' : 'linhas'}
                  </td>
                  <td className="py-0.5 text-right">{money(rent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {space.kind === 'utility' &&
          (new Set(board.utilityMultipliers).size === 1 ? (
            <p>
              Quem cai aqui paga {money(board.utilityMultipliers[0] ?? 0)} por ponto dos dados. Exemplo: dados somam 6, paga{' '}
              {money((board.utilityMultipliers[0] ?? 0) * 6)}.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {board.utilityMultipliers.map((m, i) => (
                <li key={i}>
                  Dono com {i + 1} {i === 0 ? 'companhia' : 'companhias'}: {money(m)} por ponto dos dados
                </li>
              ))}
            </ul>
          ))}

        {space.kind === 'tax' && <p>Quem cai aqui paga {money(space.amount)} ao banco.</p>}
        {space.kind === 'card' && <p>Quem cai aqui tira uma carta de {space.deck === 'luck' ? 'Sorte' : 'Revés'}.</p>}
        {space.kind === 'freeParking' && state.config.houseRules.freeParkingJackpot && (
          <p>
            Prêmio acumulado: <b>{money(state.freeParkingPot)}</b>
          </p>
        )}
        {ABOUT[space.kind] && <p>{ABOUT[space.kind]}</p>}
      </div>
    </BottomSheet>
  );
}
