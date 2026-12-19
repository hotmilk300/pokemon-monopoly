import React, { useEffect } from 'react';
import { getPokemonArt } from '../data/pokemon';
import { MangaEventSplash as SplashData } from '../types/game';

interface MangaEventSplashProps {
  splash: SplashData;
  onDismiss: () => void;
}

export const MangaEventSplash: React.FC<MangaEventSplashProps> = ({ splash, onDismiss }) => {
  useEffect(() => {
    const ms = splash.autoCloseMs ?? 2000;
    const t = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(t);
  }, [splash.id, splash.autoCloseMs, onDismiss]);

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px] cursor-pointer"
    >
      <div className="animate-pop-banner relative w-full max-w-xl overflow-hidden rounded-3xl border-[5px] border-slate-950 bg-white shadow-[10px_10px_0_#0f172a]">
        {/* Full-Bleed Hand-Drawn Manga Event / Skill Cut-In Panel */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
          <img
            src={splash.image}
            alt=""
            className={`h-full w-full object-cover ${splash.isSkillCutIn ? 'scale-108 brightness-95' : ''}`}
          />

          {/* Subtle Click-to-Skip Hint */}
          <div className="pointer-events-none absolute right-3 top-2.5 z-30 rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-black text-white/90">
            點擊跳過 ▸
          </div>

          {splash.isSkillCutIn ? (
            <>
              {/* Dramatic Anime Speed-Line Overlay for Trainer Active Skill Cut-In! */}
              <div
                className="pointer-events-none absolute inset-0 opacity-35"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg at 50% 45%, rgba(255,255,255,0.65) 0deg 8deg, transparent 8deg 20deg)',
                }}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/30" />

              {/* Huge Cropped Trainer Manga Portrait Cut-In on Left */}
              {splash.trainerPortrait && (
                <div className="absolute left-5 top-4 h-36 w-36 overflow-hidden rounded-3xl border-4 border-slate-950 bg-white shadow-[6px_6px_0_#0f172a] ring-4 ring-yellow-300">
                  <img
                    src={splash.trainerPortrait}
                    alt=""
                    className="h-full w-full object-cover object-top scale-105"
                  />
                </div>
              )}

              {/* Huge Partner Pokémon Action Pop-Out on Right */}
              {splash.pokemonId && (
                <img
                  src={getPokemonArt(splash.pokemonId)}
                  alt=""
                  className="animate-bob absolute right-5 top-3 h-40 w-40 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.75)]"
                />
              )}
            </>
          ) : (
            <>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
              {/* Trainer Portrait Corner Comic Cut-In */}
              {splash.trainerPortrait && (
                <img
                  src={splash.trainerPortrait}
                  alt=""
                  className="absolute left-4 top-4 h-20 w-20 rounded-2xl border-4 border-slate-950 bg-white object-cover object-top shadow-[4px_4px_0_#0f172a]"
                />
              )}

              {/* Featured Pokémon Pop-Out */}
              {splash.pokemonId && (
                <img
                  src={getPokemonArt(splash.pokemonId)}
                  alt=""
                  className="animate-bob absolute right-5 top-3 h-32 w-32 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
                />
              )}
            </>
          )}

          {/* Bold Zero-Prose Manga Action Stamp Banner */}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1 px-4">
            <div
              className="n-skew rounded-2xl border-4 border-slate-950 px-6 py-1.5 shadow-[5px_5px_0_#0f172a]"
              style={{ background: splash.accent }}
            >
              <div className="n-unskew n-stroke text-2xl sm:text-3xl font-black text-white tracking-wider text-center">
                {splash.badge}
              </div>
            </div>
            {splash.subBadge && (
              <div className="rounded-full border-3 border-slate-950 bg-white px-4 py-0.5 text-sm sm:text-base font-black text-slate-950 shadow">
                {splash.subBadge}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
