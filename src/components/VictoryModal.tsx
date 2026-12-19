import React, { useEffect, useState } from 'react';
import { getActiveMap } from '../data/maps';
import { getPokemonArt } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { calculatePlayerTotalScore } from '../engine/gameLogic';
import { GameState, TrainerId } from '../types/game';
import { CoinIcon, CrownIcon, EnergyIcon } from './GameIcons';

interface VictoryModalProps {
  state: GameState;
  winnerId: string;
  reason: 'bankruptcy' | 'boss' | 'rounds';
  onPlayAgain: () => void;
}

const WINNER_QUOTES: Record<TrainerId, { frameA: string; frameB: string }> = {
  ash: { frameA: '皮卡丘！我們真的做到啦！', frameB: '關都冠軍獎盃到手！！' },
  red: { frameA: '……這就是全力以赴的答案。', frameB: '巔峰之上，繼續前進！' },
  misty: { frameA: '耶！水系最強美少女獲勝！', frameB: '閃耀吧！冠軍獎盃！！' },
  rocket: { frameA: '嗚哇～真的贏了嗎喵！？', frameB: '今天是超級好棒的感覺啦！！' },
  cynthia: { frameA: '辛苦你了，這份榮耀屬於夥伴們。', frameB: '這就是冠軍的羈絆光芒！' },
  brock: { frameA: '太棒了！大家表現無可挑剔！', frameB: '高舉獎盃！今晚吃豪華慶功宴！' },
  sabrina: { frameA: '預知中的未來，如期降臨了。', frameB: '這座獎盃，正閃耀著最美光芒。' },
  lance: { frameA: '龍之意志，貫穿整片關都大陸！', frameB: '向新任聯盟冠軍致敬！！' },
  gold: { frameA: '火球鼠！我們登上白銀山啦！', frameB: '城都冠軍獎盃到手！！' },
  silver: { frameA: '……弱者沒有資格站在這裡。', frameB: '這份勝利，是我自己奪來的。' },
  whitney: { frameA: '耶！大奶罐最棒了！', frameB: '哞哞鮮奶慶功宴開動！！' },
  jasmine: { frameA: '燈塔的光，照亮了我們的路。', frameB: '謝謝大家，這份榮耀屬於夥伴們。' },
  clair: { frameA: '龍穴的意志，貫穿整片城都大陸！', frameB: '向新任聯盟冠軍致敬！！' },
};

// Crisp Hand-Drawn Manga Golden Poké-Ball Championship Trophy SVG
const MangaTrophySvg: React.FC<{ className?: string; glowing?: boolean }> = ({
  className = 'w-28 h-28',
  glowing = false,
}) => (
  <svg viewBox="0 0 120 130" className={className} fill="none">
    {glowing && (
      <g opacity="0.85">
        <circle cx="60" cy="50" r="48" fill="url(#trophyGlow)" />
      </g>
    )}
    <defs>
      <radialGradient id="trophyGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
        <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.35" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="goldBody" x1="20" y1="12" x2="100" y2="95" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="45%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    {/* Left & Right Ornate Handles */}
    <path
      d="M32 30 C10 30, 10 66, 36 68"
      stroke="#3B3532"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M32 30 C10 30, 10 66, 36 68"
      stroke="#FACC15"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M88 30 C110 30, 110 66, 84 68"
      stroke="#3B3532"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M88 30 C110 30, 110 66, 84 68"
      stroke="#FACC15"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {/* Pedestal Base */}
    <rect x="33" y="102" width="54" height="16" rx="5" fill="#78350F" stroke="#0F172A" strokeWidth="4" />
    <rect x="42" y="92" width="36" height="12" rx="3" fill="#F59E0B" stroke="#0F172A" strokeWidth="4" />
    <rect x="52" y="75" width="16" height="20" fill="url(#goldBody)" stroke="#0F172A" strokeWidth="4" />
    {/* Cup Chalice */}
    <path
      d="M28 18 H92 V44 C92 68 78 82 60 82 C42 82 28 68 28 44 Z"
      fill="url(#goldBody)"
      stroke="#3B3532"
      strokeWidth="4.5"
      strokeLinejoin="round"
    />
    {/* Rim Highlight */}
    <rect x="24" y="13" width="72" height="10" rx="5" fill="#FEF08A" stroke="#0F172A" strokeWidth="4" />
    {/* Poké-Ball Crest in Center of Trophy */}
    <circle cx="60" cy="49" r="15" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3.5" />
    <path d="M45 49 A15 15 0 0 1 75 49 Z" fill="#EF4444" stroke="#0F172A" strokeWidth="3.5" />
    <line x1="45" y1="49" x2="75" y2="49" stroke="#0F172A" strokeWidth="3.5" />
    <circle cx="60" cy="49" r="5" fill="#FEF08A" stroke="#0F172A" strokeWidth="3" />
    {/* Comic Shine Streaks */}
    <path d="M36 30 V50" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
    <circle cx="84" cy="28" r="2.5" fill="#FFFFFF" />
  </svg>
);

const TOTAL_MS = 10000;
const FRAME_STARTS = [0, 1700, 3400, 5000, 6700, 8300];

export const VictoryModal: React.FC<VictoryModalProps> = ({
  state,
  winnerId,
  reason,
  onPlayAgain,
}) => {
  const [cutsceneDone, setCutsceneDone] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [replayKey, setReplayKey] = useState(0);

  const winner = state.players.find((p) => p.id === winnerId) || state.players[0];
  const trainerDef = TRAINER_BY_ID[winner.trainerId];
  const partnerId = winner.pokemon[0]?.speciesId || trainerDef.partnerId;
  const quotes = WINNER_QUOTES[winner.trainerId];

  const sorted = [...state.players]
    .map((p) => ({ player: p, score: calculatePlayerTotalScore(state, p) }))
    .sort((a, b) => (a.player.id === winnerId ? -1 : b.player.id === winnerId ? 1 : b.score - a.score));

  const badgeText =
    reason === 'boss' ? '終極魔王制霸' : reason === 'bankruptcy' ? '關都霸主' : '聯盟總冠軍';

  // Derive current comic frame (0..5) over the 10-second sequence
  let frameIdx = 0;
  for (let i = FRAME_STARTS.length - 1; i >= 0; i--) {
    if (elapsedMs >= FRAME_STARTS[i]) {
      frameIdx = i;
      break;
    }
  }

  // Smooth 10-second timer driving the 6-frame comic storyboard
  useEffect(() => {
    if (cutsceneDone) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = now - t0;
      if (dt >= TOTAL_MS) {
        setElapsedMs(TOTAL_MS);
        setCutsceneDone(true);
        return;
      }
      setElapsedMs(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cutsceneDone, replayKey]);

  // Synchronized WebAudio fanfare beats on frame transitions!
  useEffect(() => {
    if (cutsceneDone) return;
    if (frameIdx === 0) sfx.playFanfare();
    else if (frameIdx === 1) sfx.playCheer();
    else if (frameIdx === 2) sfx.playUltimate();
    else if (frameIdx === 3) sfx.playFanfare();
    else if (frameIdx === 4) sfx.playCry(partnerId);
    else if (frameIdx === 5) sfx.playFanfare();
  }, [frameIdx, cutsceneDone, partnerId]);

  const progressPct = Math.min(100, (elapsedMs / TOTAL_MS) * 100);

  // ===== PHASE 1: 10-SECOND HAND-DRAWN MANGA VICTORY CUTSCENE (逐格漫畫) =====
  if (!cutsceneDone) {
    return (
      <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-3 sm:p-5 backdrop-blur-sm">
        <div className="m-card victory-card relative w-full max-w-4xl overflow-hidden rounded-3xl border-[6px] border-slate-950 bg-slate-950 shadow-[0_0_50px_rgba(250,204,21,0.45)] ring-4 ring-amber-300">
          {/* Comic 16:9 Stage */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
            {/* FRAME 0 (0.0s–1.7s): Indigo Plateau Stadium Gates */}
            {frameIdx === 0 && (
              <div key="f0" className="animate-pop-banner relative h-full w-full">
                <img
                  src="./assets/scenes/boss_gate.jpg"
                  alt=""
                  className="h-full w-full object-cover scale-108 transition-transform duration-[1700ms]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-amber-500/20" />
                <div className="n-stroke absolute left-6 top-6 -rotate-3 rounded-2xl border-4 border-slate-950 bg-amber-300 px-4 py-1 text-xl font-black text-slate-950 shadow-[4px_4px_0_#0f172a]">
                  CHAPTER FINAL
                </div>
                <div className="absolute inset-x-0 bottom-8 text-center">
                  <div className="n-stroke text-4xl sm:text-5xl font-black text-amber-300 tracking-wider">
                    {getActiveMap().leagueName}・聯盟決賽落幕！
                  </div>
                </div>
              </div>
            )}

            {/* FRAME 1 (1.7s–3.4s): Stadium Golden Podium & Trophy Spotlight */}
            {frameIdx === 1 && (
              <div key="f1" className="animate-pop-banner relative h-full w-full">
                <img
                  src="./assets/scenes/league_review.jpg"
                  alt=""
                  className="h-full w-full object-cover scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                {/* Dramatic Zooming Golden Trophy Centerpiece */}
                <div className="absolute inset-0 flex items-center justify-center pb-10">
                  <div className="animate-bob rounded-full border-4 border-yellow-200 bg-slate-950/45 p-5 shadow-[0_0_45px_rgba(250,204,21,0.85)]">
                    <MangaTrophySvg className="h-36 w-36 drop-shadow-2xl" glowing />
                  </div>
                </div>
                <div className="absolute inset-x-0 bottom-7 text-center">
                  <div className="n-stroke text-4xl sm:text-5xl font-black text-white">
                    🏆 黃金冠軍獎盃・萬眾矚目！
                  </div>
                </div>
              </div>
            )}

            {/* FRAME 2 (3.4s–5.0s): Speed-Line Vortex Silhouette Reveal */}
            {frameIdx === 2 && (
              <div key="f2" className="animate-pop-banner relative h-full w-full">
                <img
                  src="./assets/scenes/evolution_burst.jpg"
                  alt=""
                  className="h-full w-full object-cover scale-110"
                />
                <div className="absolute inset-0 bg-slate-950/35" />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="flex items-center gap-6">
                    <div className="relative h-44 w-44 overflow-hidden rounded-3xl border-[5px] border-yellow-300 bg-slate-950 shadow-[0_0_40px_#fde047]">
                      <img
                        src={trainerDef.portrait}
                        alt={winner.name}
                        className="h-full w-full object-cover object-top brightness-125 contrast-125"
                      />
                    </div>
                    <img
                      src={getPokemonArt(partnerId)}
                      alt=""
                      className="h-40 w-40 object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.95)] animate-bob"
                    />
                  </div>
                  <div
                    className="n-stroke mt-5 -skew-x-12 rounded-2xl border-4 border-slate-950 px-8 py-2 text-4xl sm:text-5xl font-black text-white shadow-[6px_6px_0_#0f172a]"
                    style={{ background: winner.color }}
                  >
                    <span className="inline-block skew-x-12">⚡ {winner.name}・登基！！</span>
                  </div>
                </div>
              </div>
            )}

            {/* FRAMES 3, 4, 5 (5.0s–10.0s): 3-FRAME DIFFERENTIAL TROPHY-LIFTING CLIMAX!! */}
            {frameIdx >= 3 && (
              <div key={`trophy_${frameIdx}`} className="relative h-full w-full overflow-hidden">
                <img
                  src="./assets/scenes/league_review.jpg"
                  alt=""
                  className={`h-full w-full object-cover transition-transform duration-500 ${
                    frameIdx === 3 ? 'scale-105' : frameIdx === 4 ? 'scale-112' : 'scale-118'
                  }`}
                />
                {/* Spinning Golden Manga Sunburst Rays intensifying across Frames 3 -> 4 -> 5! */}
                <div
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: frameIdx === 3 ? 0.25 : frameIdx === 4 ? 0.45 : 0.6,
                    background:
                      'repeating-conic-gradient(from 0deg at 50% 48%, rgba(253,224,71,0.55) 0deg 10deg, transparent 10deg 22deg)',
                  }}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/30" />

                {/* Confetti Rain on Frames 4 & 5 */}
                {frameIdx >= 4 &&
                  Array.from({ length: frameIdx === 5 ? 30 : 14 }).map((_, i) => {
                    const colors = ['#FACC15', '#EF4444', '#38BDF8', '#4ADE80', '#F472B6', '#FFFFFF'];
                    return (
                      <div
                        key={`vc_${frameIdx}_${i}`}
                        className="confetti-drop pointer-events-none absolute top-0 h-4 w-3 rounded-xs"
                        style={{
                          left: `${3 + ((i * 7.3) % 94)}%`,
                          background: colors[i % colors.length],
                          animationDelay: `${(i % 6) * 110}ms`,
                        }}
                      />
                    );
                  })}

                {/* Center Stage Composition: Winner + Partner + Animated Trophy Differential (3 Frames!) */}
                <div className="relative z-10 flex h-full flex-col items-center justify-center pb-12">
                  {/* Frame 5 Crown Slam! */}
                  {frameIdx === 5 && (
                    <div className="animate-pop-banner mb-1 flex items-center gap-2 rounded-full border-4 border-slate-950 bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-300 px-6 py-1 shadow-[4px_4px_0_#0f172a]">
                      <CrownIcon className="h-7 w-7" />
                      <span className="n-stroke-sm text-2xl font-black text-white">
                        CHAMPION!! {badgeText}
                      </span>
                      <CrownIcon className="h-7 w-7" />
                    </div>
                  )}

                  <div className="relative flex items-end justify-center gap-5 sm:gap-8">
                    {/* Winning Trainer Comic Portrait Card (Differential Frame Transform!) */}
                    <div
                      className={`relative transition-all duration-300 ${
                        frameIdx === 3
                          ? 'scale-100 translate-y-2'
                          : frameIdx === 4
                            ? 'scale-108 -translate-y-2 -rotate-2'
                            : 'scale-112 -translate-y-3 rotate-1'
                      }`}
                    >
                      <div
                        className="h-44 w-44 sm:h-52 sm:w-52 overflow-hidden rounded-3xl border-[5px] border-slate-950 bg-white shadow-[8px_8px_0_#0f172a] ring-4 ring-yellow-300"
                        style={{ boxShadow: `0 0 36px ${winner.color}, 8px 8px 0 #0f172a` }}
                      >
                        <img
                          src={trainerDef.portrait}
                          alt={winner.name}
                          className={`h-full w-full object-cover object-top transition-transform duration-300 ${
                            frameIdx === 5 ? 'scale-112 brightness-110' : 'scale-105'
                          }`}
                        />
                      </div>
                      <div
                        className="n-stroke-sm absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-3 border-slate-950 px-4 py-0.5 text-lg font-black text-white shadow"
                        style={{ background: winner.color }}
                      >
                        {winner.name}
                      </div>
                    </div>

                    {/* DIFFERENTIAL GOLDEN TROPHY: Frame 3 (Chest Lift) -> Frame 4 (Hoisted High!) -> Frame 5 (Radiant Pinnacle!) */}
                    <div
                      className={`relative flex flex-col items-center transition-all duration-300 ${
                        frameIdx === 3
                          ? 'translate-y-4 scale-95'
                          : frameIdx === 4
                            ? '-translate-y-8 scale-120 -rotate-3'
                            : '-translate-y-10 scale-130 rotate-2'
                      }`}
                    >
                      {frameIdx >= 4 && (
                        <div className="pointer-events-none absolute -top-6 text-3xl animate-bounce">
                          ✨⭐✨
                        </div>
                      )}
                      <MangaTrophySvg
                        className="h-36 w-36 sm:h-40 sm:w-40 drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)]"
                        glowing={frameIdx >= 4}
                      />
                    </div>

                    {/* Signature Partner Pokémon Cheering & Leaping! */}
                    <div
                      className={`transition-all duration-300 ${
                        frameIdx === 3
                          ? 'translate-y-3 scale-95'
                          : frameIdx === 4
                            ? '-translate-y-7 scale-115 rotate-6'
                            : '-translate-y-9 scale-120 -rotate-4'
                      }`}
                    >
                      <img
                        src={getPokemonArt(partnerId)}
                        alt=""
                        className="h-36 w-36 sm:h-44 sm:w-44 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.8)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Manga Speech Dialogue Box at Bottom */}
                <div className="absolute inset-x-4 bottom-4 z-20 flex items-center justify-center">
                  <div className="animate-pop-banner rounded-2xl border-4 border-slate-950 bg-white/95 px-6 py-2.5 text-center shadow-[5px_5px_0_#0f172a]">
                    <div className="text-lg sm:text-2xl font-black text-slate-950">
                      {frameIdx === 3
                        ? `「${quotes.frameA}」`
                        : frameIdx === 4
                          ? `🏆「${quotes.frameB}」`
                          : `👑 恭喜【${winner.name}】高舉關都冠軍獎盃！！`}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Top-Right Skip Button */}
            <button
              onClick={() => {
                sfx.playClick();
                setCutsceneDone(true);
              }}
              className="n-btn absolute right-3 top-3 z-30 rounded-full bg-slate-900/90 px-4 py-1 text-sm font-black text-white cursor-pointer"
            >
              跳過 ▸
            </button>

            {/* Top-Left Frame Counter Badge */}
            <div className="absolute left-3 top-3 z-30 rounded-full border-3 border-slate-950 bg-slate-900/90 px-3 py-0.5 text-xs font-black text-amber-300">
              🎬 逐格漫畫 {frameIdx + 1} / 6
            </div>
          </div>

          {/* 10-Second Comic Filmstrip Progress Bar */}
          <div className="flex items-center gap-3 bg-slate-950 px-4 py-2.5">
            <div className="flex flex-1 gap-1.5">
              {FRAME_STARTS.map((_, idx) => {
                const start = FRAME_STARTS[idx];
                const end = FRAME_STARTS[idx + 1] ?? TOTAL_MS;
                const segPct = Math.max(0, Math.min(100, ((elapsedMs - start) / (end - start)) * 100));
                return (
                  <div
                    key={idx}
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-700"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-500 transition-all duration-75"
                      style={{ width: `${segPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <span className="text-xs font-black text-amber-300 tabular-nums">
              {(elapsedMs / 1000).toFixed(1)}s / 10.0s ({Math.round(progressPct)}%)
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ===== PHASE 2: FINAL MANGA CHAMPION SCOREBOARD (WITH REPLAY CUTSCENE BUTTON!) =====
  return (
    <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="m-card n-plaque animate-pop-banner w-full max-w-xl overflow-hidden rounded-3xl text-center">
        {/* Hand-Drawn Manga Stadium Trophy Header */}
        <div
          className="relative bg-cover bg-center px-5 py-4 text-white border-b-4 border-slate-950 flex items-center justify-center gap-4"
          style={{ backgroundImage: `url('./assets/scenes/league_review.jpg')` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-amber-500/25" />
          <div className="relative z-10 h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-yellow-300 bg-white shadow-xl">
            <img
              src={trainerDef.portrait}
              alt={winner.name}
              className="h-full w-full object-cover object-top"
            />
          </div>
          <div className="relative z-10 text-left">
            <div className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-black text-slate-950 border-2 border-slate-950">
              <CrownIcon className="w-4 h-4" />
              {badgeText}
            </div>
            <div className="n-stroke mt-1 text-3xl font-black text-white">{winner.name} 獲勝！</div>
          </div>
          <MangaTrophySvg className="relative z-10 h-20 w-20 shrink-0 drop-shadow-xl" glowing />
        </div>

        <div className="p-5 space-y-2.5">
          {sorted.map((entry, idx) => (
            <div
              key={entry.player.id}
              className="flex items-center justify-between rounded-2xl border-3 bg-white px-4 py-2.5 shadow-xs"
              style={{ borderColor: entry.player.color }}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl font-black text-amber-600">#{idx + 1}</span>
                <img
                  src={TRAINER_BY_ID[entry.player.trainerId].portrait}
                  alt=""
                  className="h-12 w-12 rounded-xl border-2 object-cover object-top"
                  style={{ borderColor: entry.player.color }}
                />
                <div className="text-left">
                  <div className="text-base font-black text-slate-900">{entry.player.name}</div>
                  <div className="flex items-center gap-2 text-xs font-black text-slate-600">
                    <span className="flex items-center gap-0.5">
                      <CoinIcon className="w-3.5 h-3.5" />
                      {entry.player.money.toLocaleString()}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <EnergyIcon className="w-3.5 h-3.5" />
                      {entry.player.energy}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-xl font-black text-amber-600">{entry.score} pt</div>
            </div>
          ))}

          <div className="mt-4 flex gap-3">
            <button
              onClick={() => {
                sfx.playClick();
                setElapsedMs(0);
                setCutsceneDone(false);
                setReplayKey((k) => k + 1);
              }}
              className="n-btn rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-3.5 text-base font-black text-white cursor-pointer whitespace-nowrap"
            >
              <span className="n-stroke-sm">🎬 重播勝利漫畫</span>
            </button>
            <button
              onClick={onPlayAgain}
              className="n-btn flex-1 rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 py-3.5 text-xl font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">再來一局</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
