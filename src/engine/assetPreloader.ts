import { getPokemonArt } from '../data/pokemon';
import { GameState } from '../types/game';

// Global decoded HTMLImageElement cache shared across RichmanBoard, Modals, and Event Splashes!
export const IMAGE_CACHE: Record<string, HTMLImageElement> = {};

const CORE_ASSETS: Record<string, string> = {
  loading_cover: './assets/bg/loading_cover.jpg',
  backdrop: './assets/bg/kanto_island.jpg',
  backdrop_johto: './assets/bg/johto_island.jpg',
  arena_autochess: './assets/bg/arena-autochess.jpg',
  arena_grass: './assets/bg/arena-grass.jpg',
  // Morandi Acrylic-Marker Kanto Buildings
  gym_lv0: './assets/buildings/gym_lv0.png',
  gym_lv1: './assets/buildings/gym_lv1.png',
  gym_lv2: './assets/buildings/gym_lv2.png',
  gym_lv3: './assets/buildings/gym_lv3.png',
  city_lv1: './assets/buildings/house.png',
  city_lv2: './assets/buildings/inn.png',
  city_lv3: './assets/buildings/dept.png',
  lab: './assets/buildings/lab.png',
  center: './assets/buildings/center.png',
  mart: './assets/buildings/mart.png',
  safari: './assets/buildings/safari.png',
  trade: './assets/buildings/trade.png',
  shrine: './assets/buildings/shrine.png',
  league: './assets/buildings/league.png',
  fence: './assets/props/fence.png',
  flower_sign: './assets/props/flower_sign.png',
  roadblock: './assets/props/roadblock.png',
  // All 9 Manga Event Splash Cards (Zero pop-in!)
  ev_center: './assets/events/center_heal.jpg',
  ev_catch: './assets/events/catch_gotcha.jpg',
  ev_payday: './assets/events/payday_coins.jpg',
  ev_gym: './assets/events/gym_victory.jpg',
  ev_rocket: './assets/events/rocket_shock.jpg',
  ev_skill: './assets/events/trainer_skill.jpg',
  ev_clash: './assets/events/clash_showdown.jpg',
  ev_evo: './assets/events/evolution_candy.jpg',
  ev_trap: './assets/events/trap_toll.jpg',
  // All 10 Hand-Drawn Manga Scene Banners
  sc_shop: './assets/scenes/shop_manga.jpg',
  sc_trade: './assets/scenes/trade_manga.jpg',
  sc_wild_forest: './assets/scenes/wild_forest.jpg',
  sc_wild_coast: './assets/scenes/wild_coast_cave.jpg',
  sc_mew_shrine: './assets/scenes/mew_shrine.jpg',
  sc_boss_gate: './assets/scenes/boss_gate.jpg',
  sc_gym_interior: './assets/scenes/gym_interior.jpg',
  sc_town_plaza: './assets/scenes/town_plaza.jpg',
  sc_league_review: './assets/scenes/league_review.jpg',
  sc_evolution_burst: './assets/scenes/evolution_burst.jpg',
  // All 21 Dedicated Morandi Acrylic-Marker 3-Panel Destiny Event Illustrations (+ center_heal for joy_tour)
  ds_oak: './assets/destiny/oak_grant.jpg',
  ds_rocket: './assets/destiny/rocket_ambush.jpg',
  ds_mew_feather: './assets/destiny/mew_feather.jpg',
  ds_mew_stone: './assets/destiny/mew_stone.jpg',
  ds_snorlax: './assets/destiny/snorlax_nap.jpg',
  ds_abra: './assets/destiny/abra_teleport.jpg',
  ds_pidgeot: './assets/destiny/pidgeot_tailwind.jpg',
  ds_meteor: './assets/destiny/meteor_shower.jpg',
  ds_fossil: './assets/destiny/fossil_dig.jpg',
  ds_berry: './assets/destiny/berry_harvest.jpg',
  ds_doll: './assets/destiny/found_doll.jpg',
  ds_league_tax: './assets/destiny/league_tax.jpg',
  ds_safari: './assets/destiny/safari_ticket.jpg',
  ds_eevee: './assets/destiny/eevee_parade.jpg',
  ds_electabuzz: './assets/destiny/electabuzz_surge.jpg',
  ds_jigglypuff: './assets/destiny/jigglypuff_song.jpg',
  ds_magikarp: './assets/destiny/magikarp_salesman.jpg',
  ds_gengar: './assets/destiny/gengar_bet.jpg',
  ds_dojo: './assets/destiny/dojo_sparring.jpg',
  ds_lapras: './assets/destiny/lapras_ferry.jpg',
  ds_mewtwo: './assets/destiny/mewtwo_pressure.jpg',
};

const TRAINER_IDS = ['ash', 'red', 'misty', 'rocket', 'cynthia', 'brock', 'sabrina', 'lance', 'gold', 'silver', 'whitney', 'jasmine', 'clair'];

function loadAndDecode(key: string, src: string): Promise<void> {
  const existing = IMAGE_CACHE[key];
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const img = existing || new Image();
    IMAGE_CACHE[key] = img;
    const finish = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onload = finish;
    img.onerror = () => resolve();
    if (!img.src) img.src = src;
    else if (img.complete) finish();
  });
}

let corePromise: Promise<void> | null = null;

// Preload all core board, building, trainer, and manga event assets with progress callback!
export function preloadCoreAssets(onProgress?: (pct: number) => void): Promise<void> {
  if (corePromise) {
    onProgress?.(100);
    return corePromise;
  }
  const entries: [string, string][] = [
    ...Object.entries(CORE_ASSETS),
    ...TRAINER_IDS.map((id): [string, string] => [`portrait_${id}`, `./assets/trainers/${id}.jpg`]),
    ...TRAINER_IDS.map((id): [string, string] => [`chibi_${id}`, `./assets/trainers-chibi/${id}.png`]),
  ];
  let done = 0;
  const total = entries.length;
  corePromise = Promise.all(
    entries.map(([k, src]) =>
      loadAndDecode(k, src).then(() => {
        done += 1;
        onProgress?.(Math.round((done / total) * 100));
      }),
    ),
  ).then(() => {});
  return corePromise;
}

// Preload all Pokémon sprites currently owned by players (plus Boss & Mew!)
export function preloadGamePokemon(state: GameState): Promise<void> {
  const ids = new Set<number>([150, 151, 149, 145, 249, 250, 248, 251]);
  for (const p of state.players) {
    for (const m of p.pokemon) ids.add(m.speciesId);
  }
  return Promise.all(
    Array.from(ids).map((id) => loadAndDecode(`p_${id}`, getPokemonArt(id))),
  ).then(() => {});
}

export function getCachedImage(key: string, fallbackSrc?: string): HTMLImageElement | undefined {
  let img = IMAGE_CACHE[key];
  if (!img && fallbackSrc) {
    img = new Image();
    img.src = fallbackSrc;
    IMAGE_CACHE[key] = img;
  }
  return img;
}
