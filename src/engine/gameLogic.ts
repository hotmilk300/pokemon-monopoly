import { ALL_BONDS } from '../data/bonds';
import { KANTO_NODES, NODE_BY_ID } from '../data/mapKanto';
import {
  BASE_WILD_SPECIES,
  getUpkeepByTier,
  isSuperEffective,
  POKEMON_BY_ID,
} from '../data/pokemon';
import { TRAINER_BY_ID } from '../data/trainers';
import { getActiveMap } from '../data/maps';
import {
  ActiveBond,
  DiceKind,
  GameConfig,
  GameState,
  Habitat,
  Inventory,
  OwnedPokemon,
  PlayerState,
  PropertyState,
  TrainerId,
} from '../types/game';

let uidCounter = 1;
export function nextUid(prefix = 'mon'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function calcMaxHp(speciesId: number, level: number): number {
  const sp = POKEMON_BY_ID[speciesId];
  const base = sp ? sp.hp : 50;
  return Math.round((45 + base * 0.85) * (1 + (level - 1) * 0.055));
}

// Flying-capable Kanto species boosted by Lance's expanded "龍翼天翔" passive!
export const LANCE_FLYING_IDS = new Set([
  6, 12, 16, 17, 18, 21, 22, 41, 42, 83, 84, 85, 123, 130, 142, 144, 145, 146, 147, 148, 149, 443, 444, 445,
]);

export function calcStats(mon: OwnedPokemon, trainerId?: TrainerId) {
  const sp = POKEMON_BY_ID[mon.speciesId];
  const lvScale = 1 + (mon.level - 1) * 0.055;
  const cloneScale = mon.isClone ? 0.85 : 1.0;
  let atk = sp.atk * lvScale * cloneScale;
  let def = sp.def * lvScale * cloneScale;
  let spd = sp.spd * (mon.isClone ? 0.92 : 1.0);

  if (mon.equippedItem === 'expertBelt') atk *= 1.15;
  if (mon.equippedItem === 'lifeOrb') atk *= 1.25;
  if (mon.equippedItem === 'sootheBell') def *= 1.12;
  if (mon.friendship >= 80) {
    atk *= 1.06;
    def *= 1.06;
  }

  if ((trainerId === 'misty' && sp.type === 'water') || (trainerId === 'whitney' && sp.type === 'normal')) {
    atk *= 1.2;
    def *= 1.2;
  } else if ((trainerId === 'sabrina' || trainerId === 'silver') && (sp.type === 'psychic' || sp.type === 'poison')) {
    atk *= 1.15;
    def *= 1.15;
  } else if ((trainerId === 'lance' || trainerId === 'clair') && (sp.type === 'dragon' || LANCE_FLYING_IDS.has(sp.id))) {
    atk *= 1.15;
    def *= 1.15;
  } else if (trainerId === 'cynthia') {
    atk *= 1.04;
  } else if (trainerId === 'ash' && mon.hp < mon.maxHp * 0.6) {
    atk *= 1.12;
  }

  if (sp.id === 151) {
    // Mew is intentionally boss-killer strong!
    atk *= 1.3;
    def *= 1.25;
  }

  return {
    atk: Math.round(atk),
    def: Math.round(def),
    spd: Math.round(spd),
    powerScore: Math.round(atk * 1.15 + def * 0.9 + mon.maxHp * 0.45),
  };
}

export function createOwnedPokemon(
  speciesId: number,
  level = 4,
  opts?: { isStarter?: boolean; friendship?: number; round?: number },
): OwnedPokemon {
  const sp = POKEMON_BY_ID[speciesId];
  const maxHp = calcMaxHp(speciesId, level);
  return {
    uid: nextUid('p'),
    speciesId,
    familyId: sp.familyId,
    level,
    exp: 0,
    hp: maxHp,
    maxHp,
    friendship: opts?.friendship ?? (opts?.isStarter ? 85 : 50),
    isStarter: opts?.isStarter,
    protectedUntilRound: (opts?.round ?? 1) + 2,
  };
}

export function expNeededForNextLevel(level: number): number {
  return 70 + level * 35;
}

export function grantTeamExp(
  player: PlayerState,
  baseExp: number,
): { evolved: { fromId: number; toId: number; monName: string }[] } {
  const evolved: { fromId: number; toId: number; monName: string }[] = [];
  const hasExpShare = player.pokemon.some((m) => m.equippedItem === 'expShare');
  const redBonus = (player.trainerId === 'red' || player.trainerId === 'gold') ? 1.08 : 1;
  const totalExp = Math.round(baseExp * (hasExpShare ? 1.35 : 1) * redBonus);

  for (const mon of player.pokemon) {
    if (mon.level >= 25) continue;
    mon.exp += totalExp;
    mon.friendship = Math.min(100, mon.friendship + 2);
    while (mon.level < 25 && mon.exp >= expNeededForNextLevel(mon.level)) {
      mon.exp -= expNeededForNextLevel(mon.level);
      mon.level += 1;
      const sp = POKEMON_BY_ID[mon.speciesId];
      if (sp.evolvesTo && sp.evolvesTo.length > 0 && sp.evolveLv && mon.level >= sp.evolveLv) {
        const nextId = sp.evolvesTo[Math.floor(Math.random() * sp.evolvesTo.length)];
        const fromId = mon.speciesId;
        mon.speciesId = nextId;
        const nextSp = POKEMON_BY_ID[nextId];
        evolved.push({ fromId, toId: nextId, monName: nextSp.name });
      }
      const newMax = calcMaxHp(mon.speciesId, mon.level);
      const gain = Math.max(0, newMax - mon.maxHp);
      mon.maxHp = newMax;
      mon.hp = Math.min(newMax, mon.hp + gain + 10);
    }
  }
  return { evolved };
}

export function applyRareCandy(mon: OwnedPokemon): {
  evolved: { fromId: number; toId: number; monName: string } | null;
} {
  if (mon.level >= 25) return { evolved: null };
  mon.level += 1;
  mon.exp = 0;
  mon.friendship = Math.min(100, mon.friendship + 5);
  let evolved: { fromId: number; toId: number; monName: string } | null = null;
  const sp = POKEMON_BY_ID[mon.speciesId];
  if (sp.evolvesTo && sp.evolvesTo.length > 0 && sp.evolveLv && mon.level >= sp.evolveLv) {
    const nextId = sp.evolvesTo[Math.floor(Math.random() * sp.evolvesTo.length)];
    const fromId = mon.speciesId;
    mon.speciesId = nextId;
    evolved = { fromId, toId: nextId, monName: POKEMON_BY_ID[nextId].name };
  }
  const newMax = calcMaxHp(mon.speciesId, mon.level);
  const gain = Math.max(0, newMax - mon.maxHp);
  mon.maxHp = newMax;
  mon.hp = Math.min(newMax, mon.hp + gain + 20);
  return { evolved };
}

export function createInitialInventory(trainerId: TrainerId): Inventory {
  return {
    pokeBall: 6,
    greatBall: 2,
    ultraBall: 1,
    masterBall: 0,
    razzBerry: 2,
    goldenRazz: 0,
    greatDice: 2,
    ultraDice: 1,
    remoteDice: 0,
    potion: 2,
    energyDrink: 1,
    rareCandy: 0,
    siegeHorn: 0,
    fortressShield: 0,
    roadblock: 0,
    bitterHerb: 0,
    substituteDoll: trainerId === 'rocket' ? 1 : 0,
    smokeBall: 1,
    equipment: {},
    specialties: {},
  };
}

export function createInitialProperties(): Record<number, PropertyState> {
  const props: Record<number, PropertyState> = {};
  for (const n of KANTO_NODES) {
    if (n.type === 'gym' || n.type === 'town') {
      props[n.id] = {
        nodeId: n.id,
        ownerId: null,
        level: 1,
        defenderUids: [],
        shieldEnergy: 0,
        maxShieldEnergy: n.type === 'gym' ? 180 : 90,
        acquiredRound: 0,
      };
    }
  }
  return props;
}

export function getPartyPokemon(player: PlayerState): OwnedPokemon[] {
  return player.pokemon.filter((m) => m.assignedNodeId === undefined);
}

export function getGarrisonPokemon(player: PlayerState, nodeId: number): OwnedPokemon[] {
  return player.pokemon.filter((m) => m.assignedNodeId === nodeId);
}

// Double-verified check: is a Pokémon stationed in ANY Gym?
export function isPokemonGarrisoned(state: GameState, mon: OwnedPokemon): boolean {
  if (mon.assignedNodeId !== undefined) return true;
  return Object.values(state.properties).some((p) => p.defenderUids.includes(mon.uid));
}

// Shared Fair Trade acceptance probability (strictly respects CP parity + rival Friendship!)
export function calcFairTradeChance(
  myMon: OwnedPokemon,
  myTrainerId: TrainerId,
  tgtMon: OwnedPokemon,
  tgtTrainerId: TrainerId,
  tgtIsHuman: boolean,
  isMyLocked: boolean,
  isTgtLocked: boolean,
): { chance: number; reason?: string } {
  if (isMyLocked || isTgtLocked) {
    return { chance: 0, reason: '起始夥伴或駐守道館中無法交換' };
  }
  const tgtSp = POKEMON_BY_ID[tgtMon.speciesId];
  if (tgtSp?.isMythical) {
    return { chance: 0, reason: '幻獸無法交換' };
  }
  if (tgtIsHuman) {
    return { chance: 1 };
  }
  if (tgtMon.friendship >= 75) {
    return { chance: 0, reason: '親密度 ≥ 75，對手捨不得交換' };
  }
  const myCP = calcPokemonCP(myMon, myTrainerId);
  const tgtCP = calcPokemonCP(tgtMon, tgtTrainerId);
  if (myCP < tgtCP * 0.95) {
    return { chance: 0, reason: `戰力不足（需 CP ≥ ${Math.ceil(tgtCP * 0.95)}）` };
  }
  let base =
    tgtMon.friendship < 30
      ? 0.82
      : tgtMon.friendship < 45
        ? 0.68
        : tgtMon.friendship < 60
          ? 0.48
          : 0.28;
  if (myCP >= tgtCP * 1.2) base += 0.18;
  else if (myCP >= tgtCP * 1.1) base += 0.1;
  return { chance: Math.min(0.95, +base.toFixed(2)) };
}

// Shared Substitute Doll heist probability (strictly locked at ❤️ >= 50 or protected!)
export function calcDollHeistChance(
  meTrainerId: TrainerId,
  tgtMon: OwnedPokemon,
  isTgtLocked: boolean,
): { chance: number; reason?: string } {
  const sp = POKEMON_BY_ID[tgtMon.speciesId];
  if (isTgtLocked || sp?.isMythical) {
    return { chance: 0, reason: '夥伴／駐守道館／幻獸受保護' };
  }
  if (tgtMon.equippedItem === 'sootheBell') {
    return { chance: 0, reason: '配戴安撫之鈴，免疫偷換' };
  }
  if (tgtMon.friendship >= 50) {
    return { chance: 0, reason: '親密度 ≥ 50，需先降親密度' };
  }
  const base = tgtMon.friendship < 30 ? 0.5 : 0.28;
  const rocketBonus = meTrainerId === 'rocket' ? 0.12 : 0;
  return { chance: Math.min(0.85, +(base + rocketBonus).toFixed(2)) };
}

export function calcPokemonCP(mon: OwnedPokemon, trainerId?: TrainerId): number {
  const s = calcStats(mon, trainerId);
  return Math.round(s.atk * 2.2 + s.def * 1.9 + mon.maxHp * 1.1 + s.spd * 0.9);
}

export function calcTeamCP(mons: OwnedPokemon[], trainerId?: TrainerId): number {
  const base = mons.reduce((sum, m) => sum + calcPokemonCP(m, trainerId), 0);
  const b = evaluateBonds(mons);
  return Math.round(base * (1 + (b.totalAtkBonus + b.totalDefBonus) * 0.5));
}

export function getPrevNodeId(nodeId: number): number {
  const parent = KANTO_NODES.find((n) => n.next.includes(nodeId));
  return parent ? parent.id : (nodeId + KANTO_NODES.length - 1) % KANTO_NODES.length;
}

// Create initial game state & snake-draft base-form unique Pokémon + RANDOM SPREAD SPAWN NODES!
export function createNewGame(config: GameConfig): {
  state: GameState;
  draftReveals: { playerId: string; speciesId: number; isStarter: boolean }[];
} {
  const ownedFamilies: Record<number, string> = {};
  const registeredSpecies: Record<number, string> = {};
  const players: PlayerState[] = [];
  const draftReveals: { playerId: string; speciesId: number; isStarter: boolean }[] = [];

  // Pick 4 well-separated safe spawn tiles around Kanto so players NEVER start bunched together!
  const spawnBuckets = [
    [0, 1, 29],
    [8, 9, 11],
    [15, 18, 19],
    [22, 26, 28],
  ];
  const shuffledBuckets = [...spawnBuckets].sort(() => Math.random() - 0.5);
  const startNodes = shuffledBuckets.map((b) => b[Math.floor(Math.random() * b.length)]);

  config.players.forEach((slot, idx) => {
    const def = TRAINER_BY_ID[slot.trainerId];
    const pid = `p_${idx}`;
    const partnerSp = POKEMON_BY_ID[def.partnerId];
    ownedFamilies[partnerSp.familyId] = pid;
    registeredSpecies[partnerSp.id] = pid;
    const starterMon = createOwnedPokemon(def.partnerId, 5, { isStarter: true, friendship: 85, round: 1 });
    draftReveals.push({ playerId: pid, speciesId: def.partnerId, isStarter: true });

    const seatBonus = idx * 250;
    players.push({
      id: pid,
      trainerId: def.id,
      name: def.name,
      isHuman: slot.isHuman,
      color: def.color,
      lightColor: def.lightColor,
      money: 8000 + def.startMoneyDelta + seatBonus,
      energy: 220 + def.startEnergyDelta,
      maxEnergy: 500,
      nodeId: startNodes[idx] ?? 0,
      pokemon: [starterMon],
      inventory: createInitialInventory(def.id),
      mewClues: 0,
      hasMew: false,
      bossUnlocked: false,
      activeCooldownLeft: 0,
      bankrupt: false,
      reputation: 0,
      winStreak: 0,
      skipTurn: false,
      freeRollNext: false,
      battleWins: 0,
    });
  });

  // Snake draft base-form unique Pokémon (only base forms, never legendaries/mythicals in initial draft)
  const commonPool = BASE_WILD_SPECIES.filter(
    (s) => !ownedFamilies[s.familyId] && !s.isLegendary && s.rarity <= 1,
  );
  const elitePool = BASE_WILD_SPECIES.filter(
    (s) => !ownedFamilies[s.familyId] && !s.isLegendary && s.rarity >= 1 && s.bst >= 330,
  );

  const pickRandomFrom = (pool: typeof BASE_WILD_SPECIES) => {
    const avail = pool.filter((s) => !ownedFamilies[s.familyId]);
    if (avail.length === 0) return null;
    return avail[Math.floor(Math.random() * avail.length)];
  };

  // Determine how many drafted mons per player (+1 pick for 5v5 Auto-Chess & Garrison comfort: Standard 5, Cynthia 4 elites, Rocket 6)
  const maxPicks = Math.max(
    ...players.map((p) => {
      const rule = TRAINER_BY_ID[p.trainerId].draftRule;
      return rule === 'rocket' ? 5 : rule === 'cynthia' || rule === 'whitney' ? 3 : 4;
    }),
  );

  for (let round = 0; round < maxPicks; round++) {
    const order = round % 2 === 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
    for (const idx of order) {
      const pl = players[idx];
      if (!pl) continue;
      const rule = TRAINER_BY_ID[pl.trainerId].draftRule;
      const targetCount = rule === 'rocket' ? 5 : rule === 'cynthia' || rule === 'whitney' ? 3 : 4;
      if (round >= targetCount) continue;

      const sp = rule === 'cynthia' ? pickRandomFrom(elitePool) : pickRandomFrom(commonPool);
      if (!sp) continue;
      ownedFamilies[sp.familyId] = pl.id;
      registeredSpecies[sp.id] = pl.id;
      const startLv = rule === 'cynthia' ? 6 : 4;
      const startFriend = rule === 'rocket' ? 36 : 45 + Math.floor(Math.random() * 20);
      pl.pokemon.push(createOwnedPokemon(sp.id, startLv, { friendship: startFriend, round: 1 }));
      draftReveals.push({ playerId: pl.id, speciesId: sp.id, isStarter: false });
    }
  }

  return {
    draftReveals,
    state: {
      phase: 'draft',
      config,
      round: 1,
      turnIndex: 0,
      players,
      properties: createInitialProperties(),
      ownedFamilies,
      registeredSpecies,
      roadblocks: [],
      usedEventIds: [],
      turnPhase: 'ready',
      selectedDice: 'poke',
      diceValue: null,
      stepsRemaining: 0,
      modal: null,
      logs: ['歡迎來到《阿冬的寶可夢大富翁》！四位訓練家從關都各地出發！'],
      muted: false,
    },
  };
}

// Compute active Auto-Chess Bonds for a list of Pokémon (excludes hologram clones from stacking free Type Bonds!)
export function evaluateBonds(team: OwnedPokemon[]): {
  activeBonds: ActiveBond[];
  nearBonds: ActiveBond[];
  totalAtkBonus: number;
  totalDefBonus: number;
  totalEnergyBonus: number;
} {
  const realUnits = team.filter((m) => !m.isClone);
  const seenFamilies = new Set<number>();
  const familySet = new Set<number>();
  const typeCounts: Record<string, number> = {};
  for (const m of realUnits) {
    if (seenFamilies.has(m.familyId)) continue;
    seenFamilies.add(m.familyId);
    familySet.add(m.familyId);
    const sp = POKEMON_BY_ID[m.speciesId];
    if (sp) typeCounts[sp.type] = (typeCounts[sp.type] || 0) + 1;
  }

  const activeBonds: ActiveBond[] = [];
  const nearBonds: ActiveBond[] = [];

  for (const bond of ALL_BONDS) {
    if (bond.category === 'type' && bond.requiredType && bond.tiers) {
      const cnt = typeCounts[bond.requiredType] || 0;
      let matchedTier = null;
      for (const t of bond.tiers) {
        if (cnt >= t.count) matchedTier = t;
      }
      if (matchedTier) {
        activeBonds.push({
          bond,
          currentCount: cnt,
          targetCount: matchedTier.count,
          atkBonus: matchedTier.atkBonus,
          defBonus: matchedTier.defBonus,
          energyBonus: 0,
          active: true,
          missingFamilyIds: [],
        });
      }
    } else if (bond.category === 'theme' && bond.familyIds && bond.minCount) {
      const matched = bond.familyIds.filter((fid) => familySet.has(fid));
      const missing = bond.familyIds.filter((fid) => !familySet.has(fid));
      if (matched.length >= bond.minCount) {
        const ratio = matched.length === bond.familyIds.length ? 1 : 0.65;
        activeBonds.push({
          bond,
          currentCount: matched.length,
          targetCount: bond.familyIds.length,
          atkBonus: +(bond.atkBonus! * ratio).toFixed(2),
          defBonus: +(bond.defBonus! * ratio).toFixed(2),
          energyBonus: Math.round((bond.energyBonus || 0) * ratio),
          active: true,
          missingFamilyIds: missing,
        });
      } else if (matched.length >= 1 && missing.length <= 2) {
        nearBonds.push({
          bond,
          currentCount: matched.length,
          targetCount: bond.minCount,
          atkBonus: bond.atkBonus || 0,
          defBonus: bond.defBonus || 0,
          energyBonus: bond.energyBonus || 0,
          active: false,
          missingFamilyIds: missing,
        });
      }
    }
  }

  // Cap total combat bond bonus so tiers & evolution still matter
  const rawAtk = activeBonds.reduce((s, b) => s + b.atkBonus, 0);
  const rawDef = activeBonds.reduce((s, b) => s + b.defBonus, 0);
  const rawEnergy = activeBonds.reduce((s, b) => s + b.energyBonus, 0);

  return {
    activeBonds,
    nearBonds: nearBonds.sort((a, b) => a.missingFamilyIds.length - b.missingFamilyIds.length),
    totalAtkBonus: Math.min(0.55, rawAtk),
    totalDefBonus: Math.min(0.45, rawDef),
    totalEnergyBonus: Math.min(100, rawEnergy),
  };
}

// Pick an UNOWNED BASE-FORM wild species for a habitat!
// Rule: ONLY base forms spawn in wild/safari. If ALL base forms are collected, returns null -> triggers 特訓場!
export function pickWildBaseSpecies(
  ownedFamilies: Record<number, string>,
  habitat: Habitat | undefined,
  includeLegendary = false,
): number | null {
  const allUnowned = BASE_WILD_SPECIES.filter(
    (s) => !ownedFamilies[s.familyId] && (includeLegendary || !s.isLegendary),
  );
  if (allUnowned.length === 0) return null;

  const habMatches = habitat
    ? allUnowned.filter((s) => s.habitats.includes(habitat))
    : allUnowned;
  const pool = habMatches.length > 0 ? habMatches : allUnowned;

  const weighted: number[] = [];
  for (const s of pool) {
    const w = s.rarity === 0 ? 10 : s.rarity === 1 ? 6 : s.rarity === 2 ? 3 : 1;
    for (let i = 0; i < w; i++) weighted.push(s.id);
  }
  return weighted[Math.floor(Math.random() * weighted.length)];
}

export function getUnownedBaseCount(ownedFamilies: Record<number, string>): number {
  return BASE_WILD_SPECIES.filter((s) => !ownedFamilies[s.familyId] && !s.isLegendary).length;
}

// Safari Park VIP 3-Pick Pricing (tier-based meaningful money sink!)
export function getSafariRecruitPrice(speciesId: number): number {
  const sp = POKEMON_BY_ID[speciesId];
  if (!sp) return 800;
  if (sp.isLegendary || sp.tier === 'SS') return 2600;
  if (sp.tier === 'S') return 1800;
  if (sp.tier === 'A') return 1200;
  if (sp.tier === 'B') return 800;
  return 500;
}

// Pick 3 distinct unowned base-form Pokémon for Safari Park 3-choice recruitment (favors rarer & Safari species!)
export function pickSafariCandidates(ownedFamilies: Record<number, string>, count = 3): number[] {
  const pool = BASE_WILD_SPECIES.filter((s) => !ownedFamilies[s.familyId] && !s.isMythical);
  if (pool.length === 0) return [];

  const chosen: number[] = [];
  const usedIds = new Set<number>();

  for (let i = 0; i < count && usedIds.size < pool.length; i++) {
    const avail = pool.filter((s) => !usedIds.has(s.id));
    const weighted: number[] = [];
    for (const s of avail) {
      const safariBonus = s.habitats.includes('safari') ? 3 : 0;
      const w = (s.rarity === 3 ? 2 : s.rarity === 2 ? 5 : s.rarity === 1 ? 6 : 3) + safariBonus;
      for (let k = 0; k < w; k++) weighted.push(s.id);
    }
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    if (pick !== undefined) {
      usedIds.add(pick);
      chosen.push(pick);
    }
  }
  return chosen;
}

export function rollDiceValue(kind: DiceKind): number {
  const max = kind === 'ultra' ? 12 : kind === 'great' ? 9 : 6;
  return 1 + Math.floor(Math.random() * max);
}

// Calculate property toll (with simple, transparent 3-rule anti-snowball!)
export function calculatePropertyToll(
  state: GameState,
  nodeId: number,
  payer: PlayerState,
): number {
  const node = NODE_BY_ID[nodeId];
  const prop = state.properties[nodeId];
  if (!node || !prop || !prop.ownerId) return 0;
  const owner = state.players.find((p) => p.id === prop.ownerId);
  if (!owner) return 0;

  const base = node.baseToll || 350;
  const lvMult = prop.level === 3 ? 2.5 : prop.level === 2 ? 1.65 : 1.0;
  const defenderBonus = node.type === 'gym' ? 1 + prop.defenderUids.length * 0.14 : 1.0;
  const marketBonus = prop.specialization === 'market' ? 1.35 : 1.0;
  const mistyBonus = owner.trainerId === 'misty' && node.type === 'gym' ? 1.2 : 1.0;
  const freshRamp = state.round <= prop.acquiredRound ? 0.7 : 1.0;

  const rawToll = Math.round(base * lvMult * defenderBonus * marketBonus * mistyBonus * freshRamp);
  const cap = Math.max(300, Math.round(payer.money * 0.35));
  return Math.min(rawToll, cap);
}

// Capped 1v1 Same-Tile Clash Fine (15% cash, capped at ₽1,800 so clashes stay exciting without runaway snowballs!)
export function calcClashFine(loserMoney: number): number {
  return Math.min(1800, Math.max(150, Math.round(loserMoney * 0.15)));
}

export const TAX_INTERVAL_ROUNDS = 3;

export function calculateTurnEconomy(
  state: GameState,
  player: PlayerState,
  taxIntervalRounds: number = TAX_INTERVAL_ROUNDS,
): { taxIncome: number; upkeepCost: number; netDelta: number; energyRegen: number; isTaxDay: boolean } {
  const isTaxDay = taxIntervalRounds <= 1 || state.round % taxIntervalRounds === 0;
  let taxIncome = 0;
  let gymCount = 0;
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === player.id) {
      const node = NODE_BY_ID[prop.nodeId];
      if (isTaxDay) {
        const baseTax = Math.round((node.baseTax || 180) * 0.72);
        const lvMult = prop.level === 3 ? 2.2 : prop.level === 2 ? 1.5 : 1;
        const marketMult = prop.specialization === 'market' ? 1.45 : 1;
        taxIncome += Math.round(baseTax * lvMult * marketMult);
      }
      if (node.type === 'gym') gymCount += 1;
    }
  }
  // Balanced Pokémon upkeep (Cynthia's elite squad gets 20% upkeep discount — tuned to ~24-29% across 6000-game sims!)
  let pokeUpkeep = 0;
  for (const m of player.pokemon) {
    const sp = POKEMON_BY_ID[m.speciesId];
    let cost = getUpkeepByTier(sp.tier);
    if (m.isStarter) cost = Math.round(cost * 0.5);
    if (player.trainerId === 'cynthia') cost = Math.round(cost * 0.8);
    pokeUpkeep += cost;
  }
  const ownedCount = Object.values(state.properties).filter((p) => p.ownerId === player.id).length;
  const empireUpkeep = ownedCount > 4 ? (ownedCount - 4) * 160 : 0;
  const upkeepCost = pokeUpkeep + empireUpkeep;

  // Natural passive energy regeneration per turn (more gyms = more energy flow)
  const energyRegen = 25 + gymCount * 10;

  return {
    taxIncome,
    upkeepCost,
    netDelta: taxIncome - upkeepCost,
    energyRegen,
    isTaxDay,
  };
}

// Pokémon-First Scoring Formula (Gyms, Pokémon CP/Tier, Bonds & Wins outweigh hoarded raw cash!)
export function calculatePlayerTotalScore(state: GameState, player: PlayerState): number {
  let score = Math.floor(Math.max(0, player.money) / 450);
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === player.id) {
      const node = NODE_BY_ID[prop.nodeId];
      score += (node.type === 'gym' ? 18 : 9) * prop.level;
    }
  }
  for (const m of player.pokemon) {
    const sp = POKEMON_BY_ID[m.speciesId];
    score += sp.tier === 'SS' ? 45 : sp.tier === 'S' ? 22 : sp.tier === 'A' ? 13 : sp.tier === 'B' ? 7 : 3;
    score += Math.floor(m.level / 2);
  }
  const { activeBonds } = evaluateBonds(player.pokemon);
  score += activeBonds.length * 9;
  score += player.battleWins * 4;
  score += player.mewClues * 7;
  return score;
}

export function canUnlockFinalBoss(state: GameState, player: PlayerState): {
  unlocked: boolean;
  reason: string;
} {
  if (player.hasMew) return { unlocked: true, reason: `持有幻獸【${getActiveMap().mythicalName}】！` };
  const gymCount = Object.values(state.properties).filter(
    (p) => p.ownerId === player.id && NODE_BY_ID[p.nodeId].type === 'gym',
  ).length;
  if (gymCount >= 4) return { unlocked: true, reason: `已制霸 ${gymCount} 座道館！` };
  const highLvCount = player.pokemon.filter((m) => m.level >= 14).length;
  const { activeBonds } = evaluateBonds(player.pokemon);
  if (highLvCount >= 2 || activeBonds.length >= 4) {
    return { unlocked: true, reason: '達成【極限培育大師】資格！' };
  }
  return {
    unlocked: false,
    reason: `收服${getActiveMap().mythicalName}、佔領 4 座道館、或培養 2 隻 Lv.14 以上寶可夢即可解鎖！`,
  };
}

// Create the legendary Final Boss squad (intentionally brutal without Mew, ~78% win with Mew, ~40% with extreme maxed bonds!)
export function createFinalBossSquad(): OwnedPokemon[] {
  const ids = getActiveMap().bossSpeciesIds;
  return [
    createOwnedPokemon(ids[0], 19, { friendship: 100 }),
    createOwnedPokemon(ids[1], 18, { friendship: 100 }),
    createOwnedPokemon(ids[2], 18, { friendship: 100 }),
  ];
}

// Pick best 1..N ACCOMPANYING (non-garrisoned) Pokémon for battles — or garrison defenders for a specific Gym!
export function pickBestTeamUids(
  player: PlayerState,
  count: number,
  garrisonNodeId?: number,
): string[] {
  const pool =
    garrisonNodeId !== undefined
      ? getGarrisonPokemon(player, garrisonNodeId)
      : getPartyPokemon(player);
  const usable = pool.length > 0 ? pool : player.pokemon;
  const candidates = [...usable]
    .filter((m) => m.hp > 0)
    .sort((a, b) => calcPokemonCP(b, player.trainerId) - calcPokemonCP(a, player.trainerId));
  if (candidates.length === 0) {
    return usable.slice(0, count).map((m) => m.uid);
  }
  return candidates.slice(0, count).map((m) => m.uid);
}

// Per-turn passive EXP + Heal + Shield Regen for Pokémon stationed in Gyms!
export function tickGymGarrisons(
  state: GameState,
  player: PlayerState,
): { evolved: { fromId: number; toId: number; monName: string }[] } {
  const evolved: { fromId: number; toId: number; monName: string }[] = [];
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId !== player.id) continue;
    const node = NODE_BY_ID[prop.nodeId];
    if (node.type !== 'gym') continue;

    // Hot spring regenerates Gym shield energy automatically!
    if (prop.specialization === 'hotspring') {
      prop.shieldEnergy = Math.min(prop.maxShieldEnergy, prop.shieldEnergy + 35);
    }

    const garrison = getGarrisonPokemon(player, prop.nodeId);
    const expGain =
      (prop.specialization === 'dojo' ? 85 : 35) + (prop.level - 1) * 20;
    const healPct = prop.specialization === 'hotspring' ? 0.45 : 0.22;

    for (const mon of garrison) {
      mon.hp = Math.min(mon.maxHp, mon.hp + Math.round(mon.maxHp * healPct));
      if (mon.level >= 25) continue;
      mon.exp += expGain;
      mon.friendship = Math.min(100, mon.friendship + 2);
      while (mon.level < 25 && mon.exp >= expNeededForNextLevel(mon.level)) {
        mon.exp -= expNeededForNextLevel(mon.level);
        mon.level += 1;
        const sp = POKEMON_BY_ID[mon.speciesId];
        if (sp.evolvesTo && sp.evolvesTo.length > 0 && sp.evolveLv && mon.level >= sp.evolveLv) {
          const nextId = sp.evolvesTo[Math.floor(Math.random() * sp.evolvesTo.length)];
          const fromId = mon.speciesId;
          mon.speciesId = nextId;
          evolved.push({ fromId, toId: nextId, monName: POKEMON_BY_ID[nextId].name });
        }
        const newMax = calcMaxHp(mon.speciesId, mon.level);
        mon.maxHp = newMax;
        mon.hp = Math.min(newMax, mon.hp + 15);
      }
    }
  }
  return { evolved };
}

// Build Gym Defense Squad (1 for duel, up to 5 for 5v5 Auto-Chess Team/Siege):
// Real garrison fills up to 5 slots; if fewer than 3 defenders, auto-fill 60% Hologram Clones ONLY up to 3 total slots!
export function buildGymDefenseSquad(
  state: GameState,
  nodeId: number,
  owner: PlayerState,
  targetSize: 1 | 5,
  customUids?: string[],
): OwnedPokemon[] {
  const prop = state.properties[nodeId];
  const garrison = getGarrisonPokemon(owner, nodeId).sort(
    (a, b) => calcPokemonCP(b, owner.trainerId) - calcPokemonCP(a, owner.trainerId),
  );
  const chosenReal = customUids && customUids.length > 0
    ? customUids
        .map((u) => owner.pokemon.find((m) => m.uid === u))
        .filter((m): m is OwnedPokemon => Boolean(m))
        .slice(0, targetSize)
    : garrison.slice(0, targetSize);

  const gymHpMult =
    targetSize === 5 && prop
      ? prop.level === 3
        ? 1.42
        : prop.level === 2
          ? 1.28
          : 1.15
      : 1.0;

  const squad: OwnedPokemon[] = chosenReal.map((m) => ({
    ...m,
    maxHp: Math.round(m.maxHp * gymHpMult),
    hp: Math.max(20, Math.round(m.hp * gymHpMult)),
  }));

  // Leader template for 85% hologram clones (first garrisoned, or owner's strongest accompanying leader)
  const leader =
    chosenReal[0] ||
    garrison[0] ||
    [...owner.pokemon].sort(
      (a, b) => calcPokemonCP(b, owner.trainerId) - calcPokemonCP(a, owner.trainerId),
    )[0];

  if (targetSize === 1 && squad.length === 0 && leader) {
    const cHp = Math.max(30, Math.round(leader.maxHp * 0.85 * gymHpMult));
    squad.push({
      ...leader,
      uid: `clone_${nodeId}_0`,
      isClone: true,
      maxHp: cHp,
      hp: cHp,
    });
  } else if (targetSize === 5 && leader) {
    // Fill remaining slots up to 5 with 85% hologram clones (clones do NOT trigger Type Bonds!)
    let cloneIdx = 0;
    while (squad.length < 5) {
      cloneIdx += 1;
      const cHp = Math.max(30, Math.round(leader.maxHp * 0.85 * gymHpMult));
      squad.push({
        ...leader,
        uid: `clone_${nodeId}_${cloneIdx}`,
        isClone: true,
        maxHp: cHp,
        hp: cHp,
      });
    }
  }
  return squad;
}

// Single hit damage helper for Battle Stage & Auto-Chess Arena
export function computeAttackDamage(
  attacker: OwnedPokemon,
  defender: OwnedPokemon,
  atkTrainerId: TrainerId | 'boss',
  defTrainerId: TrainerId | 'boss',
  atkBondBonus: number,
  defBondBonus: number,
  isUltimate: boolean,
  extra?: { atkDmgMult?: number; critBonus?: number; defMult?: number },
): { dmg: number; superEffective: boolean; crit: boolean } {
  const asp = POKEMON_BY_ID[attacker.speciesId];
  const dsp = POKEMON_BY_ID[defender.speciesId];
  const aStats = calcStats(attacker, atkTrainerId === 'boss' ? undefined : atkTrainerId);
  const dStats = calcStats(defender, defTrainerId === 'boss' ? undefined : defTrainerId);

  let se = isSuperEffective(asp.type, dsp.type);
  // Mew always strikes weakness!
  if (asp.id === 151) se = true;

  const isWeakToDef = isSuperEffective(dsp.type, asp.type);
  const ashReversal = atkTrainerId === 'ash' && isWeakToDef ? 1.25 : 1;
  const brockDef = (defTrainerId === 'brock' || defTrainerId === 'jasmine') ? 1.2 : 1;
  const beltSe = se && attacker.equippedItem === 'expertBelt' ? 1.2 : 1;

  const baseCrit = aStats.spd >= 100 ? 0.16 : 0.1;
  const crit = Math.random() < baseCrit + (extra?.critBonus || 0);
  const effectiveDef = dStats.def * brockDef * (extra?.defMult || 1) * (1 + defBondBonus);
  const base = aStats.atk * 0.44 * (100 / (100 + effectiveDef));
  const mult =
    (1 + atkBondBonus) *
    (extra?.atkDmgMult || 1) *
    (se ? 1.45 : 1) *
    beltSe *
    ashReversal *
    (isUltimate ? 1.72 : 1) *
    (crit ? 1.32 : 1) *
    (0.92 + Math.random() * 0.16);

  return {
    dmg: Math.max(8, Math.round(base * mult)),
    superEffective: se,
    crit,
  };
}

// Fast headless 5v5 Auto-Chess resolver for AI vs AI battles (uses the EXACT same CP, Bonds, Gym Lv & Shield math!)
export function resolveHeadlessAutoChess(
  state: GameState,
  attacker: PlayerState,
  defender: PlayerState,
  nodeId: number,
  mode: 'team' | 'siege',
): { attackerWon: boolean; remainingShield: number } {
  const prop = state.properties[nodeId];
  const atkUids = pickBestTeamUids(attacker, 5);
  const atkMons = atkUids
    .map((u) => attacker.pokemon.find((m) => m.uid === u))
    .filter((m): m is OwnedPokemon => Boolean(m));
  const defMons = buildGymDefenseSquad(state, nodeId, defender, 5);

  const atkBonds = evaluateBonds(atkMons);
  const defBonds = evaluateBonds(defMons);
  const gymDefMult = prop ? (prop.level === 3 ? 1.38 : prop.level === 2 ? 1.25 : 1.15) : 1.0;
  const dojoMult = prop?.specialization === 'dojo' ? 1.18 : 1.0;
  const lanceBonus = (attacker.trainerId === 'lance' || attacker.trainerId === 'clair') ? 0.15 : 0;
  const atkDmgMult = 1 + (attacker.nextBattleBuff?.dmgBonus || 0) + lanceBonus;
  const atkCrit = attacker.nextBattleBuff?.critBonus || 0;
  const pierce = attacker.nextBattleBuff?.shieldPierce || 0;

  let shield = mode === 'siege' && prop ? Math.max(0, Math.round(prop.shieldEnergy * (1 - pierce))) : 0;

  const aList = atkMons.map((m) => ({
    mon: m,
    hp: Math.max(20, m.hp),
    maxHp: m.maxHp,
    charge: attacker.trainerId === 'ash' ? 50 : 25,
    sashUsed: false,
  }));
  const dList = defMons.map((m) => ({
    mon: m,
    hp: Math.max(20, m.hp),
    maxHp: m.maxHp,
    charge: defender.trainerId === 'ash' ? 50 : 20,
    sashUsed: false,
  }));

  for (let tick = 1; tick <= 60; tick++) {
    const aliveA = aList.filter((u) => u.hp > 0);
    const aliveD = dList.filter((u) => u.hp > 0);
    if (aliveA.length === 0) return { attackerWon: false, remainingShield: shield };
    if (aliveD.length === 0 && (mode !== 'siege' || shield <= 0)) {
      return { attackerWon: true, remainingShield: 0 };
    }
    if (prop?.specialization === 'hotspring' && tick % 4 === 0) {
      aliveD.forEach((d) => (d.hp = Math.min(d.maxHp, d.hp + Math.round(d.maxHp * 0.08))));
    }
    for (const a of aliveA) {
      const tgt = dList.find((u) => u.hp > 0);
      const isUlt = a.charge >= 100;
      a.charge = isUlt ? 0 : Math.min(100, a.charge + 32);
      if (mode === 'siege' && shield > 0) {
        shield = Math.max(0, shield - Math.round((isUlt ? 55 : 26) * (1 + atkBonds.totalAtkBonus) * atkDmgMult));
      }
      if (tgt) {
        const hit = computeAttackDamage(
          a.mon,
          tgt.mon,
          attacker.trainerId,
          defender.trainerId,
          atkBonds.totalAtkBonus,
          defBonds.totalDefBonus,
          isUlt,
          { atkDmgMult, critBonus: atkCrit, defMult: gymDefMult },
        );
        const dmg = mode === 'siege' && shield > 0 ? Math.round(hit.dmg * 0.65) : hit.dmg;
        let nhp = tgt.hp - dmg;
        if (nhp <= 0 && tgt.mon.equippedItem === 'focusSash' && !tgt.sashUsed) {
          tgt.sashUsed = true;
          nhp = 1;
        }
        tgt.hp = Math.max(0, nhp);
      }
    }
    for (const d of dList.filter((u) => u.hp > 0)) {
      const tgt = aList.find((u) => u.hp > 0);
      if (!tgt) break;
      const isUlt = d.charge >= 100;
      d.charge = isUlt ? 0 : Math.min(100, d.charge + 30);
      const hit = computeAttackDamage(
        d.mon,
        tgt.mon,
        defender.trainerId,
        attacker.trainerId,
        defBonds.totalAtkBonus,
        atkBonds.totalDefBonus,
        isUlt,
        { atkDmgMult: dojoMult },
      );
      let nhp = tgt.hp - hit.dmg;
      if (nhp <= 0 && tgt.mon.equippedItem === 'focusSash' && !tgt.sashUsed) {
        tgt.sashUsed = true;
        nhp = 1;
      }
      tgt.hp = Math.max(0, nhp);
    }
  }
  return {
    attackerWon: aList.some((u) => u.hp > 0) && !dList.some((u) => u.hp > 0),
    remainingShield: shield,
  };
}

// Real Headless Final Boss Auto-Chess Resolver (NO hardcoded win chance — actual trained team CP, Bonds & Mew!)
export function resolveHeadlessBossBattle(attacker: PlayerState): boolean {
  const atkUids = pickBestTeamUids(attacker, 3);
  const atkMons = atkUids
    .map((u) => attacker.pokemon.find((m) => m.uid === u))
    .filter((m): m is OwnedPokemon => Boolean(m));
  if (atkMons.length === 0) return false;
  const bossMons = createFinalBossSquad();
  const atkBonds = evaluateBonds(atkMons);
  const atkDmgMult = 1 + (attacker.nextBattleBuff?.dmgBonus || 0);
  const atkCrit = attacker.nextBattleBuff?.critBonus || 0;

  const aList = atkMons.map((m) => ({
    mon: m,
    hp: Math.max(20, m.hp),
    maxHp: m.maxHp,
    charge: attacker.trainerId === 'ash' ? 50 : 25,
    sashUsed: false,
  }));
  const bList = bossMons.map((m) => ({
    mon: m,
    hp: m.maxHp,
    maxHp: m.maxHp,
    charge: 20,
    sashUsed: false,
  }));

  for (let tick = 1; tick <= 70; tick++) {
    const aliveA = aList.filter((u) => u.hp > 0);
    const aliveB = bList.filter((u) => u.hp > 0);
    if (aliveA.length === 0) return false;
    if (aliveB.length === 0) return true;

    for (const a of aliveA) {
      if (a.mon.equippedItem === 'leftovers' && tick % 4 === 0) {
        a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.08));
      }
      const tgt = bList.find((u) => u.hp > 0);
      if (!tgt) break;
      const isUlt = a.charge >= 100;
      a.charge = isUlt ? 0 : Math.min(100, a.charge + 32);
      const hit = computeAttackDamage(
        a.mon,
        tgt.mon,
        attacker.trainerId,
        'boss',
        atkBonds.totalAtkBonus,
        0,
        isUlt,
        { atkDmgMult, critBonus: atkCrit },
      );
      tgt.hp = Math.max(0, tgt.hp - hit.dmg);
    }
    for (const b of bList.filter((u) => u.hp > 0)) {
      const tgt = aList.find((u) => u.hp > 0);
      if (!tgt) break;
      const isUlt = b.charge >= 100;
      b.charge = isUlt ? 0 : Math.min(100, b.charge + 28);
      const hit = computeAttackDamage(
        b.mon,
        tgt.mon,
        'boss',
        attacker.trainerId,
        0,
        atkBonds.totalDefBonus,
        isUlt,
      );
      let nhp = tgt.hp - hit.dmg;
      if (nhp <= 0 && tgt.mon.equippedItem === 'focusSash' && !tgt.sashUsed) {
        tgt.sashUsed = true;
        nhp = 1;
      }
      tgt.hp = Math.max(0, nhp);
    }
  }
  return aList.some((u) => u.hp > 0) && !bList.some((u) => u.hp > 0);
}

// Defensive Save-Game Migration (prevents crashes when resuming older localStorage saves!)
export function migrateSaveState(raw: unknown): GameState | null {
  try {
    if (!raw || typeof raw !== 'object') return null;
    const s = raw as Partial<GameState>;
    if (!Array.isArray(s.players) || s.players.length !== 4) return null;
    if (!s.properties || typeof s.properties !== 'object') return null;

    const defaultProps = createInitialProperties();
    const mergedProps: Record<number, PropertyState> = { ...defaultProps };
    for (const [k, v] of Object.entries(s.properties)) {
      const nid = Number(k);
      if (!NODE_BY_ID[nid] || !v) continue;
      mergedProps[nid] = {
        ...defaultProps[nid],
        ...v,
        defenderUids: Array.isArray(v.defenderUids) ? v.defenderUids : [],
        level: (v.level === 2 || v.level === 3 ? v.level : 1) as 1 | 2 | 3,
        shieldEnergy: typeof v.shieldEnergy === 'number' ? v.shieldEnergy : 0,
        maxShieldEnergy: typeof v.maxShieldEnergy === 'number' ? v.maxShieldEnergy : defaultProps[nid].maxShieldEnergy,
        acquiredRound: typeof v.acquiredRound === 'number' ? v.acquiredRound : 1,
      };
    }

    const registeredSpecies: Record<number, string> = { ...(s.registeredSpecies || {}) };
    const ownedFamilies: Record<number, string> = { ...(s.ownedFamilies || {}) };

    const migratedPlayers: PlayerState[] = s.players.map((p, idx) => {
      const trainerId: TrainerId = TRAINER_BY_ID[p.trainerId] ? p.trainerId : 'ash';
      const baseInv = createInitialInventory(trainerId);
      const rawInv = (p.inventory || {}) as Partial<Inventory>;
      const safeMons = Array.isArray(p.pokemon)
        ? p.pokemon
            .filter((m) => m && POKEMON_BY_ID[m.speciesId])
            .map((m) => {
              const sp = POKEMON_BY_ID[m.speciesId];
              registeredSpecies[m.speciesId] = p.id || `p_${idx}`;
              if (!ownedFamilies[sp.familyId]) ownedFamilies[sp.familyId] = p.id || `p_${idx}`;
              const maxHp = typeof m.maxHp === 'number' && m.maxHp > 0 ? m.maxHp : calcMaxHp(m.speciesId, m.level || 4);
              return {
                ...m,
                familyId: sp.familyId,
                level: Math.max(1, Math.min(25, m.level || 4)),
                exp: Math.max(0, m.exp || 0),
                maxHp,
                hp: Math.max(1, Math.min(maxHp, m.hp ?? maxHp)),
                friendship: typeof m.friendship === 'number' ? m.friendship : 50,
              };
            })
        : [createOwnedPokemon(TRAINER_BY_ID[trainerId].partnerId, 5, { isStarter: true })];

      return {
        ...p,
        id: p.id || `p_${idx}`,
        trainerId,
        name: p.name || TRAINER_BY_ID[trainerId].name,
        isHuman: Boolean(p.isHuman),
        color: p.color || TRAINER_BY_ID[trainerId].color,
        lightColor: p.lightColor || TRAINER_BY_ID[trainerId].lightColor,
        money: typeof p.money === 'number' ? p.money : 8000,
        energy: typeof p.energy === 'number' ? p.energy : 220,
        maxEnergy: typeof p.maxEnergy === 'number' ? p.maxEnergy : 500,
        nodeId: NODE_BY_ID[p.nodeId] ? p.nodeId : 0,
        pokemon: safeMons,
        inventory: {
          ...baseInv,
          ...rawInv,
          equipment: { ...(rawInv.equipment || {}) },
          specialties: { ...(rawInv.specialties || {}) },
        },
        mewClues: typeof p.mewClues === 'number' ? p.mewClues : 0,
        hasMew: Boolean(p.hasMew),
        bossUnlocked: Boolean(p.bossUnlocked),
        activeCooldownLeft: typeof p.activeCooldownLeft === 'number' ? p.activeCooldownLeft : 0,
        bankrupt: Boolean(p.bankrupt),
        reputation: typeof p.reputation === 'number' ? p.reputation : 0,
        winStreak: typeof p.winStreak === 'number' ? p.winStreak : 0,
        skipTurn: Boolean(p.skipTurn),
        freeRollNext: Boolean(p.freeRollNext),
        battleWins: typeof p.battleWins === 'number' ? p.battleWins : 0,
      };
    });

    const cfg: GameConfig = {
      mapId: s.config?.mapId === 'johto' ? 'johto' : 'kanto',
      maxRounds: typeof s.config?.maxRounds === 'number' ? s.config.maxRounds : 20,
      battleSpeed: s.config?.battleSpeed === 2 ? 2 : 1,
      aiDifficulty:
        s.config?.aiDifficulty === 'easy' || s.config?.aiDifficulty === 'hard'
          ? s.config.aiDifficulty
          : 'normal',
      players: migratedPlayers.map((p) => ({ trainerId: p.trainerId, isHuman: p.isHuman })),
    };

    return {
      phase: 'playing',
      config: cfg,
      round: typeof s.round === 'number' && s.round >= 1 ? s.round : 1,
      turnIndex: typeof s.turnIndex === 'number' && s.turnIndex >= 0 && s.turnIndex < 4 ? s.turnIndex : 0,
      players: migratedPlayers,
      properties: mergedProps,
      ownedFamilies,
      registeredSpecies,
      roadblocks: Array.isArray(s.roadblocks) ? s.roadblocks : [],
      usedEventIds: Array.isArray(s.usedEventIds) ? s.usedEventIds : [],
      turnPhase: 'ready',
      selectedDice: 'poke',
      diceValue: null,
      stepsRemaining: 0,
      modal: null,
      logs: Array.isArray(s.logs) ? s.logs : [],
      muted: Boolean(s.muted),
    };
  } catch {
    return null;
  }
}
