import React from 'react';
import { TRAINER_BY_ID } from '../data/trainers';
import { calculatePlayerTotalScore } from '../engine/gameLogic';
import { GameState } from '../types/game';
import { CoinIcon, CrownIcon, EnergyIcon } from './GameIcons';

interface VictoryModalProps {
  state: GameState;
  winnerId: string;
  reason: 'bankruptcy' | 'boss' | 'rounds';
  onPlayAgain: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  state,
  winnerId,
  reason,
  onPlayAgain,
}) => {
  const winner = state.players.find((p) => p.id === winnerId) || state.players[0];
  const sorted = [...state.players]
    .map((p) => ({ player: p, score: calculatePlayerTotalScore(state, p) }))
    .sort((a, b) => (a.player.id === winnerId ? -1 : b.player.id === winnerId ? 1 : b.score - a.score));

  const badgeText =
    reason === 'boss' ? '終極魔王制霸' : reason === 'bankruptcy' ? '關都霸主' : '聯盟總冠軍';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="n-plaque animate-pop-banner w-full max-w-xl overflow-hidden rounded-3xl text-center">
        <div className="bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 p-5 text-white border-b-4 border-slate-900 flex flex-col items-center">
          <CrownIcon className="w-12 h-12 mb-1" />
          <div className="n-stroke text-3xl font-black">{winner.name} 獲勝！</div>
          <div className="mt-1 rounded-full bg-black/25 px-4 py-0.5 text-xs font-black">{badgeText}</div>
        </div>

        <div className="p-5 space-y-2.5">
          {sorted.map((entry, idx) => (
            <div
              key={entry.player.id}
              className="flex items-center justify-between rounded-2xl border-3 bg-white px-4 py-2.5"
              style={{ borderColor: entry.player.color }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl font-black text-amber-600">#{idx + 1}</span>
                <img
                  src={TRAINER_BY_ID[entry.player.trainerId].portrait}
                  alt=""
                  className="h-12 w-12 rounded-full border-2 object-cover"
                  style={{ borderColor: entry.player.color }}
                />
                <div className="text-left">
                  <div className="text-base font-black text-slate-900">{entry.player.name}</div>
                  <div className="flex items-center gap-2 text-xs font-black text-slate-600">
                    <span className="flex items-center gap-0.5"><CoinIcon className="w-3.5 h-3.5" />{entry.player.money}</span>
                    <span className="flex items-center gap-0.5"><EnergyIcon className="w-3.5 h-3.5" />{entry.player.energy}</span>
                  </div>
                </div>
              </div>
              <div className="text-xl font-black text-amber-600">{entry.score} pt</div>
            </div>
          ))}

          <button
            onClick={onPlayAgain}
            className="n-btn mt-4 w-full rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 py-3.5 text-xl font-black text-white cursor-pointer"
          >
            <span className="n-stroke-sm">再來一局</span>
          </button>
        </div>
      </div>
    </div>
  );
};
