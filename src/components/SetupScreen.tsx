import React, { useEffect, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID } from '../data/pokemon';
import { TRAINERS, TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { GameConfig, GameState, TrainerId } from '../types/game';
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
      players: selectedIds.map((trainerId, idx) => ({
        trainerId,
        isHuman: humanFlags[idx] ?? idx === 0,
      })),
    });
  };

  return (
    <div
      className="h-full w-full overflow-y-auto bg-cover bg-center p-4 flex flex-col items-center justify-center"
      style={{
        backgroundImage: `linear-gradient(rgba(10, 35, 28, 0.3), rgba(10, 30, 24, 0.45)), url('./assets/bg/arena-grass.webp')`,
      }}
    >
      <div className="n-plaque w-full max-w-5xl rounded-3xl p-5">
        {/* Crisp Nintendo Game Logo Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-3 border-amber-800/20 pb-3.5">
          <div className="flex items-center gap-3">
            <PokeBallIcon className="h-12 w-12 animate-bob" />
            <div>
              <div className="n-stroke text-3xl font-black tracking-wide text-amber-400">
                阿冬的寶可夢大富翁
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasSavedGame && (
              <button
                onClick={onResumeSaved}
                className="n-btn rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-2 text-sm font-black text-white cursor-pointer"
              >
                繼續遊玩
              </button>
            )}
            <div className="flex items-center gap-1 rounded-2xl border-2 border-amber-900/25 bg-amber-100/90 p-1 text-xs font-black text-amber-950">
              {[15, 20, 25, 0].map((r) => (
                <button
                  key={r}
                  onClick={() => setMaxRounds(r)}
                  className={`rounded-xl px-2.5 py-1.5 cursor-pointer ${
                    maxRounds === r ? 'bg-amber-500 text-white shadow' : 'hover:bg-amber-200'
                  }`}
                >
                  {r === 0 ? '無盡' : `${r}輪`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 8-Trainer Visual Roster */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {TRAINERS.map((t) => {
            const slotIdx = selectedIds.indexOf(t.id);
            const selected = slotIdx >= 0;
            const partner = POKEMON_BY_ID[t.partnerId];
            return (
              <div
                key={t.id}
                onClick={() => toggleTrainer(t.id)}
                className={`relative rounded-2xl border-3 p-2.5 cursor-pointer transition ${
                  selected
                    ? 'bg-white shadow-xl -translate-y-0.5'
                    : 'bg-white/65 border-amber-900/20 opacity-75 hover:opacity-100'
                }`}
                style={{ borderColor: selected ? t.color : undefined }}
              >
                {selected && (
                  <div
                    className="absolute -right-2 -top-2 rounded-full border-2 border-white px-2.5 py-0.5 text-xs font-black text-white shadow"
                    style={{ background: t.color }}
                  >
                    P{slotIdx + 1}
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <img
                    src={t.portrait}
                    alt={t.name}
                    className="h-16 w-16 rounded-2xl object-cover border-3"
                    style={{ borderColor: t.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-black text-slate-900 truncate">{t.name}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs font-black text-emerald-700">
                      <img src={getPokemonArt(t.partnerId)} alt="" className="h-8 w-8 object-contain" />
                      <span>{partner.name}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 rounded-xl bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-900 truncate">
                  {t.passiveName}
                </div>
              </div>
            );
          })}
        </div>

        {/* 4 Seats Human/AI Toggle + Launch Button */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-3 border-amber-900/20 bg-amber-100/70 p-3">
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.map((tid, idx) => {
              const def = TRAINER_BY_ID[tid];
              const isHuman = humanFlags[idx];
              return (
                <button
                  key={tid}
                  onClick={() =>
                    setHumanFlags((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                  className="n-btn flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-black cursor-pointer"
                  style={{ borderColor: def.color }}
                >
                  <span style={{ color: def.color }}>P{idx + 1} {def.name}</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[10px] text-white ${
                      isHuman ? 'bg-emerald-500' : 'bg-slate-600'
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
            className="n-roll-hex flex items-center gap-2.5 rounded-2xl px-8 py-3 text-xl font-black text-white cursor-pointer"
          >
            <DiceIcon className="w-7 h-7" />
            <span className="n-stroke">START 出發！</span>
          </button>
        </div>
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
