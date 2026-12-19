import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BattleModal } from './components/BattleModal';
import { Dice3D } from './components/Dice3D';
import { EventModal } from './components/EventModal';
import { AnimatedStatToken, CoinBurstEvent, FxOverlay } from './components/FxOverlay';
import {
  BondIcon,
  CoinIcon,
  CrownIcon,
  DiceIcon,
  EnergyIcon,
  GymIcon,
  PokeBallIcon,
} from './components/GameIcons';
import { GuideScreen } from './components/GuideScreen';
import { GymInspectModal } from './components/GymInspectModal';
import { ItemBagModal } from './components/ItemBagModal';
import { MangaEventSplash } from './components/MangaEventSplash';
import { PropertyModal } from './components/PropertyModal';
import { RichmanBoard } from './components/RichmanBoard';
import { SafariModal } from './components/SafariModal';
import { DraftCeremony, SetupScreen } from './components/SetupScreen';
import { ShopModal } from './components/ShopModal';
import { TeamDrawer } from './components/TeamDrawer';
import { TradeModal } from './components/TradeModal';
import { VictoryModal } from './components/VictoryModal';
import { WildCatchModal } from './components/WildCatchModal';
import { EVENT_CARDS } from './data/events';
import { KANTO_NODES, NODE_BY_ID } from './data/mapKanto';
import { applyMap, getActiveMap } from './data/maps';
import { getPokemonArt, isSuperEffective, POKEMON_BY_ID, TYPE_META } from './data/pokemon';
import { TRAINER_AVATAR_POS, TRAINER_BY_ID } from './data/trainers';
import { preloadCoreAssets, preloadGamePokemon } from './engine/assetPreloader';
import { sfx } from './engine/audio';
import {
  applyRareCandy,
  buildGymDefenseSquad,
  calcClashFine,
  calcDollHeistChance,
  calcFairTradeChance,
  calcPokemonCP,
  calcTeamCP,
  calculatePlayerTotalScore,
  calculatePropertyToll,
  calculateTurnEconomy,
  canUnlockFinalBoss,
  createFinalBossSquad,
  createNewGame,
  createOwnedPokemon,
  evaluateBonds,
  getGarrisonPokemon,
  getPartyPokemon,
  getPrevNodeId,
  getSafariRecruitPrice,
  getUnownedBaseCount,
  grantTeamExp,
  isPokemonGarrisoned,
  migrateSaveState,
  pickBestTeamUids,
  pickSafariCandidates,
  pickWildBaseSpecies,
  resolveHeadlessAutoChess,
  resolveHeadlessBossBattle,
  rollDiceValue,
  tickGymGarrisons,
} from './engine/gameLogic';
import {
  AiDifficulty,
  BattleMode,
  DiceKind,
  EventCard,
  GameConfig,
  GameState,
  GymSpec,
  ItemDef,
  MangaEventSplash as MangaEventSplashData,
  PlayerState,
  PropertyState,
  TrainerId,
} from './types/game';

const SAVE_KEY = 'pokemon_monopoly_kanto_v4';

// Dedicated distinct hand-drawn manga backdrop for EACH of the 8 trainers' Active Skills (zero shared generic art!)
const TRAINER_SKILL_BG: Record<TrainerId, string> = {
  ash: './assets/events/trainer_skill.jpg',
  red: './assets/scenes/boss_gate.jpg',
  misty: './assets/destiny/lapras_ferry.jpg',
  rocket: './assets/events/rocket_shock.jpg',
  cynthia: './assets/scenes/evolution_burst.jpg',
  brock: './assets/destiny/dojo_sparring.jpg',
  sabrina: './assets/destiny/abra_teleport.jpg',
  lance: './assets/destiny/mewtwo_pressure.jpg',
  gold: './assets/scenes/boss_gate.jpg',
  silver: './assets/destiny/abra_teleport.jpg',
  whitney: './assets/destiny/lapras_ferry.jpg',
  jasmine: './assets/destiny/dojo_sparring.jpg',
  clair: './assets/destiny/mewtwo_pressure.jpg',
};

function cloneState(s: GameState): GameState {
  return JSON.parse(JSON.stringify(s));
}

function registerSpecies(s: GameState, speciesId: number, playerId: string) {
  if (!s.registeredSpecies) s.registeredSpecies = {};
  s.registeredSpecies[speciesId] = playerId;
}

function findUnoccupiedBackNode(
  players: PlayerState[],
  fromNodeId: number,
  movingPlayerId: string,
): number {
  let candidate = getPrevNodeId(fromNodeId);
  for (let i = 0; i < 12; i++) {
    const occupied = players.some(
      (p) => !p.bankrupt && p.id !== movingPlayerId && p.nodeId === candidate,
    );
    if (!occupied) return candidate;
    candidate = getPrevNodeId(candidate);
  }
  return candidate;
}

function findSafeTeleportNode(
  players: PlayerState[],
  targetNodeId: number,
  movingPlayerId: string,
): number {
  let candidate = targetNodeId;
  for (let i = 0; i < 10; i++) {
    const occupied = players.some(
      (p) => !p.bankrupt && p.id !== movingPlayerId && p.nodeId === candidate,
    );
    if (!occupied) return candidate;
    candidate = NODE_BY_ID[candidate]?.next[0] ?? candidate;
  }
  return candidate;
}

// Strategic fork evaluation for Normal / Hard AI (looks 5 tiles ahead down each branch!)
function pickAiForkChoice(
  state: GameState,
  player: PlayerState,
  options: number[],
  diff: AiDifficulty,
): number {
  if (diff === 'easy' || options.length <= 1) {
    return options[Math.floor(Math.random() * options.length)];
  }
  let bestOpt = options[0];
  let bestScore = -999;
  for (const startId of options) {
    let score = 0;
    let cur = startId;
    for (let step = 0; step < 5; step++) {
      const n = NODE_BY_ID[cur];
      if (!n) break;
      const prop = state.properties[cur];
      if (n.type === 'gym' || n.type === 'town') {
        if (!prop?.ownerId && player.money >= (n.basePrice || 1200) + 500) score += n.type === 'gym' ? 38 : 20;
        else if (prop?.ownerId === player.id && prop.level < 3) score += 16;
        else if (prop?.ownerId && prop.ownerId !== player.id) score -= 18 * prop.level;
      } else if (n.type === 'safari' && player.money >= 1400) {
        score += 24;
      } else if (n.type === 'shrine' && !player.hasMew && !state.ownedFamilies[getActiveMap().mythicalSpeciesId]) {
        score += diff === 'hard' ? 28 : 18;
      } else if (n.type === 'mart' && player.money >= 2400) {
        score += 15;
      } else if (n.type === 'trade' && diff === 'hard') {
        score += 12;
      }
      cur = n.next[0];
    }
    if (diff === 'normal') score += Math.random() * 14;
    if (score > bestScore) {
      bestScore = score;
      bestOpt = startId;
    }
  }
  return bestOpt;
}

function applyGymGarrison(
  player: PlayerState,
  prop: PropertyState,
  defenderUids: string[],
) {
  const node = NODE_BY_ID[prop.nodeId];
  if (!node || node.type !== 'gym') {
    prop.defenderUids = [];
    return;
  }
  // Release previous assignments for this gym first
  for (const m of player.pokemon) {
    if (m.assignedNodeId === prop.nodeId) m.assignedNodeId = undefined;
  }
  // Filter valid non-garrisoned Pokémon, max 5, and ALWAYS keep >=1 accompanying trainer
  const freeMons = player.pokemon.filter((m) => m.assignedNodeId === undefined);
  const maxCanAssign = Math.min(5, Math.max(0, freeMons.length - 1));
  const chosen: string[] = [];
  for (const uid of defenderUids) {
    if (chosen.length >= maxCanAssign) break;
    const mon = freeMons.find((m) => m.uid === uid);
    if (mon && !chosen.includes(uid)) {
      mon.assignedNodeId = prop.nodeId;
      chosen.push(uid);
    }
  }
  prop.defenderUids = chosen;
}

function clearGymGarrisonForOwner(owner: PlayerState | undefined, nodeId: number) {
  if (!owner) return;
  for (const m of owner.pokemon) {
    if (m.assignedNodeId === nodeId) m.assignedNodeId = undefined;
  }
}

export default function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [draftReveals, setDraftReveals] = useState<
    { playerId: string; speciesId: number; isStarter: boolean }[]
  >([]);
  const [hasSaved, setHasSaved] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  });

  const [drawerTab, setDrawerTab] = useState<'team' | 'bonds' | 'pokedex' | 'quest' | null>(null);
  const [inspectNodeId, setInspectNodeId] = useState<number | null>(null);
  const [showItemBag, setShowItemBag] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clashPickUid, setClashPickUid] = useState<string>('');
  const [clashDefPickUid, setClashDefPickUid] = useState<string>('');
  const [defPickUids, setDefPickUids] = useState<string[]>([]);
  const [loadPct, setLoadPct] = useState<number>(0);
  const [assetsReady, setAssetsReady] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [eventSplash, setEventSplash] = useState<MangaEventSplashData | null>(null);
  const [coinBursts, setCoinBursts] = useState<CoinBurstEvent[]>([]);
  const [confettiKey, setConfettiKey] = useState(0);
  const [movingAnim, setMovingAnim] = useState<{
    playerId: string;
    fromNodeId: number;
    toNodeId: number;
    progress: number;
  } | null>(null);

  const moveTimerRef = useRef<number | null>(null);
  const aiTimerRef = useRef<number | null>(null);
  const beatTimerRef = useRef<number | null>(null);
  const splashTimerRef = useRef<number | null>(null);
  const pendingAfterSplashRef = useRef<(() => void) | null>(null);
  const burstIdRef = useRef(1);
  const splashIdRef = useRef(1);

  const triggerCoins = useCallback(
    (amount: number, fromIdx?: number, toIdx?: number, label?: string) => {
      const id = burstIdRef.current++;
      setCoinBursts((prev) => [...prev, { id, amount, fromIdx, toIdx, label }]);
      if (amount < 0) sfx.playMoneyLose();
      else sfx.playRegister();
      window.setTimeout(() => {
        setCoinBursts((prev) => prev.filter((b) => b.id !== id));
      }, 1150);
    },
    [],
  );

  const triggerConfetti = useCallback(() => {
    setConfettiKey((k) => k + 1);
  }, []);

  const showSplash = useCallback(
    (data: Omit<MangaEventSplashData, 'id'>) => {
      setEventSplash({ ...data, id: splashIdRef.current++ });
    },
    [],
  );

  // Dismiss splash & IMMEDIATELY fire any queued post-splash step (clicking skips both splash AND wait!)
  const handleDismissSplash = useCallback(() => {
    setEventSplash(null);
    const nextStep = pendingAfterSplashRef.current;
    if (nextStep) {
      pendingAfterSplashRef.current = null;
      if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
      beatTimerRef.current = window.setTimeout(() => nextStep(), 140);
    }
  }, []);

  // Preload & GPU-decode all core map, building, trainer, and manga event images on startup!
  useEffect(() => {
    preloadCoreAssets((pct) => setLoadPct(pct)).then(() => setAssetsReady(true));
  }, []);

  // Preload all active players' Pokémon sprites whenever roster changes
  useEffect(() => {
    if (state) preloadGamePokemon(state);
  }, [state?.players.length, state?.phase]);

  // Unlock WebAudio on first user gesture & run Map BGM during gameplay!
  useEffect(() => {
    const unlock = () => sfx.unlockAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    if (state?.phase === 'playing') {
      if (state.modal?.type !== 'battle') sfx.setBgm('map');
    } else {
      sfx.setBgm('off');
    }
  }, [state?.phase, state?.modal?.type]);

  // Convert turn outcomes into dedicated hand-drawn Manga Event Splash cards (supports explicit per-event art + smart scene matching!)
  const flashBanner = useCallback(
    (
      msg: string,
      overrides?: Partial<Omit<MangaEventSplashData, 'id' | 'badge'>>,
    ) => {
      const clean = msg.trim();
      let image = overrides?.image || './assets/events/payday_coins.jpg';
      let accent = overrides?.accent || 'linear-gradient(135deg, #f59e0b, #ea580c)';
      let pokemonId = overrides?.pokemonId;

      if (!overrides?.image) {
        if (clean.includes('卡比獸') || clean.includes('睡午覺') || clean.includes('休息')) {
          image = './assets/scenes/wild_forest.jpg';
          accent = 'linear-gradient(135deg, #0284c7, #38bdf8)';
          pokemonId = pokemonId ?? 143;
        } else if (clean.includes('順風') || clean.includes('再擲一次')) {
          image = './assets/destiny/pidgeot_tailwind.jpg';
          accent = 'linear-gradient(135deg, #10b981, #84cc16)';
        } else if (clean.includes('樂園') || clean.includes('領養')) {
          image = './assets/scenes/wild_forest.jpg';
          accent = 'linear-gradient(135deg, #16a34a, #f59e0b)';
        } else if (clean.includes('夢幻') || clean.includes('線索') || clean.includes('神殿')) {
          image = './assets/scenes/mew_shrine.jpg';
          accent = 'linear-gradient(135deg, #ec4899, #8b5cf6)';
          pokemonId = pokemonId ?? getActiveMap().mythicalSpeciesId;
        } else if (clean.includes('石英高原') || clean.includes('魔王')) {
          image = './assets/scenes/boss_gate.jpg';
          accent = 'linear-gradient(135deg, #d97706, #dc2626)';
        } else if (clean.includes('交換')) {
          image = './assets/scenes/trade_manga.jpg';
          accent = 'linear-gradient(135deg, #0891b2, #0284c7)';
        } else if (clean.includes('商店') || clean.includes('補給') || clean.includes('買了')) {
          image = './assets/scenes/shop_manga.jpg';
          accent = 'linear-gradient(135deg, #2563eb, #0ea5e9)';
        } else if (clean.includes('中心') || clean.includes('補滿') || clean.includes('回血') || clean.includes('傷藥')) {
          image = './assets/events/center_heal.jpg';
          accent = 'linear-gradient(135deg, #ec4899, #f43f5e)';
        } else if (clean.includes('收服') || clean.includes('精靈球')) {
          image = './assets/events/catch_gotcha.jpg';
          accent = 'linear-gradient(135deg, #ef4444, #f59e0b)';
        } else if (clean.includes('城鎮')) {
          image = './assets/scenes/town_plaza.jpg';
          accent = 'linear-gradient(135deg, #f59e0b, #0284c7)';
        } else if (clean.includes('佔領') || clean.includes('攻館') || clean.includes('攻下') || clean.includes('升級') || clean.includes('擴建')) {
          image = './assets/events/gym_victory.jpg';
          accent = 'linear-gradient(135deg, #10b981, #0284c7)';
        } else if (clean.includes('狹路相逢') || clean.includes('單挑') || clean.includes('團戰') || clean.includes('道館戰')) {
          image = './assets/events/clash_showdown.jpg';
          accent = 'linear-gradient(135deg, #e11d48, #f97316)';
        } else if (clean.includes('進化') || clean.includes('特訓') || clean.includes('糖果')) {
          image = './assets/events/evolution_candy.jpg';
          accent = 'linear-gradient(135deg, #0ea5e9, #8b5cf6)';
        } else if (clean.includes('發動') || clean.includes('能量')) {
          image = './assets/events/trainer_skill.jpg';
          accent = 'linear-gradient(135deg, #7c3aed, #2563eb)';
        } else if (clean.includes('火箭隊') || clean.includes('替身娃娃')) {
          image = './assets/events/rocket_shock.jpg';
          accent = 'linear-gradient(135deg, #9333ea, #db2777)';
        } else if (clean.includes('路障') || clean.includes('過路費') || clean.includes('落敗') || clean.includes('損失') || clean.includes('煙霧彈')) {
          image = './assets/events/trap_toll.jpg';
          accent = 'linear-gradient(135deg, #dc2626, #991b1b)';
        }
      }
      showSplash({
        image,
        badge: clean,
        subBadge: overrides?.subBadge,
        accent,
        trainerPortrait: overrides?.trainerPortrait,
        pokemonId,
        isSkillCutIn: overrides?.isSkillCutIn,
        autoCloseMs: overrides?.autoCloseMs ?? 2000,
      });
    },
    [showSplash],
  );

  // Auto-save whenever state settles on ready
  useEffect(() => {
    if (state && state.phase === 'playing' && state.turnPhase === 'ready' && !state.modal) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        setHasSaved(true);
      } catch {
        // ignore storage quota errors
      }
    }
  }, [state]);

  const handleStartNewGame = (config: GameConfig) => {
    applyMap(config.mapId);
    const { state: init, draftReveals: reveals } = createNewGame(config);
    setDraftReveals(reveals);
    setState(init);
  };

  const handleResumeSaved = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      applyMap(parsed?.config?.mapId);
      const migrated = migrateSaveState(parsed);
      if (migrated) {
        setState(migrated);
      } else {
        localStorage.removeItem(SAVE_KEY);
        setHasSaved(false);
      }
    } catch {
      localStorage.removeItem(SAVE_KEY);
      setHasSaved(false);
    }
  };

  const pickNextEventCard = (usedIds: string[]): EventCard => {
    const avail = EVENT_CARDS.filter((c) => !usedIds.includes(c.id));
    const pool = avail.length > 0 ? avail : EVENT_CARDS;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // Finish current player's turn and advance to next player (handles round limit, League Review, bankruptcy, turn upkeep!)
  const advanceTurn = useCallback(
    (baseState: GameState, extraRollOverride = false) => {
      const next = cloneState(baseState);
      next.modal = null;
      next.diceValue = null;
      next.stepsRemaining = 0;

      const curPlayer = next.players[next.turnIndex];

      // Check bankruptcy win condition
      const alivePlayers = next.players.filter((p) => !p.bankrupt);
      if (alivePlayers.length === 1) {
        next.phase = 'finished';
        next.modal = { type: 'victory', winnerId: alivePlayers[0].id, reason: 'bankruptcy' };
        setState(next);
        return;
      }

      // Free extra roll from tailwind event!
      if ((extraRollOverride || curPlayer.freeRollNext) && !curPlayer.bankrupt) {
        curPlayer.freeRollNext = false;
        next.turnPhase = 'ready';
        flashBanner(`🌬️ ${curPlayer.name} 獲得順風再擲一次！`);
        setState(next);
        return;
      }

      // Move turn pointer to next non-bankrupt player
      let nextIdx = next.turnIndex;
      let wrappedRound = false;
      for (let i = 0; i < 4; i++) {
        nextIdx = (nextIdx + 1) % 4;
        if (nextIdx === 0) wrappedRound = true;
        if (!next.players[nextIdx].bankrupt) break;
      }

      let leagueReviewRankings: { playerId: string; score: number; bonus: number }[] | null = null;
      if (wrappedRound) {
        next.round += 1;
        // Round limit victory check!
        if (next.config.maxRounds > 0 && next.round > next.config.maxRounds) {
          next.round = next.config.maxRounds;
          const ranked = [...next.players].sort(
            (a, b) => calculatePlayerTotalScore(next, b) - calculatePlayerTotalScore(next, a),
          );
          next.phase = 'finished';
          next.modal = { type: 'victory', winnerId: ranked[0].id, reason: 'rounds' };
          setState(next);
          return;
        }

        // Every 5 rounds: Reverse-rank League Review comeback bonus (Seat 1 STILL receives full start-of-turn settlement below!)
        if (next.round > 1 && (next.round - 1) % 5 === 0) {
          const sorted = [...next.players]
            .filter((p) => !p.bankrupt)
            .map((p) => ({ playerId: p.id, score: calculatePlayerTotalScore(next, p) }))
            .sort((a, b) => b.score - a.score);
          const bonuses = [250, 450, 650, 900];
          const energyBonuses = [25, 35, 50, 65];
          leagueReviewRankings = sorted.map((item, rankIdx) => {
            const bonus = bonuses[Math.min(rankIdx, bonuses.length - 1)];
            const eGain = energyBonuses[Math.min(rankIdx, energyBonuses.length - 1)];
            const pl = next.players.find((p) => p.id === item.playerId)!;
            pl.money += bonus;
            pl.energy = Math.min(pl.maxEnergy, pl.energy + eGain);
            return { ...item, bonus };
          });
        }
      }

      next.turnIndex = nextIdx;
      const incoming = next.players[nextIdx];

      // Start-of-turn Economy settlement (ALWAYS runs for ALL seats including Seat 1 on League Review rounds!)
      const econ = calculateTurnEconomy(next, incoming);
      incoming.money += econ.netDelta;
      incoming.energy = Math.min(incoming.maxEnergy, incoming.energy + econ.energyRegen);
      if (incoming.activeCooldownLeft > 0) incoming.activeCooldownLeft -= 1;
      const showTaxBeat = econ.isTaxDay && econ.taxIncome > 0 && !leagueReviewRankings;
      if (showTaxBeat) {
        triggerCoins(econ.taxIncome, nextIdx, undefined, `💰 稅收 +₽${econ.taxIncome}`);
      }

      // Passive Gym Garrison training & healing (EXP + Auto-Evolution + Heal + Hotspring Shield)!
      const { evolved: garrisonEvolved } = tickGymGarrisons(next, incoming);
      for (const ev of garrisonEvolved) {
        registerSpecies(next, ev.toId, incoming.id);
      }

      // Gentle heal for accompanying party
      for (const m of getPartyPokemon(incoming)) {
        m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.12));
      }

      // Bankruptcy check if deeply negative
      if (incoming.money < -1500) {
        incoming.bankrupt = true;
        Object.values(next.properties).forEach((pr) => {
          if (pr.ownerId === incoming.id) {
            clearGymGarrisonForOwner(incoming, pr.nodeId);
            pr.ownerId = null;
            pr.defenderUids = [];
            pr.shieldEnergy = 0;
            pr.specialization = undefined;
          }
        });
        next.logs.unshift(`💥 ${incoming.name} 破產退場！所有道館回歸無主狀態！`);
        advanceTurn(next);
        return;
      }

      // Show League Review modal after Seat 1 settlement completes!
      if (leagueReviewRankings) {
        next.turnPhase = 'resolving';
        next.modal = { type: 'leagueReview', round: next.round - 1, rankings: leagueReviewRankings };
        sfx.playFanfare();
        setState(next);
        return;
      }

      if (garrisonEvolved.length > 0) {
        flashBanner(`✨ 道館駐守的【${garrisonEvolved[0].monName}】修煉進化了！`);
      }

      // Snorlax skip turn! Lock turnPhase='resolving' so neither Human nor AI can roll, then advance cleanly!
      if (incoming.skipTurn) {
        incoming.skipTurn = false;
        next.turnPhase = 'resolving';
        next.logs.unshift(`😴 ${incoming.name} 陪卡比獸睡午覺，本回合休息一次！`);
        flashBanner(`😴 ${incoming.name} 陪卡比獸睡午覺・休息一次！`, {
          image: './assets/scenes/wild_forest.jpg',
          pokemonId: 143,
          trainerPortrait: TRAINER_BY_ID[incoming.trainerId].portrait,
          accent: 'linear-gradient(135deg, #0284c7, #38bdf8)',
          autoCloseMs: 2000,
        });
        setState(next);
        pendingAfterSplashRef.current = () => advanceTurn(next);
        return;
      }

      const humanCount = next.players.filter((p) => p.isHuman && !p.bankrupt).length;
      if (humanCount > 1 && incoming.isHuman) {
        next.turnPhase = 'resolving';
        next.modal = { type: 'passTurn', nextPlayerId: incoming.id };
        setState(next);
        return;
      }

      if (showTaxBeat) {
        // Give Tax Day coins + HUD token bounce a crisp 850ms beat before the next player rolls!
        next.turnPhase = 'resolving';
        setState(next);
        if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
        beatTimerRef.current = window.setTimeout(() => {
          setState((cur) => (cur && cur.turnPhase === 'resolving' && !cur.modal ? { ...cur, turnPhase: 'ready' } : cur));
        }, 580);
        return;
      }

      next.turnPhase = 'ready';
      setState(next);
    },
    [flashBanner, triggerCoins],
  );

  // Crisp Multi-Beat Turn Ender:
  // Beat 1 (0ms): Close modal, update tokens/coins/buildings while STILL on current player
  // Beat 2 (320ms): Pop Manga Event Splash Card
  // Beat 3 (1720ms): Pause for impact to settle, THEN switch to next player!
  const finishTurnWithBeat = useCallback(
    (
      settled: GameState,
      opts?: {
        banner?: string;
        splash?: Partial<Omit<MangaEventSplashData, 'id' | 'badge'>>;
        extraRoll?: boolean;
        delayMs?: number;
        splashDelayMs?: number;
      },
    ) => {
      const next = cloneState(settled);
      next.modal = null;
      next.turnPhase = 'resolving';
      setState(next);

      if (splashTimerRef.current) window.clearTimeout(splashTimerRef.current);
      if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);

      if (opts?.banner) {
        const sDelay = opts.splashDelayMs ?? 240;
        const doneStep = () => advanceTurn(next, Boolean(opts?.extraRoll));
        pendingAfterSplashRef.current = doneStep;
        splashTimerRef.current = window.setTimeout(() => {
          flashBanner(opts.banner!, { autoCloseMs: 2000, ...opts.splash });
        }, sDelay);
        // Safety fallback in case splash never opens
        beatTimerRef.current = window.setTimeout(() => {
          if (pendingAfterSplashRef.current === doneStep) {
            pendingAfterSplashRef.current = null;
            setEventSplash(null);
            doneStep();
          }
        }, sDelay + 2350);
      } else {
        pendingAfterSplashRef.current = null;
        const totalWait = opts?.delayMs ?? 520;
        beatTimerRef.current = window.setTimeout(() => {
          advanceTurn(next, Boolean(opts?.extraRoll));
        }, totalWait);
      }
    },
    [advanceTurn, flashBanner],
  );

  // Resolve landing on a tile after all steps are completed (skipClash=true after 1v1 clash so roller still triggers final tile!)
  const resolveLanding = useCallback(
    (s: GameState, nodeId: number, skipClash = false) => {
      const next = cloneState(s);
      const player = next.players[next.turnIndex];
      const node = NODE_BY_ID[nodeId];
      next.turnPhase = 'resolving';

      // === PRIORITY 1: SAME-TILE FORCED 1v1 CLASH! (Players NEVER share a tile!) ===
      const rival = skipClash
        ? undefined
        : next.players.find(
            (p) => !p.bankrupt && p.id !== player.id && p.nodeId === nodeId,
          );
      if (rival) {
        // Bug #1 Fix: If EITHER side is Human (attacker OR defender!), let Human pick their fighter!
        if (player.isHuman || rival.isHuman) {
          sfx.playAlarm();
          next.modal = {
            type: 'clashIntro',
            attackerId: player.id,
            defenderId: rival.id,
            nodeId,
          };
          setState(next);
          return;
        } else {
          // AI vs AI 1v1 Clash -> Capped fine + knocked back 1 tile -> THEN rolling AI still triggers final tile!
          const pMon = getPartyPokemon(player)[0] || player.pokemon[0];
          const rMon = getPartyPokemon(rival)[0] || rival.pokemon[0];
          const pCp = pMon ? calcPokemonCP(pMon, player.trainerId) : 200;
          const rCp = rMon ? calcPokemonCP(rMon, rival.trainerId) : 200;
          const pWins = Math.random() < pCp / Math.max(1, pCp + rCp);
          const winner = pWins ? player : rival;
          const loser = pWins ? rival : player;
          const winnerIdx = next.players.findIndex((p) => p.id === winner.id);
          const loserIdx = next.players.findIndex((p) => p.id === loser.id);
          const fine = calcClashFine(loser.money);
          loser.money -= fine;
          winner.money += fine;
          winner.battleWins += 1;
          loser.nodeId = findUnoccupiedBackNode(next.players, nodeId, loser.id);
          triggerCoins(-fine, loserIdx, winnerIdx, `⚔️ -₽${fine}`);
          flashBanner(`⚔️ 狹路相逢！${winner.name} 擊退 ${loser.name} 搶走 ₽${fine}！`, { autoCloseMs: 2000 });
          setState(next);
          const finalNodeId = player.nodeId;
          pendingAfterSplashRef.current = () => resolveLanding(next, finalNodeId, true);
          return;
        }
      }

      // Auto-resolve for AI or open rich visual modal for Humans
      if (!player.isHuman) {
        const aiDiff: AiDifficulty = next.config.aiDifficulty || 'normal';
        // AI Landing Logic (3-tier intelligence: easy / normal / hard!)
        if (node.type === 'gym' || node.type === 'town') {
          const prop = next.properties[nodeId];
          if (!prop.ownerId) {
            const rawPrice = node.basePrice || 1200;
            // Fix Bug #3: Misty's 15% Gym discount applies to AI Misty too!
            const price = node.type === 'gym' && player.trainerId === 'misty' ? Math.round(rawPrice * 0.85) : rawPrice;
            const reserve = aiDiff === 'hard' ? 350 : aiDiff === 'easy' ? 1100 : 600;
            if (player.money >= price + reserve) {
              player.money -= price;
              prop.ownerId = player.id;
              prop.acquiredRound = next.round;
              // Fix Bug #3: Brock's +30% Max Shield Energy applies to AI Brock too!
              if (node.type === 'gym' && (player.trainerId === 'brock' || player.trainerId === 'jasmine')) {
                prop.maxShieldEnergy = Math.round(180 * 1.3);
              }
              prop.shieldEnergy = prop.maxShieldEnergy;
              if (node.type === 'gym') {
                const party = getPartyPokemon(player);
                if (party.length > 1) {
                  const garCnt = aiDiff === 'hard' && party.length >= 5 ? 2 : 1;
                  const sorted = [...party].sort(
                    (a, b) => calcPokemonCP(a, player.trainerId) - calcPokemonCP(b, player.trainerId),
                  );
                  applyGymGarrison(player, prop, sorted.slice(0, garCnt).map((m) => m.uid));
                } else {
                  prop.defenderUids = [];
                }
              } else {
                prop.defenderUids = [];
              }
              // Normal / Hard AI buys regional specialty to sell at Indigo Plateau!
              if (aiDiff !== 'easy' && node.specialty && player.money >= node.specialty.buyPrice + 850) {
                player.money -= node.specialty.buyPrice;
                player.inventory.specialties[node.specialty.id] =
                  (player.inventory.specialties[node.specialty.id] || 0) + 1;
              }
              next.logs.unshift(`🚩 ${player.name} 佔領了【${node.name}】！`);
              sfx.playConstruction();
              triggerCoins(-price, next.turnIndex);
              finishTurnWithBeat(next, { delayMs: 2150 });
              return;
            }
          } else if (prop.ownerId === player.id) {
            const upPrice = prop.level === 1 ? Math.round((node.basePrice || 1200) * 0.9) : 2200;
            const reserve = aiDiff === 'hard' ? 500 : aiDiff === 'easy' ? 1600 : 1000;
            // Buy regional specialty if affordable
            if (aiDiff !== 'easy' && node.specialty && player.money >= node.specialty.buyPrice + 900) {
              player.money -= node.specialty.buyPrice;
              player.inventory.specialties[node.specialty.id] =
                (player.inventory.specialties[node.specialty.id] || 0) + 1;
            }
            if (prop.level < 3 && player.money >= upPrice + reserve) {
              player.money -= upPrice;
              prop.level = (prop.level + 1) as 2 | 3;
              prop.maxShieldEnergy += 90;
              prop.shieldEnergy = prop.maxShieldEnergy;
              if (node.type === 'gym' && !prop.specialization) {
                const specs: GymSpec[] = aiDiff === 'hard' ? ['dojo', 'hotspring'] : ['dojo', 'hotspring', 'market'];
                prop.specialization = specs[Math.floor(Math.random() * specs.length)];
              }
              next.logs.unshift(`⬆️ ${player.name} 將【${node.name}】升級到 Lv.${prop.level}！`);
              sfx.playConstruction();
              triggerCoins(-upPrice, next.turnIndex);
              finishTurnWithBeat(next, { delayMs: 2150 });
              return;
            }
          } else {
            // Enemy property -> City pays toll directly; Gym can battle (3-tier AI evaluation!)
            const toll = calculatePropertyToll(next, nodeId, player);
            const ownerIdx = next.players.findIndex((p) => p.id === prop.ownerId);
            const owner = next.players[ownerIdx];

            // Hard AI uses Smoke Ball to dodge expensive enemy Gym tolls if outgunned!
            const myAtkMons = pickBestTeamUids(player, 5)
              .map((u) => player.pokemon.find((m) => m.uid === u))
              .filter((m): m is NonNullable<typeof m> => Boolean(m));
            const defPreview = node.type === 'gym' ? buildGymDefenseSquad(next, nodeId, owner, 5) : [];
            const myCp = calcTeamCP(myAtkMons, player.trainerId);
            const defCp = calcTeamCP(defPreview, owner.trainerId);

            if (aiDiff === 'hard' && node.type === 'gym' && player.inventory.smokeBall > 0 && toll >= 650 && myCp < defCp * 0.85) {
              player.inventory.smokeBall -= 1;
              finishTurnWithBeat(next, { banner: `💨 ${player.name} 丟出煙霧彈閃避過路費！` });
              return;
            }

            let wantFight = false;
            if (node.type === 'gym' && player.energy >= 60) {
              if (aiDiff === 'easy') {
                wantFight = Math.random() < 0.2;
              } else if (aiDiff === 'hard') {
                // Hard AI calculates real CP matchup + uses Siege Horn if owned!
                wantFight = myCp >= defCp * 0.86 || (player.inventory.siegeHorn > 0 && player.energy >= 100);
              } else {
                wantFight =
                  (TRAINER_BY_ID[player.trainerId].aiStyle === 'aggressive' || player.energy >= 100) &&
                  Math.random() < 0.52;
              }
            }

            if (wantFight && player.energy >= 60) {
              const wantSiege =
                player.energy >= 100 &&
                (aiDiff === 'hard' ? myCp >= defCp * 0.92 || player.inventory.siegeHorn > 0 : Math.random() < 0.55);
              const mode: BattleMode = wantSiege ? 'siege' : 'team';
              const eCost = mode === 'siege' ? 100 : 60;
              player.energy -= eCost;
              if (mode === 'siege' && aiDiff === 'hard' && player.inventory.siegeHorn > 0) {
                player.inventory.siegeHorn -= 1;
                player.nextBattleBuff = { ...(player.nextBattleBuff || {}), shieldPierce: 0.5 };
              }
              // If the defending Gym owner is HUMAN, let them choose their defending Pokémon & fight live!
              if (owner.isHuman) {
                const atkUids = pickBestTeamUids(player, 5);
                const defInit = getGarrisonPokemon(owner, nodeId).map((m) => m.uid).slice(0, 5);
                setDefPickUids(defInit);
                sfx.playAlarm();
                next.modal = {
                  type: 'defenderPick',
                  nodeId,
                  attackerId: player.id,
                  defenderId: owner.id,
                  mode,
                  attackerTeamUids: atkUids,
                  energyCost: eCost,
                  toll,
                };
                setState(next);
                return;
              }
              // Real AI-vs-AI 5v5 Auto-Chess Resolution + REAL Siege Gym Conquest!
              const res = resolveHeadlessAutoChess(next, player, owner, nodeId, mode);
              player.nextBattleBuff = undefined;
              if (res.attackerWon) {
                player.winStreak += 1;
                player.battleWins += 1;
                owner.winStreak = 0;
                const { evolved } = grantTeamExp(player, 145);
                for (const ev of evolved) registerSpecies(next, ev.toId, player.id);
                if (mode === 'siege') {
                  clearGymGarrisonForOwner(owner, nodeId);
                  prop.ownerId = player.id;
                  prop.acquiredRound = next.round;
                  prop.shieldEnergy = Math.round(prop.maxShieldEnergy * 0.6);
                  prop.defenderUids = [];
                  const aiParty = getPartyPokemon(player);
                  if (aiParty.length > 1) {
                    const pickCnt = aiParty.length >= 4 ? 2 : 1;
                    const sorted = [...aiParty].sort(
                      (a, b) => calcPokemonCP(a, player.trainerId) - calcPokemonCP(b, player.trainerId),
                    );
                    applyGymGarrison(
                      player,
                      prop,
                      sorted.slice(0, pickCnt).map((m) => m.uid),
                    );
                  }
                  sfx.playConstruction();
                  next.logs.unshift(`🏰 ${player.name} 攻館大勝，奪下了 ${owner.name} 的【${node.name}】！`);
                  flashBanner(`🏰 ${player.name} 攻下了 ${owner.name} 的【${node.name}】！`);
                } else {
                  player.money += 400;
                  triggerCoins(400, next.turnIndex);
                  next.logs.unshift(`⚔️ ${player.name} 挑戰【${node.name}】獲勝免過路費＋₽400！`);
                  flashBanner(`⚔️ ${player.name} 打贏了 ${owner.name} 的道館戰！`);
                }
              } else {
                player.winStreak = 0;
                // Reward successful Gym defense (+1 battleWin + 80 EXP to defender)!
                owner.battleWins += 1;
                const { evolved: defEv } = grantTeamExp(owner, 80);
                for (const ev of defEv) registerSpecies(next, ev.toId, owner.id);
                if (mode === 'siege') prop.shieldEnergy = res.remainingShield;
                const marketMult = prop.specialization === 'market' ? 1.2 : 1.0;
                const fine = Math.round(toll * 1.4 * marketMult);
                player.money -= fine;
                owner.money += fine;
                triggerCoins(-fine, next.turnIndex, ownerIdx);
                next.logs.unshift(`💥 ${player.name} 挑戰【${node.name}】落敗，付給 ${owner.name} ₽${fine}！`);
                finishTurnWithBeat(next, { banner: `💥 ${player.name} 挑戰落敗，付過路費 ₽${fine}！` });
                return;
              }
              setState(next);
              pendingAfterSplashRef.current = () => advanceTurn(next);
              return;
            } else {
              player.money -= toll;
              owner.money += toll;
              triggerCoins(-toll, next.turnIndex, ownerIdx);
              next.logs.unshift(`💰 ${player.name} 付給 ${owner.name} 過路費 ₽${toll}。`);
              finishTurnWithBeat(next, { banner: `💰 ${player.name} 付了過路費 ₽${toll}` });
              return;
            }
          }
          finishTurnWithBeat(next, { delayMs: 520 });
          return;
        }

        if (node.type === 'safari') {
          const candidates = pickSafariCandidates(next.ownedFamilies, 3);
          if (candidates.length === 0) {
            grantTeamExp(player, 240);
            finishTurnWithBeat(next, { banner: `🏋️ ${player.name} 在【${node.name}】完成特訓！` });
          } else {
            // AI picks the strongest affordable candidate from the 3 Safari choices!
            const affordable = candidates
              .map((id) => ({ id, price: getSafariRecruitPrice(id), bst: POKEMON_BY_ID[id]?.bst || 0 }))
              .filter((c) => player.money >= c.price + 600)
              .sort((a, b) => b.bst - a.bst);
            if (affordable.length > 0) {
              const pick = affordable[0];
              const sp = POKEMON_BY_ID[pick.id];
              player.money -= pick.price;
              next.ownedFamilies[sp.familyId] = player.id;
              registerSpecies(next, pick.id, player.id);
              player.pokemon.push(
                createOwnedPokemon(pick.id, 5 + Math.floor(next.round / 4), { round: next.round }),
              );
              triggerCoins(-pick.price, next.turnIndex);
              next.logs.unshift(`🎟️ ${player.name} 在${node.name}花 ₽${pick.price} 選中【${sp.name}】！`);
              finishTurnWithBeat(next, {
                banner: `🎟️ ${player.name} 在樂園花 ₽${pick.price} 領養了【${sp.name}】！`,
                splash: {
                  image: './assets/scenes/wild_forest.jpg',
                  pokemonId: pick.id,
                  trainerPortrait: TRAINER_BY_ID[player.trainerId].portrait,
                },
              });
            } else {
              finishTurnWithBeat(next, { delayMs: 750 });
            }
          }
          return;
        }

        if (node.type === 'wild') {
          const spId = pickWildBaseSpecies(next.ownedFamilies, node.habitat, false);
          if (!spId) {
            grantTeamExp(player, 240);
            next.logs.unshift(`🏋️ ${player.name} 在【${node.name}】進行特訓，全隊大幅升級！`);
            finishTurnWithBeat(next, { banner: `🏋️ ${player.name} 完成全隊特訓！` });
          } else if (player.inventory.pokeBall > 0 && Math.random() < 0.52) {
            player.inventory.pokeBall -= 1;
            const sp = POKEMON_BY_ID[spId];
            next.ownedFamilies[sp.familyId] = player.id;
            registerSpecies(next, spId, player.id);
            player.pokemon.push(createOwnedPokemon(spId, 4 + Math.floor(next.round / 4), { round: next.round }));
            next.logs.unshift(`🔴 ${player.name} 收服了【${sp.name}】！`);
            finishTurnWithBeat(next, {
              banner: `🔴 ${player.name} 收服了【${sp.name}】！`,
              splash: {
                image: './assets/events/catch_gotcha.jpg',
                pokemonId: spId,
                trainerPortrait: TRAINER_BY_ID[player.trainerId].portrait,
              },
            });
          } else {
            next.logs.unshift(`🌿 ${player.name} 探索了${node.name}。`);
            finishTurnWithBeat(next, { delayMs: 750 });
          }
          return;
        }

        if (node.type === 'center' || node.type === 'start') {
          player.pokemon.forEach((m) => (m.hp = m.maxHp));
          player.energy = player.maxEnergy;
          finishTurnWithBeat(next, { banner: `💖 ${player.name} 在${node.name}補滿體力與能量！` });
          return;
        }

        if (node.type === 'mart') {
          // 3-Tier AI Shopping: Easy = Balls only; Normal = Candy/Equip/Balls; Hard = Full Tactical Arsenal!
          const party = getPartyPokemon(player);
          const unequipped = party.find((m) => !m.equippedItem);
          if (aiDiff === 'hard' && player.money >= 2400 && player.inventory.siegeHorn === 0 && Math.random() < 0.38) {
            player.money -= 1400;
            player.inventory.siegeHorn += 1;
            triggerCoins(-1400, next.turnIndex);
            finishTurnWithBeat(next, { banner: `📯 ${player.name} 在商店購入【破城號角】！` });
            return;
          } else if (aiDiff === 'hard' && player.money >= 2100 && player.inventory.fortressShield === 0 && Math.random() < 0.35) {
            player.money -= 1000;
            player.inventory.fortressShield += 1;
            triggerCoins(-1000, next.turnIndex);
            finishTurnWithBeat(next, { banner: `🛡️ ${player.name} 在商店購入【固守結界】！` });
            return;
          } else if (aiDiff !== 'easy' && player.money >= 2400 && party.length > 0 && Math.random() < 0.55) {
            player.money -= 1500;
            const strongest = [...party].sort(
              (a, b) => calcPokemonCP(b, player.trainerId) - calcPokemonCP(a, player.trainerId),
            )[0];
            const { evolved } = applyRareCandy(strongest);
            if (evolved) registerSpecies(next, evolved.toId, player.id);
            triggerCoins(-1500, next.turnIndex);
            finishTurnWithBeat(next, {
              banner: evolved
                ? `🍬 ${player.name} 買了神奇糖果，【${evolved.monName}】進化了！`
                : `🍬 ${player.name} 在商店買了神奇糖果強化夥伴！`,
            });
            return;
          } else if (aiDiff !== 'easy' && player.money >= 2100 && unequipped) {
            const eqChoices = [
              { id: 'lifeOrb', price: 1350, name: '生命寶珠' },
              { id: 'leftovers', price: 1250, name: '吃剩的東西' },
              { id: 'focusSash', price: 1200, name: '氣勢披帶' },
              { id: 'expertBelt', price: 900, name: '專家腰帶' },
            ];
            const pick = eqChoices[Math.floor(Math.random() * eqChoices.length)];
            player.money -= pick.price;
            unequipped.equippedItem = pick.id;
            triggerCoins(-pick.price, next.turnIndex);
            finishTurnWithBeat(next, { banner: `⚔️ ${player.name} 買了【${pick.name}】裝備給夥伴！` });
            return;
          } else if (player.money >= 900) {
            player.money -= 500;
            player.inventory.greatBall += 1;
            player.inventory.pokeBall += 2;
            triggerCoins(-500, next.turnIndex);
            finishTurnWithBeat(next, { banner: `🛒 ${player.name} 在友好商店補給了精靈球！` });
            return;
          }
          finishTurnWithBeat(next, { delayMs: 520 });
          return;
        }

        if (node.type === 'shrine') {
          if (!player.hasMew && !next.ownedFamilies[getActiveMap().mythicalSpeciesId]) {
            player.mewClues = Math.min(3, player.mewClues + 1);
            if (player.mewClues >= 3 && Math.random() < 0.55) {
              player.hasMew = true;
              next.ownedFamilies[getActiveMap().mythicalSpeciesId] = player.id;
              registerSpecies(next, getActiveMap().mythicalSpeciesId, player.id);
              player.pokemon.push(createOwnedPokemon(getActiveMap().mythicalSpeciesId, 14, { friendship: 90, round: next.round }));
              next.logs.unshift(`✨ 驚報！${player.name} 在${getActiveMap().shrineName}收服了傳說幻獸【${getActiveMap().mythicalName}】！！`);
              finishTurnWithBeat(next, { banner: `✨ ${player.name} 收服了幻獸【${getActiveMap().mythicalName}】！！` });
              return;
            } else {
              finishTurnWithBeat(next, { banner: `✨ ${player.name} 在${getActiveMap().shrineName}找到線索 (${player.mewClues}/3)！` });
              return;
            }
          }
          finishTurnWithBeat(next, { delayMs: 520 });
          return;
        }

        if (node.type === 'fortune') {
          const card = pickNextEventCard(next.usedEventIds);
          const variantIdx = Math.floor(Math.random() * card.variants.length);
          const variant = card.variants[variantIdx] || card.variants[0];
          next.usedEventIds = [...next.usedEventIds.slice(-14), card.id];
          const eff = variant.effect({
            money: player.money,
            energy: player.energy,
            hasPokemon: player.pokemon.length > 0,
            isRocket: player.trainerId === 'rocket',
          });
          if (eff.moneyDelta) player.money += eff.moneyDelta;
          if (eff.energyDelta) player.energy = Math.min(player.maxEnergy, player.energy + eff.energyDelta);
          if ((player.trainerId === 'sabrina' || player.trainerId === 'silver')) player.energy = Math.min(player.maxEnergy, player.energy + 25);
          if (eff.expAll) {
            const { evolved } = grantTeamExp(player, eff.expAll);
            for (const ev of evolved) registerSpecies(next, ev.toId, player.id);
          }
          if (eff.healAll) player.pokemon.forEach((m) => (m.hp = m.maxHp));
          if (eff.grantItem && eff.grantCount) {
            (player.inventory[eff.grantItem] as number) += eff.grantCount;
          }
          if (eff.grantItem2 && eff.grantCount2) {
            (player.inventory[eff.grantItem2] as number) += eff.grantCount2;
          }
          if (eff.mewClue) {
            if (!player.hasMew && player.mewClues < 3) {
              player.mewClues = Math.min(3, player.mewClues + 1);
            } else {
              player.energy = Math.min(player.maxEnergy, player.energy + 80);
              grantTeamExp(player, 100);
            }
          }
          if (eff.skipTurn) player.skipTurn = true;
          if (eff.extraRoll) player.freeRollNext = true;
          if (eff.teleportNodeId !== undefined) {
            player.nodeId = findSafeTeleportNode(next.players, eff.teleportNodeId, player.id);
          }
          next.logs.unshift(`🎲 ${player.name} 觸發命運【${card.title}・${variant.tag}】：${eff.summary}`);
          finishTurnWithBeat(next, {
            banner: `${variant.tag}・${player.name}`,
            splash: {
              image: card.illustration,
              pokemonId: card.isCustomArt ? undefined : card.pokemonArtId,
              trainerPortrait: TRAINER_BY_ID[player.trainerId].portrait,
              subBadge: eff.summary,
            },
          });
          return;
        }

        if (node.type === 'league') {
          player.money += 1000;
          const bossCheck = canUnlockFinalBoss(next, player);
          if (bossCheck.unlocked && (player.hasMew || next.round >= 14)) {
            // Fix Mechanic #5: Real Auto-Chess Final Boss simulation using actual trained squad, Bonds & Equipment!
            const wonBoss = resolveHeadlessBossBattle(player);
            if (wonBoss) {
              next.phase = 'finished';
              next.modal = { type: 'victory', winnerId: player.id, reason: 'boss' };
              setState(next);
              return;
            } else {
              grantTeamExp(player, 160);
              finishTurnWithBeat(next, { banner: `👑 ${player.name} 挑戰終極魔王惜敗！` });
              return;
            }
          } else {
            finishTurnWithBeat(next, { banner: `👑 ${player.name} 抵達${getActiveMap().leagueName}獲得聯盟加碼 ₽1,000！` });
            return;
          }
        }

        // Hard AI actually performs strategic Link Trades to activate Bonds or upgrade CP!
        if (node.type === 'trade' && aiDiff === 'hard') {
          const myTradables = player.pokemon.filter((m) => !m.isStarter && !isPokemonGarrisoned(next, m));
          const curBondCnt = evaluateBonds(player.pokemon).activeBonds.length;
          let traded = false;
          for (const rv of next.players) {
            if (traded || rv.bankrupt || rv.id === player.id) continue;
            for (const tm of rv.pokemon) {
              if (tm.isStarter || isPokemonGarrisoned(next, tm) || POKEMON_BY_ID[tm.speciesId]?.isMythical) continue;
              const myOffer = myTradables.find((mm) => {
                const ev = calcFairTradeChance(mm, player.trainerId, tm, rv.trainerId, false, false, false);
                if (ev.chance < 0.45) return false;
                const after = [...player.pokemon.filter((x) => x.uid !== mm.uid), tm];
                const newBond = evaluateBonds(after).activeBonds.length > curBondCnt;
                const betterCp = calcPokemonCP(tm, player.trainerId) > calcPokemonCP(mm, player.trainerId) + 25;
                return newBond || betterCp;
              });
              if (myOffer) {
                const ev = calcFairTradeChance(myOffer, player.trainerId, tm, rv.trainerId, false, false, false);
                if (Math.random() < ev.chance) {
                  const mi = player.pokemon.findIndex((x) => x.uid === myOffer.uid);
                  const ti = rv.pokemon.findIndex((x) => x.uid === tm.uid);
                  if (mi >= 0 && ti >= 0) {
                    const [mOut] = player.pokemon.splice(mi, 1);
                    const [tOut] = rv.pokemon.splice(ti, 1);
                    mOut.friendship = 55;
                    tOut.friendship = 55;
                    player.pokemon.push(tOut);
                    rv.pokemon.push(mOut);
                    next.ownedFamilies[mOut.familyId] = rv.id;
                    next.ownedFamilies[tOut.familyId] = player.id;
                    registerSpecies(next, mOut.speciesId, rv.id);
                    registerSpecies(next, tOut.speciesId, player.id);
                    traded = true;
                    finishTurnWithBeat(next, {
                      banner: `🔄 ${player.name} 與 ${rv.name} 交換了【${POKEMON_BY_ID[tOut.speciesId].name}】！`,
                      splash: {
                        image: './assets/scenes/trade_manga.jpg',
                        pokemonId: tOut.speciesId,
                        trainerPortrait: TRAINER_BY_ID[player.trainerId].portrait,
                      },
                    });
                    return;
                  }
                }
              }
            }
          }
        }

        // Trade center or fallback for AI
        finishTurnWithBeat(next, { banner: `🔄 ${player.name} 路過【${node.name}】` });
        return;
      }

      // ===== HUMAN PLAYER RICH INTERACTIVE SCENES! =====
      if (node.type === 'gym' || node.type === 'town') {
        const prop = next.properties[nodeId];
        if (node.type === 'town' && prop?.ownerId && prop.ownerId !== player.id) {
          // Enemy City -> Direct Toll Payment (No Battle Option!)
          const toll = calculatePropertyToll(next, nodeId, player);
          next.modal = { type: 'townToll', nodeId, ownerId: prop.ownerId, toll };
        } else {
          next.modal = { type: 'property', nodeId };
        }
      } else if (node.type === 'safari') {
        const candidates = pickSafariCandidates(next.ownedFamilies, 3);
        if (candidates.length > 0) {
          next.modal = { type: 'safari', nodeId, candidateIds: candidates };
        } else {
          next.modal = { type: 'wild', nodeId, speciesId: null, isTraining: true };
        }
      } else if (node.type === 'wild') {
        const allowLeg = node.habitat === 'power' || node.habitat === 'volcano';
        const spId = pickWildBaseSpecies(next.ownedFamilies, node.habitat, allowLeg);
        const allCaught = getUnownedBaseCount(next.ownedFamilies) === 0 && !spId;
        next.modal = { type: 'wild', nodeId, speciesId: spId, isTraining: allCaught || !spId };
      } else if (node.type === 'mart') {
        next.modal = { type: 'shop', nodeId };
      } else if (node.type === 'trade') {
        next.modal = { type: 'trade', nodeId };
      } else if (node.type === 'fortune') {
        const card = pickNextEventCard(next.usedEventIds);
        const variantIdx = Math.floor(Math.random() * card.variants.length);
        next.usedEventIds = [...next.usedEventIds.slice(-14), card.id];
        next.modal = { type: 'event', nodeId, card, variantIdx };
      } else if (node.type === 'shrine') {
        next.modal = { type: 'mewShrine', nodeId };
      } else if (node.type === 'league') {
        next.modal = { type: 'bossGate', nodeId };
      } else if (node.type === 'center' || node.type === 'start') {
        const fee = node.type === 'start' || (player.trainerId === 'brock' || player.trainerId === 'jasmine') ? 0 : 300;
        if (player.money >= fee) player.money -= fee;
        player.pokemon.forEach((m) => {
          m.hp = m.maxHp;
          m.friendship = Math.min(100, m.friendship + 5);
        });
        player.energy = player.maxEnergy;
        sfx.playFanfare();
        if (fee > 0) triggerCoins(-fee, next.turnIndex);
        finishTurnWithBeat(next, {
          banner:
            fee === 0
              ? `💖 ${node.name}免費補滿全隊體力與 ⚡能量！`
              : `💖 寶可夢中心（₽300）：全隊回復滿血 ＋ ⚡能量全滿！`,
        });
        return;
      }

      setState(next);
    },
    [advanceTurn, finishTurnWithBeat, flashBanner, triggerCoins],
  );

  // Step-by-step animated walker (handles forks & passing Indigo Plateau salary!)
  const walkStep = useCallback(
    (curState: GameState, fromId: number, toId: number, remainingAfter: number) => {
      const player = curState.players[curState.turnIndex];
      sfx.playStep();
      const start = performance.now();
      const duration = player.isHuman ? 260 : 190;

      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration);
        setMovingAnim({ playerId: player.id, fromNodeId: fromId, toNodeId: toId, progress: p });
        if (p < 1) {
          moveTimerRef.current = requestAnimationFrame(tick);
        } else {
          setMovingAnim(null);
          const next = cloneState(curState);
          const pl = next.players[next.turnIndex];
          pl.nodeId = toId;
          next.stepsRemaining = remainingAfter;

          // Passing Indigo Plateau (#26) ALWAYS pays salary + auto-sells specialties (non-blocking coin FX only so it NEVER covers walking/modal animations!)
          if (toId === 26) {
            const bonus = 1200;
            let specProfit = 0;
            for (const [specId, qty] of Object.entries(pl.inventory.specialties)) {
              if (qty > 0) {
                const origin = KANTO_NODES.find((n) => n.specialty?.id === specId);
                if (origin?.specialty) {
                  specProfit += Math.round(origin.specialty.buyPrice * origin.specialty.sellMultiplier) * qty;
                }
                pl.inventory.specialties[specId] = 0;
              }
            }
            const totalGain = bonus + specProfit;
            pl.money += totalGain;
            pl.energy = Math.min(pl.maxEnergy, pl.energy + 60);
            triggerCoins(
              totalGain,
              next.turnIndex,
              undefined,
              specProfit > 0 ? `👑 俸祿+特產 +₽${totalGain.toLocaleString()}` : `👑 ${getActiveMap().leagueName}俸祿 +₽1,200`,
            );
          }

          // Roadblock Trap Hit! Stops player immediately on this tile!
          if (next.roadblocks?.includes(toId)) {
            next.roadblocks = next.roadblocks.filter((id) => id !== toId);
            next.stepsRemaining = 0;
            sfx.playAlarm();
            showSplash({
              image: './assets/events/trap_toll.jpg',
              badge: `🚧 踩到路障！`,
              subBadge: `${pl.name} 強制停步！`,
              accent: 'linear-gradient(135deg, #ea580c, #dc2626)',
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
              autoCloseMs: 2000,
            });
            setState(next);
            pendingAfterSplashRef.current = () => advanceTurn(next);
            return;
          }

          if (remainingAfter <= 0) {
            // Crisp 260ms landing beat: player plants feet clearly on tile BEFORE event/modal pops!
            next.turnPhase = 'resolving';
            setState(next);
            if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
            beatTimerRef.current = window.setTimeout(() => resolveLanding(next, toId), 260);
            return;
          }

          const node = NODE_BY_ID[toId];
          if (node.next.length > 1) {
            // Strategic Fork!
            if (pl.isHuman) {
              next.modal = { type: 'fork', nodeId: toId, options: node.next, stepsLeft: remainingAfter };
              setState(next);
              return;
            } else {
              // 3-Tier AI smart fork choice
              const choice = pickAiForkChoice(next, pl, node.next, next.config.aiDifficulty || 'normal');
              setState(next);
              walkStep(next, toId, choice, remainingAfter - 1);
              return;
            }
          }

          setState(next);
          walkStep(next, toId, node.next[0], remainingAfter - 1);
        }
      };

      moveTimerRef.current = requestAnimationFrame(tick);
    },
    [advanceTurn, flashBanner, resolveLanding, showSplash, triggerCoins],
  );

  // Trigger 3D Dice Roll
  const handleRollDice = useCallback(() => {
    if (!state || state.phase !== 'playing' || state.turnPhase !== 'ready' || state.modal) return;
    const next = cloneState(state);
    const pl = next.players[next.turnIndex];
    let kind: DiceKind = next.selectedDice;
    const aiDiff: AiDifficulty = next.config.aiDifficulty || 'normal';
    if (!pl.isHuman) {
      // Hard AI proactively uses tactical items (Fortress Shield, Rare Candy, Roadblock, Energy Drink, Potion) before rolling!
      if (aiDiff === 'hard') {
        if (pl.inventory.fortressShield > 0) {
          const weakGym = Object.values(next.properties).find(
            (pr) => pr.ownerId === pl.id && NODE_BY_ID[pr.nodeId]?.type === 'gym' && pr.shieldEnergy < pr.maxShieldEnergy * 0.55,
          );
          if (weakGym) {
            pl.inventory.fortressShield -= 1;
            weakGym.shieldEnergy = weakGym.maxShieldEnergy;
            pl.pokemon.forEach((m) => {
              if (m.assignedNodeId === weakGym.nodeId) m.hp = m.maxHp;
            });
          }
        }
        if (pl.inventory.rareCandy > 0 && pl.pokemon.length > 0) {
          pl.inventory.rareCandy -= 1;
          const top = [...pl.pokemon].sort((a, b) => calcPokemonCP(b, pl.trainerId) - calcPokemonCP(a, pl.trainerId))[0];
          const { evolved } = applyRareCandy(top);
          if (evolved) registerSpecies(next, evolved.toId, pl.id);
        }
        if (pl.inventory.energyDrink > 0 && pl.energy < 140) {
          pl.inventory.energyDrink -= 1;
          pl.energy = Math.min(pl.maxEnergy, pl.energy + 120);
        }
        if (pl.inventory.potion > 0 && pl.pokemon.some((m) => m.hp < m.maxHp * 0.55)) {
          pl.inventory.potion -= 1;
          pl.pokemon.forEach((m) => (m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.6))));
        }
        if (pl.inventory.roadblock > 0) {
          pl.inventory.roadblock -= 1;
          const n1 = NODE_BY_ID[pl.nodeId].next[0];
          const tgt = NODE_BY_ID[n1]?.next[0] ?? n1;
          if (!next.roadblocks) next.roadblocks = [];
          if (!next.roadblocks.includes(tgt)) next.roadblocks.push(tgt);
        }
        if (pl.inventory.ultraDice > 0 && Math.random() < 0.5) kind = 'ultra';
        else if (pl.inventory.greatDice > 0 && Math.random() < 0.55) kind = 'great';
      } else if (aiDiff === 'normal' && pl.inventory.greatDice > 0 && Math.random() < 0.45) {
        kind = 'great';
      }
    }

    if (kind === 'great') {
      if (pl.inventory.greatDice > 0) pl.inventory.greatDice -= 1;
      else kind = 'poke';
    } else if (kind === 'ultra') {
      if (pl.inventory.ultraDice > 0) pl.inventory.ultraDice -= 1;
      else kind = 'poke';
    }

    const rolled = rollDiceValue(kind);
    next.selectedDice = kind;
    next.diceValue = rolled;
    next.stepsRemaining = rolled;
    next.turnPhase = 'rolling';
    sfx.playDiceRoll();
    setState(next);
  }, [state]);

  const handleDiceAnimationDone = useCallback(() => {
    if (!state || state.turnPhase !== 'rolling' || !state.diceValue) return;
    const rolledSteps = state.diceValue;
    const next = cloneState(state);
    next.turnPhase = 'moving';
    next.selectedDice = 'poke';
    const pl = next.players[next.turnIndex];
    const curNode = NODE_BY_ID[pl.nodeId];

    if (curNode.next.length > 1 && pl.isHuman) {
      next.modal = {
        type: 'fork',
        nodeId: curNode.id,
        options: curNode.next,
        stepsLeft: rolledSteps,
      };
      setState(next);
      return;
    }

    const firstTarget = pl.isHuman
      ? curNode.next[0]
      : pickAiForkChoice(next, pl, curNode.next, next.config.aiDifficulty || 'normal');
    setState(next);
    walkStep(next, curNode.id, firstTarget, rolledSteps - 1);
  }, [state, walkStep]);

  // Helper to show evolution celebration if team EXP triggered an evolution, else finish turn with crisp multi-beat pacing!
  const applyExpAndAdvance = (
    next: GameState,
    player: PlayerState,
    exp: number,
    extraRoll = false,
    banner?: string,
    splash?: Partial<Omit<MangaEventSplashData, 'id' | 'badge'>>,
  ) => {
    const { evolved } = grantTeamExp(player, exp);
    for (const ev of evolved) {
      registerSpecies(next, ev.toId, player.id);
    }
    if (evolved.length > 0 && player.isHuman) {
      const ev = evolved[0];
      sfx.playFanfare();
      sfx.playCry(ev.toId);
      next.modal = {
        type: 'evolution',
        playerId: player.id,
        fromId: ev.fromId,
        toId: ev.toId,
        monName: ev.monName,
      };
      setState(next);
    } else {
      finishTurnWithBeat(next, { banner, splash, extraRoll });
    }
  };

  // Use Balanced Trainer Active Skill (Used by BOTH Human & AI with Manga Cut-In Splash!)
  const handleUseActiveSkill = useCallback(() => {
    if (!state || state.turnPhase !== 'ready' || state.modal) return;
    const next = cloneState(state);
    const pl = next.players[next.turnIndex];
    const def = TRAINER_BY_ID[pl.trainerId];
    if (pl.activeCooldownLeft > 0) return;

    pl.activeCooldownLeft = def.activeCooldown;
    sfx.playFanfare();
    let subBadge = '';

    switch (pl.trainerId) {
      case 'ash':
        pl.pokemon.forEach((m) => (m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.35))));
        pl.energy = Math.min(pl.maxEnergy, pl.energy + 60);
        pl.nextBattleBuff = { ...(pl.nextBattleBuff || {}), critBonus: 0.3 };
        subBadge = 'HP+35%・暴擊+30%・+60⚡';
        break;
      case 'red':
      case 'gold': {
        const { evolved } = grantTeamExp(pl, 80);
        for (const ev of evolved) registerSpecies(next, ev.toId, pl.id);
        pl.nextBattleBuff = { ...(pl.nextBattleBuff || {}), dmgBonus: 0.15 };
        subBadge = 'EXP+80・下戰傷害+15%';
        if (evolved.length > 0 && pl.isHuman) {
          next.modal = { type: 'evolution', playerId: pl.id, ...evolved[0] };
        }
        break;
      }
      case 'misty':
      case 'whitney':
        pl.money += 1100;
        triggerCoins(1100, next.turnIndex);
        Object.values(next.properties).forEach((pr) => {
          if (pr.ownerId === pl.id) pr.shieldEnergy = Math.min(pr.maxShieldEnergy, pr.shieldEnergy + 100);
        });
        subBadge = '+₽1,100・全館護盾+100';
        break;
      case 'rocket': {
        const targets = next.players.filter((o) => !o.bankrupt && o.id !== pl.id);
        const victim = targets[Math.floor(Math.random() * targets.length)];
        let stolen = 0;
        if (victim) {
          // Bug #2 Fix: Never steal more than victim's actual positive cash (cannot push broke player into bankruptcy!)
          stolen = Math.min(500, Math.max(0, victim.money));
          if (stolen > 0) {
            victim.money -= stolen;
            pl.money += stolen;
            const vIdx = next.players.findIndex((x) => x.id === victim.id);
            triggerCoins(-stolen, vIdx, next.turnIndex);
          }
        }
        if (Math.random() < 0.5) {
          pl.inventory.greatBall += 1;
          subBadge = stolen > 0 ? `偷走 ₽${stolen} ＋ 超級球×1` : '超級球×1';
        } else {
          pl.inventory.smokeBall += 1;
          subBadge = stolen > 0 ? `偷走 ₽${stolen} ＋ 煙霧彈×1` : '煙霧彈×1';
        }
        break;
      }
      case 'cynthia':
        pl.energy = Math.min(pl.maxEnergy, pl.energy + 80);
        pl.nextBattleBuff = { ...(pl.nextBattleBuff || {}), dmgBonus: 0.3 };
        subBadge = '下戰全隊傷害 +30%・+80⚡';
        break;
      case 'brock':
      case 'jasmine':
        pl.money += 500;
        triggerCoins(500, next.turnIndex);
        Object.values(next.properties).forEach((pr) => {
          if (pr.ownerId === pl.id) pr.shieldEnergy = pr.maxShieldEnergy;
        });
        pl.pokemon.forEach((m) => {
          if (m.assignedNodeId !== undefined) m.hp = m.maxHp;
        });
        subBadge = '守軍滿血滿盾・+₽500';
        break;
      case 'sabrina':
      case 'silver':
        if (Math.random() < 0.5) {
          pl.inventory.remoteDice += 1;
          subBadge = '遙控骰×1・+30⚡';
        } else {
          pl.inventory.greatDice += 1;
          subBadge = '銀色骰×1・+30⚡';
        }
        pl.energy = Math.min(pl.maxEnergy, pl.energy + 30);
        break;
      case 'lance':
      case 'clair':
        pl.money += 900;
        triggerCoins(900, next.turnIndex);
        pl.energy = Math.min(pl.maxEnergy, pl.energy + 80);
        pl.nextBattleBuff = { ...(pl.nextBattleBuff || {}), shieldPierce: 0.5 };
        subBadge = '+₽900・破盾 50%・+80⚡';
        break;
    }

    showSplash({
      image: TRAINER_SKILL_BG[pl.trainerId],
      badge: `⚡ ${pl.name}・${def.activeName}`,
      subBadge,
      accent: `linear-gradient(135deg, ${def.color}, #f59e0b)`,
      trainerPortrait: def.portrait,
      pokemonId: def.partnerId,
      isSkillCutIn: true,
      autoCloseMs: 2000,
    });
    setState(next);
  }, [state, showSplash, triggerCoins]);

  // AI auto-trigger: fires Trainer Active Skill when off cooldown, then rolls dice with crisp rhythm!
  useEffect(() => {
    if (!state || state.phase !== 'playing' || state.turnPhase !== 'ready' || state.modal || eventSplash) return;
    const cur = state.players[state.turnIndex];
    if (cur && !cur.isHuman) {
      aiTimerRef.current = window.setTimeout(() => {
        const diff = state.config.aiDifficulty || 'normal';
        const useSkill =
          cur.activeCooldownLeft === 0 &&
          (diff === 'hard'
            ? state.round >= 1
            : diff === 'easy'
              ? state.round >= 3 && Math.random() < 0.45
              : state.round >= 2);
        if (useSkill) {
          handleUseActiveSkill();
        } else {
          handleRollDice();
        }
      }, 780);
      return () => {
        if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      };
    }
  }, [state, eventSplash, handleRollDice, handleUseActiveSkill]);

  // Cleanup animation frames & beat timers on unmount
  useEffect(() => {
    return () => {
      if (moveTimerRef.current) cancelAnimationFrame(moveTimerRef.current);
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      if (beatTimerRef.current) clearTimeout(beatTimerRef.current);
      if (splashTimerRef.current) clearTimeout(splashTimerRef.current);
    };
  }, []);

  // Fast GPU-Decoded Asset Preloader Screen (Morandi Acrylic-Marker Kanto Welcome Cover!)
  if (!assetsReady) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center bg-[#DCE6E9] bg-cover bg-center p-6 text-center"
        style={{
          backgroundImage: `linear-gradient(rgba(246, 241, 231, 0.22), rgba(246, 241, 231, 0.34)), url('./assets/bg/loading_cover.jpg')`,
        }}
      >
        <div className="n-plaque flex w-full max-w-md flex-col items-center rounded-3xl p-7">
          <PokeBallIcon className="h-18 w-18 animate-bounce" />
          <div className="n-stroke mt-3.5 text-3xl font-black text-[#E8CF96]">
            阿冬的寶可夢大富翁
          </div>
          <div className="mt-5 h-5 w-full overflow-hidden rounded-full border-[3px] border-[#3B3532] bg-[#ECE5D8]">
            <div
              className="h-full bg-gradient-to-r from-[#8EB395] via-[#DFC487] to-[#D68E84] transition-all duration-150"
              style={{ width: `${loadPct}%` }}
            />
          </div>
          <div className="mt-2.5 text-base font-black text-[#3B3532]">
            載入關都手繪世界… {loadPct}%
          </div>
        </div>
      </div>
    );
  }

  // Setup & Draft Phases (Illustrated Game Guide appears right before Character Select, skippable!)
  if (!state || state.phase === 'setup') {
    if (showGuide) {
      return <GuideScreen onComplete={() => setShowGuide(false)} />;
    }
    return (
      <SetupScreen
        hasSavedGame={hasSaved}
        onStartGame={handleStartNewGame}
        onResumeSaved={handleResumeSaved}
        onOpenGuide={() => setShowGuide(true)}
      />
    );
  }

  if (state.phase === 'draft') {
    return (
      <DraftCeremony
        state={state}
        reveals={draftReveals}
        onDone={() =>
          setState((s) => (s ? { ...s, phase: 'playing', turnPhase: 'ready' } : s))
        }
      />
    );
  }

  const activePlayer = state.players[state.turnIndex];
  const activeNode = NODE_BY_ID[activePlayer.nodeId];
  const activeTrainerDef = TRAINER_BY_ID[activePlayer.trainerId];

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Mobile Portrait Rotate Prompt */}
      <div className="portrait-warning fixed inset-0 z-[100] flex-col items-center justify-center bg-emerald-950/95 p-8 text-center text-white">
        <div className="text-6xl mb-4 animate-bounce">📱🔄</div>
        <h2 className="text-2xl font-black text-amber-300">請將手機轉為橫屏遊玩！</h2>
        <p className="mt-2 text-sm text-emerald-100">旋轉至橫屏即可遊玩</p>
      </div>

      {/* FULL-SCREEN HAND-DRAWN MANGA RICHMAN-4 KANTO BOARD */}
      <RichmanBoard
        state={state}
        movingAnim={movingAnim}
        onInspectProperty={(nid) => {
          sfx.playClick();
          setInspectNodeId(nid);
        }}
        onChooseFork={(targetNodeId) => {
          if (state.modal?.type !== 'fork') return;
          const steps = state.modal.stepsLeft;
          const from = state.modal.nodeId;
          const next = cloneState(state);
          next.modal = null;
          setState(next);
          walkStep(next, from, targetNodeId, steps - 1);
        }}
      />

      {/* FLYING GOLD COINS + CONFETTI VFX OVERLAY */}
      <FxOverlay bursts={coinBursts} confettiKey={confettiKey} />

      {/* HAND-DRAWN MANGA EVENT SPLASH POPUP (2.0s Dwell + Click Anywhere to Skip Immediately!) */}
      {eventSplash && (
        <MangaEventSplash
          splash={eventSplash}
          onDismiss={handleDismissSplash}
        />
      )}

      {/* 3D TUMBLING DICE RIGHT OVER THE BOARD */}
      <Dice3D
        value={state.diceValue || 1}
        kind={state.selectedDice}
        rolling={state.turnPhase === 'rolling'}
        onComplete={handleDiceAnimationDone}
      />

      {/* CLEAN TOP MANGA CORNER HUD (No Prose Banner!) */}
      <div className="top-hud pointer-events-none fixed left-0 right-0 top-0 z-20 flex items-start justify-between p-3.5">
        {/* Top-Left: Comic Turn Plaque */}
        <div className="top-turn pointer-events-auto flex items-center gap-2.5 rounded-2xl border-4 border-slate-950 bg-amber-50/95 px-4 py-1.5 shadow-[4px_4px_0_#0f172a]">
          <PokeBallIcon className="w-7 h-7" />
          <span className="text-lg font-black text-slate-950">
            Turn {state.round}
            {state.config.maxRounds > 0 ? `/${state.config.maxRounds}` : ''}
          </span>
          <span className="text-amber-500 text-lg">•</span>
          <span className="text-lg font-black text-amber-800">{activeNode.name.split('・')[0]}</span>
        </div>

        {/* Top-Right: Circular Comic Menu Icons */}
        <div className={`top-menu pointer-events-auto flex items-center gap-2 ${mobileMenuOpen ? 'top-menu-open' : ''}`}>
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="mobile-menu-toggle top-menu-btn items-center justify-center rounded-2xl border-4 border-slate-950 bg-amber-50/95 text-lg font-black text-slate-900 shadow-[3px_3px_0_#0f172a] cursor-pointer"
            title="選單"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
          <div className="top-menu-items flex items-center gap-2">
          {[
            { id: 'team', icon: <PokeBallIcon className="w-7 h-7" />, title: '隊伍' },
            { id: 'bonds', icon: <BondIcon className="w-7 h-7" />, title: '羈絆' },
            { id: 'pokedex', icon: <GymIcon className="w-7 h-7" />, title: '圖鑑' },
            { id: 'quest', icon: <CrownIcon className="w-7 h-7" />, title: `${getActiveMap().mythicalName}任務` },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => {
                sfx.playClick();
                setDrawerTab(btn.id as typeof drawerTab);
                setMobileMenuOpen(false);
              }}
              title={btn.title}
              className="top-menu-btn flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-slate-950 bg-amber-50/95 shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-0.5 cursor-pointer"
            >
              {btn.icon}
            </button>
          ))}

          <button
            onClick={() => {
              const nextMuted = !state.muted;
              sfx.setMuted(nextMuted);
              setState((s) => (s ? { ...s, muted: nextMuted } : s));
            }}
            className="top-menu-btn flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-slate-950 bg-amber-50/95 text-xl shadow-[3px_3px_0_#0f172a] cursor-pointer"
            title="音效與音樂"
          >
            {state.muted ? '🔇' : '🔊'}
          </button>
          <button
            onClick={() => setState((s) => (s ? { ...s, phase: 'setup' } : s))}
            className="top-menu-btn flex h-12 w-12 items-center justify-center rounded-2xl border-4 border-slate-950 bg-amber-50/95 text-lg font-black text-slate-900 shadow-[3px_3px_0_#0f172a] cursor-pointer"
            title="選單"
          >
            ☰
          </button>
          </div>
        </div>
      </div>

      {/* FORK CHOICE FLOATING PROMPT */}
      {state.modal?.type === 'fork' && (
        <div className="fork-prompt n-plaque fixed bottom-[144px] left-1/2 z-30 -translate-x-1/2 flex items-center gap-4 rounded-3xl px-6 py-4">
          {state.modal.options.map((optId) => {
            const target = NODE_BY_ID[optId];
            return (
              <button
                key={optId}
                onClick={() => {
                  const steps = state.modal?.type === 'fork' ? state.modal.stepsLeft : 1;
                  const from = state.modal?.type === 'fork' ? state.modal.nodeId : activePlayer.nodeId;
                  const next = cloneState(state);
                  next.modal = null;
                  setState(next);
                  walkStep(next, from, optId, steps - 1);
                }}
                className="n-btn rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 px-7 py-3 text-xl font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">{target.name.split('・')[0]} ▸</span>
              </button>
            );
          })}
        </div>
      )}

      {/* FLOATING ACTION DOCK RIGHT ABOVE ENLARGED MANGA PROTAGONIST BAR: Skill + Bag + White/Silver/Gold 3-Dice + ROLL!! */}
      <div className="action-dock pointer-events-none fixed bottom-[126px] right-32 z-20 flex flex-col items-end gap-2">
        {activePlayer.isHuman && state.turnPhase === 'ready' && !state.modal && (
          <div className="dock-row pointer-events-auto flex items-center gap-2">
            {/* Strategy Item Bag Button */}
            <button
              onClick={() => {
                sfx.playClick();
                setShowItemBag(true);
              }}
              className="n-btn flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-base font-black text-slate-950 cursor-pointer whitespace-nowrap"
            >
              <span className="text-xl">🎒</span>
              <span>道具</span>
            </button>

            {/* Trainer Active Skill Button */}
            <button
              disabled={activePlayer.activeCooldownLeft > 0}
              onClick={handleUseActiveSkill}
              title={activeTrainerDef.activeDesc}
              className="n-btn flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-purple-500 to-indigo-700 px-4 py-2 text-base font-black text-white cursor-pointer whitespace-nowrap"
            >
              <span>⚡</span>
              <span className="n-stroke-sm">
                {activeTrainerDef.activeName}
                {activePlayer.activeCooldownLeft > 0 ? ` (${activePlayer.activeCooldownLeft})` : ''}
              </span>
            </button>
          </div>
        )}

        <div className="dock-dice-row pointer-events-auto flex items-center gap-2.5">
          {/* 3 Distinct Tactile Dice Selector Cards: WHITE (1-6) / SILVER (1-9) / GOLD (1-12)! */}
          {activePlayer.isHuman && state.turnPhase === 'ready' && !state.modal && (
            <div className="flex items-center gap-2">
              {(
                [
                  {
                    k: 'poke' as DiceKind,
                    label: '1-6',
                    cnt: '∞',
                    bg: 'from-white via-slate-50 to-slate-200',
                    dot: 'bg-slate-900',
                    ring: 'ring-amber-400',
                  },
                  {
                    k: 'great' as DiceKind,
                    label: '1-9',
                    cnt: activePlayer.inventory.greatDice,
                    bg: 'from-slate-200 via-slate-300 to-slate-400',
                    dot: 'bg-sky-700',
                    ring: 'ring-sky-400',
                  },
                  {
                    k: 'ultra' as DiceKind,
                    label: '1-12',
                    cnt: activePlayer.inventory.ultraDice,
                    bg: 'from-yellow-200 via-amber-400 to-yellow-600',
                    dot: 'bg-amber-950',
                    ring: 'ring-yellow-300',
                  },
                ]
              ).map((d) => {
                const selected = state.selectedDice === d.k;
                const disabled = d.k !== 'poke' && d.cnt === 0;
                return (
                  <button
                    key={d.k}
                    disabled={disabled}
                    onClick={() => {
                      sfx.playClick();
                      setState((s) => (s ? { ...s, selectedDice: d.k } : s));
                    }}
                    className={`dice-btn relative flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-4 border-slate-950 bg-gradient-to-br ${d.bg} shadow-[4px_4px_0_#0f172a] transition cursor-pointer disabled:opacity-65 disabled:grayscale ${
                      selected ? `scale-110 ring-4 ${d.ring} -translate-y-1` : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    {/* Crisp 3D-feel Dice Icon */}
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-md border-2 border-slate-900/40 bg-white/40">
                      <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                      <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                      <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                      <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                    </div>
                    <span className="mt-0.5 text-xs font-black text-slate-950 leading-none">{d.label}</span>
                    {d.k !== 'poke' && (
                      <span className="dice-count absolute -right-2 -top-2 rounded-full border-2 border-slate-950 bg-slate-900 px-1.5 text-[10px] font-black text-white">
                        ×{d.cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Bold Manga Red ROLL!! Button */}
          <button
            disabled={!activePlayer.isHuman || state.turnPhase !== 'ready' || Boolean(state.modal)}
            onClick={handleRollDice}
            className="roll-btn n-roll-hex flex h-16 items-center gap-2.5 rounded-2xl px-8 text-white disabled:opacity-45 cursor-pointer"
          >
            <DiceIcon className="w-8 h-8 drop-shadow" />
            <span className="n-stroke text-3xl font-black tracking-wider">ROLL!!</span>
          </button>
        </div>
      </div>

      {/* ENLARGED MANGA 4-SLOT PROTAGONIST HUD BAR WITH INTERACTIVE TOKEN BOUNCE FX! */}
      <div className="hud-bar manga-hud-bar pointer-events-auto fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 gap-3 px-3.5 py-2.5">
        {state.players.map((pl, idx) => {
          const isTurn = idx === state.turnIndex;
          const ownedCount = Object.values(state.properties).filter((pr) => pr.ownerId === pl.id).length;
          return (
            <button
              key={pl.id}
              onClick={() => {
                sfx.playClick();
                if (pl.id === activePlayer.id) setDrawerTab('team');
              }}
              className={`hud-card relative flex items-center gap-3 rounded-2xl px-3 py-1.5 text-left transition-all duration-200 cursor-pointer ${
                isTurn
                  ? 'manga-slot-active bg-gradient-to-br from-[#FAF6EE] via-[#F4ECDC] to-[#EFE3C8] -translate-y-1.5'
                  : pl.bankrupt
                    ? 'manga-slot bg-[#D6D2CA] opacity-40 grayscale'
                    : 'manga-slot bg-[#F5F0E6]/92 saturate-[0.65] brightness-[0.97] opacity-90 hover:opacity-100 hover:saturate-100'
              }`}
            >
              {/* Active Turn Morandi Comic Badges (1P + ACTIVE) */}
              {isTurn && (
                <>
                  <span className="hud-badge-p pointer-events-none absolute -top-3.5 left-2 z-20 -rotate-3 rounded-lg border-[2.5px] border-[#3B3532] bg-[#ECD8A4] px-2 py-0.5 text-xs font-black text-[#3B3532] shadow">
                    {idx + 1}P
                  </span>
                  <span className="hud-badge-active pointer-events-none absolute -top-3.5 right-3 z-20 -skew-x-12 border-[2.5px] border-[#3B3532] bg-gradient-to-r from-[#E4CA8D] to-[#EFE0B8] px-2.5 py-0.5 text-[11px] font-black tracking-wider text-[#3B3532] shadow">
                    <span className="inline-block skew-x-12">ACTIVE</span>
                  </span>
                </>
              )}

              {/* Morandi Acrylic-Marker Trainer Face Avatar */}
              <div
                className={`hud-avatar relative shrink-0 overflow-hidden rounded-xl border-[3px] border-[#3B3532] bg-[#FAF6EE] shadow-[3px_3px_0_rgba(59,53,50,0.75)] transition-transform duration-200 ${
                  isTurn ? 'h-[86px] w-[86px] -mt-3 ring-3 ring-[#E6CF96]' : 'h-[78px] w-[78px]'
                }`}
              >
                <img
                  src={TRAINER_BY_ID[pl.trainerId].portrait}
                  alt={pl.name}
                  style={{ objectPosition: TRAINER_AVATAR_POS[pl.trainerId] }}
                  className="relative h-full w-full object-cover scale-125"
                />
              </div>

              {/* Bold Trainer Name + Chunky 2x2 Interactive Animated Stat Tokens! */}
              <div className="min-w-0 flex-1">
                <div className="hud-name-row flex items-center gap-1.5 border-b-2 border-slate-900/15 pb-1">
                  <span
                    className="text-lg font-black tracking-wide truncate leading-none"
                    style={{ color: isTurn ? pl.color : '#1e293b' }}
                  >
                    {pl.trainerId === 'rocket' ? '火箭隊' : pl.name}
                  </span>
                  {pl.nextBattleBuff && (
                    <span className="shrink-0 rounded-md border-2 border-slate-950 bg-rose-600 px-1.5 py-0.2 text-[10px] font-black text-white">
                      BUFF
                    </span>
                  )}
                </div>

                <div className="hud-stats mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-sm sm:text-base">
                  <AnimatedStatToken
                    value={pl.money}
                    prefix="₽"
                    icon={<CoinIcon className="w-5 h-5" />}
                    colorClass="text-slate-950"
                  />
                  <AnimatedStatToken
                    value={pl.energy}
                    icon={<EnergyIcon className="w-5 h-5" />}
                    colorClass="text-amber-700"
                  />
                  <AnimatedStatToken
                    value={pl.pokemon.length}
                    icon={<PokeBallIcon className="w-5 h-5" />}
                    colorClass="text-rose-700"
                  />
                  <AnimatedStatToken
                    value={ownedCount}
                    icon={<GymIcon className="w-5 h-5" />}
                    colorClass="text-sky-700"
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ===== INTERACTIVE MODALS ===== */}

      {/* 1. Property Modal (Gym / Town) */}
      {state.modal?.type === 'property' && (
        <PropertyModal
          state={state}
          player={activePlayer}
          nodeId={state.modal.nodeId}
          justCaptured={state.modal.justCaptured}
          onBuyProperty={(defenderUids) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const node = NODE_BY_ID[nodeId];
            const prop = next.properties[nodeId];
            const rawPrice = node.basePrice || 1200;
            const price = node.type === 'gym' && pl.trainerId === 'misty' ? Math.round(rawPrice * 0.85) : rawPrice;
            if (pl.money < price) return;
            pl.money -= price;
            prop.ownerId = pl.id;
            prop.acquiredRound = next.round;
            // Brock's passive: +30% Max Shield Energy on Gyms!
            if (node.type === 'gym' && (pl.trainerId === 'brock' || pl.trainerId === 'jasmine')) {
              prop.maxShieldEnergy = Math.round(180 * 1.3);
            }
            prop.shieldEnergy = prop.maxShieldEnergy;
            applyGymGarrison(pl, prop, defenderUids);
            sfx.playConstruction();
            triggerCoins(-price, next.turnIndex);
            triggerConfetti();
            // Let the Richman-4 construction crew animation play unobstructed on the map for 2.15s!
            const { evolved } = grantTeamExp(pl, 90);
            for (const ev of evolved) registerSpecies(next, ev.toId, pl.id);
            if (evolved.length > 0 && pl.isHuman) {
              next.modal = null;
              next.turnPhase = 'resolving';
              setState(next);
              if (beatTimerRef.current) window.clearTimeout(beatTimerRef.current);
              beatTimerRef.current = window.setTimeout(() => {
                const ev = evolved[0];
                sfx.playFanfare();
                sfx.playCry(ev.toId);
                setState((cur) =>
                  cur
                    ? {
                        ...cur,
                        modal: {
                          type: 'evolution',
                          playerId: pl.id,
                          fromId: ev.fromId,
                          toId: ev.toId,
                          monName: ev.monName,
                        },
                      }
                    : cur,
                );
              }, 2150);
            } else {
              finishTurnWithBeat(next, { delayMs: 2150 });
            }
          }}
          onUpdateGarrison={(defenderUids) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const prop = next.properties[nodeId];
            applyGymGarrison(pl, prop, defenderUids);
            setState(next);
          }}
          onUpgradeProperty={(spec?: GymSpec) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const node = NODE_BY_ID[nodeId];
            const prop = next.properties[nodeId];
            const upPrice =
              prop.level === 1
                ? Math.round((node.basePrice || 1200) * 0.9)
                : Math.round((node.basePrice || 1200) * 1.45);
            if (pl.money < upPrice || prop.level >= 3) return;
            pl.money -= upPrice;
            prop.level = (prop.level + 1) as 2 | 3;
            prop.maxShieldEnergy += 90;
            prop.shieldEnergy = prop.maxShieldEnergy;
            if (node.type === 'gym' && spec) prop.specialization = spec;
            sfx.playConstruction();
            triggerCoins(-upPrice, next.turnIndex);
            triggerConfetti();
            // Richman-4 Rule: 1 upgrade (+1 level) per visit — close modal immediately so construction workers perform live on the map!
            finishTurnWithBeat(next, { delayMs: 2150 });
          }}
          onRechargeShield={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const prop = next.properties[nodeId];
            if (pl.energy < 40) return;
            pl.energy -= 40;
            prop.shieldEnergy = Math.min(prop.maxShieldEnergy, prop.shieldEnergy + 80);
            sfx.playCheer();
            setState(next);
          }}
          onBuySpecialty={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const spec = NODE_BY_ID[nodeId].specialty;
            if (!spec || pl.money < spec.buyPrice) return;
            pl.money -= spec.buyPrice;
            pl.inventory.specialties[spec.id] = (pl.inventory.specialties[spec.id] || 0) + 1;
            triggerCoins(-spec.buyPrice, next.turnIndex);
            flashBanner(`📦 進貨了【${spec.name}】，帶去${getActiveMap().leagueName}高價賣出！`);
            setState(next);
          }}
          onPayToll={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const prop = next.properties[nodeId];
            const ownerIdx = next.players.findIndex((p) => p.id === prop.ownerId);
            const owner = next.players[ownerIdx];
            const toll = calculatePropertyToll(next, nodeId, pl);
            pl.money -= toll;
            owner.money += toll;
            pl.reputation += 1;
            triggerCoins(-toll, next.turnIndex, ownerIdx);
            finishTurnWithBeat(next, { banner: `💰 支付過路費 ₽${toll} 給 ${owner.name}` });
          }}
          onUseSmokeBall={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.smokeBall <= 0) return;
            pl.inventory.smokeBall -= 1;
            sfx.playClick();
            finishTurnWithBeat(next, { banner: '💨 丟出煙霧彈！免付過路費溜之大吉！' });
          }}
          onStartBattle={(mode: BattleMode, teamUids: string[], energyCost: number) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const nodeId = state.modal?.type === 'property' ? state.modal.nodeId : pl.nodeId;
            const prop = next.properties[nodeId];
            const owner = next.players.find((p) => p.id === prop.ownerId)!;
            const toll = calculatePropertyToll(next, nodeId, pl);
            pl.energy = Math.max(0, pl.energy - energyCost);

            const defCount = mode === 'duel' ? 1 : 5;
            // If defending Gym owner is HUMAN, let them pick their own defending Pokémon before battle!
            if (owner.isHuman) {
              const defInit = getGarrisonPokemon(owner, nodeId).map((m) => m.uid).slice(0, defCount);
              setDefPickUids(defInit);
              next.modal = {
                type: 'defenderPick',
                nodeId,
                attackerId: pl.id,
                defenderId: owner.id,
                mode,
                attackerTeamUids: teamUids,
                energyCost,
                toll,
              };
              setState(next);
              return;
            }
            const defMons = buildGymDefenseSquad(next, nodeId, owner, defCount);

            next.modal = {
              type: 'battle',
              context: {
                mode,
                attackerId: pl.id,
                defenderId: owner.id,
                nodeId,
                tollAtStake: toll,
                energyCost,
                gymShieldBefore: mode === 'siege' ? prop.shieldEnergy : 0,
                gymLevel: prop.level,
                gymSpec: prop.specialization,
                attackerTeamUids: teamUids,
                defenderPokemon: defMons,
              },
            };
            setState(next);
          }}
          onClose={() => finishTurnWithBeat(state, { delayMs: 420 })}
        />
      )}

      {/* 1A. Human Defender Selection Modal (When a Human Player's Gym is Challenged!) */}
      {state.modal?.type === 'defenderPick' && (() => {
        const { nodeId, attackerId, defenderId, mode, attackerTeamUids, energyCost, toll } = state.modal;
        const node = NODE_BY_ID[nodeId];
        const prop = state.properties[nodeId];
        const atk = state.players.find((p) => p.id === attackerId)!;
        const def = state.players.find((p) => p.id === defenderId)!;
        const maxPick = mode === 'duel' ? 1 : 5;
        const garrison = getGarrisonPokemon(def, nodeId);
        const pool = garrison.length > 0 ? garrison : getPartyPokemon(def);
        const atkMons = attackerTeamUids
          .map((u) => atk.pokemon.find((m) => m.uid === u))
          .filter((m): m is NonNullable<typeof m> => Boolean(m));
        const leadAtkSp = atkMons[0] ? POKEMON_BY_ID[atkMons[0].speciesId] : null;

        const toggleDef = (uid: string) => {
          sfx.playClick();
          setDefPickUids((prev) => {
            if (prev.includes(uid)) return prev.length > 1 ? prev.filter((x) => x !== uid) : prev;
            if (prev.length >= maxPick) return [...prev.slice(1), uid];
            return [...prev, uid];
          });
        };

        return (
          <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="m-card n-plaque animate-pop-banner w-full max-w-2xl overflow-hidden rounded-3xl">
              <div
                className="flex items-center justify-between px-6 py-4 text-white border-b-4 border-slate-950"
                style={{ background: `linear-gradient(125deg, ${def.color}, #1e293b)` }}
              >
                <div>
                  <div className="n-stroke text-3xl font-black">🛡️ 道館防衛・{def.name} 選將！</div>
                  <div className="mt-1 text-sm font-black text-amber-200">
                    {atk.name} 正在{mode === 'siege' ? '攻館奪地' : mode === 'team' ? '發起 5v5 團戰' : '發起 1v1 單挑'}【{node.name}】
                  </div>
                </div>
                <img
                  src={TRAINER_BY_ID[def.trainerId].portrait}
                  alt=""
                  className="h-16 w-16 rounded-2xl border-3 border-white object-cover"
                />
              </div>

              <div className="p-5 space-y-4">
                {/* Attacker's Incoming Squad Preview */}
                <div className="rounded-2xl border-3 border-rose-500 bg-rose-50 p-3">
                  <div className="text-sm font-black text-rose-900 mb-2">
                    ⚔️ 來犯敵軍 ({atkMons.length} 隻)
                  </div>
                  <div className="flex gap-2 overflow-x-auto">
                    {atkMons.map((m) => {
                      const sp = POKEMON_BY_ID[m.speciesId];
                      const tm = TYPE_META[sp.type];
                      return (
                        <div key={m.uid} className="shrink-0 flex items-center gap-2 rounded-xl border-2 border-rose-300 bg-white px-2.5 py-1.5">
                          <img src={getPokemonArt(m.speciesId)} alt="" className="h-11 w-11 object-contain" />
                          <div className="leading-tight">
                            <div className="text-xs font-black text-slate-900">{sp.name}</div>
                            <span className="rounded px-1.5 text-[10px] font-black text-white" style={{ background: tm.color }}>
                              {tm.name}
                            </span>
                            <span className="ml-1 text-[10px] font-black text-rose-700">
                              CP {calcPokemonCP(m, atk.trainerId)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Human Defender's Selectable Garrison Pool */}
                <div className="rounded-2xl border-3 border-emerald-600 bg-emerald-50 p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-base font-black text-emerald-950">
                      🛡️ 選擇應戰寶可夢 ({defPickUids.length}/{maxPick})
                    </span>
                    <span className="text-xs font-black text-emerald-700">
                      {mode !== 'duel' && defPickUids.length < 5 ? '未滿 5 隻補分身' : '已滿編'}
                    </span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto py-1">
                    {pool.map((m) => {
                      const sp = POKEMON_BY_ID[m.speciesId];
                      const tm = TYPE_META[sp.type];
                      const idx = defPickUids.indexOf(m.uid);
                      const adv = leadAtkSp ? isSuperEffective(sp.type, leadAtkSp.type) : false;
                      const weak = leadAtkSp ? isSuperEffective(leadAtkSp.type, sp.type) : false;
                      return (
                        <button
                          key={m.uid}
                          onClick={() => toggleDef(m.uid)}
                          className={`relative shrink-0 flex flex-col items-center rounded-2xl border-3 px-3 py-2 cursor-pointer transition ${
                            idx >= 0
                              ? 'border-emerald-600 bg-white scale-105 shadow-md'
                              : 'border-slate-300 bg-white/70 opacity-75 hover:opacity-100'
                          }`}
                        >
                          {idx >= 0 && (
                            <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-xs font-black text-white">
                              {idx + 1}
                            </span>
                          )}
                          <span
                            className={`mb-0.5 rounded-full px-2 py-0.5 text-[10px] font-black text-white ${
                              adv ? 'bg-emerald-600' : weak ? 'bg-rose-600' : 'bg-slate-500'
                            }`}
                          >
                            {adv ? '🔥 剋制!' : weak ? '⚠️ 被剋' : '⚔️ 均勢'}
                          </span>
                          <img src={getPokemonArt(m.speciesId)} alt="" className="h-14 w-14 object-contain" />
                          <span className="text-xs font-black text-slate-900">{sp.name}</span>
                          <span className="text-[10px] font-black" style={{ color: tm.color }}>
                            {tm.name}・CP {calcPokemonCP(m, def.trainerId)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={() => {
                    const next = cloneState(state);
                    const defMons = buildGymDefenseSquad(
                      next,
                      nodeId,
                      def,
                      maxPick,
                      defPickUids.length > 0 ? defPickUids : undefined,
                    );
                    next.modal = {
                      type: 'battle',
                      context: {
                        mode,
                        attackerId,
                        defenderId,
                        nodeId,
                        tollAtStake: toll,
                        energyCost,
                        gymShieldBefore: mode === 'siege' ? prop.shieldEnergy : 0,
                        gymLevel: prop.level,
                        gymSpec: prop.specialization,
                        attackerTeamUids,
                        defenderPokemon: defMons,
                      },
                    };
                    setState(next);
                  }}
                  className="n-btn w-full rounded-2xl bg-gradient-to-b from-emerald-500 to-teal-700 py-4 text-2xl font-black text-white cursor-pointer"
                >
                  <span className="n-stroke-sm">🛡️ 派兵迎戰！</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1B. Enemy City Direct Toll Modal (No Battle Choice — Pay Directly!) */}
      {state.modal?.type === 'townToll' && (() => {
        const { nodeId, ownerId, toll } = state.modal;
        const node = NODE_BY_ID[nodeId];
        const ownerIdx = state.players.findIndex((p) => p.id === ownerId);
        const owner = state.players[ownerIdx];
        const prop = state.properties[nodeId];
        const lvImg =
          prop?.level === 3
            ? './assets/buildings/dept.png'
            : prop?.level === 2
              ? './assets/buildings/inn.png'
              : './assets/buildings/house.png';
        return (
          <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
            <div className="m-card n-plaque animate-pop-banner w-full max-w-md overflow-hidden rounded-3xl text-center">
              <div
                className="relative h-32 flex flex-col items-center justify-end px-6 py-4 text-white border-b-4 border-slate-950 bg-cover bg-center"
                style={{ backgroundImage: `url('./assets/scenes/town_plaza.jpg')` }}
              >
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: `linear-gradient(180deg, ${owner.color}55 0%, rgba(15,23,42,0.82) 100%)` }}
                />
                <div className="n-stroke relative z-10 text-3xl font-black">{node.name}</div>
                <div className="relative z-10 mt-1 rounded-full bg-black/45 px-3 py-0.5 text-sm font-black text-amber-200">
                  {owner.name} 的城鎮 {'★'.repeat(prop?.level || 1)}
                </div>
              </div>
              <div className="p-6 flex flex-col items-center gap-4">
                <img src={lvImg} alt="" className="h-32 w-32 object-contain drop-shadow-xl animate-bob" />
                <div className="flex items-center gap-2 rounded-full border-3 border-rose-500 bg-rose-50 px-6 py-2 text-3xl font-black text-rose-700">
                  <CoinIcon className="w-9 h-9" />
                  <span>-₽{toll.toLocaleString()}</span>
                </div>
                <button
                  onClick={() => {
                    const next = cloneState(state);
                    const pl = next.players[next.turnIndex];
                    const own = next.players[ownerIdx];
                    pl.money -= toll;
                    own.money += toll;
                    triggerCoins(-toll, next.turnIndex, ownerIdx);
                    finishTurnWithBeat(next, { banner: `💰 付給 ${own.name} 城鎮過路費 ₽${toll}！` });
                  }}
                  className="n-btn w-full rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3.5 text-2xl font-black text-white cursor-pointer"
                >
                  <span className="n-stroke-sm">💸 支付過路費</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 1C. Same-Tile Forced 1v1 Clash Intro Modal (Human Picks Fighter Whether Attacking OR Defending!) */}
      {state.modal?.type === 'clashIntro' && (() => {
        const { attackerId, defenderId, nodeId } = state.modal;
        const atk = state.players.find((p) => p.id === attackerId)!;
        const def = state.players.find((p) => p.id === defenderId)!;

        const atkParty = getPartyPokemon(atk);
        const atkPool = atkParty.length > 0 ? atkParty : atk.pokemon;
        const atkDefaultUid = pickBestTeamUids(atk, 1)[0];
        const atkChosenUid =
          atk.isHuman && atkPool.some((m) => m.uid === clashPickUid) ? clashPickUid : atkDefaultUid;
        const atkMon = atkPool.find((m) => m.uid === atkChosenUid) || atkPool[0];
        const atkSp = atkMon ? POKEMON_BY_ID[atkMon.speciesId] : null;
        const atkTypeMeta = atkSp ? TYPE_META[atkSp.type] : null;

        const defParty = getPartyPokemon(def);
        const defPool = defParty.length > 0 ? defParty : def.pokemon;
        const defDefaultUid = pickBestTeamUids(def, 1)[0];
        const defChosenUid =
          def.isHuman && defPool.some((m) => m.uid === clashDefPickUid) ? clashDefPickUid : defDefaultUid;
        const defMon = defPool.find((m) => m.uid === defChosenUid) || defPool[0];
        const defSp = defMon ? POKEMON_BY_ID[defMon.speciesId] : null;
        const defTypeMeta = defSp ? TYPE_META[defSp.type] : null;

        const renderPartyStrip = (
          sidePlayer: PlayerState,
          pool: typeof atkPool,
          selectedUid: string | undefined,
          opponentSp: typeof atkSp,
          onSelect: (uid: string) => void,
          accentBorder: string,
          accentBg: string,
        ) => (
          <div className="px-5 pb-3">
            <div className="mb-1 text-left text-xs font-black text-slate-700">
              👆 {sidePlayer.name} 選擇出戰寶可夢：
            </div>
            <div className="flex gap-2.5 overflow-x-auto rounded-2xl border-3 border-slate-900/20 bg-white/85 p-2.5">
              {pool.map((m) => {
                const sp = POKEMON_BY_ID[m.speciesId];
                const tMeta = TYPE_META[sp.type];
                const selected = m.uid === selectedUid;
                const adv = opponentSp ? isSuperEffective(sp.type, opponentSp.type) : false;
                const weak = opponentSp ? isSuperEffective(opponentSp.type, sp.type) : false;
                return (
                  <button
                    key={m.uid}
                    onClick={() => {
                      sfx.playClick();
                      onSelect(m.uid);
                    }}
                    className={`relative shrink-0 flex flex-col items-center rounded-2xl border-3 px-3 py-2 cursor-pointer transition ${
                      selected
                        ? `${accentBorder} ${accentBg} scale-105 shadow-md`
                        : 'border-slate-300 bg-white opacity-80 hover:opacity-100'
                    }`}
                  >
                    <span
                      className={`mb-0.5 rounded-full px-2 py-0.5 text-[10px] font-black text-white ${
                        adv ? 'bg-emerald-600' : weak ? 'bg-rose-600' : 'bg-slate-500'
                      }`}
                    >
                      {adv ? '🔥 剋制!' : weak ? '⚠️ 被剋' : '⚔️ 均勢'}
                    </span>
                    <img src={getPokemonArt(m.speciesId)} alt="" className="h-12 w-12 object-contain" />
                    <span className="text-xs font-black text-slate-900">{sp.name}</span>
                    <span className="text-[10px] font-black" style={{ color: tMeta.color }}>
                      {tMeta.name}・CP {calcPokemonCP(m, sidePlayer.trainerId)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );

        return (
          <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="m-card n-plaque animate-pop-banner w-full max-w-2xl overflow-hidden rounded-3xl text-center">
              <div className="bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 px-6 py-4 text-white border-b-4 border-slate-950">
                <div className="n-stroke text-3xl font-black">⚔️ 狹路相逢！1v1 單挑！</div>
                <div className="mt-1 text-sm font-black text-amber-100">
                  敗者付 15%（上限 ₽1,800）並退一格
                </div>
              </div>

              <div className="p-5 flex items-center justify-around gap-4">
                <div className="flex flex-col items-center">
                  <img
                    src={TRAINER_BY_ID[atk.trainerId].portrait}
                    alt=""
                    className="h-18 w-18 rounded-2xl border-4 border-slate-950 object-cover object-top shadow"
                  />
                  <div className="mt-1 text-base font-black text-slate-900">
                    {atk.name} {atk.isHuman ? '(你)' : ''}
                  </div>
                  {atkMon && atkSp && atkTypeMeta && (
                    <div className="mt-2 flex flex-col items-center rounded-2xl border-3 border-emerald-600 bg-emerald-50 px-5 py-2.5">
                      <img src={getPokemonArt(atkMon.speciesId)} alt="" className="h-22 w-22 object-contain" />
                      <span className="text-base font-black text-slate-900">{atkSp.name}</span>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-black text-white" style={{ background: atkTypeMeta.color }}>
                          {atkTypeMeta.name}
                        </span>
                        <span className="text-xs font-black text-emerald-800">
                          CP {calcPokemonCP(atkMon, atk.trainerId)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="n-stroke text-5xl font-black text-amber-500">VS</div>

                <div className="flex flex-col items-center">
                  <img
                    src={TRAINER_BY_ID[def.trainerId].portrait}
                    alt=""
                    className="h-18 w-18 rounded-2xl border-4 border-slate-950 object-cover object-top shadow"
                  />
                  <div className="mt-1 text-base font-black text-slate-900">
                    {def.name} {def.isHuman ? '(你)' : ''}
                  </div>
                  {defMon && defSp && defTypeMeta && (
                    <div className="mt-2 flex flex-col items-center rounded-2xl border-3 border-rose-600 bg-rose-50 px-5 py-2.5">
                      <img src={getPokemonArt(defMon.speciesId)} alt="" className="h-22 w-22 object-contain -scale-x-100" />
                      <span className="text-base font-black text-slate-900">{defSp.name}</span>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-black text-white" style={{ background: defTypeMeta.color }}>
                          {defTypeMeta.name}
                        </span>
                        <span className="text-xs font-black text-rose-800">
                          CP {calcPokemonCP(defMon, def.trainerId)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Swappable Party Strip(s) for whichever side(s) are Human! */}
              {atk.isHuman &&
                renderPartyStrip(
                  atk,
                  atkPool,
                  atkMon?.uid,
                  defSp,
                  setClashPickUid,
                  'border-emerald-600',
                  'bg-emerald-100',
                )}
              {def.isHuman &&
                renderPartyStrip(
                  def,
                  defPool,
                  defMon?.uid,
                  atkSp,
                  setClashDefPickUid,
                  'border-sky-600',
                  'bg-sky-100',
                )}

              <div className="px-5 pb-5">
                <button
                  onClick={() => {
                    const next = cloneState(state);
                    next.modal = {
                      type: 'battle',
                      context: {
                        mode: 'clash',
                        attackerId: atk.id,
                        defenderId: def.id,
                        nodeId,
                        tollAtStake: 0,
                        energyCost: 0,
                        attackerTeamUids: atkMon ? [atkMon.uid] : [],
                        defenderPokemon: defMon ? [defMon] : [],
                      },
                    };
                    setClashPickUid('');
                    setClashDefPickUid('');
                    setState(next);
                  }}
                  className="n-btn w-full rounded-2xl bg-gradient-to-b from-rose-500 to-red-700 py-4 text-2xl font-black text-white cursor-pointer"
                >
                  <span className="n-stroke-sm">⚔️ 開始單挑！</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2A. Safari Park VIP Paid 3-Choice Modal */}
      {state.modal?.type === 'safari' && (
        <SafariModal
          player={activePlayer}
          nodeName={NODE_BY_ID[state.modal.nodeId].name}
          round={state.round}
          candidateIds={state.modal.candidateIds}
          onRecruit={(spId, price) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.money < price) return;
            const sp = POKEMON_BY_ID[spId];
            pl.money -= price;
            next.ownedFamilies[sp.familyId] = pl.id;
            registerSpecies(next, spId, pl.id);
            pl.pokemon.push(
              createOwnedPokemon(spId, 5 + Math.floor(next.round / 4), {
                friendship: 55,
                round: next.round,
              }),
            );
            triggerCoins(-price, next.turnIndex);
            triggerConfetti();
            applyExpAndAdvance(next, pl, 90, false, `🎟️ 在樂園花 ₽${price} 收服了【${sp.name}】！`, {
              image: './assets/scenes/wild_forest.jpg',
              pokemonId: spId,
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
            });
          }}
          onClose={() => finishTurnWithBeat(state, { delayMs: 420 })}
        />
      )}

      {/* 2. Wild Catch / Training Modal */}
      {state.modal?.type === 'wild' && (
        <WildCatchModal
          player={activePlayer}
          speciesId={state.modal.speciesId}
          isTraining={state.modal.isTraining}
          isMew={state.modal.isMew}
          nodeName={NODE_BY_ID[state.modal.nodeId].name}
          onCaught={(spId, ball, berry) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            pl.inventory[ball] = Math.max(0, pl.inventory[ball] - 1);
            if (berry) pl.inventory[berry] = Math.max(0, pl.inventory[berry] - 1);
            const sp = POKEMON_BY_ID[spId];
            next.ownedFamilies[sp.familyId] = pl.id;
            registerSpecies(next, spId, pl.id);
            const lv = sp.id === getActiveMap().mythicalSpeciesId ? 15 : 4 + Math.floor(next.round / 4);
            pl.pokemon.push(
              createOwnedPokemon(spId, lv, {
                friendship: sp.id === getActiveMap().mythicalSpeciesId ? 90 : 45,
                round: next.round,
              }),
            );
            if (sp.id === getActiveMap().mythicalSpeciesId) {
              pl.hasMew = true;
              pl.bossUnlocked = true;
            }
            triggerConfetti();
            applyExpAndAdvance(next, pl, 110, false, `🎉 成功收服了【${sp.name}】！`, {
              image: './assets/events/catch_gotcha.jpg',
              pokemonId: spId,
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
            });
          }}
          onTrainingComplete={(expGain) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            applyExpAndAdvance(next, pl, expGain, false, `🏋️ 特訓大成功！全隊獲得 +${expGain} 經驗值！`);
          }}
          onFinish={(used) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            for (const [k, cnt] of Object.entries(used)) {
              const key = k as keyof typeof pl.inventory;
              if (typeof pl.inventory[key] === 'number' && cnt) {
                (pl.inventory[key] as number) = Math.max(0, (pl.inventory[key] as number) - cnt);
              }
            }
            finishTurnWithBeat(next, { delayMs: 480 });
          }}
        />
      )}

      {/* 3. Poké Mart Shop Modal */}
      {state.modal?.type === 'shop' && (
        <ShopModal
          player={activePlayer}
          nodeName={NODE_BY_ID[state.modal.nodeId].name}
          onBuy={(item: ItemDef) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.money < item.price) return;
            pl.money -= item.price;
            if (item.category === 'equipment') {
              pl.inventory.equipment[item.id] = (pl.inventory.equipment[item.id] || 0) + 1;
            } else {
              const k = item.id as keyof typeof pl.inventory;
              if (typeof pl.inventory[k] === 'number') {
                (pl.inventory[k] as number) += 1;
              }
            }
            triggerCoins(-item.price, next.turnIndex);
            setState(next);
          }}
          onClose={() => finishTurnWithBeat(state, { delayMs: 420 })}
        />
      )}

      {/* 4. Link Trade Center Modal (Double-Locked Garrison + CP/Bonds + Bitter Herb!) */}
      {state.modal?.type === 'trade' && (
        <TradeModal
          state={state}
          current={activePlayer}
          others={state.players.filter((p) => p.id !== activePlayer.id)}
          onUseBitterHerb={(tgtPid, tgtUid) => {
            const next = cloneState(state);
            const me = next.players[next.turnIndex];
            const tgt = next.players.find((p) => p.id === tgtPid);
            if (!tgt || (me.inventory.bitterHerb || 0) <= 0) return;
            const mon = tgt.pokemon.find((m) => m.uid === tgtUid);
            if (
              !mon ||
              mon.isStarter ||
              isPokemonGarrisoned(next, mon) ||
              POKEMON_BY_ID[mon.speciesId]?.isMythical ||
              mon.equippedItem === 'sootheBell'
            ) {
              return;
            }
            me.inventory.bitterHerb = Math.max(0, (me.inventory.bitterHerb || 0) - 1);
            mon.friendship = Math.max(10, mon.friendship - 25);
            setState(next);
          }}
          onFairSwap={(myUid, tgtPid, tgtUid) => {
            const next = cloneState(state);
            const me = next.players[next.turnIndex];
            const tgt = next.players.find((p) => p.id === tgtPid)!;
            const myIdx = me.pokemon.findIndex((m) => m.uid === myUid);
            const tgtIdx = tgt.pokemon.findIndex((m) => m.uid === tgtUid);
            if (myIdx < 0 || tgtIdx < 0) return { success: false, message: '目標不存在！' };
            const myMon = me.pokemon[myIdx];
            const tgtMon = tgt.pokemon[tgtIdx];
            const myLocked = myMon.isStarter || isPokemonGarrisoned(next, myMon);
            const tgtLocked = tgtMon.isStarter || isPokemonGarrisoned(next, tgtMon);
            const evalRes = calcFairTradeChance(
              myMon,
              me.trainerId,
              tgtMon,
              tgt.trainerId,
              tgt.isHuman,
              myLocked,
              tgtLocked,
            );
            if (evalRes.chance <= 0) {
              return { success: false, message: evalRes.reason || '無法交換！' };
            }
            const accepted = Math.random() < evalRes.chance;
            if (!accepted) {
              tgtMon.friendship = Math.min(100, tgtMon.friendship + 5);
              setState(next);
              window.setTimeout(
                () =>
                  finishTurnWithBeat(next, {
                    banner: `🙅 ${tgt.name} 婉拒了交換！`,
                    splash: {
                      image: './assets/scenes/trade_manga.jpg',
                      trainerPortrait: TRAINER_BY_ID[tgt.trainerId].portrait,
                      pokemonId: tgtMon.speciesId,
                    },
                  }),
                900,
              );
              return {
                success: false,
                message: `🙅 ${tgt.name} 捨不得交出【${POKEMON_BY_ID[tgtMon.speciesId].name}】（❤️+5）！`,
              };
            }
            me.pokemon.splice(myIdx, 1);
            tgt.pokemon.splice(tgtIdx, 1);
            myMon.friendship = 55;
            tgtMon.friendship = 55;
            me.pokemon.push(tgtMon);
            tgt.pokemon.push(myMon);
            next.ownedFamilies[myMon.familyId] = tgt.id;
            next.ownedFamilies[tgtMon.familyId] = me.id;
            registerSpecies(next, myMon.speciesId, tgt.id);
            registerSpecies(next, tgtMon.speciesId, me.id);
            finishTurnWithBeat(next, {
              banner: `🔄 連線交換成功！獲得【${POKEMON_BY_ID[tgtMon.speciesId].name}】！`,
              splash: {
                image: './assets/scenes/trade_manga.jpg',
                pokemonId: tgtMon.speciesId,
                trainerPortrait: TRAINER_BY_ID[me.trainerId].portrait,
              },
            });
            return { success: true, message: '交換成功！' };
          }}
          onDollHeist={(tgtPid, tgtUid) => {
            const next = cloneState(state);
            const me = next.players[next.turnIndex];
            const tgt = next.players.find((p) => p.id === tgtPid)!;
            const idx = tgt.pokemon.findIndex((m) => m.uid === tgtUid);
            if (idx < 0 || me.inventory.substituteDoll <= 0) {
              return { success: false, message: '沒有替身娃娃或目標不存在！' };
            }
            const mon = tgt.pokemon[idx];
            const tgtLocked = mon.isStarter || isPokemonGarrisoned(next, mon);
            const evalRes = calcDollHeistChance(me.trainerId, mon, tgtLocked);
            if (evalRes.chance <= 0) {
              return { success: false, message: evalRes.reason || '目標受保護，無法偷換！' };
            }
            me.inventory.substituteDoll -= 1;
            const success = Math.random() < evalRes.chance;
            if (success) {
              tgt.pokemon.splice(idx, 1);
              mon.friendship = 40;
              me.pokemon.push(mon);
              next.ownedFamilies[mon.familyId] = me.id;
              registerSpecies(next, mon.speciesId, me.id);
              finishTurnWithBeat(next, {
                banner: `🧸 替身娃娃偷換大成功！搶走了【${POKEMON_BY_ID[mon.speciesId].name}】！`,
                splash: {
                  image: './assets/destiny/found_doll.jpg',
                  pokemonId: mon.speciesId,
                  trainerPortrait: TRAINER_BY_ID[me.trainerId].portrait,
                },
              });
              return {
                success: true,
                message: `🎉 偷換成功！帶走了【${POKEMON_BY_ID[mon.speciesId].name}】！`,
              };
            } else {
              mon.friendship = Math.min(100, mon.friendship + 15);
              setState(next);
              window.setTimeout(
                () =>
                  finishTurnWithBeat(next, {
                    banner: `🚨 偷換失敗！${POKEMON_BY_ID[mon.speciesId].name}識破了替身娃娃！`,
                    splash: {
                      image: './assets/destiny/found_doll.jpg',
                      pokemonId: mon.speciesId,
                    },
                  }),
                900,
              );
              return {
                success: false,
                message: `🚨 偷換失敗！娃娃被沒收且【${POKEMON_BY_ID[mon.speciesId].name}】❤️ +15！`,
              };
            }
          }}
          onClose={() => finishTurnWithBeat(state, { delayMs: 420 })}
        />
      )}

      {/* 5. Monopoly Destiny Event Modal (3 Differential Outcomes per Event!) */}
      {state.modal?.type === 'event' && (
        <EventModal
          card={state.modal.card}
          variantIdx={state.modal.variantIdx}
          player={activePlayer}
          onResolve={(choiceOutcome) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const card = state.modal?.type === 'event' ? state.modal.card : null;
            const variantIdx = state.modal?.type === 'event' ? state.modal.variantIdx ?? 0 : 0;
            if (!card) return;
            const variant = card.variants?.[variantIdx] || card.variants?.[0];

            if ((pl.trainerId === 'sabrina' || pl.trainerId === 'silver')) {
              pl.energy = Math.min(pl.maxEnergy, pl.energy + 25);
            }

            const choiceSplash = {
              image: card.illustration,
              pokemonId: card.isCustomArt ? undefined : card.pokemonArtId,
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
            };
            if (choiceOutcome === 'safe') {
              if (card.id === 'magikarp_salesman') {
                pl.inventory.pokeBall += 2;
                finishTurnWithBeat(next, { banner: '🎁 穩健收下精靈球 ×2！', splash: choiceSplash });
                return;
              }
              applyExpAndAdvance(next, pl, 90, false, '🍬 和平離開，全隊獲得 90 經驗！', choiceSplash);
              return;
            }
            if (choiceOutcome === 'risk') {
              if (card.id === 'magikarp_salesman') {
                pl.money -= 500;
                if (Math.random() < 0.6) {
                  pl.money += 1400;
                  pl.inventory.ultraDice += 1;
                  triggerCoins(900, next.turnIndex);
                  triggerConfetti();
                  sfx.playFanfare();
                  finishTurnWithBeat(next, { banner: '🎉 開出特獎！淨賺 ₽900 ＋ 金色骰 ×1！', splash: choiceSplash });
                } else {
                  triggerCoins(-500, next.turnIndex);
                  finishTurnWithBeat(next, { banner: '💦 裡面只有鯉魚王貼紙…損失 ₽500！', splash: choiceSplash });
                }
                return;
              }
              if (Math.random() < 0.6) {
                pl.money += 1500;
                pl.energy = Math.min(pl.maxEnergy, pl.energy + 100);
                triggerCoins(1500, next.turnIndex);
                triggerConfetti();
                sfx.playFanfare();
                finishTurnWithBeat(next, { banner: '🎉 大贏特贏！獲得 ₽1,500 ＋ 100⚡！', splash: choiceSplash });
              } else {
                pl.money -= 600;
                triggerCoins(-600, next.turnIndex);
                finishTurnWithBeat(next, { banner: '💦 猜拳落敗，損失 ₽600！', splash: choiceSplash });
              }
              return;
            }

            const eff = (variant ? variant.effect : card.effect)({
              money: pl.money,
              energy: pl.energy,
              hasPokemon: pl.pokemon.length > 0,
              isRocket: pl.trainerId === 'rocket',
            });
            if (eff.moneyDelta) {
              pl.money += eff.moneyDelta;
              triggerCoins(eff.moneyDelta, next.turnIndex);
            }
            if (eff.energyDelta) pl.energy = Math.min(pl.maxEnergy, pl.energy + eff.energyDelta);
            if (eff.healAll) pl.pokemon.forEach((m) => (m.hp = m.maxHp));
            if (eff.grantItem && eff.grantCount) {
              (pl.inventory[eff.grantItem] as number) += eff.grantCount;
            }
            if (eff.grantItem2 && eff.grantCount2) {
              (pl.inventory[eff.grantItem2] as number) += eff.grantCount2;
            }
            if (eff.mewClue) {
              if (!pl.hasMew && pl.mewClues < 3) {
                pl.mewClues = Math.min(3, pl.mewClues + 1);
              } else {
                pl.energy = Math.min(pl.maxEnergy, pl.energy + 80);
                eff.expAll = (eff.expAll || 0) + 100;
              }
            }
            if (eff.teleportNodeId !== undefined) {
              pl.nodeId = findSafeTeleportNode(next.players, eff.teleportNodeId, pl.id);
            }
            if (eff.skipTurn) pl.skipTurn = true;
            if (eff.extraRoll) pl.freeRollNext = true;

            const evBanner = `${variant?.tag || card.emoji}・${eff.summary}`;
            const evSplash = {
              image: card.illustration,
              pokemonId: card.isCustomArt ? undefined : card.pokemonArtId,
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
            };
            if (eff.expAll) {
              applyExpAndAdvance(next, pl, eff.expAll, Boolean(eff.extraRoll), evBanner, evSplash);
            } else {
              finishTurnWithBeat(next, { banner: evBanner, splash: evSplash, extraRoll: Boolean(eff.extraRoll) });
            }
          }}
        />
      )}

      {/* 6. Mew Shrine Modal (Hand-Drawn Manga Mew Shrine Scene!) */}
      {state.modal?.type === 'mewShrine' && (
        <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="m-card n-plaque animate-pop-banner w-full max-w-md rounded-3xl overflow-hidden text-center">
            <div
              className="relative h-48 bg-cover bg-center flex items-end justify-center p-4 text-white border-b-4 border-slate-950"
              style={{ backgroundImage: `url('./assets/scenes/mew_shrine.jpg')` }}
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-purple-950/85 via-transparent to-purple-950/20" />
              <div className="n-stroke relative z-10 text-3xl font-black">✨ {getActiveMap().shrineName}</div>
            </div>
            <div className="p-5 flex flex-col items-center">
              <div className="rounded-full border-3 border-slate-950 bg-pink-100 px-4 py-1 text-sm font-black text-purple-900">
                {getActiveMap().mythicalName}線索進度：{activePlayer.mewClues} / 3
              </div>
              {state.ownedFamilies[getActiveMap().mythicalSpeciesId] ? (
                <button
                  onClick={() => {
                    const next = cloneState(state);
                    const pl = next.players[next.turnIndex];
                    pl.energy = pl.maxEnergy;
                    applyExpAndAdvance(next, pl, 160);
                  }}
                  className="n-btn mt-4 w-full rounded-2xl bg-purple-600 py-3 text-base font-black text-white cursor-pointer"
                >
                  ⚡ 能量全滿 ＋ EXP 160
                </button>
              ) : activePlayer.mewClues >= 2 ? (
                <button
                  onClick={() => {
                    const next = cloneState(state);
                    const pl = next.players[next.turnIndex];
                    pl.mewClues = 3;
                    next.modal = {
                      type: 'wild',
                      nodeId: 37,
                      speciesId: getActiveMap().mythicalSpeciesId,
                      isTraining: false,
                      isMew: true,
                    };
                    setState(next);
                  }}
                  className="n-btn mt-4 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-amber-500 py-3.5 text-lg font-black text-white cursor-pointer"
                >
                  <span className="n-stroke-sm">✨ 喚出{getActiveMap().mythicalName}！</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    const next = cloneState(state);
                    const pl = next.players[next.turnIndex];
                    pl.mewClues = Math.min(3, pl.mewClues + 1);
                    pl.energy = Math.min(pl.maxEnergy, pl.energy + 80);
                    sfx.playFanfare();
                    finishTurnWithBeat(next, { banner: `✨ ${getActiveMap().mythicalName}線索 ${pl.mewClues}/3` });
                  }}
                  className="n-btn mt-4 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 py-3 text-base font-black text-white cursor-pointer"
                >
                  <span className="n-stroke-sm">獲得線索 ({activePlayer.mewClues + 1}/3) ＋ 80⚡</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. Indigo Plateau Boss Gate Modal (Hand-Drawn Manga Indigo Plateau Gates!) */}
      {state.modal?.type === 'bossGate' && (() => {
        const check = canUnlockFinalBoss(state, activePlayer);
        return (
          <div className="m-modal fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
            <div className="m-card n-plaque animate-pop-banner w-full max-w-lg rounded-3xl overflow-hidden text-center">
              <div
                className="relative h-48 bg-cover bg-center flex items-end justify-center p-4 text-white border-b-4 border-slate-950"
                style={{ backgroundImage: `url('./assets/scenes/boss_gate.jpg')` }}
              >
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-amber-950/20" />
                <div className="n-stroke relative z-10 text-3xl font-black">👑 {getActiveMap().leagueName}・聯盟大門</div>
              </div>
              <div className="p-5 flex flex-col items-center">
                <div className="flex items-end justify-center gap-3 my-2">
                  <img src={getPokemonArt(150)} alt="" className="h-24 w-24 object-contain" />
                  <img src={getPokemonArt(149)} alt="" className="h-20 w-20 object-contain" />
                  <img src={getPokemonArt(145)} alt="" className="h-20 w-20 object-contain" />
                </div>
                <div className="mt-3 flex gap-3 w-full">
                  <button
                    onClick={() => {
                      const next = cloneState(state);
                      next.players[next.turnIndex].money += 1000;
                      triggerCoins(1000, next.turnIndex);
                      finishTurnWithBeat(next, { banner: `👑 領取${getActiveMap().leagueName}津貼 +₽1,000！` });
                    }}
                    className="n-btn flex-1 rounded-2xl bg-slate-600 py-3 text-base font-black text-white cursor-pointer"
                  >
                    領 ₽1,000
                  </button>
                  {check.unlocked && (
                    <button
                      onClick={() => {
                        const next = cloneState(state);
                        const pl = next.players[next.turnIndex];
                        pl.money += 1000;
                        next.modal = {
                          type: 'battle',
                          context: {
                            mode: 'boss',
                            attackerId: pl.id,
                            defenderId: 'boss',
                            nodeId: 26,
                            tollAtStake: 0,
                            energyCost: 0,
                            attackerTeamUids: pickBestTeamUids(pl, 3),
                            defenderPokemon: createFinalBossSquad(),
                          },
                        };
                        setState(next);
                      }}
                      className="n-btn flex-1 rounded-2xl bg-gradient-to-b from-amber-400 to-rose-600 py-3 text-base font-black text-white cursor-pointer"
                    >
                      <span className="n-stroke-sm">👑 挑戰終極魔王</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 8. Auto-Chess Battle Stage Modal */}
      {state.modal?.type === 'battle' && (() => {
        const battleCtx = state.modal.context;
        const atkPlayer = state.players.find((p) => p.id === battleCtx.attackerId) || activePlayer;
        const defPlayer =
          battleCtx.defenderId === 'boss'
            ? null
            : state.players.find((p) => p.id === battleCtx.defenderId) || null;
        return (
        <BattleModal
          context={battleCtx}
          attacker={atkPlayer}
          defender={defPlayer}
          defaultSpeed={state.config.battleSpeed}
          onComplete={({ attackerWon, remainingShield, attackerHpMap, defenderHpMap }) => {
            const next = cloneState(state);
            const ctx = state.modal?.type === 'battle' ? state.modal.context : null;
            if (!ctx) return;

            const atk = next.players.find((p) => p.id === ctx.attackerId)!;
            atk.nextBattleBuff = undefined;
            atk.pokemon.forEach((m) => {
              if (attackerHpMap[m.uid] !== undefined) m.hp = attackerHpMap[m.uid];
            });

            if (ctx.mode === 'boss') {
              if (attackerWon) {
                next.phase = 'finished';
                next.modal = { type: 'victory', winnerId: atk.id, reason: 'boss' };
                setState(next);
                return;
              } else {
                flashBanner(`💥 終極魔王太強了！多湊羈絆或收服${getActiveMap().mythicalName}再來挑戰！`);
                applyExpAndAdvance(next, atk, 180);
                return;
              }
            }

            const defIdx = next.players.findIndex((p) => p.id === ctx.defenderId);
            const atkIdx = next.players.findIndex((p) => p.id === ctx.attackerId);
            const def = next.players[defIdx];
            def.pokemon.forEach((m) => {
              if (defenderHpMap[m.uid] !== undefined) m.hp = defenderHpMap[m.uid];
            });

            // === SAME-TILE 1v1 CLASH RESOLUTION (Loser pays capped fine & retreats 1 tile -> ROLLER STILL TRIGGERS FINAL TILE!) ===
            if (ctx.mode === 'clash') {
              const winner = attackerWon ? atk : def;
              const loser = attackerWon ? def : atk;
              const winnerIdx = attackerWon ? atkIdx : defIdx;
              const loserIdx = attackerWon ? defIdx : atkIdx;
              const fine = calcClashFine(loser.money);
              loser.money -= fine;
              winner.money += fine;
              winner.battleWins += 1;
              loser.nodeId = findUnoccupiedBackNode(next.players, ctx.nodeId, loser.id);
              const { evolved } = grantTeamExp(winner, 120);
              for (const ev of evolved) registerSpecies(next, ev.toId, winner.id);

              next.modal = null;
              next.turnPhase = 'resolving';
              setState(next);
              triggerCoins(-fine, loserIdx, winnerIdx, `💸 -₽${fine}`);
              if (winner.isHuman) triggerConfetti();

              const clashMsg = `⚔️ ${winner.name} 單挑獲勝！搶走 ₽${fine} 並擊退 ${loser.name}！`;
              const rollerFinalNodeId = atk.nodeId;
              pendingAfterSplashRef.current = () => resolveLanding(next, rollerFinalNodeId, true);
              if (splashTimerRef.current) window.clearTimeout(splashTimerRef.current);
              splashTimerRef.current = window.setTimeout(
                () => flashBanner(clashMsg, { autoCloseMs: 2000 }),
                220,
              );
              return;
            }

            const prop = next.properties[ctx.nodeId];

            if (attackerWon) {
              atk.winStreak += 1;
              atk.battleWins += 1;
              def.winStreak = 0;
              if (atk.isHuman) triggerConfetti();
              if (ctx.mode === 'siege') {
                clearGymGarrisonForOwner(def, ctx.nodeId);
                prop.ownerId = atk.id;
                prop.acquiredRound = next.round;
                prop.shieldEnergy = Math.round(prop.maxShieldEnergy * 0.6);
                prop.defenderUids = [];
                sfx.playConstruction();
                if (atk.isHuman) {
                  const { evolved } = grantTeamExp(atk, 150);
                  for (const ev of evolved) registerSpecies(next, ev.toId, atk.id);
                  flashBanner(`🏰 攻館大捷！請指派寶可夢駐守【${NODE_BY_ID[ctx.nodeId].name}】！`);
                  next.modal = { type: 'property', nodeId: ctx.nodeId, justCaptured: true };
                  setState(next);
                  return;
                } else {
                  // Bug #2 Fix: AI won Siege against Human's Gym -> AI assigns its OWN garrison!
                  const aiParty = getPartyPokemon(atk);
                  if (aiParty.length > 1) {
                    const pickCnt = aiParty.length >= 4 ? 2 : 1;
                    const sorted = [...aiParty].sort(
                      (a, b) => calcPokemonCP(a, atk.trainerId) - calcPokemonCP(b, atk.trainerId),
                    );
                    applyGymGarrison(
                      atk,
                      prop,
                      sorted.slice(0, pickCnt).map((m) => m.uid),
                    );
                  }
                  applyExpAndAdvance(
                    next,
                    atk,
                    150,
                    false,
                    `🏰 ${atk.name} 攻下了【${NODE_BY_ID[ctx.nodeId].name}】並派兵駐守！`,
                  );
                  return;
                }
              } else if (ctx.mode === 'team') {
                atk.money += 400;
                triggerCoins(400, atkIdx);
                applyExpAndAdvance(
                  next,
                  atk,
                  150,
                  false,
                  `⚡ ${atk.name} 5v5 羈絆團戰大勝！免付過路費再賺 ₽400！`,
                );
                return;
              } else {
                applyExpAndAdvance(next, atk, 150, false, `⚔️ ${atk.name} 單挑勝利！免付過路費！`);
                return;
              }
            } else {
              atk.winStreak = 0;
              // Reward successful Gym defense (+1 battleWin + 80 EXP to defending Gym owner!)
              def.battleWins += 1;
              const { evolved: defEv } = grantTeamExp(def, 80);
              for (const ev of defEv) registerSpecies(next, ev.toId, def.id);
              const marketMult = prop?.specialization === 'market' ? 1.2 : 1.0;
              const penalty = Math.round(ctx.tollAtStake * 1.5 * marketMult);
              atk.money -= penalty;
              def.money += penalty;
              triggerCoins(-penalty, atkIdx, defIdx);
              if (ctx.mode === 'siege') {
                prop.shieldEnergy = remainingShield;
              }
              applyExpAndAdvance(next, atk, 60, false, `💥 挑戰落敗！付給 ${def.name} ₽${penalty}！`);
            }
          }}
        />
        );
      })()}

      {/* 9. Evolution Celebration Modal (Hand-Drawn Manga Evolution Vortex!) */}
      {state.modal?.type === 'evolution' && (
        <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="m-card n-plaque animate-pop-banner w-full max-w-md rounded-3xl overflow-hidden text-center">
            <div className="bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 p-3.5 text-white border-b-4 border-slate-950">
              <div className="n-stroke text-3xl font-black">✨ 進化成功！</div>
            </div>
            <div
              className="relative p-6 flex flex-col items-center bg-cover bg-center"
              style={{ backgroundImage: `url('./assets/scenes/evolution_burst.jpg')` }}
            >
              <div className="pointer-events-none absolute inset-0 bg-slate-950/25" />
              <div className="relative z-10 flex items-center gap-4">
                <img src={getPokemonArt(state.modal.fromId)} alt="" className="h-24 w-24 opacity-65 object-contain drop-shadow-lg" />
                <span className="n-stroke text-4xl font-black text-amber-300">➔</span>
                <img src={getPokemonArt(state.modal.toId)} alt="" className="h-36 w-36 object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)] animate-bob" />
              </div>
              <div className="n-stroke relative z-10 mt-3 text-3xl font-black text-white">{state.modal.monName}</div>
            </div>
            <div className="p-4">
              <button
                onClick={() => advanceTurn(state)}
                className="n-btn w-full rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3 text-xl font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">確認</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. League Review Modal (Hand-Drawn Manga Stadium Podium Banner!) */}
      {state.modal?.type === 'leagueReview' && (
        <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="m-card n-plaque animate-pop-banner w-full max-w-lg rounded-3xl overflow-hidden">
            <div
              className="relative h-36 bg-cover bg-center flex items-end justify-center p-4 text-center text-white border-b-4 border-slate-950"
              style={{ backgroundImage: `url('./assets/scenes/league_review.jpg')` }}
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-indigo-950/25" />
              <div className="n-stroke relative z-10 text-3xl font-black">🏆 第 {state.modal.round} 輪・聯盟評比</div>
            </div>
            <div className="p-5 space-y-2.5">
              {state.modal.rankings.map((r, i) => {
                const pl = state.players.find((p) => p.id === r.playerId)!;
                return (
                  <div
                    key={r.playerId}
                    className="flex items-center justify-between rounded-2xl border-3 bg-white px-4 py-2.5"
                    style={{ borderColor: pl.color }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl font-black text-amber-600">#{i + 1}</span>
                      <img src={TRAINER_BY_ID[pl.trainerId].portrait} alt="" className="h-10 w-10 rounded-full object-cover" />
                      <div>
                        <div className="text-sm font-black text-slate-900">{pl.name}</div>
                        <div className="text-xs font-black text-slate-500">{r.score} pt</div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-100 px-3 py-1 text-sm font-black text-emerald-800">
                      +₽{r.bonus}
                    </div>
                  </div>
                );
              })}
              <button
                onClick={() => {
                  const next = cloneState(state);
                  next.modal = null;
                  const incoming = next.players[next.turnIndex];
                  if (incoming.skipTurn) {
                    incoming.skipTurn = false;
                    next.turnPhase = 'resolving';
                    flashBanner(`😴 ${incoming.name} 陪卡比獸睡午覺・休息一次！`, {
                      image: './assets/scenes/wild_forest.jpg',
                      pokemonId: 143,
                      trainerPortrait: TRAINER_BY_ID[incoming.trainerId].portrait,
                      accent: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                      autoCloseMs: 2000,
                    });
                    setState(next);
                    pendingAfterSplashRef.current = () => advanceTurn(next);
                  } else {
                    next.turnPhase = 'ready';
                    setState(next);
                  }
                }}
                className="n-btn mt-3 w-full rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 py-3 text-base font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">繼續</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 11. Hotseat Pass-Turn Screen */}
      {state.modal?.type === 'passTurn' && (() => {
        const targetId = state.modal.nextPlayerId;
        const nextPl = state.players.find((p) => p.id === targetId) || activePlayer;
        return (
          <div className="m-modal fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="m-card n-plaque animate-pop-banner w-full max-w-sm rounded-3xl p-6 text-center">
              <img
                src={TRAINER_BY_ID[nextPl.trainerId].portrait}
                alt=""
                className="mx-auto h-28 w-28 rounded-full border-4 object-cover shadow-lg"
                style={{ borderColor: nextPl.color }}
              />
              <div className="mt-3 text-3xl font-black" style={{ color: nextPl.color }}>
                換 {nextPl.name} 的回合！
              </div>
              <button
                onClick={() =>
                  setState((s) => (s ? { ...s, modal: null, turnPhase: 'ready' } : s))
                }
                className="n-btn mt-5 w-full rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-600 py-3.5 text-xl font-black text-white cursor-pointer"
              >
                <span className="n-stroke-sm">準備好了！開始行動</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* 12. Victory Podium Modal */}
      {state.modal?.type === 'victory' && (
        <VictoryModal
          state={state}
          winnerId={state.modal.winnerId}
          reason={state.modal.reason}
          onPlayAgain={() => {
            try {
              localStorage.removeItem(SAVE_KEY);
            } catch {
              // ignore
            }
            setHasSaved(false);
            setState(null);
          }}
        />
      )}

      {/* 13. Team / Bonds / Pokédex / Mew Quest Drawer */}
      {drawerTab && (
        <TeamDrawer
          state={state}
          player={activePlayer}
          initialTab={drawerTab}
          onUsePotion={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.potion <= 0) return;
            pl.inventory.potion -= 1;
            pl.pokemon.forEach((m) => (m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.6))));
            sfx.playCheer();
            flashBanner('🧪 使用全隊傷藥，大家活力滿滿！');
            setState(next);
          }}
          onUseEnergyDrink={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.energyDrink <= 0) return;
            pl.inventory.energyDrink -= 1;
            pl.energy = Math.min(pl.maxEnergy, pl.energy + 120);
            sfx.playCheer();
            flashBanner('⚡ 喝下能量飲料，能量 +120 ⚡！');
            setState(next);
          }}
          onEquipItem={(monUid, itemId) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const mon = pl.pokemon.find((m) => m.uid === monUid);
            if (!mon || !pl.inventory.equipment[itemId]) return;
            // Return previous equipment back to bag before swapping!
            if (mon.equippedItem) {
              pl.inventory.equipment[mon.equippedItem] =
                (pl.inventory.equipment[mon.equippedItem] || 0) + 1;
            }
            pl.inventory.equipment[itemId] -= 1;
            mon.equippedItem = itemId;
            sfx.playCoin();
            setState(next);
          }}
          onUnequipItem={(monUid) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const mon = pl.pokemon.find((m) => m.uid === monUid);
            if (!mon || !mon.equippedItem) return;
            const prevId = mon.equippedItem;
            pl.inventory.equipment[prevId] = (pl.inventory.equipment[prevId] || 0) + 1;
            mon.equippedItem = undefined;
            sfx.playClick();
            setState(next);
          }}
          onClose={() => setDrawerTab(null)}
        />
      )}

      {/* 14. Double-Click Gym / City Inspector Modal */}
      {inspectNodeId !== null && (
        <GymInspectModal
          state={state}
          nodeId={inspectNodeId}
          onClose={() => setInspectNodeId(null)}
        />
      )}

      {/* 15. Strategic Turn Item Bag Modal (Remote Dice, Rare Candy, Siege Horn, Fortress Shield, Roadblock!) */}
      {showItemBag && (
        <ItemBagModal
          state={state}
          player={activePlayer}
          onUseRemoteDice={(steps) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.remoteDice <= 0) return;
            pl.inventory.remoteDice -= 1;
            next.diceValue = steps;
            next.stepsRemaining = steps;
            next.turnPhase = 'moving';
            setShowItemBag(false);
            sfx.playFanfare();
            const curNode = NODE_BY_ID[pl.nodeId];
            if (curNode.next.length > 1) {
              next.modal = { type: 'fork', nodeId: curNode.id, options: curNode.next, stepsLeft: steps };
              setState(next);
            } else {
              setState(next);
              walkStep(next, curNode.id, curNode.next[0], steps - 1);
            }
          }}
          onUseRareCandy={(monUid) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const mon = pl.pokemon.find((m) => m.uid === monUid);
            if (!mon || pl.inventory.rareCandy <= 0) return;
            pl.inventory.rareCandy -= 1;
            const { evolved } = applyRareCandy(mon);
            setShowItemBag(false);
            sfx.playFanfare();
            triggerConfetti();
            if (evolved) {
              registerSpecies(next, evolved.toId, pl.id);
              sfx.playCry(evolved.toId);
              next.modal = { type: 'evolution', playerId: pl.id, ...evolved };
            } else {
              showSplash({
                image: './assets/events/evolution_candy.jpg',
                badge: `🍬 Lv.${mon.level}！`,
                subBadge: `${POKEMON_BY_ID[mon.speciesId].name} 升級成功`,
                accent: 'linear-gradient(135deg, #0ea5e9, #8b5cf6)',
                pokemonId: mon.speciesId,
                autoCloseMs: 2000,
              });
            }
            setState(next);
          }}
          onUseSiegeHorn={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.siegeHorn <= 0) return;
            pl.inventory.siegeHorn -= 1;
            pl.nextBattleBuff = { ...(pl.nextBattleBuff || {}), shieldPierce: 0.5 };
            setShowItemBag(false);
            sfx.playFanfare();
            showSplash({
              image: './assets/events/trainer_skill.jpg',
              badge: `📯 破城號角！`,
              subBadge: '下場攻館炸碎 50% 護盾',
              accent: 'linear-gradient(135deg, #dc2626, #f59e0b)',
              trainerPortrait: TRAINER_BY_ID[pl.trainerId].portrait,
              autoCloseMs: 2000,
            });
            setState(next);
          }}
          onUseFortressShield={(nodeId) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const prop = next.properties[nodeId];
            if (!prop || pl.inventory.fortressShield <= 0) return;
            pl.inventory.fortressShield -= 1;
            prop.shieldEnergy = prop.maxShieldEnergy;
            pl.pokemon.forEach((m) => {
              if (m.assignedNodeId === nodeId) m.hp = m.maxHp;
            });
            setShowItemBag(false);
            sfx.playFanfare();
            showSplash({
              image: './assets/events/gym_victory.jpg',
              badge: `🛡️ 固守結界！`,
              subBadge: `${NODE_BY_ID[nodeId].name} 滿盾滿血`,
              accent: 'linear-gradient(135deg, #0284c7, #0ea5e9)',
              autoCloseMs: 2000,
            });
            setState(next);
          }}
          onUseRoadblock={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.roadblock <= 0) return;
            pl.inventory.roadblock -= 1;
            const cur = NODE_BY_ID[pl.nodeId];
            const n1 = cur.next[0];
            const targetId = NODE_BY_ID[n1]?.next[0] ?? n1;
            if (!next.roadblocks) next.roadblocks = [];
            if (!next.roadblocks.includes(targetId)) next.roadblocks.push(targetId);
            setShowItemBag(false);
            sfx.playConstruction();
            showSplash({
              image: './assets/events/trap_toll.jpg',
              badge: `🚧 設置路障！`,
              subBadge: NODE_BY_ID[targetId].name,
              trainerPortrait: undefined,
              accent: 'linear-gradient(135deg, #ea580c, #dc2626)',
              autoCloseMs: 2000,
            });
            setState(next);
          }}
          onUseBitterHerb={(tgtPid, tgtUid) => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            const tgt = next.players.find((p) => p.id === tgtPid);
            if (!tgt || (pl.inventory.bitterHerb || 0) <= 0) return;
            const mon = tgt.pokemon.find((m) => m.uid === tgtUid);
            if (
              !mon ||
              mon.isStarter ||
              isPokemonGarrisoned(next, mon) ||
              POKEMON_BY_ID[mon.speciesId]?.isMythical ||
              mon.equippedItem === 'sootheBell'
            ) {
              return;
            }
            pl.inventory.bitterHerb = Math.max(0, (pl.inventory.bitterHerb || 0) - 1);
            mon.friendship = Math.max(10, mon.friendship - 25);
            setShowItemBag(false);
            sfx.playAlarm();
            showSplash({
              image: './assets/scenes/trade_manga.jpg',
              badge: `🌿 苦味草藥！`,
              subBadge: `${tgt.name} 的 ${POKEMON_BY_ID[mon.speciesId].name} ❤️ -25`,
              pokemonId: mon.speciesId,
              accent: 'linear-gradient(135deg, #16a34a, #0d9488)',
              autoCloseMs: 2000,
            });
            setState(next);
          }}
          onUsePotion={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.potion <= 0) return;
            pl.inventory.potion -= 1;
            pl.pokemon.forEach((m) => (m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.6))));
            setShowItemBag(false);
            sfx.playCheer();
            flashBanner('💖 全隊 HP +60%！');
            setState(next);
          }}
          onUseEnergyDrink={() => {
            const next = cloneState(state);
            const pl = next.players[next.turnIndex];
            if (pl.inventory.energyDrink <= 0) return;
            pl.inventory.energyDrink -= 1;
            pl.energy = Math.min(pl.maxEnergy, pl.energy + 120);
            setShowItemBag(false);
            sfx.playCheer();
            flashBanner('⚡ 能量 +120！');
            setState(next);
          }}
          onClose={() => setShowItemBag(false)}
        />
      )}
    </div>
  );
}
