import React, { useState } from 'react';
import { getPokemonArt } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { EventCard, PlayerState } from '../types/game';

interface EventModalProps {
  card: EventCard;
  player: PlayerState;
  onResolve: (choiceOutcome?: 'safe' | 'risk') => void;
}

export const EventModal: React.FC<EventModalProps> = ({ card, player, onResolve }) => {
  const [busy, setBusy] = useState(false);

  const preview = card.effect({
    money: player.money,
    energy: player.energy,
    hasPokemon: player.pokemon.length > 0,
    isRocket: player.trainerId === 'rocket',
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="n-plaque animate-pop-banner w-full max-w-md overflow-hidden rounded-3xl text-center">
        <div className="bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600 px-5 py-3.5 text-white border-b-4 border-slate-900">
          <div className="n-stroke text-2xl font-black">{card.title}</div>
        </div>

        <div className="flex flex-col items-center p-5">
          {card.pokemonArtId ? (
            <img
              src={getPokemonArt(card.pokemonArtId)}
              alt=""
              className="h-36 w-36 object-contain drop-shadow-2xl animate-bob"
            />
          ) : (
            <div className="text-7xl my-3 animate-bob">{card.emoji}</div>
          )}

          <p className="mt-2 text-sm font-black text-slate-700 leading-snug">{card.description}</p>

          {!card.choices ? (
            <>
              <div className="mt-3.5 w-full rounded-2xl border-3 border-amber-500 bg-amber-100/80 px-4 py-2.5 text-base font-black text-amber-950">
                {preview.summary}
              </div>
              <button
                onClick={() => {
                  sfx.playCoin();
                  onResolve();
                }}
                className="n-btn mt-4 w-full rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3 text-lg font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">確認</span>
              </button>
            </>
          ) : (
            <div className="mt-4 grid w-full grid-cols-1 gap-2.5">
              {card.choices.map((ch) => (
                <button
                  key={ch.label}
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    sfx.playClick();
                    onResolve(ch.outcome === 'risk' ? 'risk' : 'safe');
                  }}
                  className={`n-btn rounded-2xl px-4 py-3 text-center text-white cursor-pointer ${
                    ch.outcome === 'risk'
                      ? 'bg-gradient-to-b from-rose-500 to-purple-700'
                      : 'bg-gradient-to-b from-emerald-400 to-teal-600'
                  }`}
                >
                  <div className="n-stroke-sm text-base font-black">{ch.label}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
