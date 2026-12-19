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

  const isNativeMorandi =
    splash.image.includes('snorlax_nap.jpg') ||
    splash.image.includes('center_heal.jpg') ||
    splash.image.includes('/trainers/');

  return (
    <div
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2E2926]/48 p-4 backdrop-blur-[1.5px] cursor-pointer"
    >
      <div className="animate-pop-banner relative w-full max-w-xl overflow-hidden rounded-3xl border-[4px] border-[#3B3532] bg-[#FAF6EE] shadow-[8px_8px_0_rgba(59,53,50,0.85)]">
        {/* Full-Bleed Morandi Acrylic-Marker Manga Panel (NO B&W speedlines!) */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F5F0E6]">
          <img
            src={splash.image}
            alt=""
            className={`h-full w-full object-cover ${isNativeMorandi ? '' : 'morandi-soft-filter'} ${
              splash.isSkillCutIn ? 'scale-104 brightness-[1.02]' : ''
            }`}
          />

          {/* Subtle Click-to-Skip Hint */}
          <div className="pointer-events-none absolute right-3 top-2.5 z-30 rounded-full border border-[#3B3532]/30 bg-[#FAF6EE]/88 px-2.5 py-0.5 text-[11px] font-black text-[#3B3532]">
            點擊跳過 ▸
          </div>

          {splash.isSkillCutIn ? (
            <>
              {/* Soft Pastel Warm Veil for Morandi Trainer Skill Cut-In (Zero B&W Lines) */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2F2A27]/72 via-[#FAF6EE]/10 to-transparent" />

              {/* Tall Vertical Comic Cut-In Card Showing Trainer's Morandi Portrait */}
              {splash.trainerPortrait && (
                <div className="absolute left-5 top-3.5 h-44 w-32 overflow-hidden rounded-2xl border-[3.5px] border-[#3B3532] bg-[#FAF6EE] shadow-[5px_5px_0_#3B3532] ring-3 ring-[#E8D5A3]">
                  <img
                    src={splash.trainerPortrait}
                    alt=""
                    className="h-full w-full object-cover object-[50%_38%]"
                  />
                </div>
              )}

              {/* Partner Pokémon Action Pop-Out on Right */}
              {splash.pokemonId && (
                <img
                  src={getPokemonArt(splash.pokemonId)}
                  alt=""
                  className="animate-bob absolute right-5 top-4 h-38 w-38 object-contain drop-shadow-[0_8px_12px_rgba(59,53,50,0.45)]"
                />
              )}
            </>
          ) : (
            <>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2F2A27]/62 via-transparent to-transparent" />
              {/* Trainer Portrait Corner Comic Cut-In */}
              {splash.trainerPortrait && (
                <img
                  src={splash.trainerPortrait}
                  alt=""
                  className="absolute left-4 top-4 h-20 w-20 rounded-2xl border-[3px] border-[#3B3532] bg-[#FAF6EE] object-cover object-[50%_38%] shadow-[4px_4px_0_#3B3532]"
                />
              )}

              {/* Featured Pokémon Pop-Out */}
              {splash.pokemonId && (
                <img
                  src={getPokemonArt(splash.pokemonId)}
                  alt=""
                  className="animate-bob absolute right-5 top-3 h-30 w-30 object-contain drop-shadow-[0_6px_10px_rgba(59,53,50,0.45)]"
                />
              )}
            </>
          )}

          {/* Bold Zero-Prose Morandi Manga Action Stamp Banner */}
          <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1 px-4">
            <div
              className="n-skew rounded-2xl border-[3px] border-[#3B3532] px-6 py-1.5 shadow-[4px_4px_0_#3B3532]"
              style={{ background: splash.accent }}
            >
              <div className="n-unskew n-stroke text-2xl sm:text-3xl font-black text-[#FAF6EE] tracking-wider text-center">
                {splash.badge}
              </div>
            </div>
            {splash.subBadge && (
              <div className="rounded-full border-[2.5px] border-[#3B3532] bg-[#FAF6EE] px-4 py-0.5 text-sm sm:text-base font-black text-[#3B3532] shadow">
                {splash.subBadge}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
