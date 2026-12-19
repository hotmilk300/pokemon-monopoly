import React, { useMemo, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import {
  calcDollHeistChance,
  calcFairTradeChance,
  calcPokemonCP,
  evaluateBonds,
  isPokemonGarrisoned,
} from '../engine/gameLogic';
import { GameState, OwnedPokemon, PlayerState } from '../types/game';

interface TradeModalProps {
  state: GameState;
  current: PlayerState;
  others: PlayerState[];
  onFairSwap: (
    myMonUid: string,
    targetPlayerId: string,
    targetMonUid: string,
  ) => { success: boolean; message: string };
  onDollHeist: (
    targetPlayerId: string,
    targetMonUid: string,
  ) => { success: boolean; message: string };
  onUseBitterHerb: (targetPlayerId: string, targetMonUid: string) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  state,
  current,
  others,
  onFairSwap,
  onDollHeist,
  onUseBitterHerb,
  onClose,
}) => {
  const activeOthers = others.filter((o) => !o.bankrupt && o.pokemon.length > 0);
  const [mode, setMode] = useState<'fair' | 'doll'>('fair');
  const [targetPid, setTargetPid] = useState<string>(activeOthers[0]?.id ?? '');

  const isLockedMon = (mon: OwnedPokemon) => mon.isStarter || isPokemonGarrisoned(state, mon);

  const firstTradableMyUid =
    current.pokemon.find((m) => !isLockedMon(m))?.uid ?? '';
  const [myUid, setMyUid] = useState<string>(firstTradableMyUid);
  const [targetUid, setTargetUid] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lockedAfterFail, setLockedAfterFail] = useState(false);

  const targetPlayer = activeOthers.find((o) => o.id === targetPid);
  const targetMons = targetPlayer?.pokemon ?? [];
  const selectedMyMon = current.pokemon.find((m) => m.uid === myUid && !isLockedMon(m)) || null;
  const firstTradableTgt = targetMons.find((m) => !isLockedMon(m)) || null;
  const selectedTargetMon =
    targetMons.find((m) => m.uid === targetUid && !isLockedMon(m)) || firstTradableTgt;

  // Live Current vs Post-Trade / Post-Heist Bond Preview!
  const currentBonds = useMemo(() => evaluateBonds(current.pokemon), [current.pokemon]);
  const bondDiff = useMemo(() => {
    if (!selectedTargetMon) return { gained: [] as string[], lost: [] as string[] };
    const afterTeam =
      mode === 'fair' && selectedMyMon
        ? [...current.pokemon.filter((m) => m.uid !== selectedMyMon.uid), selectedTargetMon]
        : [...current.pokemon, selectedTargetMon];
    const nextBonds = evaluateBonds(afterTeam);
    const curIds = new Set(currentBonds.activeBonds.map((b) => b.bond.id));
    const nextIds = new Set(nextBonds.activeBonds.map((b) => b.bond.id));
    const gained = nextBonds.activeBonds
      .filter((b) => !curIds.has(b.bond.id))
      .map((b) => `${b.bond.icon} ${b.bond.name}`);
    const lost = currentBonds.activeBonds
      .filter((b) => !nextIds.has(b.bond.id))
      .map((b) => `${b.bond.icon} ${b.bond.name}`);
    return { gained, lost };
  }, [current.pokemon, currentBonds.activeBonds, mode, selectedMyMon, selectedTargetMon]);

  const fairEval = useMemo(() => {
    if (!targetPlayer || !selectedMyMon || !selectedTargetMon) {
      return { chance: 0, reason: '請選擇雙方可交換的寶可夢' };
    }
    return calcFairTradeChance(
      selectedMyMon,
      current.trainerId,
      selectedTargetMon,
      targetPlayer.trainerId,
      targetPlayer.isHuman,
      isLockedMon(selectedMyMon),
      isLockedMon(selectedTargetMon),
    );
  }, [current.trainerId, selectedMyMon, selectedTargetMon, targetPlayer]);

  const dollEval = useMemo(() => {
    if (!selectedTargetMon) {
      return { chance: 0, reason: '請選擇對手可偷換的寶可夢' };
    }
    return calcDollHeistChance(current.trainerId, selectedTargetMon, isLockedMon(selectedTargetMon));
  }, [current.trainerId, selectedTargetMon]);

  const bitterCount = current.inventory.bitterHerb || 0;
  const canUseBitterOnTarget = Boolean(
    bitterCount > 0 &&
      targetPlayer &&
      selectedTargetMon &&
      !isLockedMon(selectedTargetMon) &&
      !POKEMON_BY_ID[selectedTargetMon.speciesId]?.isMythical &&
      selectedTargetMon.equippedItem !== 'sootheBell' &&
      selectedTargetMon.friendship > 10,
  );

  const handleFairSubmit = () => {
    if (lockedAfterFail || !targetPlayer || !selectedMyMon || !selectedTargetMon) return;
    if (fairEval.chance <= 0) {
      sfx.playAlarm();
      setFeedback(fairEval.reason || '無法交換');
      return;
    }
    const res = onFairSwap(selectedMyMon.uid, targetPlayer.id, selectedTargetMon.uid);
    if (res.success) {
      sfx.playFanfare();
    } else {
      sfx.playAlarm();
      setLockedAfterFail(true);
      setFeedback(res.message);
    }
  };

  const handleDollSubmit = () => {
    if (lockedAfterFail || !targetPlayer || !selectedTargetMon || current.inventory.substituteDoll <= 0) return;
    if (dollEval.chance <= 0) {
      sfx.playAlarm();
      setFeedback(dollEval.reason || '無法偷換');
      return;
    }
    const res = onDollHeist(targetPlayer.id, selectedTargetMon.uid);
    if (res.success) {
      sfx.playFanfare();
    } else {
      sfx.playAlarm();
      setLockedAfterFail(true);
      setFeedback(res.message);
    }
  };

  const activeEval = mode === 'fair' ? fairEval : dollEval;

  return (
    <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-2 sm:p-3 backdrop-blur-xs">
      <div className="m-card n-plaque animate-pop-banner w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden rounded-3xl">
        {/* Hand-Drawn Manga Link Trade Center Banner */}
        <div
          className="trade-banner relative shrink-0 h-28 flex items-end justify-between bg-cover bg-center px-5 py-3 text-white border-b-4 border-slate-950"
          style={{ backgroundImage: `url('./assets/scenes/trade_manga.jpg')` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="relative z-10 flex items-center gap-3">
            <img src="./assets/buildings/trade.png" alt="" className="h-12 w-12 object-contain drop-shadow-lg" />
            <div className="n-stroke text-2xl sm:text-3xl font-black">連線交換中心</div>
          </div>
          <button
            onClick={onClose}
            className="n-btn relative z-10 rounded-xl bg-slate-900 px-5 py-1.5 text-sm font-black text-white cursor-pointer"
          >
            離開
          </button>
        </div>

        {/* Mode & Rival Tabs */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-cyan-950/10 px-4 py-2.5 border-b-2 border-amber-900/15">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                sfx.playClick();
                setMode('fair');
                setFeedback(null);
              }}
              className={`n-btn rounded-xl px-4 py-1.5 text-sm font-black cursor-pointer ${
                mode === 'fair' ? 'bg-cyan-500 text-white' : 'bg-white text-slate-700'
              }`}
            >
              連線交換
            </button>
            <button
              onClick={() => {
                sfx.playClick();
                setMode('doll');
                setFeedback(null);
              }}
              className={`n-btn flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-black cursor-pointer ${
                mode === 'doll' ? 'bg-purple-600 text-white' : 'bg-white text-slate-700'
              }`}
            >
              <img src="./assets/items/poke-doll.png" alt="" className="h-5 w-5" />
              替身娃娃 ×{current.inventory.substituteDoll}
            </button>
            {bitterCount > 0 && (
              <button
                disabled={!canUseBitterOnTarget || lockedAfterFail}
                onClick={() => {
                  if (!targetPlayer || !selectedTargetMon) return;
                  sfx.playAlarm();
                  onUseBitterHerb(targetPlayer.id, selectedTargetMon.uid);
                  setFeedback(`🌿 對【${POKEMON_BY_ID[selectedTargetMon.speciesId].name}】使用了苦味草藥（❤️ -25）！`);
                }}
                className="n-btn flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-sm font-black text-white cursor-pointer"
              >
                <img src="./assets/items/repel.png" alt="" className="h-5 w-5" />
                苦味草藥 ×{bitterCount} (❤️-25)
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeOthers.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  sfx.playClick();
                  setTargetPid(o.id);
                  const firstOk = o.pokemon.find((m) => !isLockedMon(m));
                  setTargetUid(firstOk?.uid ?? '');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-full border-3 px-2.5 py-1 text-xs font-black cursor-pointer ${
                  targetPid === o.id ? 'bg-white shadow-md scale-105' : 'opacity-60 bg-white/60'
                }`}
                style={{ borderColor: o.color, color: o.color }}
              >
                <img src={TRAINER_BY_ID[o.trainerId].portrait} alt="" className="h-6 w-6 rounded-full object-cover object-top" />
                {o.name}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Body: Twin Pods + Live Bond & CP Comparison Strip */}
        <div className="trade-body overflow-y-auto p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* LEFT: MY POD */}
            <div className="rounded-2xl border-3 border-cyan-600/40 bg-cyan-50/70 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-black text-cyan-950">
                  {mode === 'fair' ? '我方傳送艙' : '替身娃娃傳送艙'}
                </span>
                {mode === 'fair' && selectedMyMon && (
                  <span className="rounded-full bg-cyan-600 px-2.5 py-0.5 text-xs font-black text-white">
                    CP {calcPokemonCP(selectedMyMon, current.trainerId)}
                  </span>
                )}
              </div>

              {mode === 'fair' ? (
                <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
                  {current.pokemon.map((m) => {
                    const sp = POKEMON_BY_ID[m.speciesId];
                    const tMeta = TYPE_META[sp.type];
                    const garrisoned = isPokemonGarrisoned(state, m);
                    const locked = m.isStarter || garrisoned;
                    const selected = m.uid === selectedMyMon?.uid;
                    const cp = calcPokemonCP(m, current.trainerId);
                    return (
                      <button
                        key={m.uid}
                        disabled={locked}
                        onClick={() => {
                          sfx.playClick();
                          setMyUid(m.uid);
                          setFeedback(null);
                        }}
                        className={`relative flex flex-col items-center rounded-xl border-3 p-1.5 transition cursor-pointer disabled:opacity-40 disabled:grayscale ${
                          selected ? 'border-cyan-600 bg-white shadow-md scale-[1.02]' : 'border-transparent bg-white/80'
                        }`}
                      >
                        {locked && (
                          <span className="absolute right-1 top-1 rounded bg-slate-700 px-1 text-[9px] font-black text-white">
                            {m.isStarter ? '夥伴' : '駐守'}
                          </span>
                        )}
                        <img src={getPokemonArt(m.speciesId)} alt="" className="h-12 w-12 object-contain" />
                        <div className="text-xs font-black text-slate-900 truncate max-w-full">{sp.name}</div>
                        <div className="flex items-center gap-1 text-[10px] font-black">
                          <span className="rounded px-1 text-white" style={{ background: tMeta.color }}>
                            {tMeta.name}
                          </span>
                          <span className="text-amber-700">CP {cp}</span>
                        </div>
                        <div className="text-[10px] font-black text-slate-500">Lv.{m.level}</div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <img src="./assets/items/poke-doll.png" alt="" className="h-24 w-24 object-contain animate-bob" />
                  <div className="mt-2 rounded-full bg-purple-600 px-4 py-1 text-sm font-black text-white">
                    替身娃娃 × {current.inventory.substituteDoll}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: RIVAL POD (Garrison & Starters Strictly Locked + CP / Type / Friendship / Bond+ Badges!) */}
            <div className="rounded-2xl border-3 border-amber-600/40 bg-amber-50/70 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-black text-amber-950">{targetPlayer?.name} 傳送艙</span>
                {selectedTargetMon && targetPlayer && (
                  <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-black text-white">
                    CP {calcPokemonCP(selectedTargetMon, targetPlayer.trainerId)}・❤️{selectedTargetMon.friendship}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
                {targetMons.map((m) => {
                  const sp = POKEMON_BY_ID[m.speciesId];
                  const tMeta = TYPE_META[sp.type];
                  const garrisoned = isPokemonGarrisoned(state, m);
                  const locked = m.isStarter || garrisoned || Boolean(sp.isMythical);
                  const selected = m.uid === selectedTargetMon?.uid;
                  const cp = targetPlayer ? calcPokemonCP(m, targetPlayer.trainerId) : 0;
                  const previewGain =
                    !locked &&
                    evaluateBonds([...current.pokemon, m]).activeBonds.length > currentBonds.activeBonds.length;

                  return (
                    <button
                      key={m.uid}
                      disabled={locked}
                      onClick={() => {
                        sfx.playClick();
                        setTargetUid(m.uid);
                        setFeedback(null);
                      }}
                      className={`relative flex flex-col items-center rounded-xl border-3 p-1.5 transition cursor-pointer disabled:opacity-40 disabled:grayscale ${
                        selected ? 'border-amber-600 bg-white shadow-md scale-[1.02]' : 'border-transparent bg-white/80'
                      }`}
                    >
                      {locked ? (
                        <span className="absolute right-1 top-1 rounded bg-slate-800 px-1 text-[9px] font-black text-white">
                          {garrisoned ? '駐守中' : m.isStarter ? '夥伴' : '幻獸'}
                        </span>
                      ) : previewGain ? (
                        <span className="absolute right-1 top-1 rounded bg-amber-300 border border-slate-900 px-1 text-[9px] font-black text-slate-950">
                          ✨羈絆+
                        </span>
                      ) : null}
                      {m.equippedItem === 'sootheBell' && (
                        <span className="absolute left-1 top-1 rounded bg-yellow-400 px-1 text-[9px] font-black text-slate-950">
                          🔔
                        </span>
                      )}
                      <img src={getPokemonArt(m.speciesId)} alt="" className="h-12 w-12 object-contain" />
                      <div className="text-xs font-black text-slate-900 truncate max-w-full">{sp.name}</div>
                      <div className="flex items-center gap-1 text-[10px] font-black">
                        <span className="rounded px-1 text-white" style={{ background: tMeta.color }}>
                          {tMeta.name}
                        </span>
                        <span className="text-amber-700">CP {cp}</span>
                      </div>
                      <div
                        className={`text-[10px] font-black ${
                          m.friendship >= 75
                            ? 'text-rose-600'
                            : m.friendship >= 50
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        ❤️{m.friendship}・Lv.{m.level}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* LIVE BOND SYNERGY PREVIEW BAR */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-indigo-900/20 bg-white/85 px-4 py-2 text-xs font-black">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-indigo-900">✨ 我方羈絆：</span>
              {currentBonds.activeBonds.length === 0 ? (
                <span className="text-slate-400">尚無</span>
              ) : (
                currentBonds.activeBonds.map((b) => (
                  <span
                    key={b.bond.id}
                    className="rounded-full px-2 py-0.5 text-[11px] text-white"
                    style={{ background: b.bond.color }}
                  >
                    {b.bond.icon} {b.bond.name}
                  </span>
                ))
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {bondDiff.gained.map((g) => (
                <span key={g} className="rounded-full border border-emerald-700 bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
                  ＋新增 {g}
                </span>
              ))}
              {bondDiff.lost.map((l) => (
                <span key={l} className="rounded-full border border-rose-700 bg-rose-100 px-2.5 py-0.5 text-rose-900">
                  －失去 {l}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Action Bar with Live Success Rate % */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t-2 border-amber-900/15 bg-amber-50/70 px-5 py-3">
          <div className="text-sm font-black text-rose-700">
            {feedback || activeEval.reason || ''}
          </div>
          {mode === 'fair' ? (
            <button
              onClick={handleFairSubmit}
              disabled={lockedAfterFail || activeEval.chance <= 0}
              className="n-btn rounded-2xl bg-gradient-to-b from-cyan-400 to-teal-600 px-7 py-2.5 text-base font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">
                啟動交換 {activeEval.chance > 0 ? `(${Math.round(activeEval.chance * 100)}%)` : ''}
              </span>
            </button>
          ) : (
            <button
              onClick={handleDollSubmit}
              disabled={lockedAfterFail || current.inventory.substituteDoll <= 0 || activeEval.chance <= 0}
              className="n-btn rounded-2xl bg-gradient-to-b from-purple-500 to-pink-600 px-7 py-2.5 text-base font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">
                啟動偷換 {activeEval.chance > 0 ? `(${Math.round(activeEval.chance * 100)}%)` : ''}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
