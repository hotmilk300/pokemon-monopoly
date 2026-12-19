import React, { useState } from 'react';
import { NODE_BY_ID } from '../data/mapKanto';
import { getPokemonArt, POKEMON_BY_ID } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { isPokemonGarrisoned } from '../engine/gameLogic';
import { GameState, PlayerState } from '../types/game';

interface ItemBagModalProps {
  state: GameState;
  player: PlayerState;
  onUseRemoteDice: (steps: number) => void;
  onUseRareCandy: (monUid: string) => void;
  onUseSiegeHorn: () => void;
  onUseFortressShield: (nodeId: number) => void;
  onUseRoadblock: () => void;
  onUseBitterHerb: (targetPlayerId: string, targetMonUid: string) => void;
  onUsePotion: () => void;
  onUseEnergyDrink: () => void;
  onClose: () => void;
}

export const ItemBagModal: React.FC<ItemBagModalProps> = ({
  state,
  player,
  onUseRemoteDice,
  onUseRareCandy,
  onUseSiegeHorn,
  onUseFortressShield,
  onUseRoadblock,
  onUseBitterHerb,
  onUsePotion,
  onUseEnergyDrink,
  onClose,
}) => {
  const [subMode, setSubMode] = useState<'main' | 'remote' | 'candy' | 'shield' | 'bitter'>('main');
  const ownGyms = Object.values(state.properties).filter(
    (p) => p.ownerId === player.id && NODE_BY_ID[p.nodeId]?.type === 'gym',
  );
  const rivals = state.players.filter((p) => !p.bankrupt && p.id !== player.id);

  return (
    <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="m-card n-plaque animate-pop-banner w-full max-w-2xl overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-600 px-6 py-4 text-white border-b-4 border-slate-900">
          <div className="n-stroke text-2xl font-black">🎒 策略道具袋</div>
          <button
            onClick={onClose}
            className="n-btn rounded-xl bg-slate-900 px-4 py-1.5 text-base font-black text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5">
          {subMode === 'main' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'remoteDice',
                  icon: './assets/items/escape-rope.png',
                  name: '遙控骰子',
                  tag: '指定 1–6 步',
                  cnt: player.inventory.remoteDice,
                  action: () => setSubMode('remote'),
                },
                {
                  id: 'rareCandy',
                  icon: './assets/items/rare-candy.png',
                  name: '神奇糖果',
                  tag: '指定 Lv+1',
                  cnt: player.inventory.rareCandy,
                  action: () => setSubMode('candy'),
                },
                {
                  id: 'siegeHorn',
                  icon: './assets/items/kings-rock.png',
                  name: '破城號角',
                  tag: '攻館炸盾 50%',
                  cnt: player.inventory.siegeHorn,
                  action: onUseSiegeHorn,
                },
                {
                  id: 'fortressShield',
                  icon: './assets/items/cleanse-tag.png',
                  name: '固守結界',
                  tag: '道館滿盾滿血',
                  cnt: player.inventory.fortressShield,
                  action: () => setSubMode('shield'),
                  extraDisabled: ownGyms.length === 0,
                },
                {
                  id: 'roadblock',
                  icon: './assets/items/max-repel.png',
                  name: '路障卡',
                  tag: '前方設路障',
                  cnt: player.inventory.roadblock,
                  action: onUseRoadblock,
                },
                {
                  id: 'bitterHerb',
                  icon: './assets/items/repel.png',
                  name: '苦味草藥',
                  tag: '對手 ❤️ -25',
                  cnt: player.inventory.bitterHerb || 0,
                  action: () => setSubMode('bitter'),
                },
                {
                  id: 'potion',
                  icon: './assets/items/super-potion.png',
                  name: '全隊傷藥',
                  tag: 'HP +60%',
                  cnt: player.inventory.potion,
                  action: onUsePotion,
                },
                {
                  id: 'energyDrink',
                  icon: './assets/items/full-restore.png',
                  name: '能量飲料',
                  tag: '+120 ⚡',
                  cnt: player.inventory.energyDrink,
                  action: onUseEnergyDrink,
                },
              ].map((it) => (
                <button
                  key={it.id}
                  disabled={it.cnt <= 0 || it.extraDisabled}
                  onClick={() => {
                    sfx.playClick();
                    it.action();
                  }}
                  className="n-btn flex flex-col items-center rounded-2xl bg-white p-3.5 text-center cursor-pointer"
                >
                  <img src={it.icon} alt="" className="h-14 w-14 object-contain" />
                  <div className="mt-1 text-base font-black text-slate-900">{it.name}</div>
                  <div className="text-xs font-black text-slate-600">{it.tag}</div>
                  <span className="mt-1.5 rounded-full bg-amber-500 px-3 py-0.5 text-xs font-black text-white">
                    ×{it.cnt}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Pick exact 1..6 steps for Remote Dice */}
          {subMode === 'remote' && (
            <div className="space-y-4 text-center">
              <div className="text-xl font-black text-slate-900">🎯 選擇這回合要走的步數</div>
              <div className="grid grid-cols-6 gap-2.5">
                {[1, 2, 3, 4, 5, 6].map((steps) => (
                  <button
                    key={steps}
                    onClick={() => onUseRemoteDice(steps)}
                    className="n-btn rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 py-5 text-3xl font-black text-white cursor-pointer"
                  >
                    <span className="n-stroke-sm">{steps}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setSubMode('main')}
                className="n-btn rounded-xl bg-slate-200 px-5 py-2 text-sm font-black text-slate-800 cursor-pointer"
              >
                返回
              </button>
            </div>
          )}

          {/* Pick Pokémon for Rare Candy */}
          {subMode === 'candy' && (
            <div className="space-y-3">
              <div className="text-xl font-black text-slate-900 text-center">🍬 點選要升級的寶可夢</div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto p-1">
                {player.pokemon.map((m) => {
                  const sp = POKEMON_BY_ID[m.speciesId];
                  return (
                    <button
                      key={m.uid}
                      disabled={m.level >= 25}
                      onClick={() => onUseRareCandy(m.uid)}
                      className="n-btn flex flex-col items-center rounded-2xl bg-white p-2.5 cursor-pointer"
                    >
                      <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                      <div className="text-sm font-black text-slate-900">{sp.name}</div>
                      <div className="text-xs font-black text-sky-700">Lv.{m.level} ➔ {m.level + 1}</div>
                    </button>
                  );
                })}
              </div>
              <div className="text-center">
                <button
                  onClick={() => setSubMode('main')}
                  className="n-btn rounded-xl bg-slate-200 px-5 py-2 text-sm font-black text-slate-800 cursor-pointer"
                >
                  返回
                </button>
              </div>
            </div>
          )}

          {/* Pick Owned Gym for Fortress Shield */}
          {subMode === 'shield' && (
            <div className="space-y-3">
              <div className="text-xl font-black text-slate-900 text-center">🛡️ 選擇要補滿護盾的道館</div>
              <div className="grid grid-cols-2 gap-3">
                {ownGyms.map((g) => (
                  <button
                    key={g.nodeId}
                    onClick={() => onUseFortressShield(g.nodeId)}
                    className="n-btn flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-3 cursor-pointer"
                  >
                    <span className="text-base font-black text-slate-900">{NODE_BY_ID[g.nodeId].name}</span>
                    <span className="text-sm font-black text-sky-700">
                      ⚡{g.shieldEnergy}/{g.maxShieldEnergy}
                    </span>
                  </button>
                ))}
              </div>
              <div className="text-center">
                <button
                  onClick={() => setSubMode('main')}
                  className="n-btn rounded-xl bg-slate-200 px-5 py-2 text-sm font-black text-slate-800 cursor-pointer"
                >
                  返回
                </button>
              </div>
            </div>
          )}

          {/* Pick Rival Pokémon for Bitter Herb (❤️ -25) */}
          {subMode === 'bitter' && (
            <div className="space-y-3">
              <div className="text-xl font-black text-slate-900 text-center">🌿 選擇目標（親密度 -25）</div>
              <div className="max-h-72 overflow-y-auto space-y-2.5 p-1">
                {rivals.map((rv) => (
                  <div key={rv.id} className="rounded-2xl border-2 border-slate-900/15 bg-white/80 p-2.5">
                    <div className="mb-1.5 text-xs font-black" style={{ color: rv.color }}>
                      {rv.name}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {rv.pokemon.map((m) => {
                        const sp = POKEMON_BY_ID[m.speciesId];
                        const blocked =
                          m.isStarter ||
                          isPokemonGarrisoned(state, m) ||
                          Boolean(sp.isMythical) ||
                          m.equippedItem === 'sootheBell' ||
                          m.friendship <= 10;
                        return (
                          <button
                            key={m.uid}
                            disabled={blocked}
                            onClick={() => onUseBitterHerb(rv.id, m.uid)}
                            className="n-btn flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-left cursor-pointer disabled:opacity-35"
                          >
                            <img src={getPokemonArt(m.speciesId)} alt="" className="h-9 w-9 object-contain" />
                            <div className="leading-tight">
                              <div className="text-xs font-black text-slate-900">{sp.name}</div>
                              <div className="text-[10px] font-black text-pink-600">❤️{m.friendship}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <button
                  onClick={() => setSubMode('main')}
                  className="n-btn rounded-xl bg-slate-200 px-5 py-2 text-sm font-black text-slate-800 cursor-pointer"
                >
                  返回
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
