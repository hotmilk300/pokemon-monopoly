export type PokeType =
  | 'grass'
  | 'fire'
  | 'water'
  | 'elec'
  | 'psychic'
  | 'fight'
  | 'rock'
  | 'poison'
  | 'dragon'
  | 'normal';

export type Tier = 'C' | 'B' | 'A' | 'S' | 'SS';

export type Habitat = 'grassland' | 'forest' | 'cave' | 'water' | 'power' | 'volcano' | 'safari' | 'shrine';

export interface PokemonSpecies {
  id: number;
  name: string;
  type: PokeType;
  bst: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  tier: Tier;
  familyId: number;
  isBase: boolean;
  evolvesTo?: number[];
  evolveLv?: number;
  habitats: Habitat[];
  rarity: 0 | 1 | 2 | 3; // 0 common, 1 uncommon, 2 rare, 3 legendary/mythical
  isLegendary?: boolean;
  isMythical?: boolean;
}

export interface OwnedPokemon {
  uid: string;
  speciesId: number;
  familyId: number;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  friendship: number; // 0-100; <40 vulnerable to Substitute Doll heist
  equippedItem?: string;
  isStarter?: boolean;
  isClone?: boolean; // 60% hologram Gym reinforcement when garrison < 3!
  protectedUntilRound?: number;
  assignedNodeId?: number;
}

export type TrainerId =
  | 'ash'
  | 'red'
  | 'misty'
  | 'rocket'
  | 'cynthia'
  | 'brock'
  | 'sabrina'
  | 'lance'
  | 'gold'
  | 'silver'
  | 'whitney'
  | 'jasmine'
  | 'clair';

export interface TrainerDef {
  id: TrainerId;
  name: string;
  title: string;
  color: string;
  lightColor: string;
  partnerId: number;
  passiveName: string;
  passiveDesc: string;
  activeName: string;
  activeDesc: string;
  activeCooldown: number;
  startMoneyDelta: number;
  startEnergyDelta: number;
  draftRule: 'standard' | 'rocket' | 'cynthia' | 'whitney';
  portrait: string;
  aiStyle: 'aggressive' | 'collector' | 'defender' | 'schemer' | 'elite' | 'balanced';
}

export type NodeType =
  | 'start'
  | 'gym'
  | 'town'
  | 'wild'
  | 'safari'
  | 'center'
  | 'mart'
  | 'trade'
  | 'fortune'
  | 'shrine'
  | 'league';

export type BuildingSpriteKey =
  | 'lab'
  | 'gym'
  | 'house'
  | 'dept'
  | 'inn'
  | 'center'
  | 'mart'
  | 'safari'
  | 'trade'
  | 'fortune'
  | 'shrine'
  | 'league';

export interface MapNode {
  id: number;
  name: string;
  region: string;
  type: NodeType;
  x: number;
  y: number;
  next: number[]; // length 1 = linear, length 2 = strategic fork!
  building?: BuildingSpriteKey;
  buildingOffset?: { dx: number; dy: number };
  gymType?: PokeType;
  habitat?: Habitat;
  basePrice?: number;
  baseToll?: number;
  baseTax?: number;
  specialty?: {
    id: string;
    name: string;
    buyPrice: number;
    sellMultiplier: number;
    icon: string;
  };
  biome: 'meadow' | 'forest' | 'mountain' | 'coast' | 'city' | 'volcano' | 'plateau';
}

export type GymSpec = 'dojo' | 'hotspring' | 'market';

export interface PropertyState {
  nodeId: number;
  ownerId: string | null;
  level: 1 | 2 | 3;
  specialization?: GymSpec; // Gym only: dojo (EXP) / hotspring (Heal) / market (Tax/Toll)
  defenderUids: string[]; // Gyms up to 5; Towns always []
  shieldEnergy: number; // Gym defense shield energy (⚡)
  maxShieldEnergy: number;
  acquiredRound: number;
}

export type DiceKind = 'poke' | 'great' | 'ultra';

export interface Inventory {
  pokeBall: number;
  greatBall: number;
  ultraBall: number;
  masterBall: number;
  razzBerry: number;
  goldenRazz: number;
  greatDice: number;
  ultraDice: number;
  remoteDice: number; // Pick exact 1..6 steps!
  potion: number;
  energyDrink: number;
  rareCandy: number; // Instant Lv +1 & evolve!
  siegeHorn: number; // Smash 50% Gym shield before siege!
  fortressShield: number; // Full shield + full garrison heal on 1 own Gym!
  roadblock: number; // Place trap on road tile ahead!
  bitterHerb: number; // Lower 1 rival Pokémon's friendship by -25!
  substituteDoll: number;
  smokeBall: number;
  equipment: Record<string, number>;
  specialties: Record<string, number>;
}

export interface BattleBuff {
  dmgBonus?: number;
  critBonus?: number;
  shieldPierce?: number;
}

export interface PlayerState {
  id: string;
  trainerId: TrainerId;
  name: string;
  isHuman: boolean;
  color: string;
  lightColor: string;
  money: number;
  energy: number;
  maxEnergy: number;
  nodeId: number;
  pokemon: OwnedPokemon[];
  inventory: Inventory;
  mewClues: number; // 0..3; at 3, visiting Mew Shrine unlocks Mew encounter!
  hasMew: boolean;
  bossUnlocked: boolean;
  activeCooldownLeft: number;
  bankrupt: boolean;
  reputation: number;
  winStreak: number;
  skipTurn: boolean;
  freeRollNext: boolean;
  battleWins: number;
  nextBattleBuff?: BattleBuff;
}

export interface BondDef {
  id: string;
  name: string;
  category: 'type' | 'theme';
  icon: string;
  color: string;
  requiredType?: PokeType;
  tiers?: { count: number; atkBonus: number; defBonus: number; desc: string }[];
  familyIds?: number[];
  minCount?: number;
  atkBonus?: number;
  defBonus?: number;
  energyBonus?: number;
  desc: string;
}

export interface ActiveBond {
  bond: BondDef;
  currentCount: number;
  targetCount: number;
  atkBonus: number;
  defBonus: number;
  energyBonus: number;
  active: boolean;
  missingFamilyIds: number[];
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'ball' | 'berry' | 'dice' | 'consumable' | 'equipment' | 'special';
  price: number;
  icon: string;
  shortDesc: string;
  color: string;
}

export type AiDifficulty = 'easy' | 'normal' | 'hard';

export interface EventOutcome {
  moneyDelta?: number;
  energyDelta?: number;
  expAll?: number;
  healAll?: boolean;
  grantItem?: keyof Pick<
    Inventory,
    | 'pokeBall'
    | 'greatBall'
    | 'ultraBall'
    | 'razzBerry'
    | 'goldenRazz'
    | 'greatDice'
    | 'ultraDice'
    | 'remoteDice'
    | 'rareCandy'
    | 'siegeHorn'
    | 'fortressShield'
    | 'roadblock'
    | 'bitterHerb'
    | 'substituteDoll'
    | 'smokeBall'
    | 'energyDrink'
    | 'potion'
  >;
  grantCount?: number;
  grantItem2?: keyof Pick<
    Inventory,
    | 'pokeBall'
    | 'greatBall'
    | 'ultraBall'
    | 'razzBerry'
    | 'goldenRazz'
    | 'greatDice'
    | 'ultraDice'
    | 'remoteDice'
    | 'rareCandy'
    | 'siegeHorn'
    | 'fortressShield'
    | 'roadblock'
    | 'bitterHerb'
    | 'substituteDoll'
    | 'smokeBall'
    | 'energyDrink'
    | 'potion'
  >;
  grantCount2?: number;
  mewClue?: boolean;
  teleportNodeId?: number;
  skipTurn?: boolean;
  extraRoll?: boolean;
  summary: string;
}

export interface EventVariant {
  tag: string; // e.g. '🌟 大吉' | '🎲 趣聞' | '💦 突發'
  description: string;
  choices?: {
    label: string;
    sublabel: string;
    outcome: 'safe' | 'risk' | 'pay' | 'fight';
  }[];
  effect: (ctx: {
    money: number;
    energy: number;
    hasPokemon: boolean;
    isRocket: boolean;
  }) => EventOutcome;
}

export interface EventCard {
  id: string;
  title: string;
  category: 'luck' | 'rocket' | 'weather' | 'npc' | 'choice' | 'mew' | 'economy' | 'teleport';
  emoji: string;
  bgTint: string;
  description: string;
  pokemonArtId?: number;
  illustration?: string;
  isCustomArt?: boolean;
  choices?: {
    label: string;
    sublabel: string;
    outcome: 'safe' | 'risk' | 'pay' | 'fight';
  }[];
  effect: (ctx: {
    money: number;
    energy: number;
    hasPokemon: boolean;
    isRocket: boolean;
  }) => EventOutcome;
  variants: [EventVariant, EventVariant, EventVariant];
}

export type BattleMode = 'duel' | 'team' | 'siege' | 'boss' | 'clash';

export interface ActiveBattleContext {
  mode: BattleMode;
  attackerId: string;
  defenderId: string | 'boss';
  nodeId: number;
  tollAtStake: number;
  energyCost: number;
  gymShieldBefore?: number;
  gymLevel?: 1 | 2 | 3;
  gymSpec?: GymSpec;
  attackerTeamUids: string[];
  defenderPokemon: OwnedPokemon[];
}

export interface MangaEventSplash {
  id: number;
  image: string; // ./assets/events/*.jpg
  badge: string; // Big comic icon+number stamp (no prose!)
  subBadge?: string;
  accent: string;
  trainerPortrait?: string;
  pokemonId?: number;
  isSkillCutIn?: boolean;
  autoCloseMs?: number;
}

export type ActiveModal =
  | null
  | { type: 'fork'; nodeId: number; options: number[]; stepsLeft: number }
  | { type: 'property'; nodeId: number; justCaptured?: boolean }
  | {
      type: 'defenderPick';
      nodeId: number;
      attackerId: string;
      defenderId: string;
      mode: BattleMode;
      attackerTeamUids: string[];
      energyCost: number;
      toll: number;
    }
  | { type: 'townToll'; nodeId: number; ownerId: string; toll: number }
  | {
      type: 'clashIntro';
      attackerId: string;
      defenderId: string;
      nodeId: number;
    }
  | { type: 'wild'; nodeId: number; speciesId: number | null; isTraining: boolean; isMew?: boolean }
  | { type: 'safari'; nodeId: number; candidateIds: number[] }
  | { type: 'shop'; nodeId: number }
  | { type: 'trade'; nodeId: number }
  | { type: 'event'; nodeId: number; card: EventCard; variantIdx?: number }
  | { type: 'battle'; context: ActiveBattleContext }
  | { type: 'leagueReview'; round: number; rankings: { playerId: string; score: number; bonus: number }[] }
  | { type: 'evolution'; playerId: string; fromId: number; toId: number; monName: string }
  | { type: 'mewShrine'; nodeId: number }
  | { type: 'bossGate'; nodeId: number }
  | { type: 'passTurn'; nextPlayerId: string }
  | { type: 'victory'; winnerId: string; reason: 'bankruptcy' | 'boss' | 'rounds' };

export interface FloatingToast {
  id: number;
  text: string;
  x?: number;
  y?: number;
  color?: string;
}

export type RegionMapId = 'kanto' | 'johto';

export interface GameConfig {
  mapId?: RegionMapId;
  maxRounds: number; // 0 = endless
  battleSpeed: 1 | 2;
  aiDifficulty?: AiDifficulty;
  players: { trainerId: TrainerId; isHuman: boolean }[];
}

export interface GameState {
  phase: 'setup' | 'draft' | 'playing' | 'finished';
  config: GameConfig;
  round: number;
  turnIndex: number;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  ownedFamilies: Record<number, string>; // familyId -> playerId
  registeredSpecies?: Record<number, string>; // all 154 speciesId -> playerId (including evolutions!)
  roadblocks: number[]; // nodeIds with active roadblock traps!
  usedEventIds: string[];
  turnPhase: 'ready' | 'rolling' | 'moving' | 'resolving' | 'ended';
  selectedDice: DiceKind;
  diceValue: number | null;
  stepsRemaining: number;
  modal: ActiveModal;
  logs: string[];
  muted: boolean;
}
