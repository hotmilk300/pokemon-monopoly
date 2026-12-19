import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { calcPokemonCP, computeAttackDamage, evaluateBonds } from '../engine/gameLogic';
import { ActiveBattleContext, OwnedPokemon, PlayerState } from '../types/game';
import { EnergyIcon, ShieldIcon } from './GameIcons';

interface BattleModalProps {
  context: ActiveBattleContext;
  attacker: PlayerState;
  defender: PlayerState | null;
  defaultSpeed: 1 | 2;
  onComplete: (result: {
    attackerWon: boolean;
    remainingShield: number;
    attackerHpMap: Record<string, number>;
    defenderHpMap: Record<string, number>;
  }) => void;
}

interface FighterRuntime {
  mon: OwnedPokemon;
  hp: number;
  maxHp: number;
  charge: number;
}

const MOVE_NAMES: Record<string, string[]> = {
  grass: ['飛葉快刀！', '日光束！', '藤鞭連擊！'],
  fire: ['噴射火焰！', '大字爆炎！', '烈焰衝刺！'],
  water: ['水砲衝擊！', '巨浪衝擊！', '急凍光束！'],
  elec: ['十萬伏特！', '打雷風暴！', '電光一閃！'],
  psychic: ['精神強念！', '幻象光線！', '念力爆破！'],
  fight: ['爆裂拳！', '近身衝擊！', '十字劈！'],
  rock: ['岩崩重擊！', '地震衝擊！', '滾動猛撞！'],
  poison: ['暗影球！', '污泥炸彈！', '毒擊連環！'],
  dragon: ['龍星群！', '逆鱗狂襲！', '龍之波動！'],
  normal: ['破壞光線！', '泰山壓頂！', '高速星星！'],
};

export const BattleModal: React.FC<BattleModalProps> = ({
  context,
  attacker,
  defender,
  defaultSpeed,
  onComplete,
}) => {
  const atkMons = useMemo(
    () =>
      context.attackerTeamUids
        .map((uid) => attacker.pokemon.find((m) => m.uid === uid))
        .filter((m): m is OwnedPokemon => Boolean(m)),
    [attacker.pokemon, context.attackerTeamUids],
  );
  const defMons = context.defenderPokemon;

  const atkBonds = useMemo(() => evaluateBonds(atkMons), [atkMons]);
  const defBonds = useMemo(() => evaluateBonds(defMons), [defMons]);

  const [atkTeam, setAtkTeam] = useState<FighterRuntime[]>(() =>
    atkMons.map((m) => ({ mon: m, hp: Math.max(15, m.hp), maxHp: m.maxHp, charge: 25 })),
  );
  const [defTeam, setDefTeam] = useState<FighterRuntime[]>(() =>
    defMons.map((m) => ({ mon: m, hp: Math.max(15, m.hp), maxHp: m.maxHp, charge: 20 })),
  );

  const [shield, setShield] = useState(context.gymShieldBefore ?? 0);
  const maxShield = Math.max(1, context.gymShieldBefore ?? 0);
  const [speed, setSpeed] = useState<1 | 2>(defaultSpeed);
  const [cheerCount, setCheerCount] = useState(0);
  const [lungeSide, setLungeSide] = useState<'left' | 'right' | null>(null);
  const [hitSide, setHitSide] = useState<'left' | 'right' | null>(null);
  const [beam, setBeam] = useState<{ dir: 'right' | 'left'; color: string; id: number } | null>(null);
  const [arenaShake, setArenaShake] = useState(false);
  const [dmgPop, setDmgPop] = useState<{ side: 'left' | 'right'; val: number; se: boolean; id: number } | null>(null);
  const [banner, setBanner] = useState<{ text: string; sub?: string; color: string; id: number } | null>(null);
  const [finished, setFinished] = useState<'attacker' | 'defender' | null>(null);

  const stateRef = useRef({
    atkTeam: atkMons.map((m) => ({ mon: m, hp: Math.max(15, m.hp), maxHp: m.maxHp, charge: 25 })),
    defTeam: defMons.map((m) => ({ mon: m, hp: Math.max(15, m.hp), maxHp: m.maxHp, charge: 20 })),
    shield: context.gymShieldBefore ?? 0,
    turn: 0,
    done: false,
  });

  // Switch BGM to energetic Battle theme during combat, restore Map theme on exit!
  useEffect(() => {
    sfx.setBgm('battle');
    return () => {
      sfx.setBgm('map');
    };
  }, []);

  const finishBattle = (winner: 'attacker' | 'defender') => {
    if (stateRef.current.done) return;
    stateRef.current.done = true;
    setFinished(winner);
    if (winner === 'attacker') sfx.playFanfare();
    else sfx.playDefeat();

    const attackerHpMap: Record<string, number> = {};
    stateRef.current.atkTeam.forEach((f) => (attackerHpMap[f.mon.uid] = Math.max(0, Math.round(f.hp))));
    const defenderHpMap: Record<string, number> = {};
    stateRef.current.defTeam.forEach((f) => (defenderHpMap[f.mon.uid] = Math.max(0, Math.round(f.hp))));

    window.setTimeout(() => {
      onComplete({
        attackerWon: winner === 'attacker',
        remainingShield: Math.max(0, Math.round(stateRef.current.shield)),
        attackerHpMap,
        defenderHpMap,
      });
    }, 1350);
  };

  useEffect(() => {
    const intervalMs = speed === 2 ? 440 : 840;
    const timer = window.setInterval(() => {
      const st = stateRef.current;
      if (st.done) return;

      const aliveAtk = st.atkTeam.filter((f) => f.hp > 0);
      const aliveDef = st.defTeam.filter((f) => f.hp > 0);
      if (aliveAtk.length === 0) {
        finishBattle('defender');
        return;
      }
      if (aliveDef.length === 0 && st.shield <= 0) {
        finishBattle('attacker');
        return;
      }

      const isLeftTurn = st.turn % 2 === 0;
      st.turn += 1;
      const fxId = Date.now();

      if (isLeftTurn) {
        const actor = aliveAtk[0];
        const isUlt = actor.charge >= 100;
        const asp = POKEMON_BY_ID[actor.mon.speciesId];
        const moves = MOVE_NAMES[asp.type] || MOVE_NAMES.normal;
        const moveName = moves[isUlt ? 0 : Math.floor(Math.random() * moves.length)];
        const typeColor = TYPE_META[asp.type].color;

        setLungeSide('left');
        setHitSide('right');
        setBeam({ dir: 'right', color: typeColor, id: fxId });
        if (isUlt) setArenaShake(true);
        window.setTimeout(() => {
          setLungeSide(null);
          setHitSide(null);
          setBeam(null);
          setArenaShake(false);
        }, 360);

        if (isUlt) {
          actor.charge = 0;
          sfx.playUltimate();
        }

        if (context.mode === 'siege' && st.shield > 0) {
          const shieldHit = Math.round((isUlt ? 75 : 40) * (1 + atkBonds.totalAtkBonus));
          st.shield = Math.max(0, st.shield - shieldHit);
          setShield(st.shield);
        }

        const target = aliveDef[0];
        if (target) {
          const { dmg, superEffective, crit } = computeAttackDamage(
            actor.mon,
            target.mon,
            attacker.trainerId,
            defender ? defender.trainerId : 'boss',
            atkBonds.totalAtkBonus + (attacker.trainerId === 'red' ? Math.min(0.2, attacker.winStreak * 0.05) : 0),
            defBonds.totalDefBonus,
            isUlt,
          );
          target.hp = Math.max(0, target.hp - dmg);
          if (!isUlt) actor.charge = Math.min(100, actor.charge + 36);
          sfx.playHit(superEffective);
          setDmgPop({ side: 'right', val: dmg, se: superEffective, id: fxId });
          setBanner({
            text: moveName,
            sub: superEffective ? '效果絕佳！' : crit ? '擊中要害！' : undefined,
            color: typeColor,
            id: fxId,
          });
        } else if (st.shield <= 0) {
          finishBattle('attacker');
          return;
        }
      } else {
        const actor = aliveDef[0];
        const target = aliveAtk[0];
        if (!actor || !target) return;
        const isUlt = actor.charge >= 100;
        const asp = POKEMON_BY_ID[actor.mon.speciesId];
        const moves = MOVE_NAMES[asp.type] || MOVE_NAMES.normal;
        const moveName = moves[isUlt ? 0 : Math.floor(Math.random() * moves.length)];
        const typeColor = TYPE_META[asp.type].color;

        setLungeSide('right');
        setHitSide('left');
        setBeam({ dir: 'left', color: typeColor, id: fxId });
        if (isUlt) setArenaShake(true);
        window.setTimeout(() => {
          setLungeSide(null);
          setHitSide(null);
          setBeam(null);
          setArenaShake(false);
        }, 360);

        if (isUlt) {
          actor.charge = 0;
          sfx.playUltimate();
        }
        const { dmg, superEffective } = computeAttackDamage(
          actor.mon,
          target.mon,
          defender ? defender.trainerId : 'boss',
          attacker.trainerId,
          defBonds.totalAtkBonus,
          atkBonds.totalDefBonus,
          isUlt,
        );
        target.hp = Math.max(0, target.hp - dmg);
        if (!isUlt) actor.charge = Math.min(100, actor.charge + 33);
        sfx.playHit(superEffective);
        setDmgPop({ side: 'left', val: dmg, se: superEffective, id: fxId });
        setBanner({
          text: moveName,
          sub: superEffective ? '效果絕佳！' : undefined,
          color: '#E11D48',
          id: fxId,
        });
      }

      setAtkTeam([...st.atkTeam]);
      setDefTeam([...st.defTeam]);

      if (!st.atkTeam.some((f) => f.hp > 0)) finishBattle('defender');
      else if (!st.defTeam.some((f) => f.hp > 0) && st.shield <= 0) finishBattle('attacker');
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [speed, attacker.trainerId, attacker.winStreak, defender, atkBonds, defBonds, context.mode]);

  const handleCheer = () => {
    if (finished) return;
    sfx.playCheer();
    setCheerCount((c) => c + 1);
    const boost = attacker.trainerId === 'ash' ? 28 : 20;
    const alive = stateRef.current.atkTeam.find((f) => f.hp > 0);
    if (alive) {
      alive.charge = Math.min(100, alive.charge + boost);
      setAtkTeam([...stateRef.current.atkTeam]);
    }
  };

  const handleSkip = () => {
    const st = stateRef.current;
    if (st.done) return;
    let safety = 0;
    while (safety < 80) {
      safety++;
      const a = st.atkTeam.find((f) => f.hp > 0);
      const d = st.defTeam.find((f) => f.hp > 0);
      if (!a) {
        finishBattle('defender');
        return;
      }
      if (!d && st.shield <= 0) {
        finishBattle('attacker');
        return;
      }
      if (context.mode === 'siege' && st.shield > 0) st.shield = Math.max(0, st.shield - 48);
      if (d) {
        const hit = computeAttackDamage(
          a.mon,
          d.mon,
          attacker.trainerId,
          defender ? defender.trainerId : 'boss',
          atkBonds.totalAtkBonus,
          defBonds.totalDefBonus,
          safety % 3 === 0,
        );
        d.hp = Math.max(0, d.hp - hit.dmg);
      }
      const d2 = st.defTeam.find((f) => f.hp > 0);
      if (!d2 && st.shield <= 0) {
        finishBattle('attacker');
        return;
      }
      if (d2) {
        const ret = computeAttackDamage(
          d2.mon,
          a.mon,
          defender ? defender.trainerId : 'boss',
          attacker.trainerId,
          defBonds.totalDefBonus,
          atkBonds.totalDefBonus,
          safety % 3 === 0,
        );
        a.hp = Math.max(0, a.hp - ret.dmg);
      }
    }
    finishBattle(st.atkTeam.some((f) => f.hp > 0) ? 'attacker' : 'defender');
  };

  const activeAtk = atkTeam.find((f) => f.hp > 0) || atkTeam[0];
  const activeDef = defTeam.find((f) => f.hp > 0) || defTeam[0];
  const atkSp = activeAtk ? POKEMON_BY_ID[activeAtk.mon.speciesId] : null;
  const defSp = activeDef ? POKEMON_BY_ID[activeDef.mon.speciesId] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs">
      <div
        className={`relative w-full max-w-5xl overflow-hidden rounded-3xl border-4 border-white shadow-[0_20px_60px_rgba(0,0,0,0.7)] ${
          arenaShake ? 'animate-arena-shake' : ''
        }`}
      >
        {/* High-Energy Anime Battle Arena (matching Reference Concept #7!) */}
        <div
          className="relative h-[530px] w-full bg-cover bg-center overflow-hidden"
          style={{
            backgroundImage: `url('./assets/bg/${context.mode === 'boss' ? 'arena-cave.webp' : 'arena-grass.webp'}')`,
          }}
        >
          {/* Top-Left & Top-Right Anime Trainer Framing Cut-Ins! */}
          <img
            src={TRAINER_BY_ID[attacker.trainerId].portrait}
            alt={attacker.name}
            className="pointer-events-none absolute left-3 top-14 h-36 w-36 rounded-3xl border-4 border-white object-cover shadow-2xl opacity-95"
            style={{ borderColor: attacker.color }}
          />
          {defender ? (
            <img
              src={TRAINER_BY_ID[defender.trainerId].portrait}
              alt={defender.name}
              className="pointer-events-none absolute right-3 top-14 h-36 w-36 rounded-3xl border-4 border-white object-cover shadow-2xl opacity-95"
              style={{ borderColor: defender.color }}
            />
          ) : (
            <div className="pointer-events-none absolute right-3 top-14 flex h-36 w-36 items-center justify-center rounded-3xl border-4 border-amber-300 bg-purple-950/90 text-6xl shadow-2xl">
              👑
            </div>
          )}

          {/* Top Broadcast Skewed Battle HUD Bars */}
          <div className="absolute inset-x-4 top-3 z-20 flex items-start justify-between gap-4">
            {/* Left Fighter Skewed Bar */}
            {activeAtk && atkSp && (
              <div className="n-skew flex-1 max-w-[350px] rounded-2xl border-3 border-white bg-slate-900/90 px-4 py-2.5 shadow-xl">
                <div className="n-unskew flex items-center justify-between text-white">
                  <span className="text-xl font-black">{atkSp.name}</span>
                  <span className="flex items-center gap-2 text-sm font-black text-amber-300">
                    <span>CP {calcPokemonCP(activeAtk.mon, attacker.trainerId)}</span>
                    <span>Lv.{activeAtk.mon.level}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-700 border border-white/30">
                  <div
                    className="h-full bg-gradient-to-r from-lime-400 to-emerald-500 transition-all duration-200"
                    style={{ width: `${Math.round((activeAtk.hp / activeAtk.maxHp) * 100)}%` }}
                  />
                </div>
                <div className="n-unskew mt-1.5 flex items-center justify-between text-xs font-black">
                  <span className="flex items-center gap-1 text-yellow-300">
                    <EnergyIcon className="w-4 h-4" />
                    <span className="flex gap-0.5">
                      {[0, 1, 2, 3, 4].map((seg) => (
                        <span
                          key={seg}
                          className={`h-2.5 w-5 rounded-xs ${
                            activeAtk.charge >= (seg + 1) * 20 ? 'bg-yellow-300' : 'bg-slate-600'
                          }`}
                        />
                      ))}
                    </span>
                  </span>
                  <span className="text-white/95">
                    {activeAtk.hp}/{activeAtk.maxHp}
                  </span>
                </div>
              </div>
            )}

            {/* Center Mode Tag + Speed + SKIP + Gym Shield */}
            <div className="flex flex-col items-center gap-1.5">
              {context.mode === 'clash' && (
                <div className="rounded-full border-2 border-white bg-gradient-to-r from-amber-500 to-rose-600 px-4 py-0.5 text-sm font-black text-white shadow">
                  ⚔️ 狹路相逢 1v1！
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                  className="n-btn rounded-xl bg-amber-400 px-3.5 py-1.5 text-sm font-black text-slate-900 cursor-pointer"
                >
                  {speed === 2 ? '2×' : '1×'}
                </button>
                <button
                  onClick={handleSkip}
                  disabled={Boolean(finished)}
                  className="n-btn rounded-xl bg-slate-900 px-4 py-1.5 text-sm font-black text-white cursor-pointer"
                >
                  SKIP ▶▶
                </button>
              </div>
              {context.mode === 'siege' && (
                <div className="flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-slate-900/90 px-3.5 py-1 text-sm font-black text-amber-300 shadow">
                  <ShieldIcon className="w-4 h-4" />
                  <div className="h-3 w-24 overflow-hidden rounded-full bg-slate-700">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all"
                      style={{ width: `${Math.round((shield / maxShield) * 100)}%` }}
                    />
                  </div>
                  <span>{shield}</span>
                </div>
              )}
            </div>

            {/* Right Fighter Skewed Bar */}
            {activeDef && defSp && (
              <div className="n-skew flex-1 max-w-[350px] rounded-2xl border-3 border-white bg-slate-900/90 px-4 py-2.5 shadow-xl">
                <div className="n-unskew flex items-center justify-between text-white">
                  <span className="text-xl font-black">{defSp.name}</span>
                  <span className="flex items-center gap-2 text-sm font-black text-rose-300">
                    <span>CP {calcPokemonCP(activeDef.mon, defender?.trainerId)}</span>
                    <span>Lv.{activeDef.mon.level}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-700 border border-white/30">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-red-500 transition-all duration-200"
                    style={{ width: `${Math.round((activeDef.hp / activeDef.maxHp) * 100)}%` }}
                  />
                </div>
                <div className="n-unskew mt-1.5 flex items-center justify-between text-xs font-black">
                  <span className="text-white/95">
                    {activeDef.hp}/{activeDef.maxHp}
                  </span>
                  <span className="flex gap-0.5">
                    {[0, 1, 2, 3, 4].map((seg) => (
                      <span
                        key={seg}
                        className={`h-2.5 w-5 rounded-xs ${
                          activeDef.charge >= (seg + 1) * 20 ? 'bg-purple-400' : 'bg-slate-600'
                        }`}
                      />
                    ))}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Glowing Team Medallions + Bond Ribbons under Trainers */}
          <div className="absolute left-4 top-[210px] z-10 flex flex-col gap-1.5">
            <div className="flex items-center gap-1 rounded-full border-2 border-white bg-white/90 px-2 py-1 shadow-lg">
              {atkTeam.map((f) => (
                <div
                  key={f.mon.uid}
                  className={`h-9 w-9 rounded-full border-2 p-0.5 ${
                    f.hp <= 0 ? 'opacity-30 grayscale border-slate-400' : 'border-amber-400 bg-amber-50'
                  }`}
                >
                  <img src={getPokemonArt(f.mon.speciesId)} alt="" className="h-full w-full object-contain" />
                </div>
              ))}
            </div>
            {atkBonds.activeBonds.slice(0, 3).map((b) => (
              <span
                key={b.bond.id}
                className="w-fit rounded-full border-2 border-white px-2.5 py-0.5 text-[11px] font-black text-white shadow"
                style={{ background: b.bond.color }}
              >
                {b.bond.icon} {b.bond.name}
              </span>
            ))}
          </div>

          <div className="absolute right-4 top-[210px] z-10 flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1 rounded-full border-2 border-white bg-white/90 px-2 py-1 shadow-lg">
              {defTeam.map((f) => (
                <div
                  key={f.mon.uid}
                  className={`h-9 w-9 rounded-full border-2 p-0.5 ${
                    f.hp <= 0 ? 'opacity-30 grayscale border-slate-400' : 'border-rose-400 bg-rose-50'
                  }`}
                >
                  <img src={getPokemonArt(f.mon.speciesId)} alt="" className="h-full w-full object-contain" />
                </div>
              ))}
            </div>
            {defBonds.activeBonds.slice(0, 3).map((b) => (
              <span
                key={b.bond.id}
                className="w-fit rounded-full border-2 border-white px-2.5 py-0.5 text-[11px] font-black text-white shadow"
                style={{ background: b.bond.color }}
              >
                {b.bond.icon} {b.bond.name}
              </span>
            ))}
          </div>

          {/* Dramatic Skewed Comic Move Cut-In Banner */}
          {banner && !finished && (
            <div
              key={`banner_${banner.id}`}
              className="animate-pop-banner absolute left-1/2 top-[24%] z-30 -translate-x-1/2"
            >
              <div
                className="n-skew rounded-2xl border-4 border-white px-7 py-2 shadow-[0_10px_25px_rgba(0,0,0,0.45)]"
                style={{ background: `linear-gradient(135deg, ${banner.color}, #f59e0b)` }}
              >
                <div className="n-unskew n-stroke text-2xl font-black tracking-wider text-white">
                  {banner.text}
                </div>
              </div>
              {banner.sub && (
                <div className="n-skew mx-auto -mt-2 w-fit rounded-lg border-2 border-white bg-slate-900 px-3 py-0.5 text-xs font-black text-yellow-300 shadow">
                  <span className="n-unskew block">{banner.sub}</span>
                </div>
              )}
            </div>
          )}

          {/* Elemental Energy Beam VFX Shooting Across Arena! */}
          {beam && (
            <div
              key={`beam_${beam.id}`}
              className={`pointer-events-none absolute left-[28%] right-[28%] bottom-[170px] z-20 h-7 rounded-full blur-[1px] ${
                beam.dir === 'right' ? 'animate-beam-right' : 'animate-beam-left'
              }`}
              style={{
                background: `linear-gradient(90deg, ${beam.color}, #ffffff, #fef08a)`,
                boxShadow: `0 0 28px ${beam.color}, 0 0 12px #ffffff`,
              }}
            />
          )}

          {/* Active Pokémon Center Arena Stage */}
          <div className="absolute inset-x-0 bottom-20 flex items-end justify-around px-16">
            {/* Left Fighter */}
            {activeAtk && atkSp && (
              <div className="relative flex flex-col items-center">
                {dmgPop && dmgPop.side === 'left' && (
                  <div
                    key={dmgPop.id}
                    className="animate-pop-banner n-stroke absolute -top-10 z-30 text-4xl font-black text-rose-400"
                  >
                    -{dmgPop.val}
                  </div>
                )}
                <div
                  className={`${lungeSide === 'left' ? 'animate-lunge-right' : ''} ${hitSide === 'left' ? 'animate-hit' : ''}`}
                >
                  <img
                    src={getPokemonArt(activeAtk.mon.speciesId)}
                    alt={atkSp.name}
                    className="h-52 w-52 object-contain drop-shadow-[0_18px_18px_rgba(0,0,0,0.5)]"
                  />
                </div>
              </div>
            )}

            {/* Right Fighter */}
            {activeDef && defSp && (
              <div className="relative flex flex-col items-center">
                {dmgPop && dmgPop.side === 'right' && (
                  <div
                    key={dmgPop.id}
                    className={`animate-pop-banner n-stroke absolute -top-10 z-30 text-4xl font-black ${
                      dmgPop.se ? 'text-yellow-300' : 'text-white'
                    }`}
                  >
                    -{dmgPop.val}
                  </div>
                )}
                <div
                  className={`${lungeSide === 'right' ? 'animate-lunge-left' : ''} ${hitSide === 'right' ? 'animate-hit' : ''}`}
                >
                  <img
                    src={getPokemonArt(activeDef.mon.speciesId)}
                    alt={defSp.name}
                    className="h-52 w-52 object-contain drop-shadow-[0_18px_18px_rgba(0,0,0,0.5)] -scale-x-100"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Tactile Glossy Pink-Gold CHEER Button */}
          {!finished && attacker.isHuman && (
            <button
              onClick={handleCheer}
              className="n-btn absolute bottom-5 right-6 z-30 flex items-center gap-2.5 rounded-3xl border-4 border-white bg-gradient-to-b from-pink-400 via-rose-500 to-rose-600 px-7 py-3 text-white shadow-2xl cursor-pointer"
            >
              <span className="text-3xl">💖</span>
              <div className="text-left leading-tight">
                <div className="n-stroke text-2xl font-black">CHEER! 加油</div>
                <div className="text-xs font-black text-yellow-200">⚡ +{cheerCount}</div>
              </div>
            </button>
          )}

          {/* Vivid Victory Confetti / Defeat Drop Stamp */}
          {finished && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 overflow-hidden">
              {finished === 'attacker' &&
                Array.from({ length: 20 }).map((_, i) => {
                  const cols = ['#FACC15', '#4ADE80', '#38BDF8', '#F472B6', '#FB923C'];
                  return (
                    <div
                      key={i}
                      className="confetti-drop absolute top-0 h-4 w-3 rounded-xs"
                      style={{
                        left: `${6 + (i * 4.7) % 88}%`,
                        background: cols[i % cols.length],
                        animationDelay: `${(i % 5) * 60}ms`,
                      }}
                    />
                  );
                })}
              <div
                className={`n-skew rounded-3xl border-4 border-white px-14 py-7 text-center shadow-2xl ${
                  finished === 'attacker'
                    ? 'animate-pop-banner bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                    : 'animate-defeat-drop bg-gradient-to-r from-slate-700 via-slate-800 to-slate-900'
                }`}
              >
                <div className="n-unskew text-5xl mb-1">
                  {finished === 'attacker' ? '🏆✨' : '💫💦'}
                </div>
                <div className="n-unskew n-stroke text-6xl font-black text-white">
                  {finished === 'attacker' ? '大獲全勝！' : '挑戰失敗…'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
