import { RegionMapId } from '../../types/game';
import { KANTO_NODES, NODE_BY_ID, RichmanNode } from '../mapKanto';
import { JOHTO_NODES } from '../mapJohto';
import { setWildPool } from '../pokemon';
import { setTrainerRoster } from '../trainers';

export interface RegionMapDef {
  id: RegionMapId;
  name: string;
  subtitle: string;
  backdrop: string;
  oceanColor: string;
  boardW: number;
  boardH: number;
  nodes: RichmanNode[];
  leagueNodeId: number;
  shrineNodeId: number;
  tradeNodeIds: number[];
  mythicalSpeciesId: number;
  mythicalName: string;
  leagueName: string;
  shrineName: string;
  bossSpeciesIds: number[];
}

const KANTO_SNAPSHOT: RichmanNode[] = [...KANTO_NODES];

export const REGION_MAPS: Record<RegionMapId, RegionMapDef> = {
  kanto: {
    id: 'kanto', name: '關都篇', subtitle: '石英高原之旅',
    backdrop: './assets/bg/kanto_island.jpg', oceanColor: '#B8D1DC',
    boardW: 2880, boardH: 1620, nodes: KANTO_SNAPSHOT,
    leagueNodeId: 26, shrineNodeId: 37, tradeNodeIds: [30, 38],
    mythicalSpeciesId: 151, mythicalName: '夢幻',
    leagueName: '石英高原', shrineName: '夢幻遺跡神殿',
    bossSpeciesIds: [150, 149, 145],
  },
  johto: {
    id: 'johto', name: '城都篇', subtitle: '鈴鐺塔之旅',
    backdrop: './assets/bg/johto_island.jpg', oceanColor: '#B8D1DC',
    boardW: 2880, boardH: 1620, nodes: JOHTO_NODES,
    leagueNodeId: 26, shrineNodeId: 37, tradeNodeIds: [30, 38],
    mythicalSpeciesId: 251, mythicalName: '時拉比',
    leagueName: '白銀山', shrineName: '桐樹林神龕',
    bossSpeciesIds: [249, 250, 248],
  },
};

let activeMap: RegionMapDef = REGION_MAPS.kanto;
export function getActiveMap(): RegionMapDef { return activeMap; }
export function getMapById(id?: RegionMapId): RegionMapDef {
  return REGION_MAPS[id === 'johto' ? 'johto' : 'kanto'];
}

// Minimal-invasive map switch: every existing KANTO_NODES / NODE_BY_ID /
// TRAINERS / BASE_WILD_SPECIES reference follows the active region in place.
export function applyMap(id?: RegionMapId): RegionMapDef {
  activeMap = getMapById(id);
  KANTO_NODES.splice(0, KANTO_NODES.length, ...activeMap.nodes);
  for (const k of Object.keys(NODE_BY_ID)) delete NODE_BY_ID[Number(k)];
  for (const n of activeMap.nodes) NODE_BY_ID[n.id] = n;
  setTrainerRoster(activeMap.id);
  setWildPool(activeMap.id);
  return activeMap;
}
