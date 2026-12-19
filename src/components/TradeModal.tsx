import React, { useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { OwnedPokemon, PlayerState } from '../types/game';

interface TradeModalProps {
  current: PlayerState;
  others: PlayerState[];
  onFairSwap: (myMonUid: string, targetPlayerId: string, targetMonUid: string) => void;
  onDollHeist: (targetPlayerId: string, targetMonUid: string) => { success: boolean; message: string };
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  current,
  others,
  onFairSwap,
  onDollHeist,
  onClose,
}) => {
  const activeOthers = others.filter((o) => !o.bankrupt && o.pokemon.length > 0);
  const [mode, setMode] = useState<'fair' | 'doll'>('fair');
  const [targetPid, setTargetPid] = useState<string>(activeOthers[0]?.id ?? '');
  const [myUid, setMyUid] = useState<string>(
    current.pokemon.find((m) => !m.isStarter)?.uid ?? current.pokemon[0]?.uid ?? '',
  );
  const [targetUid, setTargetUid] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const targetPlayer = activeOthers.find((o) => o.id === targetPid);
  const targetMons = targetPlayer?.pokemon ?? [];
  const selectedTargetMon = targetMons.find((m) => m.uid === targetUid) || targetMons[0];
  const selectedMyMon = current.pokemon.find((m) => m.uid === myUid);

  const canDollTarget = (mon: OwnedPokemon) => {
    const sp = POKEMON_BY_ID[mon.speciesId];
    if (mon.isStarter || sp.isMythical || mon.equippedItem === 'sootheBell' || mon.assignedNodeId !== undefined) return false;
    return mon.friendship < 55;
  };

  const handleFairSubmit = () => {
    if (!targetPlayer || !selectedMyMon || !selectedTargetMon) return;
    if (selectedTargetMon.isStarter || selectedTargetMon.assignedNodeId !== undefined) {
      setFeedback('起始夥伴或駐守道館中的寶可夢無法交換！');
      return;
    }
    const myBst = POKEMON_BY_ID[selectedMyMon.speciesId].bst + selectedMyMon.level * 12;
    const tgtBst = POKEMON_BY_ID[selectedTargetMon.speciesId].bst + selectedTargetMon.level * 12;
    if (!targetPlayer.isHuman && myBst + 65 < tgtBst) {
      sfx.playAlarm();
      setFeedback(`${targetPlayer.name} 搖搖頭拒絕了交換！`);
      return;
    }
    sfx.playFanfare();
    onFairSwap(selectedMyMon.uid, targetPlayer.id, selectedTargetMon.uid);
  };

  const handleDollSubmit = () => {
    if (!targetPlayer || !selectedTargetMon || current.inventory.substituteDoll <= 0) return;
    if (!canDollTarget(selectedTargetMon)) {
      setFeedback('親密度太高或已保護，無法偷換！');
      return;
    }
    const res = onDollHeist(targetPlayer.id, selectedTargetMon.uid);
    if (res.success) sfx.playFanfare();
    else sfx.playAlarm();
    setFeedback(res.message);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="n-plaque animate-pop-banner w-full max-w-4xl overflow-hidden rounded-3xl">
        {/* Hand-Drawn Manga Link Trade Center Banner! */}
        <div
          className="relative h-32 flex items-end justify-between bg-cover bg-center px-5 py-3.5 text-white border-b-4 border-slate-950"
          style={{ backgroundImage: `url('./assets/scenes/trade_manga.jpg')` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="relative z-10 flex items-center gap-3">
            <img src="./assets/buildings/trade.png" alt="" className="h-14 w-14 object-contain drop-shadow-lg" />
            <div className="n-stroke text-3xl font-black">連線交換中心</div>
          </div>
          <button
            onClick={onClose}
            className="n-btn relative z-10 rounded-xl bg-slate-900 px-5 py-1.5 text-sm font-black text-white cursor-pointer"
          >
            離開
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-cyan-950/10 px-5 py-3 border-b-2 border-amber-900/15">
          <div className="flex gap-2">
            <button
              onClick={() => {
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
          </div>

          <div className="flex items-center gap-1.5">
            {activeOthers.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  setTargetPid(o.id);
                  setTargetUid(o.pokemon[0]?.uid ?? '');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 rounded-full border-3 px-2.5 py-1 text-xs font-black cursor-pointer ${
                  targetPid === o.id ? 'bg-white shadow-md scale-105' : 'opacity-60 bg-white/60'
                }`}
                style={{ borderColor: o.color, color: o.color }}
              >
                <img src={TRAINER_BY_ID[o.trainerId].portrait} alt="" className="h-6 w-6 rounded-full object-cover" />
                {o.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
          <div className="rounded-2xl border-3 border-cyan-600/40 bg-cyan-50/70 p-3.5">
            <div className="text-sm font-black text-cyan-950 mb-2">
              {mode === 'fair' ? '我方傳送艙' : '替身娃娃傳送艙'}
            </div>
            {mode === 'fair' ? (
              <div className="grid grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-2">
                {current.pokemon.map((m) => {
                  const sp = POKEMON_BY_ID[m.speciesId];
                  const selected = m.uid === selectedMyMon?.uid;
                  return (
                    <button
                      key={m.uid}
                      disabled={m.isStarter || m.assignedNodeId !== undefined}
                      onClick={() => setMyUid(m.uid)}
                      className={`flex flex-col items-center rounded-xl border-3 p-2 cursor-pointer disabled:opacity-40 ${
                        selected ? 'border-cyan-600 bg-white shadow' : 'border-transparent bg-white/75'
                      }`}
                    >
                      <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                      <div className="text-sm font-black text-slate-900">{sp.name}</div>
                      <div className="text-xs font-black text-slate-500">
                        {m.assignedNodeId !== undefined ? '駐守中' : `Lv.${m.level}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8">
                <img src="./assets/items/poke-doll.png" alt="" className="h-28 w-28 object-contain animate-bob" />
                <div className="mt-2 rounded-full bg-purple-600 px-4 py-1 text-sm font-black text-white">
                  替身娃娃 × {current.inventory.substituteDoll}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border-3 border-amber-600/40 bg-amber-50/70 p-3.5">
            <div className="text-sm font-black text-amber-950 mb-2">{targetPlayer?.name} 傳送艙</div>
            <div className="grid grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-2">
              {targetMons.map((m) => {
                const sp = POKEMON_BY_ID[m.speciesId];
                const selected = m.uid === selectedTargetMon?.uid;
                const okDoll = canDollTarget(m);
                return (
                  <button
                    key={m.uid}
                    onClick={() => setTargetUid(m.uid)}
                    className={`flex flex-col items-center rounded-xl border-3 p-2 cursor-pointer ${
                      selected ? 'border-amber-600 bg-white shadow' : 'border-transparent bg-white/75'
                    }`}
                  >
                    <img src={getPokemonArt(m.speciesId)} alt="" className="h-12 w-12 object-contain" />
                    <div className="text-xs font-black text-slate-900">{sp.name}</div>
                    <div className="text-[10px] font-black text-pink-600">❤️{m.friendship}</div>
                    {mode === 'doll' && (
                      <span
                        className={`mt-0.5 rounded-full px-1.5 text-[9px] font-black text-white ${
                          okDoll ? 'bg-purple-600' : 'bg-slate-400'
                        }`}
                      >
                        {okDoll ? '可偷換' : '鎖定'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t-2 border-amber-900/15 px-5 py-3.5">
          <div className="text-sm font-black text-rose-600">{feedback || ''}</div>
          {mode === 'fair' ? (
            <button
              onClick={handleFairSubmit}
              disabled={!selectedMyMon || !selectedTargetMon || selectedMyMon.isStarter}
              className="n-btn rounded-2xl bg-gradient-to-b from-cyan-400 to-teal-600 px-7 py-2.5 text-base font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">啟動交換</span>
            </button>
          ) : (
            <button
              onClick={handleDollSubmit}
              disabled={current.inventory.substituteDoll <= 0 || !selectedTargetMon}
              className="n-btn rounded-2xl bg-gradient-to-b from-purple-500 to-pink-600 px-7 py-2.5 text-base font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">啟動偷換！</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
