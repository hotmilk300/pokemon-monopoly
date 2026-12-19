import React from 'react';
import { getPokemonArt, getTierColor, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { sfx } from '../engine/audio';
import {
  calcPokemonCP,
  createOwnedPokemon,
  evaluateBonds,
  getSafariRecruitPrice,
} from '../engine/gameLogic';
import { PlayerState } from '../types/game';
import { CoinIcon } from './GameIcons';

interface SafariModalProps {
  player: PlayerState;
  nodeName: string;
  round: number;
  candidateIds: number[];
  onRecruit: (speciesId: number, price: number) => void;
  onClose: () => void;
}

export const SafariModal: React.FC<SafariModalProps> = ({
  player,
  nodeName,
  round,
  candidateIds,
  onRecruit,
  onClose,
}) => {
  const baseLv = 5 + Math.floor(round / 4);
  const currentBonds = evaluateBonds(player.pokemon);

  return (
    <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs">
      <div className="m-card n-plaque animate-pop-banner w-full max-w-3xl overflow-hidden rounded-3xl">
        {/* Hand-Drawn Manga Safari Park Banner */}
        <div
          className="safari-banner relative h-36 bg-cover bg-center px-5 py-3.5 flex items-end justify-between text-white border-b-4 border-slate-950"
          style={{ backgroundImage: `url('./assets/scenes/wild_forest.jpg')` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
          <div className="relative z-10 flex items-center gap-3">
            <img src="./assets/buildings/safari.png" alt="" className="h-16 w-16 object-contain drop-shadow-lg" />
            <div>
              <div className="n-stroke text-3xl font-black">🎟️ {nodeName}</div>
              <div className="mt-0.5 inline-block rounded-full border-2 border-slate-950 bg-amber-300 px-3 py-0.5 text-xs font-black text-slate-950">
                VIP 三選一
              </div>
            </div>
          </div>

          <div className="n-hud-pill relative z-10 flex items-center gap-2 rounded-full px-4 py-1.5 text-lg font-black text-amber-300">
            <CoinIcon className="w-6 h-6" />
            <span>{player.money.toLocaleString()}</span>
          </div>
        </div>

        {/* 3 Paid Candidate Cards */}
        <div className="safari-body p-5">
          <div className="safari-grid grid grid-cols-1 sm:grid-cols-3 gap-4">
            {candidateIds.map((spId) => {
              const sp = POKEMON_BY_ID[spId];
              if (!sp) return null;
              const price = getSafariRecruitPrice(spId);
              const canAfford = player.money >= price;
              const tierStyle = getTierColor(sp.tier);
              const typeMeta = TYPE_META[sp.type];
              const previewMon = createOwnedPokemon(spId, baseLv, { round });
              const cp = calcPokemonCP(previewMon, player.trainerId);
              const nextBonds = evaluateBonds([...player.pokemon, previewMon]);
              const addsBond = nextBonds.activeBonds.length > currentBonds.activeBonds.length;

              return (
                <div
                  key={spId}
                  className={`relative flex flex-col items-center justify-between rounded-3xl border-4 bg-white p-4 text-center shadow-[4px_4px_0_#0f172a] transition ${
                    canAfford ? 'border-slate-950 hover:-translate-y-1' : 'border-slate-400 opacity-65'
                  }`}
                >
                  {/* Top Badges: Tier + Bond Synergy */}
                  <div className="flex w-full items-center justify-between">
                    <span
                      className="rounded-full border-2 border-slate-950 px-2.5 py-0.5 text-xs font-black text-white"
                      style={{ background: tierStyle.bg }}
                    >
                      {sp.tier}
                    </span>
                    {addsBond ? (
                      <span className="rounded-full border-2 border-slate-950 bg-amber-300 px-2 py-0.5 text-[11px] font-black text-slate-950">
                        ✨ 羈絆＋
                      </span>
                    ) : (
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-black text-white"
                        style={{ background: typeMeta.color }}
                      >
                        {typeMeta.name}
                      </span>
                    )}
                  </div>

                  {/* Artwork */}
                  <img
                    src={getPokemonArt(spId)}
                    alt={sp.name}
                    className="my-2 h-28 w-28 object-contain drop-shadow-xl animate-bob"
                  />

                  {/* Name & Stats */}
                  <div className="text-xl font-black text-slate-950">{sp.name}</div>
                  <div className="mt-1 flex items-center justify-center gap-2 text-xs font-black">
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                      CP {cp}
                    </span>
                    <span className="text-slate-600">Lv.{baseLv}</span>
                  </div>

                  {/* Recruit Button */}
                  <button
                    disabled={!canAfford}
                    onClick={() => {
                      sfx.playRegister();
                      sfx.playCry(spId);
                      onRecruit(spId, price);
                    }}
                    className="n-btn mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 py-2.5 text-lg font-black text-white cursor-pointer"
                  >
                    <CoinIcon className="w-5 h-5" />
                    <span className="n-stroke-sm">₽{price.toLocaleString()}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
              className="n-btn rounded-2xl bg-slate-700 px-7 py-2.5 text-base font-black text-white cursor-pointer"
            >
              離開
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
