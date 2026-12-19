import React, { useState } from 'react';
import { getPokemonArt } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { EventCard, PlayerState } from '../types/game';

interface EventModalProps {
  card: EventCard;
  variantIdx?: number;
  player: PlayerState;
  onResolve: (choiceOutcome?: 'safe' | 'risk') => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  card,
  variantIdx = 0,
  player,
  onResolve,
}) => {
  const [busy, setBusy] = useState(false);

  const variant = card.variants?.[variantIdx] || card.variants?.[0];
  const activeDesc = variant ? variant.description : card.description;
  const activeChoices = variant ? variant.choices : card.choices;
  const activeEffect = variant ? variant.effect : card.effect;
  const variantTag = variant?.tag || `${card.emoji} 命運事件`;

  const preview = activeEffect({
    money: player.money,
    energy: player.energy,
    hasPokemon: player.pokemon.length > 0,
    isRocket: player.trainerId === 'rocket',
  });

  const artSrc = card.illustration || './assets/events/payday_coins.jpg';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="n-plaque animate-pop-banner w-full max-w-lg overflow-hidden rounded-3xl text-center">
        {/* Full-Bleed Hand-Drawn Manga Event Comic Panel! */}
        <div className="relative aspect-[16/10] w-full overflow-hidden border-b-4 border-slate-950 bg-slate-900">
          <img
            src={artSrc}
            alt={card.title}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/20" />

          {/* Top-Left Variant Tag Pill (Shows which of the 3 differential twists rolled!) */}
          <div className="absolute left-3 top-3 rounded-full border-3 border-slate-950 bg-amber-300 px-3 py-0.5 text-xs font-black text-slate-950 shadow-[2px_2px_0_#0f172a]">
            {variantTag}
          </div>

          {/* Featured Pokémon Pop-In for Events Sharing a Scene Backdrop */}
          {!card.isCustomArt && card.pokemonArtId && (
            <img
              src={getPokemonArt(card.pokemonArtId)}
              alt=""
              className="animate-bob pointer-events-none absolute bottom-10 right-4 h-28 w-28 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]"
            />
          )}

          {/* Bold Comic Title Ribbon over bottom of artwork */}
          <div className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-6 text-left">
            <div className="n-stroke text-2xl sm:text-3xl font-black text-white leading-tight">
              {card.title}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center p-4 sm:p-5">
          <p className="text-sm font-black text-slate-700 leading-snug">{activeDesc}</p>

          {!activeChoices ? (
            <>
              <div className="mt-3 w-full rounded-2xl border-3 border-slate-950 bg-amber-200/90 px-4 py-2.5 text-base font-black text-slate-950 shadow-[3px_3px_0_#0f172a]">
                {preview.summary}
              </div>
              <button
                onClick={() => {
                  sfx.playCoin();
                  onResolve();
                }}
                className="n-btn mt-3.5 w-full rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3 text-xl font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">確認</span>
              </button>
            </>
          ) : (
            <div className="mt-3.5 grid w-full grid-cols-1 gap-2.5">
              {activeChoices.map((ch) => (
                <button
                  key={ch.label}
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    sfx.playClick();
                    onResolve(ch.outcome === 'risk' ? 'risk' : 'safe');
                  }}
                  className={`n-btn rounded-2xl px-4 py-2.5 text-center text-white cursor-pointer ${
                    ch.outcome === 'risk'
                      ? 'bg-gradient-to-b from-rose-500 to-purple-700'
                      : 'bg-gradient-to-b from-emerald-400 to-teal-600'
                  }`}
                >
                  <div className="n-stroke-sm text-base font-black">{ch.label}</div>
                  {ch.sublabel && (
                    <div className="text-[11px] font-bold text-white/90">{ch.sublabel}</div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
