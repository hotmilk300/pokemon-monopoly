import React, { useMemo, useState } from 'react';
import { getActiveMap } from '../data/maps';
import { THEME_BONDS_LIST } from '../data/bonds';
import { ITEM_BY_ID } from '../data/items';
import { NODE_BY_ID } from '../data/mapKanto';
import { getPokemonArt, getTierColor, POKEMON_BY_ID, POKEMON_LIST, TYPE_META } from '../data/pokemon';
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
  onUnequipItem: (monUid: string) => void;
  onClose: () => void;
}

export const TeamDrawer: React.FC<TeamDrawerProps> = ({
  state,
  player,
  initialTab = 'team',
  onUsePotion,
  onUseEnergyDrink,
  onEquipItem,
  onUnequipItem,
  onClose,
}) => {
  const [tab, setTab] = useState<'team' | 'bonds' | 'pokedex' | 'quest'>(initialTab);
  const [equipPickerUid, setEquipPickerUid] = useState<string | null>(null);
  const [dexFilter, setDexFilter] = useState<'all' | 'owned' | 'missing'>('all');

  const bondInfo = evaluateBonds(player.pokemon);
  const bossCheck = canUnlockFinalBoss(state, player);
  const equipBag = Object.entries(player.inventory.equipment).filter(([, c]) => c > 0);

  // Full 154-Species Pokédex Registration Map (includes all caught + evolved species!)
  const speciesOwnerMap = useMemo(() => {
    const map: Record<number, string> = { ...(state.registeredSpecies || {}) };
    for (const pl of state.players) {
      for (const m of pl.pokemon) {
        map[m.speciesId] = pl.id;
      }
    }
    return map;
  }, [state.players, state.registeredSpecies]);

  const registeredCount = Object.keys(speciesOwnerMap).length;
  const filteredDex = useMemo(() => {
    return POKEMON_LIST.filter((sp) => {
      const hasOwner = Boolean(speciesOwnerMap[sp.id]);
      if (dexFilter === 'owned') return hasOwner;
      if (dexFilter === 'missing') return !hasOwner;
      return true;
    });
  }, [dexFilter, speciesOwnerMap]);

  return (
    <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="m-card n-plaque flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl">
        {/* Enlarged Kid-Friendly Header Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-4 text-white border-b-4 border-slate-900">
          <div className="flex flex-wrap gap-2.5">
            {[
              { id: 'team', label: `🐾 隊伍 (${player.pokemon.length})` },
              { id: 'bonds', label: `✨ 羈絆 (${bondInfo.activeBonds.length})` },
              { id: 'pokedex', label: `📖 圖鑑 (${registeredCount}/${POKEMON_LIST.length})` },
              { id: 'quest', label: `🌟 ${getActiveMap().mythicalName} ${player.mewClues}/3` },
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

        <div className="team-body flex-1 overflow-y-auto p-5">
          {/* ===== TEAM TAB: Quantified CP + 4 Stat Bars + RPG Equipment Slot! ===== */}
          {tab === 'team' && (
            <div className="space-y-4">
              {/* Top Quick Bag Bar + Armory Overview */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-3 border-slate-900 bg-amber-100/80 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-amber-950">⚔️ 裝備：</span>
                  {equipBag.length === 0 ? (
                    <span className="text-xs font-black text-slate-400">空</span>
                  ) : (
                    equipBag.map(([id, cnt]) => {
                      const it = ITEM_BY_ID[id];
                      return (
                        <span
                          key={id}
                          className="flex items-center gap-1 rounded-xl border-2 border-slate-900 bg-white px-2.5 py-1 text-xs font-black text-slate-900"
                        >
                          <img src={it?.icon} alt="" className="h-5 w-5 object-contain" />
                          <span>{it?.name}</span>
                          <span className="text-amber-700">×{cnt}</span>
                        </span>
                      );
                    })
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    disabled={player.inventory.potion <= 0}
                    onClick={onUsePotion}
                    className="n-btn flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-1.5 text-sm font-black text-white cursor-pointer"
                  >
                    <img src="./assets/items/super-potion.png" alt="" className="h-6 w-6" />
                    傷藥 ×{player.inventory.potion}
                  </button>
                  <button
                    disabled={player.inventory.energyDrink <= 0}
                    onClick={onUseEnergyDrink}
                    className="n-btn flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-1.5 text-sm font-black text-white cursor-pointer"
                  >
                    <EnergyIcon className="w-5 h-5" />
                    飲料 ×{player.inventory.energyDrink}
                  </button>
                </div>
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
                  const equippedDef = m.equippedItem ? ITEM_BY_ID[m.equippedItem] : null;
                  const pickingHere = equipPickerUid === m.uid;

                  return (
                    <div
                      key={m.uid}
                      className={`rounded-3xl border-3 bg-white p-4 shadow-md ${
                        garrisonNode ? 'border-emerald-600 bg-emerald-50/35' : 'border-slate-900/25'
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

                      {/* RPG-STYLE EQUIPMENT SLOT (Equip / Unequip / Swap Freely!) */}
                      <div className="mt-3 pt-2.5 border-t-2 border-dashed border-slate-200">
                        {equippedDef ? (
                          <div className="flex items-center justify-between gap-2 rounded-2xl border-3 border-indigo-600 bg-gradient-to-r from-indigo-50 to-amber-50 px-2.5 py-1.5 shadow-inner">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 bg-white shadow">
                                <img src={equippedDef.icon} alt="" className="h-8 w-8 object-contain" />
                              </div>
                              <div className="min-w-0 leading-tight">
                                <div className="text-xs font-black text-indigo-950 truncate">
                                  {equippedDef.name}
                                </div>
                                <div className="text-[10px] font-black text-indigo-700 truncate">
                                  {equippedDef.shortDesc.replace('裝備：', '')}
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                sfx.playClick();
                                onUnequipItem(m.uid);
                              }}
                              className="shrink-0 rounded-xl border-2 border-slate-900 bg-rose-500 px-2.5 py-1 text-xs font-black text-white hover:bg-rose-600 cursor-pointer"
                            >
                              卸下
                            </button>
                          </div>
                        ) : (
                          <div>
                            <button
                              disabled={equipBag.length === 0}
                              onClick={() => {
                                sfx.playClick();
                                setEquipPickerUid(pickingHere ? null : m.uid);
                              }}
                              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-400 bg-slate-50 py-2 text-xs font-black text-slate-700 hover:border-indigo-500 hover:bg-indigo-50 cursor-pointer disabled:opacity-45"
                            >
                              <span className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-slate-400 bg-white text-sm">
                                ＋
                              </span>
                              <span>{equipBag.length > 0 ? '裝備' : '無裝備'}</span>
                            </button>

                            {pickingHere && equipBag.length > 0 && (
                              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-2xl border-3 border-slate-900 bg-slate-900/95 p-2">
                                {equipBag.map(([id, cnt]) => {
                                  const it = ITEM_BY_ID[id];
                                  return (
                                    <button
                                      key={id}
                                      onClick={() => {
                                        onEquipItem(m.uid, id);
                                        setEquipPickerUid(null);
                                      }}
                                      className="flex items-center gap-1.5 rounded-xl border-2 border-amber-400 bg-white px-2 py-1.5 text-left hover:bg-amber-50 cursor-pointer"
                                    >
                                      <img src={it?.icon} alt="" className="h-7 w-7 shrink-0 object-contain" />
                                      <div className="min-w-0 leading-tight">
                                        <div className="text-[11px] font-black text-slate-900 truncate">
                                          {it?.name} ×{cnt}
                                        </div>
                                        <div className="text-[9px] font-black text-slate-600 truncate">
                                          {it?.shortDesc.replace('裝備：', '')}
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== BONDS TAB ===== */}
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

          {/* ===== FULL 154-SPECIES POKEDEX TAB! ===== */}
          {tab === 'pokedex' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-base font-black text-slate-900">
                  📖 圖鑑：{registeredCount} / {POKEMON_LIST.length}
                </div>
                <div className="flex gap-2">
                  {[
                    { k: 'all', label: `全部 (${POKEMON_LIST.length})` },
                    { k: 'owned', label: `已登錄 (${registeredCount})` },
                    { k: 'missing', label: `未登錄 (${POKEMON_LIST.length - registeredCount})` },
                  ].map((f) => (
                    <button
                      key={f.k}
                      onClick={() => {
                        sfx.playClick();
                        setDexFilter(f.k as typeof dexFilter);
                      }}
                      className={`n-btn rounded-xl px-3.5 py-1 text-xs font-black cursor-pointer ${
                        dexFilter === f.k ? 'bg-amber-400 text-slate-950' : 'bg-white text-slate-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {filteredDex.map((sp) => {
                  const ownerId = speciesOwnerMap[sp.id];
                  const owner = ownerId ? state.players.find((p) => p.id === ownerId) : null;
                  const tMeta = TYPE_META[sp.type];
                  return (
                    <div
                      key={sp.id}
                      className={`relative flex flex-col items-center rounded-2xl border-3 p-2 text-center ${
                        owner ? 'bg-white shadow-sm' : 'border-slate-200 bg-slate-100/70 opacity-60'
                      }`}
                      style={{ borderColor: owner?.color }}
                    >
                      <span className="absolute left-1.5 top-1 text-[9px] font-black text-slate-400">
                        #{String(sp.id).padStart(3, '0')}
                      </span>
                      <img
                        src={getPokemonArt(sp.id)}
                        alt={sp.name}
                        className={`mt-2 h-14 w-14 object-contain ${owner ? '' : 'grayscale opacity-40'}`}
                      />
                      <div className="text-xs font-black text-slate-900 truncate w-full">
                        {sp.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-black text-white"
                          style={{ background: tMeta.color }}
                        >
                          {tMeta.name}
                        </span>
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[9px] font-black text-white"
                          style={{ background: owner ? owner.color : '#94a3b8' }}
                        >
                          {owner ? (owner.trainerId === 'rocket' ? '火箭隊' : owner.name) : '未收服'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== MEW & BOSS TAB ===== */}
          {tab === 'quest' && (
            <div className="space-y-5">
              <div className="rounded-3xl border-3 border-pink-400 bg-gradient-to-br from-pink-50 to-purple-100 p-6 flex items-center gap-6">
                <img src={getPokemonArt(getActiveMap().mythicalSpeciesId)} alt={getActiveMap().mythicalName} className="h-36 w-36 object-contain animate-bob" />
                <div className="flex-1">
                  <div className="text-2xl font-black text-pink-900">{getActiveMap().mythicalName}線索</div>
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
                  {bossCheck.unlocked ? `${getActiveMap().leagueName}已開放挑戰！` : `集滿${getActiveMap().mythicalName} / 4 道館解鎖`}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
