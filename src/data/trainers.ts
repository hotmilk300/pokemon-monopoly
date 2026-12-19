import { TrainerDef, TrainerId } from '../types/game';

export const TRAINERS: TrainerDef[] = [
  {
    id: 'ash',
    name: '小智',
    title: '逆轉熱血訓練家',
    color: '#C7776F',
    lightColor: '#F7EAE6',
    partnerId: 25, // 皮卡丘
    passiveName: '逆屬性熱血',
    passiveDesc: '開戰自帶 50 氣・殘血攻 +12%・逆屬性 +25%',
    activeName: '就決定是你了！',
    activeDesc: '全隊回血 35%＋下戰暴擊 +30%＋60⚡',
    activeCooldown: 5,
    startMoneyDelta: 0,
    startEnergyDelta: 0,
    draftRule: 'standard',
    portrait: './assets/trainers/ash.jpg',
    aiStyle: 'aggressive',
  },
  {
    id: 'red',
    name: '赤紅',
    title: '沉默的關都冠軍',
    color: '#B86A66',
    lightColor: '#F5E7E6',
    partnerId: 4, // 小火龍
    passiveName: '冠軍鬥志',
    passiveDesc: '連勝傷害 +5%（上限 +15%）・EXP +8%',
    activeName: '白銀山特訓',
    activeDesc: '全隊 EXP +80＋下場戰鬥傷害 +15%',
    activeCooldown: 6,
    startMoneyDelta: 0,
    startEnergyDelta: -20,
    draftRule: 'standard',
    portrait: './assets/trainers/red.jpg',
    aiStyle: 'aggressive',
  },
  {
    id: 'misty',
    name: '小霞',
    title: '華藍道館人魚',
    color: '#6C9CB2',
    lightColor: '#E8F2F6',
    partnerId: 120, // 海星星
    passiveName: '華藍守護',
    passiveDesc: '水系全能力 +20%・買道館 85 折・過路費 +20%',
    activeName: '水柱沖擊',
    activeDesc: '獲得 ₽1,100＋自家道館護盾全 +100',
    activeCooldown: 6,
    startMoneyDelta: 0,
    startEnergyDelta: 20,
    draftRule: 'standard',
    portrait: './assets/trainers/misty.jpg',
    aiStyle: 'defender',
  },
  {
    id: 'rocket',
    name: '武藏＆小次郎',
    title: '火箭隊二人組',
    color: '#9A79A8',
    lightColor: '#F2ECF6',
    partnerId: 52, // 喵喵
    passiveName: '火箭隊的幹勁',
    passiveDesc: '開局多抽 1 隻＋替身娃娃・偷換 +12%',
    activeName: '好討厭的感覺！',
    activeDesc: '隨機偷對手 ₽500＋超級球或煙霧彈 ×1',
    activeCooldown: 6,
    startMoneyDelta: -400,
    startEnergyDelta: 0,
    draftRule: 'rocket',
    portrait: './assets/trainers/rocket.jpg',
    aiStyle: 'schemer',
  },
  {
    id: 'cynthia',
    name: '竹蘭',
    title: '神奧傳奇冠軍',
    color: '#C8A35E',
    lightColor: '#F8F2E2',
    partnerId: 443, // 圓陸鯊 (小孩指定必有!)
    passiveName: '冠軍氣場',
    passiveDesc: '開局菁英 4 隻・全隊攻 +4%・維護費 -20%・收服 +12%',
    activeName: '龍星覺醒',
    activeDesc: '下場戰鬥全隊傷害 +30%＋80⚡',
    activeCooldown: 5,
    startMoneyDelta: -400,
    startEnergyDelta: 40,
    draftRule: 'cynthia',
    portrait: './assets/trainers/cynthia.jpg',
    aiStyle: 'elite',
  },
  {
    id: 'brock',
    name: '小剛',
    title: '尼比磐石館主',
    color: '#7E8F74',
    lightColor: '#EEF2EA',
    partnerId: 74, // 小拳石
    passiveName: '尼比的磐石',
    passiveDesc: '守館防 +20%・道館護盾上限 +30%・中心免費',
    activeName: '岩石壁壘',
    activeDesc: '自家道館護盾＆守軍全滿＋₽500',
    activeCooldown: 6,
    startMoneyDelta: 400,
    startEnergyDelta: 0,
    draftRule: 'standard',
    portrait: './assets/trainers/brock.jpg',
    aiStyle: 'defender',
  },
  {
    id: 'sabrina',
    name: '娜姿',
    title: '金黃超能力女王',
    color: '#B57487',
    lightColor: '#F6EBEF',
    partnerId: 63, // 凱西
    passiveName: '心靈預知',
    passiveDesc: '超能力／毒幽 +15%・命運 +25⚡',
    activeName: '瞬間移動',
    activeDesc: '獲得遙控骰或銀色骰 ×1＋30⚡',
    activeCooldown: 7,
    startMoneyDelta: 0,
    startEnergyDelta: 20,
    draftRule: 'standard',
    portrait: './assets/trainers/sabrina.jpg',
    aiStyle: 'collector',
  },
  {
    id: 'lance',
    name: '阿渡',
    title: '龍使者四天王',
    color: '#6A83A8',
    lightColor: '#EAEFF6',
    partnerId: 147, // 迷你龍
    passiveName: '龍翼天翔',
    passiveDesc: '龍／飛系 +15%・攻館傷害 +15%・收服 +18%',
    activeName: '破壞光線',
    activeDesc: '獲得 ₽900＋80⚡＋下場攻館破盾 50%',
    activeCooldown: 5,
    startMoneyDelta: 300,
    startEnergyDelta: 30,
    draftRule: 'standard',
    portrait: './assets/trainers/lance.jpg',
    aiStyle: 'aggressive',
  },
];


export const JOHTO_TRAINERS: TrainerDef[] = [
  {
    id: 'ash', name: '小智', title: '逆轉熱血訓練家', color: '#C7776F', lightColor: '#F7EAE6',
    partnerId: 25, passiveName: '逆屬性熱血', passiveDesc: '開戰自帶 50 氣・殘血攻 +12%・逆屬性 +25%',
    activeName: '就決定是你了！', activeDesc: '全隊回血 35%＋下戰暴擊 +30%＋60⚡', activeCooldown: 5,
    startMoneyDelta: 0, startEnergyDelta: 0, draftRule: 'standard', portrait: './assets/trainers/ash.jpg', aiStyle: 'aggressive',
  },
  {
    id: 'gold', name: '阿金', title: '若葉鎮的冒險少年', color: '#C8A35E', lightColor: '#F8F2E2',
    partnerId: 155, passiveName: '冠軍鬥志', passiveDesc: '連勝傷害 +5%（上限 +15%）・EXP +8%',
    activeName: '白銀山特訓', activeDesc: '全隊 EXP +80＋下場戰鬥傷害 +15%', activeCooldown: 6,
    startMoneyDelta: 0, startEnergyDelta: -20, draftRule: 'standard', portrait: './assets/trainers/gold.jpg', aiStyle: 'aggressive',
  },
  {
    id: 'silver', name: '小銀', title: '冷酷的勁敵', color: '#9A79A8', lightColor: '#F2ECF6',
    partnerId: 158, passiveName: '心靈預知', passiveDesc: '超能力／毒幽 +15%・命運 +25⚡',
    activeName: '瞬間移動', activeDesc: '獲得遙控骰或銀色骰 ×1＋30⚡', activeCooldown: 7,
    startMoneyDelta: 900, startEnergyDelta: 40, draftRule: 'standard', portrait: './assets/trainers/silver.jpg', aiStyle: 'collector',
  },
  {
    id: 'rocket', name: '武藏＆小次郎', title: '火箭隊二人組', color: '#9A79A8', lightColor: '#F2ECF6',
    partnerId: 52, passiveName: '火箭隊的幹勁', passiveDesc: '開局多抽 1 隻＋替身娃娃・偷換 +12%',
    activeName: '好討厭的感覺！', activeDesc: '隨機偷對手 ₽500＋超級球或煙霧彈 ×1', activeCooldown: 6,
    startMoneyDelta: -400, startEnergyDelta: 0, draftRule: 'rocket', portrait: './assets/trainers/rocket.jpg', aiStyle: 'schemer',
  },
  {
    id: 'cynthia', name: '竹蘭', title: '神奧傳奇冠軍', color: '#C8A35E', lightColor: '#F8F2E2',
    partnerId: 443, passiveName: '冠軍氣場', passiveDesc: '開局菁英 4 隻・全隊攻 +4%・維護費 -20%・收服 +12%',
    activeName: '龍星覺醒', activeDesc: '下場戰鬥全隊傷害 +30%＋80⚡', activeCooldown: 5,
    startMoneyDelta: -400, startEnergyDelta: 40, draftRule: 'cynthia', portrait: './assets/trainers/cynthia.jpg', aiStyle: 'elite',
  },
  {
    id: 'whitney', name: '小茜', title: '滿金道館的奶牛少女', color: '#D99F96', lightColor: '#F9ECE9',
    partnerId: 241, passiveName: '滿金守護', passiveDesc: '一般系全能力 +20%・開局少抽 1 隻',
    activeName: '哞哞鮮奶', activeDesc: '獲得 ₽1,100＋自家道館護盾全 +100', activeCooldown: 6,
    startMoneyDelta: -1000, startEnergyDelta: 0, draftRule: 'whitney', portrait: './assets/trainers/whitney.jpg', aiStyle: 'defender',
  },
  {
    id: 'jasmine', name: '阿蜜', title: '淺蔥燈塔的鋼鐵少女', color: '#8FA3AD', lightColor: '#EDF1F3',
    partnerId: 81, passiveName: '燈塔的磐石', passiveDesc: '守館防 +20%・道館護盾上限 +30%・中心免費',
    activeName: '鋼鐵壁壘', activeDesc: '自家道館護盾＆守軍全滿＋₽500', activeCooldown: 6,
    startMoneyDelta: 400, startEnergyDelta: 0, draftRule: 'standard', portrait: './assets/trainers/jasmine.jpg', aiStyle: 'defender',
  },
  {
    id: 'clair', name: '小椿', title: '煙墨龍穴的龍使者', color: '#6A83A8', lightColor: '#EAEFF6',
    partnerId: 147, passiveName: '龍翼天翔', passiveDesc: '龍／飛行 +15%・攻館傷害 +15%・收服 +18%',
    activeName: '破壞光線', activeDesc: '獲得 ₽900＋80⚡＋下場攻館破盾 50%', activeCooldown: 5,
    startMoneyDelta: 300, startEnergyDelta: 30, draftRule: 'standard', portrait: './assets/trainers/clair.jpg', aiStyle: 'aggressive',
  },
];

export const KANTO_TRAINERS: TrainerDef[] = [...TRAINERS];
export const ALL_TRAINERS: TrainerDef[] = [
  ...KANTO_TRAINERS,
  ...JOHTO_TRAINERS.filter((t) => !KANTO_TRAINERS.some((k) => k.id === t.id)),
];
export function setTrainerRoster(mapId: 'kanto' | 'johto') {
  const roster = mapId === 'johto' ? JOHTO_TRAINERS : KANTO_TRAINERS;
  TRAINERS.splice(0, TRAINERS.length, ...roster);
}

export const TRAINER_BY_ID: Record<TrainerId, TrainerDef> = Object.fromEntries(
  ALL_TRAINERS.map((t) => [t.id, t]),
) as Record<TrainerId, TrainerDef>;

// Exact face focal points inside each 9:16 Morandi 3-panel trainer comic portrait
export const TRAINER_AVATAR_POS: Record<TrainerId, string> = {
  ash: '50% 41%',
  red: '50% 28%',
  misty: '62% 37%',
  brock: '68% 36%',
  sabrina: '53% 39%',
  lance: '52% 31%',
  cynthia: '62% 36%',
  rocket: '50% 52%',
  gold: '50% 38%',
  silver: '50% 36%',
  whitney: '50% 38%',
  jasmine: '50% 36%',
  clair: '50% 36%',
};
