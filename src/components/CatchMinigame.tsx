import React, { useEffect, useRef, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { PokeType } from '../types/game';

interface CatchMinigameProps {
  speciesId: number;
  onSuccess: () => void;
  onFail: () => void;
}

const GAME_TITLES: Record<PokeType, { title: string; icon: string }> = {
  water: { title: '釣魚拉竿！', icon: '🎣' },
  rock: { title: '打地鼠！', icon: '🔨' },
  grass: { title: '草叢躲貓貓！', icon: '🌿' },
  fire: { title: '點亮聖火！', icon: '🔥' },
  elec: { title: '瘋狂充電！', icon: '⚡' },
  psychic: { title: '超能翻牌！', icon: '🔮' },
  fight: { title: '空手劈磚！', icon: '🥋' },
  poison: { title: '抓出幽靈！', icon: '🔦' },
  dragon: { title: '接住龍珠！', icon: '🐉' },
  normal: { title: '樹果搖鈴！', icon: '🔔' },
};

export const CatchMinigame: React.FC<CatchMinigameProps> = ({
  speciesId,
  onSuccess,
  onFail,
}) => {
  const sp = POKEMON_BY_ID[speciesId];
  const type = sp.type;
  const meta = TYPE_META[type];
  const gInfo = GAME_TITLES[type];

  const [timeLeft, setTimeLeft] = useState(8);
  const [result, setResult] = useState<'playing' | 'win' | 'lose'>('playing');
  const doneRef = useRef(false);

  const finish = (won: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setResult(won ? 'win' : 'lose');
    if (won) sfx.playFanfare();
    else sfx.playDefeat();
    window.setTimeout(() => {
      if (won) onSuccess();
      else onFail();
    }, 680);
  };

  // Global 8s countdown timer
  useEffect(() => {
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(t);
          finish(false);
          return 0;
        }
        return +(prev - 0.1).toFixed(1);
      });
    }, 100);
    return () => window.clearInterval(t);
  }, []);

  // ===== 1. WATER: Fishing Bite Timing =====
  const [biteState, setBiteState] = useState<'wait' | 'bite'>('wait');
  useEffect(() => {
    if (type !== 'water') return;
    const waitMs = 1300 + Math.random() * 1900;
    const t1 = window.setTimeout(() => {
      setBiteState('bite');
      sfx.playMinigameHit();
    }, waitMs);
    const t2 = window.setTimeout(() => {
      if (!doneRef.current) setBiteState('wait');
    }, waitMs + 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [type]);

  // ===== 2. ROCK: Whack-a-Diglett (hit 4) =====
  const [moleIdx, setMoleIdx] = useState(2);
  const [moleScore, setMoleScore] = useState(0);
  useEffect(() => {
    if (type !== 'rock') return;
    const iv = window.setInterval(() => {
      setMoleIdx(Math.floor(Math.random() * 5));
    }, 820);
    return () => window.clearInterval(iv);
  }, [type]);

  // ===== 3. GRASS: Find Shaking Bush (hit 2) =====
  const [bushIdx, setBushIdx] = useState(() => Math.floor(Math.random() * 6));
  const [bushScore, setBushScore] = useState(0);

  // ===== 4. FIRE & 7. FIGHT: Oscillating Power Bar =====
  const [sliderPos, setSliderPos] = useState(10);
  const [barHits, setBarHits] = useState(0);
  useEffect(() => {
    if (type !== 'fire' && type !== 'fight') return;
    let frame = 0;
    const start = performance.now();
    const speed = type === 'fight' ? 0.0042 : 0.0034;
    const loop = (now: number) => {
      const p = (Math.sin((now - start) * speed) + 1) * 50;
      setSliderPos(p);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [type]);

  // ===== 5. ELEC: Mash Charge to 100% =====
  const [charge, setCharge] = useState(0);

  // ===== 6. PSYCHIC: Memory Pair (4 cards, flash 1.3s) =====
  const [cards] = useState(() => {
    const arr = ['⭐', '⭐', '🌙', '💎'];
    return arr.sort(() => Math.random() - 0.5);
  });
  const [peeking, setPeeking] = useState(true);
  const [flipped, setFlipped] = useState<number[]>([]);
  useEffect(() => {
    if (type !== 'psychic') return;
    const t = window.setTimeout(() => setPeeking(false), 1450);
    return () => window.clearTimeout(t);
  }, [type]);

  // ===== 8. POISON: Catch Moving Ghost (tap 3) =====
  const [ghostPos, setGhostPos] = useState({ x: 50, y: 48 });
  const [ghostHits, setGhostHits] = useState(0);
  useEffect(() => {
    if (type !== 'poison') return;
    const iv = window.setInterval(() => {
      setGhostPos({
        x: 16 + Math.random() * 68,
        y: 20 + Math.random() * 58,
      });
    }, 900);
    return () => window.clearInterval(iv);
  }, [type]);

  // ===== 9. DRAGON: Catch Falling Dragon Orbs (tap 4) =====
  const [orbs, setOrbs] = useState<{ id: number; x: number; y: number }[]>([
    { id: 1, x: 22, y: 12 },
    { id: 2, x: 54, y: 28 },
    { id: 3, x: 78, y: 18 },
  ]);
  const [orbHits, setOrbHits] = useState(0);
  useEffect(() => {
    if (type !== 'dragon') return;
    let nextId = 10;
    const iv = window.setInterval(() => {
      setOrbs((prev) => {
        const moved = prev
          .map((o) => ({ ...o, y: o.y + 8 }))
          .filter((o) => o.y < 92);
        if (moved.length < 4) {
          moved.push({ id: nextId++, x: 14 + Math.random() * 72, y: 8 });
        }
        return moved;
      });
    }, 180);
    return () => window.clearInterval(iv);
  }, [type]);

  // ===== 10. NORMAL: Berry Rhythm Ring (tap 3) =====
  const [ringScale, setRingScale] = useState(1.6);
  const [ringHits, setRingHits] = useState(0);
  useEffect(() => {
    if (type !== 'normal') return;
    let frame = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const cycle = ((now - start) % 1300) / 1300;
      setRingScale(1.75 - cycle * 1.15);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [type]);

  return (
    <div className="catch-game relative flex h-[430px] w-full flex-col justify-between overflow-hidden rounded-2xl bg-slate-900/75 p-4 text-white backdrop-blur-xs">
      {/* Top Bar: Game Title + Timer Bar + Adult Skip Button */}
      <div className="flex items-center justify-between gap-3">
        <div
          className="flex items-center gap-2 rounded-full border-3 border-white px-5 py-1.5 text-xl font-black shadow-lg"
          style={{ background: meta.color }}
        >
          <span className="text-2xl">{gInfo.icon}</span>
          <span className="n-stroke-sm">{gInfo.title}</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-4 w-36 overflow-hidden rounded-full border-2 border-white bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-lime-400 transition-all duration-100"
              style={{ width: `${(timeLeft / 8) * 100}%` }}
            />
          </div>
          <button
            onClick={() => finish(true)}
            className="n-btn rounded-xl bg-slate-700 px-4 py-1.5 text-sm font-black text-white cursor-pointer"
          >
            跳過 ⏭
          </button>
        </div>
      </div>

      {/* Interactive Minigame Playfield */}
      <div className="relative my-2 flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl border-3 border-white/40 bg-black/30 p-4">
        {/* 1. WATER: Fishing */}
        {type === 'water' && (
          <div className="flex flex-col items-center gap-5">
            <div className="relative flex h-40 w-72 items-center justify-center rounded-full border-4 border-sky-300 bg-gradient-to-b from-sky-400 to-blue-600 shadow-inner">
              <div className={`text-6xl transition-transform ${biteState === 'bite' ? 'scale-125 -translate-y-4' : 'animate-bob'}`}>
                {biteState === 'bite' ? '❗🐟❗' : '🔴'}
              </div>
            </div>
            <button
              onClick={() => {
                if (biteState === 'bite') {
                  sfx.playMinigameHit();
                  finish(true);
                } else {
                  sfx.playAlarm();
                }
              }}
              className={`n-btn rounded-3xl px-12 py-4 text-2xl font-black cursor-pointer ${
                biteState === 'bite'
                  ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-white scale-105'
                  : 'bg-sky-600 text-white'
              }`}
            >
              <span className="n-stroke-sm">{biteState === 'bite' ? '🎣 立刻拉竿！！' : '等魚上鉤…'}</span>
            </button>
          </div>
        )}

        {/* 2. ROCK: Whack-a-Diglett */}
        {type === 'rock' && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-2xl font-black text-amber-300">🔨 {moleScore} / 4</div>
            <div className="flex items-center gap-4">
              {[0, 1, 2, 3, 4].map((idx) => {
                const up = idx === moleIdx;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (!up) return;
                      sfx.playMinigameHit();
                      const next = moleScore + 1;
                      setMoleScore(next);
                      setMoleIdx((idx + 1 + Math.floor(Math.random() * 4)) % 5);
                      if (next >= 4) finish(true);
                    }}
                    className="relative flex h-28 w-24 items-end justify-center rounded-3xl border-4 border-amber-700 bg-amber-950/80 pb-2 cursor-pointer"
                  >
                    {up && (
                      <img
                        src={getPokemonArt(50)}
                        alt="地鼠"
                        className="h-24 w-24 object-contain animate-pop-banner"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. GRASS: Shaking Bush */}
        {type === 'grass' && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-2xl font-black text-lime-300">🌿 {bushScore} / 2</div>
            <div className="grid grid-cols-3 gap-4">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const shaking = idx === bushIdx;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (!shaking) {
                        sfx.playAlarm();
                        return;
                      }
                      sfx.playMinigameHit();
                      const next = bushScore + 1;
                      setBushScore(next);
                      setBushIdx((idx + 1 + Math.floor(Math.random() * 5)) % 6);
                      if (next >= 2) finish(true);
                    }}
                    className={`flex h-24 w-28 items-center justify-center rounded-3xl border-4 border-emerald-400 bg-emerald-700/80 text-5xl cursor-pointer ${
                      shaking ? 'animate-ball-wobble ring-4 ring-yellow-300' : ''
                    }`}
                  >
                    🌿
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. FIRE & 7. FIGHT: Power Zone Timing */}
        {(type === 'fire' || type === 'fight') && (
          <div className="flex w-full max-w-lg flex-col items-center gap-6">
            <div className="text-2xl font-black text-amber-300">
              {type === 'fire' ? `🔥 ${barHits} / 2` : `🧱 擊碎磚塊！`}
            </div>
            <div className="relative h-14 w-full overflow-hidden rounded-full border-4 border-white bg-slate-800">
              {/* Target sweet spot */}
              <div
                className="absolute inset-y-0 bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-500"
                style={{ left: type === 'fight' ? '62%' : '36%', width: '28%' }}
              />
              {/* Moving marker */}
              <div
                className="absolute top-0 bottom-0 w-4 -ml-2 rounded-full border-2 border-slate-900 bg-white shadow-xl"
                style={{ left: `${sliderPos}%` }}
              />
            </div>
            <button
              onClick={() => {
                const lo = type === 'fight' ? 60 : 34;
                const hi = lo + 32;
                if (sliderPos >= lo && sliderPos <= hi) {
                  sfx.playHit(true);
                  const next = barHits + 1;
                  setBarHits(next);
                  if (type === 'fight' || next >= 2) finish(true);
                } else {
                  sfx.playAlarm();
                }
              }}
              className="n-btn rounded-3xl bg-gradient-to-b from-orange-400 to-red-600 px-12 py-4 text-2xl font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">{type === 'fire' ? '🔥 點火！' : '🥋 劈下去！'}</span>
            </button>
          </div>
        )}

        {/* 5. ELEC: Mash Charge */}
        {type === 'elec' && (
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            <div className="h-10 w-full overflow-hidden rounded-full border-4 border-white bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-yellow-300 to-amber-500 transition-all duration-100"
                style={{ width: `${charge}%` }}
              />
            </div>
            <button
              onClick={() => {
                sfx.playCheer();
                const next = Math.min(100, charge + 15);
                setCharge(next);
                if (next >= 100) finish(true);
              }}
              className="n-btn flex h-36 w-36 items-center justify-center rounded-full border-4 border-white bg-gradient-to-b from-yellow-300 to-amber-500 text-6xl shadow-2xl cursor-pointer active:scale-90"
            >
              ⚡
            </button>
          </div>
        )}

        {/* 6. PSYCHIC: Memory Pair */}
        {type === 'psychic' && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-xl font-black text-fuchsia-300">
              {peeking ? '👀 記住兩張 ⭐ 的位置！' : '🔮 翻出兩張 ⭐！'}
            </div>
            <div className="flex gap-4">
              {cards.map((sym, idx) => {
                const open = peeking || flipped.includes(idx);
                return (
                  <button
                    key={idx}
                    disabled={peeking || open}
                    onClick={() => {
                      const next = [...flipped, idx];
                      setFlipped(next);
                      if (sym === '⭐') {
                        sfx.playMinigameHit();
                        if (next.filter((i) => cards[i] === '⭐').length >= 2) finish(true);
                      } else {
                        sfx.playAlarm();
                        window.setTimeout(() => setFlipped([]), 450);
                      }
                    }}
                    className={`n-btn flex h-32 w-24 items-center justify-center rounded-2xl text-5xl cursor-pointer ${
                      open ? 'bg-white text-slate-900' : 'bg-gradient-to-b from-purple-500 to-indigo-700 text-white'
                    }`}
                  >
                    {open ? sym : '?'}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 8. POISON: Catch Moving Ghost */}
        {type === 'poison' && (
          <div className="relative h-full w-full">
            <div className="absolute left-3 top-2 text-2xl font-black text-purple-300">
              🔦 {ghostHits} / 3
            </div>
            <button
              onClick={() => {
                sfx.playMinigameHit();
                const next = ghostHits + 1;
                setGhostHits(next);
                setGhostPos({ x: 16 + Math.random() * 68, y: 20 + Math.random() * 58 });
                if (next >= 3) finish(true);
              }}
              className="absolute -ml-14 -mt-14 h-28 w-28 transition-all duration-300 cursor-pointer"
              style={{ left: `${ghostPos.x}%`, top: `${ghostPos.y}%` }}
            >
              <img src={getPokemonArt(92)} alt="幽靈" className="h-full w-full object-contain drop-shadow-[0_0_20px_#c084fc]" />
            </button>
          </div>
        )}

        {/* 9. DRAGON: Catch Falling Dragon Orbs */}
        {type === 'dragon' && (
          <div className="relative h-full w-full">
            <div className="absolute left-3 top-2 text-2xl font-black text-indigo-300">
              🐉 {orbHits} / 4
            </div>
            {orbs.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  sfx.playMinigameHit();
                  setOrbs((prev) => prev.filter((x) => x.id !== o.id));
                  const next = orbHits + 1;
                  setOrbHits(next);
                  if (next >= 4) finish(true);
                }}
                className="absolute -ml-9 -mt-9 flex h-18 w-18 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-indigo-400 via-purple-500 to-amber-300 text-3xl shadow-xl cursor-pointer transition-all duration-150"
                style={{ left: `${o.x}%`, top: `${o.y}%` }}
              >
                🔮
              </button>
            ))}
          </div>
        )}

        {/* 10. NORMAL: Berry Rhythm Ring */}
        {type === 'normal' && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-2xl font-black text-amber-200">🔔 {ringHits} / 3</div>
            <button
              onClick={() => {
                if (ringScale >= 0.72 && ringScale <= 1.28) {
                  sfx.playMinigameHit();
                  const next = ringHits + 1;
                  setRingHits(next);
                  if (next >= 3) finish(true);
                } else {
                  sfx.playAlarm();
                }
              }}
              className="relative flex h-44 w-44 items-center justify-center cursor-pointer"
            >
              <div className="h-28 w-28 rounded-full border-4 border-amber-300 bg-amber-500/30 flex items-center justify-center">
                <img src={getPokemonArt(speciesId)} alt="" className="h-24 w-24 object-contain" />
              </div>
              <div
                className="pointer-events-none absolute h-28 w-28 rounded-full border-4 border-white"
                style={{ transform: `scale(${ringScale})` }}
              />
            </button>
          </div>
        )}

        {/* Result Stamp Overlay */}
        {result !== 'playing' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55">
            <div
              className={`animate-pop-banner rounded-3xl border-4 border-white px-10 py-5 text-4xl font-black shadow-2xl ${
                result === 'win' ? 'bg-emerald-500' : 'bg-rose-600'
              }`}
            >
              <span className="n-stroke">{result === 'win' ? '✨ 成功！丟球吧！' : '💨 溜走了…'}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
