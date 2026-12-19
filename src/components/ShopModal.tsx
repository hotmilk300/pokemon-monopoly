import React, { useState } from 'react';
import { SHOP_ITEMS } from '../data/items';
import { sfx } from '../engine/audio';
import { ItemDef, PlayerState } from '../types/game';
import { CoinIcon, EnergyIcon } from './GameIcons';

interface ShopModalProps {
  player: PlayerState;
  nodeName: string;
  onBuy: (item: ItemDef) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({ player, nodeName, onBuy, onClose }) => {
  const [tab, setTab] = useState<'essentials' | 'special' | 'equipment'>('essentials');
  const [speech, setSpeech] = useState('歡迎光臨！需要什麼道具？');

  const filtered = SHOP_ITEMS.filter((it) => {
    if (tab === 'essentials') return it.category === 'ball' || it.category === 'berry' || it.category === 'consumable';
    if (tab === 'special') return it.category === 'dice' || it.category === 'special';
    return it.category === 'equipment';
  });

  const handleBuy = (item: ItemDef) => {
    if (player.money < item.price) return;
    sfx.playRegister();
    onBuy(item);
    setSpeech(`謝謝惠顧！${item.name} 已收進背包！`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border-4 border-white bg-sky-950 shadow-2xl">
        {/* Poké Mart Counter Visual Banner (matching Reference Photo #5!) */}
        <div
          className="relative h-48 bg-cover bg-center p-4 flex items-end justify-between"
          style={{ backgroundImage: `url('./assets/scene/shop.webp')` }}
        >
          <div className="flex items-end gap-3">
            <img
              src="./assets/scene/shopkeeper.webp"
              alt=""
              className="h-40 w-auto object-contain drop-shadow-2xl"
            />
            <div className="mb-4 rounded-2xl border-3 border-sky-500 bg-white px-4 py-2.5 shadow-xl">
              <div className="text-xs font-black text-sky-600">{nodeName}</div>
              <div className="text-base font-black text-slate-900">{speech}</div>
            </div>
          </div>

          <div className="mb-2 flex flex-col items-end gap-2">
            <div className="n-hud-pill flex items-center gap-2 rounded-full px-4 py-1.5 text-lg font-black text-amber-300">
              <CoinIcon className="w-6 h-6" />
              <span>{player.money.toLocaleString()}</span>
            </div>
            <div className="n-hud-pill flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black text-yellow-300">
              <EnergyIcon className="w-4 h-4" />
              <span>{player.energy}</span>
            </div>
          </div>
        </div>

        {/* Sleek Enlarged Game Tabs */}
        <div className="flex items-center justify-between bg-gradient-to-r from-sky-600 to-blue-700 px-5 py-3 border-y-3 border-slate-900">
          <div className="flex gap-2.5">
            {[
              { id: 'essentials', label: '精靈球・補給' },
              { id: 'special', label: '球骰・替身娃娃' },
              { id: 'equipment', label: '攜帶裝備' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  sfx.playClick();
                  setTab(t.id as typeof tab);
                }}
                className={`n-btn rounded-2xl px-5 py-2 text-base font-black cursor-pointer ${
                  tab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-sky-800 text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="n-btn rounded-2xl bg-rose-500 px-6 py-2 text-base font-black text-white cursor-pointer"
          >
            離開
          </button>
        </div>

        {/* Bright Tactile Enlarged Product Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 bg-gradient-to-b from-sky-100 to-blue-50 p-5 max-h-[360px] overflow-y-auto">
          {filtered.map((item) => {
            const canAfford = player.money >= item.price;
            return (
              <div
                key={item.id}
                className="flex flex-col items-center justify-between rounded-2xl border-3 bg-white p-3.5 text-center shadow-lg"
                style={{ borderColor: item.color }}
              >
                <div className="h-2 w-full rounded-full mb-2" style={{ background: item.color }} />
                <img src={item.icon} alt={item.name} className="h-16 w-16 object-contain drop-shadow" />
                <div className="mt-1.5 text-lg font-black text-slate-900">{item.name}</div>
                <div className="mt-0.5 text-xs font-bold text-slate-600 leading-tight min-h-[28px]">
                  {item.shortDesc}
                </div>
                <button
                  disabled={!canAfford}
                  onClick={() => handleBuy(item)}
                  className="n-btn mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 py-2 text-base font-black text-white cursor-pointer"
                >
                  <CoinIcon className="w-5 h-5" />
                  <span>{item.price}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
