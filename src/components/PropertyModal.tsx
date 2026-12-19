import React, { useMemo, useState } from 'react';
import { NODE_BY_ID } from '../data/mapKanto';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import {
  buildGymDefenseSquad,
  calcPokemonCP,
  calcTeamCP,
  calculatePropertyToll,
  evaluateBonds,
  getGarrisonPokemon,
  getPartyPokemon,
  pickBestTeamUids,
} from '../engine/gameLogic';
import { BattleMode, GameState, GymSpec, PlayerState } from '../types/game';
import { BondIcon, CoinIcon, EnergyIcon, GymIcon, ShieldIcon, SwordIcon } from './GameIcons';

interface PropertyModalProps {
  state: GameState;
  player: PlayerState;
  nodeId: number;
  justCaptured?: boolean;
  onBuyProperty: (defenderUids: string[]) => void;
  onUpdateGarrison: (defenderUids: string[]) => void;
  onUpgradeProperty: (spec?: GymSpec) => void;
  onRechargeShield: () => void;
  onPayToll: () => void;
  onUseSmokeBall: () => void;
  onStartBattle: (mode: BattleMode, teamUids: string[], energyCost: number) => void;
  onBuySpecialty: () => void;
  onClose: () => void;
}

const GYM_SPECS: {
  id: GymSpec;
  icon: string;
  name: string;
  tag: string;
  gradient: string;
}[] = [
  {
    id: 'dojo',
    icon: '🏋️',
    name: '修行道場',
    tag: 'EXP UP++',
    gradient: 'from-rose-500 to-orange-600',
  },
  {
    id: 'hotspring',
    icon: '♨️',
    name: '治癒溫泉',
    tag: '回血＋護盾++',
    gradient: 'from-pink-500 to-fuchsia-600',
  },
  {
    id: 'market',
    icon: '💰',
    name: '商業廣場',
    tag: '稅收過路費++',
    gradient: 'from-amber-400 to-yellow-600',
  },
];

export const PropertyModal: React.FC<PropertyModalProps> = ({
  state,
  player,
  nodeId,
  justCaptured,
  onBuyProperty,
  onUpdateGarrison,
  onUpgradeProperty,
  onRechargeShield,
  onPayToll,
  onUseSmokeBall,
  onStartBattle,
  onBuySpecialty,
  onClose,
}) => {
  const node = NODE_BY_ID[nodeId];
  const prop = state.properties[nodeId];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;

  const isGym = node?.type === 'gym';
  const partyMons = useMemo(() => getPartyPokemon(player), [player]);
  const currentGarrison = useMemo(
    () => (isGym && owner?.id === player.id ? getGarrisonPokemon(player, nodeId) : []),
    [isGym, owner?.id, player, nodeId],
  );

  // Initial garrison draft when buying an unowned Gym (leave at least 1 in party!)
  const [buyGarrisonUids, setBuyGarrisonUids] = useState<string[]>(() => {
    if (!isGym || partyMons.length <= 1) return [];
    return [partyMons[partyMons.length - 1].uid];
  });

  // Selected Gym upgrade specialization
  const [selectedSpec, setSelectedSpec] = useState<GymSpec>(prop?.specialization || 'dojo');

  // Selected battle team strictly from ACCOMPANYING (non-garrisoned) party!
  const [selectedTeamUids, setSelectedTeamUids] = useState<string[]>(() =>
    pickBestTeamUids(player, 3),
  );

  if (!node || !prop) return null;

  const buyPrice = node.basePrice || 1200;
  const upgradePrice = prop.level === 1 ? Math.round(buyPrice * 0.9) : Math.round(buyPrice * 1.45);
  const toll = owner && owner.id !== player.id ? calculatePropertyToll(state, nodeId, player) : 0;

  const toggleBuyGarrison = (uid: string) => {
    sfx.playClick();
    setBuyGarrisonUids((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= 5) return prev;
      // Must keep at least 1 Pokémon accompanying the trainer!
      if (partyMons.length - (prev.length + 1) < 1) return prev;
      return [...prev, uid];
    });
  };

  const toggleOwnGarrison = (uid: string) => {
    sfx.playClick();
    const curIds = currentGarrison.map((m) => m.uid);
    if (curIds.includes(uid)) {
      onUpdateGarrison(curIds.filter((x) => x !== uid));
    } else {
      if (curIds.length >= 5) return;
      if (partyMons.length <= 1) return; // Always keep at least 1 with trainer!
      onUpdateGarrison([...curIds, uid]);
    }
  };

  const toggleTeamMon = (uid: string) => {
    sfx.playClick();
    setSelectedTeamUids((prev) => {
      if (prev.includes(uid)) return prev.length > 1 ? prev.filter((x) => x !== uid) : prev;
      if (prev.length >= 3) return [...prev.slice(1), uid];
      return [...prev, uid];
    });
  };

  const selectedMons = selectedTeamUids
    .map((u) => partyMons.find((m) => m.uid === u))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  const previewBonds = evaluateBonds(selectedMons);

  const enemyDefenders = useMemo(() => {
    if (!owner || owner.id === player.id) return [];
    return buildGymDefenseSquad(state, nodeId, owner, 3);
  }, [state, owner, player.id, nodeId]);

  const myCP = calcTeamCP(selectedMons, player.trainerId);
  const enemyCP = owner ? calcTeamCP(enemyDefenders.slice(0, 3), owner.trainerId) : 0;
  const cpRatio = Math.min(92, Math.max(8, Math.round((myCP / Math.max(1, myCP + enemyCP)) * 100)));

  const teamEnergyCost = 60;
  const siegeEnergyCost = 100;

  const getPlotImg = (lvl: 0 | 1 | 2 | 3) => {
    if (isGym) return `./assets/buildings/gym_lv${lvl}.png`;
    if (lvl === 1) return './assets/buildings/house.png';
    if (lvl === 2) return './assets/buildings/inn.png';
    if (lvl === 3) return './assets/buildings/dept.png';
    return './assets/props/fence.png';
  };
  const currentLvl = (owner ? prop.level : 0) as 0 | 1 | 2 | 3;
  const currentSpecDef = GYM_SPECS.find((s) => s.id === prop.specialization);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]">
      <div className="n-plaque animate-pop-banner w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl">
        {/* Dramatic Game Crest Header (Enlarged for Kids!) */}
        <div
          className="relative flex items-center justify-between px-6 py-4 text-white border-b-4 border-slate-900"
          style={{
            background: owner
              ? `linear-gradient(125deg, ${owner.color} 0%, #1e293b 100%)`
              : isGym
                ? `linear-gradient(125deg, ${TYPE_META[node.gymType || 'normal'].color} 0%, #d97706 100%)`
                : 'linear-gradient(125deg, #0284c7 0%, #1d4ed8 100%)',
          }}
        >
          <div className="flex items-center gap-4">
            <img
              src={getPlotImg(currentLvl)}
              alt=""
              className="h-24 w-24 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="n-stroke text-3xl font-black tracking-wide">{node.name}</span>
                {justCaptured && (
                  <span className="rounded-full border-2 border-white bg-emerald-500 px-3 py-0.5 text-sm font-black shadow">
                    🎉 佔領成功！
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {owner ? (
                  <>
                    <div className="flex items-center gap-1.5 rounded-full border-2 border-white bg-black/35 px-3 py-0.5 text-sm font-black">
                      <img
                        src={TRAINER_BY_ID[owner.trainerId].portrait}
                        alt=""
                        className="h-6 w-6 rounded-full object-cover"
                      />
                      <span>{owner.name}</span>
                    </div>
                    <span className="rounded-full border-2 border-amber-200 bg-amber-500 px-3 py-0.5 text-sm font-black text-white">
                      {'★'.repeat(prop.level)}
                    </span>
                    {isGym && (
                      <span className="flex items-center gap-1 rounded-full border-2 border-sky-200 bg-sky-600 px-3 py-0.5 text-sm font-black text-white">
                        <ShieldIcon className="w-4 h-4" />
                        {prop.shieldEnergy}
                      </span>
                    )}
                    {currentSpecDef && (
                      <span className="rounded-full border-2 border-white bg-purple-600 px-3 py-0.5 text-sm font-black">
                        {currentSpecDef.icon} {currentSpecDef.name}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="rounded-full border-2 border-white/80 bg-black/25 px-3.5 py-0.5 text-sm font-black">
                    {isGym ? '🏟️ 空道館地' : '🏠 空城鎮地'}・{node.region}
                  </span>
                )}
              </div>
            </div>
          </div>

          {isGym && owner && enemyDefenders[0] && owner.id !== player.id && (
            <img
              src={getPokemonArt(enemyDefenders[0].speciesId)}
              alt=""
              className="h-24 w-24 object-contain drop-shadow-xl animate-bob"
            />
          )}
        </div>

        {/* Tactile Visual Action Area */}
        <div className="p-5 space-y-4">
          {/* ===== 1. UNOWNED PLOT (Gym vs City) ===== */}
          {!owner && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col items-center rounded-2xl border-3 border-amber-800/30 bg-amber-100/80 py-2.5">
                  <CoinIcon className="w-8 h-8" />
                  <div className="text-xs font-black text-amber-900">購買</div>
                  <div className="text-2xl font-black text-amber-950">₽{buyPrice}</div>
                </div>
                <div className="flex flex-col items-center rounded-2xl border-3 border-emerald-800/30 bg-emerald-100/80 py-2.5">
                  <GymIcon className="w-8 h-8" />
                  <div className="text-xs font-black text-emerald-900">稅收</div>
                  <div className="text-2xl font-black text-emerald-950">+₽{node.baseTax}</div>
                </div>
                <div className="flex flex-col items-center rounded-2xl border-3 border-rose-800/30 bg-rose-100/80 py-2.5">
                  <ShieldIcon className="w-8 h-8" />
                  <div className="text-xs font-black text-rose-900">過路費</div>
                  <div className="text-2xl font-black text-rose-950">₽{node.baseToll}</div>
                </div>
              </div>

              {/* Gym Only: Assign up to 5 Garrison Pokémon immediately! */}
              {isGym && (
                <div className="rounded-2xl border-3 border-amber-700/25 bg-white/85 p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-base font-black text-slate-900">
                      🛡️ 選擇駐守寶可夢 ({buyGarrisonUids.length}/5)
                    </span>
                    <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-black text-emerald-800">
                      隨行保留 {partyMons.length - buyGarrisonUids.length} 隻
                    </span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto py-1">
                    {partyMons.map((m) => {
                      const sp = POKEMON_BY_ID[m.speciesId];
                      const active = buyGarrisonUids.includes(m.uid);
                      const cp = calcPokemonCP(m, player.trainerId);
                      return (
                        <button
                          key={m.uid}
                          onClick={() => toggleBuyGarrison(m.uid)}
                          className={`relative shrink-0 flex flex-col items-center rounded-2xl border-3 px-3.5 py-2 cursor-pointer transition ${
                            active
                              ? 'border-emerald-600 bg-emerald-100 scale-105 shadow-md'
                              : 'border-amber-900/20 bg-white opacity-80'
                          }`}
                        >
                          {active && (
                            <span className="absolute -right-1.5 -top-1.5 rounded-full border-2 border-white bg-emerald-600 px-1.5 text-[11px] font-black text-white">
                              駐守
                            </span>
                          )}
                          <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                          <span className="text-sm font-black text-slate-900">{sp.name}</span>
                          <span className="text-xs font-black text-amber-700">CP {cp}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={onClose}
                  className="n-btn rounded-2xl bg-slate-200 px-6 py-3 text-lg font-black text-slate-800 cursor-pointer"
                >
                  跳過
                </button>
                <button
                  disabled={player.money < buyPrice}
                  onClick={() => onBuyProperty(isGym ? buyGarrisonUids : [])}
                  className="n-btn flex items-center gap-2 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 px-8 py-3 text-xl font-black text-white cursor-pointer"
                >
                  <GymIcon className="w-7 h-7" />
                  <span className="n-stroke-sm">
                    {isGym ? `佔領道館 ₽${buyPrice}` : `購買城鎮 ₽${buyPrice}`}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* ===== 2. OWN PROPERTY: Building Growth + Gym Garrison & 3 Specializations! ===== */}
          {owner && owner.id === player.id && (
            <>
              {/* GYM GARRISON MANAGER (0..5 / 5) */}
              {isGym && (
                <div className="rounded-2xl border-3 border-emerald-700/30 bg-emerald-50/85 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-black text-emerald-950">
                      🛡️ 駐守陣容 ({currentGarrison.length}/5)　CP {calcTeamCP(currentGarrison, player.trainerId)}
                    </span>
                    <span className="rounded-full bg-white px-3 py-0.5 text-xs font-black text-slate-700 border border-emerald-300">
                      點擊調度（隨行剩 {partyMons.length} 隻）
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto py-1">
                    {currentGarrison.map((m) => {
                      const sp = POKEMON_BY_ID[m.speciesId];
                      return (
                        <button
                          key={m.uid}
                          onClick={() => toggleOwnGarrison(m.uid)}
                          className="relative shrink-0 flex flex-col items-center rounded-2xl border-3 border-emerald-600 bg-white px-3 py-1.5 shadow cursor-pointer"
                        >
                          <span className="absolute -right-1.5 -top-1.5 rounded-full bg-emerald-600 px-1.5 text-[10px] font-black text-white">
                            駐守中
                          </span>
                          <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                          <span className="text-xs font-black text-slate-900">{sp.name}</span>
                          <span className="text-[11px] font-black text-amber-700">
                            CP {calcPokemonCP(m, player.trainerId)}
                          </span>
                        </button>
                      );
                    })}
                    {partyMons.map((m) => {
                      const sp = POKEMON_BY_ID[m.speciesId];
                      const disabled = currentGarrison.length >= 5 || partyMons.length <= 1;
                      return (
                        <button
                          key={m.uid}
                          disabled={disabled}
                          onClick={() => toggleOwnGarrison(m.uid)}
                          className="shrink-0 flex flex-col items-center rounded-2xl border-3 border-slate-300 bg-white/75 px-3 py-1.5 opacity-80 hover:opacity-100 cursor-pointer disabled:opacity-35"
                        >
                          <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                          <span className="text-xs font-black text-slate-800">{sp.name}</span>
                          <span className="text-[11px] font-black text-slate-600">
                            + 派駐
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Building Growth Preview & Gym 3-Way Specialization Picker! */}
              {!justCaptured && prop.level < 3 && (
                <div className="rounded-2xl border-3 border-amber-800/20 bg-amber-100/70 p-3.5 space-y-3">
                  <div className="flex items-center justify-center gap-6">
                    <div className="flex flex-col items-center">
                      <img
                        src={getPlotImg(prop.level as 1 | 2)}
                        alt=""
                        className="h-20 w-20 object-contain opacity-80"
                      />
                      <span className="text-sm font-black text-amber-900">Lv.{prop.level}</span>
                    </div>
                    <span className="text-4xl font-black text-amber-500">➔</span>
                    <div className="flex flex-col items-center">
                      <img
                        src={getPlotImg((prop.level + 1) as 2 | 3)}
                        alt=""
                        className="h-28 w-28 object-contain drop-shadow-xl animate-bob"
                      />
                      <span className="text-sm font-black text-emerald-700">Lv.{prop.level + 1}</span>
                    </div>
                  </div>

                  {/* 3 Gym Specialization Choices (EXP / Heal / Tax) */}
                  {isGym && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {GYM_SPECS.map((sp) => {
                        const active = selectedSpec === sp.id;
                        return (
                          <button
                            key={sp.id}
                            onClick={() => {
                              sfx.playClick();
                              setSelectedSpec(sp.id);
                            }}
                            className={`flex flex-col items-center rounded-2xl border-3 py-2.5 px-2 text-white cursor-pointer transition bg-gradient-to-b ${sp.gradient} ${
                              active ? 'border-white ring-4 ring-amber-400 scale-[1.04]' : 'border-slate-900/40 opacity-75'
                            }`}
                          >
                            <span className="text-3xl">{sp.icon}</span>
                            <span className="n-stroke-sm text-base font-black mt-0.5">{sp.name}</span>
                            <span className="mt-0.5 rounded-full bg-black/25 px-2.5 py-0.5 text-xs font-black">
                              {sp.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              {!justCaptured && (
                <div className={`grid ${isGym ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                  <button
                    disabled={prop.level >= 3 || player.money < upgradePrice}
                    onClick={() => onUpgradeProperty(isGym ? selectedSpec : undefined)}
                    className="n-btn flex flex-col items-center gap-1 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3.5 text-white cursor-pointer"
                  >
                    <div className="n-stroke-sm text-2xl font-black">
                      {prop.level >= 3
                        ? '★★★ 最高級'
                        : isGym
                          ? `擴建 ${GYM_SPECS.find((x) => x.id === selectedSpec)?.name} Lv.${prop.level + 1}`
                          : `加高城鎮 Lv.${prop.level + 1}`}
                    </div>
                    {prop.level < 3 && (
                      <div className="flex items-center gap-1 rounded-full bg-black/25 px-4 py-0.5 text-base font-black">
                        <CoinIcon className="w-5 h-5" />
                        ₽{upgradePrice}
                      </div>
                    )}
                  </button>

                  {isGym && (
                    <button
                      disabled={prop.shieldEnergy >= prop.maxShieldEnergy || player.energy < 40}
                      onClick={onRechargeShield}
                      className="n-btn flex flex-col items-center gap-1 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 py-3.5 text-white cursor-pointer"
                    >
                      <div className="n-stroke-sm flex items-center gap-1.5 text-2xl font-black">
                        <ShieldIcon className="w-6 h-6" />
                        護盾 +80
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-black/25 px-4 py-0.5 text-base font-black">
                        <EnergyIcon className="w-5 h-5" />
                        40
                      </div>
                    </button>
                  )}
                </div>
              )}

              {node.specialty && !justCaptured && (
                <button
                  disabled={player.money < node.specialty.buyPrice}
                  onClick={onBuySpecialty}
                  className="n-btn flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 px-5 py-3.5 text-white cursor-pointer"
                >
                  <span className="n-stroke-sm text-lg font-black">
                    {node.specialty.icon} 特產：{node.specialty.name}
                  </span>
                  <span className="rounded-full bg-black/25 px-3.5 py-0.5 text-base font-black">
                    ₽{node.specialty.buyPrice}
                  </span>
                </button>
              )}

              <div className="flex justify-end">
                <button
                  onClick={onClose}
                  className="n-btn rounded-2xl bg-slate-700 px-8 py-3 text-lg font-black text-white cursor-pointer"
                >
                  {justCaptured ? '完成駐守！' : '離開'}
                </button>
              </div>
            </>
          )}

          {/* ===== 3. ENEMY GYM: Quantified CP Comparison + Party Picker + 4 Action Plaques ===== */}
          {owner && owner.id !== player.id && (
            <>
              {/* Quantified CP Comparison Bar (My Party vs Enemy Garrison!) */}
              <div className="rounded-2xl border-3 border-slate-900 bg-slate-900/90 p-3.5 text-white">
                <div className="flex items-center justify-between text-base font-black">
                  <span className="text-emerald-300">我方 CP {myCP}</span>
                  <span className="text-amber-300">⚔️ 戰力對比</span>
                  <span className="text-rose-300">守軍 CP {enemyCP}</span>
                </div>
                <div className="mt-2 flex h-4 w-full overflow-hidden rounded-full border-2 border-white bg-rose-600">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-lime-400 transition-all duration-300"
                    style={{ width: `${cpRatio}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {selectedMons.map((m) => (
                      <img key={m.uid} src={getPokemonArt(m.speciesId)} alt="" className="h-11 w-11 object-contain" />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {enemyDefenders.slice(0, 3).map((m) => (
                      <div key={m.uid} className="relative">
                        <img
                          src={getPokemonArt(m.speciesId)}
                          alt=""
                          className={`h-11 w-11 object-contain -scale-x-100 ${m.isClone ? 'hologram-clone' : ''}`}
                        />
                        {m.isClone && (
                          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-cyan-600 px-1 text-[8px] font-black text-white whitespace-nowrap">
                            分身
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Accompanying Party Squad Selector (Excludes Garrisoned Pokémon!) */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2 overflow-x-auto py-1">
                  {partyMons.map((m) => {
                    const sp = POKEMON_BY_ID[m.speciesId];
                    const idx = selectedTeamUids.indexOf(m.uid);
                    const cp = calcPokemonCP(m, player.trainerId);
                    return (
                      <button
                        key={m.uid}
                        onClick={() => toggleTeamMon(m.uid)}
                        className={`relative shrink-0 flex flex-col items-center rounded-2xl border-3 px-3 py-1.5 cursor-pointer transition ${
                          idx >= 0
                            ? 'border-amber-600 bg-amber-100 shadow-md scale-[1.03]'
                            : 'border-amber-900/20 bg-white/80 opacity-65'
                        }`}
                      >
                        {idx >= 0 && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-red-500 text-xs font-black text-white">
                            {idx + 1}
                          </span>
                        )}
                        <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                        <span className="text-xs font-black text-slate-900">{sp.name}</span>
                        <span className="text-[11px] font-black text-amber-700">CP {cp}</span>
                      </button>
                    );
                  })}
                </div>
                {player.inventory.smokeBall > 0 && (
                  <button
                    onClick={onUseSmokeBall}
                    className="n-btn shrink-0 flex flex-col items-center rounded-2xl bg-slate-600 px-3.5 py-2 text-white cursor-pointer"
                    title="煙霧彈免戰"
                  >
                    <img src="./assets/items/smoke-ball.png" alt="" className="h-9 w-9 object-contain" />
                    <span className="text-xs font-black">×{player.inventory.smokeBall}</span>
                  </button>
                )}
              </div>

              {previewBonds.activeBonds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {previewBonds.activeBonds.map((b) => (
                    <span
                      key={b.bond.id}
                      className="rounded-full border-2 border-white px-3 py-0.5 text-sm font-black text-white shadow"
                      style={{ background: b.bond.color }}
                    >
                      {b.bond.icon} {b.bond.name}
                    </span>
                  ))}
                </div>
              )}

              {/* 4 Chunky Enlarged Nintendo Action Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={onPayToll}
                  className="n-btn flex items-center justify-between rounded-2xl bg-gradient-to-b from-slate-500 to-slate-700 px-5 py-3.5 text-white cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <CoinIcon className="w-8 h-8" />
                    <span className="n-stroke-sm text-xl font-black">付過路費</span>
                  </div>
                  <span className="rounded-xl bg-black/35 px-3 py-1 text-lg font-black text-amber-300">
                    ₽{toll}
                  </span>
                </button>

                <button
                  onClick={() => onStartBattle('duel', [selectedTeamUids[0]], 0)}
                  className="n-btn flex items-center justify-between rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 px-5 py-3.5 text-white cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <SwordIcon className="w-8 h-8" />
                    <span className="n-stroke-sm text-xl font-black">單挑</span>
                  </div>
                  <span className="rounded-xl bg-black/25 px-3 py-1 text-base font-black">
                    1 vs 1
                  </span>
                </button>

                <button
                  disabled={player.energy < teamEnergyCost}
                  onClick={() => onStartBattle('team', selectedTeamUids, teamEnergyCost)}
                  className="n-btn flex items-center justify-between rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 px-5 py-3.5 text-white cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <BondIcon className="w-8 h-8" />
                    <span className="n-stroke-sm text-xl font-black">團戰 3v3</span>
                  </div>
                  <span className="flex items-center gap-1 rounded-xl bg-black/25 px-3 py-1 text-base font-black text-yellow-200">
                    <EnergyIcon className="w-5 h-5" />
                    {teamEnergyCost}
                  </span>
                </button>

                <button
                  disabled={player.energy < siegeEnergyCost}
                  onClick={() => onStartBattle('siege', selectedTeamUids, siegeEnergyCost)}
                  className="n-btn flex items-center justify-between rounded-2xl bg-gradient-to-b from-rose-500 to-red-700 px-5 py-3.5 text-white cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <GymIcon className="w-8 h-8" />
                    <span className="n-stroke-sm text-xl font-black">攻館奪地</span>
                  </div>
                  <span className="flex items-center gap-1 rounded-xl bg-black/25 px-3 py-1 text-base font-black text-yellow-200">
                    <EnergyIcon className="w-5 h-5" />
                    {siegeEnergyCost}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
