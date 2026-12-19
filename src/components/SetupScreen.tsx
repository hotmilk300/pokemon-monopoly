import React, { useEffect, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID } from '../data/pokemon';
import { TRAINERS, TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { AiDifficulty, GameConfig, GameState, TrainerId } from '../types/game';
import { DiceIcon, PokeBallIcon } from './GameIcons';

interface SetupScreenProps {
  hasSavedGame: boolean;
  onStartGame: (config: GameConfig) => void;
  onResumeSaved: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  hasSavedGame,
  onStartGame,
  onResumeSaved,
}) => {
  const [selectedIds, setSelectedIds] = useState<TrainerId[]>(['ash', 'cynthia', 'sabrina', 'rocket']);
  const [humanFlags, setHumanFlags] = useState<boolean[]>([true, false, false, false]);
  const [maxRounds, setMaxRounds] = useState<number>(20);
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('normal');

  const toggleTrainer = (id: TrainerId) => {
    sfx.playClick();
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) return [...prev.slice(0, 3), id];
      return [...prev, id];
    });
  };

  const handleLaunch = () => {
    if (selectedIds.length !== 4) return;
    sfx.playFanfare();
    onStartGame({
      maxRounds,
      battleSpeed: 1,
      aiDifficulty,
      players: selectedIds.map((trainerId, idx) => ({
        trainerId,
        isHuman: humanFlags[idx] ?? idx === 0,
      })),
    });
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-slate-950">
      {/* Slim Bold Manga Top Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-4 border-slate-950 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <PokeBallIcon className="h-9 w-9 animate-bob" />
          <div className="n-stroke text-2xl sm:text-3xl font-black tracking-wider text-white">
            阿冬的寶可夢大富翁
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {hasSavedGame && (
            <button
              onClick={onResumeSaved}
              className="n-btn rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 px-4 py-1.5 text-sm font-black text-white cursor-pointer"
            >
              繼續遊玩
            </button>
          )}
          {/* 3-Tier AI Difficulty Selector */}
          <div className="flex items-center gap-1 rounded-xl border-3 border-slate-950 bg-white p-1 text-xs font-black text-slate-900 shadow-[3px_3px_0_#0f172a]">
            <span className="px-1.5 text-slate-500">AI</span>
            {(
              [
                { id: 'easy' as AiDifficulty, label: '🟢 休閒' },
                { id: 'normal' as AiDifficulty, label: '🟡 標準' },
                { id: 'hard' as AiDifficulty, label: '🔥 大師' },
              ]
            ).map((d) => (
              <button
                key={d.id}
                onClick={() => {
                  sfx.playClick();
                  setAiDifficulty(d.id);
                }}
                className={`rounded-lg px-2.5 py-1 cursor-pointer transition ${
                  aiDifficulty === d.id ? 'bg-slate-950 text-amber-300' : 'hover:bg-amber-100'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border-3 border-slate-950 bg-white p-1 text-xs font-black text-slate-900 shadow-[3px_3px_0_#0f172a]">
            {[15, 20, 25, 0].map((r) => (
              <button
                key={r}
                onClick={() => {
                  sfx.playClick();
                  setMaxRounds(r);
                }}
                className={`rounded-lg px-2.5 py-1 cursor-pointer transition ${
                  maxRounds === r ? 'bg-slate-950 text-amber-300' : 'hover:bg-amber-100'
                }`}
              >
                {r === 0 ? '無盡' : `${r}輪`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* FULL-SCREEN 8-SPLIT JAPANESE MANGA COMIC PANEL ROSTER (4x2)! */}
      <div className="grid flex-1 min-h-0 grid-cols-2 md:grid-cols-4 grid-rows-4 md:grid-rows-2 gap-1.5 bg-slate-950 p-1.5">
        {TRAINERS.map((t) => {
          const slotIdx = selectedIds.indexOf(t.id);
          const selected = slotIdx >= 0;
          const partner = POKEMON_BY_ID[t.partnerId];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => toggleTrainer(t.id)}
              className={`group relative h-full w-full overflow-hidden rounded-xl border-4 text-left transition-all duration-200 cursor-pointer ${
                selected
                  ? 'z-10 scale-[1.01] shadow-[0_0_24px_rgba(250,204,21,0.55)]'
                  : 'border-slate-900 opacity-85 hover:opacity-100'
              }`}
              style={{ borderColor: selected ? t.color : '#0f172a' }}
            >
              {/* Full-Bleed Hand-Drawn Manga Portrait */}
              <img
                src={t.portrait}
                alt={t.name}
                className={`h-full w-full object-cover object-top transition-all duration-200 ${
                  selected
                    ? 'scale-105 brightness-105'
                    : 'grayscale-[70%] brightness-80 group-hover:grayscale-0 group-hover:brightness-100 group-hover:scale-105'
                }`}
              />

              {/* Comic Contrast Gradient for Crisp Skill Descriptions */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent" />

              {/* Top-Left Comic Player Seat Badge (P1..P4) */}
              {selected && (
                <div
                  className="n-skew animate-pop-banner absolute left-2.5 top-2.5 rounded-xl border-3 border-slate-950 px-3 py-0.5 shadow-[3px_3px_0_#0f172a]"
                  style={{ background: t.color }}
                >
                  <span className="n-unskew n-stroke-sm block text-base font-black text-white">
                    P{slotIdx + 1} {humanFlags[slotIdx] ? '玩家' : 'AI'}
                  </span>
                </div>
              )}

              {/* Top-Right Partner Pokémon Pop-Out (Leaves Full Bottom Width Clean for Skills!) */}
              <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-center">
                <img
                  src={getPokemonArt(t.partnerId)}
                  alt={partner.name}
                  className={`h-16 w-16 sm:h-20 sm:w-20 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.75)] transition-transform ${
                    selected ? 'animate-bob scale-105' : 'opacity-85 group-hover:scale-105'
                  }`}
                />
              </div>

              {/* Bottom Bold Manga Name + Passive & Active Skill Explanations */}
              <div className="pointer-events-none absolute inset-x-2.5 bottom-2 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="n-stroke text-xl sm:text-2xl font-black text-white leading-none">
                    {t.name}
                  </span>
                  <span className="rounded-md border-2 border-slate-950 bg-amber-300 px-1.5 py-0.5 text-[11px] font-black text-slate-950">
                    {partner.name}
                  </span>
                </div>

                <div className="rounded-lg bg-black/65 px-2 py-1 text-[11px] leading-snug backdrop-blur-[1px] space-y-0.5">
                  <div className="font-black text-amber-300">
                    ★ {t.passiveName}：
                    <span className="font-bold text-amber-50">{t.passiveDesc}</span>
                  </div>
                  <div className="font-black text-sky-300">
                    ⚡ {t.activeName} (CD {t.activeCooldown})：
                    <span className="font-bold text-white">{t.activeDesc}</span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sleek Bottom Comic Control Strip: P1-P4 Human/AI Toggles + START!! */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-4 border-slate-950 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.map((tid, idx) => {
            const def = TRAINER_BY_ID[tid];
            const isHuman = humanFlags[idx];
            return (
              <button
                key={tid}
                onClick={() => {
                  sfx.playClick();
                  setHumanFlags((prev) => prev.map((v, i) => (i === idx ? !v : v)));
                }}
                className="n-btn flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-sm font-black cursor-pointer"
                style={{ borderColor: def.color }}
              >
                <img src={def.portrait} alt="" className="h-7 w-7 rounded-lg border-2 border-slate-950 object-cover object-top" />
                <span style={{ color: def.color }}>
                  P{idx + 1} {def.id === 'rocket' ? '火箭隊' : def.name}
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs text-white ${
                    isHuman ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  {isHuman ? '玩家' : 'AI'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          disabled={selectedIds.length !== 4}
          onClick={handleLaunch}
          className="n-roll-hex flex items-center gap-2.5 rounded-2xl px-8 py-2.5 text-xl font-black text-white cursor-pointer"
        >
          <DiceIcon className="w-7 h-7" />
          <span className="n-stroke text-2xl">START 出發！！</span>
        </button>
      </div>
    </div>
  );
};

interface DraftCeremonyProps {
  state: GameState;
  reveals: { playerId: string; speciesId: number; isStarter: boolean }[];
  onDone: () => void;
}

export const DraftCeremony: React.FC<DraftCeremonyProps> = ({ state, reveals, onDone }) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= reveals.length) {
      const t = window.setTimeout(onDone, 800);
      return () => window.clearTimeout(t);
    }
    const cur = reveals[step];
    sfx.playBallThrow();
    const cryT = window.setTimeout(() => sfx.playCry(cur.speciesId), 160);
    const nextT = window.setTimeout(() => setStep((s) => s + 1), cur.isStarter ? 580 : 450);
    return () => {
      window.clearTimeout(cryT);
      window.clearTimeout(nextT);
    };
  }, [step, reveals, onDone]);

  const currentReveal = reveals[Math.min(step, reveals.length - 1)];
  const currentOwner = state.players.find((p) => p.id === currentReveal?.playerId);
  const currentSp = currentReveal ? POKEMON_BY_ID[currentReveal.speciesId] : null;

  return (
    <div
      className="h-full w-full flex flex-col items-center justify-center bg-cover bg-center p-4"
      style={{
        backgroundImage: `linear-gradient(rgba(10, 30, 24, 0.55), rgba(10, 30, 24, 0.65)), url('./assets/bg/arena-grass.webp')`,
      }}
    >
      <div className="n-plaque w-full max-w-4xl rounded-3xl p-5 text-center">
        <div className="flex items-center justify-between">
          <div className="n-stroke text-2xl font-black text-amber-400">夥伴抽選！</div>
          <button
            onClick={() => {
              sfx.playFanfare();
              onDone();
            }}
            className="n-btn rounded-xl bg-slate-900 px-5 py-1.5 text-sm font-black text-white cursor-pointer"
          >
            SKIP ▶▶
          </button>
        </div>

        {currentSp && currentOwner && (
          <div key={step} className="animate-pop-banner my-4 flex flex-col items-center">
            <div
              className="rounded-full border-2 border-white px-5 py-1 text-sm font-black text-white shadow"
              style={{ background: currentOwner.color }}
            >
              {currentOwner.name}
            </div>
            <img
              src={getPokemonArt(currentSp.id)}
              alt={currentSp.name}
              className="my-2 h-36 w-36 object-contain drop-shadow-2xl"
            />
            <div className="text-2xl font-black text-slate-900">{currentSp.name}</div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          {state.players.map((pl) => {
            const shownIds = reveals
              .slice(0, step + 1)
              .filter((r) => r.playerId === pl.id)
              .map((r) => r.speciesId);
            return (
              <div
                key={pl.id}
                className="rounded-2xl border-3 bg-white p-2.5"
                style={{ borderColor: pl.color }}
              >
                <div className="flex items-center gap-2 mb-2">
                  <img
                    src={TRAINER_BY_ID[pl.trainerId].portrait}
                    alt=""
                    className="h-9 w-9 rounded-full object-cover"
                  />
                  <div className="text-xs font-black" style={{ color: pl.color }}>
                    {pl.name}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {shownIds.map((sid) => (
                    <img
                      key={sid}
                      src={getPokemonArt(sid)}
                      alt=""
                      className="h-10 w-10 rounded-lg bg-amber-50 p-0.5 object-contain border border-amber-200"
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
