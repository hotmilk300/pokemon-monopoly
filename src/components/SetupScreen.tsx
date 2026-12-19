import React, { useEffect, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID } from '../data/pokemon';
import { TRAINERS, TRAINER_AVATAR_POS, TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { AiDifficulty, GameConfig, GameState, RegionMapId, TrainerId } from '../types/game';
import { applyMap, REGION_MAPS } from '../data/maps';
import { DiceIcon, PokeBallIcon } from './GameIcons';

interface SetupScreenProps {
  hasSavedGame: boolean;
  onStartGame: (config: GameConfig) => void;
  onResumeSaved: () => void;
  onOpenGuide?: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  hasSavedGame,
  onStartGame,
  onResumeSaved,
  onOpenGuide,
}) => {
  const [selectedIds, setSelectedIds] = useState<TrainerId[]>(['ash', 'cynthia', 'sabrina', 'rocket']);
  const [humanFlags, setHumanFlags] = useState<boolean[]>([true, false, false, false]);
  const [maxRounds, setMaxRounds] = useState<number>(20);
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('normal');
  const [mapId, setMapId] = useState<RegionMapId>('kanto');
  const switchMap = (id: RegionMapId) => {
    sfx.playClick();
    applyMap(id);
    setMapId(id);
    setSelectedIds(id === 'johto' ? ['ash', 'cynthia', 'gold', 'rocket'] : ['ash', 'cynthia', 'sabrina', 'rocket']);
  };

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
      mapId,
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
    <div className="setup-root flex h-full w-full flex-col overflow-hidden bg-[#EFEAE0]">
      {/* Warm Morandi Acrylic Manga Top Header Bar */}
      <div className="setup-header flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-[3.5px] border-[#3B3532] bg-gradient-to-r from-[#EFE3C8] via-[#F7EFE0] to-[#EFE3C8] px-4 py-2">
        <div className="flex items-center gap-2.5">
          <PokeBallIcon className="h-9 w-9 animate-bob" />
          <div className="setup-title n-stroke text-2xl sm:text-3xl font-black tracking-wider text-[#FAF6EE]">
            阿冬的寶可夢大富翁
          </div>
        </div>

        <div className="setup-controls flex items-center gap-2.5">
          {onOpenGuide && (
            <button
              onClick={() => {
                sfx.playClick();
                onOpenGuide();
              }}
              className="n-btn rounded-xl bg-[#FAF6EE] px-3 py-1.5 text-xs sm:text-sm font-black text-[#3B3532] hover:bg-[#F3E9D4] cursor-pointer"
            >
              📖 玩法說明
            </button>
          )}
          {hasSavedGame && (
            <button
              onClick={onResumeSaved}
              className="n-btn rounded-xl bg-gradient-to-b from-[#8AB0C4] to-[#6D94AA] px-4 py-1.5 text-sm font-black text-white cursor-pointer"
            >
              繼續遊玩
            </button>
          )}
          <div className="flex items-center gap-1 rounded-xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-1 text-xs font-black text-[#3B3532] shadow-[3px_3px_0_#3B3532]">
            <span className="px-1.5 text-[#7C736B]">🗺️</span>
            {(['kanto', 'johto'] as RegionMapId[]).map((id) => (
              <button key={id} onClick={() => switchMap(id)}
                className={`rounded-lg px-2.5 py-1 cursor-pointer transition ${mapId === id ? 'bg-[#3B3532] text-[#F2DFB0]' : 'hover:bg-[#EFE5D1]'}`}>
                {REGION_MAPS[id].name}
              </button>
            ))}
          </div>
          {/* 3-Tier AI Difficulty Selector */}
          <div className="flex items-center gap-1 rounded-xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-1 text-xs font-black text-[#3B3532] shadow-[3px_3px_0_#3B3532]">
            <span className="px-1.5 text-[#7C736B]">AI</span>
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
                  aiDifficulty === d.id ? 'bg-[#3B3532] text-[#F2DFB0]' : 'hover:bg-[#EFE5D1]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-1 text-xs font-black text-[#3B3532] shadow-[3px_3px_0_#3B3532]">
            {[20, 40, 60, 0].map((r) => (
              <button
                key={r}
                onClick={() => {
                  sfx.playClick();
                  setMaxRounds(r);
                }}
                className={`rounded-lg px-2.5 py-1 cursor-pointer transition ${
                  maxRounds === r ? 'bg-[#3B3532] text-[#F2DFB0]' : 'hover:bg-[#EFE5D1]'
                }`}
              >
                {r === 0 ? '無限' : `${r}輪`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* FULL-SCREEN 8-SPLIT MORANDI ACRYLIC MANGA COMIC PANEL ROSTER (4x2)! */}
      <div className="setup-grid grid flex-1 min-h-0 grid-cols-2 md:grid-cols-4 grid-rows-4 md:grid-rows-2 gap-2 bg-[#EFEAE0] p-2">
        {TRAINERS.map((t) => {
          const slotIdx = selectedIds.indexOf(t.id);
          const selected = slotIdx >= 0;
          const partner = POKEMON_BY_ID[t.partnerId];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => toggleTrainer(t.id)}
              className={`trainer-card group relative h-full w-full overflow-hidden rounded-2xl border-[3.5px] text-left transition-all duration-200 cursor-pointer ${
                selected
                  ? 'z-10 scale-[1.01] shadow-[4px_4px_0_#3B3532]'
                  : 'opacity-82 hover:opacity-100 shadow-[2px_2px_0_rgba(59,53,50,0.4)]'
              }`}
              style={{ borderColor: selected ? t.color : '#5C544E' }}
            >
              {/* Full-Bleed Morandi Acrylic-Marker 3-Panel Manga Portrait */}
              <img
                src={t.portrait}
                alt={t.name}
                style={{ objectPosition: TRAINER_AVATAR_POS[t.id] }}
                className={`h-full w-full object-cover transition-all duration-200 ${
                  selected
                    ? 'scale-[1.03]'
                    : 'saturate-[0.55] brightness-[0.94] group-hover:saturate-100 group-hover:brightness-100 group-hover:scale-[1.03]'
                }`}
              />

              {/* Soft Warm Charcoal Readability Scrim for Bottom Skills */}
              <div className="trainer-scrim pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#2F2A27]/92 via-[#2F2A27]/68 to-transparent" />

              {/* Top-Left Comic Player Seat Badge (P1..P4) */}
              {selected && (
                <div
                  className="trainer-seat n-skew animate-pop-banner absolute left-2.5 top-2.5 rounded-xl border-[2.5px] border-[#3B3532] px-3 py-0.5 shadow-[3px_3px_0_#3B3532]"
                  style={{ background: t.color }}
                >
                  <span className="n-unskew n-stroke-sm block text-base font-black text-[#FAF6EE]">
                    P{slotIdx + 1} {humanFlags[slotIdx] ? '玩家' : 'AI'}
                  </span>
                </div>
              )}

              {/* Top-Right Partner Pokémon Pop-Out */}
              <div className="trainer-partner pointer-events-none absolute right-2 top-2 flex flex-col items-center">
                <img
                  src={getPokemonArt(t.partnerId)}
                  alt={partner.name}
                  className={`h-15 w-15 sm:h-18 sm:w-18 object-contain drop-shadow-[0_4px_6px_rgba(59,53,50,0.45)] transition-transform ${
                    selected ? 'animate-bob scale-105' : 'opacity-85 group-hover:scale-105'
                  }`}
                />
              </div>

              {/* Bottom Bold Manga Name + Passive & Active Skill Explanations */}
              <div className="trainer-info pointer-events-none absolute inset-x-2.5 bottom-2 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="trainer-name n-stroke text-xl sm:text-2xl font-black text-[#FAF6EE] leading-none">
                    {t.name}
                  </span>
                  <span className="rounded-md border-2 border-[#3B3532] bg-[#ECD8A4] px-1.5 py-0.5 text-[11px] font-black text-[#3B3532]">
                    {partner.name}
                  </span>
                </div>

                <div className="trainer-skills rounded-lg bg-[#2F2A27]/72 px-2 py-1 text-[11px] leading-snug backdrop-blur-[1px] space-y-0.5">
                  <div className="font-black text-[#EED59B]">
                    ★ {t.passiveName}：
                    <span className="font-bold text-[#FAF6EE]">{t.passiveDesc}</span>
                  </div>
                  <div className="font-black text-[#B7D5E4]">
                    ⚡ {t.activeName} (CD {t.activeCooldown})：
                    <span className="font-bold text-[#F5F1E8]">{t.activeDesc}</span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sleek Bottom Comic Control Strip: P1-P4 Human/AI Toggles + START!! */}
      <div className="setup-footer flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-[3.5px] border-[#3B3532] bg-gradient-to-r from-[#F6F0E4] via-[#FAF6EE] to-[#F6F0E4] px-4 py-2.5">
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
                className="setup-slot n-btn flex items-center gap-2 rounded-xl bg-[#FAF6EE] px-3 py-1.5 text-sm font-black cursor-pointer"
                style={{ borderColor: def.color }}
              >
                <img
                  src={def.portrait}
                  alt=""
                  style={{ objectPosition: TRAINER_AVATAR_POS[tid] }}
                  className="h-7 w-7 rounded-lg border-2 border-[#3B3532] object-cover"
                />
                <span style={{ color: def.color }}>
                  P{idx + 1} {def.id === 'rocket' ? '火箭隊' : def.name}
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs text-white ${
                    isHuman ? 'bg-[#7EA587]' : 'bg-[#6E6762]'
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
          className="start-btn n-roll-hex flex items-center gap-2.5 rounded-2xl px-8 py-2.5 text-xl font-black text-[#FAF6EE] cursor-pointer"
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
      className="draft-root h-full w-full flex flex-col items-center justify-center bg-[#E4ECE4] bg-cover bg-center p-4"
      style={{
        backgroundImage: `linear-gradient(rgba(246, 241, 231, 0.34), rgba(59, 53, 50, 0.24)), url('./assets/bg/arena-grass.jpg')`,
      }}
    >
      <div className="draft-plaque n-plaque w-full max-w-4xl rounded-3xl p-5 text-center">
        <div className="draft-head flex items-center justify-between">
          <div className="n-stroke text-2xl font-black text-[#E8CF96]">夥伴抽選！</div>
          <button
            onClick={() => {
              sfx.playFanfare();
              onDone();
            }}
            className="n-btn rounded-xl bg-[#4F4843] px-5 py-1.5 text-sm font-black text-[#FAF6EE] cursor-pointer"
          >
            SKIP ▶▶
          </button>
        </div>

        {currentSp && currentOwner && (
          <div key={step} className="draft-reveal animate-pop-banner my-4 flex flex-col items-center">
            <div
              className="rounded-full border-2 border-white px-5 py-1 text-sm font-black text-white shadow"
              style={{ background: currentOwner.color }}
            >
              {currentOwner.name}
            </div>
            <img
              src={getPokemonArt(currentSp.id)}
              alt={currentSp.name}
              className="draft-img my-2 h-36 w-36 object-contain drop-shadow-2xl"
            />
            <div className="draft-name text-2xl font-black text-slate-900">{currentSp.name}</div>
          </div>
        )}

        <div className="draft-grid grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          {state.players.map((pl) => {
            const shownIds = reveals
              .slice(0, step + 1)
              .filter((r) => r.playerId === pl.id)
              .map((r) => r.speciesId);
            return (
              <div
                key={pl.id}
                className="draft-card rounded-2xl border-3 bg-white p-2.5"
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
