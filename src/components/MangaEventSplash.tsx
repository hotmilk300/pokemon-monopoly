import React, { useEffect } from 'react';
import { getPokemonArt } from '../data/pokemon';
import { MangaEventSplash as SplashData } from '../types/game';

interface MangaEventSplashProps {
  splash: SplashData;
  onDismiss: () => void;
}

export const MangaEventSplash: React.FC<MangaEventSplashProps> = ({ splash, onDismiss }) => {
  useEffect(() => {
    const ms = splash.autoCloseMs ?? 1500;
    const t = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(t);
  }, [splash.id, splash.autoCloseMs, onDismiss]);

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px] cursor-pointer"
    >
      <div className="animate-pop-banner relative w-full max-w-xl overflow-hidden rounded-3xl border-[5px] border-slate-950 bg-white shadow-[10px_10px_0_#0f172a]">
        {/* Full-Bleed Hand-Drawn Manga Event Illustration */}
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <img
            src={splash.image}
            alt=""
            className="h-full w-full object-cover"
          />

          {/* Trainer Portrait Corner Comic Cut-In */}
          {splash.trainerPortrait && (
            <img
              src={splash.trainerPortrait}
              alt=""
              className="absolute left-4 top-4 h-20 w-20 rounded-2xl border-4 border-slate-950 bg-white object-cover shadow-[4px_4px_0_#0f172a]"
            />
          )}

          {/* Featured Pokémon Pop-Out */}
          {splash.pokemonId && (
            <img
              src={getPokemonArt(splash.pokemonId)}
              alt=""
              className="animate-bob absolute right-5 top-3 h-28 w-28 object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.5)]"
            />
          )}

          {/* Bold Zero-Prose Manga Action Stamp Banner */}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1 px-4">
            <div
              className="n-skew rounded-2xl border-4 border-slate-950 px-7 py-2 shadow-[5px_5px_0_#0f172a]"
              style={{ background: splash.accent }}
            >
              <div className="n-unskew n-stroke text-3xl font-black text-white tracking-wider">
                {splash.badge}
              </div>
            </div>
            {splash.subBadge && (
              <div className="rounded-full border-3 border-slate-950 bg-white px-4 py-0.5 text-base font-black text-slate-950 shadow">
                {splash.subBadge}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
