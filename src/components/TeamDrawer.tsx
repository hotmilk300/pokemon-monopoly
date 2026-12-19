import React, { useState } from 'react';
import { THEME_BONDS_LIST } from '../data/bonds';
import { ITEM_BY_ID } from '../data/items';
import { NODE_BY_ID } from '../data/mapKanto';
import { ALL_BASE_FAMILIES, getPokemonArt, getTierColor, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { sfx } from '../engine/audio';
import {
  calcPokemonCP,
  calcStats,
  canUnlockFinalBoss,
  evaluateBonds,
  expNeededForNextLevel,
} from '../engine/gameLogic';
import { GameState, PlayerState } from '../types/game';
import { EnergyIcon } from './GameIcons';

interface TeamDrawerProps {
  state: GameState;
  player: PlayerState;
  initialTab?: 'team' | 'bonds' | 'pokedex' | 'quest';
  onUsePotion: () => void;
  onUseEnergyDrink: () => void;
  onEquipItem: (monUid: string, itemId: string) => void;
  onClose: () => void;
}

export const TeamDrawer: React.FC<TeamDrawerProps> = ({
  state,
  player,
  initialTab = 'team',
  onUsePotion,
  onUseEnergyDrink,
  onEquipItem,
  onClose,
}) => {
  const [tab, setTab] = useState<'team' | 'bonds' | 'pokedex' | 'quest'>(initialTab);
  const bondInfo = evaluateBonds(player.pokemon);
  const bossCheck = canUnlockFinalBoss(state, player);
  const equipBag = Object.entries(player.inventory.equipment).filter(([, c]) => c > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="n-plaque flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl">
        {/* Enlarged Kid-Friendly Header Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 text-white border-b-4 border-slate-900">
          <div className="flex flex-wrap gap-2.5">
            {[
              { id: 'team', label: `🐾 隊伍 (${player.pokemon.length})` },
              { id: 'bonds', label: `✨ 羈絆 (${bondInfo.activeBonds.length})` },
              { id: 'pokedex', label: `📖 圖鑑 (${Object.keys(state.ownedFamilies).length}/79)` },
              { id: 'quest', label: `🌟 夢幻 ${player.mewClues}/3` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  sfx.playClick();
                  setTab(t.id as typeof tab);
                }}
                className={`n-btn rounded-2xl px-5 py-2 text-lg font-black cursor-pointer ${
                  tab === t.id ? 'bg-white text-amber-900' : 'bg-amber-700 text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="n-btn rounded-2xl bg-slate-900 px-5 py-2 text-lg font-black text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {/* ===== TEAM TAB: Quantified CP + 4 Stat Bars + Garrison Location! ===== */}
          {tab === 'team' && (
            <div className="space-y-4">
              <div className="flex items-center justify-end gap-3">
                <button
                  disabled={player.inventory.potion <= 0}
                  onClick={onUsePotion}
                  className="n-btn flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2 text-base font-black text-white cursor-pointer"
                >
                  <img src="./assets/items/super-potion.png" alt="" className="h-7 w-7" />
                  傷藥 ×{player.inventory.potion}
                </button>
                <button
                  disabled={player.inventory.energyDrink <= 0}
                  onClick={onUseEnergyDrink}
                  className="n-btn flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-2 text-base font-black text-white cursor-pointer"
                >
                  <EnergyIcon className="w-6 h-6" />
                  飲料 ×{player.inventory.energyDrink}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {player.pokemon.map((m) => {
                  const sp = POKEMON_BY_ID[m.speciesId];
                  const tmeta = TYPE_META[sp.type];
                  const tierStyle = getTierColor(sp.tier);
                  const needExp = expNeededForNextLevel(m.level);
                  const stats = calcStats(m, player.trainerId);
                  const cp = calcPokemonCP(m, player.trainerId);
                  const garrisonNode =
                    m.assignedNodeId !== undefined ? NODE_BY_ID[m.assignedNodeId] : null;

                  return (
                    <div
                      key={m.uid}
                      className={`rounded-3xl border-3 bg-white p-4 shadow-md ${
                        garrisonNode ? 'border-emerald-500 bg-emerald-50/35' : 'border-amber-900/20'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <img src={getPokemonArt(m.speciesId)} alt={sp.name} className="h-20 w-20 object-contain" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xl font-black text-slate-900 truncate">{sp.name}</span>
                            <span
                              className="rounded-full px-2 py-0.5 text-xs font-black text-white shrink-0"
                              style={{ background: tierStyle.bg }}
                            >
                              {sp.tier}
                            </span>
                          </div>

                          <div className="mt-1 flex items-center gap-2 text-sm font-black">
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                              CP {cp}
                            </span>
                            <span style={{ color: tmeta.color }}>{tmeta.name}</span>
                            <span className="text-slate-700">Lv.{m.level}</span>
                          </div>

                          <div className="mt-1.5 flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-black text-white ${
                                garrisonNode ? 'bg-emerald-600' : 'bg-sky-600'
                              }`}
                            >
                              {garrisonNode ? `🏟️ 駐守：${garrisonNode.name}` : '🎒 隨行中'}
                            </span>
                            {sp.evolveLv && (
                              <span className="text-xs font-black text-emerald-700">
                                Lv.{sp.evolveLv} 進化
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Quantified 4 Stat Bars (HP / ATK / DEF / SPD) + EXP */}
                      <div className="mt-3 space-y-1.5 text-xs font-black">
                        <div className="flex items-center gap-2">
                          <span className="w-8 text-emerald-700">HP</span>
                          <div className="h-2.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500"
                              style={{ width: `${Math.round((m.hp / m.maxHp) * 100)}%` }}
                            />
                          </div>
                          <span className="w-14 text-right text-slate-800">{m.hp}/{m.maxHp}</span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-0.5">
                          <div>
                            <div className="flex justify-between text-[11px] text-rose-700">
                              <span>攻</span>
                              <span>{stats.atk}</span>
                            </div>
                            <div className="h-2 rounded-full bg-rose-100 overflow-hidden">
                              <div
                                className="h-full bg-rose-500"
                                style={{ width: `${Math.min(100, Math.round((stats.atk / 190) * 100))}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] text-sky-700">
                              <span>防</span>
                              <span>{stats.def}</span>
                            </div>
                            <div className="h-2 rounded-full bg-sky-100 overflow-hidden">
                              <div
                                className="h-full bg-sky-500"
                                style={{ width: `${Math.min(100, Math.round((stats.def / 190) * 100))}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] text-amber-700">
                              <span>速</span>
                              <span>{stats.spd}</span>
                            </div>
                            <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
                              <div
                                className="h-full bg-amber-500"
                                style={{ width: `${Math.min(100, Math.round((stats.spd / 150) * 100))}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="w-8 text-sky-700">EXP</span>
                          <div className="h-2 flex-1 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full bg-sky-500"
                              style={{ width: `${Math.min(100, Math.round((m.exp / needExp) * 100))}%` }}
                            />
                          </div>
                          <span className="text-pink-600">❤️{m.friendship}</span>
                        </div>
                      </div>

                      {equipBag.length > 0 && !m.equippedItem && (
                        <button
                          onClick={() => onEquipItem(m.uid, equipBag[0][0])}
                          className="mt-2.5 w-full rounded-xl bg-indigo-100 py-1.5 text-sm font-black text-indigo-800 hover:bg-indigo-200 cursor-pointer"
                        >
                          裝上 {ITEM_BY_ID[equipBag[0][0]]?.name}
                        </button>
                      )}
                      {m.equippedItem && (
                        <div className="mt-2 text-xs font-black text-indigo-700">
                          裝備：{ITEM_BY_ID[m.equippedItem]?.name}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== BONDS TAB (Enlarged ~1.35× for Kids!) ===== */}
          {tab === 'bonds' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border-3 border-slate-900 bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 text-white">
                <span className="n-stroke-sm text-2xl font-black">
                  攻 +{Math.round(bondInfo.totalAtkBonus * 100)}%　防 +{Math.round(bondInfo.totalDefBonus * 100)}%
                </span>
                <span className="rounded-full bg-white/25 px-4 py-1 text-base font-black">
                  {bondInfo.activeBonds.length} 條啟動中
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {THEME_BONDS_LIST.map((bond) => {
                  const fids = bond.familyIds || [];
                  const ownedCount = fids.filter((fid) =>
                    player.pokemon.some((m) => m.familyId === fid),
                  ).length;
                  const isLit = ownedCount >= (bond.minCount || 2);
                  return (
                    <div
                      key={bond.id}
                      className={`rounded-3xl border-3 p-4 ${
                        isLit ? 'border-amber-500 bg-amber-50 shadow-md' : 'border-amber-900/15 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-lg font-black text-slate-900">
                          {bond.icon} {bond.name}
                        </span>
                        <span
                          className="rounded-full px-3.5 py-0.5 text-sm font-black text-white"
                          style={{ background: isLit ? bond.color : '#94a3b8' }}
                        >
                          {ownedCount}/{fids.length}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {fids.map((fid) => {
                          const sp = POKEMON_BY_ID[fid];
                          const holderId = state.ownedFamilies[fid];
                          const holder = holderId
                            ? state.players.find((p) => p.id === holderId)
                            : null;
                          const mine = holderId === player.id;
                          return (
                            <div
                              key={fid}
                              className={`flex items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-sm font-black ${
                                mine
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                  : holder
                                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                                    : 'border-slate-200 bg-slate-50 text-slate-500'
                              }`}
                            >
                              <img src={getPokemonArt(fid)} alt="" className="h-9 w-9 object-contain" />
                              <span>{sp?.name}</span>
                              {holder && !mine && <span className="text-xs">({holder.name})</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== POKEDEX TAB (Enlarged Cards!) ===== */}
          {tab === 'pokedex' && (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {ALL_BASE_FAMILIES.map((sp) => {
                const ownerId = state.ownedFamilies[sp.familyId];
                const owner = ownerId ? state.players.find((p) => p.id === ownerId) : null;
                return (
                  <div
                    key={sp.id}
                    className={`flex flex-col items-center rounded-2xl border-3 p-2.5 text-center ${
                      owner ? 'bg-white shadow-sm' : 'border-slate-200 bg-slate-100/70 opacity-60'
                    }`}
                    style={{ borderColor: owner?.color }}
                  >
                    <img
                      src={getPokemonArt(sp.id)}
                      alt={sp.name}
                      className={`h-16 w-16 object-contain ${owner ? '' : 'grayscale opacity-45'}`}
                    />
                    <div className="text-sm font-black text-slate-900 truncate w-full">
                      {sp.name}
                    </div>
                    <div
                      className="mt-1 rounded-full px-2.5 py-0.5 text-xs font-black text-white"
                      style={{ background: owner ? owner.color : '#94a3b8' }}
                    >
                      {owner ? owner.name : '未收服'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ===== MEW & BOSS TAB ===== */}
          {tab === 'quest' && (
            <div className="space-y-5">
              <div className="rounded-3xl border-3 border-pink-400 bg-gradient-to-br from-pink-50 to-purple-100 p-6 flex items-center gap-6">
                <img src={getPokemonArt(151)} alt="夢幻" className="h-36 w-36 object-contain animate-bob" />
                <div className="flex-1">
                  <div className="text-2xl font-black text-pink-900">夢幻遺跡線索</div>
                  <div className="mt-4 flex items-center gap-3">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`rounded-2xl border-3 px-6 py-3 text-lg font-black ${
                          player.mewClues >= idx || player.hasMew
                            ? 'border-pink-600 bg-pink-500 text-white'
                            : 'border-pink-200 bg-white text-pink-300'
                        }`}
                      >
                        {player.mewClues >= idx || player.hasMew ? `✨ ${idx}` : `？ ${idx}`}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border-3 border-amber-500 bg-amber-50 p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img src={getPokemonArt(150)} alt="" className="h-24 w-24 object-contain" />
                  <img src={getPokemonArt(149)} alt="" className="h-20 w-20 object-contain" />
                  <img src={getPokemonArt(145)} alt="" className="h-20 w-20 object-contain" />
                </div>
                <div
                  className={`rounded-2xl px-5 py-3 text-base font-black ${
                    bossCheck.unlocked ? 'bg-emerald-500 text-white' : 'bg-amber-200 text-amber-950'
                  }`}
                >
                  {bossCheck.unlocked ? '石英高原已開放挑戰！' : '集滿夢幻 / 4 道館解鎖'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
