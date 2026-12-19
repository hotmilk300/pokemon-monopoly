import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { sfx } from '../engine/audio';
import { calcPokemonCP, calcStats, computeAttackDamage, evaluateBonds } from '../engine/gameLogic';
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

interface UnitRuntime {
  mon: OwnedPokemon;
  side: 'atk' | 'def';
  slot: number; // 0, 1, 2
  hp: number;
  maxHp: number;
  charge: number;
  cd: number;
  cdMax: number;
  sashUsed: boolean;
  lunging: boolean;
  hitFlash: boolean;
  lastDmg?: { val: number; se: boolean; id: number; heal?: boolean };
}

interface ProjectileFx {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  isUlt: boolean;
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

// Auto-Chess 5v5 Tactical Formation Coordinates (% within arena: 2 Frontline + 3 Backline!)
const ATK_SLOTS = [
  { x: 36, y: 44 }, // Front Top
  { x: 38, y: 74 }, // Front Bottom
  { x: 20, y: 38 }, // Back Top
  { x: 16, y: 59 }, // Back Mid
  { x: 22, y: 80 }, // Back Bottom
];
const DEF_SLOTS = [
  { x: 63, y: 44 }, // Front Top
  { x: 61, y: 74 }, // Front Bottom
  { x: 79, y: 38 }, // Back Top
  { x: 84, y: 59 }, // Back Mid
  { x: 77, y: 80 }, // Back Bottom
];

export const BattleModal: React.FC<BattleModalProps> = ({
  context,
  attacker,
  defender,
  defaultSpeed,
  onComplete,
}) => {
  const isAutoChess = context.mode === 'team' || context.mode === 'siege' || context.mode === 'boss';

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

  // Apply Lance / Siege Horn Shield Pierce at battle start!
  const initialShield = useMemo(() => {
    const raw = context.gymShieldBefore ?? 0;
    const pierce = attacker.nextBattleBuff?.shieldPierce ?? 0;
    return Math.max(0, Math.round(raw * (1 - pierce)));
  }, [context.gymShieldBefore, attacker.nextBattleBuff?.shieldPierce]);

  const makeUnit = (mon: OwnedPokemon, side: 'atk' | 'def', slot: number): UnitRuntime => {
    const tId = side === 'atk' ? attacker.trainerId : defender?.trainerId;
    const stats = calcStats(mon, tId);
    const cdMax = Math.max(4, Math.round(12 - stats.spd / 20));
    // Ash passive: starts battle with 50 energy charge (fires Ult 1 cycle faster!)
    const startCharge = tId === 'ash' ? 50 : side === 'atk' ? 25 : 20;
    return {
      mon,
      side,
      slot,
      hp: Math.max(18, mon.hp),
      maxHp: mon.maxHp,
      charge: startCharge,
      cd: Math.max(1, (slot % 3) * 2 + (side === 'atk' ? 1 : 2)),
      cdMax,
      sashUsed: false,
      lunging: false,
      hitFlash: false,
    };
  };

  const [atkUnits, setAtkUnits] = useState<UnitRuntime[]>(() =>
    atkMons.map((m, i) => makeUnit(m, 'atk', i)),
  );
  const [defUnits, setDefUnits] = useState<UnitRuntime[]>(() =>
    defMons.map((m, i) => makeUnit(m, 'def', i)),
  );
  const [shield, setShield] = useState(initialShield);
  const maxShield = Math.max(1, context.gymShieldBefore ?? 1);
  const [speed, setSpeed] = useState<1 | 2>(defaultSpeed);
  const [cheerCount, setCheerCount] = useState(0);
  const [projectiles, setProjectiles] = useState<ProjectileFx[]>([]);
  const [arenaShake, setArenaShake] = useState(false);
  const [ultBanner, setUltBanner] = useState<{ text: string; color: string; id: number } | null>(null);
  const [finished, setFinished] = useState<'attacker' | 'defender' | null>(null);

  const fxSeqRef = useRef(1);
  const stateRef = useRef({
    atkUnits: atkMons.map((m, i) => makeUnit(m, 'atk', i)),
    defUnits: defMons.map((m, i) => makeUnit(m, 'def', i)),
    shield: initialShield,
    tick: 0,
    done: false,
  });

  // Battle BGM lifecycle
  useEffect(() => {
    sfx.setBgm('battle');
    return () => {
      sfx.setBgm('map');
    };
  }, []);

  const gymDefMult =
    context.mode === 'siege' || context.mode === 'team'
      ? context.gymLevel === 3
        ? 1.32
        : context.gymLevel === 2
          ? 1.2
          : 1.1
      : 1.0;
  const dojoAtkMult = context.gymSpec === 'dojo' ? 1.18 : 1.0;
  const lanceSiegeBonus =
    attacker.trainerId === 'lance' && (context.mode === 'siege' || context.mode === 'team')
      ? 0.15
      : 0;
  const atkBuffDmg = 1 + (attacker.nextBattleBuff?.dmgBonus || 0) + lanceSiegeBonus;
  const atkBuffCrit = attacker.nextBattleBuff?.critBonus || 0;

  const finishBattle = (winner: 'attacker' | 'defender') => {
    if (stateRef.current.done) return;
    stateRef.current.done = true;
    setFinished(winner);
    if (winner === 'attacker') sfx.playFanfare();
    else sfx.playDefeat();

    const attackerHpMap: Record<string, number> = {};
    stateRef.current.atkUnits.forEach((u) => {
      if (!u.mon.isClone) attackerHpMap[u.mon.uid] = Math.max(0, Math.round(u.hp));
    });
    const defenderHpMap: Record<string, number> = {};
    stateRef.current.defUnits.forEach((u) => {
      if (!u.mon.isClone) defenderHpMap[u.mon.uid] = Math.max(0, Math.round(u.hp));
    });

    window.setTimeout(() => {
      onComplete({
        attackerWon: winner === 'attacker',
        remainingShield: Math.max(0, Math.round(stateRef.current.shield)),
        attackerHpMap,
        defenderHpMap,
      });
    }, 1350);
  };

  // Real-time Simultaneous Auto-Chess & 1v1 Combat Tick!
  useEffect(() => {
    const tickMs = speed === 2 ? 120 : 210;
    const timer = window.setInterval(() => {
      const st = stateRef.current;
      if (st.done) return;
      st.tick += 1;

      const aliveAtk = st.atkUnits.filter((u) => u.hp > 0);
      const aliveDef = st.defUnits.filter((u) => u.hp > 0);
      if (aliveAtk.length === 0) {
        finishBattle('defender');
        return;
      }
      if (aliveDef.length === 0 && (context.mode !== 'siege' || st.shield <= 0)) {
        finishBattle('attacker');
        return;
      }

      // Reset transient anims
      st.atkUnits.forEach((u) => {
        u.lunging = false;
        u.hitFlash = false;
      });
      st.defUnits.forEach((u) => {
        u.lunging = false;
        u.hitFlash = false;
      });

      const newProjs: ProjectileFx[] = [];

      // Periodic Hotspring Gym Heal (+8% HP every 12 ticks) & Leftovers equipment (+6% HP every 10 ticks)
      if (context.gymSpec === 'hotspring' && st.tick % 12 === 0) {
        for (const d of aliveDef) {
          const heal = Math.max(8, Math.round(d.maxHp * 0.08));
          d.hp = Math.min(d.maxHp, d.hp + heal);
          d.lastDmg = { val: heal, se: false, heal: true, id: fxSeqRef.current++ };
        }
      }
      if (st.tick % 10 === 0) {
        for (const u of [...aliveAtk, ...aliveDef]) {
          if (u.mon.equippedItem === 'leftovers') {
            const heal = Math.max(6, Math.round(u.maxHp * 0.06));
            u.hp = Math.min(u.maxHp, u.hp + heal);
            u.lastDmg = { val: heal, se: false, heal: true, id: fxSeqRef.current++ };
          }
        }
      }

      // Advance cooldowns & fire simultaneous attacks!
      const allFighters = isAutoChess
        ? [...aliveAtk, ...aliveDef]
        : [aliveAtk[0], aliveDef[0]].filter(Boolean);

      for (const actor of allFighters) {
        if (actor.hp <= 0) continue;
        actor.cd -= 1;
        if (actor.cd > 0) continue;
        actor.cd = actor.cdMax;

        const enemies = actor.side === 'atk'
          ? st.defUnits.filter((u) => u.hp > 0)
          : st.atkUnits.filter((u) => u.hp > 0);
        const target = enemies[0]; // Focus frontline first!
        const asp = POKEMON_BY_ID[actor.mon.speciesId];
        const typeColor = TYPE_META[asp.type].color;
        const isUlt = actor.charge >= 100;

        actor.lunging = true;
        if (isUlt) {
          actor.charge = 0;
          const moves = MOVE_NAMES[asp.type] || MOVE_NAMES.normal;
          setUltBanner({ text: `${asp.name}・${moves[0]}`, color: typeColor, id: fxSeqRef.current++ });
          setArenaShake(true);
          sfx.playUltimate();
          window.setTimeout(() => setArenaShake(false), 260);
        } else {
          actor.charge = Math.min(100, actor.charge + 30);
        }

        if (actor.side === 'atk') {
          // Attack Gym Shield first in Siege!
          if (context.mode === 'siege' && st.shield > 0) {
            const shieldDmg = Math.round((isUlt ? 55 : 26) * (1 + atkBonds.totalAtkBonus) * atkBuffDmg);
            st.shield = Math.max(0, st.shield - shieldDmg);
            setShield(st.shield);
          }
          if (target) {
            const rawHit = computeAttackDamage(
              actor.mon,
              target.mon,
              attacker.trainerId,
              defender ? defender.trainerId : 'boss',
              atkBonds.totalAtkBonus + (attacker.trainerId === 'red' ? Math.min(0.15, attacker.winStreak * 0.05) : 0),
              defBonds.totalDefBonus,
              isUlt,
              { atkDmgMult: atkBuffDmg, critBonus: atkBuffCrit, defMult: gymDefMult },
            );
            // Active Gym Energy Shield absorbs 35% of damage!
            const finalDmg =
              context.mode === 'siege' && st.shield > 0
                ? Math.max(5, Math.round(rawHit.dmg * 0.65))
                : rawHit.dmg;
            let nextHp = target.hp - finalDmg;
            // Focus Sash saves from lethal hit once!
            if (nextHp <= 0 && target.mon.equippedItem === 'focusSash' && !target.sashUsed) {
              target.sashUsed = true;
              nextHp = 1;
            }
            target.hp = Math.max(0, nextHp);
            target.hitFlash = true;
            target.lastDmg = { val: finalDmg, se: rawHit.superEffective, id: fxSeqRef.current++ };
            sfx.playHit(rawHit.superEffective);

            const from = isAutoChess ? ATK_SLOTS[actor.slot % 5] : { x: 28, y: 65 };
            const to = isAutoChess ? DEF_SLOTS[target.slot % 5] : { x: 72, y: 65 };
            newProjs.push({
              id: fxSeqRef.current++,
              fromX: from.x,
              fromY: from.y,
              toX: to.x,
              toY: to.y,
              color: typeColor,
              isUlt,
            });
          }
        } else if (target) {
          const rawHit = computeAttackDamage(
            actor.mon,
            target.mon,
            defender ? defender.trainerId : 'boss',
            attacker.trainerId,
            defBonds.totalAtkBonus,
            atkBonds.totalDefBonus,
            isUlt,
            { atkDmgMult: dojoAtkMult },
          );
          let nextHp = target.hp - rawHit.dmg;
          if (nextHp <= 0 && target.mon.equippedItem === 'focusSash' && !target.sashUsed) {
            target.sashUsed = true;
            nextHp = 1;
          }
          target.hp = Math.max(0, nextHp);
          target.hitFlash = true;
          target.lastDmg = { val: rawHit.dmg, se: rawHit.superEffective, id: fxSeqRef.current++ };
          sfx.playHit(rawHit.superEffective);

          const from = isAutoChess ? DEF_SLOTS[actor.slot % 5] : { x: 72, y: 65 };
          const to = isAutoChess ? ATK_SLOTS[target.slot % 5] : { x: 28, y: 65 };
          newProjs.push({
            id: fxSeqRef.current++,
            fromX: from.x,
            fromY: from.y,
            toX: to.x,
            toY: to.y,
            color: typeColor,
            isUlt,
          });
        }
      }

      if (newProjs.length > 0) {
        setProjectiles(newProjs);
        window.setTimeout(() => setProjectiles([]), 190);
      }

      setAtkUnits([...st.atkUnits]);
      setDefUnits([...st.defUnits]);

      if (!st.atkUnits.some((u) => u.hp > 0)) finishBattle('defender');
      else if (!st.defUnits.some((u) => u.hp > 0) && (context.mode !== 'siege' || st.shield <= 0)) {
        finishBattle('attacker');
      }
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [
    speed,
    isAutoChess,
    attacker.trainerId,
    attacker.winStreak,
    defender,
    atkBonds,
    defBonds,
    context.mode,
    context.gymSpec,
    gymDefMult,
    dojoAtkMult,
    atkBuffDmg,
    atkBuffCrit,
  ]);

  const handleCheer = () => {
    if (finished) return;
    sfx.playCheer();
    setCheerCount((c) => c + 1);
    const boost = attacker.trainerId === 'ash' ? 28 : 18;
    stateRef.current.atkUnits.forEach((u) => {
      if (u.hp > 0) u.charge = Math.min(100, u.charge + boost);
    });
    setAtkUnits([...stateRef.current.atkUnits]);
  };

  const handleSkip = () => {
    const st = stateRef.current;
    if (st.done) return;
    let safety = 0;
    while (safety < 120) {
      safety++;
      const a = st.atkUnits.find((u) => u.hp > 0);
      const d = st.defUnits.find((u) => u.hp > 0);
      if (!a) {
        finishBattle('defender');
        return;
      }
      if (!d && (context.mode !== 'siege' || st.shield <= 0)) {
        finishBattle('attacker');
        return;
      }
      if (context.mode === 'siege' && st.shield > 0) {
        st.shield = Math.max(0, st.shield - 34);
      }
      if (d) {
        const hit = computeAttackDamage(
          a.mon,
          d.mon,
          attacker.trainerId,
          defender ? defender.trainerId : 'boss',
          atkBonds.totalAtkBonus,
          defBonds.totalDefBonus,
          safety % 3 === 0,
          { atkDmgMult: atkBuffDmg, critBonus: atkBuffCrit, defMult: gymDefMult },
        );
        const finalDmg = context.mode === 'siege' && st.shield > 0 ? Math.round(hit.dmg * 0.65) : hit.dmg;
        d.hp = Math.max(0, d.hp - finalDmg);
      }
      const d2 = st.defUnits.find((u) => u.hp > 0);
      if (!d2 && (context.mode !== 'siege' || st.shield <= 0)) {
        finishBattle('attacker');
        return;
      }
      if (d2) {
        const ret = computeAttackDamage(
          d2.mon,
          a.mon,
          defender ? defender.trainerId : 'boss',
          attacker.trainerId,
          defBonds.totalAtkBonus,
          atkBonds.totalDefBonus,
          safety % 3 === 0,
          { atkDmgMult: dojoAtkMult },
        );
        a.hp = Math.max(0, a.hp - ret.dmg);
      }
    }
    finishBattle(st.atkUnits.some((u) => u.hp > 0) ? 'attacker' : 'defender');
  };

  const renderChessUnit = (u: UnitRuntime) => {
    const sp = POKEMON_BY_ID[u.mon.speciesId];
    const pos = u.side === 'atk' ? ATK_SLOTS[u.slot % 5] : DEF_SLOTS[u.slot % 5];
    const dead = u.hp <= 0;
    const isDef = u.side === 'def';
    const bigTeam = atkUnits.length >= 4 || defUnits.length >= 4;
    return (
      <div
        key={u.mon.uid}
        className={`absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150 ${
          dead ? 'opacity-20 grayscale scale-75' : ''
        }`}
        style={{ left: `${pos.x}%`, top: `${pos.y}%`, zIndex: Math.round(pos.y) }}
      >
        {/* Unit Floating HP & Charge Bars */}
        {!dead && (
          <div className="mb-0.5 flex flex-col items-center">
            {u.lastDmg && (
              <div
                key={`dmg_${u.lastDmg.id}`}
                className={`animate-pop-banner n-stroke text-xl font-black leading-none ${
                  u.lastDmg.heal
                    ? 'text-emerald-300'
                    : u.lastDmg.se
                      ? 'text-yellow-300'
                      : 'text-white'
                }`}
              >
                {u.lastDmg.heal ? `+${u.lastDmg.val}` : `-${u.lastDmg.val}`}
              </div>
            )}
            <div className="w-20 rounded-full border-2 border-slate-900 bg-slate-900/90 p-0.5 shadow">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700">
                <div
                  className={`h-full transition-all duration-150 ${
                    isDef ? 'bg-gradient-to-r from-rose-500 to-red-400' : 'bg-gradient-to-r from-lime-400 to-emerald-500'
                  }`}
                  style={{ width: `${Math.round((u.hp / u.maxHp) * 100)}%` }}
                />
              </div>
              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
                <div
                  className="h-full bg-amber-300 transition-all duration-150"
                  style={{ width: `${u.charge}%` }}
                />
              </div>
            </div>
            <div className="mt-0.5 flex items-center gap-1 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-black text-white">
              <span>{sp.name}</span>
              {u.mon.isClone && <span className="text-cyan-300">分身60%</span>}
            </div>
          </div>
        )}

        {/* Animated Sprite (Hologram Cyan Filter if 60% Clone!) */}
        <div
          className={`${
            u.lunging ? (isDef ? 'animate-lunge-left' : 'animate-lunge-right') : ''
          } ${u.hitFlash ? 'animate-hit' : ''}`}
        >
          <img
            src={getPokemonArt(u.mon.speciesId)}
            alt={sp.name}
            className={`${bigTeam ? 'h-24 w-24' : 'h-30 w-30'} object-contain drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)] ${
              isDef ? '-scale-x-100' : ''
            } ${u.mon.isClone ? 'hologram-clone' : ''}`}
          />
        </div>
      </div>
    );
  };

  const activeAtk = atkUnits.find((u) => u.hp > 0) || atkUnits[0];
  const activeDef = defUnits.find((u) => u.hp > 0) || defUnits[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-xs">
      <div
        className={`relative w-full max-w-5xl overflow-hidden rounded-3xl border-4 border-slate-900 shadow-[10px_10px_0_#0f172a] ${
          arenaShake ? 'animate-arena-shake' : ''
        }`}
      >
        <div
          className="relative h-[560px] w-full bg-cover bg-center overflow-hidden"
          style={{
            backgroundImage: `url('./assets/bg/${
              isAutoChess ? 'arena-autochess.jpg' : 'arena-grass.webp'
            }')`,
          }}
        >
          {/* Top Manga Speedline Trainer Cut-Ins */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-2.5 rounded-2xl border-4 border-slate-900 bg-white/95 pr-4 pl-1.5 py-1.5 shadow-[4px_4px_0_#0f172a]">
            <img
              src={TRAINER_BY_ID[attacker.trainerId].portrait}
              alt={attacker.name}
              className="h-14 w-14 rounded-xl border-3 object-cover"
              style={{ borderColor: attacker.color }}
            />
            <div>
              <div className="text-base font-black text-slate-900">{attacker.name}</div>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {atkBonds.activeBonds.slice(0, 2).map((b) => (
                  <span
                    key={b.bond.id}
                    className="rounded-full px-2 py-0.5 text-[10px] font-black text-white"
                    style={{ background: b.bond.color }}
                  >
                    {b.bond.icon} {b.bond.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="absolute right-3 top-3 z-20 flex items-center gap-2.5 rounded-2xl border-4 border-slate-900 bg-white/95 pl-4 pr-1.5 py-1.5 shadow-[4px_4px_0_#0f172a]">
            <div className="text-right">
              <div className="text-base font-black text-slate-900">
                {defender ? defender.name : '👑 終極魔王'}
              </div>
              <div className="flex flex-wrap justify-end gap-1 mt-0.5">
                {context.gymLevel && isAutoChess && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">
                    🏟️ Lv.{context.gymLevel} 防+{Math.round((gymDefMult - 1) * 100)}%
                  </span>
                )}
                {context.gymSpec === 'dojo' && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white">
                    🏋️ 攻+18%
                  </span>
                )}
                {context.gymSpec === 'hotspring' && (
                  <span className="rounded-full bg-pink-500 px-2 py-0.5 text-[10px] font-black text-white">
                    ♨️ 持續回血
                  </span>
                )}
              </div>
            </div>
            {defender ? (
              <img
                src={TRAINER_BY_ID[defender.trainerId].portrait}
                alt={defender.name}
                className="h-14 w-14 rounded-xl border-3 object-cover"
                style={{ borderColor: defender.color }}
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border-3 border-amber-400 bg-purple-950 text-3xl">
                👑
              </div>
            )}
          </div>

          {/* Top-Center Mode Badge + Speed + SKIP + Siege Shield Bar */}
          <div className="absolute left-1/2 top-3 z-20 -translate-x-1/2 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2">
              <span className="rounded-full border-3 border-slate-900 bg-amber-400 px-3.5 py-1 text-sm font-black text-slate-950 shadow">
                {context.mode === 'siege'
                  ? '🏰 5v5 自走棋攻館'
                  : context.mode === 'team'
                    ? '⚡ 5v5 自走棋團戰'
                    : context.mode === 'boss'
                      ? '👑 終極魔王戰'
                      : context.mode === 'clash'
                        ? '⚔️ 狹路相逢 1v1'
                        : '⚔️ 單挑 1v1'}
              </span>
              <button
                onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                className="n-btn rounded-xl bg-white px-3 py-1 text-sm font-black text-slate-900 cursor-pointer"
              >
                {speed === 2 ? '2×' : '1×'}
              </button>
              <button
                onClick={handleSkip}
                disabled={Boolean(finished)}
                className="n-btn rounded-xl bg-slate-900 px-3.5 py-1 text-sm font-black text-white cursor-pointer"
              >
                SKIP ▶▶
              </button>
            </div>

            {context.mode === 'siege' && (
              <div className="flex items-center gap-2 rounded-full border-3 border-slate-900 bg-sky-950/95 px-4 py-1 text-sm font-black text-cyan-300 shadow-xl">
                <ShieldIcon className="w-5 h-5" />
                <span>道館護盾</span>
                <div className="h-3.5 w-32 overflow-hidden rounded-full border border-cyan-300 bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-all duration-150"
                    style={{ width: `${Math.round((shield / maxShield) * 100)}%` }}
                  />
                </div>
                <span>{shield}</span>
              </div>
            )}
          </div>

          {/* Dramatic Comic Ultimate Cut-In Banner */}
          {ultBanner && !finished && (
            <div
              key={`ult_${ultBanner.id}`}
              className="animate-pop-banner pointer-events-none absolute left-1/2 top-[19%] z-30 -translate-x-1/2"
            >
              <div
                className="n-skew rounded-2xl border-4 border-slate-900 px-7 py-1.5 shadow-[5px_5px_0_#0f172a]"
                style={{ background: `linear-gradient(135deg, ${ultBanner.color}, #f59e0b)` }}
              >
                <div className="n-unskew n-stroke text-2xl font-black text-white whitespace-nowrap">
                  {ultBanner.text}
                </div>
              </div>
            </div>
          )}

          {/* Glowing Hexagonal Gym Energy Shield Wall on Right Side during Siege! */}
          {isAutoChess && context.mode === 'siege' && shield > 0 && (
            <div
              className="pointer-events-none absolute top-[26%] bottom-[12%] left-[52%] z-20 w-7 rounded-full border-4 border-cyan-200 bg-cyan-400/35 shadow-[0_0_32px_#22d3ee]"
              style={{ opacity: Math.max(0.3, shield / maxShield) }}
            />
          )}

          {/* Simultaneous Auto-Chess SVG Laser / Projectile Layer */}
          <svg className="pointer-events-none absolute inset-0 z-25 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {projectiles.map((p) => (
              <line
                key={`proj_${p.id}`}
                x1={p.fromX}
                y1={p.fromY}
                x2={p.toX}
                y2={p.toY}
                stroke={p.color}
                strokeWidth={p.isUlt ? 2.6 : 1.3}
                strokeLinecap="round"
                opacity="0.92"
              />
            ))}
          </svg>

          {/* ===== STAGE CONTENT: 3v3 SIMULTANEOUS AUTO-CHESS vs 1v1 SHOWDOWN ===== */}
          {isAutoChess ? (
            <>
              {atkUnits.map((u) => renderChessUnit(u))}
              {defUnits.map((u) => renderChessUnit(u))}
            </>
          ) : (
            <div className="absolute inset-x-0 bottom-20 flex items-end justify-around px-16">
              {activeAtk && (() => {
                const sp = POKEMON_BY_ID[activeAtk.mon.speciesId];
                return (
                  <div className="relative flex flex-col items-center">
                    {activeAtk.lastDmg && (
                      <div
                        key={`d1_${activeAtk.lastDmg.id}`}
                        className="animate-pop-banner n-stroke absolute -top-12 z-30 text-4xl font-black text-rose-400"
                      >
                        -{activeAtk.lastDmg.val}
                      </div>
                    )}
                    <div className="mb-2 w-48 rounded-2xl border-3 border-slate-900 bg-slate-900/90 px-3 py-1.5 text-white">
                      <div className="flex justify-between text-sm font-black">
                        <span>{sp.name}</span>
                        <span className="text-amber-300">CP {calcPokemonCP(activeAtk.mon, attacker.trainerId)}</span>
                      </div>
                      <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full bg-emerald-400 transition-all"
                          style={{ width: `${Math.round((activeAtk.hp / activeAtk.maxHp) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className={`${activeAtk.lunging ? 'animate-lunge-right' : ''} ${activeAtk.hitFlash ? 'animate-hit' : ''}`}>
                      <img src={getPokemonArt(activeAtk.mon.speciesId)} alt={sp.name} className="h-52 w-52 object-contain drop-shadow-2xl" />
                    </div>
                  </div>
                );
              })()}

              {activeDef && (() => {
                const sp = POKEMON_BY_ID[activeDef.mon.speciesId];
                return (
                  <div className="relative flex flex-col items-center">
                    {activeDef.lastDmg && (
                      <div
                        key={`d2_${activeDef.lastDmg.id}`}
                        className={`animate-pop-banner n-stroke absolute -top-12 z-30 text-4xl font-black ${
                          activeDef.lastDmg.se ? 'text-yellow-300' : 'text-white'
                        }`}
                      >
                        -{activeDef.lastDmg.val}
                      </div>
                    )}
                    <div className="mb-2 w-48 rounded-2xl border-3 border-slate-900 bg-slate-900/90 px-3 py-1.5 text-white">
                      <div className="flex justify-between text-sm font-black">
                        <span>{sp.name}{activeDef.mon.isClone ? '(分身)' : ''}</span>
                        <span className="text-rose-300">CP {calcPokemonCP(activeDef.mon, defender?.trainerId)}</span>
                      </div>
                      <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{ width: `${Math.round((activeDef.hp / activeDef.maxHp) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className={`${activeDef.lunging ? 'animate-lunge-left' : ''} ${activeDef.hitFlash ? 'animate-hit' : ''}`}>
                      <img
                        src={getPokemonArt(activeDef.mon.speciesId)}
                        alt={sp.name}
                        className={`h-52 w-52 object-contain drop-shadow-2xl -scale-x-100 ${
                          activeDef.mon.isClone ? 'hologram-clone' : ''
                        }`}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Properly Positioned Bottom-Right CHEER! Button (Fixed Bug!) */}
          {!finished && attacker.isHuman && (
            <button
              onClick={handleCheer}
              className="n-btn absolute bottom-4 right-5 z-30 flex items-center gap-2.5 rounded-3xl border-4 border-slate-900 bg-gradient-to-b from-pink-400 via-rose-500 to-rose-600 px-6 py-2.5 text-white shadow-2xl cursor-pointer"
            >
              <span className="text-3xl">💖</span>
              <div className="text-left leading-tight">
                <div className="n-stroke text-2xl font-black">CHEER! 加油</div>
                <div className="flex items-center gap-1 text-xs font-black text-yellow-200">
                  <EnergyIcon className="w-3.5 h-3.5" /> +{cheerCount}
                </div>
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
                      key={`conf_${i}`}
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
                className={`n-skew rounded-3xl border-4 border-slate-900 px-14 py-7 text-center shadow-[8px_8px_0_#0f172a] ${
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
