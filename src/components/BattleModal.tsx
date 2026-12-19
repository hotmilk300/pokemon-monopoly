import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getPokemonArt, POKEMON_BY_ID, TYPE_META } from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { getCachedImage } from '../engine/assetPreloader';
import { sfx } from '../engine/audio';
import { calcStats, computeAttackDamage, evaluateBonds } from '../engine/gameLogic';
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

interface ChessUnit {
  uid: string;
  mon: OwnedPokemon;
  side: 'atk' | 'def';
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  maxHp: number;
  charge: number;
  range: number;
  moveSpeed: number;
  atkInterval: number; // seconds
  atkTimer: number;
  sashUsed: boolean;
  hitFlash: number; // seconds
  lungeX: number;
  lungeY: number;
  walkPhase: number;
  scalePop: number;
  facing: 1 | -1;
}

interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetUid: string;
  color: string;
  isUlt: boolean;
  progress: number; // 0..1
  speed: number;
  onHit: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatNum {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  big: boolean;
}

const ARENA_W = 1080;
const ARENA_H = 560;

const RANGED_TYPES = new Set(['elec', 'psychic', 'fire', 'water', 'dragon', 'poison']);

const MOVE_NAMES: Record<string, string[]> = {
  grass: ['飛葉快刀！', '日光束！'],
  fire: ['噴射火焰！', '大字爆炎！'],
  water: ['水砲衝擊！', '急凍光束！'],
  elec: ['十萬伏特！', '打雷風暴！'],
  psychic: ['精神強念！', '念力爆破！'],
  fight: ['爆裂拳！', '近身衝擊！'],
  rock: ['岩崩重擊！', '地震衝擊！'],
  poison: ['暗影球！', '污泥炸彈！'],
  dragon: ['龍星群！', '龍之波動！'],
  normal: ['破壞光線！', '泰山壓頂！'],
};

// Initial 2.5D isometric formation coordinates (2 Frontline + 3 Backline)
const ATK_SPAWNS = [
  { x: 350, y: 270 },
  { x: 375, y: 405 },
  { x: 205, y: 235 },
  { x: 175, y: 345 },
  { x: 225, y: 445 },
];
const DEF_SPAWNS = [
  { x: 725, y: 270 },
  { x: 700, y: 405 },
  { x: 870, y: 235 },
  { x: 900, y: 345 },
  { x: 850, y: 445 },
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

  const initialShield = useMemo(() => {
    const raw = context.gymShieldBefore ?? 0;
    const pierce = attacker.nextBattleBuff?.shieldPierce ?? 0;
    return Math.max(0, Math.round(raw * (1 - pierce)));
  }, [context.gymShieldBefore, attacker.nextBattleBuff?.shieldPierce]);

  const maxShield = Math.max(1, context.gymShieldBefore ?? 1);
  const [shieldUi, setShieldUi] = useState(initialShield);
  const [speed, setSpeed] = useState<1 | 2>(defaultSpeed);
  const speedRef = useRef<1 | 2>(defaultSpeed);
  speedRef.current = speed;

  const [cheerCount, setCheerCount] = useState(0);
  const [ultBanner, setUltBanner] = useState<{ text: string; color: string; id: number } | null>(null);
  const [finished, setFinished] = useState<'attacker' | 'defender' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxSeqRef = useRef(1);

  const gymDefMult =
    context.mode === 'siege' || context.mode === 'team'
      ? context.gymLevel === 3
        ? 1.38
        : context.gymLevel === 2
          ? 1.25
          : 1.15
      : 1.0;
  const dojoAtkMult = context.gymSpec === 'dojo' ? 1.18 : 1.0;
  const lanceSiegeBonus =
    (attacker.trainerId === 'lance' || attacker.trainerId === 'clair') && (context.mode === 'siege' || context.mode === 'team')
      ? 0.15
      : 0;
  const atkBuffDmg = 1 + (attacker.nextBattleBuff?.dmgBonus || 0) + lanceSiegeBonus;
  const atkBuffCrit = attacker.nextBattleBuff?.critBonus || 0;

  // Build live 2.5D TFT combat units
  const createUnit = (mon: OwnedPokemon, side: 'atk' | 'def', idx: number): ChessUnit => {
    const sp = POKEMON_BY_ID[mon.speciesId];
    const tId = side === 'atk' ? attacker.trainerId : defender?.trainerId;
    const stats = calcStats(mon, tId);
    const isRanged = RANGED_TYPES.has(sp.type);
    const spawn = isAutoChess
      ? side === 'atk'
        ? ATK_SPAWNS[idx % 5]
        : DEF_SPAWNS[idx % 5]
      : side === 'atk'
        ? { x: 310, y: 365 }
        : { x: 770, y: 365 };
    const startCharge = tId === 'ash' ? 50 : side === 'atk' ? 25 : 20;
    return {
      uid: mon.uid,
      mon,
      side,
      x: spawn.x,
      y: spawn.y,
      homeX: spawn.x,
      homeY: spawn.y,
      hp: Math.max(20, mon.hp),
      maxHp: mon.maxHp,
      charge: startCharge,
      range: isRanged ? 285 : 108,
      moveSpeed: isRanged ? 88 : 122,
      atkInterval: Math.max(0.75, 1.85 - stats.spd / 135),
      atkTimer: 0.25 + idx * 0.18,
      sashUsed: false,
      hitFlash: 0,
      lungeX: 0,
      lungeY: 0,
      walkPhase: idx * 1.3,
      scalePop: 1,
      facing: side === 'atk' ? 1 : -1,
    };
  };

  const simRef = useRef({
    units: [
      ...atkMons.map((m, i) => createUnit(m, 'atk', i)),
      ...defMons.map((m, i) => createUnit(m, 'def', i)),
    ],
    projs: [] as Projectile[],
    particles: [] as Particle[],
    floats: [] as FloatNum[],
    shield: initialShield,
    shieldPulse: 0,
    shake: 0,
    elapsed: 0,
    healAccum: 0,
    leftoversAccum: 0,
    done: false,
  });

  // Battle BGM lifecycle
  useEffect(() => {
    sfx.setBgm('battle');
    return () => {
      sfx.setBgm('map');
    };
  }, []);

  const finishBattle = (winner: 'attacker' | 'defender') => {
    const sim = simRef.current;
    if (sim.done) return;
    sim.done = true;
    setFinished(winner);
    if (winner === 'attacker') sfx.playFanfare();
    else sfx.playDefeat();

    const attackerHpMap: Record<string, number> = {};
    const defenderHpMap: Record<string, number> = {};
    for (const u of sim.units) {
      if (u.mon.isClone) continue;
      if (u.side === 'atk') attackerHpMap[u.uid] = Math.max(0, Math.round(u.hp));
      else defenderHpMap[u.uid] = Math.max(0, Math.round(u.hp));
    }

    window.setTimeout(() => {
      onComplete({
        attackerWon: winner === 'attacker',
        remainingShield: Math.max(0, Math.round(sim.shield)),
        attackerHpMap,
        defenderHpMap,
      });
    }, 1350);
  };

  // Main 60FPS TFT-Style Canvas Auto-Chess Loop!
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count = 12, speedScale = 1) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = (65 + Math.random() * 145) * speedScale;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 25,
          r: 3.5 + Math.random() * 4.5,
          color,
          life: 0.42 + Math.random() * 0.22,
          maxLife: 0.64,
        });
      }
    };

    const drawHex = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      fill: string,
      stroke: string,
    ) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + Math.cos(a) * rx;
        const py = cy + Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const dt = rawDt * speedRef.current;
      const sim = simRef.current;

      // ===== 1. UPDATE SIMULATION =====
      if (!sim.done) {
        sim.elapsed += dt;
        sim.healAccum += dt;
        sim.leftoversAccum += dt;
        sim.shake = Math.max(0, sim.shake - rawDt * 24);
        sim.shieldPulse = Math.max(0, sim.shieldPulse - rawDt * 3);

        const aliveAtk = sim.units.filter((u) => u.side === 'atk' && u.hp > 0);
        const aliveDef = sim.units.filter((u) => u.side === 'def' && u.hp > 0);

        if (aliveAtk.length === 0) {
          finishBattle('defender');
        } else if (aliveDef.length === 0 && (context.mode !== 'siege' || sim.shield <= 0)) {
          finishBattle('attacker');
        } else {
          // Periodic Hotspring Gym Heal (+8% HP every 2.5s)
          if (context.gymSpec === 'hotspring' && sim.healAccum >= 2.5) {
            sim.healAccum = 0;
            for (const d of aliveDef) {
              const heal = Math.max(8, Math.round(d.maxHp * 0.08));
              d.hp = Math.min(d.maxHp, d.hp + heal);
              sim.floats.push({ x: d.x, y: d.y - 65, text: `+${heal}`, color: '#4ADE80', life: 0.9, big: false });
              spawnBurst(d.x, d.y - 25, '#4ADE80', 7, 0.6);
            }
          }
          // Periodic Leftovers equipment (+6% HP every 2.1s)
          if (sim.leftoversAccum >= 2.1) {
            sim.leftoversAccum = 0;
            for (const u of [...aliveAtk, ...aliveDef]) {
              if (u.mon.equippedItem === 'leftovers') {
                const heal = Math.max(6, Math.round(u.maxHp * 0.06));
                u.hp = Math.min(u.maxHp, u.hp + heal);
                sim.floats.push({ x: u.x, y: u.y - 65, text: `+${heal}`, color: '#86EFAC', life: 0.85, big: false });
              }
            }
          }

          // Update each living unit (move smoothly toward nearest target + attack!)
          for (const u of sim.units) {
            if (u.hp <= 0) continue;
            u.hitFlash = Math.max(0, u.hitFlash - rawDt);
            u.lungeX *= 0.82;
            u.lungeY *= 0.82;
            u.scalePop += (1 - u.scalePop) * 0.15;

            const foes = u.side === 'atk' ? aliveDef : aliveAtk;
            let target: ChessUnit | null = null;
            let bestDist = Infinity;
            for (const f of foes) {
              const dist = Math.hypot(f.x - u.x, (f.y - u.y) * 1.35);
              if (dist < bestDist) {
                bestDist = dist;
                target = f;
              }
            }

            if (target) {
              u.facing = target.x >= u.x ? 1 : -1;
              if (bestDist > u.range) {
                // Smooth TFT-style marching toward target with soft separation!
                const dx = target.x - u.x;
                const dy = target.y - u.y;
                const len = Math.max(1, Math.hypot(dx, dy));
                let vx = (dx / len) * u.moveSpeed;
                let vy = (dy / len) * u.moveSpeed * 0.72;

                // Soft unit-to-unit repulsion so allies never stack on one pixel
                for (const other of sim.units) {
                  if (other.uid === u.uid || other.hp <= 0) continue;
                  const ox = u.x - other.x;
                  const oy = u.y - other.y;
                  const od = Math.hypot(ox, oy);
                  if (od > 1 && od < 64) {
                    const push = ((64 - od) / 64) * 95;
                    vx += (ox / od) * push;
                    vy += (oy / od) * push * 0.7;
                  }
                }
                u.x = Math.max(100, Math.min(ARENA_W - 100, u.x + vx * dt));
                u.y = Math.max(195, Math.min(ARENA_H - 72, u.y + vy * dt));
                u.walkPhase += dt * 13;
              } else {
                // In attack range -> tick attack cooldown!
                u.walkPhase += dt * 3;
                u.atkTimer -= dt;
                if (u.atkTimer <= 0) {
                  u.atkTimer = u.atkInterval;
                  const asp = POKEMON_BY_ID[u.mon.speciesId];
                  const tColor = TYPE_META[asp.type].color;
                  const isUlt = u.charge >= 100;

                  if (isUlt) {
                    u.charge = 0;
                    u.scalePop = 1.28;
                    const moves = MOVE_NAMES[asp.type] || MOVE_NAMES.normal;
                    setUltBanner({ text: `${asp.name}・${moves[0]}`, color: tColor, id: fxSeqRef.current++ });
                    sim.shake = 10;
                    sfx.playUltimate();
                  } else {
                    u.charge = Math.min(100, u.charge + 30);
                  }

                  // Lunge impulse
                  const ang = Math.atan2(target.y - u.y, target.x - u.x);
                  u.lungeX = Math.cos(ang) * (u.range < 140 ? 34 : 14);
                  u.lungeY = Math.sin(ang) * (u.range < 140 ? 22 : 8);

                  const capturedTarget = target;
                  const applyHit = () => {
                    if (sim.done) return;
                    if (u.side === 'atk' && context.mode === 'siege' && sim.shield > 0) {
                      const shHit = Math.round((isUlt ? 58 : 28) * (1 + atkBonds.totalAtkBonus) * atkBuffDmg);
                      const prevSh = sim.shield;
                      sim.shield = Math.max(0, sim.shield - shHit);
                      sim.shieldPulse = 1;
                      setShieldUi(sim.shield);
                      if (prevSh > 0 && sim.shield === 0) {
                        // Dramatic Shield Shatter Explosion!
                        sim.shake = 14;
                        spawnBurst(560, 320, '#38BDF8', 26, 1.5);
                        sfx.playUltimate();
                      }
                    }
                    if (capturedTarget.hp <= 0) return;

                    const hit =
                      u.side === 'atk'
                        ? computeAttackDamage(
                            u.mon,
                            capturedTarget.mon,
                            attacker.trainerId,
                            defender ? defender.trainerId : 'boss',
                            atkBonds.totalAtkBonus +
                              (attacker.trainerId === 'red' ? Math.min(0.15, attacker.winStreak * 0.05) : 0),
                            defBonds.totalDefBonus,
                            isUlt,
                            { atkDmgMult: atkBuffDmg, critBonus: atkBuffCrit, defMult: gymDefMult },
                          )
                        : computeAttackDamage(
                            u.mon,
                            capturedTarget.mon,
                            defender ? defender.trainerId : 'boss',
                            attacker.trainerId,
                            defBonds.totalAtkBonus,
                            atkBonds.totalDefBonus,
                            isUlt,
                            { atkDmgMult: dojoAtkMult },
                          );

                    const finalDmg =
                      u.side === 'atk' && context.mode === 'siege' && sim.shield > 0
                        ? Math.max(5, Math.round(hit.dmg * 0.65))
                        : hit.dmg;

                    let nextHp = capturedTarget.hp - finalDmg;
                    if (nextHp <= 0 && capturedTarget.mon.equippedItem === 'focusSash' && !capturedTarget.sashUsed) {
                      capturedTarget.sashUsed = true;
                      nextHp = 1;
                      sim.floats.push({
                        x: capturedTarget.x,
                        y: capturedTarget.y - 90,
                        text: '氣勢披帶！',
                        color: '#FDE047',
                        life: 1.0,
                        big: true,
                      });
                    }
                    capturedTarget.hp = Math.max(0, nextHp);
                    capturedTarget.hitFlash = 0.22;
                    capturedTarget.lungeX -= Math.cos(ang) * 18;
                    sfx.playHit(hit.superEffective);

                    spawnBurst(capturedTarget.x, capturedTarget.y - 28, tColor, isUlt ? 18 : 10, isUlt ? 1.35 : 0.9);
                    sim.floats.push({
                      x: capturedTarget.x + (Math.random() - 0.5) * 24,
                      y: capturedTarget.y - 68,
                      text: hit.crit ? `CRIT -${finalDmg}!` : `-${finalDmg}`,
                      color: hit.superEffective || hit.crit ? '#FDE047' : '#FFFFFF',
                      life: 0.85,
                      big: isUlt || hit.crit || hit.superEffective,
                    });
                  };

                  if (u.range > 140) {
                    // Launch animated projectile orb/bolt across battlefield!
                    sim.projs.push({
                      x: u.x,
                      y: u.y - 28,
                      tx: target.x,
                      ty: target.y - 28,
                      targetUid: target.uid,
                      color: tColor,
                      isUlt,
                      progress: 0,
                      speed: isUlt ? 3.2 : 3.8,
                      onHit: applyHit,
                    });
                  } else {
                    applyHit();
                  }
                }
              }
            } else if (u.side === 'atk' && context.mode === 'siege' && sim.shield > 0) {
              // All defenders down, finish smashing remaining Gym Shield!
              u.atkTimer -= dt;
              if (u.atkTimer <= 0) {
                u.atkTimer = u.atkInterval;
                const shHit = Math.round(52 * (1 + atkBonds.totalAtkBonus) * atkBuffDmg);
                sim.shield = Math.max(0, sim.shield - shHit);
                sim.shieldPulse = 1;
                setShieldUi(sim.shield);
                spawnBurst(565, 325, '#38BDF8', 14, 1.1);
                sfx.playHit(true);
              }
            }
          }
        }
      }

      // Update projectiles
      for (let i = sim.projs.length - 1; i >= 0; i--) {
        const p = sim.projs[i];
        p.progress += dt * p.speed;
        const tUnit = sim.units.find((u) => u.uid === p.targetUid);
        if (tUnit) {
          p.tx = tUnit.x;
          p.ty = tUnit.y - 28;
        }
        if (p.progress >= 1) {
          p.onHit();
          sim.projs.splice(i, 1);
        }
      }

      // Update particles & floating combat numbers
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.x += pt.vx * rawDt;
        pt.y += pt.vy * rawDt;
        pt.vy += 240 * rawDt;
        pt.life -= rawDt;
        if (pt.life <= 0) sim.particles.splice(i, 1);
      }
      for (let i = sim.floats.length - 1; i >= 0; i--) {
        const fl = sim.floats[i];
        fl.y -= 48 * rawDt;
        fl.life -= rawDt;
        if (fl.life <= 0) sim.floats.splice(i, 1);
      }

      // ===== 2. RENDER 60FPS 2.5D TFT CANVAS =====
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.clearRect(0, 0, ARENA_W, ARENA_H);
      if (sim.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake);
      }

      // Stadium / Arena Background
      const bgKey = isAutoChess ? 'arena_autochess' : 'arena_grass';
      const bgImg = getCachedImage(
        bgKey,
        isAutoChess ? './assets/bg/arena-autochess.jpg' : './assets/bg/arena-grass.jpg',
      );
      if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
        ctx.drawImage(bgImg, 0, 0, ARENA_W, ARENA_H);
      } else {
        ctx.fillStyle = '#b9cca9';
        ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      }

      // 2.5D Tactical Hex Floor Highlights (subtle TFT board grid!)
      if (isAutoChess) {
        for (const s of ATK_SPAWNS) {
          drawHex(ctx, s.x, s.y + 12, 46, 20, 'rgba(250, 204, 21, 0.14)', 'rgba(250, 204, 21, 0.42)');
        }
        for (const s of DEF_SPAWNS) {
          drawHex(ctx, s.x, s.y + 12, 46, 20, 'rgba(56, 189, 248, 0.14)', 'rgba(56, 189, 248, 0.42)');
        }
      }

      // 3D-Curved Glowing Hexagonal Gym Energy Shield Barrier during Siege!
      if (isAutoChess && context.mode === 'siege' && sim.shield > 0) {
        const ratio = Math.max(0.25, sim.shield / maxShield);
        const pulseGlow = sim.shieldPulse * 14;
        ctx.save();
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.75 + sim.shieldPulse * 0.25})`;
        ctx.lineWidth = 8 + pulseGlow * 0.4;
        ctx.shadowColor = '#22D3EE';
        ctx.shadowBlur = 24 + pulseGlow;
        ctx.beginPath();
        ctx.moveTo(570, 175);
        ctx.quadraticCurveTo(515, 335, 570, 495);
        ctx.stroke();

        ctx.fillStyle = `rgba(34, 211, 238, ${0.22 * ratio + sim.shieldPulse * 0.15})`;
        ctx.beginPath();
        ctx.moveTo(570, 175);
        ctx.quadraticCurveTo(515, 335, 570, 495);
        ctx.lineTo(598, 495);
        ctx.quadraticCurveTo(548, 335, 598, 175);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Depth-sorted 2.5D Units (back-to-front by Y!)
      const sorted = [...sim.units].sort((a, b) => a.y - b.y);
      const spriteSize = isAutoChess ? 104 : 178;

      for (const u of sorted) {
        const dead = u.hp <= 0;
        const drawX = u.x + u.lungeX;
        const hop = dead ? 0 : Math.abs(Math.sin(u.walkPhase)) * 8;
        const drawY = u.y + u.lungeY - hop;

        ctx.save();
        if (dead) ctx.globalAlpha = 0.22;

        // Ground Contact Shadow + 2.5D Team Pedestal Ring
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.beginPath();
        ctx.ellipse(drawX, u.y + 10, spriteSize * 0.36, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        if (!dead) {
          drawHex(
            ctx,
            drawX,
            u.y + 10,
            spriteSize * 0.42,
            15,
            u.mon.isClone
              ? 'rgba(34, 211, 238, 0.28)'
              : u.side === 'atk'
                ? 'rgba(74, 222, 128, 0.26)'
                : 'rgba(244, 63, 94, 0.26)',
            u.mon.isClone ? '#22D3EE' : u.side === 'atk' ? '#4ADE80' : '#FB7185',
          );
        }

        // Pokémon Sprite (with Hologram Cyan Filter for 60% Clones & Hit-Flash!)
        const pImg = getCachedImage(`p_${u.mon.speciesId}`, getPokemonArt(u.mon.speciesId));
        if (pImg && pImg.complete && pImg.naturalWidth > 0) {
          ctx.save();
          ctx.translate(drawX, drawY - spriteSize * 0.36);
          ctx.scale(u.facing * u.scalePop, u.scalePop);
          if (u.hitFlash > 0) {
            ctx.filter = 'brightness(2.3) saturate(0.4)';
          } else if (u.mon.isClone) {
            ctx.filter = 'hue-rotate(155deg) saturate(1.4) brightness(1.22)';
            ctx.globalAlpha = dead ? 0.15 : 0.82;
          }
          ctx.drawImage(pImg, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
          ctx.restore();
        }

        // Crisp TFT Floating HP + Mana Bar + Name above living units
        if (!dead) {
          const bw = isAutoChess ? 80 : 128;
          const bx = drawX - bw / 2;
          const by = drawY - spriteSize * 0.92;
          const sp = POKEMON_BY_ID[u.mon.speciesId];

          // Bar backing frame
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.roundRect(bx - 3, by - 3, bw + 6, 19, 6);
          ctx.fill();

          // HP fill
          const hpPct = Math.max(0, u.hp / u.maxHp);
          ctx.fillStyle = '#334155';
          ctx.fillRect(bx, by, bw, 8);
          ctx.fillStyle = u.side === 'atk' ? '#22C55E' : '#EF4444';
          ctx.fillRect(bx, by, bw * hpPct, 8);

          // Mana / Charge fill
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(bx, by + 10, bw, 4);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(bx, by + 10, bw * Math.min(1, u.charge / 100), 4);

          // Compact Name + Clone Tag
          ctx.font = '900 12px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#0F172A';
          const lbl = u.mon.isClone ? `${sp.name}(分身)` : `${sp.name} Lv.${u.mon.level}`;
          ctx.strokeText(lbl, drawX, by - 6);
          ctx.fillStyle = u.mon.isClone ? '#67E8F9' : '#FFFFFF';
          ctx.fillText(lbl, drawX, by - 6);
        }

        ctx.restore();
      }

      // Flying Elemental Projectiles with Glowing Trails!
      for (const p of sim.projs) {
        const px = p.x + (p.tx - p.x) * p.progress;
        const arc = Math.sin(p.progress * Math.PI) * (p.isUlt ? 55 : 28);
        const py = p.y + (p.ty - p.y) * p.progress - arc;
        const tailP = Math.max(0, p.progress - 0.14);
        const tailX = p.x + (p.tx - p.x) * tailP;
        const tailY = p.y + (p.ty - p.y) * tailP - Math.sin(tailP * Math.PI) * (p.isUlt ? 55 : 28);

        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.isUlt ? 12 : 6;
        ctx.lineCap = 'round';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, p.isUlt ? 11 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Impact Sparks & Shatter Particles
      for (const pt of sim.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rising Floating Combat Numbers
      for (const fl of sim.floats) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, fl.life * 1.5);
        ctx.font = fl.big ? '900 28px sans-serif' : '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#0F172A';
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      ctx.restore();
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [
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
    maxShield,
  ]);

  const handleCheer = () => {
    if (finished) return;
    sfx.playCheer();
    setCheerCount((c) => c + 1);
    const cheerSide: 'atk' | 'def' = attacker.isHuman ? 'atk' : defender?.isHuman ? 'def' : 'atk';
    const cheerTrainerId = cheerSide === 'atk' ? attacker.trainerId : defender?.trainerId;
    const boost = cheerTrainerId === 'ash' ? 28 : 18;
    simRef.current.units.forEach((u) => {
      if (u.side === cheerSide && u.hp > 0) {
        u.charge = Math.min(100, u.charge + boost);
        u.scalePop = 1.2;
      }
    });
  };

  const handleSkip = () => {
    const sim = simRef.current;
    if (sim.done) return;
    let safety = 0;
    while (safety < 120) {
      safety++;
      const a = sim.units.find((u) => u.side === 'atk' && u.hp > 0);
      const d = sim.units.find((u) => u.side === 'def' && u.hp > 0);
      if (!a) {
        finishBattle('defender');
        return;
      }
      if (!d && (context.mode !== 'siege' || sim.shield <= 0)) {
        finishBattle('attacker');
        return;
      }
      if (context.mode === 'siege' && sim.shield > 0) sim.shield = Math.max(0, sim.shield - 36);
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
        const dmg = context.mode === 'siege' && sim.shield > 0 ? Math.round(hit.dmg * 0.65) : hit.dmg;
        d.hp = Math.max(0, d.hp - dmg);
      }
      const d2 = sim.units.find((u) => u.side === 'def' && u.hp > 0);
      if (!d2 && (context.mode !== 'siege' || sim.shield <= 0)) {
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
    finishBattle(sim.units.some((u) => u.side === 'atk' && u.hp > 0) ? 'attacker' : 'defender');
  };

  return (
    <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-xs">
      <div className="m-card battle-card relative w-full max-w-5xl overflow-hidden rounded-3xl border-4 border-slate-950 bg-slate-950 shadow-[10px_10px_0_#0f172a]">
        <div className="battle-arena relative aspect-[1080/560] w-full overflow-hidden">
          {/* 60FPS 2.5D TFT Auto-Chess Canvas */}
          <canvas
            ref={canvasRef}
            width={ARENA_W}
            height={ARENA_H}
            className="block h-full w-full"
          />

          {/* Top-Left Attacker Comic Trainer Cut-In + Active Synergies */}
          <div className="absolute left-3 top-3 z-20 flex items-center gap-2.5 rounded-2xl border-4 border-slate-950 bg-white/95 pr-4 pl-1.5 py-1.5 shadow-[4px_4px_0_#0f172a]">
            <img
              src={TRAINER_BY_ID[attacker.trainerId].portrait}
              alt={attacker.name}
              className="h-14 w-14 rounded-xl border-3 object-cover object-top"
              style={{ borderColor: attacker.color }}
            />
            <div>
              <div className="text-base font-black text-slate-950">{attacker.name}</div>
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

          {/* Top-Right Defender Comic Trainer Cut-In + Gym Buffs */}
          <div className="absolute right-3 top-3 z-20 flex items-center gap-2.5 rounded-2xl border-4 border-slate-950 bg-white/95 pl-4 pr-1.5 py-1.5 shadow-[4px_4px_0_#0f172a]">
            <div className="text-right">
              <div className="text-base font-black text-slate-950">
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
                className="h-14 w-14 rounded-xl border-3 object-cover object-top"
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
              <span className="rounded-full border-3 border-slate-950 bg-amber-400 px-3.5 py-1 text-sm font-black text-slate-950 shadow">
                {context.mode === 'siege'
                  ? '🏰 5v5 戰棋攻館'
                  : context.mode === 'team'
                    ? '⚡ 5v5 戰棋團戰'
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
              <div className="flex items-center gap-2 rounded-full border-3 border-slate-950 bg-sky-950/95 px-4 py-1 text-sm font-black text-cyan-300 shadow-xl">
                <ShieldIcon className="w-5 h-5" />
                <span>道館護盾</span>
                <div className="h-3.5 w-32 overflow-hidden rounded-full border border-cyan-300 bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-all duration-100"
                    style={{ width: `${Math.round((shieldUi / maxShield) * 100)}%` }}
                  />
                </div>
                <span>{shieldUi}</span>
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
                className="n-skew rounded-2xl border-4 border-slate-950 px-7 py-1.5 shadow-[5px_5px_0_#0f172a]"
                style={{ background: `linear-gradient(135deg, ${ultBanner.color}, #f59e0b)` }}
              >
                <div className="n-unskew n-stroke text-2xl font-black text-white whitespace-nowrap">
                  {ultBanner.text}
                </div>
              </div>
            </div>
          )}

          {/* Bottom-Right CHEER! Button */}
          {!finished && (attacker.isHuman || defender?.isHuman) && (
            <button
              onClick={handleCheer}
              className="n-btn absolute bottom-4 right-5 z-30 flex items-center gap-2.5 rounded-3xl border-4 border-slate-950 bg-gradient-to-b from-pink-400 via-rose-500 to-rose-600 px-6 py-2.5 text-white shadow-2xl cursor-pointer"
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

          {/* Victory / Defeat Comic Stamp */}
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
                className={`n-skew rounded-3xl border-4 border-slate-950 px-14 py-7 text-center shadow-[8px_8px_0_#0f172a] ${
                  finished === 'attacker'
                    ? 'animate-pop-banner bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                    : 'animate-defeat-drop bg-gradient-to-r from-slate-700 via-slate-800 to-slate-900'
                }`}
              >
                <div className="n-unskew text-5xl mb-1">
                  {finished === 'attacker' ? '🏆✨' : '💫💦'}
                </div>
                <div className="n-unskew n-stroke text-6xl font-black text-white">
                  {finished === 'attacker' ? '攻方大勝！' : '守方防禦成功！'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
