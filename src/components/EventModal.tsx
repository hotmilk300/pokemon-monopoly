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
  const isNativeMorandi =
    artSrc.includes('snorlax_nap.jpg') || artSrc.includes('center_heal.jpg');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2E2926]/55 p-4 backdrop-blur-[2px]">
      <div className="n-plaque animate-pop-banner w-full max-w-lg overflow-hidden rounded-3xl text-center">
        {/* Full-Bleed Morandi Acrylic-Marker Manga Storyboard Panel */}
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b-[3.5px] border-[#3B3532] bg-[#F5F0E6]">
          <img
            src={artSrc}
            alt={card.title}
            className={`h-full w-full object-cover ${isNativeMorandi ? '' : 'morandi-soft-filter'}`}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2F2A27]/78 via-transparent to-transparent" />

          {/* Top-Left Variant Tag Pill (Shows which of the 3 differential twists rolled!) */}
          <div className="absolute left-3 top-3 rounded-full border-[2.5px] border-[#3B3532] bg-[#ECD8A4] px-3 py-0.5 text-xs font-black text-[#3B3532] shadow-[2px_2px_0_#3B3532]">
            {variantTag}
          </div>

          {/* Featured Pokémon Pop-In for Events Sharing a Scene Backdrop */}
          {!card.isCustomArt && card.pokemonArtId && (
            <img
              src={getPokemonArt(card.pokemonArtId)}
              alt=""
              className="animate-bob pointer-events-none absolute bottom-10 right-4 h-28 w-28 object-contain drop-shadow-[0_6px_10px_rgba(59,53,50,0.55)]"
            />
          )}

          {/* Bold Comic Title Ribbon over bottom of artwork */}
          <div className="absolute inset-x-0 bottom-0 px-4 pb-2.5 pt-6 text-left">
            <div className="n-stroke text-2xl sm:text-3xl font-black text-[#FAF6EE] leading-tight">
              {card.title}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center p-4 sm:p-5">
          <p className="text-sm font-black text-[#524A44] leading-snug">{activeDesc}</p>

          {!activeChoices ? (
            <>
              <div className="mt-3 w-full rounded-2xl border-[2.5px] border-[#3B3532] bg-[#EFE3C8] px-4 py-2.5 text-base font-black text-[#3B3532] shadow-[3px_3px_0_#3B3532]">
                {preview.summary}
              </div>
              <button
                onClick={() => {
                  sfx.playCoin();
                  onResolve();
                }}
                className="n-btn mt-3.5 w-full rounded-2xl bg-gradient-to-b from-[#DFB87A] to-[#C89B5B] py-3 text-xl font-black text-[#FAF6EE] cursor-pointer"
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
                  className={`n-btn rounded-2xl px-4 py-2.5 text-center text-[#FAF6EE] cursor-pointer ${
                    ch.outcome === 'risk'
                      ? 'bg-gradient-to-b from-[#C7858E] to-[#A66A78]'
                      : 'bg-gradient-to-b from-[#8EB296] to-[#71967B]'
                  }`}
                >
                  <div className="n-stroke-sm text-base font-black">{ch.label}</div>
                  {ch.sublabel && (
                    <div className="text-[11px] font-bold text-[#FAF6EE]/92">{ch.sublabel}</div>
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
