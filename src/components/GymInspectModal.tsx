import React from 'react';
import { NODE_BY_ID } from '../data/mapKanto';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { calcPokemonCP, calcTeamCP, getGarrisonPokemon } from '../engine/gameLogic';
import { GameState } from '../types/game';
import { CoinIcon, GymIcon, ShieldIcon } from './GameIcons';

interface GymInspectModalProps {
  state: GameState;
  nodeId: number;
  onClose: () => void;
}

const SPEC_LABEL = {
  dojo: { icon: '🏋️', name: '修行道場', buff: '攻 +18%・EXP++' },
  hotspring: { icon: '♨️', name: '治癒溫泉', buff: '戰中回血・護盾++' },
  market: { icon: '💰', name: '商業廣場', buff: '稅收・過路費++' },
};

export const GymInspectModal: React.FC<GymInspectModalProps> = ({ state, nodeId, onClose }) => {
  const node = NODE_BY_ID[nodeId];
  const prop = state.properties[nodeId];
  if (!node || !prop) return null;

  const isGym = node.type === 'gym';
  const owner = prop.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
  const garrison = isGym && owner ? getGarrisonPokemon(owner, nodeId) : [];
  const spec = prop.specialization ? SPEC_LABEL[prop.specialization] : null;

  const buildingImg = isGym
    ? `./assets/buildings/gym_lv${owner ? prop.level : 0}.png`
    : !owner
      ? './assets/props/fence.png'
      : prop.level === 3
        ? './assets/buildings/dept.png'
        : prop.level === 2
          ? './assets/buildings/inn.png'
          : './assets/buildings/house.png';

  const defBonusPct = prop.level === 3 ? 38 : prop.level === 2 ? 25 : 15;

  return (
    <div
      onClick={onClose}
      className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="m-card n-plaque animate-pop-banner w-full max-w-xl overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 text-white border-b-4 border-slate-900"
          style={{
            background: owner
              ? `linear-gradient(125deg, ${owner.color}, #1e293b)`
              : isGym
                ? `linear-gradient(125deg, ${TYPE_META[node.gymType || 'normal'].color}, #b45309)`
                : 'linear-gradient(125deg, #0284c7, #1d4ed8)',
          }}
        >
          <div className="flex items-center gap-4">
            <img src={buildingImg} alt="" className="h-24 w-24 object-contain drop-shadow-xl" />
            <div>
              <div className="n-stroke text-3xl font-black">{node.name}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {owner ? (
                  <>
                    <span className="flex items-center gap-1.5 rounded-full border-2 border-white bg-black/35 px-3 py-0.5 text-sm font-black">
                      <img src={TRAINER_BY_ID[owner.trainerId].portrait} alt="" className="h-5 w-5 rounded-full object-cover" />
                      {owner.name}
                    </span>
                    <span className="rounded-full bg-amber-500 px-3 py-0.5 text-sm font-black">
                      {'★'.repeat(prop.level)}
                    </span>
                    {spec && (
                      <span className="rounded-full bg-purple-600 px-3 py-0.5 text-sm font-black">
                        {spec.icon} {spec.name}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="rounded-full bg-black/30 px-3 py-0.5 text-sm font-black">
                    {isGym ? '🏟️ 無主道館' : '🏠 無主城鎮'}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="n-btn rounded-xl bg-slate-900 px-4 py-2 text-lg font-black text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Pure Icon + Number Stats */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center rounded-2xl border-3 border-slate-900 bg-amber-100 py-2.5">
              <CoinIcon className="w-7 h-7" />
              <div className="text-xs font-black text-amber-900">基礎價／稅</div>
              <div className="text-lg font-black text-slate-900">
                ₽{node.basePrice} / +{node.baseTax}
              </div>
            </div>
            <div className="flex flex-col items-center rounded-2xl border-3 border-slate-900 bg-rose-100 py-2.5">
              <GymIcon className="w-7 h-7" />
              <div className="text-xs font-black text-rose-900">過路費</div>
              <div className="text-lg font-black text-slate-900">₽{node.baseToll}×</div>
            </div>
            {isGym ? (
              <div className="flex flex-col items-center rounded-2xl border-3 border-slate-900 bg-sky-100 py-2.5">
                <ShieldIcon className="w-7 h-7" />
                <div className="text-xs font-black text-sky-900">護盾／防禦</div>
                <div className="text-lg font-black text-slate-900">
                  {prop.shieldEnergy}/{prop.maxShieldEnergy} (+{defBonusPct}%)
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border-3 border-slate-900 bg-emerald-100 py-2.5">
                <span className="text-2xl">🏠</span>
                <div className="text-xs font-black text-emerald-900">城鎮特性</div>
                <div className="text-base font-black text-slate-900">直接收過路費</div>
              </div>
            )}
          </div>

          {spec && (
            <div className="rounded-2xl border-3 border-slate-900 bg-purple-100 px-4 py-2 text-center text-base font-black text-purple-950">
              {spec.icon} {spec.name}：{spec.buff}
            </div>
          )}

          {/* Garrisoned Pokémon Roster */}
          {isGym && owner && (
            <div className="rounded-2xl border-3 border-slate-900 bg-white p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-base font-black text-slate-900">
                  🛡️ 駐守陣容 ({garrison.length}/5)
                </span>
                <span className="rounded-full bg-amber-100 px-3 py-0.5 text-sm font-black text-amber-900">
                  總 CP {calcTeamCP(garrison, owner.trainerId)}
                </span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto py-1">
                {garrison.map((m) => {
                  const sp = POKEMON_BY_ID[m.speciesId];
                  return (
                    <div
                      key={m.uid}
                      className="shrink-0 flex flex-col items-center rounded-2xl border-3 border-slate-900 bg-emerald-50 px-3 py-2 w-28"
                    >
                      <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                      <div className="text-xs font-black text-slate-900">{sp.name}</div>
                      <div className="text-[11px] font-black text-amber-800">
                        Lv.{m.level}・CP {calcPokemonCP(m, owner.trainerId)}
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${Math.round((m.hp / m.maxHp) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {garrison.length < 5 && (
                  <div className="shrink-0 flex flex-col items-center justify-center rounded-2xl border-3 border-dashed border-cyan-500 bg-cyan-50 px-3 py-2 w-28 text-center">
                    <span className="text-3xl">✨</span>
                    <span className="text-xs font-black text-cyan-800 mt-1">
                      +{5 - garrison.length} 隻分身
                    </span>
                    <span className="text-[10px] font-black text-cyan-600">60% 主將補防</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
