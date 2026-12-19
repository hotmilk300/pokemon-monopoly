import React, { useEffect, useState } from 'react';
import { getPokemonArt } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { DiceIcon, PokeBallIcon } from './GameIcons';

interface GuideScreenProps {
  onComplete: () => void;
}

const STEP_TABS = [
  { num: 1, label: '擲骰探索', badge: '🎲' },
  { num: 2, label: '道館與建築', badge: '🏟️' },
  { num: 3, label: '自走棋對戰', badge: '⚔️' },
  { num: 4, label: '獲勝路線', badge: '🏆' },
];

export const GuideScreen: React.FC<GuideScreenProps> = ({ onComplete }) => {
  const [page, setPage] = useState<number>(0);

  const goTo = (idx: number) => {
    sfx.playClick();
    setPage(Math.max(0, Math.min(3, idx)));
  };

  const handleFinish = () => {
    sfx.playFanfare();
    onComplete();
  };

  const handleSkip = () => {
    sfx.playClick();
    onComplete();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkip();
      else if (e.key === 'ArrowRight') {
        if (page < 3) goTo(page + 1);
      } else if (e.key === 'ArrowLeft') {
        if (page > 0) goTo(page - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page]);

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden bg-[#ECE6D8] bg-cover bg-center"
      style={{
        backgroundImage: `linear-gradient(rgba(246, 241, 231, 0.78), rgba(236, 230, 216, 0.86)), url('./assets/bg/loading_cover.jpg')`,
      }}
    >
      {/* Top Morandi Header Bar with Step Tabs + Prominent Skip Button */}
      <div className="guide-header flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-[3.5px] border-[#3B3532] bg-gradient-to-r from-[#EFE3C8] via-[#F7EFE0] to-[#EFE3C8] px-4 py-2">
        <div className="flex items-center gap-2.5">
          <PokeBallIcon className="h-8 w-8 animate-bob" />
          <div className="n-stroke text-xl sm:text-2xl font-black tracking-wider text-[#FAF6EE]">
            阿冬的寶可夢大富翁
          </div>
          <span className="hidden sm:inline-block rounded-full border-2 border-[#3B3532] bg-[#FAF6EE] px-2.5 py-0.5 text-xs font-black text-[#524A44]">
            冒險手冊
          </span>
        </div>

        {/* Clickable 4-Step Chapter Pills */}
        <div className="hidden md:flex items-center gap-1 rounded-xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-1 shadow-[3px_3px_0_#3B3532]">
          {STEP_TABS.map((t, idx) => (
            <button
              key={t.num}
              type="button"
              onClick={() => goTo(idx)}
              className={`rounded-lg px-3 py-1 text-xs font-black transition cursor-pointer ${
                page === idx
                  ? 'bg-[#3B3532] text-[#F2DFB0]'
                  : 'text-[#524A44] hover:bg-[#EFE5D1]'
              }`}
            >
              {t.badge} {t.num}. {t.label}
            </button>
          ))}
        </div>

        {/* Prominent Skip Button */}
        <button
          type="button"
          onClick={handleSkip}
          className="n-btn rounded-xl bg-[#FAF6EE] px-4 py-1.5 text-sm font-black text-[#3B3532] hover:bg-[#F3E9D4] cursor-pointer"
        >
          跳過・直接選角 ⏭
        </button>
      </div>

      {/* Main Illustrated Comic Manual Stage */}
      <div className="flex flex-1 min-h-0 items-center justify-center p-3 sm:p-5">
        <div className="guide-plaque n-plaque flex h-full max-h-[640px] w-full max-w-5xl flex-col overflow-hidden rounded-3xl">
          {/* Page Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            {/* ===== PAGE 1: DICE & EXPLORATION ===== */}
            {page === 0 && (
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="rounded-full border-2 border-[#3B3532] bg-[#B8CEDB] px-3 py-0.5 text-xs font-black text-[#3B3532]">
                      STEP 1 / 4
                    </span>
                    <h2 className="mt-1.5 text-2xl sm:text-3xl font-black text-[#3B3532]">
                      🎲 擲骰探索關都・收服全場唯一夥伴！
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-xl border-2 border-[#3B3532] bg-[#FAF6EE] px-2.5 py-1 text-xs font-black text-[#3B3532]">
                      ⚪ 白骰 1–6
                    </span>
                    <span className="rounded-xl border-2 border-[#3B3532] bg-[#DCE8F0] px-2.5 py-1 text-xs font-black text-[#3B3532]">
                      🥈 銀骰 1–9
                    </span>
                    <span className="rounded-xl border-2 border-[#3B3532] bg-[#F2E2B8] px-2.5 py-1 text-xs font-black text-[#3B3532]">
                      🥇 金骰 1–12
                    </span>
                  </div>
                </div>

                {/* Visual Showcase Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="relative md:col-span-7 overflow-hidden rounded-2xl border-[3px] border-[#3B3532] bg-[#B8D1DC] shadow-[4px_4px_0_rgba(59,53,50,0.45)] aspect-[16/9] md:aspect-auto md:h-52">
                    <img
                      src="./assets/bg/kanto_island.jpg"
                      alt="關都大地圖"
                      className="h-full w-full object-cover"
                    />
                    <img
                      src="./assets/trainers-chibi/ash.png"
                      alt="小智"
                      className="animate-bob absolute bottom-2 left-4 h-20 object-contain drop-shadow"
                    />
                    <img
                      src="./assets/trainers-chibi/cynthia.png"
                      alt="竹蘭"
                      className="animate-bob absolute bottom-2 right-5 h-20 object-contain drop-shadow"
                    />
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-lg border-2 border-[#3B3532] bg-[#8EB395] px-2 py-0.5 text-xs font-black text-[#FAF6EE]">
                        草叢・小遊戲抓寶
                      </span>
                      <span className="rounded-lg border-2 border-[#3B3532] bg-[#9CB37E] px-2 py-0.5 text-xs font-black text-[#FAF6EE]">
                        樂園・花錢 3 選 1
                      </span>
                      <span className="rounded-lg border-2 border-[#3B3532] bg-[#AE9AC2] px-2 py-0.5 text-xs font-black text-[#FAF6EE]">
                        ？命運漫畫
                      </span>
                    </div>
                  </div>

                  <div className="relative md:col-span-5 overflow-hidden rounded-2xl border-[3px] border-[#3B3532] bg-[#F5F0E6] shadow-[4px_4px_0_rgba(59,53,50,0.45)] aspect-[16/9] md:aspect-auto md:h-52">
                    <img
                      src="./assets/destiny/snorlax_nap.jpg"
                      alt="命運分鏡"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-2 bottom-2 rounded-xl border-2 border-[#3B3532] bg-[#FAF6EE]/92 px-3 py-1 text-center text-xs font-black text-[#3B3532]">
                      22 種關都命運 × 3 種隨機結局 ＝ 66 種驚喜！
                    </div>
                  </div>
                </div>

                {/* 3 Concise Rule Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">🎲 三種骰子＋岔路選擇</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      白骰無限免費；銀骰、金骰與遙控骰可在商店買到，搭配岔路精準踩點！
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">🌿 草叢小遊戲＆樂園選寶</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      每條進化鏈全場只有 1 隻！通過屬性小遊戲即可丟球收服，樂園可直接三選一。
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">⚡ 主動大招＆道具背包</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      8 位訓練家各有專屬被動與主動技；路障、煙霧彈、神奇糖果都能逆轉局勢！
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ===== PAGE 2: GYMS, TOWNS & TAX ===== */}
            {page === 1 && (
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <span className="rounded-full border-2 border-[#3B3532] bg-[#E9D8A6] px-3 py-0.5 text-xs font-black text-[#3B3532]">
                    STEP 2 / 4
                  </span>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-black text-[#3B3532]">
                    🏟️ 搶佔道館・派軍駐守・每 3 輪領稅收！
                  </h2>
                </div>

                {/* Isometric Building Evolution Visual Strip */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-2xl border-[3px] border-[#3B3532] bg-[#F5EFE2] p-3 shadow-[4px_4px_0_rgba(59,53,50,0.4)]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="rounded-lg border-2 border-[#3B3532] bg-[#D99F96] px-2.5 py-0.5 text-xs font-black text-[#FAF6EE]">
                        🏟️ 道館（可駐守 5 隻）
                      </span>
                      <span className="text-xs font-black text-[#6C6259]">每次重踩升 1 級</span>
                    </div>
                    <div className="flex items-end justify-around gap-1 py-1">
                      {[
                        { src: './assets/buildings/gym_lv0.png', tag: '空地' },
                        { src: './assets/buildings/gym_lv1.png', tag: 'Lv.1' },
                        { src: './assets/buildings/gym_lv2.png', tag: 'Lv.2' },
                        { src: './assets/buildings/gym_lv3.png', tag: 'Lv.3 巨蛋' },
                      ].map((b, i) => (
                        <React.Fragment key={b.tag}>
                          {i > 0 && <span className="pb-6 text-sm font-black text-[#8B7E72]">▸</span>}
                          <div className="flex flex-col items-center">
                            <img src={b.src} alt={b.tag} className="h-16 sm:h-20 w-16 sm:w-20 object-contain" />
                            <span className="mt-1 text-[11px] font-black text-[#3B3532]">{b.tag}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border-[3px] border-[#3B3532] bg-[#EEF3F6] p-3 shadow-[4px_4px_0_rgba(59,53,50,0.4)]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="rounded-lg border-2 border-[#3B3532] bg-[#7E9FB8] px-2.5 py-0.5 text-xs font-black text-[#FAF6EE]">
                        🏘️ 城鎮（純收過路費）
                      </span>
                      <span className="text-xs font-black text-[#6C6259]">重踩加蓋翻倍收費</span>
                    </div>
                    <div className="flex items-end justify-around gap-1 py-1">
                      {[
                        { src: './assets/buildings/house.png', tag: 'Lv.1 小屋' },
                        { src: './assets/buildings/inn.png', tag: 'Lv.2 旅店' },
                        { src: './assets/buildings/dept.png', tag: 'Lv.3 百貨' },
                      ].map((b, i) => (
                        <React.Fragment key={b.tag}>
                          {i > 0 && <span className="pb-6 text-sm font-black text-[#8B7E72]">▸</span>}
                          <div className="flex flex-col items-center">
                            <img src={b.src} alt={b.tag} className="h-16 sm:h-20 w-16 sm:w-20 object-contain" />
                            <span className="mt-1 text-[11px] font-black text-[#3B3532]">{b.tag}</span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3 Concise Rule Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">🛡️ 駐守自動練等回血</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      派駐道館的寶可夢每輪自動加經驗＆回血（且不會被對手交換走），但暫不隨行出戰。
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">🏗️ 三種道館特化分流</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      升級道館可選「🏋️ 修行道場（高經驗＋攻）」、「♨️ 治癒溫泉（回血）」或「💰 商業廣場（高稅）」。
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#FAF6EE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">💰 3 輪稅收＋5 輪評比</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      每 3 輪統一發放守館稅，每 5 輪舉辦聯盟評比！雙擊地圖上的道館就能偷看守軍能力。
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ===== PAGE 3: AUTO-CHESS, CLASH & TRADE ===== */}
            {page === 2 && (
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <span className="rounded-full border-2 border-[#3B3532] bg-[#D99F96] px-3 py-0.5 text-xs font-black text-[#FAF6EE]">
                    STEP 3 / 4
                  </span>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-black text-[#3B3532]">
                    ⚔️ 3v3 自走棋攻館・1v1 狹路相逢・連線交換！
                  </h2>
                </div>

                {/* 3 Manga Scene Panels */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      img: './assets/bg/arena-autochess.jpg',
                      title: '3v3 自走棋攻館',
                      tag: '羈絆 × 護盾 × 裝備',
                      desc: '踩對手道館可選擇「付費」或「攻館」！雙方同時開打集氣放招，守軍不足 3 隻會自動補全息分身。',
                    },
                    {
                      img: './assets/events/clash_showdown.jpg',
                      title: '狹路相逢 1v1',
                      tag: '看屬性自由換角',
                      desc: '走到同一格立刻單挑！可觀察對手弱點換角出戰，輸家賠現金 20% 退開，擲骰者接著結算該格！',
                    },
                    {
                      img: './assets/scenes/trade_manga.jpg',
                      title: '連線交換中心',
                      tag: '草藥降親密 × 替身偷換',
                      desc: '可挑對手隨行夥伴交換（可預覽 CP 與羈絆），先餵「苦味草藥」或用「替身娃娃」大幅提高成功率！',
                    },
                  ].map((c) => (
                    <div
                      key={c.title}
                      className="flex flex-col overflow-hidden rounded-2xl border-[3px] border-[#3B3532] bg-[#FAF6EE] shadow-[4px_4px_0_rgba(59,53,50,0.4)]"
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden border-b-[2.5px] border-[#3B3532]">
                        <img src={c.img} alt={c.title} className="h-full w-full object-cover" />
                        <span className="absolute left-2 top-2 rounded-lg border-2 border-[#3B3532] bg-[#ECD8A4] px-2 py-0.5 text-[11px] font-black text-[#3B3532]">
                          {c.tag}
                        </span>
                      </div>
                      <div className="p-3">
                        <div className="text-base font-black text-[#3B3532]">{c.title}</div>
                        <p className="mt-1 text-xs font-bold text-[#5C534C] leading-snug">{c.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tip Strip */}
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-[2.5px] border-[#3B3532] bg-[#EFE5D1] px-4 py-2 text-xs sm:text-sm font-black text-[#3B3532]">
                  <span>🔥 湊滿同屬性（火／水／草／電／龍／超能等）啟動強大【羈絆加成】！</span>
                  <span>🎒 裝備可隨時在隊伍頁自由裝上或卸下！</span>
                </div>
              </div>
            )}

            {/* ===== PAGE 4: 3 VICTORY CONDITIONS & MEW ===== */}
            {page === 3 && (
              <div className="flex h-full flex-col justify-between gap-4">
                <div>
                  <span className="rounded-full border-2 border-[#3B3532] bg-[#C4B9CE] px-3 py-0.5 text-xs font-black text-[#3B3532]">
                    STEP 4 / 4
                  </span>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-black text-[#3B3532]">
                    🏆 三條冠軍之路・收服夢幻或稱霸關都！
                  </h2>
                </div>

                {/* Visual Duo Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative overflow-hidden rounded-2xl border-[3px] border-[#3B3532] shadow-[4px_4px_0_rgba(59,53,50,0.4)] aspect-[16/9] sm:h-48">
                    <img
                      src="./assets/scenes/mew_shrine.jpg"
                      alt="夢幻神殿"
                      className="h-full w-full object-cover"
                    />
                    <img
                      src={getPokemonArt(151)}
                      alt="夢幻"
                      className="animate-bob absolute right-4 top-2 h-24 w-24 object-contain drop-shadow-[0_6px_10px_rgba(59,53,50,0.5)]"
                    />
                    <div className="absolute inset-x-2.5 bottom-2 rounded-xl border-2 border-[#3B3532] bg-[#FAF6EE]/92 px-3 py-1 text-xs font-black text-[#3B3532]">
                      ✨ 蒐集【夢幻線索】→ 前往夢幻神殿收服神獸夢幻！
                    </div>
                  </div>

                  <div className="relative overflow-hidden rounded-2xl border-[3px] border-[#3B3532] shadow-[4px_4px_0_rgba(59,53,50,0.4)] aspect-[16/9] sm:h-48">
                    <img
                      src="./assets/scenes/boss_gate.jpg"
                      alt="石英高原"
                      className="h-full w-full object-cover"
                    />
                    <img
                      src={getPokemonArt(150)}
                      alt="超夢"
                      className="animate-bob absolute right-4 top-2 h-24 w-24 object-contain drop-shadow-[0_6px_10px_rgba(59,53,50,0.5)]"
                    />
                    <div className="absolute inset-x-2.5 bottom-2 rounded-xl border-2 border-[#3B3532] bg-[#FAF6EE]/92 px-3 py-1 text-xs font-black text-[#3B3532]">
                      👑 踏上石英高原挑戰終極魔王，打贏立刻奪冠！
                    </div>
                  </div>
                </div>

                {/* 3 Victory Route Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#F8F1DE] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">🏆 路線 1｜輪數總分奪冠</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      跑完自選的 20 / 40 / 60 輪後，結算現金、道館資產與全隊戰力，總分最高奪冠！
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#F4ECF6] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">👑 路線 2｜擊敗終極魔王</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      神殿收服夢幻（可破防魔王），或靠極限培育隊伍硬闖石英高原直接通關！
                    </p>
                  </div>
                  <div className="rounded-2xl border-[2.5px] border-[#3B3532] bg-[#F6EAE7] p-3 shadow-[3px_3px_0_rgba(59,53,50,0.35)]">
                    <div className="text-base font-black text-[#3B3532]">💸 路線 3｜淘汰所有對手</div>
                    <p className="mt-1 text-xs sm:text-sm font-bold text-[#5C534C] leading-snug">
                      蓋滿高級道館與百貨大樓收爆過路費，讓其餘 3 位對手全部破產出局立刻稱王！
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Navigation Strip */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t-[3px] border-[#3B3532] bg-[#EFE6D4] px-4 py-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => goTo(page - 1)}
              className="n-btn rounded-xl bg-[#FAF6EE] px-4 py-2 text-sm sm:text-base font-black text-[#3B3532] cursor-pointer"
            >
              ◀ 上一頁
            </button>

            {/* Progress Dots */}
            <div className="flex items-center gap-2">
              {STEP_TABS.map((t, idx) => (
                <button
                  key={t.num}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`第 ${t.num} 頁`}
                  className={`h-3.5 rounded-full border-2 border-[#3B3532] transition-all cursor-pointer ${
                    page === idx ? 'w-9 bg-[#C87D72]' : 'w-3.5 bg-[#FAF6EE] hover:bg-[#DFC487]'
                  }`}
                />
              ))}
            </div>

            {page < 3 ? (
              <button
                type="button"
                onClick={() => goTo(page + 1)}
                className="n-btn rounded-xl bg-gradient-to-b from-[#8EB395] to-[#72997B] px-6 py-2 text-sm sm:text-base font-black text-[#FAF6EE] cursor-pointer"
              >
                <span className="n-stroke-sm">下一頁 ▶</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="n-roll-hex flex items-center gap-2 rounded-xl px-6 py-2 text-sm sm:text-base font-black text-[#FAF6EE] cursor-pointer"
              >
                <DiceIcon className="h-5 w-5" />
                <span className="n-stroke-sm">進入選角 ▸</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
