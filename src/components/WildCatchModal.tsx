import React, { useEffect, useState } from 'react';
import { getPokemonArt, getTierColor, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { sfx } from '../engine/audio';
import { LANCE_FLYING_IDS } from '../engine/gameLogic';
import { PlayerState } from '../types/game';
import { CatchMinigame } from './CatchMinigame';

interface WildCatchModalProps {
  player: PlayerState;
  speciesId: number | null;
  isTraining: boolean;
  isMew?: boolean;
  nodeName: string;
  onCaught: (
    speciesId: number,
    ballUsed: 'pokeBall' | 'greatBall' | 'ultraBall' | 'masterBall',
    berryUsed: 'razzBerry' | 'goldenRazz' | null,
  ) => void;
  onTrainingComplete: (expGain: number) => void;
  onFinish: (
    usedBalls: Partial<
      Record<'pokeBall' | 'greatBall' | 'ultraBall' | 'masterBall' | 'razzBerry' | 'goldenRazz', number>
    >,
  ) => void;
}

export const WildCatchModal: React.FC<WildCatchModalProps> = ({
  player,
  speciesId,
  isTraining,
  isMew,
  nodeName,
  onCaught,
  onTrainingComplete,
  onFinish,
}) => {
  const sp = speciesId ? POKEMON_BY_ID[speciesId] : null;
  const partner = player.pokemon[0];

  const [ballsLeft, setBallsLeft] = useState({
    pokeBall: player.inventory.pokeBall,
    greatBall: player.inventory.greatBall,
    ultraBall: player.inventory.ultraBall,
    masterBall: player.inventory.masterBall,
    razzBerry: player.inventory.razzBerry,
    goldenRazz: player.inventory.goldenRazz,
  });
  const [stage, setStage] = useState<'minigame' | 'catch'>(isTraining || !sp ? 'catch' : 'minigame');
  const [used, setUsed] = useState<Record<string, number>>({});
  const [activeBerry, setActiveBerry] = useState<'razzBerry' | 'goldenRazz' | null>(null);
  const [phase, setPhase] = useState<'idle' | 'throwing' | 'shaking' | 'caught' | 'fled'>('idle');
  const [thrownBall, setThrownBall] = useState<string>('poke-ball');
  const [callout, setCallout] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (sp) sfx.playCry(sp.id);
  }, [sp]);

  const wildSceneBg =
    isMew
      ? './assets/scenes/mew_shrine.jpg'
      : sp && (sp.type === 'water' || sp.type === 'rock' || sp.type === 'fire' || sp.type === 'dragon' || sp.type === 'psychic')
        ? './assets/scenes/wild_coast_cave.jpg'
        : './assets/scenes/wild_forest.jpg';

  // Training Grounds when all base wild Pokémon have been collected
  if (isTraining || !sp) {
    return (
      <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
        <div className="m-card n-plaque animate-pop-banner w-full max-w-2xl overflow-hidden rounded-3xl">
          <div
            className="wild-banner relative h-64 bg-cover bg-center p-5 flex flex-col justify-between"
            style={{ backgroundImage: `url('./assets/scenes/wild_forest.jpg')` }}
          >
            <div className="n-stroke w-fit rounded-full border-3 border-white bg-emerald-600/95 px-5 py-1.5 text-xl font-black text-white shadow-xl">
              {nodeName}・特訓場
            </div>
            <div className="flex items-end justify-center gap-4">
              {player.pokemon.slice(0, 4).map((m) => (
                <img
                  key={m.uid}
                  src={getPokemonArt(m.speciesId)}
                  alt=""
                  className="h-28 w-28 object-contain drop-shadow-2xl animate-bob"
                />
              ))}
            </div>
          </div>
          <div className="p-5 flex items-center justify-between">
            <div className="text-xl font-black text-emerald-900">全隊特訓 EXP +260</div>
            <button
              onClick={() => {
                sfx.playFanfare();
                onTrainingComplete(260);
              }}
              className="n-btn rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 px-8 py-3 text-xl font-black text-white cursor-pointer"
            >
              <span className="n-stroke-sm">開始特訓！</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const baseChance = isMew
    ? 0.55
    : sp.rarity === 0
      ? 0.6
      : sp.rarity === 1
        ? 0.44
        : sp.rarity === 2
          ? 0.32
          : 0.24;

  const trainerBonus =
    (player.trainerId === 'cynthia' ? 0.12 : 0) +
    ((player.trainerId === 'lance' || player.trainerId === 'clair') &&
    (sp.rarity >= 2 || sp.type === 'dragon' || LANCE_FLYING_IDS.has(sp.id))
      ? 0.18
      : 0);
  const berryBonus = activeBerry === 'goldenRazz' ? 0.35 : activeBerry === 'razzBerry' ? 0.18 : 0;

  const calcChance = (ball: 'pokeBall' | 'greatBall' | 'ultraBall' | 'masterBall') => {
    if (ball === 'masterBall') return 1;
    const mult = ball === 'ultraBall' ? 2.1 : ball === 'greatBall' ? 1.5 : 1.0;
    return Math.min(0.96, (baseChance + trainerBonus) * mult + berryBonus);
  };

  const escapeChance = Math.max(
    0.05,
    (isMew ? 0.12 : 0.18 + sp.rarity * 0.08) -
      (activeBerry === 'goldenRazz' ? 0.22 : activeBerry === 'razzBerry' ? 0.1 : 0),
  );

  const previewChance = Math.round(calcChance('pokeBall') * 100);
  const hearts = previewChance >= 70 ? 3 : previewChance >= 42 ? 2 : 1;

  const useBerry = (kind: 'razzBerry' | 'goldenRazz') => {
    if (phase !== 'idle' || ballsLeft[kind] <= 0 || activeBerry === kind) return;
    sfx.playCheer();
    setBallsLeft((b) => ({ ...b, [kind]: b[kind] - 1 }));
    setUsed((u) => ({ ...u, [kind]: (u[kind] || 0) + 1 }));
    setActiveBerry(kind);
    setCallout('💖 收服率 UP!');
  };

  const throwBall = (ball: 'pokeBall' | 'greatBall' | 'ultraBall' | 'masterBall') => {
    if (phase !== 'idle' || ballsLeft[ball] <= 0) return;
    sfx.playBallThrow();
    setBallsLeft((b) => ({ ...b, [ball]: b[ball] - 1 }));
    setUsed((u) => ({ ...u, [ball]: (u[ball] || 0) + 1 }));
    setThrownBall(
      ball === 'masterBall'
        ? 'master-ball'
        : ball === 'ultraBall'
          ? 'ultra-ball'
          : ball === 'greatBall'
            ? 'great-ball'
            : 'poke-ball',
    );
    setPhase('throwing');
    setCallout(null);

    const chance = calcChance(ball);
    window.setTimeout(() => {
      setPhase('shaking');
      sfx.playBallShake();
      setCallout('Shake...');
    }, 560);

    window.setTimeout(() => {
      if (Math.random() <= chance) {
        setPhase('caught');
        sfx.playFanfare();
        sfx.playCry(sp.id);
        setCallout(`GOTCHA! ${sp.name}`);
        window.setTimeout(() => {
          onCaught(sp.id, ball, activeBerry);
        }, 1200);
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        if (nextAttempts >= 3 || (!isMew && Math.random() < escapeChance)) {
          setPhase('fled');
          setCallout('逃跑了！');
        } else {
          setPhase('idle');
          setActiveBerry(null);
          setCallout('掙脫了！');
        }
      }
    }, 1700);
  };

  const tierStyle = getTierColor(sp.tier);
  const typeMeta = TYPE_META[sp.type];

  // Stage 1: Elemental Catch Minigame (10 unique types!) before unlocking Poké Ball throw!
  if (stage === 'minigame') {
    return (
      <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs">
        <div
          className="m-card wild-card relative w-full max-w-4xl overflow-hidden rounded-3xl border-4 border-slate-950 bg-cover bg-center p-4 shadow-[8px_8px_0_#0f172a]"
          style={{ backgroundImage: `url('${wildSceneBg}')` }}
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-3 rounded-full border-3 border-white bg-white/95 px-5 py-2 shadow-xl">
              <img src={getPokemonArt(sp.id)} alt="" className="h-12 w-12 object-contain" />
              <div>
                <div className="text-2xl font-black text-slate-900">{sp.name}</div>
                <div className="flex items-center gap-1.5 text-sm font-black">
                  <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: tierStyle.bg }}>
                    {sp.tier}
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: typeMeta.color }}>
                    {typeMeta.name}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={() => onFinish({})}
              className="n-btn rounded-2xl bg-slate-800 px-5 py-2 text-base font-black text-white cursor-pointer"
            >
              逃跑
            </button>
          </div>

          <CatchMinigame
            speciesId={sp.id}
            onSuccess={() => setStage('catch')}
            onFail={() => onFinish({})}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs">
      <div className="m-card wild-card relative w-full max-w-4xl overflow-hidden rounded-3xl border-4 border-white shadow-2xl">
        {/* Hand-Drawn Manga Wild Encounter Scene */}
        <div
          className="wild-scene relative h-[500px] w-full bg-cover bg-center overflow-hidden"
          style={{ backgroundImage: `url('${wildSceneBg}')` }}
        >
          {/* Top-Left Wild Name Plate */}
          <div className="absolute left-4 top-4 flex items-center gap-3 rounded-full border-3 border-white bg-white/95 px-5 py-2.5 shadow-xl">
            <img src={getPokemonArt(sp.id)} alt="" className="h-12 w-12 object-contain" />
            <div>
              <div className="text-2xl font-black text-slate-900">{sp.name}</div>
              <div className="flex items-center gap-1.5 text-sm font-black">
                <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: tierStyle.bg }}>
                  {sp.tier}
                </span>
                <span className="rounded-full px-2.5 py-0.5 text-white" style={{ background: typeMeta.color }}>
                  {typeMeta.name}
                </span>
              </div>
            </div>
          </div>

          {/* Top-Right Capture Chance + Escape Meter */}
          <div className="wild-meter absolute right-4 top-4 rounded-2xl border-3 border-white bg-white/95 px-5 py-3 shadow-xl min-w-[190px]">
            <div className="flex items-center justify-between">
              <div className="text-lg">{'❤️'.repeat(hearts)}{'🤍'.repeat(3 - hearts)}</div>
              <span className="text-2xl font-black text-emerald-600">{previewChance}%</span>
            </div>
            <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-green-500"
                style={{ width: `${previewChance}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-sm font-black text-rose-600">
              <span>逃跑</span>
              <span>{Math.round(escapeChance * 100)}%</span>
            </div>
          </div>

          {/* Bottom-Left Partner */}
          {partner && (
            <div className="wild-partner absolute bottom-28 left-4 flex items-center gap-2.5 rounded-2xl border-3 border-white bg-white/95 px-4 py-2 shadow-xl">
              <img src={getPokemonArt(partner.speciesId)} alt="" className="h-14 w-14 object-contain" />
              <div>
                <div className="text-base font-black text-slate-900">{POKEMON_BY_ID[partner.speciesId].name}</div>
                <div className="text-sm font-black text-amber-600">Lv.{partner.level}</div>
              </div>
            </div>
          )}

          {/* Center-Right Wild Pokémon / Shaking Ball */}
          <div className="wild-mon absolute right-[18%] top-[22%] flex flex-col items-center">
            {callout && (
              <div className="animate-pop-banner mb-2 rounded-full border-3 border-white bg-slate-900/90 px-5 py-1.5 text-xl font-black text-amber-300 shadow-xl">
                {callout}
              </div>
            )}
            {phase === 'idle' || phase === 'throwing' ? (
              <div className="relative">
                <img
                  src={getPokemonArt(sp.id)}
                  alt={sp.name}
                  className="h-56 w-56 object-contain drop-shadow-[0_16px_18px_rgba(0,0,0,0.48)] animate-bob"
                />
                {phase === 'throwing' && (
                  <img
                    src={`./assets/items/${thrownBall}.png`}
                    alt=""
                    className="animate-ball-arc absolute left-1/2 top-1/2 h-18 w-18 -ml-9 -mt-9 object-contain drop-shadow-2xl"
                  />
                )}
              </div>
            ) : phase === 'shaking' || phase === 'caught' ? (
              <div className="mt-16 flex flex-col items-center">
                <img
                  src={`./assets/items/${thrownBall}.png`}
                  alt=""
                  className={`h-28 w-28 object-contain drop-shadow-2xl ${phase === 'shaking' ? 'animate-ball-wobble' : ''}`}
                />
              </div>
            ) : (
              <div className="mt-20 text-7xl">💨</div>
            )}
          </div>

          {/* Bottom Tactile Enlarged Throw Dock */}
          <div className="wild-dock absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-2xl border-3 border-white bg-slate-900/80 p-3 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 overflow-x-auto">
              {(
                [
                  { key: 'pokeBall', label: '精靈球', img: 'poke-ball', bg: 'from-white to-red-50' },
                  { key: 'greatBall', label: '超級球', img: 'great-ball', bg: 'from-white to-blue-50' },
                  { key: 'ultraBall', label: '高級球', img: 'ultra-ball', bg: 'from-white to-amber-50' },
                  { key: 'masterBall', label: '大師球', img: 'master-ball', bg: 'from-white to-purple-50' },
                ] as const
              ).map((b) => {
                const count = ballsLeft[b.key];
                const pct = Math.round(calcChance(b.key) * 100);
                return (
                  <button
                    key={b.key}
                    disabled={phase !== 'idle' || count <= 0}
                    onClick={() => throwBall(b.key)}
                    className={`n-btn flex items-center gap-2 rounded-2xl bg-gradient-to-b ${b.bg} px-4 py-2 cursor-pointer`}
                  >
                    <img src={`./assets/items/${b.img}.png`} alt="" className="h-11 w-11 object-contain" />
                    <div className="text-left leading-tight">
                      <div className="text-sm font-black text-slate-900">×{count}</div>
                      <div className="text-sm font-black text-emerald-600">{pct}%</div>
                    </div>
                  </button>
                );
              })}

              {(
                [
                  { key: 'razzBerry', img: 'sitrus-berry' },
                  { key: 'goldenRazz', img: 'honey' },
                ] as const
              ).map((berry) => (
                <button
                  key={berry.key}
                  disabled={phase !== 'idle' || ballsLeft[berry.key] <= 0 || activeBerry === berry.key}
                  onClick={() => useBerry(berry.key)}
                  className="n-btn flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-pink-50 to-pink-100 px-3.5 py-2 cursor-pointer"
                >
                  <img src={`./assets/items/${berry.img}.png`} alt="" className="h-10 w-10 object-contain" />
                  <span className="text-sm font-black text-pink-800">×{ballsLeft[berry.key]}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => onFinish(used)}
              disabled={phase === 'throwing' || phase === 'shaking' || phase === 'caught'}
              className="n-btn shrink-0 rounded-2xl bg-slate-700 px-6 py-3 text-base font-black text-white cursor-pointer"
            >
              離開
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
